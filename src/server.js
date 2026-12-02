import http from 'node:http';
import { config } from './config.js';
import { createDb } from './db/client.js';
import { ensureAdmin } from './services/auth.js';
import { createApp } from './app.js';
import { TaskRunner } from './services/tasks.js';
import { runProductSync } from './services/products.js';
import { createProvider } from './services/generation.js';
import { runGenerationItem } from './services/generation-batch.js';
import { executeUploadJob } from './services/uploads.js';
import { logger } from './lib/logger.js';

const startedAt = Date.now();
const db = createDb(config.dbPath, config.migrationsDir);

try {
  const info = await db.ready;
  logger.info('数据库已就绪', { path: config.dbPath, sqlite: info.sqliteVersion });
} catch (err) {
  logger.error('数据库初始化失败', { message: err.message });
  process.exit(1);
}

if (config.insecureSecret) {
  logger.warn('APP_SECRET 未配置，正在使用开发默认值；重启后会话与已保存凭证将失效');
}

await ensureAdmin(db, config, logger);

const runner = new TaskRunner({
  db,
  logger,
  handlers: {
    'system.echo': async (payload) => ({ echo: payload, at: new Date().toISOString() }),
    'ozon.product_sync': async (payload) => runProductSync(db, config, { ...payload, logger }),
    'ozon.image_upload': async (payload) => executeUploadJob(db, config, { jobId: payload.uploadJobId, logger }),
    'image_generation_item': async (payload) => runGenerationItem(db, config, {
      generationTaskId: payload.generationTaskId,
      provider: createProvider(db, config, { mock: Boolean(payload.mock) }),
      logger,
    }),
  },
});
await runner.recover();
runner.start();

const app = createApp({ db, config, logger, runner, startedAt });
const server = http.createServer(app);
server.requestTimeout = 120000;
server.headersTimeout = 30000;

server.listen(config.port, config.host, () => {
  logger.info('Ozon 智图工坊已启动', {
    url: `http://${config.host}:${config.port}`,
    env: config.env,
    node: process.version,
    sqlite: db.sqliteVersion,
  });
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('正在关闭服务', { signal });
  runner.stop();
  server.close(async () => {
    try { await db.close(); } catch { /* ignore */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
