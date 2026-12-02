import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { runProductSync, syncSingleProduct } from '../src/services/products.js';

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
      if (path === '/v4/product/info/attributes') {
        return {
          result: details.map((d) => ({
            offer_id: d.offer_id,
            attributes: [
              { id: 1, name: '品牌', values: [{ value: 'GradMar', dictionary_value_id: 10 }] },
              { id: 2, name: '材质', values: [{ value: '塑料' }] },
            ],
          })),
        };
      }
      if (path === '/v4/product/info/stocks') {
        return {
          items: details.map((d) => ({
            offer_id: d.offer_id,
            stocks: [{ type: 'fbs', present: 9, reserved: 2, warehouse_ids: [] }],
          })),
        };
      }
      if (path === '/v1/product/rating-by-sku') {
        return { products: details.map((d) => ({ sku: d.sku, rating: 77.5, groups: [] })) };
      }
      if (path === '/v1/product/info/description') {
        return { result: { description: '完整描述', short_description: '短描述' } };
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
  assert.deepEqual(stub.calls.slice(0, 2), ['/v3/product/list', '/v3/product/info/list']);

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


test('分项同步写入属性/库存/评级，详情可读取', async (t) => {
  const { db, config, storeId, admin } = await setup(t);
  await runProductSync(db, config, { storeId, client: stubClient([detail(1, 'A-1', '商品一')]) });

  const attrs = await db.all('SELECT * FROM product_attributes');
  assert.equal(attrs.length, 2);
  const stock = await db.all('SELECT * FROM product_stock_current');
  assert.equal(stock.length, 1);
  assert.equal(stock[0].present_quantity, 9);
  assert.equal(stock[0].fulfillment_type, 'fbs');
  assert.equal(stock[0].free_quantity, 7);
  const rating = await db.get('SELECT * FROM product_content_ratings');
  assert.equal(rating.rating_value, 77.5);

  const list = await admin.request('/api/v1/products');
  const id = list.json.items[0].id;
  const d = await admin.request(`/api/v1/products/${id}`);
  assert.equal(d.json.product.attributes.length, 2);
  assert.equal(d.json.product.stock[0].free, 7);
  assert.equal(d.json.product.rating.value, 77.5);
});

test('单商品同步补全描述', async (t) => {
  const { db, config, storeId, admin } = await setup(t);
  const stub = stubClient([detail(1, 'A-1', '商品一')]);
  await runProductSync(db, config, { storeId, client: stub });
  const list = await admin.request('/api/v1/products');
  const id = list.json.items[0].id;

  const r = await syncSingleProduct(db, config, { storeId, productId: id, client: stub });
  assert.equal(r.description, true);

  const d = await admin.request(`/api/v1/products/${id}`);
  assert.equal(d.json.product.description.full, '完整描述');
  assert.equal(d.json.product.description.short, '短描述');
});
