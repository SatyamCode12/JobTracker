const { nowIso, toLocalDateString, newId, normalizeOptionalString } = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

function createResumeService(conn, fileService, activityService) {
  function parseRolesInput(rawRoles) {
    if (!rawRoles) return [];
    let list = [];
    if (Array.isArray(rawRoles)) {
      list = rawRoles;
    } else if (typeof rawRoles === 'string') {
      const trimmed = rawRoles.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) list = parsed;
        } catch {
          list = trimmed.split(',');
        }
      } else {
        list = trimmed.split(',');
      }
    }
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const clean = String(item || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(clean.slice(0, 100));
      }
    }
    return out;
  }

  function formatRow(row) {
    const roles = conn
      .all(`SELECT role_name FROM resume_roles WHERE resume_id = ? ORDER BY role_name COLLATE NOCASE ASC`, row.id)
      .map((r) => r.role_name);
    const appCount = conn.get(
      `SELECT COUNT(*) AS c
       FROM application_resumes ar
       JOIN applications a ON a.id = ar.application_id
       WHERE ar.resume_id = ? AND a.deleted_at IS NULL`,
      row.id
    ).c;

    return {
      id: row.id,
      name: row.name,
      versionLabel: row.version_label,
      uploadDate: row.upload_date,
      notes: row.notes,
      roles,
      applicationCount: appCount,
      file: {
        id: row.file_id,
        originalName: row.original_name,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        extension: row.extension,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list({ search = '', role = '', sort = 'newest', includeDeleted = false } = {}) {
    const clauses = [];
    const params = [];

    if (!includeDeleted) {
      clauses.push('r.deleted_at IS NULL');
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      clauses.push(
        `(r.name LIKE ? OR r.version_label LIKE ? OR r.notes LIKE ? OR f.original_name LIKE ?
          OR EXISTS (SELECT 1 FROM resume_roles rr WHERE rr.resume_id = r.id AND rr.role_name LIKE ?))`
      );
      params.push(q, q, q, q, q);
    }
    if (role && role.trim()) {
      clauses.push(
        `EXISTS (SELECT 1 FROM resume_roles rr WHERE rr.resume_id = r.id AND rr.role_name LIKE ?)`
      );
      params.push(`%${role.trim()}%`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    let orderBy = 'r.upload_date DESC, r.created_at DESC';
    switch (sort) {
      case 'oldest':
        orderBy = 'r.upload_date ASC, r.created_at ASC';
        break;
      case 'name':
        orderBy = 'r.name COLLATE NOCASE ASC, r.version_label COLLATE NOCASE ASC';
        break;
      case 'version':
        orderBy = 'r.version_label COLLATE NOCASE DESC, r.created_at DESC';
        break;
      default:
        orderBy = 'r.upload_date DESC, r.created_at DESC';
    }

    const rows = conn.all(
      `SELECT r.*, f.original_name, f.mime_type, f.size_bytes, f.extension
       FROM resumes r
       JOIN files f ON f.id = r.file_id
       ${where}
       ORDER BY ${orderBy}`,
      ...params
    );
    return rows.map(formatRow);
  }

  function getById(id, { includeDeleted = false } = {}) {
    const where = includeDeleted ? 'r.id = ?' : 'r.id = ? AND r.deleted_at IS NULL';
    const row = conn.get(
      `SELECT r.*, f.original_name, f.mime_type, f.size_bytes, f.extension
       FROM resumes r
       JOIN files f ON f.id = r.file_id
       WHERE ${where}`,
      id
    );
    if (!row) throw notFound('Resume not found.');
    const formatted = formatRow(row);
    formatted.linkedApplications = conn.all(
      `SELECT a.id, a.company_name AS companyName, a.job_role AS jobRole, a.stage, a.date_applied AS dateApplied
       FROM application_resumes ar
       JOIN applications a ON a.id = ar.application_id
       WHERE ar.resume_id = ? AND a.deleted_at IS NULL
       ORDER BY a.created_at DESC`,
      id
    );
    return formatted;
  }

  function create({ file, name, versionLabel, uploadDate, notes, roles }) {
    const cleanName = normalizeOptionalString(name);
    if (!cleanName) throw badRequest('Resume name is required.');
    const cleanVersion = normalizeOptionalString(versionLabel) || 'v1';
    const cleanUploadDate = normalizeOptionalString(uploadDate) || toLocalDateString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanUploadDate)) {
      throw badRequest('Upload date must use YYYY-MM-DD format.');
    }
    const roleList = parseRolesInput(roles);

    // Save PDF to filesystem first (validates PDF-only + magic bytes + 20MB limit)
    const savedFile = fileService.saveUploadedFile(file, 'resumes', { pdfOnly: true });
    const id = newId();
    const ts = nowIso();

    try {
      conn.transaction(() => {
        conn.run(
          `INSERT INTO resumes (id, name, version_label, upload_date, notes, file_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          cleanName,
          cleanVersion,
          cleanUploadDate,
          normalizeOptionalString(notes),
          savedFile.id,
          ts,
          ts
        );
        const insertRole = conn.prepare(
          `INSERT OR IGNORE INTO resume_roles (id, resume_id, role_name, created_at) VALUES (?, ?, ?, ?)`
        );
        for (const roleName of roleList) {
          insertRole.run(newId(), id, roleName, ts);
        }
        activityService.log({
          entityType: 'resume',
          entityId: id,
          action: 'resume_uploaded',
          summary: `Uploaded resume "${cleanName}" (${cleanVersion})`,
          after: { name: cleanName, versionLabel: cleanVersion, roles: roleList },
        });
      });
    } catch (err) {
      fileService.removeUncommittedFile(savedFile.id);
      throw err;
    }

    return getById(id);
  }

  function update(id, data) {
    const existing = conn.get(`SELECT * FROM resumes WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Resume not found.');

    const nextName = data.name !== undefined ? normalizeOptionalString(data.name) : existing.name;
    if (!nextName) throw badRequest('Resume name cannot be empty.');
    const nextVersion =
      data.versionLabel !== undefined
        ? normalizeOptionalString(data.versionLabel) || existing.version_label
        : existing.version_label;
    const nextUploadDate =
      data.uploadDate !== undefined ? normalizeOptionalString(data.uploadDate) : existing.upload_date;
    if (!nextUploadDate || !/^\d{4}-\d{2}-\d{2}$/.test(nextUploadDate)) {
      throw badRequest('Upload date must use YYYY-MM-DD format.');
    }
    const nextNotes = data.notes !== undefined ? normalizeOptionalString(data.notes) : existing.notes;
    const prevRoles = conn
      .all(`SELECT role_name FROM resume_roles WHERE resume_id = ?`, id)
      .map((r) => r.role_name);
    const nextRoles = data.roles !== undefined ? parseRolesInput(data.roles) : prevRoles;

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `UPDATE resumes
         SET name = ?, version_label = ?, upload_date = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        nextName,
        nextVersion,
        nextUploadDate,
        nextNotes,
        ts,
        id
      );
      if (data.roles !== undefined) {
        conn.run(`DELETE FROM resume_roles WHERE resume_id = ?`, id);
        const insertRole = conn.prepare(
          `INSERT OR IGNORE INTO resume_roles (id, resume_id, role_name, created_at) VALUES (?, ?, ?, ?)`
        );
        for (const roleName of nextRoles) {
          insertRole.run(newId(), id, roleName, ts);
        }
      }
      activityService.log({
        entityType: 'resume',
        entityId: id,
        action: 'resume_updated',
        summary: `Updated resume "${nextName}" (${nextVersion})`,
        before: { name: existing.name, versionLabel: existing.version_label, roles: prevRoles },
        after: { name: nextName, versionLabel: nextVersion, roles: nextRoles },
      });
    });

    return getById(id);
  }

  function softDelete(id) {
    const existing = conn.get(`SELECT * FROM resumes WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Resume not found.');
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE resumes SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'resume', ?, ?, ?, ?)`,
        newId(),
        id,
        `${existing.name} (${existing.version_label})`,
        ts,
        JSON.stringify({ fileId: existing.file_id })
      );
      activityService.log({
        entityType: 'resume',
        entityId: id,
        action: 'record_deleted',
        summary: `Moved resume "${existing.name}" (${existing.version_label}) to Trash`,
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

module.exports = { createResumeService };
