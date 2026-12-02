import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

fs.mkdirSync(path.dirname(workerData.dbPath), { recursive: true });
const db = new DatabaseSync(workerData.dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  PRAGMA synchronous = NORMAL;
`);

function normalizeParams(params) {
  return (params || []).map((v) => {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v === undefined) return null;
    return v;
  });
}

function applyMigrations() {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    checksum TEXT NOT NULL,
    applied_at TEXT NOT NULL
  ) STRICT;`);

  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version));
  const files = fs.readdirSync(workerData.migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const version = file.replace(/\.sql$/, '').split('_')[0];
    if (applied.has(version)) continue;
    const full = path.join(workerData.migrationsDir, file);
    const sql = fs.readFileSync(full, 'utf8');
    const checksum = crypto.createHash('sha256').update(sql).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (version, filename, checksum, applied_at) VALUES (?, ?, ?, ?)')
        .run(version, file, checksum, new Date().toISOString());
      db.exec('COMMIT');
      parentPort.postMessage({ type: 'migration', version, file });
    } catch (err) {
      db.exec('ROLLBACK');
      throw new Error(`迁移 ${file} 失败：${err.message}`);
    }
  }
}

try {
  applyMigrations();
  const sqliteVersion = db.prepare('SELECT sqlite_version() AS v').get().v;
  parentPort.postMessage({ type: 'ready', sqliteVersion });
} catch (err) {
  parentPort.postMessage({ type: 'fatal', message: err.message });
  process.exit(1);
}

parentPort.on('message', (msg) => {
  const { id, op } = msg;
  try {
    let result;
    switch (op) {
      case 'get':
        result = db.prepare(msg.sql).get(...normalizeParams(msg.params)) ?? null;
        break;
      case 'all':
        result = db.prepare(msg.sql).all(...normalizeParams(msg.params));
        break;
      case 'run': {
        const r = db.prepare(msg.sql).run(...normalizeParams(msg.params));
        result = { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
        break;
      }
      case 'exec':
        db.exec(msg.sql);
        result = { ok: true };
        break;
      case 'tx': {
        db.exec('BEGIN IMMEDIATE');
        try {
          const rows = [];
          for (const stmt of msg.statements || []) {
            const r = db.prepare(stmt.sql).run(...normalizeParams(stmt.params));
            rows.push({ changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) });
          }
          db.exec('COMMIT');
          result = rows;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
        break;
      }
      case 'close':
        db.close();
        result = { ok: true };
        break;
      default:
        throw new Error(`未知数据库操作：${op}`);
    }
    parentPort.postMessage({ id, ok: true, result });
  } catch (err) {
    parentPort.postMessage({ id, ok: false, error: { message: err.message, code: err.code || 'sqlite_error' } });
  }
});
