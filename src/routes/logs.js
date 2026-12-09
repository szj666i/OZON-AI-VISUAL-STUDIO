import { requireAdmin } from '../services/auth.js';
import { forbidden } from '../lib/errors.js';

function checkStore(ctx, storeId) {
  if (ctx.user.role === 'admin') return;
  if (!ctx.user.storeIds?.includes(Number(storeId))) throw forbidden('无权访问该店铺');
}

export function registerLogRoutes(router) {
  router.get('/api/v1/logs/sync', async (ctx) => {
    const storeId = ctx.query.get('store_id') ? Number(ctx.query.get('store_id')) : null;
    if (storeId) checkStore(ctx, storeId);
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') || 30)));
    const status = ctx.query.get('status') || '';
    const where = [];
    const params = [];
    if (storeId) { where.push('store_id = ?'); params.push(storeId); }
    if (status) { where.push('status = ?'); params.push(status); }
    const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const rows = await ctx.db.all(
      `SELECT * FROM sync_jobs ${clause} ORDER BY id DESC LIMIT ?`, [...params, limit],
    );
    return { body: { items: rows } };
  });

  router.get('/api/v1/logs/api', async (ctx) => {
    requireAdmin(ctx);
    const limit = Math.min(200, Math.max(1, Number(ctx.query.get('limit') || 50)));
    const rows = await ctx.db.all('SELECT * FROM api_call_logs ORDER BY id DESC LIMIT ?', [limit]);
    return { body: { items: rows } };
  });

  router.get('/api/v1/logs/audit', async (ctx) => {
    requireAdmin(ctx);
    const limit = Math.min(200, Math.max(1, Number(ctx.query.get('limit') || 50)));
    const rows = await ctx.db.all(
      `SELECT a.*, u.username FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
        ORDER BY a.id DESC LIMIT ?`, [limit],
    );
    return { body: { items: rows } };
  });
}
