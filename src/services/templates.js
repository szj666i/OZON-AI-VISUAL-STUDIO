import { nowIso } from '../lib/crypto.js';
import { notFound } from '../lib/errors.js';

export async function listTemplates(db) {
  const rows = await db.all(
    `SELECT t.*, (SELECT MAX(version_no) FROM prompt_template_versions v WHERE v.template_id = t.id) AS latest_version
       FROM prompt_templates t ORDER BY t.id DESC`,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    image_type: r.image_type,
    generation_mode: r.generation_mode,
    description: r.description,
    is_active: Boolean(r.is_active),
    latest_version: r.latest_version,
    created_at: r.created_at,
  }));
}

export async function getTemplate(db, id) {
  const t = await db.get('SELECT * FROM prompt_templates WHERE id = ?', [id]);
  if (!t) throw notFound('模板不存在');
  const versions = await db.all(
    'SELECT id, version_no, template_text, variables_json, created_at FROM prompt_template_versions WHERE template_id = ? ORDER BY version_no DESC',
    [id],
  );
  return { ...t, is_active: Boolean(t.is_active), versions };
}

export async function createTemplate(db, { name, imageType, generationMode = 'text_to_image', description, text, variables }, userId) {
  const ts = nowIso();
  const r = await db.run(
    `INSERT INTO prompt_templates (name, image_type, generation_mode, description, is_active, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
    [name, imageType, generationMode, description || null, userId, ts, ts],
  );
  const id = r.lastInsertRowid;
  await db.run(
    `INSERT INTO prompt_template_versions (template_id, version_no, template_text, variables_json, created_by, created_at)
     VALUES (?, 1, ?, ?, ?, ?)`,
    [id, text, JSON.stringify(variables || []), userId, ts],
  );
  return getTemplate(db, id);
}

export async function addTemplateVersion(db, id, { text, variables }, userId) {
  const t = await db.get('SELECT * FROM prompt_templates WHERE id = ?', [id]);
  if (!t) throw notFound('模板不存在');
  const { v } = await db.get('SELECT MAX(version_no) AS v FROM prompt_template_versions WHERE template_id = ?', [id]);
  const next = Number(v || 0) + 1;
  await db.run(
    `INSERT INTO prompt_template_versions (template_id, version_no, template_text, variables_json, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, next, text, JSON.stringify(variables || []), userId, nowIso()],
  );
  await db.run('UPDATE prompt_templates SET updated_at = ? WHERE id = ?', [nowIso(), id]);
  return getTemplate(db, id);
}

export async function getTemplateVersion(db, versionId) {
  const row = await db.get(
    `SELECT v.*, t.name, t.image_type, t.generation_mode
       FROM prompt_template_versions v JOIN prompt_templates t ON t.id = v.template_id
      WHERE v.id = ?`, [versionId],
  );
  if (!row) throw notFound('模板版本不存在');
  return row;
}
