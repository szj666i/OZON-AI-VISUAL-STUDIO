import { login, logout, publicUser, touchSession } from '../services/auth.js';
import { recordAudit } from '../services/audit.js';
import { unauthorized } from '../lib/errors.js';
import { serializeCookie } from '../lib/http.js';

export function registerAuthRoutes(router) {
  router.post('/api/v1/auth/login', async (ctx) => {
    const { username, password } = ctx.body || {};
    const result = await login(ctx.db, {
      username, password, ip: ctx.ip, userAgent: ctx.req.headers['user-agent'], ttlDays: ctx.config.sessionTtlDays,
    });
    ctx.res.setHeader('Set-Cookie', serializeCookie('sid', result.token, {
      maxAge: ctx.config.sessionTtlDays * 86400,
      secure: ctx.config.isProduction,
      sameSite: 'Lax',
    }));
    await recordAudit(ctx.db, {
      actorId: result.user.id, action: 'auth.login', entityType: 'user',
      entityId: String(result.user.id), requestId: ctx.requestId,
    });
    return { body: { user: result.user, csrf_token: result.csrf, expires_at: result.expires_at } };
  }, { public: true });

  router.post('/api/v1/auth/logout', async (ctx) => {
    await logout(ctx.db, ctx.token);
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'auth.logout', entityType: 'user',
      entityId: String(ctx.user.id), requestId: ctx.requestId,
    });
    ctx.res.setHeader('Set-Cookie', serializeCookie('sid', '', { maxAge: 0, secure: ctx.config.isProduction }));
    return { body: { ok: true } };
  });

  router.get('/api/v1/auth/me', async (ctx) => {
    if (!ctx.user) throw unauthorized();
    await touchSession(ctx.db, ctx.session.id);
    return { body: { user: publicUser({ ...ctx.user, role_key: ctx.user.role }), csrf_token: ctx.session.csrf } };
  });
}
