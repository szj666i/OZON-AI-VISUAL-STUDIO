import { createStore, listStores, testStoreConnection, updateStore } from '../services/stores.js';
import { requireAdmin } from '../services/auth.js';

export function registerStoreRoutes(router) {
  router.get('/api/v1/stores', async (ctx) => ({
    body: { items: await listStores(ctx.db, ctx.user, ctx.secret) },
  }));

  router.post('/api/v1/stores', async (ctx) => {
    requireAdmin(ctx);
    const b = ctx.body || {};
    const store = await createStore(ctx.db, {
      storeCode: b.store_code,
      storeName: b.store_name,
      clientId: b.client_id,
      apiKey: b.api_key,
    }, ctx);
    return { status: 201, body: { store } };
  });

  router.patch('/api/v1/stores/:id', async (ctx) => {
    requireAdmin(ctx);
    const store = await updateStore(ctx.db, Number(ctx.params.id), ctx.body || {}, ctx);
    return { body: { store } };
  });

  router.post('/api/v1/stores/:id/test', async (ctx) => {
    requireAdmin(ctx);
    return { body: await testStoreConnection(ctx.db, Number(ctx.params.id), ctx) };
  });
}
