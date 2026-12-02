import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider } from '../src/services/generation.js';
import { createZip } from '../src/lib/zip.js';

async function makeOutput(t) {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  const store = await admin.request('/api/v1/stores', {
    method: 'POST',
    body: { store_code: 'main', store_name: 'Test', client_id: '1', api_key: '2' },
  });
  const storeId = store.json.store.id;
  const ts = new Date().toISOString();
  const p = await s.db.run(
    `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, images_json, raw_json, created_at, updated_at)
     VALUES (?, 'OFF-1', 111, 222, 'Товар', '[]', '{}', ?, ?)`, [storeId, ts, ts],
  );
  const { batchId, taskIds } = await createBatch(s.db, {
    storeId, productIds: [p.lastInsertRowid], imageType: 'main_image', model: 'mock-model',
  });
  await runGenerationItem(s.db, s.config, {
    generationTaskId: taskIds[0], provider: createProvider(s.db, s.config, { mock: true }),
  });
  const output = await s.db.get('SELECT * FROM generation_outputs WHERE generation_task_id = ?', [taskIds[0]]);
  return { ...s, admin, storeId, productId: p.lastInsertRowid, batchId, output };
}

test('待审核队列返回生成结果', async (t) => {
  const { admin, output } = await makeOutput(t);
  const r = await admin.request('/api/v1/reviews/queue');
  assert.equal(r.status, 200);
  assert.equal(r.json.items.length, 1);
  assert.equal(r.json.items[0].id, output.id);
  assert.match(r.json.items[0].url, /\/assets\/\d+\/content/);
});

test('驳回必须填写理由，驳回后记录审核历史', async (t) => {
  const { admin, output } = await makeOutput(t);
  const bad = await admin.request(`/api/v1/outputs/${output.id}/review`, {
    method: 'POST', body: { decision: 'rejected' },
  });
  assert.equal(bad.status, 400);

  const ok = await admin.request(`/api/v1/outputs/${output.id}/review`, {
    method: 'POST', body: { decision: 'rejected', reason: '主体比例失真' },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.review_status, 'rejected');

  const history = await admin.request(`/api/v1/outputs/${output.id}/reviews`);
  assert.equal(history.json.items.length, 1);
  assert.equal(history.json.items[0].decision, 'rejected');
  assert.equal(history.json.items[0].reason, '主体比例失真');
});

test('审核通过后不可重复通过', async (t) => {
  const { admin, output } = await makeOutput(t);
  const first = await admin.request(`/api/v1/outputs/${output.id}/review`, {
    method: 'POST', body: { decision: 'approved' },
  });
  assert.equal(first.status, 200);
  const second = await admin.request(`/api/v1/outputs/${output.id}/review`, {
    method: 'POST', body: { decision: 'approved' },
  });
  assert.equal(second.status, 400);
});

test('单张下载与 ZIP 批量导出', async (t) => {
  const { base, admin, output } = await makeOutput(t);
  const dl = await fetch(`${base}/api/v1/outputs/${output.id}/download`, {
    headers: { Cookie: '' },
  });
  // 无会话应 401
  assert.equal(dl.status, 401);

  const zip = await admin.request('/api/v1/outputs/export', {
    method: 'POST', body: { ids: [output.id] },
  });
  assert.equal(zip.status, 200);
  assert.equal(zip.headers.get('content-type'), 'application/zip');
});

test('ZIP 结构包含本地文件头与 EOCD', () => {
  const zip = createZip([{ name: 'a.txt', data: Buffer.from('hello') }]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  const eocd = zip.subarray(zip.length - 22);
  assert.equal(eocd.readUInt32LE(0), 0x06054b50);
  assert.equal(eocd.readUInt16LE(8), 1);
});
