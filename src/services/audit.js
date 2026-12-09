import { nowIso } from '../lib/crypto.js';

export async function recordAudit(db, {
  storeId = null, actorId = null, action, entityType = null, entityId = null,
  requestId = null, details = null,
}) {
  await db.run(
    `INSERT INTO audit_logs (store_id, actor_id, action, entity_type, entity_id, request_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [storeId, actorId, action, entityType, entityId, requestId,
      details == null ? null : JSON.stringify(details), nowIso()],
  );
}
