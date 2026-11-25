import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDir = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(sourceDir, '..');
export const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
export const DEFAULT_PORT = 7391;
export const DEFAULT_HOST = '127.0.0.1';

function parsePort(value) {
  const port = Number(value);

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`无效的 PORT：${value}`);
  }

  return port;
}

export function readConfig() {
  return {
    port: parsePort(process.env.PORT ?? DEFAULT_PORT),
    host: process.env.HOST || DEFAULT_HOST,
    dbPath: process.env.DB_PATH
      ? path.resolve(process.env.DB_PATH)
      : path.join(ROOT_DIR, 'data', 'mc-note.db'),
    publicDir: PUBLIC_DIR,
  };
}
