const { nowIso, toLocalDateString, newId, normalizeOptionalString } = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

const VALID_DIRECTIONS = new Set(['manual', 'received', 'sent_note']);

function createCommunicationService(conn, fileService, activityService) {
  function formatRow(row) {
    return {
      id: row.id,
      applicationId: row.application_id,
      rejectionId: row.rejection_id,
      contactEmail: row.contact_email,
      subject: row.subject,
      body: row.body,
      communicationDate: row.communication_date,
      direction: row.direction,
      file: row.file_id
        ? {
            id: row.file_id,
            originalName: row.file_name,
            sizeBytes: row.file_size,
            extension: row.file_ext,
            mimeType: row.file_mime,
          }
        : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list({ applicationId = null, rejectionId = null } = {}) {
    const clauses = ['c.deleted_at IS NULL'];
    const params = [];
    if (applicationId) {
      clauses.push('c.application_id = ?');
      params.push(applicationId);
    }
    if (rejectionId) {
      clauses.push('c.rejection_id = ?');
      params.push(rejectionId);
    }
    const rows = conn.all(
      `SELECT c.*, f.original_name AS file_name, f.size_bytes AS file_size, f.extension AS file_ext, f.mime_type AS file_mime
       FROM communications c
       LEFT JOIN files f ON f.id = c.file_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY c.communication_date DESC, c.created_at DESC`,
      ...params
    );
    return rows.map(formatRow);
  }

  function create(data, file = null) {
    const applicationId = normalizeOptionalString(data.applicationId);
    if (!applicationId) throw badRequest('Linked application is required.');
    const app = conn.get(
      `SELECT id, company_name, job_role FROM applications WHERE id = ? AND deleted_at IS NULL`,
      applicationId
    );
    if (!app) throw badRequest('Selected application does not exist.');

    const rejectionId = normalizeOptionalString(data.rejectionId);
    if (rejectionId) {
      const rj = conn.get(`SELECT id FROM rejections WHERE id = ? AND deleted_at IS NULL`, rejectionId);
      if (!rj) throw badRequest('Linked rejection record does not exist.');
    }

    const direction = VALID_DIRECTIONS.has(data.direction) ? data.direction : 'manual';
    const communicationDate = normalizeOptionalString(data.communicationDate) || toLocalDateString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(communicationDate)) {
      throw badRequest('Communication date must use YYYY-MM-DD format.');
    }

    let savedFile = null;
    if (file) {
      savedFile = fileService.saveUploadedFile(file, 'communications', { pdfOnly: false });
    }

    const id = newId();
    const ts = nowIso();
    try {
      conn.transaction(() => {
        conn.run(
          `INSERT INTO communications
            (id, application_id, rejection_id, contact_email, subject, body, communication_date, direction, file_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          applicationId,
          rejectionId,
          normalizeOptionalString(data.contactEmail),
          normalizeOptionalString(data.subject),
          normalizeOptionalString(data.body),
          communicationDate,
          direction,
          savedFile ? savedFile.id : null,
          ts,
          ts
        );
        activityService.log({
          entityType: 'communication',
          entityId: id,
          applicationId,
          action: 'communication_added',
          summary: `Logged communication for ${app.company_name} — ${app.job_role}${
            data.subject ? `: "${String(data.subject).trim()}"` : ''
          }`,
        });
      });
    } catch (err) {
      if (savedFile) fileService.removeUncommittedFile(savedFile.id);
      throw err;
    }

    const row = conn.get(
      `SELECT c.*, f.original_name AS file_name, f.size_bytes AS file_size, f.extension AS file_ext, f.mime_type AS file_mime
       FROM communications c
       LEFT JOIN files f ON f.id = c.file_id
       WHERE c.id = ?`,
      id
    );
    return formatRow(row);
  }

  function softDelete(id) {
    const existing = conn.get(`SELECT * FROM communications WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Communication record not found.');
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE communications SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'communication', ?, ?, ?, ?)`,
        newId(),
        id,
        existing.subject ? `Communication: ${existing.subject}` : `Communication (${existing.communication_date})`,
        ts,
        JSON.stringify({ applicationId: existing.application_id, fileId: existing.file_id })
      );
    });
    return { deleted: true, id };
  }

  return {
    list,
    create,
    softDelete,
  };
}

module.exports = { createCommunicationService };
