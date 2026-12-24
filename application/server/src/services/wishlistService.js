const { WISHLIST_PRIORITIES } = require('../../../shared/constants');
const { nowIso, newId, normalizeOptionalString, normalizeUrl } = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

const PRIORITY_SET = new Set(WISHLIST_PRIORITIES);

function createWishlistService(conn, activityService) {
  function formatRow(row) {
    const linkedApps = conn.all(
      `SELECT a.id, a.company_name AS companyName, a.job_role AS jobRole, a.stage
       FROM wishlist_application_links l
       JOIN applications a ON a.id = l.application_id
       WHERE l.wishlist_item_id = ? AND a.deleted_at IS NULL
       ORDER BY l.created_at DESC`,
      row.id
    );
    return {
      id: row.id,
      companyName: row.company_name,
      jobRole: row.job_role,
      websiteUrl: row.website_url,
      deadline: row.deadline,
      notes: row.notes,
      contactInfo: row.contact_info,
      location: row.location,
      priority: row.priority,
      linkedApplications: linkedApps,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list({ search = '', priority = '', sort = 'priority_important', fromDate = '', toDate = '' } = {}) {
    const clauses = ['deleted_at IS NULL'];
    const params = [];

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      clauses.push(
        `(company_name LIKE ? OR job_role LIKE ? OR notes LIKE ? OR contact_info LIKE ? OR location LIKE ? OR website_url LIKE ?)`
      );
      params.push(q, q, q, q, q, q);
    }

    if (priority && PRIORITY_SET.has(priority)) {
      clauses.push('priority = ?');
      params.push(priority);
    }

    if (fromDate) {
      clauses.push('substr(created_at, 1, 10) >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      clauses.push('substr(created_at, 1, 10) <= ?');
      params.push(toDate);
    }

    const where = `WHERE ${clauses.join(' AND ')}`;
    let orderBy = `CASE priority WHEN 'Important' THEN 0 ELSE 1 END, created_at DESC`;
    switch (sort) {
      case 'newest':
        orderBy = 'created_at DESC';
        break;
      case 'oldest':
        orderBy = 'created_at ASC';
        break;
      case 'company':
        orderBy = 'company_name COLLATE NOCASE ASC, created_at DESC';
        break;
      case 'deadline':
        orderBy = 'CASE WHEN deadline IS NULL THEN 1 ELSE 0 END, deadline ASC, created_at DESC';
        break;
      case 'priority_important':
      default:
        orderBy = `CASE priority WHEN 'Important' THEN 0 ELSE 1 END, created_at DESC`;
    }

    const rows = conn.all(`SELECT * FROM wishlist_items ${where} ORDER BY ${orderBy}`, ...params);
    return rows.map(formatRow);
  }

  function getById(id, { includeDeleted = false } = {}) {
    const where = includeDeleted ? 'id = ?' : 'id = ? AND deleted_at IS NULL';
    const row = conn.get(`SELECT * FROM wishlist_items WHERE ${where}`, id);
    if (!row) throw notFound('Wishlist item not found.');
    return formatRow(row);
  }

  function create(data) {
    const companyName = normalizeOptionalString(data.companyName);
    const jobRole = normalizeOptionalString(data.jobRole);
    if (!companyName) throw badRequest('Company / organization name is required.');
    if (!jobRole) throw badRequest('Potential job role is required.');
    if (!PRIORITY_SET.has(data.priority)) {
      throw badRequest('Please select a priority: Important or Normal.');
    }

    let websiteUrl = null;
    if (data.websiteUrl) {
      websiteUrl = normalizeUrl(data.websiteUrl);
      if (!websiteUrl) throw badRequest('Website URL must be a valid http(s) URL.');
    }
    const deadline = normalizeOptionalString(data.deadline);
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      throw badRequest('Application deadline must use YYYY-MM-DD format.');
    }

    const id = newId();
    const ts = nowIso();

    conn.transaction(() => {
      conn.run(
        `INSERT INTO wishlist_items
          (id, company_name, job_role, website_url, deadline, notes, contact_info, location, priority, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        companyName,
        jobRole,
        websiteUrl,
        deadline,
        normalizeOptionalString(data.notes),
        normalizeOptionalString(data.contactInfo),
        normalizeOptionalString(data.location),
        data.priority,
        ts,
        ts
      );
      activityService.log({
        entityType: 'wishlist',
        entityId: id,
        action: 'wishlist_created',
        summary: `Saved job idea: ${companyName} — ${jobRole} (${data.priority})`,
        after: { companyName, jobRole, priority: data.priority },
      });
    });

    return getById(id);
  }

  function update(id, data) {
    const existing = conn.get(`SELECT * FROM wishlist_items WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Wishlist item not found.');

    const companyName =
      data.companyName !== undefined ? normalizeOptionalString(data.companyName) : existing.company_name;
    const jobRole =
      data.jobRole !== undefined ? normalizeOptionalString(data.jobRole) : existing.job_role;
    if (!companyName) throw badRequest('Company / organization name is required.');
    if (!jobRole) throw badRequest('Potential job role is required.');

    const priority = data.priority !== undefined ? data.priority : existing.priority;
    if (!PRIORITY_SET.has(priority)) {
      throw badRequest('Priority must be Important or Normal.');
    }

    let websiteUrl = existing.website_url;
    if (data.websiteUrl !== undefined) {
      websiteUrl = data.websiteUrl ? normalizeUrl(data.websiteUrl) : null;
      if (data.websiteUrl && !websiteUrl) {
        throw badRequest('Website URL must be a valid http(s) URL.');
      }
    }
    const deadline = data.deadline !== undefined ? normalizeOptionalString(data.deadline) : existing.deadline;
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      throw badRequest('Application deadline must use YYYY-MM-DD format.');
    }

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `UPDATE wishlist_items
         SET company_name = ?, job_role = ?, website_url = ?, deadline = ?,
             notes = ?, contact_info = ?, location = ?, priority = ?, updated_at = ?
         WHERE id = ?`,
        companyName,
        jobRole,
        websiteUrl,
        deadline,
        data.notes !== undefined ? normalizeOptionalString(data.notes) : existing.notes,
        data.contactInfo !== undefined ? normalizeOptionalString(data.contactInfo) : existing.contact_info,
        data.location !== undefined ? normalizeOptionalString(data.location) : existing.location,
        priority,
        ts,
        id
      );
      activityService.log({
        entityType: 'wishlist',
        entityId: id,
        action: 'wishlist_updated',
        summary: `Updated wishlist item: ${companyName} — ${jobRole}`,
      });
    });

    return getById(id);
  }

  function softDelete(id) {
    const existing = conn.get(`SELECT * FROM wishlist_items WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Wishlist item not found.');
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE wishlist_items SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'wishlist', ?, ?, ?, ?)`,
        newId(),
        id,
        `${existing.company_name} — ${existing.job_role}`,
        ts,
        JSON.stringify({ priority: existing.priority })
      );
      activityService.log({
        entityType: 'wishlist',
        entityId: id,
        action: 'record_deleted',
        summary: `Moved wishlist item "${existing.company_name} — ${existing.job_role}" to Trash`,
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

module.exports = { createWishlistService };
