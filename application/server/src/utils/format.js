const path = require('node:path');
const crypto = require('node:crypto');

function nowIso() {
  return new Date().toISOString();
}

// Local YYYY-MM-DD using system local timezone (important for follow-ups, deadlines, daily notifications).
function toLocalDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDaysToLocalDate(dateStr, days) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Number(days));
  return toLocalDateString(dt);
}

function diffDaysLocal(fromDateStr, toDateStr) {
  const [y1, m1, d1] = String(fromDateStr).split('-').map(Number);
  const [y2, m2, d2] = String(toDateStr).split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (24 * 60 * 60 * 1000));
}

function getLocalTimeHHMM(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatINR(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '';
  }
  const num = Number(value);
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(num);
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Protect against spreadsheet formula injection on exported CSV.
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(typeof h.value === 'function' ? h.value(row) : row[h.key])).join(',')
  );
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

function sanitizeDisplayFilename(rawName) {
  const base = path.basename(String(rawName || 'file'));
  const cleaned = base
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'document';
  }
  return cleaned.slice(0, 180);
}

function makeUniqueStoredFilename(extension) {
  const safeExt = String(extension || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const normalizedExt = safeExt.startsWith('.') ? safeExt : `.${safeExt}`;
  return `${Date.now()}-${crypto.randomUUID()}${normalizedExt}`;
}

function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function normalizeOptionalString(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeUrl(val) {
  const s = normalizeOptionalString(val);
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

function safeJsonParse(raw, fallback = null) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function newId() {
  return crypto.randomUUID();
}

module.exports = {
  nowIso,
  toLocalDateString,
  addDaysToLocalDate,
  diffDaysLocal,
  getLocalTimeHHMM,
  formatINR,
  escapeCsvCell,
  buildCsv,
  sanitizeDisplayFilename,
  makeUniqueStoredFilename,
  computeSha256,
  normalizeOptionalString,
  normalizeUrl,
  safeJsonParse,
  newId,
};
