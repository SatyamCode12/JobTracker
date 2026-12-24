# Windows Setup Guide

## Prerequisites

- **Windows 10 / 11**
- **Node.js v22.5+ (tested with v24.14.0)** — required for built-in `node:sqlite`.
- **Google Chrome** (preferred browser; falls back to default browser if not in standard location).
- Internet access is needed **only once** during `npm install`. Runtime requires zero internet.

## Step 1 — Install Dependencies & Build Frontend

Open PowerShell in `path/to/your/clone/`:

```powershell
npm.cmd --prefix server install
npm.cmd --prefix client install
npm.cmd run build
```

*(Using `npm.cmd` avoids Windows PowerShell execution policy warnings on `npm.ps1`.)*

## Step 2 — Configure Data Directory (Optional)

By default, your data is saved separately from the app source code at:

```
C:\Users\<YourName>\Documents\JobManagerData\
```

To store your data elsewhere (for example, `D:\Personal\JobManagerData`):

1. Create `path/to/your/clone/config/data-dir.json`:
   ```json
   {
     "dataDir": "path/to/your/clone/"
   }
   ```
   *(Or set the Windows environment variable `JOB_MANAGER_DATA_DIR`.)*
2. Do **not** place `data-dir.json` target inside `path/to/your/clone/`; the server intentionally refuses to store personal data inside the source tree.

## Step 3 — Start & Stop

- **Start**: Double-click `path/to/your/clone/start-job-manager.bat`.
  - Starts the local Node.js server bound to `127.0.0.1:4321`.
  - Waits until `http://127.0.0.1:4321/api/health` responds.
  - Opens Google Chrome automatically.
  - If already running, it simply opens the existing instance instead of launching duplicates.
- **Stop**: Double-click `path/to/your/clone/stop-job-manager.bat`.
  - Gracefully shuts down the local server using the PID file in `JobManagerData\logs\server.pid`.
  - Never deletes or modifies your database or files.

## Step 4 — Create a Desktop Shortcut (Optional)

1. Right-click `path/to/your/clone/start-job-manager.bat`.
2. Choose **Show more options → Send to → Desktop (create shortcut)** (Windows 11) or **Send to → Desktop (create shortcut)** (Windows 10).
3. Rename the shortcut on your desktop to **My Job Manager**.
4. Optionally change its icon via **Properties → Change Icon...**.

## Troubleshooting

- **Port 4321 already in use**: Close any other app using port 4321 or run `stop-job-manager.bat` if a previous My Job Manager instance is stuck.
- **Startup error**: Inspect `JobManagerData\logs\app.log` for local diagnostic details.
- **Frontend missing error**: Run `npm.cmd run build` inside `application/`.
