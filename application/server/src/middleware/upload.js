const multer = require('multer');
const { MAX_FILE_SIZE_BYTES } = require('../../../shared/constants');

// Memory storage capped at 20 MB per file so we validate magic bytes BEFORE touching the filesystem.
const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 50,
    fieldSize: 2 * 1024 * 1024,
  },
}).single('file');

module.exports = {
  uploadSingle,
};
