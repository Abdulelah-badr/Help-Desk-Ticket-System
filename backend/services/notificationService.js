const Notification = require('../models/Notification');
const User = require('../models/User');

// Send one notification to each recipient, skipping the person who caused it.
async function notify(userIds, { ticketId = null, message, exclude = null }) {
  const unique = [...new Set(userIds.filter(Boolean).map(String))].filter((id) => !exclude || id !== String(exclude));
  if (!unique.length) return;
  await Notification.insertMany(unique.map((userId) => ({ userId, ticketId, message })));
}

// Admins assign tickets, so they hear about new ones.
async function notifyAdmins({ ticketId, message, exclude }) {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  await notify(admins.map((u) => u._id), { ticketId, message, exclude });
}

module.exports = { notify, notifyAdmins };
