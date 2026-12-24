@echo off
setlocal
title My Job Manager - Stop Server

set "BASE_DIR=%~dp0"
set "APP_DIR=%BASE_DIR%application"

if not exist "%APP_DIR%\scripts\stop.js" (
  echo [ERROR] Could not locate application files at "%APP_DIR%".
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  pause
  exit /b 1
)

node "%APP_DIR%\scripts\stop.js"
echo.
pause
exit /b 0
