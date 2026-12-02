import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { runProductSync } from '../src/services/products.js';

function stubClient(details) {
  return {
    calls: [],
    async call(path) {
      this.calls.push(path);
      if (path === '/v3/product/list') {
        return {
          result: {
            items: details.map((d) => ({ product_id: d.id, offer_id: d.offer_id })),
            last_id: '',
            total_items: details.length,
          },
        };
      }
      if (path === '/v3/product/info/list') {
        return { items: details };
      }
      throw new Error('unexpected path ' + path);
    },
  };
}

function detail(id, offer, name) {
  return {
    id, offer_id: offer, sku: 1000 + id, name,
    statuses: { status: 'price_sent', status_name: 'Продаётся' },
    images: [`https://cdn.example.com/${id}-1.jpg`, `https://cdn.example.com/${id}-2.jpg`],
    primary_image: `https://cdn.example.com/${id}-1.jpg`,
    price: '30.00', old_price: '60.00', min_price: '30.00', currency_code: 'CNY',
    created_at: '2025-11-24T12:59:21Z', updated_at: '2026-11-01T00:00:00Z',
    description_category_id: 17028959, type_id: 96560,
  };
}

async function setup(t) {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  const store = await admin.request('/api/v1/stores', {
    method: 'POST',
    body: { store_code: 'main', store_name: 'Test', client_id: '1', api_key: '2' },
  });
  return { ...s, admin, storeId: store.json.store.id };
}

test('商品同步写入 products 并记录 sync_job', async (t) => {
  const { db, config, storeId } = await setup(t);
  const stub = stubClient([detail(1, 'A-1', '商品一'), detail(2, 'A-2', '商品二')]);
  const r = await runProductSync(db, config, { storeId, client: stub });
  assert.equal(r.total, 2);
  assert.deepEqual(stub.calls, ['/v3/product/list', '/v3/product/info/list']);

  const rows = await db.all('SELECT * FROM products ORDER BY id');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].offer_id, 'A-1');
  assert.equal(rows[0].name_ru, '商品一');
  assert.equal(rows[0].sku, 1001);
  assert.equal(rows[0].price_raw, '30.00');
  assert.equal(JSON.parse(rows[0].images_json).length, 2);

  const job = await db.get('SELECT * FROM sync_jobs ORDER BY id DESC LIMIT 1');
  assert.equal(job.status, 'succeeded');
  assert.equal(job.total_count, 2);
});

test('重复同步为 upsert，不产生重复商品', async (t) => {
  const { db, config, storeId } = await setup(t);
  await runProductSync(db, config, { storeId, client: stubClient([detail(1, 'A-1', '旧名称')]) });
  await runProductSync(db, config, { storeId, client: stubClient([detail(1, 'A-1', '新名称')]) });

  const rows = await db.all('SELECT * FROM products');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name_ru, '新名称');
  const { n } = await db.get('SELECT COUNT(*) AS n FROM sync_jobs');
  assert.equal(n, 2);
});

test('商品列表 API：搜索与分页', async (t) => {
  const { base, db, config, storeId, admin } = await setup(t);
  const items = Array.from({ length: 5 }, (_, i) => detail(i + 1, `OFF-${i + 1}`, `商品${i + 1}`));
  await runProductSync(db, config, { storeId, client: stubClient(items) });

  const all = await admin.request('/api/v1/products?limit=2');
  assert.equal(all.status, 200);
  assert.equal(all.json.total, 5);
  assert.equal(all.json.items.length, 2);

  const search = await admin.request('/api/v1/products?search=OFF-3');
  assert.equal(search.json.total, 1);
  assert.equal(search.json.items[0].offer_id, 'OFF-3');

  const detailRes = await admin.request(`/api/v1/products/${search.json.items[0].id}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.json.product.images.length, 2);
});
