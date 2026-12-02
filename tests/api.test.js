import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';

test('健康检查公开可访问', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  const r = await c.request('/api/v1/system/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.node, process.version);
  assert.ok(r.json.sqlite);
});

test('未登录访问受保护接口返回 401', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  const r = await c.request('/api/v1/stores');
  assert.equal(r.status, 401);
  assert.equal(r.json.error.code, 'unauthorized');
});

test('错误密码登录失败', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  const r = await c.login('admin', 'wrong-password');
  assert.equal(r.status, 401);
});

test('登录成功后可读取当前用户', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  const login = await c.login();
  assert.equal(login.status, 200);
  assert.equal(login.json.user.username, 'admin');
  assert.equal(login.json.user.role, 'admin');

  const me = await c.request('/api/v1/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.json.user.username, 'admin');
  assert.ok(me.json.csrf_token);
});

test('创建店铺：无 CSRF 被拒绝，携带 CSRF 成功且密钥脱敏', async (t) => {
  const { base, db } = await startTestServer(t);
  const c = client(base);
  await c.login();

  const body = {
    store_code: 'main',
    store_name: 'Test Store',
    client_id: '2958053',
    api_key: 'abcdef12-3456-7890-abcd-ef1234567890',
  };

  const noCsrf = await c.request('/api/v1/stores', { method: 'POST', body, noCsrf: true });
  assert.equal(noCsrf.status, 403);

  const created = await c.request('/api/v1/stores', { method: 'POST', body });
  assert.equal(created.status, 201);
  assert.equal(created.json.store.store_code, 'main');
  assert.equal(created.json.store.client_id_masked, '295****053');
  assert.equal(JSON.stringify(created.json).includes(body.api_key), false);

  const row = await db.get('SELECT client_id_encrypted, api_key_encrypted FROM stores WHERE store_code = ?', ['main']);
  assert.ok(row.client_id_encrypted.startsWith('v1:'));
  assert.equal(row.client_id_encrypted.includes('2958053'), false);
  assert.equal(row.api_key_encrypted.includes(body.api_key), false);

  const list = await c.request('/api/v1/stores');
  assert.equal(list.status, 200);
  assert.equal(list.json.items.length, 1);
});

test('重复店铺代码返回 409', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  await c.login();
  const body = { store_code: 'dup', store_name: 'A', client_id: '1', api_key: '2' };
  assert.equal((await c.request('/api/v1/stores', { method: 'POST', body })).status, 201);
  const again = await c.request('/api/v1/stores', { method: 'POST', body });
  assert.equal(again.status, 409);
});

test('测试连接：使用桩 fetch 返回角色', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  await c.login();
  const created = await c.request('/api/v1/stores', {
    method: 'POST',
    body: { store_code: 'stub', store_name: 'Stub', client_id: '1', api_key: '2' },
  });
  const id = created.json.store.id;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ roles: [{ name: 'Product' }, { name: 'Report' }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
  t.after(() => { globalThis.fetch = originalFetch; });

  const r = await c.request(`/api/v1/stores/${id}/test`, { method: 'POST' });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.deepEqual(r.json.roles, ['Product', 'Report']);
});

test('退出登录后会话失效', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  await c.login();
  assert.equal((await c.request('/api/v1/auth/me')).status, 200);
  const out = await c.request('/api/v1/auth/logout', { method: 'POST' });
  assert.equal(out.status, 200);
  assert.equal((await c.request('/api/v1/auth/me')).status, 401);
});
