const { nowIso, newId, safeJsonParse } = require('../utils/format');

function createActivityService(conn) {
  function log({
    entityType,
    entityId,
    applicationId = null,
    action,
    summary,
    before = null,
    after = null,
  }) {
    const id = newId();
    const createdAt = nowIso();
    conn.run(
      `INSERT INTO activity_logs
        (id, entity_type, entity_id, application_id, action, summary, before_json, after_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      entityType,
      entityId,
      applicationId,
      action,
      summary,
      before !== null && before !== undefined ? JSON.stringify(before) : null,
      after !== null && after !== undefined ? JSON.stringify(after) : null,
      createdAt
    );
    return id;
  }

  function formatRow(row) {
    return {
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      applicationId: row.application_id,
      action: row.action,
      summary: row.summary,
      before: safeJsonParse(row.before_json, null),
      after: safeJsonParse(row.after_json, null),
      createdAt: row.created_at,
    };
  }

  function listRecent({ limit = 25, fromDate = null, toDate = null } = {}) {
    const clauses = [];
    const params = [];
    if (fromDate) {
      clauses.push(`substr(created_at, 1, 10) >= ?`);
      params.push(fromDate);
    }
    if (toDate) {
      clauses.push(`substr(created_at, 1, 10) <= ?`);
      params.push(toDate);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 200);
    const rows = conn.all(
      `SELECT * FROM activity_logs ${where} ORDER BY created_at DESC LIMIT ?`,
      ...params,
      safeLimit
    );
    return rows.map(formatRow);
  }

  function listByApplication(applicationId, limit = 100) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 300);
    const rows = conn.all(
      `SELECT * FROM activity_logs
       WHERE application_id = ? OR (entity_type = 'application' AND entity_id = ?)
       ORDER BY created_at DESC
       LIMIT ?`,
      applicationId,
      applicationId,
      safeLimit
    );
    return rows.map(formatRow);
  }

  return {
    log,
    listRecent,
    listByApplication,
  };
}

module.exports = { createActivityService };
