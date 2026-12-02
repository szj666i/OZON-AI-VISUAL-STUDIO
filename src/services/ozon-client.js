import { AppError } from '../lib/errors.js';

const DEFAULT_HOST = 'https://api-seller.ozon.ru';

export class OzonApiError extends Error {
  constructor(message, { status, code, body, path } = {}) {
    super(message);
    this.name = 'OzonApiError';
    this.status = status;
    this.code = code || 'ozon_api_error';
    this.body = body;
    this.path = path;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createOzonClient({ clientId, apiKey, host = DEFAULT_HOST, fetchImpl = fetch, timeoutMs = 30000 }) {
  if (!clientId || !apiKey) throw new AppError('缺少 Ozon 凭证', { status: 500, code: 'ozon_no_credentials' });

  async function call(path, body = {}, { retries = 2 } = {}) {
    let attempt = 0;
    for (;;) {
      attempt += 1;
      let res;
      try {
        res = await fetchImpl(`${host}${path}`, {
          method: 'POST',
          headers: {
            'Client-Id': clientId,
            'Api-Key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        if (attempt <= retries) { await sleep(500 * attempt); continue; }
        throw new OzonApiError(`Ozon 请求失败：${err.message}`, { code: 'ozon_network_error', path });
      }

      const text = await res.text();
      if (res.status === 429) {
        if (attempt <= retries) {
          const retryAfter = Number(res.headers.get('retry-after')) || attempt;
          await sleep(Math.min(5000, retryAfter * 1000));
          continue;
        }
        throw new OzonApiError('Ozon 限流（429）', { status: 429, code: 'ozon_rate_limited', body: text, path });
      }
      if (res.status >= 500 && attempt <= retries) { await sleep(800 * attempt); continue; }

      let data = null;
      try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }

      if (!res.ok) {
        const msg = data?.message || data?.error?.message || `HTTP ${res.status}`;
        throw new OzonApiError(`Ozon API 错误：${msg}`, {
          status: res.status, code: 'ozon_api_error', body: text.slice(0, 1000), path,
        });
      }
      return data;
    }
  }

  return { call, host };
}
