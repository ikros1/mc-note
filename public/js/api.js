export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;

  try {
    response = await fetch(path, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw new ApiError('无法连接到本地服务，请确认服务仍在运行。', 0, 'NETWORK_ERROR');
  }

  let payload = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error || `请求失败（HTTP ${response.status}）`,
      response.status,
      payload?.code,
    );
  }

  return payload;
}

export const api = {
  health(signal) {
    return request('/api/health', { signal });
  },
  listEnchantments(signal) {
    return request('/api/enchantments', { signal });
  },
  summary(signal) {
    return request('/api/summary', { signal });
  },
  setObtained(id, obtained) {
    return request(`/api/enchantments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { obtained },
    });
  },
};
