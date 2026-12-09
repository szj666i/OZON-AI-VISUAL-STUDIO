import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider, renderTemplate } from '../src/services/generation.js';

async function setup(t) {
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
    `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, status_code, status_name,
                           price_raw, currency_code, images_json, raw_json, created_at, updated_at)
     VALUES (?, 'OFF-1', 111, 222, 'Тестовый товар', 'price_sent', 'Продаётся', '30.00', 'CNY', '[]', '{}', ?, ?)`,
    [storeId, ts, ts],
  );
  return { ...s, admin, storeId, productId: p.lastInsertRowid };
}

test('模板渲染：变量替换与缺失标记', () => {
  const r = renderTemplate('名称：{{product_name_ru}}；类型：{{image_type}}；缺失：{{not_exists}}', {
    product_name_ru: '商品', image_type: '主图优化',
  });
  assert.equal(r.text, '名称：商品；类型：主图优化；缺失：');
  assert.deepEqual(r.missing, ['not_exists']);
});

test('创建模板与追加版本', async (t) => {
  const { admin } = await setup(t);
  const created = await admin.request('/api/v1/prompt-templates', {
    method: 'POST',
    body: { name: '主图模板', image_type: 'main_image', text: '为 {{product_name_ru}} 生成主图' },
  });
  assert.equal(created.status, 201);
  const id = created.json.template.id;
  assert.equal(created.json.template.versions.length, 1);

  const v2 = await admin.request(`/api/v1/prompt-templates/${id}/versions`, {
    method: 'POST', body: { text: '第二版：{{product_name_ru}}' },
  });
  assert.equal(v2.status, 201);
  assert.equal(v2.json.template.versions.length, 2);
  assert.equal(v2.json.template.versions[0].version_no, 2);
});

test('Mock 生图全链路：批次→子任务→输出→资产落盘', async (t) => {
  const { db, config, storeId, productId, admin } = await setup(t);
  const created = await admin.request('/api/v1/prompt-templates', {
    method: 'POST',
    body: { name: '主图模板', image_type: 'main_image', text: '为 {{product_name_ru}} 生成{{image_type}}' },
  });
  const versionId = created.json.template.versions[0].id;

  const { batchId, taskIds } = await createBatch(db, {
    storeId, productIds: [productId], imageType: 'main_image',
    model: 'mock-model', templateVersionId: versionId, operatorPrompt: '白底', createdBy: 1,
  });
  assert.equal(taskIds.length, 1);

  const provider = createProvider(db, config, { mock: true });
  const r = await runGenerationItem(db, config, { generationTaskId: taskIds[0], provider });
  assert.equal(r.outputs.length, 1);
  assert.match(r.prompt, /Тестовый товар/);

  const task = await db.get('SELECT * FROM generation_tasks WHERE id = ?', [taskIds[0]]);
  assert.equal(task.status, 'succeeded');
  const batch = await db.get('SELECT * FROM generation_batches WHERE id = ?', [batchId]);
  assert.equal(batch.status, 'succeeded');
  assert.equal(batch.success_count, 1);

  const output = await db.get('SELECT * FROM generation_outputs WHERE generation_task_id = ?', [taskIds[0]]);
  assert.equal(output.review_status, 'pending');
  const asset = await db.get('SELECT * FROM assets WHERE id = ?', [output.asset_id]);
  assert.ok(asset.storage_key.endsWith('.png'));
  assert.ok(fs.existsSync(`${config.storageDir}/${asset.storage_key}`));
});

test('参考图编辑入口保持关闭', async (t) => {
  const { db, storeId, productId } = await setup(t);
  await assert.rejects(
    createBatch(db, { storeId, productIds: [productId], imageType: 'scene', mode: 'image_edit' }),
    /尚未确认/,
  );
});

test('批次详情 API 返回任务与输出', async (t) => {
  const { db, config, storeId, productId, admin } = await setup(t);
  const { batchId, taskIds } = await createBatch(db, {
    storeId, productIds: [productId], imageType: 'scene', model: 'mock-model',
  });
  await runGenerationItem(db, config, { generationTaskId: taskIds[0], provider: createProvider(db, config, { mock: true }) });

  const r = await admin.request(`/api/v1/generations/${batchId}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.batch.status, 'succeeded');
  assert.equal(r.json.tasks.length, 1);
  assert.equal(r.json.outputs.length, 1);
  assert.match(r.json.outputs[0].url, /\/assets\/\d+\/content/);
});


test('批次列表按店铺隔离', async (t) => {
  const { db, admin, storeId, productId } = await setup(t);
  const store2 = await admin.request('/api/v1/stores', {
    method: 'POST', body: { store_code: 'second', store_name: 'Second', client_id: '3', api_key: '4' },
  });
  const storeId2 = store2.json.store.id;
  const ts = new Date().toISOString();
  const p2 = await db.run(
    `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, images_json, raw_json, created_at, updated_at)
     VALUES (?, 'OFF-2', 112, 223, 'Товар 2', '[]', '{}', ?, ?)`, [storeId2, ts, ts],
  );
  const b1 = await createBatch(db, { storeId, productIds: [productId], imageType: 'scene', model: 'm1' });
  const b2 = await createBatch(db, { storeId: storeId2, productIds: [p2.lastInsertRowid], imageType: 'scene', model: 'm2' });

  const list1 = await admin.request(`/api/v1/generations?store_id=${storeId}`);
  assert.equal(list1.status, 200);
  assert.ok(list1.json.items.some((b) => b.id === b1.batchId));
  assert.ok(!list1.json.items.some((b) => b.id === b2.batchId));

  const list2 = await admin.request(`/api/v1/generations?store_id=${storeId2}`);
  assert.ok(list2.json.items.some((b) => b.id === b2.batchId));
  assert.ok(!list2.json.items.some((b) => b.id === b1.batchId));
});
