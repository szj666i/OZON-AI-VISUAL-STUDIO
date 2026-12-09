import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createTaijiClient, discoverModels, listModels } from '../src/services/taiji.js';

async function setup(t) {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();
  return { ...s, admin };
}

test('保存太极配置：Key 加密存储且页面脱敏', async (t) => {
  const { base, db, admin } = await setup(t);
  const r = await admin.request('/api/v1/taiji/settings', {
    method: 'PUT',
    body: { base_url: 'https://api.aiyung.cn', api_key: 'sk-test-1234567890', is_enabled: true },
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.settings.api_key_masked.startsWith('sk-t'), true);
  assert.equal(JSON.stringify(r.json).includes('1234567890'), false);

  const row = await db.get('SELECT api_key_encrypted FROM taiji_settings WHERE id = 1');
  assert.ok(row.api_key_encrypted.startsWith('v1:'));
  assert.equal(row.api_key_encrypted.includes('1234567890'), false);

  const got = await admin.request('/api/v1/taiji/settings');
  assert.equal(got.json.settings.configured, true);
});

test('拒绝非 https 的 Base URL', async (t) => {
  const { admin } = await setup(t);
  const r = await admin.request('/api/v1/taiji/settings', {
    method: 'PUT',
    body: { base_url: 'http://api.aiyung.cn', api_key: 'sk-x', is_enabled: true },
  });
  assert.equal(r.status, 400);
});

test('模型发现与快照 upsert', async (t) => {
  const { db } = await setup(t);
  const stub = {
    async listModels() {
      return [
        { id: 'gpt-image-2.5', owned_by: 'openai', raw: { id: 'gpt-image-2.5', object: 'model' } },
        { id: 'gpt-image-2.6', owned_by: 'openai', raw: { id: 'gpt-image-2.6', object: 'model' } },
      ];
    },
  };
  const models = await discoverModels(db, stub);
  assert.equal(models.length, 2);
  const rows = await listModels(db);
  assert.equal(rows.length, 2);
  assert.ok(rows.some((m) => m.model_id === 'gpt-image-2.5'));
});

test('文生图响应解析：URL 与 Base64 两种格式', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    return new Response(JSON.stringify({
      data: [
        { url: 'https://cdn.example.com/img1.png', revised_prompt: 'p1' },
        { b64_json: 'aGVsbG8=' },
      ],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const client = createTaijiClient({ baseUrl: 'https://api.example.com', apiKey: 'k', fetchImpl });
  const r = await client.generate({ model: 'm1', prompt: '测试', n: 1 });
  assert.equal(r.images.length, 2);
  assert.equal(r.images[0].url, 'https://cdn.example.com/img1.png');
  assert.equal(r.images[1].b64, 'aGVsbG8=');
  assert.equal(calls[0].url, 'https://api.example.com/v1/images/generations');
  assert.equal(calls[0].body.model, 'm1');
});

test('太极 401 转为可读错误', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ error: { message: 'invalid token' } }), {
    status: 401, headers: { 'Content-Type': 'application/json' },
  });
  const client = createTaijiClient({ baseUrl: 'https://api.example.com', apiKey: 'bad', fetchImpl });
  await assert.rejects(() => client.listModels(), /invalid token/);
});
