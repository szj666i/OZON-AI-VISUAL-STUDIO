import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { _clearAll } from '../src/lib/rate-limit.js';

test('登录失败 10 次后触发限流', async (t) => {
  _clearAll();
  const { base } = await startTestServer(t);
  const c = client(base);
  for (let i = 0; i < 10; i += 1) {
    const r = await c.login('admin', 'wrong');
    assert.equal(r.status, 401, `第 ${i + 1} 次应仍为 401`);
  }
  const blocked = await c.login('admin', 'admin123');
  assert.equal(blocked.status, 429);
  assert.equal(blocked.json.error.code, 'rate_limited');

  _clearAll();
  const ok = await c.login('admin', 'admin123');
  assert.equal(ok.status, 200);
});
