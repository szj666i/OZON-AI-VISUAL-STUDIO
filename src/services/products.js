import { decryptSecret, nowIso } from '../lib/crypto.js';
import { notFound } from '../lib/errors.js';
import { createOzonClient } from './ozon-client.js';

const SQL_UPSERT = `INSERT INTO products (
  store_id, offer_id, product_id, sku, name_ru, status_code, status_name, is_archived,
  description_category_id, type_id, price_raw, old_price_raw, min_price_raw, currency_code,
  created_at_ozon, updated_at_ozon, images_json, raw_json, last_synced_at, created_at, updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(store_id, offer_id) DO UPDATE SET
  product_id = excluded.product_id, sku = excluded.sku, name_ru = excluded.name_ru,
  status_code = excluded.status_code, status_name = excluded.status_name, is_archived = excluded.is_archived,
  description_category_id = excluded.description_category_id, type_id = excluded.type_id,
  price_raw = excluded.price_raw, old_price_raw = excluded.old_price_raw, min_price_raw = excluded.min_price_raw,
  currency_code = excluded.currency_code, created_at_ozon = excluded.created_at_ozon,
  updated_at_ozon = excluded.updated_at_ozon, images_json = excluded.images_json, raw_json = excluded.raw_json,
  last_synced_at = excluded.last_synced_at, updated_at = excluded.updated_at`;

function toInt(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function productStatement(storeId, item, ts) {
  const statuses = item.statuses || {};
  return {
    sql: SQL_UPSERT,
    params: [
      storeId,
      String(item.offer_id || ''),
      toInt(item.id),
      toInt(item.sku),
      item.name || null,
      statuses.status || null,
      statuses.status_name || null,
      item.is_archived ? 1 : 0,
      toInt(item.description_category_id),
      toInt(item.type_id),
      item.price != null ? String(item.price) : null,
      item.old_price != null ? String(item.old_price) : null,
      item.min_price != null ? String(item.min_price) : null,
      item.currency_code || null,
      item.created_at || null,
      item.updated_at || null,
      JSON.stringify(Array.isArray(item.images) ? item.images : []),
      JSON.stringify(item).slice(0, 200000),
      ts, ts, ts,
    ],
  };
}

export async function runProductSync(db, config, {
  storeId, createdBy = null, logger = null, client = null, syncType = 'full',
}) {
  const store = await db.get('SELECT * FROM stores WHERE id = ?', [storeId]);
  if (!store) throw notFound('店铺不存在');

  const ozon = client || createOzonClient({
    clientId: decryptSecret(store.client_id_encrypted, config.appSecret),
    apiKey: decryptSecret(store.api_key_encrypted, config.appSecret),
  });

  const startedAt = nowIso();
  const job = await db.run(
    `INSERT INTO sync_jobs (store_id, sync_type, status, created_by, started_at)
     VALUES (?, ?, 'running', ?, ?)`,
    [storeId, syncType, createdBy, startedAt],
  );
  const jobId = job.lastInsertRowid;

  try {
    const listItems = [];
    let lastId = '';
    for (let page = 0; page < 50; page += 1) {
      const res = await ozon.call('/v3/product/list', {
        filter: { visibility: 'ALL' }, last_id: lastId, limit: 1000,
      });
      const result = res.result || {};
      const batch = result.items || [];
      listItems.push(...batch);
      lastId = result.last_id || '';
      const total = Number(result.total_items ?? result.total ?? 0);
      if (!batch.length || !lastId || (total && listItems.length >= total)) break;
    }

    const ids = listItems.map((i) => String(i.product_id));
    const details = [];
    for (let i = 0; i < ids.length; i += 1000) {
      const chunk = ids.slice(i, i + 1000);
      const res = await ozon.call('/v3/product/info/list', {
        product_id: chunk, offer_id: [], sku: [],
      });
      const items = res.items || res.result?.items || [];
      details.push(...items);
    }

    const ts = nowIso();
    const tx = details.map((item) => productStatement(storeId, item, ts));
    if (tx.length) await db.tx(tx);

    await db.run(
      `UPDATE sync_jobs SET status = 'succeeded', total_count = ?, success_count = ?, finished_at = ?
        WHERE id = ?`,
      [details.length, details.length, nowIso(), jobId],
    );
    logger?.info?.('商品同步完成', { storeId, jobId, count: details.length });
    return { jobId, total: details.length, listed: listItems.length };
  } catch (err) {
    await db.run(
      `UPDATE sync_jobs SET status = 'failed', error_summary = ?, finished_at = ? WHERE id = ?`,
      [String(err.message).slice(0, 1000), nowIso(), jobId],
    );
    throw err;
  }
}

export async function listProducts(db, {
  storeId, search = '', status = '', limit = 50, offset = 0,
}) {
  const where = ['store_id = ?'];
  const params = [storeId];
  if (search) {
    where.push('(offer_id LIKE ? OR name_ru LIKE ? OR CAST(sku AS TEXT) LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (status) { where.push('status_code = ?'); params.push(status); }
  const clause = where.join(' AND ');
  const items = await db.all(
    `SELECT id, store_id, offer_id, product_id, sku, name_ru, name_zh, status_code, status_name,
            is_archived, price_raw, old_price_raw, currency_code, rating, created_at_ozon, images_json, last_synced_at
       FROM products WHERE ${clause}
      ORDER BY created_at_ozon DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  const { n } = await db.get(`SELECT COUNT(*) AS n FROM products WHERE ${clause}`, params);
  return {
    total: Number(n),
    items: items.map((r) => ({
      id: r.id,
      offer_id: r.offer_id,
      sku: r.sku,
      name_ru: r.name_ru,
      name_zh: r.name_zh,
      status: r.status_name || r.status_code,
      status_code: r.status_code,
      is_archived: Boolean(r.is_archived),
      price: r.price_raw,
      old_price: r.old_price_raw,
      currency: r.currency_code,
      rating: r.rating,
      created_at: r.created_at_ozon,
      image: (JSON.parse(r.images_json || '[]'))[0] || null,
      last_synced_at: r.last_synced_at,
    })),
  };
}

export async function getProduct(db, storeId, id) {
  const row = await db.get('SELECT * FROM products WHERE id = ? AND store_id = ?', [id, storeId]);
  if (!row) throw notFound('商品不存在');
  const images = JSON.parse(row.images_json || '[]');
  const raw = JSON.parse(row.raw_json || '{}');
  return {
    id: row.id,
    offer_id: row.offer_id,
    product_id: row.product_id,
    sku: row.sku,
    name_ru: row.name_ru,
    name_zh: row.name_zh,
    status: row.status_name || row.status_code,
    is_archived: Boolean(row.is_archived),
    category_id: row.description_category_id,
    type_id: row.type_id,
    price: row.price_raw,
    old_price: row.old_price_raw,
    min_price: row.min_price_raw,
    currency: row.currency_code,
    rating: row.rating,
    created_at: row.created_at_ozon,
    updated_at: row.updated_at_ozon,
    images,
    description_category_id: row.description_category_id,
    raw,
    last_synced_at: row.last_synced_at,
  };
}
