const path = require('node:path');
const {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  PDF_ONLY_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
} = require('../../../shared/constants');
const { badRequest, payloadTooLarge } = require('./httpError');

function isPdfMagic(buffer) {
  // PDF header must start with %PDF- (allow optional leading whitespace/BOM within first 1024 bytes per spec)
  const slice = buffer.subarray(0, Math.min(buffer.length, 1024));
  const idx = slice.indexOf(Buffer.from('%PDF-'));
  return idx >= 0 && idx < 1024;
}

function isPngMagic(buffer) {
  if (buffer.length < 8) return false;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return buffer.subarray(0, 8).equals(sig);
}

function isJpegMagic(buffer) {
  if (buffer.length < 3) return false;
  return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function isSafeTextBuffer(buffer) {
  // Disallow null bytes (binary disguised as .txt)
  for (let i = 0; i < Math.min(buffer.length, 8192); i++) {
    if (buffer[i] === 0x00) {
      return false;
    }
  }
  return true;
}

function getCanonicalMime(ext) {
  switch (ext) {
    case '.pdf':
      return 'application/pdf';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.txt':
      return 'text/plain; charset=utf-8';
    default:
      return 'application/octet-stream';
  }
}

function validateUploadedFile(file, { pdfOnly = false } = {}) {
  if (!file || !file.buffer) {
    throw badRequest('No file was uploaded.');
  }

  if (file.size > MAX_FILE_SIZE_BYTES || file.buffer.length > MAX_FILE_SIZE_BYTES) {
    throw payloadTooLarge('File exceeds the 20 MB maximum size limit.');
  }

  if (file.buffer.length === 0) {
    throw badRequest('Uploaded file is empty.');
  }

  const ext = path.extname(String(file.originalname || '')).toLowerCase();
  const allowed = pdfOnly ? PDF_ONLY_EXTENSIONS : ALLOWED_ATTACHMENT_EXTENSIONS;

  if (!allowed.includes(ext)) {
    throw badRequest(
      pdfOnly
        ? 'Only PDF files are accepted here.'
        : `Unsupported file type (${ext || 'unknown'}). Allowed formats: PDF, PNG, JPG, JPEG, TXT.`
    );
  }

  // Content verification (magic bytes / binary rejection)
  let validContent = false;
  if (ext === '.pdf') validContent = isPdfMagic(file.buffer);
  else if (ext === '.png') validContent = isPngMagic(file.buffer);
  else if (ext === '.jpg' || ext === '.jpeg') validContent = isJpegMagic(file.buffer);
  else if (ext === '.txt') validContent = isSafeTextBuffer(file.buffer);

  if (!validContent) {
    throw badRequest(
      `File content does not match the declared ${ext.toUpperCase()} format. Upload rejected for safety.`
    );
  }

  return {
    extension: ext,
    mimeType: getCanonicalMime(ext),
    sizeBytes: file.buffer.length,
  };
}

module.exports = {
  validateUploadedFile,
  isPdfMagic,
  isPngMagic,
  isJpegMagic,
  isSafeTextBuffer,
  getCanonicalMime,
};
