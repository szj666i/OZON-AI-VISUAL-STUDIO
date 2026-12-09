import { createBatch, getBatch, listBatches } from '../services/generation-batch.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { cancelBatch, retryFailedBatchTasks } from '../services/generation-retry.js';
import { previewPrompts } from '../services/prompt-preview.js';
import { recordAudit } from '../services/audit.js';

async function defaultStore(ctx) {
  if (ctx.query.get('store_id')) return Number(ctx.query.get('store_id'));
  if (ctx.user.role === 'admin') {
    const row = await ctx.db.get('SELECT id FROM stores WHERE is_active = 1 ORDER BY id LIMIT 1');
    if (!row) throw badRequest('尚未配置店铺');
    return row.id;
  }
  const first = ctx.user.storeIds?.[0];
  if (!first) throw forbidden('当前账号未分配店铺');
  return first;
}

export function registerGenerationRoutes(router) {
  router.post('/api/v1/generations', async (ctx) => {
    const b = ctx.body || {};
    const storeId = b.store_id ? Number(b.store_id) : await defaultStore(ctx);
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(storeId)) throw forbidden('无权访问该店铺');

    const mock = ctx.config.env !== 'production' && (b.mock === true || ctx.query.get('mock') === '1');
    const { batchId, taskIds } = await createBatch(ctx.db, {
      storeId,
      productIds: (b.product_ids || []).map(Number),
      imageType: b.image_type,
      mode: b.mode || 'text_to_image',
      model: b.model,
      templateVersionId: b.template_version_id || null,
      operatorPrompt: b.operator_prompt || '',
      createdBy: ctx.user.id,
      providerMode: mock ? 'mock' : 'real',
    });

    for (const id of taskIds) {
      await ctx.runner.enqueue({
        storeId,
        taskType: 'image_generation_item',
        payload: { generationTaskId: id, mock },
        priority: 5,
        createdBy: ctx.user.id,
      });
    }
    await recordAudit(ctx.db, {
      storeId, actorId: ctx.user.id, action: 'generation.batch_create',
      entityType: 'generation_batch', entityId: String(batchId), requestId: ctx.requestId,
      details: { tasks: taskIds.length, imageType: b.image_type, mock },
    });
    return { status: 202, body: { batch_id: batchId, task_ids: taskIds, mock } };
  });

  router.get('/api/v1/generations/:id', async (ctx) => {
    const data = await getBatch(ctx.db, Number(ctx.params.id));
    const storeId = data.batch.store_id;
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(storeId)) throw forbidden('无权访问该批次');
    return {
      body: {
        batch: data.batch,
        tasks: data.tasks.map((t) => ({
          id: t.id, product_id: t.product_id, status: t.status, model: t.model_id,
          prompt: t.prompt_snapshot, error: t.error_message, started_at: t.started_at, finished_at: t.finished_at,
        })),
        outputs: data.outputs.map((o) => ({
          id: o.id, task_id: o.generation_task_id, product_id: o.product_id, asset_id: o.asset_id,
          review_status: o.review_status, upload_status: o.upload_status, created_at: o.created_at,
          url: o.asset_id ? `/api/v1/assets/${o.asset_id}/content` : null,
        })),
      },
    };
  });

  router.get('/api/v1/generations', async (ctx) => {
    const storeId = ctx.query.get('store_id') ? Number(ctx.query.get('store_id')) : await defaultStore(ctx);
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(storeId)) throw forbidden('无权访问该店铺');
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') || 20)));
    return { body: { items: await listBatches(ctx.db, storeId, limit) } };
  });

  router.post('/api/v1/generations/preview', async (ctx) => {
    const b = ctx.body || {};
    const storeId = b.store_id ? Number(b.store_id) : await defaultStore(ctx);
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(storeId)) throw forbidden('无权访问该店铺');
    const data = await previewPrompts(ctx.db, {
      storeId,
      productIds: (b.product_ids || []).map(Number),
      imageType: b.image_type,
      templateVersionId: b.template_version_id || null,
      operatorPrompt: b.operator_prompt || '',
    });
    return { body: data };
  });

  router.post('/api/v1/generations/:id/cancel', async (ctx) => {
    const batch = await ctx.db.get('SELECT * FROM generation_batches WHERE id = ?', [Number(ctx.params.id)]);
    if (!batch) throw notFound('批次不存在');
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(batch.store_id)) throw forbidden('无权访问该批次');
    const result = await cancelBatch(ctx.db, batch.id);
    await recordAudit(ctx.db, {
      storeId: batch.store_id, actorId: ctx.user.id, action: 'generation.cancel',
      entityType: 'generation_batch', entityId: String(batch.id), requestId: ctx.requestId,
    });
    return { body: result };
  });

  router.post('/api/v1/generations/:id/retry-failed', async (ctx) => {
    const batch = await ctx.db.get('SELECT * FROM generation_batches WHERE id = ?', [Number(ctx.params.id)]);
    if (!batch) throw notFound('批次不存在');
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(batch.store_id)) throw forbidden('无权访问该批次');
    const result = await retryFailedBatchTasks(ctx.db, ctx.runner, batch.id);
    await recordAudit(ctx.db, {
      storeId: batch.store_id, actorId: ctx.user.id, action: 'generation.retry_failed',
      entityType: 'generation_batch', entityId: String(batch.id), requestId: ctx.requestId,
      details: { retried: result.retried },
    });
    return { status: 202, body: result };
  });

  router.get('/api/v1/outputs', async (ctx) => {
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') || 50)));
    const where = [];
    const params = [];
    if (ctx.query.get('product_id')) { where.push('o.product_id = ?'); params.push(Number(ctx.query.get('product_id'))); }
    if (ctx.query.get('store_id')) { where.push('p.store_id = ?'); params.push(Number(ctx.query.get('store_id'))); }
    if (ctx.query.get('review_status')) { where.push('o.review_status = ?'); params.push(ctx.query.get('review_status')); }
    if (ctx.query.get('include_discarded') !== '1') where.push('o.is_discarded = 0');
    const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const rows = await ctx.db.all(
      `SELECT o.*, p.name_ru, p.offer_id, p.store_id, p.images_json
         FROM generation_outputs o
         JOIN products p ON p.id = o.product_id
         ${clause} ORDER BY o.id DESC LIMIT ?`, [...params, limit],
    );
    for (const r of rows) {
      if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(r.store_id)) throw forbidden('无权访问该店铺');
    }
    return {
      body: {
        items: rows.map((o) => ({
          id: o.id, product_id: o.product_id, offer_id: o.offer_id, name_ru: o.name_ru,
          review_status: o.review_status, upload_status: o.upload_status,
          is_favorite: Boolean(o.is_favorite), is_discarded: Boolean(o.is_discarded),
          url: o.asset_id ? `/api/v1/assets/${o.asset_id}/content` : null,
          original_image: (() => { try { return JSON.parse(o.images_json || '[]')[0] || null; } catch { return null; } })(),
          created_at: o.created_at,
        })),
      },
    };
  });
}
