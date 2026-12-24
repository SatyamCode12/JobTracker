const { PIPELINE_STAGES, ACTIVE_STAGES, PAGE_SIZE_DEFAULT } = require('../../../shared/constants');
const {
  nowIso,
  toLocalDateString,
  newId,
  normalizeOptionalString,
  normalizeUrl,
} = require('../utils/format');
const { badRequest, notFound } = require('../utils/httpError');

const STAGE_SET = new Set(PIPELINE_STAGES);

function validateDate(val, label) {
  if (!val) return null;
  const s = String(val).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw badRequest(`${label} must use YYYY-MM-DD format.`);
  }
  return s;
}

function validateEmail(val) {
  const s = normalizeOptionalString(val);
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
    throw badRequest('Recruiter / HR email address format is invalid.');
  }
  return s;
}

function normalizeCompensation(data, existing = null) {
  const isUnpaid =
    data.compensationIsUnpaid !== undefined
      ? Boolean(data.compensationIsUnpaid)
      : existing
      ? Boolean(existing.compensation_is_unpaid)
      : false;

  const undisclosed =
    data.compensationUndisclosed !== undefined
      ? Boolean(data.compensationUndisclosed)
      : isUnpaid
      ? false
      : existing
      ? Boolean(existing.compensation_undisclosed)
      : data.compensationMin === undefined && data.compensationMax === undefined;

  if (isUnpaid) {
    return {
      min: 0,
      max: 0,
      period:
        data.compensationPeriod === 'annual' || data.compensationPeriod === 'monthly'
          ? data.compensationPeriod
          : 'monthly',
      isUnpaid: 1,
      undisclosed: 0,
    };
  }

  if (undisclosed) {
    return {
      min: null,
      max: null,
      period: null,
      isUnpaid: 0,
      undisclosed: 1,
    };
  }

  const rawMin = data.compensationMin !== undefined ? data.compensationMin : existing?.compensation_min;
  const rawMax = data.compensationMax !== undefined ? data.compensationMax : existing?.compensation_max;

  const min = rawMin !== '' && rawMin !== null && rawMin !== undefined ? Number(rawMin) : null;
  const max = rawMax !== '' && rawMax !== null && rawMax !== undefined ? Number(rawMax) : null;

  if (min !== null && (!Number.isFinite(min) || min < 0)) {
    throw badRequest('Minimum compensation must be a non-negative number.');
  }
  if (max !== null && (!Number.isFinite(max) || max < 0)) {
    throw badRequest('Maximum compensation must be a non-negative number.');
  }
  if (min !== null && max !== null && min > max) {
    throw badRequest('Minimum compensation cannot be greater than maximum compensation.');
  }

  if (min === null && max === null) {
    return {
      min: null,
      max: null,
      period: null,
      isUnpaid: 0,
      undisclosed: 1,
    };
  }

  const period =
    data.compensationPeriod === 'annual' || data.compensationPeriod === 'monthly'
      ? data.compensationPeriod
      : existing?.compensation_period || 'monthly';

  return {
    min,
    max,
    period,
    isUnpaid: 0,
    undisclosed: 0,
  };
}

