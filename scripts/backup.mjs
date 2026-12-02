import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(import.meta.dirname, '..');
const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(root, 'data', 'app.db');
const storageDir = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.join(root, 'storage');

if (!fs.existsSync(dbPath)) {
  console.error(`数据库不存在：${dbPath}`);
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outDir = path.join(root, 'backups', stamp);
fs.mkdirSync(outDir, { recursive: true });

const target = path.join(outDir, 'app.db').replace(/\\/g, '/');
// 说明：Node 24.14 在 Windows 上对 node:sqlite 句柄 close() 存在 native assert，
// 这里完成 VACUUM INTO 后直接让进程退出，由操作系统回收句柄。
const db = new DatabaseSync(dbPath);
db.exec(`VACUUM INTO '${target}'`);
db.close();


function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

if (fs.existsSync(storageDir)) {
  copyDir(storageDir, path.join(outDir, 'storage'));
}

const manifest = {
  created_at: new Date().toISOString(),
  source_db: dbPath,
  source_storage: storageDir,
  db_bytes: fs.statSync(path.join(outDir, 'app.db')).size,
  files: fs.existsSync(path.join(outDir, 'storage'))
    ? fs.readdirSync(path.join(outDir, 'storage'), { recursive: true }).filter((f) => fs.statSync(path.join(outDir, 'storage', f)).isFile()).length
    : 0,
};
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

console.log(`备份完成：${outDir}`);
console.log(`数据库：${manifest.db_bytes} bytes，文件：${manifest.files} 个`);
