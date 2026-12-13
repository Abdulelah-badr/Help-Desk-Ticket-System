const path = require('path');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { MAX_UPLOAD_BYTES } = require('../utils/constants');

// Allowed extension -> MIME type. Both must match.
const ALLOWED = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.log': 'text/plain',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED[ext] && ALLOWED[ext] === file.mimetype) return cb(null, true);
  return cb(ApiError.badRequest(
    `File type not allowed: ${file.originalname}. Allowed: ${Object.keys(ALLOWED).join(', ')}`
  ));
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 5 },
  fileFilter,
});

module.exports = { upload, ALLOWED };
