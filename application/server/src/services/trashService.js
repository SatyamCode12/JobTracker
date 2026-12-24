const { nowIso, safeJsonParse } = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

const TABLE_BY_TYPE = {
  application: 'applications',
  wishlist: 'wishlist_items',
  resume: 'resumes',
  follow_up: 'follow_ups',
  offer: 'offers',
  rejection: 'rejections',
  communication: 'communications',
};

function createTrashService(conn, fileService, activityService) {
  function list() {
    const rows = conn.all(
      `SELECT * FROM deleted_records
       WHERE restored_at IS NULL AND permanently_deleted_at IS NULL
       ORDER BY deleted_at DESC`
    );
    return rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      label: r.label,
      deletedAt: r.deleted_at,
      metadata: safeJsonParse(r.metadata_json, {}),
    }));
  }

  function restore(trashId) {
    const item = conn.get(
      `SELECT * FROM deleted_records
       WHERE id = ? AND restored_at IS NULL AND permanently_deleted_at IS NULL`,
      trashId
    );
    if (!item) throw notFound('Trash item not found.');

    const table = TABLE_BY_TYPE[item.entity_type];
    if (!table) throw badRequest('Unsupported record type in Trash.');

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `UPDATE ${table} SET deleted_at = NULL, updated_at = ? WHERE id = ?`,
        ts,
        item.entity_id
      );
      conn.run(`UPDATE deleted_records SET restored_at = ? WHERE id = ?`, ts, trashId);
      activityService.log({
        entityType: item.entity_type,
        entityId: item.entity_id,
        applicationId:
          item.entity_type === 'application'
            ? item.entity_id
            : safeJsonParse(item.metadata_json, {})?.applicationId || null,
        action: 'record_restored',
        summary: `Restored "${item.label}" from Trash`,
      });
    });

    return { restored: true, id: trashId, entityType: item.entity_type, entityId: item.entity_id };
  }

  function permanentlyDelete(trashId) {
    const item = conn.get(
      `SELECT * FROM deleted_records
       WHERE id = ? AND restored_at IS NULL AND permanently_deleted_at IS NULL`,
      trashId
    );
    if (!item) throw notFound('Trash item not found.');

    const table = TABLE_BY_TYPE[item.entity_type];
    if (!table) throw badRequest('Unsupported record type in Trash.');

    const ts = nowIso();
    const filesToCheck = [];

    conn.transaction(() => {
      if (item.entity_type === 'resume') {
        const linkedCount = conn.get(
          `SELECT COUNT(*) AS c FROM application_resumes WHERE resume_id = ?`,
          item.entity_id
        ).c;
        if (linkedCount > 0) {
          throw badRequest(
            'This resume version is linked to one or more applications and cannot be permanently deleted while referenced.'
          );
        }
        const row = conn.get(`SELECT file_id FROM resumes WHERE id = ?`, item.entity_id);
        if (row?.file_id) filesToCheck.push(row.file_id);
      } else if (item.entity_type === 'offer') {
        const row = conn.get(`SELECT offer_letter_file_id FROM offers WHERE id = ?`, item.entity_id);
        if (row?.offer_letter_file_id) filesToCheck.push(row.offer_letter_file_id);
      } else if (item.entity_type === 'communication') {
        const row = conn.get(`SELECT file_id FROM communications WHERE id = ?`, item.entity_id);
        if (row?.file_id) filesToCheck.push(row.file_id);
      } else if (item.entity_type === 'application') {
        // Gather files linked to this application's offers, comms, and attachments before cascade.
        const offerFiles = conn.all(
          `SELECT offer_letter_file_id AS id FROM offers WHERE application_id = ? AND offer_letter_file_id IS NOT NULL`,
          item.entity_id
        );
        const commFiles = conn.all(
          `SELECT file_id AS id FROM communications WHERE application_id = ? AND file_id IS NOT NULL`,
          item.entity_id
        );
        const attFiles = conn.all(
          `SELECT file_id AS id FROM application_attachments WHERE application_id = ?`,
          item.entity_id
        );
        for (const f of [...offerFiles, ...commFiles, ...attFiles]) {
          filesToCheck.push(f.id);
        }
      }

      conn.run(`DELETE FROM ${table} WHERE id = ?`, item.entity_id);
      conn.run(`UPDATE deleted_records SET permanently_deleted_at = ? WHERE id = ?`, ts, trashId);

      // Clean up files only if nothing else references them.
      for (const fileId of new Set(filesToCheck)) {
        fileService.deleteFileIfUnreferenced(fileId);
      }

      activityService.log({
        entityType: item.entity_type,
        entityId: item.entity_id,
        action: 'record_permanently_deleted',
        summary: `Permanently deleted "${item.label}"`,
      });
    });

    return { permanentlyDeleted: true, id: trashId };
  }

  return {
    list,
    restore,
    permanentlyDelete,
  };
}

module.exports = { createTrashService };
