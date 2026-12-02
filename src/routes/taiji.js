import { requireAdmin } from '../services/auth.js';
import {
  createTaijiClient, discoverModels, getTaijiSettings, listModels, saveTaijiSettings,
} from '../services/taiji.js';
import { decryptSecret, nowIso } from '../lib/crypto.js';
import { badRequest } from '../lib/errors.js';
import { recordAudit } from '../services/audit.js';

export function registerTaijiRoutes(router) {
  router.get('/api/v1/taiji/settings', async (ctx) => {
    requireAdmin(ctx);
    return { body: { settings: await getTaijiSettings(ctx.db, ctx.secret) } };
  });

  router.put('/api/v1/taiji/settings', async (ctx) => {
    requireAdmin(ctx);
    const b = ctx.body || {};
    const settings = await saveTaijiSettings(ctx.db, {
      baseUrl: b.base_url, apiKey: b.api_key, isEnabled: b.is_enabled,
    }, ctx.secret);
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'taiji.settings_update', entityType: 'taiji',
      entityId: '1', requestId: ctx.requestId,
    });
    return { body: { settings } };
  });

  router.get('/api/v1/taiji/models', async (ctx) => {
    return { body: { items: await listModels(ctx.db) } };
  });

  router.post('/api/v1/taiji/models/refresh', async (ctx) => {
    requireAdmin(ctx);
    const row = await ctx.db.get('SELECT * FROM taiji_settings WHERE id = 1');
    if (!row) throw badRequest('请先配置太极 API');
    const client = createTaijiClient({
      baseUrl: row.base_url,
      apiKey: decryptSecret(row.api_key_encrypted, ctx.secret),
    });
    let status = 'ok';
    let message = '';
    let models = [];
    try {
      models = await discoverModels(ctx.db, client);
      message = `发现 ${models.length} 个模型`;
    } catch (err) {
      status = 'failed';
      message = err.message;
    }
    const ts = nowIso();
    await ctx.db.run(
      'UPDATE taiji_settings SET last_checked_at = ?, last_check_status = ?, last_check_message = ? WHERE id = 1',
      [ts, status, message],
    );
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'taiji.models_refresh', entityType: 'taiji',
      entityId: '1', requestId: ctx.requestId, details: { status, count: models.length },
    });
    return { body: { ok: status === 'ok', message, models: models.map((m) => ({ id: m.id })) } };
  });
}
