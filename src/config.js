import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  root,
  env: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '127.0.0.1',
  port: num(process.env.PORT, 8787),
  dbPath: path.resolve(root, process.env.DB_PATH || 'data/app.db'),
  storageDir: path.resolve(root, process.env.STORAGE_DIR || 'storage'),
  publicDir: path.join(root, 'public'),
  migrationsDir: path.join(import.meta.dirname, 'db', 'migrations'),
  appSecret: process.env.APP_SECRET || '',
  sessionTtlDays: num(process.env.SESSION_TTL_DAYS, 7),
  logLevel: process.env.LOG_LEVEL || 'info',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  bodyLimitBytes: 1024 * 1024,
  publicBaseUrl: process.env.PUBLIC_BASE_URL || '',
  allowOzonImageWrite: process.env.OZON_ALLOW_IMAGE_WRITE === '1',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
};

if (!config.appSecret) {
  if (config.isProduction) {
    throw new Error('APP_SECRET 未配置：生产环境必须提供随机主密钥');
  }
  // 开发环境允许缺省，但每次重启会变化，导致会话与已加密凭证失效。
  config.appSecret = 'dev-only-insecure-secret';
  config.insecureSecret = true;
}

for (const dir of [path.dirname(config.dbPath), config.storageDir]) {
  fs.mkdirSync(dir, { recursive: true });
}
