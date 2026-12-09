import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider } from '../src/services/generation.js';

test('1,200 个商品：列表分页与搜索性能', async (t) => {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  const store = await admin.request('/api/v1/stores', {
    method: 'POST', body: { store_code: 'perf', store_name: 'Perf', client_id: '1', api_key: '2' },
  });
  const storeId = store.json.store.id;
  const ts = new Date().toISOString();

  const tx = [];
  for (let i = 0; i < 1200; i += 1) {
    tx.push({
      sql: `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, images_json, raw_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, '[]', '{}', ?, ?)`,
      params: [storeId, `PERF-${i}`, 100000 + i, 200000 + i, `Тестовый товар ${i}`, ts, ts],
    });
  }
  await s.db.tx(tx);

  const t1 = Date.now();
  const page = await admin.request('/api/v1/products?limit=20&offset=1000');
  const pageMs = Date.now() - t1;
  assert.equal(page.status, 200);
  assert.equal(page.json.total, 1200);
  assert.equal(page.json.items.length, 20);
  assert.ok(pageMs < 2000, `分页耗时 ${pageMs}ms`);

  const t2 = Date.now();
  const search = await admin.request('/api/v1/products?search=PERF-1199');
  const searchMs = Date.now() - t2;
  assert.equal(search.json.total, 1);
  assert.ok(searchMs < 1500, `搜索耗时 ${searchMs}ms`);
});

test('批量 20 个商品 Mock 生图', async (t) => {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  const store = await admin.request('/api/v1/stores', {
    method: 'POST', body: { store_code: 'batch', store_name: 'Batch', client_id: '1', api_key: '2' },
  });
  const storeId = store.json.store.id;
  const ts = new Date().toISOString();
  const ids = [];
  for (let i = 0; i < 20; i += 1) {
    const r = await s.db.run(
      `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, images_json, raw_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '[]', '{}', ?, ?)`,
      [storeId, `B-${i}`, 300000 + i, 400000 + i, `Товар ${i}`, ts, ts],
    );
    ids.push(r.lastInsertRowid);
  }

  const started = Date.now();
  const { taskIds } = await createBatch(s.db, {
    storeId, productIds: ids, imageType: 'scene', model: 'mock-model', providerMode: 'mock',
  });
  const provider = createProvider(s.db, s.config, { mock: true });
  for (const id of taskIds) {
    await runGenerationItem(s.db, s.config, { generationTaskId: id, provider });
  }
  const elapsed = Date.now() - started;

  const { n } = await s.db.get('SELECT COUNT(*) AS n FROM generation_outputs');
  assert.equal(Number(n), 20);
  assert.ok(elapsed < 15000, `20 个商品耗时 ${elapsed}ms`);
});
