const { nowIso, newId, normalizeOptionalString } = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

function validateOptionalDate(val, label) {
  const s = normalizeOptionalString(val);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw badRequest(`${label} must use YYYY-MM-DD format.`);
  }
  return s;
}

function createOfferService(conn, fileService, activityService) {
  function formatRow(row) {
    return {
      id: row.id,
      applicationId: row.application_id,
      companyName: row.company_name,
      jobRole: row.job_role,
      applicationStage: row.stage,
      compensationMin: row.compensation_min,
      compensationMax: row.compensation_max,
      compensationPeriod: row.compensation_period,
      compensationIsUnpaid: Boolean(row.compensation_is_unpaid),
      joiningDate: row.joining_date,
      internshipDuration: row.internship_duration,
      offerReceivedDate: row.offer_received_date,
      acceptanceDeadline: row.acceptance_deadline,
      notes: row.notes,
      offerLetterFile: row.offer_letter_file_id
        ? {
            id: row.offer_letter_file_id,
            originalName: row.file_name,
            sizeBytes: row.file_size,
            mimeType: row.file_mime,
          }
        : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list({ search = '', sort = 'newest', fromDate = '', toDate = '' } = {}) {
    const clauses = ['o.deleted_at IS NULL', 'a.deleted_at IS NULL'];
    const params = [];

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      clauses.push('(a.company_name LIKE ? OR a.job_role LIKE ? OR o.notes LIKE ? OR o.internship_duration LIKE ?)');
      params.push(q, q, q, q);
    }
    if (fromDate) {
      clauses.push('COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      clauses.push('COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) <= ?');
      params.push(toDate);
    }

    const where = `WHERE ${clauses.join(' AND ')}`;
    let orderBy = 'COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) DESC, o.created_at DESC';
    switch (sort) {
      case 'oldest':
        orderBy = 'COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) ASC, o.created_at ASC';
        break;
      case 'deadline':
        orderBy = 'CASE WHEN o.acceptance_deadline IS NULL THEN 1 ELSE 0 END, o.acceptance_deadline ASC';
        break;
      case 'salary_desc':
        orderBy = 'COALESCE(o.compensation_max, o.compensation_min, 0) DESC';
        break;
      case 'company':
        orderBy = 'a.company_name COLLATE NOCASE ASC';
        break;
      default:
        orderBy = 'COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) DESC, o.created_at DESC';
    }

    const rows = conn.all(
      `SELECT o.*, a.company_name, a.job_role, a.stage,
              f.original_name AS file_name, f.size_bytes AS file_size, f.mime_type AS file_mime
       FROM offers o
       JOIN applications a ON a.id = o.application_id
       LEFT JOIN files f ON f.id = o.offer_letter_file_id
       ${where}
       ORDER BY ${orderBy}`,
      ...params
    );
    return rows.map(formatRow);
  }

  function getById(id) {
    const row = conn.get(
      `SELECT o.*, a.company_name, a.job_role, a.stage,
              f.original_name AS file_name, f.size_bytes AS file_size, f.mime_type AS file_mime
       FROM offers o
       JOIN applications a ON a.id = o.application_id
       LEFT JOIN files f ON f.id = o.offer_letter_file_id
       WHERE o.id = ? AND o.deleted_at IS NULL`,
      id
    );
    if (!row) throw notFound('Offer not found.');
    return formatRow(row);
  }

  function parseOfferComp(data, existing = null) {
    const isUnpaid =
      data.compensationIsUnpaid !== undefined
        ? Boolean(data.compensationIsUnpaid)
        : existing
        ? Boolean(existing.compensation_is_unpaid)
        : false;
    if (isUnpaid) {
      return { min: 0, max: 0, period: data.compensationPeriod || 'monthly', isUnpaid: 1 };
    }
    const rawMin = data.compensationMin !== undefined ? data.compensationMin : existing?.compensation_min;
    const rawMax = data.compensationMax !== undefined ? data.compensationMax : existing?.compensation_max;
    const min = rawMin !== '' && rawMin !== null && rawMin !== undefined ? Number(rawMin) : null;
    const max = rawMax !== '' && rawMax !== null && rawMax !== undefined ? Number(rawMax) : null;
    if (min !== null && (!Number.isFinite(min) || min < 0)) {
      throw badRequest('Minimum offered compensation must be non-negative.');
    }
    if (max !== null && (!Number.isFinite(max) || max < 0)) {
      throw badRequest('Maximum offered compensation must be non-negative.');
    }
    if (min !== null && max !== null && min > max) {
      throw badRequest('Minimum compensation cannot exceed maximum compensation.');
    }
    const period =
      data.compensationPeriod === 'annual' || data.compensationPeriod === 'monthly'
        ? data.compensationPeriod
        : existing?.compensation_period || 'annual';
    return { min, max, period: min === null && max === null ? null : period, isUnpaid: 0 };
  }

  function create(data, file = null) {
    const applicationId = normalizeOptionalString(data.applicationId);
    if (!applicationId) throw badRequest('Linked application is required.');
    const app = conn.get(
      `SELECT id, company_name, job_role FROM applications WHERE id = ? AND deleted_at IS NULL`,
      applicationId
    );
    if (!app) throw badRequest('Selected application does not exist.');

    const comp = parseOfferComp(data);
    const joiningDate = validateOptionalDate(data.joiningDate, 'Joining date');
    const offerReceivedDate = validateOptionalDate(data.offerReceivedDate, 'Offer received date');
    const acceptanceDeadline = validateOptionalDate(data.acceptanceDeadline, 'Acceptance deadline');

    let savedFile = null;
    if (file) {
      savedFile = fileService.saveUploadedFile(file, 'offers', { pdfOnly: true });
    }

    const id = newId();
    const ts = nowIso();
    try {
      conn.transaction(() => {
        conn.run(
          `INSERT INTO offers (
            id, application_id, compensation_min, compensation_max, compensation_period,
            compensation_is_unpaid, joining_date, internship_duration, offer_letter_file_id,
            offer_received_date, acceptance_deadline, notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          applicationId,
          comp.min,
          comp.max,
          comp.period,
          comp.isUnpaid,
          joiningDate,
          normalizeOptionalString(data.internshipDuration),
          savedFile ? savedFile.id : null,
          offerReceivedDate,
          acceptanceDeadline,
          normalizeOptionalString(data.notes),
          ts,
          ts
        );
        activityService.log({
          entityType: 'offer',
          entityId: id,
          applicationId,
          action: 'offer_created',
          summary: `Recorded offer from ${app.company_name} — ${app.job_role}`,
          after: { joiningDate, acceptanceDeadline, compensationMin: comp.min, compensationMax: comp.max },
        });
      });
    } catch (err) {
      if (savedFile) fileService.removeUncommittedFile(savedFile.id);
      throw err;
    }

    return getById(id);
  }

  function update(id, data, file = null) {
    const existing = conn.get(
      `SELECT o.*, a.company_name, a.job_role
       FROM offers o
       JOIN applications a ON a.id = o.application_id
       WHERE o.id = ? AND o.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Offer not found.');

    const comp = parseOfferComp(data, existing);
    const joiningDate =
      data.joiningDate !== undefined ? validateOptionalDate(data.joiningDate, 'Joining date') : existing.joining_date;
    const offerReceivedDate =
      data.offerReceivedDate !== undefined
        ? validateOptionalDate(data.offerReceivedDate, 'Offer received date')
        : existing.offer_received_date;
    const acceptanceDeadline =
      data.acceptanceDeadline !== undefined
        ? validateOptionalDate(data.acceptanceDeadline, 'Acceptance deadline')
        : existing.acceptance_deadline;

    let newFile = null;
    if (file) {
      // Never silently overwrite previous offer letter file; store unique new file and preserve reference safely.
      newFile = fileService.saveUploadedFile(file, 'offers', { pdfOnly: true });
    }

    const ts = nowIso();
    try {
      conn.transaction(() => {
        conn.run(
          `UPDATE offers SET
            compensation_min = ?, compensation_max = ?, compensation_period = ?,
            compensation_is_unpaid = ?, joining_date = ?, internship_duration = ?,
            offer_letter_file_id = ?, offer_received_date = ?, acceptance_deadline = ?,
            notes = ?, updated_at = ?
           WHERE id = ?`,
          comp.min,
          comp.max,
          comp.period,
          comp.isUnpaid,
          joiningDate,
          data.internshipDuration !== undefined
            ? normalizeOptionalString(data.internshipDuration)
            : existing.internship_duration,
          newFile ? newFile.id : existing.offer_letter_file_id,
          offerReceivedDate,
          acceptanceDeadline,
          data.notes !== undefined ? normalizeOptionalString(data.notes) : existing.notes,
          ts,
          id
        );
        activityService.log({
          entityType: 'offer',
          entityId: id,
          applicationId: existing.application_id,
          action: 'offer_updated',
          summary: `Updated offer from ${existing.company_name} — ${existing.job_role}`,
        });
      });
    } catch (err) {
      if (newFile) fileService.removeUncommittedFile(newFile.id);
      throw err;
    }

    return getById(id);
  }

  function softDelete(id) {
    const existing = conn.get(
      `SELECT o.*, a.company_name, a.job_role
       FROM offers o
       JOIN applications a ON a.id = o.application_id
       WHERE o.id = ? AND o.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Offer not found.');
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE offers SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'offer', ?, ?, ?, ?)`,
        newId(),
        id,
        `Offer: ${existing.company_name} — ${existing.job_role}`,
        ts,
        JSON.stringify({ applicationId: existing.application_id, fileId: existing.offer_letter_file_id })
      );
      activityService.log({
        entityType: 'offer',
        entityId: id,
        applicationId: existing.application_id,
        action: 'record_deleted',
        summary: `Moved offer from ${existing.company_name} — ${existing.job_role} to Trash`,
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

module.exports = { createOfferService };
