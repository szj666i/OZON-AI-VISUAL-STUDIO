import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider } from '../src/services/generation.js';
import { createUploadPlan } from '../src/services/uploads.js';

/**
 * 端到端冒烟：店铺 → 商品 → Mock 生图 → 审核 → 回传预览。
 * 不调用真实 Ozon/太极，用于部署前验收。
 */
test('E2E：店铺→商品→生图→审核→回传预览', async (t) => {
  const s = await startTestServer(t);
  const admin = client(s.base);
  await admin.login();

  // 1. 店铺
  const store = await admin.request('/api/v1/stores', {
    method: 'POST',
    body: { store_code: 'e2e', store_name: 'E2E 店', client_id: '1', api_key: '2' },
  });
  assert.equal(store.status, 201);
  const storeId = store.json.store.id;

  // 2. 商品（真实项目由同步任务写入，这里直接落库模拟同步结果）
  const ts = new Date().toISOString();
  const p = await s.db.run(
    `INSERT INTO products (store_id, offer_id, product_id, sku, name_ru, status_code, status_name,
                           price_raw, currency_code, images_json, raw_json, created_at, updated_at)
     VALUES (?, 'E2E-OFFER-1', 9001, 9002, 'E2E тестовый товар', 'price_sent', 'Продаётся',
             '99.00', 'CNY', '[]', '{}', ?, ?)`,
    [storeId, ts, ts],
  );
  const productId = p.lastInsertRowid;

  // 3. 模板 + Mock 生图
  const tpl = await admin.request('/api/v1/prompt-templates', {
    method: 'POST',
    body: { name: 'E2E 主图', image_type: 'main_image', text: '为 {{product_name_ru}} 生成{{image_type}}' },
  });
  assert.equal(tpl.status, 201);
  const versionId = tpl.json.template.versions[0].id;

  const { batchId, taskIds } = await createBatch(s.db, {
    storeId, productIds: [productId], imageType: 'main_image',
    model: 'mock-model', templateVersionId: versionId, operatorPrompt: '白底', createdBy: 1,
  });
  await runGenerationItem(s.db, s.config, {
    generationTaskId: taskIds[0], provider: createProvider(s.db, s.config, { mock: true }),
  });

  const batch = await admin.request(`/api/v1/generations/${batchId}`);
  assert.equal(batch.json.batch.status, 'succeeded');
  assert.equal(batch.json.outputs.length, 1);
  const outputId = batch.json.outputs[0].id;

  // 4. 审核通过
  const review = await admin.request(`/api/v1/outputs/${outputId}/review`, {
    method: 'POST', body: { decision: 'approved' },
  });
  assert.equal(review.status, 200);

  // 5. 回传预览（桩 Ozon 图片接口，不写线上）
  let current = { primary: 'https://cdn.example.com/old-main.jpg', gallery: ['https://cdn.example.com/g1.jpg'] };
  const ozonStub = {
    async call(path, body) {
      if (path === '/v2/product/pictures/info') {
        return { items: [{ primary_photo: [current.primary], photo: current.gallery, color_photo: [], photo_360: [], errors: [] }] };
      }
      throw new Error('unexpected ' + path);
    },
  };
  const plan = await createUploadPlan(s.db, s.config, {
    storeId, productId, outputIds: [outputId], strategy: 'replace_main',
    dryRun: true, createdBy: 1, client: ozonStub,
  });
  assert.equal(plan.dry_run, true);
  assert.equal(plan.diff.primary_changed, true);
  assert.equal(plan.diff.count_before, 2);
  assert.equal(plan.diff.count_after, 3);
  assert.equal(plan.diff.removed.length, 0);
});
