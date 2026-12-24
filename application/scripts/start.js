const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { DEFAULT_HOST, DEFAULT_PORT } = require('../shared/constants');
const { getEnvConfig } = require('../server/src/config/env');

const APP_ROOT = path.resolve(__dirname, '..');
const SERVER_ENTRY = path.join(APP_ROOT, 'server', 'src', 'index.js');
const CLIENT_DIST = path.join(APP_ROOT, 'client', 'dist', 'index.html');
const URL_TO_OPEN = `http://${DEFAULT_HOST}:${DEFAULT_PORT}`;

function checkHealth(timeoutMs = 1500) {
  return new Promise((resolve) => {
    const req = http.get(`${URL_TO_OPEN}/api/health`, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        if (res.statusCode === 200 && body.includes('My Job Manager')) {
          resolve('ours');
        } else {
          resolve('other');
        }
      });
    });
    req.on('error', () => resolve('none'));
    req.on('timeout', () => {
      req.destroy();
      resolve('none');
    });
  });
}

function findChromePath() {
  const candidates = [
    path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['LOCALAPPDATA'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function openChrome(url) {
  const chrome = findChromePath();
  if (chrome) {
    spawn(chrome, [url], { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  // Fallback to Windows default browser opener if Chrome binary isn't in standard location.
  spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
}

async function waitForServer(maxWaitMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const status = await checkHealth(1000);
    if (status === 'ours') return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function verifyDependencies() {
  const serverModules = path.join(APP_ROOT, 'server', 'node_modules', 'express');
  const clientModules = path.join(APP_ROOT, 'client', 'node_modules', 'react');
  if (!fs.existsSync(serverModules)) {
    throw new Error('Server dependencies are missing. Run: npm --prefix application/server install');
  }
  if (!fs.existsSync(clientModules)) {
    throw new Error('Client dependencies are missing. Run: npm --prefix application/client install');
  }
  if (!fs.existsSync(CLIENT_DIST)) {
    throw new Error('Frontend build is missing. Run: npm --prefix application run build');
  }
}

async function main() {
  const noBrowser = process.argv.includes('--no-browser');
  const envCfg = getEnvConfig();

  console.log('My Job Manager Launcher');
  console.log(`Data directory: ${envCfg.dataDir}`);

  verifyDependencies();

  const existing = await checkHealth(1200);
  if (existing === 'ours') {
    console.log(`My Job Manager is already running at ${URL_TO_OPEN}. Opening browser...`);
    if (!noBrowser) openChrome(URL_TO_OPEN);
    return;
  }
  if (existing === 'other') {
    throw new Error(
      `Port ${DEFAULT_PORT} is already occupied by another application. Stop that application or set a different PORT environment variable.`
    );
  }

  console.log(`Starting local server on ${URL_TO_OPEN}...`);
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: path.join(APP_ROOT, 'server'),
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: { ...process.env },
  });
  child.unref();

  const ready = await waitForServer(15000);
  if (!ready) {
    throw new Error(
      `Server did not respond at ${URL_TO_OPEN}/api/health within 15 seconds. Check logs at ${path.join(
        envCfg.dataDir,
        'logs',
        'app.log'
      )}`
    );
  }

  console.log(`Server is ready at ${URL_TO_OPEN}`);
  if (!noBrowser) {
    console.log('Opening Google Chrome...');
    openChrome(URL_TO_OPEN);
  }
}

main().catch((err) => {
  console.error('\n[ERROR] Failed to start My Job Manager:');
  console.error(err.message);
  process.exit(1);
});
