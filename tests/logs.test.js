import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider } from '../src/services/generation.js';
import { retryFailedBatchTasks } from '../src/services/generation-retry.js';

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
     VALUES (?, 'OFF-1', 111, 222, 'Товар', '[]', '{}', ?, ?)`, [storeId, ts, ts],
  );
  return { ...s, admin, storeId, productId: p.lastInsertRowid };
}

test('日志接口：同步/API/审计', async (t) => {
  const { admin } = await setup(t);
  for (const path of ['/api/v1/logs/sync', '/api/v1/logs/api', '/api/v1/logs/audit']) {
    const r = await admin.request(path);
    assert.equal(r.status, 200, path);
    assert.ok(Array.isArray(r.json.items));
  }
});

test('非管理员不能查看 API/审计日志', async (t) => {
  const { base, admin } = await setup(t);
  await admin.request('/api/v1/users', {
    method: 'POST', body: { username: 'oplog', password: 'password123', role: 'operator' },
  });
  const op = client(base);
  await op.login('oplog', 'password123');
  const api = await op.request('/api/v1/logs/api');
  assert.equal(api.status, 403);
  const audit = await op.request('/api/v1/logs/audit');
  assert.equal(audit.status, 403);
});

test('失败批次可重试失败子任务', async (t) => {
  const { db, config, storeId, productId } = await setup(t);
  const { batchId, taskIds } = await createBatch(db, {
    storeId, productIds: [productId], imageType: 'main_image', model: 'mock-model', providerMode: 'mock',
  });
  const failing = { name: 'stub', async generate() { throw new Error('模拟失败'); } };
  await assert.rejects(runGenerationItem(db, config, { generationTaskId: taskIds[0], provider: failing }));

  let task = await db.get('SELECT * FROM generation_tasks WHERE id = ?', [taskIds[0]]);
  assert.equal(task.status, 'failed');
  const batch = await db.get('SELECT * FROM generation_batches WHERE id = ?', [batchId]);
  assert.equal(batch.status, 'failed');
  assert.equal(batch.provider_mode, 'mock');

  const enqueued = [];
  const fakeRunner = {
    async enqueue(payload) { enqueued.push(payload); return { task: { id: 1 } }; },
  };
  const r = await retryFailedBatchTasks(db, fakeRunner, batchId);
  assert.equal(r.retried, 1);
  task = await db.get('SELECT * FROM generation_tasks WHERE id = ?', [taskIds[0]]);
  assert.equal(task.status, 'queued');
  assert.equal(enqueued.length, 1);
  assert.equal(enqueued[0].payload.mock, true);

  // 重试后可再次成功
  await runGenerationItem(db, config, {
    generationTaskId: taskIds[0], provider: createProvider(db, config, { mock: true }),
  });
  task = await db.get('SELECT * FROM generation_tasks WHERE id = ?', [taskIds[0]]);
  assert.equal(task.status, 'succeeded');
});
