# Architecture

My Job Manager uses a single-process local client-server architecture:

```
React Frontend (Browser)
        │  HTTP JSON / multipart (same origin, 127.0.0.1:4321)
        │  Custom header: X-JobManager-Request: 1
        ▼
Node.js + Express REST API
        ├── Security middleware (localhost CORS, CSRF header check, CSP, nosniff)
        ├── File validation middleware (Multer 20 MB cap + magic byte checks)
        ├── Services (business logic, transactions, activity logging)
        ▼
SQLite (node:sqlite DatabaseSync)  +  Local Filesystem (JobManagerData/)
```

## Key Architectural Principles

1. **Strict Data Separation**
   - Application source code lives in `JobManager/application/`.
   - Personal data lives in `%USERPROFILE%\Documents\JobManagerData\` (or `JOB_MANAGER_DATA_DIR`).
   - `server/src/config/env.js` refuses to start if `dataDir` resolves inside the application source directory.

2. **Backend Authority**
   - All validation, relationships, compensation rules, file magic-byte checks, unique naming, path-traversal guards, soft deletes, and activity history are enforced on the Node.js backend.
   - The React client never accesses SQLite or raw filesystem paths directly.

3. **Frontend Design**
   - Built with React 18 functional components, Hooks, React Router v6, and Radix UI accessible primitives.
   - Styled exclusively with **regular CSS** (`tokens.css`, `base.css`, `layout.css`, `components.css`) mirroring shadcn/ui design tokens. Tailwind CSS is intentionally excluded.
   - Theme switching (`system`, `light`, `dark`) uses `data-theme` on `<html>` plus `@media (prefers-color-scheme: dark)` and persists in SQLite `settings`.

4. **Backend Layering (`server/src/`)**
   - `config/` — Environment & data directory resolution and creation.
   - `db/` — `SqliteConnection` wrapper (`PRAGMA foreign_keys = ON`, WAL mode, `transaction()`, `backupTo()`), versioned `migrations.js`, and `integrity.js`.
   - `middleware/` — Localhost CORS, CSRF header check, security headers, Multer memory upload staging, safe centralized error handler (no SQL/stack leakage).
   - `utils/` — Logging, INR/CSV/date helpers, magic-byte file validator (`%PDF-`, PNG signature, JPEG SOI, null-byte check for TXT).
   - `services/` — Domain services encapsulating SQL queries, transactions, and activity logging.
   - `routes/` — Thin Express REST routers wired to services and controlled file routes.

5. **File Storage & Security**
   - Uploads are buffered in memory up to 20 MB, validated for extension AND file signature magic bytes, assigned a UUID-based unique stored filename, and written with `flag: 'wx'` (exclusive create) so overwrites are impossible.
   - `GET /api/files/:id/open` and `/api/files/:id/download` resolve relative paths strictly under `dataDir/uploads/` with prefix validation and `X-Content-Type-Options: nosniff`.
   - Shared files are only deleted from disk when `countFileReferences(fileId)` returns `0`.

6. **Local Security**
   - Binds exclusively to `127.0.0.1`.
   - No login/authentication by approved design.
   - Parameterized SQL queries everywhere.
   - State-changing API calls (`POST`, `PUT`, `PATCH`, `DELETE`) require `X-JobManager-Request: 1` to block cross-site form/fetch CSRF attacks.
   - React renders text safely without `dangerouslySetInnerHTML`.
   - CSV export prefixes spreadsheet formula characters (`=`, `+`, `-`, `@`, `\t`, `\r`) to prevent formula injection.

7. **Notifications Runtime Model**
   - In-app only (no Windows toast notifications or external services).
   - `notificationService.runDailyCheck()` executes on server startup, every 15 minutes while running, on relevant mutations, and when opening the notification panel.
   - Deduplicated persistently via a unique `dedupe_key` column.
   - Uses local system timezone (`toLocalDateString`).
