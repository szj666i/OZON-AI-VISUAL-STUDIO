import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, client } from './helpers.js';
import { createBatch, runGenerationItem } from '../src/services/generation-batch.js';
import { createProvider } from '../src/services/generation.js';
import { buildTargetImages, diffImages, refreshProductImages } from '../src/services/ozon-images.js';
import { createUploadPlan, executeUploadJob } from '../src/services/uploads.js';
import { signAssetUrl, verifyAssetSignature } from '../src/lib/public-url.js';

async function makeProductWithOutput(t) {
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
  const { taskIds } = await createBatch(s.db, {
    storeId, productIds: [p.lastInsertRowid], imageType: 'main_image', model: 'mock-model',
  });
  await runGenerationItem(s.db, s.config, {
    generationTaskId: taskIds[0], provider: createProvider(s.db, s.config, { mock: true }),
  });
  const output = await s.db.get('SELECT * FROM generation_outputs WHERE generation_task_id = ?', [taskIds[0]]);
  await s.db.run("UPDATE generation_outputs SET review_status = 'approved' WHERE id = ?", [output.id]);
  return { ...s, admin, storeId, productId: p.lastInsertRowid, productIdOzon: 111, output };
}

function stubClient(state) {
  return {
    async call(path, body) {
      if (path === '/v2/product/pictures/info') {
        return { items: [{ primary_photo: state.primary, photo: state.gallery, color_photo: [], photo_360: [], errors: [] }] };
      }
      if (path === '/v2/product/pictures/import') {
        const item = body.items[0];
        state.primary = item.primary_image;
        state.gallery = item.images || [];
        return { result: { task_id: 9001 } };
      }
      if (path === '/v1/product/import/info') {
        return { result: { status: 'success', items: [{ offer_id: 'OFF-1', status: 'success' }] } };
      }
      throw new Error('unexpected ' + path);
    },
  };
}

test('目标图片集三种策略与差异', () => {
  const current = [
    { role: 'primary', url: 'old-main' },
    { role: 'gallery', url: 'g1' },
    { role: 'gallery', url: 'g2' },
  ];
  const replace = buildTargetImages(current, ['new1'], 'replace_main');
  assert.deepEqual(replace.map((x) => x.url), ['new1', 'old-main', 'g1', 'g2']);
  assert.equal(replace[0].role, 'primary');

  const append = buildTargetImages(current, ['new1'], 'append');
  assert.deepEqual(append.map((x) => x.url), ['old-main', 'g1', 'g2', 'new1']);

  const all = buildTargetImages(current, ['new1', 'new2'], 'replace_all');
  assert.deepEqual(all.map((x) => x.url), ['new1', 'new2']);

  const diff = diffImages(current, replace);
  assert.deepEqual(diff.added, ['new1']);
  assert.equal(diff.primary_changed, true);
});

test('图片读取写入 product_images', async (t) => {
  const { db, productId } = await makeProductWithOutput(t);
  const clientStub = stubClient({ primary: 'p1', gallery: ['g1', 'g2'] });
  const rows = await refreshProductImages(db, clientStub, { id: productId, product_id: 111 });
  assert.equal(rows.length, 3);
  const { n } = await db.get('SELECT COUNT(*) AS n FROM product_images WHERE product_id = ?', [productId]);
  assert.equal(n, 3);
});

test('签名图片链接可验证且过期失效', () => {
  const secret = 'test-secret';
  const url = signAssetUrl({ assetId: 12, secret, baseUrl: 'https://app.example.com', ttlSeconds: 60 });
  assert.match(url, /^https:\/\/app\.example\.com\/api\/v1\/public\/assets\/12\?/);
  const params = new URL(url).searchParams;
  assert.equal(verifyAssetSignature({
    assetId: 12, exp: params.get('exp'), sig: params.get('sig'), secret,
  }), true);
  assert.equal(verifyAssetSignature({
    assetId: 12, exp: '1000000000', sig: params.get('sig'), secret,
  }), false);
  assert.equal(verifyAssetSignature({
    assetId: 13, exp: params.get('exp'), sig: params.get('sig'), secret,
  }), false);
});

test('回传预览生成差异但不写入', async (t) => {
  const { db, config, storeId, productId, output } = await makeProductWithOutput(t);
  const state = { primary: 'old-main', gallery: ['g1'] };
  const plan = await createUploadPlan(db, config, {
    storeId, productId, outputIds: [output.id], strategy: 'replace_main',
    dryRun: true, createdBy: 1, client: stubClient(state),
  });
  assert.equal(plan.dry_run, true);
  assert.equal(plan.diff.primary_changed, true);
  assert.deepEqual(plan.diff.removed, []);
  assert.equal(plan.diff.count_after, 3);
  const job = await db.get('SELECT * FROM ozon_upload_jobs WHERE id = ?', [plan.job_id]);
  assert.equal(job.dry_run, 1);
  assert.equal(job.status, 'preview');
});

test('执行真实回传（桩）并回读核验', async (t) => {
  const { db, config, storeId, productId, output } = await makeProductWithOutput(t);
  const state = { primary: 'old-main', gallery: ['g1'] };
  const stub = stubClient(state);
  const plan = await createUploadPlan(db, config, {
    storeId, productId, outputIds: [output.id], strategy: 'replace_main',
    dryRun: false, createdBy: 1, client: stub,
  });
  const r = await executeUploadJob(db, config, { jobId: plan.job_id, client: stub });
  assert.equal(r.status, 'succeeded');
  assert.equal(r.succeeded, 1);
  const job = await db.get('SELECT * FROM ozon_upload_jobs WHERE id = ?', [plan.job_id]);
  assert.equal(job.status, 'succeeded');
  const item = await db.get('SELECT * FROM ozon_upload_items WHERE upload_job_id = ?', [plan.job_id]);
  assert.equal(item.status, 'verified');
  const verification = JSON.parse(item.verification_json);
  assert.equal(verification.matches_target, true);
});
