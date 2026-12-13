const ROLES = ['employee', 'agent', 'admin'];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];

// Which status changes staff (agent/admin) may make.
const STAFF_TRANSITIONS = {
  Open: ['In Progress', 'Pending', 'Resolved'],
  'In Progress': ['Pending', 'Resolved', 'Open'],
  Pending: ['In Progress', 'Resolved'],
  Resolved: ['In Progress', 'Closed'],
  Closed: [],
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (allowed types live in middleware/upload.js)

module.exports = { ROLES, PRIORITIES, STATUSES, STAFF_TRANSITIONS, MAX_UPLOAD_BYTES };
