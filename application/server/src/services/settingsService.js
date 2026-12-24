const { DEFAULT_SETTINGS } = require('../../../shared/constants');
const { nowIso, safeJsonParse } = require('../utils/format');
const { badRequest } = require('../utils/httpError');

const VALID_THEMES = new Set(['light', 'dark', 'system']);

function createSettingsService(conn, envConfig, dataPaths) {
  function getAll() {
    const rows = conn.all(`SELECT key, value_json FROM settings`);
    const result = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      result[row.key] = safeJsonParse(row.value_json, DEFAULT_SETTINGS[row.key]);
    }
    return result;
  }

  function get(key) {
    const row = conn.get(`SELECT value_json FROM settings WHERE key = ?`, key);
    if (!row) return DEFAULT_SETTINGS[key];
    return safeJsonParse(row.value_json, DEFAULT_SETTINGS[key]);
  }

  function update(patch) {
    const current = getAll();
    const next = {};

    if (patch.theme !== undefined) {
      if (!VALID_THEMES.has(patch.theme)) {
        throw badRequest('Theme must be light, dark, or system.');
      }
      next.theme = patch.theme;
    }

    if (patch.default_follow_up_interval_days !== undefined) {
      const n = Number(patch.default_follow_up_interval_days);
      if (!Number.isInteger(n) || n < 1 || n > 365) {
        throw badRequest('Default follow-up interval must be a whole number between 1 and 365 days.');
      }
      next.default_follow_up_interval_days = n;
    }

    if (patch.notifications_enabled !== undefined) {
      next.notifications_enabled = Boolean(patch.notifications_enabled);
    }

    if (patch.daily_notification_time !== undefined) {
      if (typeof patch.daily_notification_time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(patch.daily_notification_time)) {
        throw badRequest('Daily notification time must use HH:MM 24-hour format.');
      }
      next.daily_notification_time = patch.daily_notification_time;
    }

    if (patch.follow_up_advance_days !== undefined) {
      const n = Number(patch.follow_up_advance_days);
      if (!Number.isInteger(n) || n < 0 || n > 60) {
        throw badRequest('Follow-up advance notice must be between 0 and 60 days.');
      }
      next.follow_up_advance_days = n;
    }

    if (patch.deadline_advance_days !== undefined) {
      const n = Number(patch.deadline_advance_days);
      if (!Number.isInteger(n) || n < 0 || n > 60) {
        throw badRequest('Deadline advance notice must be between 0 and 60 days.');
      }
      next.deadline_advance_days = n;
    }

    if (patch.offer_deadline_advance_days !== undefined) {
      const n = Number(patch.offer_deadline_advance_days);
      if (!Number.isInteger(n) || n < 0 || n > 60) {
        throw badRequest('Offer deadline advance notice must be between 0 and 60 days.');
      }
      next.offer_deadline_advance_days = n;
    }

    const ts = nowIso();
    conn.transaction(() => {
      const stmt = conn.prepare(
        `INSERT INTO settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      );
      for (const [k, v] of Object.entries(next)) {
        stmt.run(k, JSON.stringify(v), ts);
      }
    });

    return { ...current, ...next };
  }

  function getSystemInfo() {
    const migrationRow = conn.get(`SELECT MAX(version) AS v FROM schema_migrations`);
    const appCount = conn.get(`SELECT COUNT(*) AS c FROM applications WHERE deleted_at IS NULL`).c;
    const fileCount = conn.get(`SELECT COUNT(*) AS c FROM files WHERE deleted_at IS NULL`).c;
    const totalFileBytes = conn.get(`SELECT COALESCE(SUM(size_bytes), 0) AS s FROM files WHERE deleted_at IS NULL`).s;
    return {
      dataDir: dataPaths.root,
      databaseFile: dataPaths.dbFile,
      uploadsDir: dataPaths.uploadsDir,
      backupsDir: dataPaths.backupsDir,
      exportsDir: dataPaths.exportsDir,
      logsDir: dataPaths.logsDir,
      schemaVersion: migrationRow ? migrationRow.v : 0,
      host: envConfig.host,
      port: envConfig.port,
      nodeVersion: process.version,
      stats: {
        activeApplications: appCount,
        storedFiles: fileCount,
        storedFileBytes: totalFileBytes,
      },
    };
  }

  return {
    getAll,
    get,
    update,
    getSystemInfo,
  };
}

module.exports = { createSettingsService };
