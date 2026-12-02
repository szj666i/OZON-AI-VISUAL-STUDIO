import { hashPassword, verifyPassword, nowIso } from '../lib/crypto.js';
import { badRequest, conflict, notFound, forbidden } from '../lib/errors.js';

const ROLES = new Set(['admin', 'operator', 'viewer']);

export async function listUsers(db) {
  const rows = await db.all(
    `SELECT id, username, display_name, role_key, is_active, created_at,
            (SELECT COUNT(*) FROM user_store_roles r WHERE r.user_id = users.id) AS store_count
       FROM users ORDER BY id`,
  );
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    display_name: r.display_name,
    role: r.role_key,
    is_active: Boolean(r.is_active),
    store_count: Number(r.store_count),
    created_at: r.created_at,
  }));
}

export async function createUser(db, { username, password, displayName, role = 'operator' }, ctx) {
  if (!username || !/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
    throw badRequest('用户名需为 3-32 位字母、数字、下划线、点或中划线');
  }
  if (!password || String(password).length < 8) throw badRequest('密码至少 8 位');
  if (!ROLES.has(role)) throw badRequest('角色不合法');
  const exists = await db.get('SELECT id FROM users WHERE username = ?', [username]);
  if (exists) throw conflict('用户名已存在');
  const ts = nowIso();
  const r = await db.run(
    `INSERT INTO users (username, password_hash, display_name, role_key, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
    [username, hashPassword(password), displayName || username, role, ts, ts],
  );
  return { id: r.lastInsertRowid };
}

export async function updateUser(db, id, patch, ctx) {
  const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) throw notFound('用户不存在');
  if (Number(id) === ctx.user.id && patch.is_active === false) throw forbidden('不能停用当前登录账号');
  if (Number(id) === ctx.user.id && patch.role && patch.role !== 'admin' && user.role_key === 'admin') {
    throw forbidden('不能降低当前登录管理员的角色');
  }
  const sets = [];
  const params = [];
  if (patch.display_name != null) { sets.push('display_name = ?'); params.push(patch.display_name); }
  if (patch.role != null) {
    if (!ROLES.has(patch.role)) throw badRequest('角色不合法');
    sets.push('role_key = ?'); params.push(patch.role);
  }
  if (patch.is_active != null) { sets.push('is_active = ?'); params.push(patch.is_active ? 1 : 0); }
  if (!sets.length) return { ok: true };
  sets.push('updated_at = ?'); params.push(nowIso());
  params.push(id);
  await db.run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
  return { ok: true };
}

export async function changeOwnPassword(db, userId, { oldPassword, newPassword }) {
  if (!newPassword || String(newPassword).length < 8) throw badRequest('新密码至少 8 位');
  const user = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) throw notFound('用户不存在');
  if (!verifyPassword(oldPassword || '', user.password_hash)) throw badRequest('原密码不正确');
  await db.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    [hashPassword(newPassword), nowIso(), userId]);
  await db.run('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [nowIso(), userId]);
  return { ok: true };
}

export async function resetPassword(db, id, { newPassword }) {
  if (!newPassword || String(newPassword).length < 8) throw badRequest('新密码至少 8 位');
  const user = await db.get('SELECT id FROM users WHERE id = ?', [id]);
  if (!user) throw notFound('用户不存在');
  await db.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    [hashPassword(newPassword), nowIso(), id]);
  await db.run('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [nowIso(), id]);
  return { ok: true };
}
