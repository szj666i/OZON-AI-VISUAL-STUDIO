import { AppError } from '../lib/errors.js';
import { encryptSecret, decryptSecret, maskSecret, nowIso } from '../lib/crypto.js';

const DEFAULT_BASE_URL = 'https://api.aiyung.cn';

export async function getTaijiSettings(db, secret) {
  const row = await db.get('SELECT * FROM taiji_settings WHERE id = 1');
  if (!row) return { configured: false, base_url: DEFAULT_BASE_URL, is_enabled: false };
  let masked = '';
  try { masked = maskSecret(decryptSecret(row.api_key_encrypted, secret), 4); } catch { masked = '****'; }
  return {
    configured: true,
    base_url: row.base_url,
    api_key_masked: masked,
    is_enabled: Boolean(row.is_enabled),
    last_checked_at: row.last_checked_at,
    last_check_status: row.last_check_status,
    last_check_message: row.last_check_message,
    updated_at: row.updated_at,
  };
}

export async function saveTaijiSettings(db, { baseUrl, apiKey, isEnabled }, secret) {
  const row = await db.get('SELECT * FROM taiji_settings WHERE id = 1');
  const url = (baseUrl || row?.base_url || DEFAULT_BASE_URL).replace(/\/+$/, '');
  if (!/^https:\/\//.test(url)) throw new AppError('Base URL 必须是 https 地址', { status: 400, code: 'bad_request' });
  const ts = nowIso();
  if (row) {
    const keyEnc = apiKey ? encryptSecret(apiKey, secret) : row.api_key_encrypted;
    await db.run(
      `UPDATE taiji_settings SET base_url = ?, api_key_encrypted = ?, is_enabled = ?, updated_at = ? WHERE id = 1`,
      [url, keyEnc, isEnabled ? 1 : (row.is_enabled ? 1 : 0), ts],
    );
  } else {
    if (!apiKey) throw new AppError('首次配置需要填写 API Key', { status: 400, code: 'bad_request' });
    await db.run(
      `INSERT INTO taiji_settings (id, base_url, api_key_encrypted, is_enabled, updated_at)
       VALUES (1, ?, ?, ?, ?)`,
      [url, encryptSecret(apiKey, secret), isEnabled ? 1 : 0, ts],
    );
  }
  return getTaijiSettings(db, secret);
}

export function createTaijiClient({ baseUrl, apiKey, fetchImpl = fetch, timeoutMs = 120000 }) {
  if (!baseUrl || !apiKey) throw new AppError('太极 API 未配置', { status: 400, code: 'taiji_not_configured' });
  const base = baseUrl.replace(/\/+$/, '');

  async function request(path, { method = 'GET', body } = {}) {
    const res = await fetchImpl(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!res.ok) {
      const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
      throw new AppError(`太极 API 错误：${msg}`, {
        status: res.status === 401 || res.status === 403 ? 400 : 502,
        code: 'taiji_api_error',
        details: { status: res.status, path },
      });
    }
    return data;
  }

  return {
    baseUrl: base,
    listModels: async () => {
      const data = await request('/v1/models');
      return (data.data || []).map((m) => ({ id: m.id, owned_by: m.owned_by || null, raw: m }));
    },
    generate: async ({ model, prompt, n = 1, size, quality }) => {
      const body = { model, prompt, n };
      if (size) body.size = size;
      if (quality) body.quality = quality;
      const data = await request('/v1/images/generations', { method: 'POST', body });
      const items = Array.isArray(data.data) ? data.data : [];
      return {
        images: items.map((d) => ({ url: d.url || null, b64: d.b64_json || null, revised_prompt: d.revised_prompt || null })),
        raw: data,
      };
    },
  };
}

export async function discoverModels(db, client) {
  const models = await client.listModels();
  const ts = nowIso();
  const tx = [];
  for (const m of models) {
    tx.push({
      sql: `INSERT INTO taiji_models (model_id, owned_by, raw_json, is_available, first_seen_at, last_seen_at)
            VALUES (?, ?, ?, 1, ?, ?)
            ON CONFLICT(model_id) DO UPDATE SET owned_by = excluded.owned_by,
              raw_json = excluded.raw_json, is_available = 1, last_seen_at = excluded.last_seen_at`,
      params: [m.id, m.owned_by, JSON.stringify(m.raw).slice(0, 20000), ts, ts],
    });
  }
  if (tx.length) await db.tx(tx);
  return models;
}

export async function listModels(db) {
  return db.all('SELECT model_id, owned_by, is_available, last_seen_at FROM taiji_models ORDER BY model_id');
}
