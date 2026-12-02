import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DbClient } from './client.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(root, 'data', 'app.db');

const db = new DbClient({ dbPath, migrationsDir: path.join(root, 'src', 'db', 'migrations') });
try {
  const info = await db.ready;
  const rows = await db.all('SELECT version, filename, applied_at FROM schema_migrations ORDER BY version');
  console.log(`数据库：${dbPath}`);
  console.log(`SQLite：${info.sqliteVersion}`);
  console.log(`已应用迁移：${rows.length}`);
  for (const r of rows) console.log(`  ${r.version}  ${r.filename}  ${r.applied_at}`);
} finally {
  await db.close();
}
