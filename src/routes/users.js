import { requireAdmin } from '../services/auth.js';
import {
  changeOwnPassword, createUser, listUserStoreIds, listUsers, resetPassword, setUserStores, updateUser,
} from '../services/users.js';
import { recordAudit } from '../services/audit.js';

export function registerUserRoutes(router) {
  router.get('/api/v1/users', async (ctx) => {
    requireAdmin(ctx);
    return { body: { items: await listUsers(ctx.db) } };
  });

  router.post('/api/v1/users', async (ctx) => {
    requireAdmin(ctx);
    const b = ctx.body || {};
    const created = await createUser(ctx.db, {
      username: b.username, password: b.password, displayName: b.display_name, role: b.role,
    }, ctx);
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'user.create', entityType: 'user',
      entityId: String(created.id), requestId: ctx.requestId,
      details: { username: b.username, role: b.role },
    });
    return { status: 201, body: created };
  });

  router.patch('/api/v1/users/:id', async (ctx) => {
    requireAdmin(ctx);
    const result = await updateUser(ctx.db, Number(ctx.params.id), ctx.body || {}, ctx);
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'user.update', entityType: 'user',
      entityId: String(ctx.params.id), requestId: ctx.requestId,
      details: { fields: Object.keys(ctx.body || {}) },
    });
    return { body: result };
  });

  router.get('/api/v1/users/:id/stores', async (ctx) => {
    requireAdmin(ctx);
    return { body: { store_ids: await listUserStoreIds(ctx.db, Number(ctx.params.id)) } };
  });

  router.put('/api/v1/users/:id/stores', async (ctx) => {
    requireAdmin(ctx);
    const r = await setUserStores(ctx.db, Number(ctx.params.id), ctx.body?.store_ids, ctx.user.id);
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'user.set_stores', entityType: 'user',
      entityId: String(ctx.params.id), requestId: ctx.requestId,
      details: { store_ids: r.store_ids },
    });
    return { body: r };
  });

  router.post('/api/v1/users/:id/password', async (ctx) => {
    requireAdmin(ctx);
    const result = await resetPassword(ctx.db, Number(ctx.params.id), ctx.body || {});
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'user.reset_password', entityType: 'user',
      entityId: String(ctx.params.id), requestId: ctx.requestId,
    });
    return { body: result };
  });

  router.post('/api/v1/auth/password', async (ctx) => {
    const result = await changeOwnPassword(ctx.db, ctx.user.id, ctx.body || {});
    await recordAudit(ctx.db, {
      actorId: ctx.user.id, action: 'auth.change_password', entityType: 'user',
      entityId: String(ctx.user.id), requestId: ctx.requestId,
    });
    ctx.res.setHeader('Set-Cookie', 'sid=; Path=/; Max-Age=0; HttpOnly');
    return { body: result };
  });
}
