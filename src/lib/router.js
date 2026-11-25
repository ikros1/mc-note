import { HttpError } from './http.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileRoute(pattern) {
  const keys = [];
  const parts = pattern.split('/');

  const source = parts
    .map((part) => {
      if (part.startsWith(':')) {
        keys.push(part.slice(1));
        return '([^/]+)';
      }

      return escapeRegExp(part);
    })
    .join('/');

  return {
    regex: new RegExp(`^${source}/?$`),
    keys,
  };
}

export function createRouter() {
  const routes = [];

  function add(method, pattern, handler) {
    const { regex, keys } = compileRoute(pattern);
    routes.push({ method, regex, keys, handler });
  }

  async function handle(req, res, url) {
    const method = req.method === 'HEAD' ? 'GET' : req.method;

    for (const route of routes) {
      if (route.method !== method) {
        continue;
      }

      const match = route.regex.exec(url.pathname);

      if (!match) {
        continue;
      }

      const params = {};

      try {
        route.keys.forEach((key, index) => {
          params[key] = decodeURIComponent(match[index + 1]);
        });
      } catch {
        throw new HttpError(400, 'URL 参数编码无效', 'INVALID_PATH_ENCODING');
      }

      await route.handler(req, res, { params, url });
      return true;
    }

    return false;
  }

  return {
    get: (pattern, handler) => add('GET', pattern, handler),
    post: (pattern, handler) => add('POST', pattern, handler),
    patch: (pattern, handler) => add('PATCH', pattern, handler),
    delete: (pattern, handler) => add('DELETE', pattern, handler),
    handle,
  };
}
