import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { requireAdmin } from '../services/auth.js';

export function registerSystemRoutes(router, { db, startedAt }) {
  router.get('/api/v1/system/health', async () => {
    const { n } = await db.get('SELECT COUNT(*) AS n FROM users');
    const queue = await db.get(
      `SELECT
         SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END) AS queued,
         SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) AS running,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
       FROM task_jobs`,
    );
    return {
      body: {
        ok: true,
        app: 'Ozon 智图工坊',
        env: config.env,
        node: process.version,
        sqlite: db.sqliteVersion,
        uptime_seconds: Math.round((Date.now() - startedAt) / 1000),
        users: n,
        queue: {
          queued: Number(queue?.queued || 0),
          running: Number(queue?.running || 0),
          failed: Number(queue?.failed || 0),
        },
        time: new Date().toISOString(),
      },
    };
  }, { public: true });

  router.get('/api/v1/system/metrics', async (ctx) => {
    requireAdmin(ctx);
    const counts = {};
    for (const t of ['stores', 'products', 'generation_outputs', 'review_decisions', 'assets', 'task_jobs']) {
      const r = await db.get(`SELECT COUNT(*) AS n FROM ${t}`);
      counts[t] = Number(r.n);
    }
    const dbBytes = fs.existsSync(config.dbPath) ? fs.statSync(config.dbPath).size : 0;
    let storageBytes = 0;
    let storageFiles = 0;
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile()) { storageFiles += 1; storageBytes += fs.statSync(full).size; }
      }
    };
    walk(config.storageDir);
    let disk = null;
    try {
      const st = fs.statfsSync(config.root);
      disk = { total: st.blocks * st.bsize, free: st.bavail * st.bsize };
    } catch { disk = null; }
    return {
      body: {
        counts,
        db_bytes: dbBytes,
        storage: { files: storageFiles, bytes: storageBytes },
        disk,
        node: process.version,
        sqlite: db.sqliteVersion,
        time: new Date().toISOString(),
      },
    };
  });
}
