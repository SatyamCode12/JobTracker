const fs = require('node:fs');
const path = require('node:path');

function buildDataPaths(dataDir) {
  const databaseDir = path.join(dataDir, 'database');
  const uploadsDir = path.join(dataDir, 'uploads');
  return {
    root: dataDir,
    databaseDir,
    dbFile: path.join(databaseDir, 'jobs.sqlite'),
    uploadsDir,
    resumesDir: path.join(uploadsDir, 'resumes'),
    offersDir: path.join(uploadsDir, 'offers'),
    communicationsDir: path.join(uploadsDir, 'communications'),
    attachmentsDir: path.join(uploadsDir, 'attachments'),
    backupsDir: path.join(dataDir, 'backups'),
    exportsDir: path.join(dataDir, 'exports'),
    logsDir: path.join(dataDir, 'logs'),
    logFile: path.join(dataDir, 'logs', 'app.log'),
  };
}

function ensureDataDirs(dataDir) {
  const paths = buildDataPaths(dataDir);
  const dirs = [
    paths.root,
    paths.databaseDir,
    paths.uploadsDir,
    paths.resumesDir,
    paths.offersDir,
    paths.communicationsDir,
    paths.attachmentsDir,
    paths.backupsDir,
    paths.exportsDir,
    paths.logsDir,
  ];
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return paths;
}

function getCategoryDir(dataPaths, category) {
  switch (category) {
    case 'resumes':
      return dataPaths.resumesDir;
    case 'offers':
      return dataPaths.offersDir;
    case 'communications':
      return dataPaths.communicationsDir;
    case 'attachments':
    default:
      return dataPaths.attachmentsDir;
  }
}

module.exports = {
  buildDataPaths,
  ensureDataDirs,
  getCategoryDir,
};
