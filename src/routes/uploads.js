import { createUploadPlan, executeUploadJob, getUploadJob, listUploadJobs } from '../services/uploads.js';
import { getCurrentImages, refreshProductImages } from '../services/ozon-images.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { decryptSecret } from '../lib/crypto.js';
import { createOzonClient } from '../services/ozon-client.js';
import { recordAudit } from '../services/audit.js';

async function storeClient(ctx, storeId) {
  const store = await ctx.db.get('SELECT * FROM stores WHERE id = ?', [storeId]);
  if (!store) throw notFound('店铺不存在');
  return createOzonClient({
    clientId: decryptSecret(store.client_id_encrypted, ctx.secret),
    apiKey: decryptSecret(store.api_key_encrypted, ctx.secret),
  });
}

function checkStore(ctx, storeId) {
  if (ctx.user.role === 'admin') return;
  if (!ctx.user.storeIds?.includes(Number(storeId))) throw forbidden('无权访问该店铺');
}

export function registerUploadRoutes(router) {
  router.get('/api/v1/products/:id/images', async (ctx) => {
    const product = await ctx.db.get('SELECT * FROM products WHERE id = ?', [Number(ctx.params.id)]);
    if (!product) throw notFound('商品不存在');
    checkStore(ctx, product.store_id);
    return { body: { items: await getCurrentImages(ctx.db, product.id) } };
  });

  router.post('/api/v1/products/:id/images/refresh', async (ctx) => {
    const product = await ctx.db.get('SELECT * FROM products WHERE id = ?', [Number(ctx.params.id)]);
    if (!product) throw notFound('商品不存在');
    checkStore(ctx, product.store_id);
    const rows = await refreshProductImages(ctx.db, await storeClient(ctx, product.store_id), product);
    return { body: { items: rows } };
  });

  router.post('/api/v1/uploads/preview', async (ctx) => {
    const b = ctx.body || {};
    const product = await ctx.db.get('SELECT * FROM products WHERE id = ?', [Number(b.product_id)]);
    if (!product) throw notFound('商品不存在');
    checkStore(ctx, product.store_id);
    const plan = await createUploadPlan(ctx.db, ctx.config, {
      storeId: product.store_id,
      productId: product.id,
      outputIds: b.output_ids || [],
      strategy: b.strategy || 'replace_main',
      dryRun: true,
      createdBy: ctx.user.id,
      client: await storeClient(ctx, product.store_id),
    });
    return { body: plan };
  });

  router.post('/api/v1/uploads', async (ctx) => {
    const b = ctx.body || {};
    const product = await ctx.db.get('SELECT * FROM products WHERE id = ?', [Number(b.product_id)]);
    if (!product) throw notFound('商品不存在');
    checkStore(ctx, product.store_id);
    const live = b.live === true;
    if (live) {
      if (ctx.user.role !== 'admin') throw forbidden('仅管理员可执行真实回传');
      if (ctx.config.allowOzonImageWrite !== true) {
        throw forbidden('真实 Ozon 图片写入未授权：需设置 OZON_ALLOW_IMAGE_WRITE=1 并由管理员发起');
      }
    }
    const plan = await createUploadPlan(ctx.db, ctx.config, {
      storeId: product.store_id,
      productId: product.id,
      outputIds: b.output_ids || [],
      strategy: b.strategy || 'replace_main',
      dryRun: !live,
      createdBy: ctx.user.id,
      client: await storeClient(ctx, product.store_id),
    });
    await recordAudit(ctx.db, {
      storeId: product.store_id, actorId: ctx.user.id, action: live ? 'upload.submit_live' : 'upload.preview',
      entityType: 'upload_job', entityId: String(plan.job_id), requestId: ctx.requestId,
      details: { strategy: plan.diff.primary_changed, live },
    });

    if (live) {
      await ctx.db.run("UPDATE ozon_upload_jobs SET status = 'queued' WHERE id = ?", [plan.job_id]);
      const { task } = await ctx.runner.enqueue({
        storeId: product.store_id,
        taskType: 'ozon.image_upload',
        payload: { uploadJobId: plan.job_id },
        priority: 20,
        createdBy: ctx.user.id,
      });
      await ctx.db.run('UPDATE ozon_upload_jobs SET task_job_id = ? WHERE id = ?', [task.id, plan.job_id]);
      return { status: 202, body: { ...plan, task_id: task.id } };
    }
    return { body: plan };
  });

  router.get('/api/v1/uploads', async (ctx) => {
    let storeId = ctx.query.get('store_id') ? Number(ctx.query.get('store_id')) : null;
    if (!storeId && ctx.user.role === 'admin') {
      const row = await ctx.db.get('SELECT id FROM stores WHERE is_active = 1 ORDER BY id LIMIT 1');
      storeId = row?.id || null;
    }
    if (!storeId) throw badRequest('缺少 store_id');
    checkStore(ctx, storeId);
    return { body: { items: await listUploadJobs(ctx.db, storeId) } };
  });

  router.get('/api/v1/uploads/:id', async (ctx) => {
    const data = await getUploadJob(ctx.db, Number(ctx.params.id));
    const store = await ctx.db.get('SELECT store_id FROM ozon_upload_jobs WHERE id = ?', [Number(ctx.params.id)]);
    checkStore(ctx, store.store_id);
    return { body: data };
  });

  router.post('/api/v1/uploads/:id/execute', async (ctx) => {
    if (ctx.config.allowOzonImageWrite !== true) throw forbidden('真实 Ozon 图片写入未授权');
    const id = Number(ctx.params.id);
    const job = await ctx.db.get('SELECT * FROM ozon_upload_jobs WHERE id = ?', [id]);
    if (!job) throw notFound('回传任务不存在');
    checkStore(ctx, job.store_id);
    const result = await executeUploadJob(ctx.db, ctx.config, { jobId: id, client: await storeClient(ctx, job.store_id) });
    return { body: result };
  });
}
