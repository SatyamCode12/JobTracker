const { DEFAULT_JOB_TYPES, DEFAULT_SETTINGS } = require('../../../shared/constants');
const { nowIso, newId } = require('../utils/format');
const logger = require('../utils/logger');

const MIGRATIONS = [
  {
    version: 1,
    name: 'initial_schema',
    up(conn) {
      conn.exec(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS job_types (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL COLLATE NOCASE UNIQUE,
          is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS files (
          id TEXT PRIMARY KEY,
          category TEXT NOT NULL CHECK (category IN ('resumes', 'offers', 'communications', 'attachments')),
          original_name TEXT NOT NULL,
          stored_name TEXT NOT NULL UNIQUE,
          relative_path TEXT NOT NULL UNIQUE,
          mime_type TEXT NOT NULL,
          extension TEXT NOT NULL,
          size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
          sha256 TEXT NOT NULL,
          created_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS applications (
          id TEXT PRIMARY KEY,
          company_name TEXT NOT NULL,
          job_role TEXT NOT NULL,
          job_type_id TEXT REFERENCES job_types(id) ON DELETE SET NULL,
          job_type_label TEXT,
          location TEXT,
          job_description TEXT,
          recruiter_email TEXT,
          company_website TEXT,
          application_url TEXT,
          date_applied TEXT,
          deadline TEXT,
          compensation_min REAL CHECK (compensation_min IS NULL OR compensation_min >= 0),
          compensation_max REAL CHECK (compensation_max IS NULL OR compensation_max >= 0),
          compensation_period TEXT CHECK (compensation_period IS NULL OR compensation_period IN ('monthly', 'annual')),
          compensation_is_unpaid INTEGER NOT NULL DEFAULT 0 CHECK (compensation_is_unpaid IN (0, 1)),
          compensation_undisclosed INTEGER NOT NULL DEFAULT 1 CHECK (compensation_undisclosed IN (0, 1)),
          stage TEXT NOT NULL DEFAULT 'Saved / Interested' CHECK (stage IN (
            'Saved / Interested',
            'Preparing to apply',
            'Applied',
            'Follow-up pending',
            'Interview',
            'Offer received',
            'Rejected'
          )),
          priority TEXT CHECK (priority IS NULL OR priority IN ('Important', 'Normal')),
          notes TEXT,
          source TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS resumes (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          version_label TEXT NOT NULL,
          upload_date TEXT NOT NULL,
          notes TEXT,
          file_id TEXT NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS resume_roles (
          id TEXT PRIMARY KEY,
          resume_id TEXT NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
          role_name TEXT NOT NULL,
          created_at TEXT NOT NULL,
          UNIQUE(resume_id, role_name)
        );

        CREATE TABLE IF NOT EXISTS application_resumes (
          id TEXT PRIMARY KEY,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          resume_id TEXT NOT NULL REFERENCES resumes(id) ON DELETE RESTRICT,
          is_primary INTEGER NOT NULL DEFAULT 1 CHECK (is_primary IN (0, 1)),
          notes TEXT,
          created_at TEXT NOT NULL,
          UNIQUE(application_id, resume_id)
        );

        CREATE TABLE IF NOT EXISTS wishlist_items (
          id TEXT PRIMARY KEY,
          company_name TEXT NOT NULL,
          job_role TEXT NOT NULL,
          website_url TEXT,
          deadline TEXT,
          notes TEXT,
          contact_info TEXT,
          location TEXT,
          priority TEXT NOT NULL CHECK (priority IN ('Important', 'Normal')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS wishlist_application_links (
          id TEXT PRIMARY KEY,
          wishlist_item_id TEXT NOT NULL REFERENCES wishlist_items(id) ON DELETE CASCADE,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL,
          UNIQUE(wishlist_item_id, application_id)
        );

        CREATE TABLE IF NOT EXISTS follow_ups (
          id TEXT PRIMARY KEY,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          scheduled_date TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
          completed_at TEXT,
          notes TEXT,
          rescheduled_from_date TEXT,
          reschedule_count INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS offers (
          id TEXT PRIMARY KEY,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          compensation_min REAL CHECK (compensation_min IS NULL OR compensation_min >= 0),
          compensation_max REAL CHECK (compensation_max IS NULL OR compensation_max >= 0),
          compensation_period TEXT CHECK (compensation_period IS NULL OR compensation_period IN ('monthly', 'annual')),
          compensation_is_unpaid INTEGER NOT NULL DEFAULT 0 CHECK (compensation_is_unpaid IN (0, 1)),
          joining_date TEXT,
          internship_duration TEXT,
          offer_letter_file_id TEXT REFERENCES files(id) ON DELETE RESTRICT,
          offer_received_date TEXT,
          acceptance_deadline TEXT,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS rejections (
          id TEXT PRIMARY KEY,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          rejection_date TEXT NOT NULL,
          reason TEXT,
          communication_text TEXT,
          interview_feedback TEXT,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS communications (
          id TEXT PRIMARY KEY,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          rejection_id TEXT REFERENCES rejections(id) ON DELETE SET NULL,
          contact_email TEXT,
          subject TEXT,
          body TEXT,
          communication_date TEXT NOT NULL,
          direction TEXT NOT NULL DEFAULT 'manual' CHECK (direction IN ('manual', 'received', 'sent_note')),
          file_id TEXT REFERENCES files(id) ON DELETE RESTRICT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS application_attachments (
          id TEXT PRIMARY KEY,
          application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
          file_id TEXT NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
          label TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          event_type TEXT NOT NULL CHECK (event_type IN (
            'upcoming_follow_up',
            'overdue_follow_up',
            'upcoming_deadline',
            'offer_deadline',
            'daily_summary'
          )),
          entity_type TEXT,
          entity_id TEXT,
          application_id TEXT REFERENCES applications(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          scheduled_for_date TEXT NOT NULL,
          dedupe_key TEXT NOT NULL UNIQUE,
          is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
          read_at TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          application_id TEXT,
          action TEXT NOT NULL,
          summary TEXT NOT NULL,
          before_json TEXT,
          after_json TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS deleted_records (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          label TEXT NOT NULL,
          deleted_at TEXT NOT NULL,
          restored_at TEXT,
          permanently_deleted_at TEXT,
          metadata_json TEXT
        );

        CREATE TABLE IF NOT EXISTS backup_logs (
          id TEXT PRIMARY KEY,
          backup_type TEXT NOT NULL,
          filename TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          file_count INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        -- Indexes for common searches, joins, filters, and sorts.
        CREATE INDEX IF NOT EXISTS idx_applications_stage ON applications(stage);
        CREATE INDEX IF NOT EXISTS idx_applications_company ON applications(company_name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_applications_role ON applications(job_role COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_applications_date_applied ON applications(date_applied);
        CREATE INDEX IF NOT EXISTS idx_applications_deadline ON applications(deadline);
        CREATE INDEX IF NOT EXISTS idx_applications_deleted_at ON applications(deleted_at);
        CREATE INDEX IF NOT EXISTS idx_applications_created_at ON applications(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_applications_job_type ON applications(job_type_id);

        CREATE INDEX IF NOT EXISTS idx_resumes_file_id ON resumes(file_id);
        CREATE INDEX IF NOT EXISTS idx_resumes_deleted_at ON resumes(deleted_at);
        CREATE INDEX IF NOT EXISTS idx_resume_roles_resume_id ON resume_roles(resume_id);
        CREATE INDEX IF NOT EXISTS idx_resume_roles_role_name ON resume_roles(role_name COLLATE NOCASE);

        CREATE INDEX IF NOT EXISTS idx_app_resumes_app_id ON application_resumes(application_id);
        CREATE INDEX IF NOT EXISTS idx_app_resumes_resume_id ON application_resumes(resume_id);

        CREATE INDEX IF NOT EXISTS idx_wishlist_priority ON wishlist_items(priority);
        CREATE INDEX IF NOT EXISTS idx_wishlist_company ON wishlist_items(company_name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_wishlist_deadline ON wishlist_items(deadline);
        CREATE INDEX IF NOT EXISTS idx_wishlist_deleted_at ON wishlist_items(deleted_at);

        CREATE INDEX IF NOT EXISTS idx_wishlist_links_wishlist ON wishlist_application_links(wishlist_item_id);
        CREATE INDEX IF NOT EXISTS idx_wishlist_links_app ON wishlist_application_links(application_id);

        CREATE INDEX IF NOT EXISTS idx_follow_ups_app_id ON follow_ups(application_id);
        CREATE INDEX IF NOT EXISTS idx_follow_ups_date ON follow_ups(scheduled_date);
        CREATE INDEX IF NOT EXISTS idx_follow_ups_status ON follow_ups(status);
        CREATE INDEX IF NOT EXISTS idx_follow_ups_deleted_at ON follow_ups(deleted_at);

        CREATE INDEX IF NOT EXISTS idx_offers_app_id ON offers(application_id);
        CREATE INDEX IF NOT EXISTS idx_offers_file_id ON offers(offer_letter_file_id);
        CREATE INDEX IF NOT EXISTS idx_offers_deadline ON offers(acceptance_deadline);
        CREATE INDEX IF NOT EXISTS idx_offers_deleted_at ON offers(deleted_at);

        CREATE INDEX IF NOT EXISTS idx_rejections_app_id ON rejections(application_id);
        CREATE INDEX IF NOT EXISTS idx_rejections_date ON rejections(rejection_date);
        CREATE INDEX IF NOT EXISTS idx_rejections_deleted_at ON rejections(deleted_at);

        CREATE INDEX IF NOT EXISTS idx_comms_app_id ON communications(application_id);
        CREATE INDEX IF NOT EXISTS idx_comms_rejection_id ON communications(rejection_id);
        CREATE INDEX IF NOT EXISTS idx_comms_file_id ON communications(file_id);
        CREATE INDEX IF NOT EXISTS idx_comms_deleted_at ON communications(deleted_at);

        CREATE INDEX IF NOT EXISTS idx_app_attachments_app ON application_attachments(application_id);
        CREATE INDEX IF NOT EXISTS idx_app_attachments_file ON application_attachments(file_id);

        CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
        CREATE INDEX IF NOT EXISTS idx_notifications_date ON notifications(scheduled_for_date DESC);
        CREATE INDEX IF NOT EXISTS idx_notifications_app_id ON notifications(application_id);

        CREATE INDEX IF NOT EXISTS idx_activity_created_at ON activity_logs(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_activity_app_id ON activity_logs(application_id);
        CREATE INDEX IF NOT EXISTS idx_activity_entity ON activity_logs(entity_type, entity_id);

        CREATE INDEX IF NOT EXISTS idx_deleted_records_active ON deleted_records(permanently_deleted_at, restored_at, deleted_at DESC);
      `);

      // Seed initial default settings
      const ts = nowIso();
      const insertSetting = conn.prepare(
        `INSERT OR IGNORE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)`
      );
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        insertSetting.run(key, JSON.stringify(value), ts);
      }

      // Seed initial configurable job / internship categories
      const insertJobType = conn.prepare(
        `INSERT OR IGNORE INTO job_types (id, name, is_active, sort_order, created_at, updated_at)
         VALUES (?, ?, 1, ?, ?, ?)`
      );
      DEFAULT_JOB_TYPES.forEach((name, index) => {
        insertJobType.run(newId(), name, index, ts, ts);
      });
    },
  },
];

function runMigrations(conn) {
  conn.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = conn.all(`SELECT version FROM schema_migrations ORDER BY version ASC`);
  const appliedVersions = new Set(appliedRows.map((r) => r.version));

  let appliedCount = 0;
  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) continue;
    logger.info(`Applying database migration v${migration.version}: ${migration.name}`);
    conn.transaction(() => {
      migration.up(conn);
      conn.run(
        `INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)`,
        migration.version,
        migration.name,
        nowIso()
      );
    });
    appliedCount += 1;
  }

  return appliedCount;
}

module.exports = {
  MIGRATIONS,
  runMigrations,
};
