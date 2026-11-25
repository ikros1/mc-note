export class HttpError extends Error {
  constructor(status, message, code = 'HTTP_ERROR') {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

export function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export function sendText(res, status, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

export async function readJson(req, { limit = 16 * 1024 } = {}) {
  const contentType = req.headers['content-type'] ?? '';

  if (!contentType.toLowerCase().includes('application/json')) {
    throw new HttpError(415, '请求内容必须是 application/json', 'UNSUPPORTED_MEDIA_TYPE');
  }

  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > limit) {
      throw new HttpError(413, '请求内容过大', 'PAYLOAD_TOO_LARGE');
    }

    chunks.push(chunk);
  }

  if (size === 0) {
    throw new HttpError(400, '请求内容不能为空', 'EMPTY_BODY');
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'JSON 格式无效', 'INVALID_JSON');
  }
}
