# My Job Manager

A single-user, local-first personal Job & Internship Application Management System for Windows. Built to run completely offline with persistent SQLite storage and local document management, keeping all personal data strictly separate from application source code.

## Features

- **Dashboard**: 8 clickable statistic and activity widgets with all-time totals and date-range filtering.
- **Applications**: Fixed 7-stage pipeline (`Saved / Interested`, `Preparing to apply`, `Applied`, `Follow-up pending`, `Interview`, `Offer received`, `Rejected`), server-side pagination (50/page), multi-filter search & sorting, duplicate warnings, centered details modal, INR compensation ranges (monthly/annual/unpaid/undisclosed), and activity history.
- **Opportunity Wishlist**: Priority levels (`Important` / `Normal`, no default), Important-first sorting, separate search, and manual conversion to Application preserving the original wishlist item.
- **Resume Library**: Flat PDF-only versioned library, multiple target role associations, exact version linking per application, never overwrites older versions.
- **Follow-up Calendar**: Monthly calendar showing follow-up reminders and application deadlines, configurable default interval with manual override, multiple follow-ups per application, manual completion, rescheduling, overdue tracking.
- **Offers & Rejections**: Linked offer records with INR amounts, joining dates, acceptance deadlines, offer letter PDFs; rejection records with optional reason, interview feedback, and communication notes.
- **Communications & Attachments**: Manual entry logs and local file uploads (PDF, PNG, JPG, JPEG, TXT up to 20 MB), opened or downloaded via controlled backend routes.
- **In-App Notifications**: Persistent daily summary (default 10:00 AM local), 2-day advance follow-up notice, 3-day advance deadline notice, offer deadline notice, and daily overdue reminders while the local app runs.
- **Data Safety**: Soft-delete Trash with Restore and confirmed Permanent Delete, safe manual ZIP backups (SQLite snapshot + uploaded files + JSON manifest), structured JSON export, CSV exports for all 6 collections, and unmodified original files ZIP export.
- **Minimal UI**: Regular CSS with shadcn/ui-compatible accessible React primitives (Radix UI), supporting Light, Dark, and System themes.

## Technology Stack

- **Frontend**: React 18, JavaScript, React Router v6, Vite 6, Radix UI primitives, Lucide icons, Regular CSS (no Tailwind).
- **Backend**: Node.js (`v24.14.0` / requires `>=22.5.0`), Express 4, Multer, Archiver, Zod.
- **Database**: SQLite via Node.js built-in `node:sqlite` (`DatabaseSync` + online `backup()`) using direct parameterized SQL queries.
- **Storage**: Local filesystem outside the source directory.
- **Authentication**: None (single-user local-only, bound to `127.0.0.1`).

## Folder Structure

```
JobManager/
├── instruction.md
├── start-job-manager.bat      # One-click Windows launcher
├── stop-job-manager.bat       # Safe stop script
└── application/               # Source code ONLY (never holds personal data)
    ├── client/                # React + Vite + Regular CSS frontend
    ├── server/                # Node.js + Express + SQLite backend
    ├── shared/                # Shared domain constants
    ├── scripts/               # Launch, stop, dev, and E2E test scripts
    ├── package.json
    ├── README.md
    ├── ARCHITECTURE.md
    ├── DATABASE.md
    ├── SETUP.md
    ├── USER_GUIDE.md
    └── CHANGELOG.md
```

## Personal Data Location

By default, personal data is stored outside the application directory at:

```
%USERPROFILE%\Documents\JobManagerData\
├── database\jobs.sqlite
├── uploads\
│   ├── resumes\
│   ├── offers\
│   ├── communications\
│   └── attachments\
├── backups\
├── exports\
└── logs\
```

Rebuilding, updating, or reinstalling `application/` never deletes or overwrites `JobManagerData/`.

To override the data location, set the `JOB_MANAGER_DATA_DIR` environment variable or create `application/config/data-dir.json`:
```json
{ "dataDir": "D:\\MySafeFolder\\JobManagerData" }
```

## Quick Installation

```powershell
cd path/to/your/clone
npm.cmd --prefix server install
npm.cmd --prefix client install
npm.cmd run build
```

## Starting & Stopping

- **Start**: Double-click `path/to/your/clone/start-job-manager.bat` (starts the server on `http://127.0.0.1:4321`, waits for `/api/health`, and opens Google Chrome).
- **Stop**: Double-click `path/to/your/clone/stop-job-manager.bat` (sends `SIGTERM` to the recorded PID; never touches data).

## Documentation Index

- [SETUP.md](./SETUP.md) — Windows installation, data directory configuration, desktop shortcut setup
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, security boundaries, frontend/backend layers
- [DATABASE.md](./DATABASE.md) — Normalized SQLite schema, relationships, indexes, migrations
- [USER_GUIDE.md](./USER_GUIDE.md) — How to use every module daily
- [CHANGELOG.md](./CHANGELOG.md) — Release history
