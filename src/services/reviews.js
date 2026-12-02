import { badRequest, notFound } from '../lib/errors.js';
import { nowIso } from '../lib/crypto.js';

export async function getOutputWithStore(db, outputId) {
  const row = await db.get(
    `SELECT o.*, p.store_id, p.offer_id, p.name_ru, a.storage_key, a.mime_type, a.byte_size, a.original_filename
       FROM generation_outputs o
       JOIN products p ON p.id = o.product_id
       LEFT JOIN assets a ON a.id = o.asset_id
      WHERE o.id = ?`, [outputId],
  );
  if (!row) throw notFound('生成结果不存在');
  return row;
}

export async function reviewOutput(db, outputId, { decision, reason, checklist }, reviewerId) {
  if (!['approved', 'rejected'].includes(decision)) throw badRequest('审核结果必须为 approved 或 rejected');
  if (decision === 'rejected' && !String(reason || '').trim()) throw badRequest('驳回必须填写理由');
  const output = await getOutputWithStore(db, outputId);
  if (output.review_status === 'approved' && decision === 'approved') {
    throw badRequest('该图片已审核通过');
  }
  const ts = nowIso();
  await db.tx([
    {
      sql: `INSERT INTO review_decisions (output_id, reviewer_id, decision, reason, checklist_json, reviewed_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      params: [outputId, reviewerId, decision, reason || null,
        checklist ? JSON.stringify(checklist) : null, ts],
    },
    {
      sql: 'UPDATE generation_outputs SET review_status = ? WHERE id = ?',
      params: [decision, outputId],
    },
  ]);
  return { output_id: outputId, review_status: decision, reviewed_at: ts };
}

export async function listReviewQueue(db, { storeId = null, status = 'pending', limit = 100 } = {}) {
  const where = [];
  const params = [];
  if (status) { where.push('o.review_status = ?'); params.push(status); }
  if (storeId) { where.push('p.store_id = ?'); params.push(storeId); }
  const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const rows = await db.all(
    `SELECT o.id, o.product_id, o.asset_id, o.review_status, o.upload_status, o.created_at, o.model_id,
            p.offer_id, p.name_ru, p.store_id
       FROM generation_outputs o
       JOIN products p ON p.id = o.product_id
       ${clause} ORDER BY o.id DESC LIMIT ?`, [...params, limit],
  );
  return rows.map((o) => ({
    id: o.id,
    product_id: o.product_id,
    offer_id: o.offer_id,
    name_ru: o.name_ru,
    model: o.model_id,
    review_status: o.review_status,
    upload_status: o.upload_status,
    created_at: o.created_at,
    url: o.asset_id ? `/api/v1/assets/${o.asset_id}/content` : null,
    download_url: `/api/v1/outputs/${o.id}/download`,
  }));
}

export async function reviewHistory(db, outputId) {
  return db.all(
    `SELECT d.decision, d.reason, d.checklist_json, d.reviewed_at, u.display_name AS reviewer
       FROM review_decisions d LEFT JOIN users u ON u.id = d.reviewer_id
      WHERE d.output_id = ? ORDER BY d.id DESC`, [outputId],
  ).then((rows) => rows.map((r) => ({
    ...r,
    checklist: r.checklist_json ? JSON.parse(r.checklist_json) : null,
  })));
}
