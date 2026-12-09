import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';

async function setup(t) {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  const store = await admin.request('/api/v1/stores', {
    method: 'POST', body: { store_code: 'main', store_name: 'Test', client_id: '1', api_key: '2' },
  });
  const storeId = store.json.store.id;
  await admin.request('/api/v1/users', {
    method: 'POST', body: { username: 'op1', password: 'password123', role: 'operator' },
  });
  await admin.request('/api/v1/users', {
    method: 'POST', body: { username: 'op2', password: 'password123', role: 'operator' },
  });
  return { ...s, admin, storeId };
}

test('为运营人员分配店铺后可见商品', async (t) => {
  const { base, admin, storeId } = await setup(t);
  const users = (await admin.request('/api/v1/users')).json.items;
  const op1 = users.find((u) => u.username === 'op1');

  const set = await admin.request(`/api/v1/users/${op1.id}/stores`, {
    method: 'PUT', body: { store_ids: [storeId] },
  });
  assert.equal(set.status, 200);
  assert.deepEqual(set.json.store_ids, [storeId]);

  const op = client(base);
  await op.login('op1', 'password123');
  const products = await op.request('/api/v1/products');
  assert.equal(products.status, 200);
  assert.equal(products.json.store_id, storeId);
  const stores = await op.request('/api/v1/stores');
  assert.equal(stores.json.items.length, 1);
});

test('未分配店铺的运营人员访问商品被拒绝', async (t) => {
  const { base } = await setup(t);
  const op = client(base);
  await op.login('op2', 'password123');
  const products = await op.request('/api/v1/products');
  assert.equal(products.status, 403);

  const review = await op.request('/api/v1/reviews/queue');
  assert.equal(review.status, 200);
});

test('取消授权后立即失效', async (t) => {
  const { base, admin, storeId } = await setup(t);
  const users = (await admin.request('/api/v1/users')).json.items;
  const op1 = users.find((u) => u.username === 'op1');
  await admin.request(`/api/v1/users/${op1.id}/stores`, { method: 'PUT', body: { store_ids: [storeId] } });

  const op = client(base);
  await op.login('op1', 'password123');
  assert.equal((await op.request('/api/v1/products')).status, 200);

  await admin.request(`/api/v1/users/${op1.id}/stores`, { method: 'PUT', body: { store_ids: [] } });
  assert.equal((await op.request('/api/v1/products')).status, 403);
});

test('任务详情返回 payload 与尝试记录', async (t) => {
  const { admin, db } = await setup(t);
  const ts = new Date().toISOString();
  const r = await db.run(
    `INSERT INTO task_jobs (task_type, status, payload_json, created_at) VALUES ('test.ok', 'failed', '{"a":1}', ?)`,
    [ts],
  );
  const detail = await admin.request(`/api/v1/tasks/${r.lastInsertRowid}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.json.task.payload.a, 1);
  assert.ok(Array.isArray(detail.json.attempts));
});
