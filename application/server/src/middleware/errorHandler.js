const multer = require('multer');
const { ZodError } = require('zod');
const { HttpError } = require('../utils/httpError');
const logger = require('../utils/logger');

function errorHandler(err, req, res, _next) {
  // Handle multer upload errors cleanly
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'File exceeds the 20 MB maximum size limit.',
      });
    }
    return res.status(400).json({
      error: `Upload failed: ${err.message}`,
    });
  }

  // Handle Zod validation errors cleanly
  if (err instanceof ZodError) {
    const first = err.errors[0];
    return res.status(400).json({
      error: first ? `${first.path.join('.') || 'Field'}: ${first.message}` : 'Invalid input data.',
      details: err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  // Handle JSON parse errors
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  // Handle known HttpErrors
  if (err instanceof HttpError) {
    if (err.status >= 500) {
      logger.error(`${req.method} ${req.originalUrl} -> ${err.status}`, err);
    }
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Handle SQLite constraint violations safely without leaking raw SQL
  if (err && typeof err.message === 'string' && err.message.includes('UNIQUE constraint failed')) {
    return res.status(409).json({
      error: 'A record with the same unique value already exists.',
    });
  }

  // Unknown server error: log locally, return safe message
  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, err);
  return res.status(500).json({
    error: 'An unexpected server error occurred. Please check local logs for details.',
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({ error: `Endpoint not found: ${req.method} ${req.originalUrl}` });
}

module.exports = {
  errorHandler,
  notFoundHandler,
};
