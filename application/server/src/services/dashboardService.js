const { ACTIVE_STAGES } = require('../../../shared/constants');
const { toLocalDateString } = require('../utils/format');

function createDashboardService(conn, activityService) {
  function getStats({ fromDate = null, toDate = null } = {}) {
    const today = toLocalDateString();
    const appDateClauses = [];
    const appDateParams = [];
    if (fromDate) {
      appDateClauses.push(`substr(created_at, 1, 10) >= ?`);
      appDateParams.push(fromDate);
    }
    if (toDate) {
      appDateClauses.push(`substr(created_at, 1, 10) <= ?`);
      appDateParams.push(toDate);
    }
    const appDateSql = appDateClauses.length ? `AND ${appDateClauses.join(' AND ')}` : '';

    // 1. Total Applications
    const totalApplications = conn.get(
      `SELECT COUNT(*) AS c FROM applications WHERE deleted_at IS NULL ${appDateSql}`,
      ...appDateParams
    ).c;

    // 2. Active Applications (non-terminal stages)
    const activePlaceholders = ACTIVE_STAGES.map(() => '?').join(', ');
    const activeApplications = conn.get(
      `SELECT COUNT(*) AS c FROM applications
       WHERE deleted_at IS NULL AND stage IN (${activePlaceholders}) ${appDateSql}`,
      ...ACTIVE_STAGES,
      ...appDateParams
    ).c;

    // 3. Upcoming Follow-ups (pending & scheduled today or in the future)
    const fuClauses = [`f.deleted_at IS NULL`, `a.deleted_at IS NULL`, `f.status = 'pending'`, `f.scheduled_date >= ?`];
    const fuParams = [today];
    if (fromDate) {
      fuClauses.push(`f.scheduled_date >= ?`);
      fuParams.push(fromDate);
    }
    if (toDate) {
      fuClauses.push(`f.scheduled_date <= ?`);
      fuParams.push(toDate);
    }
    const upcomingFollowUps = conn.get(
      `SELECT COUNT(*) AS c FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE ${fuClauses.join(' AND ')}`,
      ...fuParams
    ).c;

    // 4. Overdue Follow-ups (pending & scheduled before today)
    const overdueFollowUps = conn.get(
      `SELECT COUNT(*) AS c FROM follow_ups f
       JOIN applications a ON a.id = f.application_id
       WHERE f.deleted_at IS NULL AND a.deleted_at IS NULL
         AND f.status = 'pending' AND f.scheduled_date < ?`,
      today
    ).c;

    // 5. Upcoming Application Deadlines (deadline today or future; expired excluded per Section 21)
    const dlClauses = [`deleted_at IS NULL`, `deadline IS NOT NULL`, `deadline >= ?`];
    const dlParams = [today];
    if (fromDate) {
      dlClauses.push(`deadline >= ?`);
      dlParams.push(fromDate);
    }
    if (toDate) {
      dlClauses.push(`deadline <= ?`);
      dlParams.push(toDate);
    }
    const upcomingDeadlines = conn.get(
      `SELECT COUNT(*) AS c FROM applications WHERE ${dlClauses.join(' AND ')}`,
      ...dlParams
    ).c;

    // 6. Offers Received (offer records within range)
    const offClauses = [`o.deleted_at IS NULL`, `a.deleted_at IS NULL`];
    const offParams = [];
    if (fromDate) {
      offClauses.push(`COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) >= ?`);
      offParams.push(fromDate);
    }
    if (toDate) {
      offClauses.push(`COALESCE(o.offer_received_date, substr(o.created_at, 1, 10)) <= ?`);
      offParams.push(toDate);
    }
    const offersReceived = conn.get(
      `SELECT COUNT(*) AS c FROM offers o
       JOIN applications a ON a.id = o.application_id
       WHERE ${offClauses.join(' AND ')}`,
      ...offParams
    ).c;

    // 7. Saved Job Ideas Count (wishlist)
    const savedJobIdeas = conn.get(
      `SELECT COUNT(*) AS c FROM wishlist_items WHERE deleted_at IS NULL ${appDateSql}`,
      ...appDateParams
    ).c;

    // 8. Recent Activity
    const recentActivity = activityService.listRecent({
      limit: 15,
      fromDate: fromDate || null,
      toDate: toDate || null,
    });

    // Optional stage breakdown for quick insight inside Total/Active cards if needed
    const stageCounts = conn.all(
      `SELECT stage, COUNT(*) AS count
       FROM applications
       WHERE deleted_at IS NULL ${appDateSql}
       GROUP BY stage`,
      ...appDateParams
    );

    return {
      dateRange: { fromDate: fromDate || null, toDate: toDate || null },
      today,
      widgets: {
        totalApplications,
        activeApplications,
        upcomingFollowUps,
        overdueFollowUps,
        upcomingDeadlines,
        offersReceived,
        savedJobIdeas,
        recentActivity,
      },
      stageBreakdown: stageCounts,
    };
  }

  return { getStats };
}

module.exports = { createDashboardService };
