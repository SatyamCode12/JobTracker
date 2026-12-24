const {
  nowIso,
  toLocalDateString,
  addDaysToLocalDate,
  newId,
  normalizeOptionalString,
} = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

function createFollowUpService(conn, settingsService, activityService) {
  function suggestDate(baseDate = null) {
    const interval = Number(settingsService.get('default_follow_up_interval_days')) || 7;
    const base = baseDate && /^\d{4}-\d{2}-\d{2}$/.test(baseDate) ? baseDate : toLocalDateString();
    return {
      suggestedDate: addDaysToLocalDate(base, interval),
      intervalDays: interval,
      baseDate: base,
    };
  }

  function formatRow(row) {
    const today = toLocalDateString();
    return {
      id: row.id,
      applicationId: row.application_id,
      companyName: row.company_name,
      jobRole: row.job_role,
      applicationStage: row.stage,
      scheduledDate: row.scheduled_date,
      status: row.status,
      completedAt: row.completed_at,
      notes: row.notes,
      rescheduledFromDate: row.rescheduled_from_date,
      rescheduleCount: row.reschedule_count,
      isOverdue: row.status === 'pending' && row.scheduled_date < today,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function list(filters = {}) {
    const clauses = ['f.deleted_at IS NULL', 'a.deleted_at IS NULL'];
    const params = [];
    const today = toLocalDateString();

    if (filters.applicationId) {
      clauses.push('f.application_id = ?');
      params.push(filters.applicationId);
    }

    if (filters.status === 'pending') {
      clauses.push("f.status = 'pending'");
    } else if (filters.status === 'completed') {
      clauses.push("f.status = 'completed'");
    } else if (filters.status === 'overdue') {
      clauses.push("f.status = 'pending' AND f.scheduled_date < ?");
      params.push(today);
    } else if (filters.status === 'upcoming') {
      clauses.push("f.status = 'pending' AND f.scheduled_date >= ?");
      params.push(today);
    }

    if (filters.fromDate) {
      clauses.push('f.scheduled_date >= ?');
      params.push(filters.fromDate);
    }
    if (filters.toDate) {
      clauses.push('f.scheduled_date <= ?');
      params.push(filters.toDate);
    }

    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      clauses.push('(a.company_name LIKE ? OR a.job_role LIKE ? OR f.notes LIKE ?)');
      params.push(q, q, q);
    }

    const where = `WHERE ${clauses.join(' AND ')}`;
    let orderBy = 'f.scheduled_date ASC, f.created_at DESC';
    switch (filters.sort) {
      case 'date_desc':
        orderBy = 'f.scheduled_date DESC, f.created_at DESC';
        break;
      case 'company':
        orderBy = 'a.company_name COLLATE NOCASE ASC, f.scheduled_date ASC';
        break;
      case 'newest':
        orderBy = 'f.created_at DESC';
        break;
      default:
        orderBy = 'f.scheduled_date ASC, f.created_at DESC';
    }

    const rows = conn.all(
      `SELECT f.*, a.company_name, a.job_role, a.stage
       FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       ${where}
       ORDER BY ${orderBy}`,
      ...params
    );
    return rows.map(formatRow);
  }

  function getById(id) {
    const row = conn.get(
      `SELECT f.*, a.company_name, a.job_role, a.stage
       FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE f.id = ? AND f.deleted_at IS NULL`,
      id
    );
    if (!row) throw notFound('Follow-up not found.');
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

    const scheduledDate =
      normalizeOptionalString(data.scheduledDate) || suggestDate().suggestedDate;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      throw badRequest('Scheduled date must use YYYY-MM-DD format.');
    }

    const id = newId();
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `INSERT INTO follow_ups (id, application_id, scheduled_date, status, notes, created_at, updated_at)
         VALUES (?, ?, ?, 'pending', ?, ?, ?)`,
        id,
        applicationId,
        scheduledDate,
        normalizeOptionalString(data.notes),
        ts,
        ts
      );
      activityService.log({
        entityType: 'follow_up',
        entityId: id,
        applicationId,
        action: 'follow_up_created',
        summary: `Scheduled follow-up for ${app.company_name} — ${app.job_role} on ${scheduledDate}`,
        after: { scheduledDate, status: 'pending' },
      });
    });

    return getById(id);
  }

  function update(id, data) {
    const existing = conn.get(
      `SELECT f.*, a.company_name, a.job_role
       FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE f.id = ? AND f.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Follow-up not found.');

    const nextNotes = data.notes !== undefined ? normalizeOptionalString(data.notes) : existing.notes;
    let nextDate = existing.scheduled_date;
    let rescheduledFrom = existing.rescheduled_from_date;
    let rescheduleCount = existing.reschedule_count;

    if (data.scheduledDate !== undefined) {
      const sd = normalizeOptionalString(data.scheduledDate);
      if (!sd || !/^\d{4}-\d{2}-\d{2}$/.test(sd)) {
        throw badRequest('Scheduled date must use YYYY-MM-DD format.');
      }
      if (sd !== existing.scheduled_date) {
        rescheduledFrom = existing.scheduled_date;
        rescheduleCount = (existing.reschedule_count || 0) + 1;
        nextDate = sd;
      }
    }

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(
        `UPDATE follow_ups
         SET scheduled_date = ?, notes = ?, rescheduled_from_date = ?, reschedule_count = ?, updated_at = ?
         WHERE id = ?`,
        nextDate,
        nextNotes,
        rescheduledFrom,
        rescheduleCount,
        ts,
        id
      );

      if (nextDate !== existing.scheduled_date) {
        activityService.log({
          entityType: 'follow_up',
          entityId: id,
          applicationId: existing.application_id,
          action: 'follow_up_rescheduled',
          summary: `Rescheduled follow-up for ${existing.company_name} — ${existing.job_role}: ${existing.scheduled_date} → ${nextDate}`,
          before: { scheduledDate: existing.scheduled_date },
          after: { scheduledDate: nextDate },
        });
      }
    });

    return getById(id);
  }

  function complete(id, completionNotes = undefined) {
    const existing = conn.get(
      `SELECT f.*, a.company_name, a.job_role
       FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE f.id = ? AND f.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Follow-up not found.');

    const ts = nowIso();
    const notes = completionNotes !== undefined ? normalizeOptionalString(completionNotes) : existing.notes;
    conn.transaction(() => {
      conn.run(
        `UPDATE follow_ups
         SET status = 'completed', completed_at = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        ts,
        notes,
        ts,
        id
      );
      activityService.log({
        entityType: 'follow_up',
        entityId: id,
        applicationId: existing.application_id,
        action: 'follow_up_completed',
        summary: `Completed follow-up for ${existing.company_name} — ${existing.job_role} (scheduled ${existing.scheduled_date})`,
        before: { status: existing.status },
        after: { status: 'completed', completedAt: ts },
      });
    });

    return getById(id);
  }

  function reschedule(id, newDate, notes = undefined) {
    if (!newDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(newDate))) {
      throw badRequest('New follow-up date must use YYYY-MM-DD format.');
    }
    return update(id, {
      scheduledDate: newDate,
      ...(notes !== undefined ? { notes } : {}),
    });
  }

  function getCalendarMonth(year, month) {
    const y = Number(year);
    const m = Number(month);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
      throw badRequest('Valid year and month (1–12) are required.');
    }
    const mm = String(m).padStart(2, '0');
    const lastDay = new Date(y, m, 0).getDate();
    const startDate = `${y}-${mm}-01`;
    const endDate = `${y}-${mm}-${String(lastDay).padStart(2, '0')}`;
    const today = toLocalDateString();

    // Only follow-up reminders and application deadlines on calendar (per spec Section 11).
    const followUps = conn.all(
      `SELECT f.*, a.company_name, a.job_role, a.stage
       FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE f.deleted_at IS NULL AND a.deleted_at IS NULL
         AND f.scheduled_date >= ? AND f.scheduled_date <= ?
       ORDER BY f.scheduled_date ASC, f.created_at ASC`,
      startDate,
      endDate
    ).map((fu) => ({
      type: 'follow_up',
      id: fu.id,
      date: fu.scheduled_date,
      applicationId: fu.application_id,
      companyName: fu.company_name,
      jobRole: fu.job_role,
      stage: fu.stage,
      status: fu.status,
      isOverdue: fu.status === 'pending' && fu.scheduled_date < today,
      notes: fu.notes,
      completedAt: fu.completed_at,
    }));

    const deadlines = conn.all(
      `SELECT id, company_name, job_role, stage, deadline
       FROM applications
       WHERE deleted_at IS NULL AND deadline IS NOT NULL
         AND deadline >= ? AND deadline <= ?
       ORDER BY deadline ASC, company_name COLLATE NOCASE ASC`,
      startDate,
      endDate
    ).map((a) => ({
      type: 'deadline',
      id: `deadline-${a.id}`,
      date: a.deadline,
      applicationId: a.id,
      companyName: a.company_name,
      jobRole: a.job_role,
      stage: a.stage,
      isExpired: a.deadline < today,
    }));

    // Always return current overdue follow-ups list alongside the month for visibility.
    const overdueFollowUps = list({ status: 'overdue' });

    return {
      year: y,
      month: m,
      startDate,
      endDate,
      events: [...followUps, ...deadlines],
      overdueFollowUps,
    };
  }

  function softDelete(id) {
    const existing = conn.get(
      `SELECT f.*, a.company_name, a.job_role
       FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE f.id = ? AND f.deleted_at IS NULL`,
      id
    );
    if (!existing) throw notFound('Follow-up not found.');
    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE follow_ups SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'follow_up', ?, ?, ?, ?)`,
        newId(),
        id,
        `Follow-up: ${existing.company_name} — ${existing.job_role} (${existing.scheduled_date})`,
        ts,
        JSON.stringify({ applicationId: existing.application_id })
      );
      activityService.log({
        entityType: 'follow_up',
        entityId: id,
        applicationId: existing.application_id,
        action: 'record_deleted',
        summary: `Moved follow-up for ${existing.company_name} (${existing.scheduled_date}) to Trash`,
      });
    });
    return { deleted: true, id };
  }

  return {
    suggestDate,
    list,
    getById,
    create,
    update,
    complete,
    reschedule,
    getCalendarMonth,
    softDelete,
  };
}

module.exports = { createFollowUpService };
