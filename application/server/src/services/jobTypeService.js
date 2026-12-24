const { nowIso, newId } = require('../utils/format');
const { badRequest, notFound, conflict } = require('../utils/httpError');

function createJobTypeService(conn) {
  function list({ includeDeleted = false } = {}) {
    const where = includeDeleted ? '' : 'WHERE jt.deleted_at IS NULL';
    const rows = conn.all(
      `SELECT jt.*,
        (SELECT COUNT(*) FROM applications a WHERE a.job_type_id = jt.id AND a.deleted_at IS NULL) AS application_count
       FROM job_types jt
       ${where}
       ORDER BY jt.sort_order ASC, jt.name COLLATE NOCASE ASC`
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      isActive: Boolean(r.is_active),
      sortOrder: r.sort_order,
      applicationCount: r.application_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      deletedAt: r.deleted_at,
    }));
  }

  function create(name) {
    const trimmed = String(name || '').trim();
    if (!trimmed) throw badRequest('Category name is required.');
    if (trimmed.length > 80) throw badRequest('Category name must be 80 characters or fewer.');

    const existing = conn.get(
      `SELECT * FROM job_types WHERE name = ? COLLATE NOCASE`,
      trimmed
    );
    if (existing) {
      if (existing.deleted_at) {
        // Reactivate previously removed category cleanly
        const ts = nowIso();
        conn.run(
          `UPDATE job_types SET name = ?, is_active = 1, deleted_at = NULL, updated_at = ? WHERE id = ?`,
          trimmed,
          ts,
          existing.id
        );
        return getById(existing.id);
      }
      throw conflict(`Category "${trimmed}" already exists.`);
    }

    const maxSort = conn.get(`SELECT COALESCE(MAX(sort_order), -1) AS m FROM job_types`).m;
    const id = newId();
    const ts = nowIso();
    conn.run(
      `INSERT INTO job_types (id, name, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, 1, ?, ?, ?)`,
      id,
      trimmed,
      maxSort + 1,
      ts,
      ts
    );
    return getById(id);
  }

  function getById(id) {
    const r = conn.get(
      `SELECT jt.*,
        (SELECT COUNT(*) FROM applications a WHERE a.job_type_id = jt.id AND a.deleted_at IS NULL) AS application_count
       FROM job_types jt WHERE jt.id = ?`,
      id
    );
    if (!r) throw notFound('Job category not found.');
    return {
      id: r.id,
      name: r.name,
      isActive: Boolean(r.is_active),
      sortOrder: r.sort_order,
      applicationCount: r.application_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      deletedAt: r.deleted_at,
    };
  }

  function rename(id, newName) {
    const existing = conn.get(`SELECT * FROM job_types WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Job category not found.');
    const trimmed = String(newName || '').trim();
    if (!trimmed) throw badRequest('Category name is required.');
    if (trimmed.length > 80) throw badRequest('Category name must be 80 characters or fewer.');

    const clash = conn.get(
      `SELECT id FROM job_types WHERE name = ? COLLATE NOCASE AND id != ?`,
      trimmed,
      id
    );
    if (clash) throw conflict(`Category "${trimmed}" already exists.`);

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `UPDATE job_types SET name = ?, updated_at = ? WHERE id = ?`,
        trimmed,
        ts,
        id
      );
      // Keep denormalized display label in sync with the renamed category.
      conn.run(
        `UPDATE applications SET job_type_label = ? WHERE job_type_id = ?`,
        trimmed,
        id
      );
    });
    return getById(id);
  }

  // Safely removes category from active selections without modifying or destroying historical applications.
  function remove(id) {
    const existing = conn.get(`SELECT * FROM job_types WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Job category not found.');

    const ts = nowIso();
    const linkedCount = conn.get(
      `SELECT COUNT(*) AS c FROM applications WHERE job_type_id = ?`,
      id
    ).c;

    conn.transaction(() => {
      // Preserve historical label text on applications referencing this category.
      conn.run(
        `UPDATE applications SET job_type_label = COALESCE(job_type_label, ?) WHERE job_type_id = ?`,
        existing.name,
        id
      );
      // Soft-delete category so historical foreign keys and data remain 100% intact.
      conn.run(
        `UPDATE job_types SET is_active = 0, deleted_at = ?, updated_at = ? WHERE id = ?`,
        ts,
        ts,
        id
      );
    });

    return {
      removedId: id,
      name: existing.name,
      preservedApplications: linkedCount,
    };
  }

  return {
    list,
    getById,
    create,
    rename,
    remove,
  };
}

module.exports = { createJobTypeService };
