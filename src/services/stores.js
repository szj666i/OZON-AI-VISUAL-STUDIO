import { encryptSecret, decryptSecret, maskSecret, nowIso } from '../lib/crypto.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { recordAudit } from './audit.js';

const OZON_HOST = 'https://api-seller.ozon.ru';

function toPublic(row, secret) {
  let clientMasked = '';
  try {
    clientMasked = maskSecret(decryptSecret(row.client_id_encrypted, secret), 3);
  } catch { /* 密钥轮换后旧密文无法解开时不暴露任何信息 */ }
  return {
    id: row.id,
    store_code: row.store_code,
    store_name: row.store_name,
    platform: row.platform,
    currency_code: row.currency_code,
    is_active: Boolean(row.is_active),
    last_connection_at: row.last_connection_at,
    last_connection_status: row.last_connection_status,
    last_connection_message: row.last_connection_message,
    api_key_configured: true,
    created_at: row.created_at,
    updated_at: row.updated_at,
    client_id_masked: clientMasked,
  };
}

export async function listStores(db, user, secret) {
  const rows = user.role === 'admin'
    ? await db.all('SELECT * FROM stores ORDER BY id')
    : await db.all(
      `SELECT s.* FROM stores s
         JOIN user_store_roles r ON r.store_id = s.id
        WHERE r.user_id = ? ORDER BY s.id`, [user.id]);
  return rows.map((r) => toPublic(r, secret));
}

export async function createStore(db, { storeCode, storeName, clientId, apiKey }, ctx) {
  if (!storeCode || !/^[a-z0-9][a-z0-9_-]{1,31}$/.test(storeCode)) {
    throw badRequest('店铺代码需为 2-32 位小写字母、数字、下划线或中划线');
  }
  if (!storeName) throw badRequest('请填写店铺名称');
  if (!clientId || !apiKey) throw badRequest('请填写 Ozon Client-Id 与 Api-Key');
  const exists = await db.get('SELECT id FROM stores WHERE store_code = ?', [storeCode]);
  if (exists) throw conflict('店铺代码已存在');
  const ts = nowIso();
  const r = await db.run(
    `INSERT INTO stores (store_code, store_name, client_id_encrypted, api_key_encrypted,
                         encryption_key_version, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'v1', 1, ?, ?)`,
    [storeCode, storeName, encryptSecret(clientId, ctx.secret), encryptSecret(apiKey, ctx.secret), ts, ts],
  );
  await recordAudit(db, {
    actorId: ctx.user.id, action: 'store.create', entityType: 'store',
    entityId: String(r.lastInsertRowid), requestId: ctx.requestId,
  });
  const row = await db.get('SELECT * FROM stores WHERE id = ?', [r.lastInsertRowid]);
  return toPublic(row, ctx.secret);
}

export async function updateStore(db, id, patch, ctx) {
  const row = await db.get('SELECT * FROM stores WHERE id = ?', [id]);
  if (!row) throw notFound('店铺不存在');
  const sets = [];
  const params = [];
  if (patch.store_name != null) { sets.push('store_name = ?'); params.push(patch.store_name); }
  if (patch.currency_code !== undefined) { sets.push('currency_code = ?'); params.push(patch.currency_code || null); }
  if (patch.is_active != null) { sets.push('is_active = ?'); params.push(patch.is_active ? 1 : 0); }
  if (patch.client_id) { sets.push('client_id_encrypted = ?'); params.push(encryptSecret(patch.client_id, ctx.secret)); }
  if (patch.api_key) { sets.push('api_key_encrypted = ?'); params.push(encryptSecret(patch.api_key, ctx.secret)); }
  if (!sets.length) return toPublic(row, ctx.secret);
  sets.push('updated_at = ?'); params.push(nowIso());
  params.push(id);
  await db.run(`UPDATE stores SET ${sets.join(', ')} WHERE id = ?`, params);
  await recordAudit(db, {
    storeId: Number(id), actorId: ctx.user.id, action: 'store.update',
    entityType: 'store', entityId: String(id), requestId: ctx.requestId,
    details: { fields: Object.keys(patch) },
  });
  return toPublic(await db.get('SELECT * FROM stores WHERE id = ?', [id]), ctx.secret);
}

export async function testStoreConnection(db, id, ctx) {
  const row = await db.get('SELECT * FROM stores WHERE id = ?', [id]);
  if (!row) throw notFound('店铺不存在');
  const clientId = decryptSecret(row.client_id_encrypted, ctx.secret);
  const apiKey = decryptSecret(row.api_key_encrypted, ctx.secret);
  let status = 'failed';
  let message = '';
  let roles = [];
  try {
    const res = await fetch(`${OZON_HOST}/v1/roles`, {
      method: 'POST',
      headers: { 'Client-Id': clientId, 'Api-Key': apiKey, 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    if (!res.ok) {
      message = `HTTP ${res.status}: ${text.slice(0, 300)}`;
    } else {
      const data = JSON.parse(text);
      roles = (data.roles || []).map((r) => r.name);
      status = 'ok';
      message = `连接成功，${roles.length} 个角色`;
    }
  } catch (err) {
    message = err.name === 'TimeoutError' ? '连接超时' : err.message;
  }
  const ts = nowIso();
  await db.run(
    `UPDATE stores SET last_connection_at = ?, last_connection_status = ?, last_connection_message = ?, updated_at = ?
      WHERE id = ?`,
    [ts, status, message, ts, id],
  );
  await recordAudit(db, {
    storeId: Number(id), actorId: ctx.user.id, action: 'store.test_connection',
    entityType: 'store', entityId: String(id), requestId: ctx.requestId,
    details: { status, message },
  });
  return { ok: status === 'ok', status, message, roles, checked_at: ts };
}
