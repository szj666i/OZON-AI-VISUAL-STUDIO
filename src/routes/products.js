import { getProduct, listProducts, syncSingleProduct } from '../services/products.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { recordAudit } from '../services/audit.js';

async function resolveStore(ctx, explicit) {
  const id = explicit ? Number(explicit) : null;
  if (id) {
    if (ctx.user.role !== 'admin' && !ctx.user.storeIds?.includes(id)) throw forbidden('无权访问该店铺');
    return id;
  }
  if (ctx.user.role === 'admin') {
    const row = await ctx.db.get('SELECT id FROM stores WHERE is_active = 1 ORDER BY id LIMIT 1');
    if (!row) throw badRequest('尚未配置店铺，请先到“店铺设置”添加');
    return row.id;
  }
  const first = ctx.user.storeIds?.[0];
  if (!first) throw forbidden('当前账号未分配店铺');
  return first;
}

export function registerProductRoutes(router) {
  router.get('/api/v1/products', async (ctx) => {
    const storeId = await resolveStore(ctx, ctx.query.get('store_id'));
    const data = await listProducts(ctx.db, {
      storeId,
      search: ctx.query.get('search') || '',
      status: ctx.query.get('status') || '',
      limit: Math.min(100, Math.max(1, Number(ctx.query.get('limit') || 50))),
      offset: Math.max(0, Number(ctx.query.get('offset') || 0)),
    });
    return { body: { ...data, store_id: storeId } };
  });

  router.patch('/api/v1/products/:id', async (ctx) => {
    const storeId = await resolveStore(ctx, ctx.query.get('store_id'));
    const nameZh = String(ctx.body?.name_zh ?? '').trim();
    const row = await ctx.db.get('SELECT id FROM products WHERE id = ? AND store_id = ?', [Number(ctx.params.id), storeId]);
    if (!row) throw notFound('商品不存在');
    await ctx.db.run('UPDATE products SET name_zh = ?, updated_at = ? WHERE id = ?',
      [nameZh || null, new Date().toISOString(), row.id]);
    await recordAudit(ctx.db, {
      storeId, actorId: ctx.user.id, action: 'product.update_name_zh',
      entityType: 'product', entityId: String(row.id), requestId: ctx.requestId,
    });
    return { body: { id: row.id, name_zh: nameZh || null } };
  });

  router.get('/api/v1/products/:id', async (ctx) => {
    const storeId = await resolveStore(ctx, ctx.query.get('store_id'));
    return { body: { product: await getProduct(ctx.db, storeId, Number(ctx.params.id)) } };
  });

  router.post('/api/v1/products/sync', async (ctx) => {
    const storeId = await resolveStore(ctx, ctx.query.get('store_id'));
    const store = await ctx.db.get('SELECT id FROM stores WHERE id = ?', [storeId]);
    if (!store) throw notFound('店铺不存在');
    const running = await ctx.db.get(
      `SELECT id FROM task_jobs WHERE task_type = 'ozon.product_sync' AND store_id = ?
         AND status IN ('queued','running','retry_wait')`,
      [storeId],
    );
    if (running) return { status: 409, body: { error: { code: 'sync_running', message: '已有商品同步任务在进行中' } } };

    const { task } = await ctx.runner.enqueue({
      storeId,
      taskType: 'ozon.product_sync',
      payload: { storeId, createdBy: ctx.user.id },
      priority: 10,
      createdBy: ctx.user.id,
    });
    await recordAudit(ctx.db, {
      storeId, actorId: ctx.user.id, action: 'product.sync_enqueue',
      entityType: 'task', entityId: String(task.id), requestId: ctx.requestId,
    });
    return { status: 202, body: { task_id: task.id } };
  });

  router.post('/api/v1/products/:id/sync', async (ctx) => {
    const storeId = await resolveStore(ctx, ctx.query.get('store_id'));
    const r = await syncSingleProduct(ctx.db, ctx.config, {
      storeId, productId: Number(ctx.params.id), logger: ctx.logger,
    });
    await recordAudit(ctx.db, {
      storeId, actorId: ctx.user.id, action: 'product.sync_single',
      entityType: 'product', entityId: ctx.params.id, requestId: ctx.requestId,
    });
    return { body: r };
  });

  router.get('/api/v1/products/sync/jobs', async (ctx) => {
    const storeId = await resolveStore(ctx, ctx.query.get('store_id'));
    const rows = await ctx.db.all(
      'SELECT * FROM sync_jobs WHERE store_id = ? ORDER BY id DESC LIMIT 20', [storeId],
    );
    return { body: { items: rows } };
  });
}
