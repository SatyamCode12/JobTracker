const fs = require('node:fs');
const path = require('node:path');
const archiver = require('archiver');
const { APP_NAME, APP_VERSION } = require('../../../shared/constants');
const { nowIso, newId, buildCsv, sanitizeDisplayFilename } = require('../utils/format');
const { badRequest, conflict } = require('../utils/httpError');

function timestampSlug() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

function createBackupExportService(conn, dataPaths, fileService) {
  function buildStructuredJsonExport() {
    const tables = {
      settings: conn.all(`SELECT * FROM settings`),
      job_types: conn.all(`SELECT * FROM job_types`),
      applications: conn.all(`SELECT * FROM applications`),
      resumes: conn.all(`SELECT * FROM resumes`),
      resume_roles: conn.all(`SELECT * FROM resume_roles`),
      application_resumes: conn.all(`SELECT * FROM application_resumes`),
      wishlist_items: conn.all(`SELECT * FROM wishlist_items`),
      wishlist_application_links: conn.all(`SELECT * FROM wishlist_application_links`),
      follow_ups: conn.all(`SELECT * FROM follow_ups`),
      offers: conn.all(`SELECT * FROM offers`),
      rejections: conn.all(`SELECT * FROM rejections`),
      communications: conn.all(`SELECT * FROM communications`),
      application_attachments: conn.all(`SELECT * FROM application_attachments`),
      files: conn.all(`SELECT * FROM files`),
      notifications: conn.all(`SELECT * FROM notifications`),
      activity_logs: conn.all(`SELECT * FROM activity_logs`),
      deleted_records: conn.all(`SELECT * FROM deleted_records`),
      schema_migrations: conn.all(`SELECT * FROM schema_migrations`),
    };
    return {
      app: APP_NAME,
      version: APP_VERSION,
      exportedAt: nowIso(),
      currency: 'INR',
      data: tables,
    };
  }

  function buildCollectionCsv(collection) {
    switch (collection) {
      case 'applications': {
        const rows = conn.all(
          `SELECT a.*, COALESCE(jt.name, a.job_type_label, '') AS type_name,
                  (SELECT r.name || ' (' || r.version_label || ')'
                   FROM application_resumes ar JOIN resumes r ON r.id = ar.resume_id
                   WHERE ar.application_id = a.id ORDER BY ar.is_primary DESC LIMIT 1) AS resume_label
           FROM applications a
           LEFT JOIN job_types jt ON jt.id = a.job_type_id
           WHERE a.deleted_at IS NULL
           ORDER BY a.created_at DESC`
        );
        return {
          filename: `applications-${timestampSlug()}.csv`,
          content: buildCsv(
            [
              { label: 'ID', key: 'id' },
              { label: 'Company', key: 'company_name' },
              { label: 'Role', key: 'job_role' },
              { label: 'Type', key: 'type_name' },
              { label: 'Stage', key: 'stage' },
              { label: 'Priority', key: 'priority' },
              { label: 'Location', key: 'location' },
              { label: 'Date Applied', key: 'date_applied' },
              { label: 'Deadline', key: 'deadline' },
              { label: 'Comp Min (INR)', key: 'compensation_min' },
              { label: 'Comp Max (INR)', key: 'compensation_max' },
              { label: 'Comp Period', key: 'compensation_period' },
              { label: 'Unpaid', value: (r) => (r.compensation_is_unpaid ? 'Yes' : 'No') },
              { label: 'Undisclosed', value: (r) => (r.compensation_undisclosed ? 'Yes' : 'No') },
              { label: 'Recruiter Email', key: 'recruiter_email' },
              { label: 'Company Website', key: 'company_website' },
              { label: 'Application URL', key: 'application_url' },
              { label: 'Source', key: 'source' },
              { label: 'Resume Used', key: 'resume_label' },
              { label: 'Notes', key: 'notes' },
              { label: 'Created At', key: 'created_at' },
            ],
            rows
          ),
        };
      }
      case 'wishlist': {
        const rows = conn.all(
          `SELECT * FROM wishlist_items WHERE deleted_at IS NULL ORDER BY CASE priority WHEN 'Important' THEN 0 ELSE 1 END, created_at DESC`
        );
        return {
          filename: `wishlist-${timestampSlug()}.csv`,
          content: buildCsv(
            [
              { label: 'ID', key: 'id' },
              { label: 'Company', key: 'company_name' },
              { label: 'Potential Role', key: 'job_role' },
              { label: 'Priority', key: 'priority' },
              { label: 'Location', key: 'location' },
              { label: 'Deadline', key: 'deadline' },
              { label: 'Website', key: 'website_url' },
              { label: 'Contact Info', key: 'contact_info' },
              { label: 'Notes', key: 'notes' },
              { label: 'Created At', key: 'created_at' },
            ],
            rows
          ),
        };
      }
      case 'follow_ups': {
        const rows = conn.all(
          `SELECT f.*, a.company_name, a.job_role
           FROM follow_ups f JOIN applications a ON a.id = f.application_id
           WHERE f.deleted_at IS NULL AND a.deleted_at IS NULL
           ORDER BY f.scheduled_date ASC`
        );
        return {
          filename: `follow-ups-${timestampSlug()}.csv`,
          content: buildCsv(
            [
              { label: 'ID', key: 'id' },
              { label: 'Company', key: 'company_name' },
              { label: 'Role', key: 'job_role' },
              { label: 'Scheduled Date', key: 'scheduled_date' },
              { label: 'Status', key: 'status' },
              { label: 'Completed At', key: 'completed_at' },
              { label: 'Rescheduled From', key: 'rescheduled_from_date' },
              { label: 'Reschedule Count', key: 'reschedule_count' },
              { label: 'Notes', key: 'notes' },
              { label: 'Created At', key: 'created_at' },
            ],
            rows
          ),
        };
      }
      case 'offers': {
        const rows = conn.all(
          `SELECT o.*, a.company_name, a.job_role, f.original_name AS file_name
           FROM offers o
           JOIN applications a ON a.id = o.application_id
           LEFT JOIN files f ON f.id = o.offer_letter_file_id
           WHERE o.deleted_at IS NULL AND a.deleted_at IS NULL
           ORDER BY o.created_at DESC`
        );
        return {
          filename: `offers-${timestampSlug()}.csv`,
          content: buildCsv(
            [
              { label: 'ID', key: 'id' },
              { label: 'Company', key: 'company_name' },
              { label: 'Role', key: 'job_role' },
              { label: 'Offer Min (INR)', key: 'compensation_min' },
              { label: 'Offer Max (INR)', key: 'compensation_max' },
              { label: 'Period', key: 'compensation_period' },
              { label: 'Unpaid', value: (r) => (r.compensation_is_unpaid ? 'Yes' : 'No') },
              { label: 'Offer Received Date', key: 'offer_received_date' },
              { label: 'Acceptance Deadline', key: 'acceptance_deadline' },
              { label: 'Joining Date', key: 'joining_date' },
              { label: 'Internship Duration', key: 'internship_duration' },
              { label: 'Offer Letter File', key: 'file_name' },
              { label: 'Notes', key: 'notes' },
            ],
            rows
          ),
        };
      }
      case 'rejections': {
        const rows = conn.all(
          `SELECT r.*, a.company_name, a.job_role
           FROM rejections r JOIN applications a ON a.id = r.application_id
           WHERE r.deleted_at IS NULL AND a.deleted_at IS NULL
           ORDER BY r.rejection_date DESC`
        );
        return {
          filename: `rejections-${timestampSlug()}.csv`,
          content: buildCsv(
            [
              { label: 'ID', key: 'id' },
              { label: 'Company', key: 'company_name' },
              { label: 'Role', key: 'job_role' },
              { label: 'Rejection Date', key: 'rejection_date' },
              { label: 'Reason', key: 'reason' },
              { label: 'Interview Feedback', key: 'interview_feedback' },
              { label: 'Communication Text', key: 'communication_text' },
              { label: 'Notes', key: 'notes' },
            ],
            rows
          ),
        };
      }
      case 'resumes': {
        const rows = conn.all(
          `SELECT r.*, f.original_name, f.size_bytes,
                  (SELECT GROUP_CONCAT(rr.role_name, '; ') FROM resume_roles rr WHERE rr.resume_id = r.id) AS roles
           FROM resumes r JOIN files f ON f.id = r.file_id
           WHERE r.deleted_at IS NULL
           ORDER BY r.upload_date DESC`
        );
        return {
          filename: `resumes-${timestampSlug()}.csv`,
          content: buildCsv(
            [
              { label: 'ID', key: 'id' },
              { label: 'Resume Name', key: 'name' },
              { label: 'Version', key: 'version_label' },
              { label: 'Target Roles', key: 'roles' },
              { label: 'Upload Date', key: 'upload_date' },
              { label: 'Original File Name', key: 'original_name' },
              { label: 'File Size (bytes)', key: 'size_bytes' },
              { label: 'Notes', key: 'notes' },
            ],
            rows
          ),
        };
      }
      default:
        throw badRequest(`Unsupported CSV collection: ${collection}`);
    }
  }

  function listBackups() {
    fs.mkdirSync(dataPaths.backupsDir, { recursive: true });
    const entries = fs
      .readdirSync(dataPaths.backupsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.zip'))
      .map((e) => {
        const full = path.join(dataPaths.backupsDir, e.name);
        const stat = fs.statSync(full);
        return {
          filename: e.name,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return entries;
  }

  async function createCompleteBackupZip({ customFilename = null, allowOverwrite = false } = {}) {
    fs.mkdirSync(dataPaths.backupsDir, { recursive: true });

    let filename = customFilename
      ? sanitizeDisplayFilename(customFilename)
      : `my-job-manager-backup-${timestampSlug()}.zip`;
    if (!filename.toLowerCase().endsWith('.zip')) {
      filename += '.zip';
    }

    const finalPath = path.join(dataPaths.backupsDir, filename);
    if (fs.existsSync(finalPath) && !allowOverwrite) {
      throw conflict(`Backup "${filename}" already exists. Confirm overwrite or choose another name.`);
    }

    const tmpSuffix = `${Date.now()}-${newId().slice(0, 8)}`;
    const tmpDbPath = path.join(dataPaths.backupsDir, `.snapshot-${tmpSuffix}.sqlite`);
    const tmpZipPath = path.join(dataPaths.backupsDir, `.partial-${tmpSuffix}.zip`);

    try {
      // 1. Consistent SQLite online backup snapshot
      await conn.backupTo(tmpDbPath);

      // 2. Build metadata + JSON export snapshot
      const jsonExport = buildStructuredJsonExport();
      const uploadedFiles = fileService.listAllFiles();

      const metadata = {
        app: APP_NAME,
        version: APP_VERSION,
        backupType: 'complete',
        createdAt: nowIso(),
        includesDatabase: true,
        includesUploads: true,
        uploadedFileCount: uploadedFiles.length,
        manifest: uploadedFiles.map((f) => ({
          id: f.id,
          category: f.category,
          originalName: f.original_name,
          storedName: f.stored_name,
          relativePath: f.relative_path,
          sizeBytes: f.size_bytes,
          sha256: f.sha256,
        })),
      };

      // 3. Stream ZIP archive atomically to temp file first
      let includedFiles = 0;
      await new Promise((resolve, reject) => {
        const output = fs.createWriteStream(tmpZipPath);
        const archive = archiver('zip', { zlib: { level: 6 } });

        output.on('close', () => resolve());
        output.on('error', reject);
        archive.on('error', reject);

        archive.pipe(output);
        archive.file(tmpDbPath, { name: 'database/jobs.sqlite' });
        archive.append(JSON.stringify(metadata, null, 2), { name: 'metadata.json' });
        archive.append(JSON.stringify(jsonExport, null, 2), { name: 'exports/data-export.json' });

        // Include every uploaded file from disk preserving directory layout
        const categories = ['resumes', 'offers', 'communications', 'attachments'];
        for (const cat of categories) {
          const catDir = path.join(dataPaths.uploadsDir, cat);
          if (fs.existsSync(catDir)) {
            const entries = fs.readdirSync(catDir, { withFileTypes: true });
            for (const entry of entries) {
              if (entry.isFile()) {
                const abs = path.join(catDir, entry.name);
                archive.file(abs, { name: `uploads/${cat}/${entry.name}` });
                includedFiles += 1;
              }
            }
          }
        }

        archive.finalize();
      });

      // 4. Atomic move into final destination (never leaves corrupt/partial zip under final name)
      fs.renameSync(tmpZipPath, finalPath);
      const stat = fs.statSync(finalPath);

      conn.run(
        `INSERT INTO backup_logs (id, backup_type, filename, size_bytes, file_count, created_at)
         VALUES (?, 'complete_zip', ?, ?, ?, ?)`,
        newId(),
        filename,
        stat.size,
        includedFiles,
        nowIso()
      );

      return {
        filename,
        sizeBytes: stat.size,
        fileCount: includedFiles,
        createdAt: nowIso(),
      };
    } finally {
      // Clean up temporary files
      for (const p of [tmpDbPath, tmpZipPath]) {
        try {
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } catch {
          // ignore
        }
      }
    }
  }

  function resolveBackupPath(filename) {
    const safeName = path.basename(String(filename || ''));
    if (!safeName.toLowerCase().endsWith('.zip')) {
      throw badRequest('Invalid backup filename.');
    }
    const backupsRoot = path.resolve(dataPaths.backupsDir);
    const full = path.resolve(backupsRoot, safeName);
    if (!full.startsWith(backupsRoot + path.sep) || !fs.existsSync(full)) {
      throw badRequest('Backup archive not found.');
    }
    return { filename: safeName, absolutePath: full };
  }

  async function createAllFilesExportZip() {
    const files = conn.all(
      `SELECT * FROM files WHERE deleted_at IS NULL ORDER BY category ASC, created_at ASC`
    );
    const filename = `job-manager-files-${timestampSlug()}.zip`;
    fs.mkdirSync(dataPaths.exportsDir, { recursive: true });
    const tmpZipPath = path.join(dataPaths.exportsDir, `tmp-files-export-${Date.now()}-${newId().slice(0, 6)}.zip`);
    const usedNames = new Set();

    await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(tmpZipPath);
      const archive = archiver('zip', { zlib: { level: 5 } });

      output.on('close', () => resolve());
      output.on('error', reject);
      archive.on('error', reject);

      archive.pipe(output);
      for (const f of files) {
        const abs = fileService.resolveSafeAbsolutePath(f.relative_path);
        if (!fs.existsSync(abs)) continue;
        // Preserve original unmodified filename inside its category folder, disambiguating duplicates.
        let cleanName = sanitizeDisplayFilename(f.original_name);
        let entryPath = `${f.category}/${cleanName}`;
        if (usedNames.has(entryPath.toLowerCase())) {
          const ext = path.extname(cleanName);
          const base = path.basename(cleanName, ext);
          let counter = 2;
          while (usedNames.has(`${f.category}/${base} (${counter})${ext}`.toLowerCase())) {
            counter += 1;
          }
          entryPath = `${f.category}/${base} (${counter})${ext}`;
        }
        usedNames.add(entryPath.toLowerCase());
        archive.file(abs, { name: entryPath });
      }
      archive.finalize();
    });

    return { filename, tempPath: tmpZipPath };
  }

  return {
    buildStructuredJsonExport,
    buildCollectionCsv,
    listBackups,
    createCompleteBackupZip,
    resolveBackupPath,
    createAllFilesExportZip,
  };
}

module.exports = { createBackupExportService };
