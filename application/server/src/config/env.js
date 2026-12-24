const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DEFAULT_HOST, DEFAULT_PORT } = require('../../../shared/constants');

const APP_ROOT = path.resolve(__dirname, '..', '..', '..');
const CONFIG_POINTER_PATH = path.join(APP_ROOT, 'config', 'data-dir.json');

function readConfiguredDataDir() {
  if (process.env.JOB_MANAGER_DATA_DIR && process.env.JOB_MANAGER_DATA_DIR.trim()) {
    return path.resolve(process.env.JOB_MANAGER_DATA_DIR.trim());
  }
  if (fs.existsSync(CONFIG_POINTER_PATH)) {
    try {
      const raw = fs.readFileSync(CONFIG_POINTER_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.dataDir === 'string' && parsed.dataDir.trim()) {
        return path.resolve(parsed.dataDir.trim());
      }
    } catch {
      // Ignore malformed pointer file and fall back to default safe location.
    }
  }
  const home = os.homedir();
  const documents = path.join(home, 'Documents');
  if (fs.existsSync(documents)) {
    return path.join(documents, 'JobManagerData');
  }
  return path.join(home, 'JobManagerData');
}

function isInsideAppSource(candidatePath) {
  const resolvedCandidate = path.resolve(candidatePath).toLowerCase();
  const resolvedAppRoot = path.resolve(APP_ROOT).toLowerCase();
  return (
    resolvedCandidate === resolvedAppRoot ||
    resolvedCandidate.startsWith(resolvedAppRoot + path.sep)
  );
}

function getEnvConfig() {
  const host = DEFAULT_HOST; // Always bind to 127.0.0.1 for local security.
  const envPort = process.env.PORT ? Number.parseInt(process.env.PORT, 10) : NaN;
  const port = Number.isInteger(envPort) && envPort > 0 && envPort < 65536 ? envPort : DEFAULT_PORT;

  const dataDir = readConfiguredDataDir();
  if (isInsideAppSource(dataDir)) {
    throw new Error(
      `Refusing to use a data directory inside the application source tree: ${dataDir}`
    );
  }

  return {
    appRoot: APP_ROOT,
    clientDistDir: path.join(APP_ROOT, 'client', 'dist'),
    configPointerPath: CONFIG_POINTER_PATH,
    host,
    port,
    dataDir,
    nodeEnv: process.env.NODE_ENV || 'production',
  };
}

module.exports = {
  APP_ROOT,
  CONFIG_POINTER_PATH,
  getEnvConfig,
  isInsideAppSource,
};
