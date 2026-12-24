const express = require('express');
const fs = require('node:fs');
const { asyncHandler } = require('../utils/asyncHandler');
const { uploadSingle } = require('../middleware/upload');
const { PIPELINE_STAGES, WISHLIST_PRIORITIES, CURRENCY_CODE, CURRENCY_SYMBOL, APP_NAME, APP_VERSION } = require('../../../shared/constants');
const { runIntegrityChecks } = require('../db/integrity');

function buildApiRouter(ctx) {
  const {
    conn,
    services: {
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
    },
  } = ctx;

  const router = express.Router();

  // Health & app metadata
  router.get('/health', (_req, res) => {
    res.json({ ok: true, app: APP_NAME, version: APP_VERSION, timestamp: new Date().toISOString() });
  });

  router.get('/meta', (_req, res) => {
    res.json({
      appName: APP_NAME,
      version: APP_VERSION,
      currencyCode: CURRENCY_CODE,
      currencySymbol: CURRENCY_SYMBOL,
      pipelineStages: PIPELINE_STAGES,
      wishlistPriorities: WISHLIST_PRIORITIES,
    });
  });

  // Dashboard (8 widgets + date-range filtering)
  router.get('/dashboard', (req, res) => {
    const { fromDate, toDate } = req.query;
    res.json(dashboard.getStats({ fromDate: fromDate || null, toDate: toDate || null }));
  });

  // Applications
  router.get('/applications/dropdown', (_req, res) => {
    res.json(applications.listDropdown());
  });

  router.get('/applications/duplicates', (req, res) => {
    const { companyName, jobRole, excludeId } = req.query;
    res.json(applications.findDuplicates(companyName, jobRole, excludeId || null));
  });

  router.get('/applications', (req, res) => {
    res.json(applications.list(req.query));
  });

  router.get('/applications/:id', (req, res) => {
    res.json(applications.getById(req.params.id));
  });

  router.post('/applications', (req, res) => {
    const created = applications.create(req.body || {});
    notifications.runDailyCheck();
    res.status(201).json(created);
  });

  router.put('/applications/:id', (req, res) => {
    const updated = applications.update(req.params.id, req.body || {});
    notifications.runDailyCheck();
    res.json(updated);
  });

  router.patch('/applications/:id/stage', (req, res) => {
    const updated = applications.changeStage(req.params.id, req.body?.stage);
    res.json(updated);
  });

  router.post('/applications/:id/attachments', uploadSingle, (req, res) => {
    const updated = applications.addAttachment(req.params.id, req.file, req.body?.label);
    res.status(201).json(updated);
  });

  router.delete('/applications/:id/attachments/:attachmentId', (req, res) => {
    res.json(applications.removeAttachment(req.params.id, req.params.attachmentId));
  });

  router.delete('/applications/:id', (req, res) => {
    res.json(applications.softDelete(req.params.id));
  });

  // Job type categories (configurable in Settings)
  router.get('/job-types', (req, res) => {
    res.json(jobTypes.list({ includeDeleted: req.query.includeDeleted === 'true' }));
  });

  router.post('/job-types', (req, res) => {
    res.status(201).json(jobTypes.create(req.body?.name));
  });

  router.put('/job-types/:id', (req, res) => {
    res.json(jobTypes.rename(req.params.id, req.body?.name));
  });

  router.delete('/job-types/:id', (req, res) => {
    res.json(jobTypes.remove(req.params.id));
  });

  // Opportunity Wishlist
  router.get('/wishlist', (req, res) => {
    res.json(wishlist.list(req.query));
  });

  router.get('/wishlist/:id', (req, res) => {
    res.json(wishlist.getById(req.params.id));
  });

  router.post('/wishlist', (req, res) => {
    res.status(201).json(wishlist.create(req.body || {}));
  });

  router.put('/wishlist/:id', (req, res) => {
    res.json(wishlist.update(req.params.id, req.body || {}));
  });

  router.delete('/wishlist/:id', (req, res) => {
    res.json(wishlist.softDelete(req.params.id));
  });

  // Resume Library (PDF only)
  router.get('/resumes', (req, res) => {
    res.json(resumes.list(req.query));
  });

  router.get('/resumes/:id', (req, res) => {
    res.json(resumes.getById(req.params.id));
  });

  router.post('/resumes', uploadSingle, (req, res) => {
    const created = resumes.create({
      file: req.file,
      name: req.body?.name,
      versionLabel: req.body?.versionLabel,
      uploadDate: req.body?.uploadDate,
      notes: req.body?.notes,
      roles: req.body?.roles,
    });
    res.status(201).json(created);
  });

  router.put('/resumes/:id', (req, res) => {
    res.json(resumes.update(req.params.id, req.body || {}));
  });

  router.delete('/resumes/:id', (req, res) => {
    res.json(resumes.softDelete(req.params.id));
  });

  // Follow-ups & Calendar
  router.get('/follow-ups/suggest-date', (req, res) => {
    res.json(followUps.suggestDate(req.query.baseDate || null));
  });

  router.get('/follow-ups/calendar', (req, res) => {
    const now = new Date();
    const year = req.query.year || now.getFullYear();
    const month = req.query.month || now.getMonth() + 1;
    res.json(followUps.getCalendarMonth(year, month));
  });

  router.get('/follow-ups', (req, res) => {
    res.json(followUps.list(req.query));
  });

  router.get('/follow-ups/:id', (req, res) => {
    res.json(followUps.getById(req.params.id));
  });

  router.post('/follow-ups', (req, res) => {
    const created = followUps.create(req.body || {});
    notifications.runDailyCheck();
    res.status(201).json(created);
  });

  router.put('/follow-ups/:id', (req, res) => {
    const updated = followUps.update(req.params.id, req.body || {});
    notifications.runDailyCheck();
    res.json(updated);
  });

  router.post('/follow-ups/:id/complete', (req, res) => {
    res.json(followUps.complete(req.params.id, req.body?.notes));
  });

  router.post('/follow-ups/:id/reschedule', (req, res) => {
    const updated = followUps.reschedule(req.params.id, req.body?.scheduledDate, req.body?.notes);
    notifications.runDailyCheck();
    res.json(updated);
  });

  router.delete('/follow-ups/:id', (req, res) => {
    res.json(followUps.softDelete(req.params.id));
  });

  // Offers
  router.get('/offers', (req, res) => {
    res.json(offers.list(req.query));
  });

  router.get('/offers/:id', (req, res) => {
    res.json(offers.getById(req.params.id));
  });

  router.post('/offers', uploadSingle, (req, res) => {
    const created = offers.create(req.body || {}, req.file || null);
    notifications.runDailyCheck();
    res.status(201).json(created);
  });

  router.put('/offers/:id', uploadSingle, (req, res) => {
    const updated = offers.update(req.params.id, req.body || {}, req.file || null);
    notifications.runDailyCheck();
    res.json(updated);
  });

  router.delete('/offers/:id', (req, res) => {
    res.json(offers.softDelete(req.params.id));
  });

  // Rejections
  router.get('/rejections', (req, res) => {
    res.json(rejections.list(req.query));
  });

  router.get('/rejections/:id', (req, res) => {
    res.json(rejections.getById(req.params.id));
  });

  router.post('/rejections', (req, res) => {
    res.status(201).json(rejections.create(req.body || {}));
  });

  router.put('/rejections/:id', (req, res) => {
    res.json(rejections.update(req.params.id, req.body || {}));
  });

  router.delete('/rejections/:id', (req, res) => {
    res.json(rejections.softDelete(req.params.id));
  });

  // Communications (manual records + optional PDF/PNG/JPG/JPEG/TXT file)
  router.get('/communications', (req, res) => {
    res.json(
      communications.list({
        applicationId: req.query.applicationId || null,
        rejectionId: req.query.rejectionId || null,
      })
    );
  });

  router.post('/communications', uploadSingle, (req, res) => {
    res.status(201).json(communications.create(req.body || {}, req.file || null));
  });

  router.delete('/communications/:id', (req, res) => {
    res.json(communications.softDelete(req.params.id));
  });

  // Controlled local file access (open externally or download; no arbitrary filesystem paths)
  router.get('/files/:id/download', (req, res) => {
    const f = files.getFileForServing(req.params.id);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Content-Type', f.mimeType);
    const encoded = encodeURIComponent(f.originalName);
    res.setHeader('Content-Disposition', `attachment; filename="${f.originalName.replace(/"/g, '')}"; filename*=UTF-8''${encoded}`);
    res.sendFile(f.absolutePath);
  });

  router.get('/files/:id/open', (req, res) => {
    const f = files.getFileForServing(req.params.id);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', f.mimeType);
    const encoded = encodeURIComponent(f.originalName);
    res.setHeader('Content-Disposition', `inline; filename="${f.originalName.replace(/"/g, '')}"; filename*=UTF-8''${encoded}`);
    res.sendFile(f.absolutePath);
  });

  // Notifications
  router.get('/notifications', (req, res) => {
    notifications.runDailyCheck();
    res.json(
      notifications.list({
        search: req.query.search || '',
        unreadOnly: req.query.unreadOnly === 'true',
        eventType: req.query.eventType || '',
        limit: req.query.limit || 100,
      })
    );
  });

  router.post('/notifications/check', (req, res) => {
    res.json(notifications.runDailyCheck({ forceDailySummary: Boolean(req.body?.forceSummary) }));
  });

  router.post('/notifications/:id/read', (req, res) => {
    res.json(notifications.markRead(req.params.id));
  });

  router.post('/notifications/read-all', (_req, res) => {
    res.json(notifications.markAllRead());
  });

  // Activity logs
  router.get('/activity', (req, res) => {
    res.json(
      activity.listRecent({
        limit: req.query.limit || 50,
        fromDate: req.query.fromDate || null,
        toDate: req.query.toDate || null,
      })
    );
  });

  // Trash (soft delete / restore / permanent delete)
  router.get('/trash', (_req, res) => {
    res.json(trash.list());
  });

  router.post('/trash/:id/restore', (req, res) => {
    res.json(trash.restore(req.params.id));
  });

  router.delete('/trash/:id', (req, res) => {
    res.json(trash.permanentlyDelete(req.params.id));
  });

  // Settings & System info
  router.get('/settings', (_req, res) => {
    res.json({
      settings: settings.getAll(),
      system: settings.getSystemInfo(),
    });
  });

  router.put('/settings', (req, res) => {
    const updated = settings.update(req.body || {});
    notifications.runDailyCheck();
    res.json({ settings: updated, system: settings.getSystemInfo() });
  });

  router.get('/system/integrity', (_req, res) => {
    res.json(runIntegrityChecks(conn));
  });

  // Backup & Export (manual only)
  router.get('/backups', (_req, res) => {
    res.json(backupExport.listBackups());
  });

  router.post(
    '/backups',
    asyncHandler(async (req, res) => {
      const created = await backupExport.createCompleteBackupZip({
        customFilename: req.body?.filename || null,
        allowOverwrite: Boolean(req.body?.allowOverwrite),
      });
      res.status(201).json(created);
    })
  );

  router.get('/backups/:filename/download', (req, res) => {
    const { filename, absolutePath } = backupExport.resolveBackupPath(req.params.filename);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/"/g, '')}"`);
    res.sendFile(absolutePath);
  });

  router.get('/exports/json', (_req, res) => {
    const payload = backupExport.buildStructuredJsonExport();
    const filename = `my-job-manager-export-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(payload, null, 2));
  });

  router.get('/exports/csv/:collection', (req, res) => {
    const { filename, content } = backupExport.buildCollectionCsv(req.params.collection);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  });

  router.get(
    '/exports/files',
    asyncHandler(async (_req, res, next) => {
      const { filename, tempPath } = await backupExport.createAllFilesExportZip();
      res.download(tempPath, filename, (err) => {
        try {
          if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        } catch {
          // ignore cleanup failure
        }
        if (err && !res.headersSent) {
          next(err);
        }
      });
    })
  );

  return router;
}

module.exports = { buildApiRouter };
