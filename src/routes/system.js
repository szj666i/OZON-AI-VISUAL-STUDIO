import { config } from '../config.js';

export function registerSystemRoutes(router, { db, startedAt }) {
  router.get('/api/v1/system/health', async () => {
    const { n } = await db.get('SELECT COUNT(*) AS n FROM users');
    return {
      body: {
        ok: true,
        app: 'Ozon 智图工坊',
        env: config.env,
        node: process.version,
        sqlite: db.sqliteVersion,
        uptime_seconds: Math.round((Date.now() - startedAt) / 1000),
        users: n,
        time: new Date().toISOString(),
      },
    };
  }, { public: true });
}
