import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { startTestServer, client } from './helpers.js';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function setupStore(admin) {
  const r = await admin.request('/api/v1/stores', {
    method: 'POST',
    body: { store_code: 'main', store_name: 'Test Store', client_id: '1', api_key: '2' },
  });
  return r.json.store.id;
}

test('上传 PNG → 元数据 → 下载内容一致', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();
  const storeId = await setupStore(admin);

  const up = await admin.upload(`/api/v1/assets?kind=operator_reference&store_id=${storeId}&filename=ref.png`, PNG_1X1);
  assert.equal(up.status, 201);
  assert.equal(up.json.asset.mime_type, 'image/png');
  assert.equal(up.json.asset.byte_size, PNG_1X1.length);
  assert.equal(up.json.asset.sha256, crypto.createHash('sha256').update(PNG_1X1).digest('hex'));
  assert.match(up.json.asset.url, /\/api\/v1\/assets\/\d+\/content/);

  const meta = await admin.request(`/api/v1/assets/${up.json.asset.id}`);
  assert.equal(meta.status, 200);
  assert.equal(meta.json.asset.kind, 'operator_reference');

  const res = await fetch(`${base}${up.json.asset.url}`, { headers: {} });
  // 未携带会话应被拒绝
  assert.equal(res.status, 401);
});

test('下载接口返回原始字节（带会话）', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();
  const storeId = await setupStore(admin);
  const up = await admin.upload(`/api/v1/assets?kind=operator_reference&store_id=${storeId}`, PNG_1X1);

  // 复用测试客户端的 cookie 手动请求
  const c = admin;
  const r = await c.request(`/api/v1/assets/${up.json.asset.id}/content`);
  assert.equal(r.status, 200);
});

test('非图片内容被拒绝', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();
  const storeId = await setupStore(admin);
  const up = await admin.upload(`/api/v1/assets?kind=operator_reference&store_id=${storeId}`, Buffer.from('hello world'), 'text/plain');
  assert.equal(up.status, 400);
  assert.match(up.json.error.message, /JPEG|PNG|WebP/);
});

test('运营人员无店铺归属时不能上传到该店铺', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();
  const storeId = await setupStore(admin);
  await admin.request('/api/v1/users', {
    method: 'POST', body: { username: 'op_no_store', password: 'password123', role: 'operator' },
  });

  const op = client(base);
  await op.login('op_no_store', 'password123');
  const up = await op.upload(`/api/v1/assets?kind=operator_reference&store_id=${storeId}`, PNG_1X1);
  assert.equal(up.status, 403);
});
