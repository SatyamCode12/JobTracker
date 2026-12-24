const fs = require('node:fs');
const path = require('node:path');
const { getCategoryDir } = require('../config/dataDirs');
const { validateUploadedFile } = require('../utils/fileValidator');
const {
  sanitizeDisplayFilename,
  makeUniqueStoredFilename,
  computeSha256,
  nowIso,
  newId,
} = require('../utils/format');
const { notFound, badRequest } = require('../utils/httpError');

const VALID_CATEGORIES = new Set(['resumes', 'offers', 'communications', 'attachments']);

function createFileService(conn, dataPaths) {
  function resolveSafeAbsolutePath(relativePath) {
    if (!relativePath || typeof relativePath !== 'string') {
      throw badRequest('Invalid file reference.');
    }
    const uploadsRoot = path.resolve(dataPaths.uploadsDir);
    const resolved = path.resolve(uploadsRoot, relativePath);
    if (!resolved.startsWith(uploadsRoot + path.sep)) {
      throw badRequest('Invalid file path.');
    }
    return resolved;
  }

  function saveUploadedFile(file, category, { pdfOnly = false } = {}) {
    if (!VALID_CATEGORIES.has(category)) {
      throw badRequest('Invalid file category.');
    }
    const { extension, mimeType, sizeBytes } = validateUploadedFile(file, { pdfOnly });
    const originalName = sanitizeDisplayFilename(file.originalname);
    const storedName = makeUniqueStoredFilename(extension);
    const targetDir = getCategoryDir(dataPaths, category);
    fs.mkdirSync(targetDir, { recursive: true });

    const relativePath = path.posix.join(category, storedName);
    const absolutePath = resolveSafeAbsolutePath(relativePath);

    // Ensure no accidental overwrite
    if (fs.existsSync(absolutePath)) {
      throw new Error('Generated unique filename collided on disk.');
    }

    const sha256 = computeSha256(file.buffer);
    fs.writeFileSync(absolutePath, file.buffer, { flag: 'wx' });

    const id = newId();
    const createdAt = nowIso();
    try {
      conn.run(
        `INSERT INTO files
          (id, category, original_name, stored_name, relative_path, mime_type, extension, size_bytes, sha256, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        category,
        originalName,
        storedName,
        relativePath,
        mimeType,
        extension,
        sizeBytes,
        sha256,
        createdAt
      );
    } catch (err) {
      // Remove orphaned file if DB insert fails
      try {
        if (fs.existsSync(absolutePath)) fs.unlinkSync(absolutePath);
      } catch {
        // ignore cleanup error
      }
      throw err;
    }

    return {
      id,
      category,
      originalName,
      storedName,
      relativePath,
      mimeType,
      extension,
      sizeBytes,
      sha256,
      createdAt,
    };
  }

  function getFileRecord(fileId) {
    const row = conn.get(`SELECT * FROM files WHERE id = ?`, fileId);
    if (!row) throw notFound('File record not found.');
    return row;
  }

  function getFileForServing(fileId) {
    const row = getFileRecord(fileId);
    const absolutePath = resolveSafeAbsolutePath(row.relative_path);
    if (!fs.existsSync(absolutePath)) {
      throw notFound('The stored file could not be found on disk.');
    }
    return {
      id: row.id,
      category: row.category,
      originalName: sanitizeDisplayFilename(row.original_name),
      storedName: row.stored_name,
      mimeType: row.mime_type,
      extension: row.extension,
      sizeBytes: row.size_bytes,
      absolutePath,
    };
  }

  function countFileReferences(fileId) {
    const r = conn.get(`SELECT COUNT(*) AS c FROM resumes WHERE file_id = ?`, fileId).c;
    const o = conn.get(`SELECT COUNT(*) AS c FROM offers WHERE offer_letter_file_id = ?`, fileId).c;
    const cm = conn.get(`SELECT COUNT(*) AS c FROM communications WHERE file_id = ?`, fileId).c;
    const a = conn.get(`SELECT COUNT(*) AS c FROM application_attachments WHERE file_id = ?`, fileId).c;
    return r + o + cm + a;
  }

  // Safely deletes a file ONLY when no database table references it anymore.
  function deleteFileIfUnreferenced(fileId) {
    if (!fileId) return false;
    const refs = countFileReferences(fileId);
    if (refs > 0) return false;
    const row = conn.get(`SELECT * FROM files WHERE id = ?`, fileId);
    if (!row) return false;
    conn.run(`DELETE FROM files WHERE id = ?`, fileId);
    try {
      const absPath = resolveSafeAbsolutePath(row.relative_path);
      if (fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
      }
    } catch {
      // Keep DB consistent even if OS lock prevented immediate unlink
    }
    return true;
  }

  function removeUncommittedFile(fileId) {
    return deleteFileIfUnreferenced(fileId);
  }

  function listAllFiles() {
    return conn.all(`SELECT * FROM files WHERE deleted_at IS NULL ORDER BY created_at DESC`);
  }

  return {
    saveUploadedFile,
    getFileRecord,
    getFileForServing,
    countFileReferences,
    deleteFileIfUnreferenced,
    removeUncommittedFile,
    resolveSafeAbsolutePath,
    listAllFiles,
  };
}

module.exports = { createFileService };
