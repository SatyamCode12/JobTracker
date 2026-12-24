# Database Schema & Migrations

Database engine: SQLite via Node.js built-in `node:sqlite` (`DatabaseSync`).
File location: `JobManagerData/database/jobs.sqlite`.
Connections enable: `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, `PRAGMA busy_timeout = 5000`.

## Tables

| Table | Purpose |
| --- | --- |
| `schema_migrations` | Versioned migration tracking (`version`, `name`, `applied_at`). |
| `settings` | Key-value JSON configuration (`theme`, intervals, notification settings). |
| `job_types` | Configurable job/internship categories. Soft-deleted when removed so historical applications stay intact. |
| `files` | Metadata and relative paths for all locally stored files (`resumes`, `offers`, `communications`, `attachments`). |
| `applications` | Core applications with fixed 7-stage `CHECK` constraint, numeric INR compensation fields, dates, URLs, notes, and `deleted_at`. |
| `resumes` | Resume version metadata referencing `files(id)` (`ON DELETE RESTRICT`). |
| `resume_roles` | Many-to-one target job role tags per resume version (`UNIQUE(resume_id, role_name)`). |
| `application_resumes` | Join table linking applications to exact resume versions used. |
| `wishlist_items` | Saved job ideas with required `priority IN ('Important','Normal')` (no default, no status column). |
| `wishlist_application_links` | Preserves traceability between converted wishlist items and created applications. |
| `follow_ups` | Multiple follow-up records per application (`pending` / `completed`), manual completion timestamp, reschedule history. |
| `offers` | Offer records linked to applications with numeric INR compensation, dates, duration, and optional PDF letter FK. |
| `rejections` | Rejection records linked to applications with optional reason, feedback, communication text, and notes. |
| `communications` | Manual communication entries optionally linked to a rejection and/or uploaded attachment. |
| `application_attachments` | General attachments (PDF/PNG/JPG/JPEG/TXT) linked to applications. |
| `notifications` | Persistent in-app notifications with `UNIQUE(dedupe_key)`. |
| `activity_logs` | Chronological audit log storing `before_json` and `after_json` snapshots for important changes. |
| `deleted_records` | Unified Trash registry tracking soft deletion, restoration, and permanent deletion timestamps. |
| `backup_logs` | History of manual complete ZIP backups created. |

## Key Constraints & Indexes

- Fixed 7 pipeline stages enforced at the DB layer via `CHECK (stage IN (...))`.
- Wishlist priority enforced via `CHECK (priority IN ('Important', 'Normal'))` with no default.
- Compensation stored as `REAL` numeric INR values (never formatted currency strings).
- Explicit unpaid internships set `compensation_is_unpaid = 1`, `min = 0`, `max = 0`.
- Indexes cover: `applications(stage, company_name, job_role, date_applied, deadline, deleted_at, created_at, job_type_id)`, `resumes(file_id, deleted_at)`, `resume_roles`, `application_resumes`, `wishlist_items(priority, company_name, deadline, deleted_at)`, `follow_ups(application_id, scheduled_date, status, deleted_at)`, `offers`, `rejections`, `communications`, `notifications(is_read, scheduled_for_date, application_id)`, `activity_logs(created_at, application_id, entity_type/entity_id)`, and `deleted_records`.

## Migrations

- Migrations are defined in `server/src/db/migrations.js` as ordered, versioned steps.
- `runMigrations()` creates `schema_migrations` if missing and applies unapplied versions inside individual SQLite transactions.
- Never alter or drop historical user data in migrations. Add new versions sequentially (`version: 2`, etc.).

## Integrity Verification

- Automatically runs on startup (`PRAGMA integrity_check` and `PRAGMA foreign_key_check`).
- Also callable anytime from **Settings → Check DB Integrity** (`GET /api/system/integrity`).

## Safe Backups

- `SqliteConnection.backupTo()` uses SQLite's online `backup()` API (with `VACUUM INTO` fallback) so live database snapshots are transactionally consistent even in WAL mode.
