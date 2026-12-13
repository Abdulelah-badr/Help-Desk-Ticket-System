// Local-disk file storage. To move to Cloudinary/S3 later, keep the same
// three functions (save, filePath/stream, remove) and swap the implementation.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

function uploadDir() {
  const dir = process.env.UPLOAD_DIR || 'uploads';
  return path.isAbsolute(dir) ? dir : path.join(__dirname, '..', dir);
}

async function save(buffer, extension) {
  const dir = uploadDir();
  await fs.mkdir(dir, { recursive: true });
  const fileName = `${crypto.randomUUID()}${extension}`;
  await fs.writeFile(path.join(dir, fileName), buffer);
  return fileName;
}

function filePath(fileName) {
  // basename() blocks path traversal even if a stored name was tampered with.
  return path.join(uploadDir(), path.basename(fileName));
}

async function remove(fileName) {
  await fs.rm(filePath(fileName), { force: true });
}

module.exports = { save, filePath, remove };
