const { nowIso, toLocalDateString, newId, normalizeOptionalString } = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

function createRejectionService(conn, activityService) {
  function formatRow(row) {
    const communications = conn.all(
      `SELECT c.id, c.contact_email AS contactEmail, c.subject, c.body,
              c.communication_date AS communicationDate, c.direction,
              f.id AS fileId, f.original_name AS fileName, f.size_bytes AS fileSize, f.extension AS fileExt
       FROM communications c
       LEFT JOIN files f ON f.id = c.file_id
       WHERE c.rejection_id = ? AND c.deleted_at IS NULL
       ORDER BY c.communication_date DESC, c.created_at DESC`,
      row.id
    ).map((c) => ({
      id: c.id,
      contactEmail: c.contactEmail,
      subject: c.subject,
      body: c.body,
      communicationDate: c.communicationDate,
      direction: c.direction,
      file: c.fileId
        ? { id: c.fileId, originalName: c.fileName, sizeBytes: c.fileSize, extension: c.fileExt }
        : null,
    }));

    return {
      id: row.id,
      applicationId: row.application_id,
      companyName: row.company_name,
      jobRole: row.job_role,
      applicationStage: row.stage,
      rejectionDate: row.rejection_date,
      reason: row.reason,
      communicationText: row.communication_text,
      interviewFeedback: row.interview_feedback,
      notes: row.notes,
      communications,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list({ search = '', sort = 'newest', fromDate = '', toDate = '' } = {}) {
    const clauses = ['r.deleted_at IS NULL', 'a.deleted_at IS NULL'];
    const params = [];

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      clauses.push(
        `(a.company_name LIKE ? OR a.job_role LIKE ? OR r.reason LIKE ? OR r.interview_feedback LIKE ? OR r.notes LIKE ? OR r.communication_text LIKE ?)`
      );
      params.push(q, q, q, q, q, q);
    }
    if (fromDate) {
      clauses.push('r.rejection_date >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      clauses.push('r.rejection_date <= ?');
      params.push(toDate);
    }

    const where = `WHERE ${clauses.join(' AND ')}`;
    let orderBy = 'r.rejection_date DESC, r.created_at DESC';
    switch (sort) {
      case 'oldest':
        orderBy = 'r.rejection_date ASC, r.created_at ASC';
        break;
      case 'company':
        orderBy = 'a.company_name COLLATE NOCASE ASC, r.rejection_date DESC';
        break;
      default:
        orderBy = 'r.rejection_date DESC, r.created_at DESC';
    }

    const rows = conn.all(
      `SELECT r.*, a.company_name, a.job_role, a.stage
       FROM rejections r
       JOIN applications a ON a.id = r.application_id
       ${where}
       ORDER BY ${orderBy}`,
      ...params
    );
    return rows.map(formatRow);
  }

  function getById(id) {
    const row = conn.get(
      `SELECT r.*, a.company_name, a.job_role, a.stage
       FROM rejections r
       JOIN applications a ON a.id = r.application_id
       WHERE r.id = ? AND r.deleted_at IS NULL`,
      id
    );
    if (!row) throw notFound('Rejection record not found.');
    return formatRow(row);
  }

  function create(data) {
    const applicationId = normalizeOptionalString(data.applicationId);
    if (!applicationId) throw badRequest('Linked application is required.');
    const app = conn.get(
      `SELECT id, company_name, job_role FROM applications WHERE id = ? AND deleted_at IS NULL`,
      applicationId
    );
    if (!app) throw badRequest('Selected application does not exist.');

    const rejectionDate = normalizeOptionalString(data.rejectionDate) || toLocalDateString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rejectionDate)) {
      throw badRequest('Rejection date must use YYYY-MM-DD format.');
    }

    const id = newId();
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `INSERT INTO rejections
          (id, application_id, rejection_date, reason, communication_text, interview_feedback, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        applicationId,
        rejectionDate,
        normalizeOptionalString(data.reason),
        normalizeOptionalString(data.communicationText),
        normalizeOptionalString(data.interviewFeedback),
        normalizeOptionalString(data.notes),
        ts,
        ts
      );
      activityService.log({
        entityType: 'rejection',
        entityId: id,
        applicationId,
        action: 'rejection_created',
        summary: `Recorded rejection for ${app.company_name} — ${app.job_role}`,
        after: { rejectionDate, reason: normalizeOptionalString(data.reason) },
      });
    });

    return getById(id);
  }

  function update(id, data) {
    const existing = conn.get(
      `SELECT r.*, a.company_name, a.job_role
       FROM rejections r
       JOIN applications a ON a.id = r.application_id
       WHERE r.id = ? AND r.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Rejection record not found.');

    const rejectionDate =
      data.rejectionDate !== undefined
        ? normalizeOptionalString(data.rejectionDate)
        : existing.rejection_date;
    if (!rejectionDate || !/^\d{4}-\d{2}-\d{2}$/.test(rejectionDate)) {
      throw badRequest('Rejection date must use YYYY-MM-DD format.');
    }

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `UPDATE rejections
         SET rejection_date = ?, reason = ?, communication_text = ?, interview_feedback = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        rejectionDate,
        data.reason !== undefined ? normalizeOptionalString(data.reason) : existing.reason,
        data.communicationText !== undefined
          ? normalizeOptionalString(data.communicationText)
          : existing.communication_text,
        data.interviewFeedback !== undefined
          ? normalizeOptionalString(data.interviewFeedback)
          : existing.interview_feedback,
        data.notes !== undefined ? normalizeOptionalString(data.notes) : existing.notes,
        ts,
        id
      );
      activityService.log({
        entityType: 'rejection',
        entityId: id,
        applicationId: existing.application_id,
        action: 'rejection_updated',
        summary: `Updated rejection record for ${existing.company_name} — ${existing.job_role}`,
      });
    });

    return getById(id);
  }

  function softDelete(id) {
    const existing = conn.get(
      `SELECT r.*, a.company_name, a.job_role
       FROM rejections r
       JOIN applications a ON a.id = r.application_id
       WHERE r.id = ? AND r.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Rejection record not found.');
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE rejections SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'rejection', ?, ?, ?, ?)`,
        newId(),
        id,
        `Rejection: ${existing.company_name} — ${existing.job_role} (${existing.rejection_date})`,
        ts,
        JSON.stringify({ applicationId: existing.application_id })
      );
      activityService.log({
        entityType: 'rejection',
        entityId: id,
        applicationId: existing.application_id,
        action: 'record_deleted',
        summary: `Moved rejection record for ${existing.company_name} — ${existing.job_role} to Trash`,
      });
    });
    return { deleted: true, id };
  }

  return {
    list,
    getById,
    create,
    update,
    softDelete,
  };
}

module.exports = { createRejectionService };
