import {
  hashPassword, verifyPassword, randomToken, sha256Hex, nowIso,
} from '../lib/crypto.js';
import { unauthorized, forbidden, badRequest } from '../lib/errors.js';

const TTL_MS = 24 * 60 * 60 * 1000;

export function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role_key,
  };
}

export async function ensureAdmin(db, config, logger) {
  const { n } = await db.get('SELECT COUNT(*) AS n FROM users');
  if (n > 0) return;
  const hash = hashPassword(config.adminPassword);
  const ts = nowIso();
  await db.run(
    `INSERT INTO users (username, password_hash, display_name, role_key, is_active, created_at, updated_at)
     VALUES (?, ?, ?, 'admin', 1, ?, ?)`,
    [config.adminUsername, hash, '管理员', ts, ts],
  );
  logger?.warn?.('已创建初始管理员账号，请登录后立即修改密码', { username: config.adminUsername });
}

export async function login(db, { username, password, ip, userAgent, ttlDays }) {
  if (!username || !password) throw badRequest('请输入用户名和密码');
  const user = await db.get('SELECT * FROM users WHERE username = ?', [username]);
  if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
    throw unauthorized('用户名或密码错误');
  }
  const token = randomToken(32);
  const csrf = randomToken(24);
  const now = Date.now();
  const expires = new Date(now + (ttlDays || 7) * TTL_MS).toISOString();
  await db.run(
    `INSERT INTO sessions (user_id, token_hash, csrf_token, ip, user_agent, created_at, last_seen_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [user.id, sha256Hex(token), csrf, ip || null, (userAgent || '').slice(0, 300), nowIso(), nowIso(), expires],
  );
  return { token, csrf, user: publicUser(user), expires_at: expires };
}

export async function authenticate(db, token) {
  if (!token) return null;
  const row = await db.get(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at, s.revoked_at,
            u.id, u.username, u.display_name, u.role_key, u.is_active
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    [sha256Hex(token)],
  );
  if (!row || row.revoked_at || !row.is_active) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  const stores = await db.all('SELECT store_id FROM user_store_roles WHERE user_id = ?', [row.id]);
  const storeIds = stores.map((s) => Number(s.store_id));
  return {
    user: { ...publicUser(row), storeIds },
    session: { id: row.session_id, csrf: row.csrf_token },
  };
}

export async function touchSession(db, sessionId) {
  await db.run('UPDATE sessions SET last_seen_at = ? WHERE id = ?', [nowIso(), sessionId]);
}

export async function logout(db, token) {
  if (!token) return;
  await db.run('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
    [nowIso(), sha256Hex(token)]);
}

export function requireAdmin(ctx) {
  if (ctx.user?.role !== 'admin') throw forbidden('仅管理员可执行此操作');
}
