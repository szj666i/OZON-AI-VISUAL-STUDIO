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

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export async function syncProductComponents(db, { storeId, client, products, logger = null }) {
  const ts = nowIso();
  const stats = { attributes: 0, stock: 0, rating: 0, errors: [] };
  const offers = products.map((p) => p.offer_id).filter(Boolean);

  for (const part of chunk(offers, 50)) {
    try {
      const res = await client.call('/v4/product/info/attributes', {
        filter: { offer_id: part, product_id: [], sku: [] }, limit: 1000, last_id: '',
      });
      const items = res.result || res.items || [];
      const tx = [];
      for (const item of items) {
        const prow = await db.get('SELECT id FROM products WHERE store_id = ? AND offer_id = ?', [storeId, item.offer_id]);
        if (!prow) continue;
        tx.push({ sql: 'DELETE FROM product_attributes WHERE product_id = ?', params: [prow.id] });
        const attrs = item.attributes || [];
        attrs.forEach((a, ai) => {
          const values = Array.isArray(a.values) && a.values.length ? a.values : [{}];
          values.forEach((v, vi) => {
            tx.push({
              sql: `INSERT OR REPLACE INTO product_attributes
                    (product_id, attribute_id, complex_id, attribute_name_ru, value_text, dictionary_value_id,
                     unit, value_index, raw_attribute_json, synced_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              params: [prow.id, a.id ?? null, a.complex_id ?? null, a.name || null,
                v.value ?? null, v.dictionary_value_id ?? null, a.unit || null,
                ai * 1000 + vi, JSON.stringify(a).slice(0, 20000), ts],
            });
          });
        });
        stats.attributes += 1;
      }
      if (tx.length) await db.tx(tx);
    } catch (err) {
      stats.errors.push('attributes: ' + err.message);
    }
  }

  for (const part of chunk(offers, 100)) {
    try {
      const res = await client.call('/v4/product/info/stocks', {
        filter: { offer_id: part, visibility: 'ALL' }, limit: 1000, cursor: '',
      });
      const items = res.items || res.result?.items || [];
      const tx = [];
      for (const item of items) {
        const prow = await db.get('SELECT id FROM products WHERE store_id = ? AND offer_id = ?', [storeId, item.offer_id]);
        if (!prow) continue;
        tx.push({ sql: 'DELETE FROM product_stock_current WHERE product_id = ?', params: [prow.id] });
        for (const st of item.stocks || []) {
          tx.push({
            sql: `INSERT OR REPLACE INTO product_stock_current
                  (product_id, fulfillment_type, warehouse_id, warehouse_name, present_quantity,
                   reserved_quantity, free_quantity, source_payload_json, synced_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            params: [prow.id, st.type || 'fbs', String((st.warehouse_ids && st.warehouse_ids[0]) || st.type || 'unknown'), st.warehouse_name || null,
              st.present ?? null, st.reserved ?? null,
              st.free ?? (st.present != null && st.reserved != null ? st.present - st.reserved : null),
              JSON.stringify(st).slice(0, 5000), ts],
          });
        }
        stats.stock += 1;
      }
      if (tx.length) await db.tx(tx);
    } catch (err) {
      stats.errors.push('stock: ' + err.message);
    }
  }

  const skus = products.map((p) => p.sku).filter(Boolean);
  for (const part of chunk(skus, 100)) {
    try {
      const res = await client.call('/v1/product/rating-by-sku', { skus: part });
      const items = res.products || res.result?.products || [];
      const tx = [];
      for (const item of items) {
        const prow = await db.get('SELECT id FROM products WHERE store_id = ? AND sku = ?', [storeId, item.sku]);
        if (!prow) continue;
        tx.push({
          sql: `INSERT OR REPLACE INTO product_content_ratings
                (product_id, sku, rating_value, groups_json, raw_payload_json, synced_at)
                VALUES (?, ?, ?, ?, ?, ?)`,
          params: [prow.id, item.sku, item.rating ?? null, JSON.stringify(item.groups || []),
            JSON.stringify(item).slice(0, 20000), ts],
        });
        stats.rating += 1;
      }
      if (tx.length) await db.tx(tx);
    } catch (err) {
      stats.errors.push('rating: ' + err.message);
    }
  }

  if (stats.errors.length) logger?.warn?.('商品分项同步存在失败', { errors: stats.errors.slice(0, 5) });
  return stats;
}

export async function syncProductDescription(db, { storeId, client, product, logger = null }) {
  const ts = nowIso();
  try {
    const res = await client.call('/v1/product/info/description', { offer_id: product.offer_id });
    const r = res.result || res;
    await db.run(
      `INSERT OR REPLACE INTO product_descriptions
        (product_id, short_description, description, rich_content_json, source_payload_json, synced_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [product.id, r.short_description ?? null, r.description ?? null,
        r.rich_content_json ? JSON.stringify(r.rich_content_json) : null,
        JSON.stringify(r).slice(0, 200000), ts],
    );
    return true;
  } catch (err) {
    logger?.warn?.('商品描述同步失败', { offerId: product.offer_id, message: err.message });
    return false;
  }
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

    const componentStats = await syncProductComponents(db, {
      storeId, client: ozon, products: details, logger,
    });

    await db.run(
      `UPDATE sync_jobs SET status = 'succeeded', total_count = ?, success_count = ?, finished_at = ?
        WHERE id = ?`,
      [details.length, details.length, nowIso(), jobId],
    );
    logger?.info?.('商品同步完成', { storeId, jobId, count: details.length });
    return { jobId, total: details.length, listed: listItems.length, components: componentStats };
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
    where.push('(offer_id LIKE ? OR name_ru LIKE ? OR name_zh LIKE ? OR CAST(sku AS TEXT) LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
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
  const desc = await db.get('SELECT * FROM product_descriptions WHERE product_id = ?', [row.id]);
  const attributes = await db.all(
    `SELECT attribute_id, complex_id, attribute_name_ru, value_text, dictionary_value_id, unit, value_index
       FROM product_attributes WHERE product_id = ? ORDER BY attribute_id, value_index`, [row.id]);
  const stock = await db.all(
    `SELECT fulfillment_type, warehouse_id, warehouse_name, present_quantity, reserved_quantity, free_quantity
       FROM product_stock_current WHERE product_id = ?`, [row.id]);
  const rating = await db.get('SELECT * FROM product_content_ratings WHERE product_id = ?', [row.id]);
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
    description: desc ? {
      short: desc.short_description,
      full: desc.description,
      rich_content: desc.rich_content_json ? JSON.parse(desc.rich_content_json) : null,
      synced_at: desc.synced_at,
    } : null,
    attributes: attributes.map((a) => ({
      id: a.attribute_id,
      complex_id: a.complex_id,
      name: a.attribute_name_ru,
      value: a.value_text,
      dictionary_value_id: a.dictionary_value_id,
      unit: a.unit,
    })),
    stock: stock.map((st) => ({
      type: st.fulfillment_type,
      warehouse: st.warehouse_name || st.warehouse_id,
      present: st.present_quantity,
      reserved: st.reserved_quantity,
      free: st.free_quantity,
    })),
    rating: rating ? { value: rating.rating_value, groups: JSON.parse(rating.groups_json || '[]'), synced_at: rating.synced_at } : null,
    raw,
    last_synced_at: row.last_synced_at,
  };
}

export async function syncSingleProduct(db, config, {
  storeId, productId, client = null, logger = null, includeDescription = true,
}) {
  const existing = await db.get('SELECT * FROM products WHERE id = ? AND store_id = ?', [productId, storeId]);
  if (!existing) throw notFound('商品不存在');
  const store = await db.get('SELECT * FROM stores WHERE id = ?', [storeId]);
  if (!store) throw notFound('店铺不存在');
  const ozon = client || createOzonClient({
    clientId: decryptSecret(store.client_id_encrypted, config.appSecret),
    apiKey: decryptSecret(store.api_key_encrypted, config.appSecret),
  });

  const res = await ozon.call('/v3/product/info/list', { product_id: [], offer_id: [existing.offer_id], sku: [] });
  const item = (res.items || res.result?.items || [])[0];
  if (!item) throw notFound('Ozon 未返回该商品');
  const ts = nowIso();
  await db.run(productStatement(storeId, item, ts).sql, productStatement(storeId, item, ts).params);
  const row = await db.get('SELECT * FROM products WHERE store_id = ? AND offer_id = ?', [storeId, existing.offer_id]);
  const components = await syncProductComponents(db, { storeId, client: ozon, products: [item], logger });
  let description = false;
  if (includeDescription) description = await syncProductDescription(db, { storeId, client: ozon, product: row, logger });
  return { product_id: row.id, components, description };
}
