import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';

test('管理员创建用户、列表与角色变更', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();

  const created = await admin.request('/api/v1/users', {
    method: 'POST',
    body: { username: 'operator1', password: 'password123', display_name: '运营一号', role: 'operator' },
  });
  assert.equal(created.status, 201);

  const list = await admin.request('/api/v1/users');
  assert.equal(list.status, 200);
  assert.ok(list.json.items.some((u) => u.username === 'operator1'));

  const id = created.json.id;
  const updated = await admin.request(`/api/v1/users/${id}`, {
    method: 'PATCH', body: { role: 'viewer', is_active: false },
  });
  assert.equal(updated.status, 200);
  const after = (await admin.request('/api/v1/users')).json.items.find((u) => u.id === id);
  assert.equal(after.role, 'viewer');
  assert.equal(after.is_active, false);
});

test('重复用户名返回 409，弱密码返回 400', async (t) => {
  const { base } = await startTestServer(t);
  const c = client(base);
  await c.login();
  const body = { username: 'dupuser', password: 'password123', role: 'operator' };
  assert.equal((await c.request('/api/v1/users', { method: 'POST', body })).status, 201);
  assert.equal((await c.request('/api/v1/users', { method: 'POST', body })).status, 409);

  const weak = await c.request('/api/v1/users', {
    method: 'POST', body: { username: 'weakuser', password: '123', role: 'operator' },
  });
  assert.equal(weak.status, 400);
});

test('新用户可登录，修改密码后旧会话失效', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();
  await admin.request('/api/v1/users', {
    method: 'POST',
    body: { username: 'user2', password: 'password123', display_name: 'User 2', role: 'operator' },
  });

  const u = client(base);
  const login = await u.login('user2', 'password123');
  assert.equal(login.status, 200);
  assert.equal(login.json.user.role, 'operator');

  const changed = await u.request('/api/v1/auth/password', {
    method: 'POST', body: { oldPassword: 'password123', newPassword: 'newpassword123' },
  });
  assert.equal(changed.status, 200);

  const after = await u.request('/api/v1/auth/me');
  assert.equal(after.status, 401);

  const oldLogin = client(base);
  assert.equal((await oldLogin.login('user2', 'password123')).status, 401);
  assert.equal((await oldLogin.login('user2', 'newpassword123')).status, 200);
});

test('非管理员无法访问用户管理', async (t) => {
  const { base } = await startTestServer(t);
  const admin = client(base);
  await admin.login();
  await admin.request('/api/v1/users', {
    method: 'POST', body: { username: 'op3', password: 'password123', role: 'operator' },
  });

  const op = client(base);
  await op.login('op3', 'password123');
  const r = await op.request('/api/v1/users');
  assert.equal(r.status, 403);
});
