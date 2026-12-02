import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch } from '../src/services/generation-batch.js';

async function setup(t) {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  const store = await admin.request('/api/v1/stores', {
    method: 'POST', body: { store_code: 'main', store_name: 'Test', client_id: '1', api_key: '2' },
  });
  const storeId = store.json.store.id;
  const ts = new Date().toISOString();
  const p = await s.db.run(
    `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, images_json, raw_json, created_at, updated_at)
     VALUES (?, 'OFF-1', 111, 222, 'Тестовый товар', '[]', '{}', ?, ?)`, [storeId, ts, ts],
  );
  return { ...s, admin, storeId, productId: p.lastInsertRowid };
}

test('生成前提示词预览（模板 + 默认）', async (t) => {
  const { admin, productId } = await setup(t);
  const tpl = await admin.request('/api/v1/prompt-templates', {
    method: 'POST',
    body: { name: '预览模板', image_type: 'main_image', text: '为 {{product_name_ru}} 生成{{image_type}}，{{missing_var}}' },
  });
  const versionId = tpl.json.template.versions[0].id;

  const withTpl = await admin.request('/api/v1/generations/preview', {
    method: 'POST',
    body: { product_ids: [productId], image_type: 'main_image', template_version_id: versionId, operator_prompt: '白底' },
  });
  assert.equal(withTpl.status, 200);
  assert.match(withTpl.json.items[0].prompt, /Тестовый товар/);
  assert.deepEqual(withTpl.json.items[0].missing_variables, ['missing_var']);

  const noTpl = await admin.request('/api/v1/generations/preview', {
    method: 'POST', body: { product_ids: [productId], image_type: 'scene', operator_prompt: '客厅' },
  });
  assert.match(noTpl.json.items[0].prompt, /商品：Тестовый товар/);
  assert.match(noTpl.json.items[0].prompt, /客厅/);
});

test('商品中文名可维护', async (t) => {
  const { admin, productId } = await setup(t);
  const r = await admin.request(`/api/v1/products/${productId}`, {
    method: 'PATCH', body: { name_zh: '测试商品' },
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.name_zh, '测试商品');
  const list = await admin.request('/api/v1/products?search=OFF-1');
  assert.equal(list.json.items[0].name_zh, '测试商品');
  const byZh = await admin.request('/api/v1/products?search=' + encodeURIComponent('测试商品'));
  assert.equal(byZh.json.total, 1);
});

test('批次取消：排队子任务全部取消', async (t) => {
  const { admin, db, storeId, productId } = await setup(t);
  const ts = new Date().toISOString();
  const p2 = await db.run(
    `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, images_json, raw_json, created_at, updated_at)
     VALUES (?, 'OFF-2', 112, 223, 'Товар 2', '[]', '{}', ?, ?)`, [storeId, ts, ts],
  );
  const { batchId } = await createBatch(db, {
    storeId, productIds: [productId, p2.lastInsertRowid], imageType: 'scene', model: 'mock-model',
  });
  const r = await admin.request(`/api/v1/generations/${batchId}/cancel`, { method: 'POST' });
  assert.equal(r.status, 200);
  assert.equal(r.json.status, 'cancelled');
  const tasks = await db.all('SELECT status FROM generation_tasks WHERE batch_id = ?', [batchId]);
  assert.ok(tasks.every((x) => x.status === 'cancelled'));
  const batch = await db.get('SELECT status FROM generation_batches WHERE id = ?', [batchId]);
  assert.equal(batch.status, 'cancelled');
});
