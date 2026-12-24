const {
  nowIso,
  toLocalDateString,
  diffDaysLocal,
  getLocalTimeHHMM,
  newId,
} = require('../utils/format');
const { notFound } = require('../utils/httpError');

function createNotificationService(conn, settingsService) {
  function insertIfMissing({
    eventType,
    entityType,
    entityId,
    applicationId,
    title,
    message,
    scheduledForDate,
    dedupeKey,
  }) {
    const id = newId();
    const ts = nowIso();
    const res = conn.run(
      `INSERT OR IGNORE INTO notifications
        (id, event_type, entity_type, entity_id, application_id, title, message, scheduled_for_date, dedupe_key, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      id,
      eventType,
      entityType,
      entityId,
      applicationId,
      title,
      message,
      scheduledForDate,
      dedupeKey,
      ts
    );
    return res.changes > 0;
  }

  // Evaluates today's reminders according to configured settings using local system time and timezone.
  function runDailyCheck({ forceDailySummary = false } = {}) {
    const settings = settingsService.getAll();
    if (!settings.notifications_enabled) {
      return { generated: 0, skipped: true };
    }

    const now = new Date();
    const today = toLocalDateString(now);
    const currentHHMM = getLocalTimeHHMM(now);
    const dailyTime = settings.daily_notification_time || '10:00';
    const followUpAdvance = Number.isInteger(settings.follow_up_advance_days)
      ? settings.follow_up_advance_days
      : 2;
    const deadlineAdvance = Number.isInteger(settings.deadline_advance_days)
      ? settings.deadline_advance_days
      : 3;
    const offerAdvance = Number.isInteger(settings.offer_deadline_advance_days)
      ? settings.offer_deadline_advance_days
      : 3;

    let generated = 0;

    conn.transaction(() => {
      // 1. Upcoming follow-ups (within configured advance notice, default 2 days)
      const pendingFollowUps = conn.all(
        `SELECT f.*, a.company_name, a.job_role
         FROM follow_ups f
         JOIN applications a ON a.id = f.application_id
         WHERE f.deleted_at IS NULL AND a.deleted_at IS NULL AND f.status = 'pending'`
      );

      let overdueCount = 0;
      let upcomingFollowUpCount = 0;

      for (const fu of pendingFollowUps) {
        const delta = diffDaysLocal(today, fu.scheduled_date);
        if (delta < 0) {
          // Overdue: generate daily notification until completed or rescheduled
          overdueCount += 1;
          const daysLate = Math.abs(delta);
          const created = insertIfMissing({
            eventType: 'overdue_follow_up',
            entityType: 'follow_up',
            entityId: fu.id,
            applicationId: fu.application_id,
            title: `Overdue follow-up: ${fu.company_name}`,
            message: `${fu.job_role} follow-up was due on ${fu.scheduled_date} (${daysLate} day${daysLate === 1 ? '' : 's'} overdue).`,
            scheduledForDate: today,
            dedupeKey: `overdue_follow_up:${fu.id}:${today}`,
          });
          if (created) generated += 1;
        } else if (delta >= 0 && delta <= followUpAdvance) {
          upcomingFollowUpCount += 1;
          const whenLabel = delta === 0 ? 'today' : delta === 1 ? 'tomorrow' : `in ${delta} days`;
          const created = insertIfMissing({
            eventType: 'upcoming_follow_up',
            entityType: 'follow_up',
            entityId: fu.id,
            applicationId: fu.application_id,
            title: `Upcoming follow-up: ${fu.company_name}`,
            message: `${fu.job_role} follow-up is scheduled ${whenLabel} (${fu.scheduled_date}).`,
            scheduledForDate: today,
            dedupeKey: `upcoming_follow_up:${fu.id}:${fu.scheduled_date}:${today}`,
          });
          if (created) generated += 1;
        }
      }

      // 2. Upcoming application deadlines (within configured advance notice, default 3 days)
      const appsWithDeadlines = conn.all(
        `SELECT id, company_name, job_role, deadline, stage
         FROM applications
         WHERE deleted_at IS NULL AND deadline IS NOT NULL`
      );

      let upcomingDeadlineCount = 0;
      for (const app of appsWithDeadlines) {
        const delta = diffDaysLocal(today, app.deadline);
        if (delta >= 0 && delta <= deadlineAdvance) {
          upcomingDeadlineCount += 1;
          const whenLabel = delta === 0 ? 'today' : delta === 1 ? 'tomorrow' : `in ${delta} days`;
          const created = insertIfMissing({
            eventType: 'upcoming_deadline',
            entityType: 'application',
            entityId: app.id,
            applicationId: app.id,
            title: `Application deadline: ${app.company_name}`,
            message: `${app.job_role} deadline is ${whenLabel} (${app.deadline}).`,
            scheduledForDate: today,
            dedupeKey: `upcoming_deadline:${app.id}:${app.deadline}:${today}`,
          });
          if (created) generated += 1;
        }
      }

      // 3. Offer acceptance deadlines (within configured advance notice)
      const offersWithDeadlines = conn.all(
        `SELECT o.id, o.application_id, o.acceptance_deadline, a.company_name, a.job_role
         FROM offers o
         JOIN applications a ON a.id = o.application_id
         WHERE o.deleted_at IS NULL AND a.deleted_at IS NULL AND o.acceptance_deadline IS NOT NULL`
      );

      let upcomingOfferCount = 0;
      for (const off of offersWithDeadlines) {
        const delta = diffDaysLocal(today, off.acceptance_deadline);
        if (delta >= 0 && delta <= offerAdvance) {
          upcomingOfferCount += 1;
          const whenLabel = delta === 0 ? 'today' : delta === 1 ? 'tomorrow' : `in ${delta} days`;
          const created = insertIfMissing({
            eventType: 'offer_deadline',
            entityType: 'offer',
            entityId: off.id,
            applicationId: off.application_id,
            title: `Offer deadline: ${off.company_name}`,
            message: `Offer acceptance deadline for ${off.job_role} is ${whenLabel} (${off.acceptance_deadline}).`,
            scheduledForDate: today,
            dedupeKey: `offer_deadline:${off.id}:${off.acceptance_deadline}:${today}`,
          });
          if (created) generated += 1;
        }
      }

      // 4. Daily summary once the configured local time (default 10:00 AM) has been reached.
      const totalItems =
        overdueCount + upcomingFollowUpCount + upcomingDeadlineCount + upcomingOfferCount;
      if ((forceDailySummary || currentHHMM >= dailyTime) && totalItems > 0) {
        const parts = [];
        if (overdueCount > 0) parts.push(`${overdueCount} overdue follow-up${overdueCount === 1 ? '' : 's'}`);
        if (upcomingFollowUpCount > 0) parts.push(`${upcomingFollowUpCount} upcoming follow-up${upcomingFollowUpCount === 1 ? '' : 's'}`);
        if (upcomingDeadlineCount > 0) parts.push(`${upcomingDeadlineCount} application deadline${upcomingDeadlineCount === 1 ? '' : 's'}`);
        if (upcomingOfferCount > 0) parts.push(`${upcomingOfferCount} offer deadline${upcomingOfferCount === 1 ? '' : 's'}`);
        const created = insertIfMissing({
          eventType: 'daily_summary',
          entityType: null,
          entityId: null,
          applicationId: null,
          title: `Daily summary (${today})`,
          message: `Today's attention list: ${parts.join(', ')}.`,
          scheduledForDate: today,
          dedupeKey: `daily_summary:${today}`,
        });
        if (created) generated += 1;
      }
    });

    return { generated, date: today, checkedAt: nowIso() };
  }

  function list({ search = '', unreadOnly = false, eventType = '', limit = 100 } = {}) {
    const clauses = ['1 = 1'];
    const params = [];

    if (unreadOnly) {
      clauses.push('n.is_read = 0');
    }
    if (eventType) {
      clauses.push('n.event_type = ?');
      params.push(eventType);
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      clauses.push('(n.title LIKE ? OR n.message LIKE ?)');
      params.push(q, q);
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 300);
    const rows = conn.all(
      `SELECT n.*, a.company_name AS application_company, a.job_role AS application_role
       FROM notifications n
       LEFT JOIN applications a ON a.id = n.application_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY n.is_read ASC, n.scheduled_for_date DESC, n.created_at DESC
       LIMIT ?`,
      ...params,
      safeLimit
    );

    const unreadCount = conn.get(`SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0`).c;

    return {
      items: rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        entityType: r.entity_type,
        entityId: r.entity_id,
        applicationId: r.application_id,
        applicationLabel:
          r.application_company && r.application_role
            ? `${r.application_company} — ${r.application_role}`
            : null,
        title: r.title,
        message: r.message,
        scheduledForDate: r.scheduled_for_date,
        isRead: Boolean(r.is_read),
        readAt: r.read_at,
        createdAt: r.created_at,
      })),
      unreadCount,
    };
  }

  function markRead(id) {
    const existing = conn.get(`SELECT id FROM notifications WHERE id = ?`, id);
    if (!existing) throw notFound('Notification not found.');
    const ts = nowIso();
    conn.run(`UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ?`, ts, id);
    return { id, isRead: true, readAt: ts };
  }

  function markAllRead() {
    const ts = nowIso();
    const res = conn.run(`UPDATE notifications SET is_read = 1, read_at = ? WHERE is_read = 0`, ts);
    return { updated: res.changes };
  }

  function getUnreadCount() {
    return conn.get(`SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0`).c;
  }

  return {
    runDailyCheck,
    list,
    markRead,
    markAllRead,
    getUnreadCount,
  };
}

module.exports = { createNotificationService };
