@echo off
setlocal
title My Job Manager - Launcher

set "BASE_DIR=%~dp0"
set "APP_DIR=%BASE_DIR%application"

if not exist "%APP_DIR%\scripts\start.js" (
  echo [ERROR] Could not locate application files at "%APP_DIR%".
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  echo Install Node.js LTS or v22.5+ from https://nodejs.org and try again.
  pause
  exit /b 1
)

node "%APP_DIR%\scripts\start.js" %*
if errorlevel 1 (
  echo.
  echo Startup failed. See the error message above for details.
  pause
  exit /b 1
)

echo.
echo My Job Manager is running locally. You can close this window.
echo To stop the server later, double-click stop-job-manager.bat.
timeout /t 3 >nul
exit /b 0
