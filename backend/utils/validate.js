const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw ApiError.badRequest(`Missing required field(s): ${missing.join(', ')}`);
}

function assertEmail(email) {
  if (!EMAIL_RE.test(String(email))) throw ApiError.badRequest('Invalid email address');
}

function assertPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }
}

function assertOneOf(value, allowed, label) {
  if (!allowed.includes(value)) throw ApiError.badRequest(`${label} must be one of: ${allowed.join(', ')}`);
}

function assertObjectId(id, label = 'id') {
  if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest(`Invalid ${label}`);
}

// Copy only whitelisted keys that are present in the body.
function pick(body, keys) {
  return keys.reduce((acc, k) => {
    if (body[k] !== undefined) acc[k] = body[k];
    return acc;
  }, {});
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { requireFields, assertEmail, assertPassword, assertOneOf, assertObjectId, pick, escapeRegex };
