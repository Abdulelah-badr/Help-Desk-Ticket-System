const ActivityLog = require('../models/ActivityLog');

function log(ticketId, performedBy, action, oldValue = null, newValue = null) {
  return ActivityLog.create({
    ticketId,
    performedBy,
    action,
    oldValue: oldValue == null ? null : String(oldValue),
    newValue: newValue == null ? null : String(newValue),
  });
}

function listForTicket(ticketId) {
  return ActivityLog.find({ ticketId }).populate('performedBy', 'name role').sort({ createdAt: 1, _id: 1 });
}

module.exports = { log, listForTicket };
