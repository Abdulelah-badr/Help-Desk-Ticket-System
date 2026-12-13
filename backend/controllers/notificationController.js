const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { assertObjectId } = require('../utils/validate');

const listNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId: req.user._id })
      .populate('ticketId', 'ticketNumber title')
      .sort({ createdAt: -1 })
      .limit(limit),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);
  res.json({ notifications, unreadCount });
});

const markRead = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true },
    { new: true }
  );
  if (!n) throw ApiError.notFound('Notification not found');
  res.json({ notification: n });
});

const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
  res.json({ ok: true });
});

module.exports = { listNotifications, markRead, markAllRead };
