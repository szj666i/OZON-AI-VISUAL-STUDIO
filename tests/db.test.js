import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DbClient } from '../src/db/client.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function makeDb(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ozvis-db-'));
  const db = new DbClient({ dbPath: path.join(dir, 't.db'), migrationsDir: path.join(root, 'src', 'db', 'migrations') });
  await db.ready;
  t.after(async () => {
    await db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return db;
}

test('迁移已应用，基础表存在', async (t) => {
  const db = await makeDb(t);
  const rows = await db.all('SELECT version FROM schema_migrations ORDER BY version');
  assert.deepEqual(rows.map((r) => r.version), ['001', '002', '003', '004']);
  const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
  const names = tables.map((r) => r.name);
  for (const t2 of ['stores', 'users', 'sessions', 'audit_logs', 'task_jobs', 'task_attempts', 'app_settings']) {
    assert.ok(names.includes(t2), `缺少表 ${t2}`);
  }
});

test('插入/查询/更新/唯一约束', async (t) => {
  const db = await makeDb(t);
  const ts = new Date().toISOString();
  const r = await db.run(
    `INSERT INTO stores (store_code, store_name, client_id_encrypted, api_key_encrypted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    ['s1', 'Store 1', 'v1:a:b:c', 'v1:a:b:c', ts, ts],
  );
  assert.ok(r.lastInsertRowid > 0);

  const row = await db.get('SELECT * FROM stores WHERE id = ?', [r.lastInsertRowid]);
  assert.equal(row.store_name, 'Store 1');

  await db.run('UPDATE stores SET store_name = ? WHERE id = ?', ['Store 2', row.id]);
  assert.equal((await db.get('SELECT store_name FROM stores WHERE id = ?', [row.id])).store_name, 'Store 2');

  await assert.rejects(
    db.run(
      `INSERT INTO stores (store_code, store_name, client_id_encrypted, api_key_encrypted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['s1', 'Dup', 'v1:a:b:c', 'v1:a:b:c', ts, ts],
    ),
    /UNIQUE/i,
  );
});

test('事务失败时回滚', async (t) => {
  const db = await makeDb(t);
  const ts = new Date().toISOString();
  await assert.rejects(
    db.tx([
      {
        sql: `INSERT INTO stores (store_code, store_name, client_id_encrypted, api_key_encrypted, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?)`,
        params: ['tx1', 'Tx 1', 'v1:a:b:c', 'v1:a:b:c', ts, ts],
      },
      { sql: 'INSERT INTO stores (id, store_code) VALUES (?, ?)', params: [null, null] },
    ]),
  );
  const { n } = await db.get("SELECT COUNT(*) AS n FROM stores WHERE store_code = 'tx1'");
  assert.equal(n, 0);
});