function createApplicationService(conn, fileService, activityService) {
  function resolveJobType(jobTypeId) {
    if (!jobTypeId) return { id: null, label: null };
    const row = conn.get(`SELECT id, name FROM job_types WHERE id = ?`, jobTypeId);
    if (!row) throw badRequest('Selected job category does not exist.');
    return { id: row.id, label: row.name };
  }

  function formatSummaryRow(row) {
    const today = toLocalDateString();
    const pendingFollowUp = conn.get(
      `SELECT COUNT(*) AS c, MIN(scheduled_date) AS next_date
       FROM follow_ups
       WHERE application_id = ? AND status = 'pending' AND deleted_at IS NULL`,
      row.id
    );
    const overdueCount = conn.get(
      `SELECT COUNT(*) AS c
       FROM follow_ups
       WHERE application_id = ? AND status = 'pending' AND scheduled_date < ? AND deleted_at IS NULL`,
      row.id,
      today
    ).c;
    const primaryResume = conn.get(
      `SELECT r.id, r.name, r.version_label AS versionLabel
       FROM application_resumes ar
       JOIN resumes r ON r.id = ar.resume_id
       WHERE ar.application_id = ?
       ORDER BY ar.is_primary DESC, ar.created_at DESC
       LIMIT 1`,
      row.id
    );

    return {
      id: row.id,
      companyName: row.company_name,
      jobRole: row.job_role,
      jobTypeId: row.job_type_id,
      jobTypeName: row.current_job_type_name || row.job_type_label || null,
      location: row.location,
      jobDescription: row.job_description,
      recruiterEmail: row.recruiter_email,
      companyWebsite: row.company_website,
      applicationUrl: row.application_url,
      dateApplied: row.date_applied,
      deadline: row.deadline,
      compensationMin: row.compensation_min,
      compensationMax: row.compensation_max,
      compensationPeriod: row.compensation_period,
      compensationIsUnpaid: Boolean(row.compensation_is_unpaid),
      compensationUndisclosed: Boolean(row.compensation_undisclosed),
      stage: row.stage,
      priority: row.priority,
      notes: row.notes,
      source: row.source,
      pendingFollowUpCount: pendingFollowUp ? pendingFollowUp.c : 0,
      nextFollowUpDate: pendingFollowUp ? pendingFollowUp.next_date : null,
      overdueFollowUpCount: overdueCount,
      resumeUsed: primaryResume || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function findDuplicates(companyName, jobRole, excludeId = null) {
    const comp = String(companyName || '').trim();
    const role = String(jobRole || '').trim();
    if (!comp || !role) return [];

    const params = [`%${comp}%`, `%${role}%`, comp, role];
    let excludeClause = '';
    if (excludeId) {
      excludeClause = 'AND id != ?';
      params.push(excludeId);
    }

    return conn.all(
      `SELECT id, company_name AS companyName, job_role AS jobRole, stage, date_applied AS dateApplied
       FROM applications
       WHERE deleted_at IS NULL
         AND (
           (company_name LIKE ? AND job_role LIKE ?)
           OR (LOWER(company_name) = LOWER(?) AND LOWER(job_role) = LOWER(?))
         )
         ${excludeClause}
       ORDER BY created_at DESC
       LIMIT 10`,
      ...params
    );
  }

  function list(filters = {}) {
    const clauses = ['a.deleted_at IS NULL'];
    const params = [];
    const today = toLocalDateString();

    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      clauses.push(
        `(a.company_name LIKE ? OR a.job_role LIKE ? OR a.recruiter_email LIKE ?
          OR a.notes LIKE ? OR a.company_website LIKE ? OR a.source LIKE ? OR a.location LIKE ?)`
      );
      params.push(q, q, q, q, q, q, q);
    }

    if (filters.stage === 'active') {
      const placeholders = ACTIVE_STAGES.map(() => '?').join(', ');
      clauses.push(`a.stage IN (${placeholders})`);
      params.push(...ACTIVE_STAGES);
    } else if (filters.stage && STAGE_SET.has(filters.stage)) {
      clauses.push(`a.stage = ?`);
      params.push(filters.stage);
    }

    if (filters.company && filters.company.trim()) {
      clauses.push(`a.company_name LIKE ?`);
      params.push(`%${filters.company.trim()}%`);
    }

    if (filters.role && filters.role.trim()) {
      clauses.push(`a.job_role LIKE ?`);
      params.push(`%${filters.role.trim()}%`);
    }

    if (filters.jobTypeId && filters.jobTypeId.trim()) {
      clauses.push(`a.job_type_id = ?`);
      params.push(filters.jobTypeId.trim());
    }

    if (filters.location && filters.location.trim()) {
      clauses.push(`a.location LIKE ?`);
      params.push(`%${filters.location.trim()}%`);
    }

    if (filters.priority && (filters.priority === 'Important' || filters.priority === 'Normal')) {
      clauses.push(`a.priority = ?`);
      params.push(filters.priority);
    }

    if (filters.dateFrom) {
      clauses.push(`a.date_applied >= ?`);
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push(`a.date_applied <= ?`);
      params.push(filters.dateTo);
    }

    if (filters.createdFrom) {
      clauses.push(`substr(a.created_at, 1, 10) >= ?`);
      params.push(filters.createdFrom);
    }
    if (filters.createdTo) {
      clauses.push(`substr(a.created_at, 1, 10) <= ?`);
      params.push(filters.createdTo);
    }

    if (filters.minComp !== undefined && filters.minComp !== '' && Number.isFinite(Number(filters.minComp))) {
      clauses.push(`COALESCE(a.compensation_max, a.compensation_min) >= ?`);
      params.push(Number(filters.minComp));
    }
    if (filters.maxComp !== undefined && filters.maxComp !== '' && Number.isFinite(Number(filters.maxComp))) {
      clauses.push(`COALESCE(a.compensation_min, a.compensation_max) <= ?`);
      params.push(Number(filters.maxComp));
    }

    if (filters.compensationType === 'unpaid') {
      clauses.push(`a.compensation_is_unpaid = 1`);
    } else if (filters.compensationType === 'paid') {
      clauses.push(`a.compensation_is_unpaid = 0 AND a.compensation_undisclosed = 0`);
    } else if (filters.compensationType === 'undisclosed') {
      clauses.push(`a.compensation_undisclosed = 1`);
    }

    if (filters.upcomingDeadlines === 'true' || filters.upcomingDeadlines === true) {
      clauses.push(`a.deadline IS NOT NULL AND a.deadline >= ?`);
      params.push(today);
    }

    if (filters.hasOverdueFollowUp === 'true' || filters.hasOverdueFollowUp === true) {
      clauses.push(
        `EXISTS (SELECT 1 FROM follow_ups fu WHERE fu.application_id = a.id AND fu.status = 'pending' AND fu.scheduled_date < ? AND fu.deleted_at IS NULL)`
      );
      params.push(today);
    }

    const where = `WHERE ${clauses.join(' AND ')}`;

    let orderBy = 'a.created_at DESC';
    switch (filters.sort) {
      case 'oldest':
        orderBy = 'a.created_at ASC';
        break;
      case 'company_asc':
        orderBy = 'a.company_name COLLATE NOCASE ASC, a.created_at DESC';
        break;
      case 'company_desc':
        orderBy = 'a.company_name COLLATE NOCASE DESC, a.created_at DESC';
        break;
      case 'date_applied_desc':
        orderBy = 'CASE WHEN a.date_applied IS NULL THEN 1 ELSE 0 END, a.date_applied DESC, a.created_at DESC';
        break;
      case 'date_applied_asc':
        orderBy = 'CASE WHEN a.date_applied IS NULL THEN 1 ELSE 0 END, a.date_applied ASC, a.created_at DESC';
        break;
      case 'deadline_asc':
        orderBy = 'CASE WHEN a.deadline IS NULL THEN 1 ELSE 0 END, a.deadline ASC, a.created_at DESC';
        break;
      case 'deadline_desc':
        orderBy = 'CASE WHEN a.deadline IS NULL THEN 1 ELSE 0 END, a.deadline DESC, a.created_at DESC';
        break;
      case 'salary_desc':
        orderBy = 'CASE WHEN COALESCE(a.compensation_max, a.compensation_min) IS NULL THEN 1 ELSE 0 END, COALESCE(a.compensation_max, a.compensation_min) DESC';
        break;
      case 'salary_asc':
        orderBy = 'CASE WHEN COALESCE(a.compensation_min, a.compensation_max) IS NULL THEN 1 ELSE 0 END, COALESCE(a.compensation_min, a.compensation_max) ASC';
        break;
      case 'priority':
        orderBy = `CASE a.priority WHEN 'Important' THEN 0 WHEN 'Normal' THEN 1 ELSE 2 END, a.created_at DESC`;
        break;
      default:
        orderBy = 'a.created_at DESC';
    }

    const page = Math.max(Number.parseInt(filters.page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(Number.parseInt(filters.pageSize, 10) || PAGE_SIZE_DEFAULT, 1), 200);
    const offset = (page - 1) * pageSize;

    const total = conn.get(`SELECT COUNT(*) AS c FROM applications a ${where}`, ...params).c;

    const rows = conn.all(
      `SELECT a.*, jt.name AS current_job_type_name
       FROM applications a
       LEFT JOIN job_types jt ON jt.id = a.job_type_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      ...params,
      pageSize,
      offset
    );

    return {
      items: rows.map(formatSummaryRow),
      total,
      page,
      pageSize,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    };
  }

  function getById(id, { includeDeleted = false } = {}) {
    const deletedClause = includeDeleted ? '' : 'AND a.deleted_at IS NULL';
    const row = conn.get(
      `SELECT a.*, jt.name AS current_job_type_name
       FROM applications a
       LEFT JOIN job_types jt ON jt.id = a.job_type_id
       WHERE a.id = ? ${deletedClause}`,
      id
    );
    if (!row) throw notFound('Application not found.');

    const base = formatSummaryRow(row);

    const resumes = conn.all(
      `SELECT r.id, r.name, r.version_label AS versionLabel, r.upload_date AS uploadDate,
              r.deleted_at AS deletedAt, ar.is_primary AS isPrimary, ar.notes,
              f.id AS fileId, f.original_name AS originalName, f.size_bytes AS sizeBytes
       FROM application_resumes ar
       JOIN resumes r ON r.id = ar.resume_id
       JOIN files f ON f.id = r.file_id
       WHERE ar.application_id = ?
       ORDER BY ar.is_primary DESC, r.upload_date DESC`,
      id
    );

    const followUps = conn.all(
      `SELECT * FROM follow_ups
       WHERE application_id = ? AND deleted_at IS NULL
       ORDER BY scheduled_date DESC, created_at DESC`,
      id
    ).map((fu) => ({
      id: fu.id,
      applicationId: fu.application_id,
      scheduledDate: fu.scheduled_date,
      status: fu.status,
      completedAt: fu.completed_at,
      notes: fu.notes,
      rescheduledFromDate: fu.rescheduled_from_date,
      rescheduleCount: fu.reschedule_count,
      isOverdue: fu.status === 'pending' && fu.scheduled_date < toLocalDateString(),
      createdAt: fu.created_at,
      updatedAt: fu.updated_at,
    }));

    const offers = conn.all(
      `SELECT o.*, f.original_name AS fileName, f.size_bytes AS fileSizeBytes
       FROM offers o
       LEFT JOIN files f ON f.id = o.offer_letter_file_id
       WHERE o.application_id = ? AND o.deleted_at IS NULL
       ORDER BY COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) DESC`,
      id
    ).map((o) => ({
      id: o.id,
      applicationId: o.application_id,
      compensationMin: o.compensation_min,
      compensationMax: o.compensation_max,
      compensationPeriod: o.compensation_period,
      compensationIsUnpaid: Boolean(o.compensation_is_unpaid),
      joiningDate: o.joining_date,
      internshipDuration: o.internship_duration,
      offerReceivedDate: o.offer_received_date,
      acceptanceDeadline: o.acceptance_deadline,
      notes: o.notes,
      offerLetterFile: o.offer_letter_file_id
        ? { id: o.offer_letter_file_id, originalName: o.fileName, sizeBytes: o.fileSizeBytes }
        : null,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    }));

    const rejections = conn.all(
      `SELECT * FROM rejections
       WHERE application_id = ? AND deleted_at IS NULL
       ORDER BY rejection_date DESC, created_at DESC`,
      id
    ).map((rj) => ({
      id: rj.id,
      applicationId: rj.application_id,
      rejectionDate: rj.rejection_date,
      reason: rj.reason,
      communicationText: rj.communication_text,
      interviewFeedback: rj.interview_feedback,
      notes: rj.notes,
      createdAt: rj.created_at,
      updatedAt: rj.updated_at,
    }));

    const communications = conn.all(
      `SELECT c.*, f.original_name AS fileName, f.size_bytes AS fileSizeBytes, f.extension AS fileExt
       FROM communications c
       LEFT JOIN files f ON f.id = c.file_id
       WHERE c.application_id = ? AND c.deleted_at IS NULL
       ORDER BY c.communication_date DESC, c.created_at DESC`,
      id
    ).map((c) => ({
      id: c.id,
      applicationId: c.application_id,
      rejectionId: c.rejection_id,
      contactEmail: c.contact_email,
      subject: c.subject,
      body: c.body,
      communicationDate: c.communication_date,
      direction: c.direction,
      file: c.file_id
        ? { id: c.file_id, originalName: c.fileName, sizeBytes: c.fileSizeBytes, extension: c.fileExt }
        : null,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    }));

    const attachments = conn.all(
      `SELECT aa.id, aa.label, aa.created_at AS createdAt,
              f.id AS fileId, f.original_name AS originalName, f.size_bytes AS sizeBytes, f.extension, f.mime_type AS mimeType
       FROM application_attachments aa
       JOIN files f ON f.id = aa.file_id
       WHERE aa.application_id = ?
       ORDER BY aa.created_at DESC`,
      id
    );

    const linkedWishlistItems = conn.all(
      `SELECT w.id, w.company_name AS companyName, w.job_role AS jobRole, w.priority, w.deleted_at AS deletedAt
       FROM wishlist_application_links l
       JOIN wishlist_items w ON w.id = l.wishlist_item_id
       WHERE l.application_id = ?`,
      id
    );

    const activity = activityService.listByApplication(id, 100);

    return {
      ...base,
      resumes,
      followUps,
      offers,
      rejections,
      communications,
      attachments,
      linkedWishlistItems,
      activity,
    };
  }

  function create(data) {
    const companyName = normalizeOptionalString(data.companyName);
    const jobRole = normalizeOptionalString(data.jobRole);
    if (!companyName) throw badRequest('Company name is required.');
    if (!jobRole) throw badRequest('Job / internship role is required.');

    const stage = data.stage || 'Saved / Interested';
    if (!STAGE_SET.has(stage)) {
      throw badRequest('Invalid pipeline stage.');
    }

    const priority =
      data.priority === 'Important' || data.priority === 'Normal' ? data.priority : null;

    const jobType = resolveJobType(data.jobTypeId || null);
    const companyWebsite = data.companyWebsite ? normalizeUrl(data.companyWebsite) : null;
    if (data.companyWebsite && !companyWebsite) {
      throw badRequest('Company website must be a valid http(s) URL.');
    }
    const applicationUrl = data.applicationUrl ? normalizeUrl(data.applicationUrl) : null;
    if (data.applicationUrl && !applicationUrl) {
      throw badRequest('Application URL must be a valid http(s) URL.');
    }
    const recruiterEmail = validateEmail(data.recruiterEmail);
    const dateApplied = validateDate(data.dateApplied, 'Date applied');
    const deadline = validateDate(data.deadline, 'Application deadline');
    const comp = normalizeCompensation(data);

    const resumeId = normalizeOptionalString(data.resumeId);
    if (resumeId) {
      const r = conn.get(`SELECT id FROM resumes WHERE id = ?`, resumeId);
      if (!r) throw badRequest('Selected resume does not exist.');
    }

    const wishlistItemId = normalizeOptionalString(data.wishlistItemId);
    if (wishlistItemId) {
      const w = conn.get(`SELECT id FROM wishlist_items WHERE id = ?`, wishlistItemId);
      if (!w) throw badRequest('Linked wishlist entry does not exist.');
    }

    const id = newId();
    const ts = nowIso();

    conn.transaction(() => {
      conn.run(
        `INSERT INTO applications (
          id, company_name, job_role, job_type_id, job_type_label, location,
          job_description, recruiter_email, company_website, application_url,
          date_applied, deadline, compensation_min, compensation_max,
          compensation_period, compensation_is_unpaid, compensation_undisclosed,
          stage, priority, notes, source, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        companyName,
        jobRole,
        jobType.id,
        jobType.label,
        normalizeOptionalString(data.location),
        normalizeOptionalString(data.jobDescription),
        recruiterEmail,
        companyWebsite,
        applicationUrl,
        dateApplied,
        deadline,
        comp.min,
        comp.max,
        comp.period,
        comp.isUnpaid,
        comp.undisclosed,
        stage,
        priority,
        normalizeOptionalString(data.notes),
        normalizeOptionalString(data.source),
        ts,
        ts
      );

      if (resumeId) {
        conn.run(
          `INSERT OR IGNORE INTO application_resumes (id, application_id, resume_id, is_primary, created_at)
           VALUES (?, ?, ?, 1, ?)`,
          newId(),
          id,
          resumeId,
          ts
        );
      }

      if (wishlistItemId) {
        conn.run(
          `INSERT OR IGNORE INTO wishlist_application_links (id, wishlist_item_id, application_id, created_at)
           VALUES (?, ?, ?, ?)`,
          newId(),
          wishlistItemId,
          id,
          ts
        );
        activityService.log({
          entityType: 'wishlist',
          entityId: wishlistItemId,
          applicationId: id,
          action: 'wishlist_converted',
          summary: `Converted wishlist idea "${companyName} — ${jobRole}" into an application`,
          after: { applicationId: id, wishlistItemId },
        });
      }

      activityService.log({
        entityType: 'application',
        entityId: id,
        applicationId: id,
        action: 'application_created',
        summary: `Created application for ${companyName} — ${jobRole} (${stage})`,
        after: { companyName, jobRole, stage, dateApplied, deadline },
      });
    });

    return getById(id);
  }

  function update(id, data) {
    const existing = conn.get(`SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Application not found.');

    const companyName =
      data.companyName !== undefined ? normalizeOptionalString(data.companyName) : existing.company_name;
    const jobRole =
      data.jobRole !== undefined ? normalizeOptionalString(data.jobRole) : existing.job_role;
    if (!companyName) throw badRequest('Company name is required.');
    if (!jobRole) throw badRequest('Job / internship role is required.');

    const stage = data.stage !== undefined ? data.stage : existing.stage;
    if (!STAGE_SET.has(stage)) throw badRequest('Invalid pipeline stage.');

    const jobType =
      data.jobTypeId !== undefined
        ? resolveJobType(data.jobTypeId || null)
        : { id: existing.job_type_id, label: existing.job_type_label };

    let companyWebsite = existing.company_website;
    if (data.companyWebsite !== undefined) {
      companyWebsite = data.companyWebsite ? normalizeUrl(data.companyWebsite) : null;
      if (data.companyWebsite && !companyWebsite) {
        throw badRequest('Company website must be a valid http(s) URL.');
      }
    }

    let applicationUrl = existing.application_url;
    if (data.applicationUrl !== undefined) {
      applicationUrl = data.applicationUrl ? normalizeUrl(data.applicationUrl) : null;
      if (data.applicationUrl && !applicationUrl) {
        throw badRequest('Application URL must be a valid http(s) URL.');
      }
    }

    const recruiterEmail =
      data.recruiterEmail !== undefined ? validateEmail(data.recruiterEmail) : existing.recruiter_email;
    const dateApplied =
      data.dateApplied !== undefined ? validateDate(data.dateApplied, 'Date applied') : existing.date_applied;
    const deadline =
      data.deadline !== undefined ? validateDate(data.deadline, 'Application deadline') : existing.deadline;

    const priority =
      data.priority !== undefined
        ? data.priority === 'Important' || data.priority === 'Normal'
          ? data.priority
          : null
        : existing.priority;

    const comp = normalizeCompensation(data, existing);
    const ts = nowIso();

    const changedFields = [];
    const beforeSnap = {};
    const afterSnap = {};
    const track = (label, beforeVal, afterVal) => {
      if ((beforeVal ?? null) !== (afterVal ?? null)) {
        changedFields.push(label);
        beforeSnap[label] = beforeVal ?? null;
        afterSnap[label] = afterVal ?? null;
      }
    };

    track('companyName', existing.company_name, companyName);
    track('jobRole', existing.job_role, jobRole);
    track('stage', existing.stage, stage);
    track('location', existing.location, data.location !== undefined ? normalizeOptionalString(data.location) : existing.location);
    track('dateApplied', existing.date_applied, dateApplied);
    track('deadline', existing.deadline, deadline);
    track('priority', existing.priority, priority);
    track('compensationMin', existing.compensation_min, comp.min);
    track('compensationMax', existing.compensation_max, comp.max);
    track('recruiterEmail', existing.recruiter_email, recruiterEmail);

    conn.transaction(() => {
      conn.run(
        `UPDATE applications SET
          company_name = ?, job_role = ?, job_type_id = ?, job_type_label = ?,
          location = ?, job_description = ?, recruiter_email = ?,
          company_website = ?, application_url = ?, date_applied = ?, deadline = ?,
          compensation_min = ?, compensation_max = ?, compensation_period = ?,
          compensation_is_unpaid = ?, compensation_undisclosed = ?,
          stage = ?, priority = ?, notes = ?, source = ?, updated_at = ?
         WHERE id = ?`,
        companyName,
        jobRole,
        jobType.id,
        jobType.label,
        data.location !== undefined ? normalizeOptionalString(data.location) : existing.location,
        data.jobDescription !== undefined ? normalizeOptionalString(data.jobDescription) : existing.job_description,
        recruiterEmail,
        companyWebsite,
        applicationUrl,
        dateApplied,
        deadline,
        comp.min,
        comp.max,
        comp.period,
        comp.isUnpaid,
        comp.undisclosed,
        stage,
        priority,
        data.notes !== undefined ? normalizeOptionalString(data.notes) : existing.notes,
        data.source !== undefined ? normalizeOptionalString(data.source) : existing.source,
        ts,
        id
      );

      if (data.resumeId !== undefined) {
        const resumeId = normalizeOptionalString(data.resumeId);
        conn.run(`UPDATE application_resumes SET is_primary = 0 WHERE application_id = ?`, id);
        if (resumeId) {
          const r = conn.get(`SELECT id FROM resumes WHERE id = ?`, resumeId);
          if (!r) throw badRequest('Selected resume does not exist.');
          conn.run(
            `INSERT INTO application_resumes (id, application_id, resume_id, is_primary, created_at)
             VALUES (?, ?, ?, 1, ?)
             ON CONFLICT(application_id, resume_id) DO UPDATE SET is_primary = 1`,
            newId(),
            id,
            resumeId,
            ts
          );
        }
      }

      if (existing.stage !== stage) {
        activityService.log({
          entityType: 'application',
          entityId: id,
          applicationId: id,
          action: 'stage_changed',
          summary: `Changed stage for ${companyName} — ${jobRole}: "${existing.stage}" → "${stage}"`,
          before: { stage: existing.stage },
          after: { stage },
        });
      }

      const nonStageChanged = changedFields.filter((f) => f !== 'stage');
      if (nonStageChanged.length > 0 || (changedFields.length === 0 && data.stage === undefined)) {
        activityService.log({
          entityType: 'application',
          entityId: id,
          applicationId: id,
          action: 'application_updated',
          summary: `Updated application for ${companyName} — ${jobRole}${
            nonStageChanged.length ? ` (${nonStageChanged.join(', ')})` : ''
          }`,
          before: beforeSnap,
          after: afterSnap,
        });
      }
    });

    return getById(id);
  }

  function changeStage(id, stage) {
    if (!STAGE_SET.has(stage)) {
      throw badRequest('Invalid pipeline stage.');
    }
    const existing = conn.get(`SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Application not found.');
    if (existing.stage === stage) return getById(id);

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE applications SET stage = ?, updated_at = ? WHERE id = ?`, stage, ts, id);
      activityService.log({
        entityType: 'application',
        entityId: id,
        applicationId: id,
        action: 'stage_changed',
        summary: `Changed stage for ${existing.company_name} — ${existing.job_role}: "${existing.stage}" → "${stage}"`,
        before: { stage: existing.stage },
        after: { stage },
      });
    });

    return getById(id);
  }

  function addAttachment(applicationId, file, label) {
    const existing = conn.get(`SELECT id, company_name, job_role FROM applications WHERE id = ? AND deleted_at IS NULL`, applicationId);
    if (!existing) throw notFound('Application not found.');

    const savedFile = fileService.saveUploadedFile(file, 'attachments', { pdfOnly: false });
    const id = newId();
    const ts = nowIso();

    try {
      conn.transaction(() => {
        conn.run(
          `INSERT INTO application_attachments (id, application_id, file_id, label, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          id,
          applicationId,
          savedFile.id,
          normalizeOptionalString(label) || savedFile.originalName,
          ts
        );
        activityService.log({
          entityType: 'attachment',
          entityId: id,
          applicationId,
          action: 'attachment_added',
          summary: `Attached "${savedFile.originalName}" to ${existing.company_name} — ${existing.job_role}`,
        });
      });
    } catch (err) {
      fileService.removeUncommittedFile(savedFile.id);
      throw err;
    }

    return getById(applicationId);
  }

  function removeAttachment(applicationId, attachmentId) {
    const row = conn.get(
      `SELECT * FROM application_attachments WHERE id = ? AND application_id = ?`,
      attachmentId,
      applicationId
    );
    if (!row) throw notFound('Attachment not found.');
    conn.transaction(() => {
      conn.run(`DELETE FROM application_attachments WHERE id = ?`, attachmentId);
      fileService.deleteFileIfUnreferenced(row.file_id);
    });
    return { removed: true };
  }

  function softDelete(id) {
    const existing = conn.get(`SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL`, id);
    if (!existing) throw notFound('Application not found.');

    const ts = nowIso();
    conn.transaction(() => {
      conn.run(`UPDATE applications SET deleted_at = ?, updated_at = ? WHERE id = ?`, ts, ts, id);
      conn.run(
        `INSERT INTO deleted_records (id, entity_type, entity_id, label, deleted_at, metadata_json)
         VALUES (?, 'application', ?, ?, ?, ?)`,
        newId(),
        id,
        `${existing.company_name} — ${existing.job_role}`,
        ts,
        JSON.stringify({ stage: existing.stage })
      );
      activityService.log({
        entityType: 'application',
        entityId: id,
        applicationId: id,
        action: 'record_deleted',
        summary: `Moved application "${existing.company_name} — ${existing.job_role}" to Trash`,
      });
    });

    return { deleted: true, id };
  }

  function listDropdown() {
    return conn.all(
      `SELECT id, company_name AS companyName, job_role AS jobRole, stage
       FROM applications
       WHERE deleted_at IS NULL
       ORDER BY created_at DESC`
    );
  }

  return {
    list,
    getById,
    create,
    update,
    changeStage,
    findDuplicates,
    addAttachment,
    removeAttachment,
    softDelete,
    listDropdown,
  };
}

module.exports = { createApplicationService };
