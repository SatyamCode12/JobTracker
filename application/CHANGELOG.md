# Changelog

## 1.0.0 — 2026-12-24

Initial complete release of **My Job Manager**.

### Added
- Full local client-server architecture (React 18 + Vite + regular CSS frontend; Node.js + Express + `node:sqlite` backend).
- Strict separation between `application/` source code and external `JobManagerData/` personal data directory.
- Normalized SQLite schema (v1 migration) with foreign keys, WAL mode, indexes, check constraints, and integrity verification.
- Dashboard with 8 clickable widgets, date-range filtering, stage breakdown, and chronological Recent Activity.
- Applications module with fixed 7-stage pipeline, 50/page server-side pagination, search, combined filters, sorting, duplicate warnings, INR compensation, and full details modal.
- Opportunity Wishlist with manual Important/Normal priority (no default), Important-first sorting, and non-destructive conversion to Applications.
- Resume Library (PDF-only, flat list, version preservation, multi-role tags, exact version linking).
- Follow-up Calendar (monthly view, follow-ups & deadlines, configurable default interval, manual completion, rescheduling, overdue tracking, completed history).
- Offers module (INR compensation, offer letter PDF upload, acceptance deadlines, joining date, internship duration).
- Rejections module (optional reason, interview feedback, communication logs, linked application preservation).
- Manual Communications & general attachments (PDF/PNG/JPG/JPEG/TXT, 20 MB cap, magic-byte validation, controlled backend file serving).
- Persistent in-app notification system with deduplication (10:00 AM daily summary, 2-day follow-up notice, 3-day deadline notice, offer deadline notice, daily overdue reminders).
- Soft-delete Trash with Restore and confirmed Permanent Delete (reference-safe file cleanup).
- Manual complete ZIP backups (consistent SQLite online backup + all uploaded files + metadata + JSON export), structured JSON export, 6 CSV exports, and original files ZIP export.
- Settings module (Light/Dark/System theme, follow-up interval, notification preferences, configurable job categories preserving history, data location info, DB integrity check).
- Windows one-click launcher (`start-job-manager.bat`) and safe stop script (`stop-job-manager.bat`).
- Complete documentation (`README.md`, `ARCHITECTURE.md`, `DATABASE.md`, `SETUP.md`, `USER_GUIDE.md`, `CHANGELOG.md`).
