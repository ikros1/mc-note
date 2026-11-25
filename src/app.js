import http from 'node:http';

import { openDatabase } from './db/database.js';
import { HttpError, sendJson, sendText } from './lib/http.js';
import { createRouter } from './lib/router.js';
import { serveStatic } from './lib/static.js';
import { serverModules } from './modules/index.js';
import { createEnchantmentsRepository } from './modules/enchantments/repository.js';

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function applySecurityHeaders(res) {
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

export function createApp({ dbPath, publicDir, logger = console }) {
  if (!dbPath || !publicDir) {
    throw new Error('createApp 需要 dbPath 与 publicDir');
  }

  const db = openDatabase(dbPath);
  const repo = createEnchantmentsRepository(db);
  const router = createRouter();

  for (const module of serverModules) {
    module.register({ router, db, repo, logger });
  }

  async function handleRequest(req, res) {
    applySecurityHeaders(res);

    let url;

    try {
      url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
    } catch {
      throw new HttpError(400, '请求地址无效', 'INVALID_URL');
    }

    const handled = await router.handle(req, res, url);

    if (handled) {
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      throw new HttpError(404, '接口不存在', 'API_NOT_FOUND');
    }

    const served = await serveStatic(req, res, url, publicDir);

    if (!served) {
      sendText(res, 405, '405 · Method Not Allowed');
    }
  }

  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((error) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }

      if (error instanceof HttpError) {
        sendJson(res, error.status, {
          error: error.message,
          code: error.code,
        });
        return;
      }

      logger.error?.('[mc-note] 未处理的服务器错误', error);
      sendJson(res, 500, {
        error: '服务器内部错误',
        code: 'INTERNAL_ERROR',
      });
    });
  });

  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;

  server.on('clientError', (error, socket) => {
    if (socket.writable) {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    } else {
      socket.destroy();
    }
  });

  let closed = false;

  async function close() {
    if (closed) {
      return;
    }

    closed = true;

    if (server.listening) {
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          server.closeAllConnections();
          resolve();
        }, 1_500);
        timer.unref?.();

        server.close(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }

    db.close();
  }

  return {
    server,
    db,
    repo,
    close,
  };
}
