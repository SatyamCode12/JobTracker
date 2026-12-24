const fs = require('node:fs');
const path = require('node:path');
const { getEnvConfig } = require('./config/env');
const { ensureDataDirs } = require('./config/dataDirs');
const { initLogger } = require('./utils/logger');
const logger = require('./utils/logger');
const { SqliteConnection } = require('./db/connection');
const { runMigrations } = require('./db/migrations');
const { runIntegrityChecks } = require('./db/integrity');
const { createActivityService } = require('./services/activityService');
const { createFileService } = require('./services/fileService');
const { createSettingsService } = require('./services/settingsService');
const { createJobTypeService } = require('./services/jobTypeService');
const { createApplicationService } = require('./services/applicationService');
const { createWishlistService } = require('./services/wishlistService');
const { createResumeService } = require('./services/resumeService');
const { createFollowUpService } = require('./services/followUpService');
const { createOfferService } = require('./services/offerService');
const { createRejectionService } = require('./services/rejectionService');
const { createCommunicationService } = require('./services/communicationService');
const { createNotificationService } = require('./services/notificationService');
const { createDashboardService } = require('./services/dashboardService');
const { createTrashService } = require('./services/trashService');
const { createBackupExportService } = require('./services/backupExportService');
const { createApp } = require('./app');

function bootstrapContext(overrides = {}) {
  const envConfig = { ...getEnvConfig(), ...overrides };
  const dataPaths = ensureDataDirs(envConfig.dataDir);
  initLogger(dataPaths.logFile);

  const conn = new SqliteConnection(dataPaths.dbFile);
  const applied = runMigrations(conn);
  if (applied > 0) {
    logger.info(`Applied ${applied} database migration(s).`);
  }

  const integrity = runIntegrityChecks(conn);
  if (!integrity.ok) {
    logger.error('Database integrity check reported issues', integrity);
  }

  const activity = createActivityService(conn);
  const files = createFileService(conn, dataPaths);
  const settings = createSettingsService(conn, envConfig, dataPaths);
  const jobTypes = createJobTypeService(conn);
  const applications = createApplicationService(conn, files, activity);
  const wishlist = createWishlistService(conn, activity);
  const resumes = createResumeService(conn, files, activity);
  const followUps = createFollowUpService(conn, settings, activity);
  const offers = createOfferService(conn, files, activity);
  const rejections = createRejectionService(conn, activity);
  const communications = createCommunicationService(conn, files, activity);
  const notifications = createNotificationService(conn, settings);
  const dashboard = createDashboardService(conn, activity);
  const trash = createTrashService(conn, files, activity);
  const backupExport = createBackupExportService(conn, dataPaths, files);

  const services = {
    activity,
    files,
    settings,
    jobTypes,
    applications,
    wishlist,
    resumes,
    followUps,
    offers,
    rejections,
    communications,
    notifications,
    dashboard,
    trash,
    backupExport,
  };

  const ctx = { envConfig, dataPaths, conn, services };
  const app = createApp(ctx);
  return { ...ctx, app };
}

function startServer() {
  const ctx = bootstrapContext();
  const { envConfig, dataPaths, conn, services, app } = ctx;

  // Run initial daily notification check on startup.
  try {
    const check = services.notifications.runDailyCheck();
    if (check.generated > 0) {
      logger.info(`Generated ${check.generated} in-app notification(s) on startup.`);
    }
  } catch (err) {
    logger.error('Startup notification check failed', err);
  }

  // Periodic local notification check every 15 minutes while server is running.
  const notifyTimer = setInterval(() => {
    try {
      services.notifications.runDailyCheck();
    } catch (err) {
      logger.error('Scheduled notification check failed', err);
    }
  }, 15 * 60 * 1000);
  notifyTimer.unref();

  const pidFile = path.join(dataPaths.logsDir, 'server.pid');

  const server = app.listen(envConfig.port, envConfig.host, () => {
    try {
      fs.writeFileSync(pidFile, String(process.pid), 'utf8');
    } catch {
      // non-fatal
    }
    logger.info(
      `My Job Manager listening at http://${envConfig.host}:${envConfig.port} (data: ${dataPaths.root})`
    );
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      logger.error(
        `Port ${envConfig.port} is already in use. Another instance may already be running.`
      );
      process.exit(1);
    }
    logger.error('Server failed to start', err);
    process.exit(1);
  });

  const shutdown = (signal) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    clearInterval(notifyTimer);
    server.close(() => {
      try {
        if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);
      } catch {
        // ignore
      }
      try {
        conn.close();
      } catch {
        // ignore
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return { server, ctx };
}

if (require.main === module) {
  startServer();
}

module.exports = { bootstrapContext, startServer };
