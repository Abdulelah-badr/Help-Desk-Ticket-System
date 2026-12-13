const Ticket = require('../models/Ticket');
const ApiError = require('../utils/ApiError');
const { assertObjectId } = require('../utils/validate');

const isStaff = (user) => user.role === 'agent' || user.role === 'admin';
const sameId = (a, b) => a != null && b != null && String(a._id || a) === String(b._id || b);

// Which tickets a user is allowed to see.
// IT staff see every ticket (agents can follow colleagues' work); employees see their own.
function visibilityFilter(user) {
  if (isStaff(user)) return {};
  return { createdBy: user._id };
}

// Who may work on a ticket (comment, upload): the requester, the assigned agent, or an admin.
// Other agents can read it but not change it.
function canWorkOn(user, ticket) {
  return user.role === 'admin' || sameId(ticket.createdBy, user._id) || sameId(ticket.assignedTo, user._id);
}

// Returns the ticket or 404 (we don't reveal that hidden tickets exist).
async function findVisibleTicket(user, id) {
  assertObjectId(id, 'ticket id');
  const ticket = await Ticket.findOne({ _id: id, ...visibilityFilter(user) });
  if (!ticket) throw ApiError.notFound('Ticket not found');
  return ticket;
}

function populateTicket(query) {
  return query
    .populate('createdBy', 'name email department')
    .populate('assignedTo', 'name email')
    .populate('category', 'name');
}

module.exports = {
  isStaff, sameId, visibilityFilter, canWorkOn, findVisibleTicket, populateTicket,
};
