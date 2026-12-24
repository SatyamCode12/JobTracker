const fs = require('node:fs');
const path = require('node:path');
const { getEnvConfig } = require('../server/src/config/env');

function stopByPid(pid) {
  try {
    process.kill(pid, 'SIGTERM');
    return true;
  } catch (err) {
    if (err.code === 'ESRCH') return false;
    throw err;
  }
}

function main() {
  const envCfg = getEnvConfig();
  const pidFile = path.join(envCfg.dataDir, 'logs', 'server.pid');

  if (!fs.existsSync(pidFile)) {
    console.log('No running My Job Manager PID file found.');
    return;
  }

  const raw = fs.readFileSync(pidFile, 'utf8').trim();
  const pid = Number.parseInt(raw, 10);
  if (!Number.isInteger(pid) || pid <= 0) {
    console.log('Invalid PID file. Removing stale PID file.');
    fs.unlinkSync(pidFile);
    return;
  }

  const stopped = stopByPid(pid);
  if (stopped) {
    console.log(`Sent stop signal to My Job Manager (PID ${pid}). Personal data was not modified.`);
  } else {
    console.log(`Process ${pid} was not running. Cleaning up stale PID file.`);
  }

  try {
    fs.unlinkSync(pidFile);
  } catch {
    // ignore
  }
}

main();
