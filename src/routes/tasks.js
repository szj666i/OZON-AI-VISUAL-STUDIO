import { taskToPublic } from '../services/tasks.js';

export function registerTaskRoutes(router) {
  router.get('/api/v1/tasks', async (ctx) => {
    const status = ctx.query.get('status') || '';
    const type = ctx.query.get('type') || '';
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') || 50)));
    const offset = Math.max(0, Number(ctx.query.get('offset') || 0));
    const where = [];
    const params = [];
    if (status) { where.push('status = ?'); params.push(status); }
    if (type) { where.push('task_type = ?'); params.push(type); }
    const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const items = await ctx.db.all(
      `SELECT * FROM task_jobs ${clause} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    const { n } = await ctx.db.get(`SELECT COUNT(*) AS n FROM task_jobs ${clause}`, params);
    return { body: { items: items.map(taskToPublic), total: Number(n) } };
  });

  router.get('/api/v1/tasks/:id', async (ctx) => {
    const row = await ctx.db.get('SELECT * FROM task_jobs WHERE id = ?', [Number(ctx.params.id)]);
    if (!row) return { status: 404, body: { error: { code: 'not_found', message: '任务不存在' } } };
    const attempts = await ctx.db.all(
      'SELECT attempt_no, started_at, finished_at, outcome, error_code, error_message FROM task_attempts WHERE task_job_id = ? ORDER BY attempt_no',
      [row.id],
    );
    return { body: { task: taskToPublic(row), attempts } };
  });

  router.post('/api/v1/tasks/:id/cancel', async (ctx) => ({
    body: await ctx.runner.cancel(Number(ctx.params.id)),
  }));

  router.post('/api/v1/tasks/:id/retry', async (ctx) => ({
    body: await ctx.runner.retry(Number(ctx.params.id)),
  }));
}
