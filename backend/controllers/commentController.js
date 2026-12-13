const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  findVisibleTicket, isStaff, sameId, canWorkOn,
} = require('../services/ticketAccess');
const { notify } = require('../services/notificationService');

const addComment = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.user, req.params.id);
  if (!canWorkOn(req.user, ticket)) throw ApiError.forbidden('Only the requester, the assigned agent or an admin can comment');
  const message = String(req.body.message || '').trim();
  if (!message) throw ApiError.badRequest('Comment cannot be empty');
  if (ticket.status === 'Closed') throw ApiError.badRequest('Cannot comment on a closed ticket');

  const staff = isStaff(req.user);
  const isInternal = staff && req.body.isInternal === true;

  const comment = await Comment.create({ ticketId: ticket._id, userId: req.user._id, message, isInternal });

  // A public reply from IT staff counts as the first response.
  if (staff && !isInternal && !ticket.firstResponseAt && !sameId(ticket.createdBy, req.user._id)) {
    ticket.firstResponseAt = new Date();
    await ticket.save();
  }

  const recipients = isInternal ? [ticket.assignedTo] : [ticket.createdBy, ticket.assignedTo];
  await notify(recipients, {
    ticketId: ticket._id,
    message: `New ${isInternal ? 'internal note' : 'comment'} on ${ticket.ticketNumber} from ${req.user.name}`,
    exclude: req.user._id,
  });

  await comment.populate('userId', 'name role');
  res.status(201).json({ comment });
});

module.exports = { addComment };
