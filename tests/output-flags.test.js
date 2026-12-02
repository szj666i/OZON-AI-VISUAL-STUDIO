import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider } from '../src/services/generation.js';

async function makeOutput(t) {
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
     VALUES (?, 'OFF-1', 111, 222, 'Товар', ?, '{}', ?, ?)`,
    [storeId, JSON.stringify(['https://cdn.example.com/original.jpg']), ts, ts],
  );
  const { taskIds } = await createBatch(s.db, {
    storeId, productIds: [p.lastInsertRowid], imageType: 'main_image', model: 'mock-model',
  });
  await runGenerationItem(s.db, s.config, {
    generationTaskId: taskIds[0], provider: createProvider(s.db, s.config, { mock: true }),
  });
  const output = await s.db.get('SELECT * FROM generation_outputs WHERE generation_task_id = ?', [taskIds[0]]);
  return { ...s, admin, storeId, output };
}

test('结果详情包含原图与标记状态', async (t) => {
  const { admin, output } = await makeOutput(t);
  const r = await admin.request(`/api/v1/outputs/${output.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.output.original_image, 'https://cdn.example.com/original.jpg');
  assert.equal(r.json.output.is_favorite, false);
  assert.equal(r.json.output.is_discarded, false);
  assert.equal(r.json.output.review_status, 'pending');
});

test('收藏与废弃标记影响列表', async (t) => {
  const { admin, output } = await makeOutput(t);
  const f = await admin.request(`/api/v1/outputs/${output.id}/flags`, {
    method: 'POST', body: { favorite: true },
  });
  assert.equal(f.status, 200);

  let list = await admin.request('/api/v1/outputs');
  assert.equal(list.json.items[0].is_favorite, true);
  assert.equal(list.json.items.length, 1);

  await admin.request(`/api/v1/outputs/${output.id}/flags`, { method: 'POST', body: { discarded: true } });
  list = await admin.request('/api/v1/outputs');
  assert.equal(list.json.items.length, 0);

  const withDiscarded = await admin.request('/api/v1/outputs?include_discarded=1');
  assert.equal(withDiscarded.json.items.length, 1);
  assert.equal(withDiscarded.json.items[0].is_discarded, true);
});

test('审核清单随审核记录保存', async (t) => {
  const { admin, output } = await makeOutput(t);
  const review = await admin.request(`/api/v1/outputs/${output.id}/review`, {
    method: 'POST',
    body: { decision: 'approved', checklist: { subject: true, ratio: true, color: false } },
  });
  assert.equal(review.status, 200);
  const history = await admin.request(`/api/v1/outputs/${output.id}/reviews`);
  assert.equal(history.json.items[0].checklist.subject, true);
  assert.equal(history.json.items[0].checklist.color, false);
});
