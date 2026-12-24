const fs = require('node:fs');
const path = require('node:path');

let currentLogFile = null;

function initLogger(logFilePath) {
  currentLogFile = logFilePath;
  const dir = path.dirname(logFilePath);
  fs.mkdirSync(dir, { recursive: true });
}

function formatLine(level, message, meta) {
  const ts = new Date().toISOString();
  const suffix = meta !== undefined ? ` ${safeSerialize(meta)}` : '';
  return `[${ts}] [${level}] ${message}${suffix}`;
}

function safeSerialize(value) {
  try {
    if (value instanceof Error) {
      return JSON.stringify({ name: value.name, message: value.message, stack: value.stack });
    }
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function writeLog(level, message, meta) {
  const line = formatLine(level, message, meta);
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }
  if (currentLogFile) {
    try {
      fs.appendFileSync(currentLogFile, line + '\n', 'utf8');
    } catch {
      // Never crash the server if log write fails.
    }
  }
}

module.exports = {
  initLogger,
  info: (msg, meta) => writeLog('INFO', msg, meta),
  warn: (msg, meta) => writeLog('WARN', msg, meta),
  error: (msg, meta) => writeLog('ERROR', msg, meta),
};
