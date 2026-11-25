import fs from 'node:fs';
import path from 'node:path';

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.woff2', 'font/woff2'],
]);

function safeResolve(publicDir, pathname) {
  let decoded;

  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decoded.includes('\0')) {
    return null;
  }

  const relative = decoded.replace(/^\/+/, '');
  const filePath = path.resolve(publicDir, relative);
  const relativeToPublic = path.relative(publicDir, filePath);

  if (relativeToPublic.startsWith('..') || path.isAbsolute(relativeToPublic)) {
    return null;
  }

  return filePath;
}

function sendNotFound(res) {
  const body = '404 · 页面不存在';
  res.writeHead(404, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function streamFile(req, res, filePath, stats) {
  return new Promise((resolve) => {
    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES.get(extension) ?? 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache',
      'Last-Modified': stats.mtime.toUTCString(),
    });

    if (req.method === 'HEAD') {
      res.end();
      resolve();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        sendNotFound(res);
      } else {
        res.destroy();
      }
      resolve();
    });
    stream.on('end', resolve);
    stream.pipe(res);
  });
}

export async function serveStatic(req, res, url, publicDir) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return false;
  }

  const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = safeResolve(publicDir, pathname);

  if (!filePath) {
    sendNotFound(res);
    return true;
  }

  let stats;

  try {
    stats = await fs.promises.stat(filePath);
  } catch {
    sendNotFound(res);
    return true;
  }

  if (stats.isDirectory()) {
    const indexPath = path.join(filePath, 'index.html');

    try {
      stats = await fs.promises.stat(indexPath);
      await streamFile(req, res, indexPath, stats);
    } catch {
      sendNotFound(res);
    }

    return true;
  }

  if (!stats.isFile()) {
    sendNotFound(res);
    return true;
  }

  await streamFile(req, res, filePath, stats);
  return true;
}
