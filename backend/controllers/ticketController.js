const path = require('path');
const Ticket = require('../models/Ticket');
const Category = require('../models/Category');
const Counter = require('../models/Counter');
const Comment = require('../models/Comment');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const activity = require('../services/activityService');
const { notify, notifyAdmins } = require('../services/notificationService');
const storage = require('../services/storageService');
const {
  isStaff, sameId, visibilityFilter, canWorkOn, findVisibleTicket, populateTicket,
} = require('../services/ticketAccess');
const { PRIORITIES, STATUSES, STAFF_TRANSITIONS } = require('../utils/constants');
const {
  requireFields, assertOneOf, assertObjectId, escapeRegex,
} = require('../utils/validate');

const OPEN_STATUSES = ['Open', 'In Progress', 'Pending'];

async function assertActiveCategory(id) {
  assertObjectId(id, 'category');
  const cat = await Category.findOne({ _id: id, isActive: true });
  if (!cat) throw ApiError.badRequest('Category does not exist or is inactive');
  return cat;
}

async function nextTicketNumber() {
  const seq = await Counter.next('ticket');
  return `TKT-${String(seq).padStart(4, '0')}`;
}

async function respondWithTicket(res, ticketId, status = 200) {
  const ticket = await populateTicket(Ticket.findById(ticketId));
  res.status(status).json({ ticket });
}

// ---------- List & stats ----------

function buildListFilter(user, q) {
  const and = [visibilityFilter(user)];
  if (q.status) and.push({ status: { $in: String(q.status).split(',') } });
  if (q.priority) and.push({ priority: { $in: String(q.priority).split(',') } });
  if (q.category) {
    assertObjectId(q.category, 'category');
    and.push({ category: q.category });
  }
  if (q.assignedTo === 'me') and.push({ assignedTo: user._id });
  else if (q.assignedTo === 'unassigned') and.push({ assignedTo: null });
  else if (q.assignedTo) {
    assertObjectId(q.assignedTo, 'assignedTo');
    and.push({ assignedTo: q.assignedTo });
  }
  if (q.mine === 'true') and.push({ createdBy: user._id });
  if (q.search) {
    const rx = new RegExp(escapeRegex(String(q.search).trim()), 'i');
    and.push({ $or: [{ title: rx }, { ticketNumber: rx }] });
  }
  return { $and: and };
}

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  priority: { priorityLevel: 1, createdAt: 1 },
  updated: { updatedAt: -1 },
};

const listTickets = asyncHandler(async (req, res) => {
  const filter = buildListFilter(req.user, req.query);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const sort = SORTS[req.query.sort] || SORTS.newest;

  const [tickets, total] = await Promise.all([
    populateTicket(Ticket.find(filter).sort(sort).skip((page - 1) * limit).limit(limit)),
    Ticket.countDocuments(filter),
  ]);
  res.json({ tickets, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

const ticketStats = asyncHandler(async (req, res) => {
  const match = visibilityFilter(req.user);
  const [byStatusRaw, byPriorityRaw, unassigned, mine] = await Promise.all([
    Ticket.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([
      { $match: { ...match, status: { $in: OPEN_STATUSES } } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    isStaff(req.user) ? Ticket.countDocuments({ assignedTo: null, status: { $in: OPEN_STATUSES } }) : 0,
    isStaff(req.user) ? Ticket.countDocuments({ assignedTo: req.user._id, status: { $in: OPEN_STATUSES } }) : 0,
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  byStatusRaw.forEach((r) => { byStatus[r._id] = r.count; });
  const openByPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
  byPriorityRaw.forEach((r) => { openByPriority[r._id] = r.count; });

  res.json({
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    byStatus,
    openByPriority,
    unassigned,
    assignedToMe: mine,
  });
});

// ---------- Create & read ----------

const createTicket = asyncHandler(async (req, res) => {
  requireFields(req.body, ['title', 'description', 'category']);
  const priority = req.body.priority || 'Medium';
  assertOneOf(priority, PRIORITIES, 'priority');
  await assertActiveCategory(req.body.category);

  const ticket = await Ticket.create({
    ticketNumber: await nextTicketNumber(),
    title: req.body.title,
    description: req.body.description,
    category: req.body.category,
    priority,
    createdBy: req.user._id,
  });

  await activity.log(ticket._id, req.user._id, 'Ticket created', null, 'Open');
  await notifyAdmins({
    ticketId: ticket._id,
    message: `New ${priority} ticket ${ticket.ticketNumber}: ${ticket.title}`,
    exclude: req.user._id,
  });
  await respondWithTicket(res, ticket._id, 201);
});

const getTicket = asyncHandler(async (req, res) => {
  const found = await findVisibleTicket(req.user, req.params.id);
  const commentFilter = { ticketId: found._id };
  if (!isStaff(req.user)) commentFilter.isInternal = false;

  const [ticket, comments, history] = await Promise.all([
    populateTicket(Ticket.findById(found._id)),
    Comment.find(commentFilter).populate('userId', 'name role').sort({ createdAt: 1, _id: 1 }),
    activity.listForTicket(found._id),
  ]);
  res.json({ ticket, comments, activity: history });
});

// ---------- Update ----------

const OWNER_FIELDS = ['title', 'description'];
const STAFF_FIELDS = ['status', 'priority', 'category', 'resolution'];

const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.user, req.params.id);
  const { user } = req;
  const wantsStaff = STAFF_FIELDS.filter((f) => req.body[f] !== undefined);
  const wantsOwner = OWNER_FIELDS.filter((f) => req.body[f] !== undefined);
  if (!wantsStaff.length && !wantsOwner.length) throw ApiError.badRequest('Nothing to update');

  if (wantsStaff.length) {
    if (!isStaff(user)) throw ApiError.forbidden('Only IT staff can change status, priority, category or resolution');
    if (user.role === 'agent' && !sameId(ticket.assignedTo, user._id)) {
      throw ApiError.forbidden('Only the assigned agent or an admin can update this ticket');
    }
  }
  if (wantsOwner.length) {
    const isOwner = sameId(ticket.createdBy, user._id);
    if (!isOwner && user.role !== 'admin') throw ApiError.forbidden('Only the requester can edit the title and description');
    if (isOwner && user.role !== 'admin' && ticket.status !== 'Open') {
      throw ApiError.badRequest('You can only edit a ticket while it is Open');
    }
  }
  if (ticket.status === 'Closed') throw ApiError.badRequest('Closed tickets cannot be changed');

  const changes = []; // [action, old, new]
  const b = req.body;

  OWNER_FIELDS.forEach((f) => {
    if (b[f] !== undefined && String(b[f]).trim() !== ticket[f]) {
      if (!String(b[f]).trim()) throw ApiError.badRequest(`${f} cannot be empty`);
      ticket[f] = b[f];
      changes.push(['Details edited', null, f]);
    }
  });

  if (b.priority !== undefined && b.priority !== ticket.priority) {
    assertOneOf(b.priority, PRIORITIES, 'priority');
    changes.push(['Priority changed', ticket.priority, b.priority]);
    ticket.priority = b.priority;
  }

  if (b.category !== undefined && !sameId(b.category, ticket.category)) {
    const cat = await assertActiveCategory(b.category);
    changes.push(['Category changed', null, cat.name]);
    ticket.category = cat._id;
  }

  if (b.resolution !== undefined && String(b.resolution).trim() !== (ticket.resolution || '')) {
    ticket.resolution = String(b.resolution).trim() || null;
    changes.push(['Resolution updated', null, null]);
  }

  if (b.status !== undefined && b.status !== ticket.status) {
    assertOneOf(b.status, STATUSES, 'status');
    if (!STAFF_TRANSITIONS[ticket.status].includes(b.status)) {
      throw ApiError.badRequest(`Cannot move a ticket from ${ticket.status} to ${b.status}`);
    }
    if (b.status === 'Resolved' && !ticket.resolution) {
      throw ApiError.badRequest('Add a resolution before marking the ticket Resolved');
    }
    changes.push(['Status changed', ticket.status, b.status]);
    if (ticket.status === 'Resolved') ticket.resolvedAt = null; // reopened by staff
    ticket.status = b.status;
    if (b.status === 'Resolved') ticket.resolvedAt = new Date();
    if (b.status === 'Closed') ticket.closedAt = new Date();
    if (!ticket.firstResponseAt) ticket.firstResponseAt = new Date();
  }

  if (!changes.length) return respondWithTicket(res, ticket._id);
  await ticket.save();
  await Promise.all(changes.map(([a, o, n]) => activity.log(ticket._id, user._id, a, o, n)));

  const statusChange = changes.find((c) => c[0] === 'Status changed');
  const summary = statusChange
    ? `${ticket.ticketNumber} is now ${statusChange[2]}`
    : `${ticket.ticketNumber} was updated`;
  await notify([ticket.createdBy, ticket.assignedTo], { ticketId: ticket._id, message: summary, exclude: user._id });

  return respondWithTicket(res, ticket._id);
});

// ---------- Assign ----------

const assignTicket = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') throw ApiError.forbidden('Only administrators can assign tickets');
  const ticket = await findVisibleTicket(req.user, req.params.id);
  const { user } = req;
  requireFields(req.body, ['agentId']);
  assertObjectId(req.body.agentId, 'agentId');
  if (ticket.status === 'Closed') throw ApiError.badRequest('Closed tickets cannot be reassigned');

  const agent = await User.findOne({ _id: req.body.agentId, role: { $in: ['agent', 'admin'] }, isActive: true });
  if (!agent) throw ApiError.badRequest('Tickets can only be assigned to an active IT agent or admin');
  if (sameId(ticket.assignedTo, agent._id)) return respondWithTicket(res, ticket._id);

  const previous = ticket.assignedTo ? await User.findById(ticket.assignedTo).select('name') : null;
  ticket.assignedTo = agent._id;
  await ticket.save();

  await activity.log(ticket._id, user._id, 'Assigned', previous ? previous.name : 'Unassigned', agent.name);
  await notify([agent._id], {
    ticketId: ticket._id, message: `${ticket.ticketNumber} was assigned to you: ${ticket.title}`, exclude: user._id,
  });
  await notify([ticket.createdBy], {
    ticketId: ticket._id, message: `${ticket.ticketNumber} is being handled by ${agent.name}`, exclude: user._id,
  });
  return respondWithTicket(res, ticket._id);
});

// ---------- Employee actions on resolved tickets ----------

const submitFeedback = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.user, req.params.id);
  if (!sameId(ticket.createdBy, req.user._id)) throw ApiError.forbidden('Only the requester can rate this ticket');
  if (!['Resolved', 'Closed'].includes(ticket.status)) throw ApiError.badRequest('You can rate a ticket once it is resolved');
  if (ticket.feedback && ticket.feedback.rating) throw ApiError.badRequest('You already rated this ticket');

  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw ApiError.badRequest('Rating must be a whole number from 1 to 5');

  ticket.feedback = { rating, comment: req.body.comment ? String(req.body.comment).trim() : '', submittedAt: new Date() };
  if (ticket.status === 'Resolved') {
    await activity.log(ticket._id, req.user._id, 'Status changed', 'Resolved', 'Closed');
    ticket.status = 'Closed';
    ticket.closedAt = new Date();
  }
  await ticket.save();
  await activity.log(ticket._id, req.user._id, 'Feedback submitted', null, `${rating}/5`);
  await notify([ticket.assignedTo], {
    ticketId: ticket._id, message: `${ticket.ticketNumber} was closed and rated ${rating}/5`, exclude: req.user._id,
  });
  return respondWithTicket(res, ticket._id);
});

const reopenTicket = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.user, req.params.id);
  if (!sameId(ticket.createdBy, req.user._id)) throw ApiError.forbidden('Only the requester can reopen this ticket');
  if (ticket.status !== 'Resolved') throw ApiError.badRequest('Only resolved tickets can be reopened');
  requireFields(req.body, ['reason']);

  ticket.status = 'In Progress';
  ticket.resolvedAt = null;
  await ticket.save();
  await Comment.create({ ticketId: ticket._id, userId: req.user._id, message: `Reopened: ${String(req.body.reason).trim()}` });
  await activity.log(ticket._id, req.user._id, 'Reopened', 'Resolved', 'In Progress');
  await notify([ticket.assignedTo], {
    ticketId: ticket._id, message: `${ticket.ticketNumber} was reopened by the requester`, exclude: req.user._id,
  });
  return respondWithTicket(res, ticket._id);
});

// ---------- Attachments ----------

const uploadAttachments = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.user, req.params.id);
  if (!canWorkOn(req.user, ticket)) throw ApiError.forbidden('Only the requester, the assigned agent or an admin can add files');
  if (ticket.status === 'Closed') throw ApiError.badRequest('Cannot add files to a closed ticket');
  if (!req.files || !req.files.length) throw ApiError.badRequest('No files uploaded (use field name "files")');
  if (ticket.attachments.length + req.files.length > 10) throw ApiError.badRequest('A ticket can have at most 10 files');

  for (const file of req.files) {
    // eslint-disable-next-line no-await-in-loop
    const fileName = await storage.save(file.buffer, path.extname(file.originalname).toLowerCase());
    ticket.attachments.push({
      originalName: file.originalname, fileName, mimeType: file.mimetype, size: file.size, uploadedBy: req.user._id,
    });
  }
  await ticket.save();
  await activity.log(ticket._id, req.user._id, 'Attachment added', null, req.files.map((f) => f.originalname).join(', '));
  await respondWithTicket(res, ticket._id, 201);
});

const downloadAttachment = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.user, req.params.id);
  assertObjectId(req.params.attachmentId, 'attachment id');
  const att = ticket.attachments.id(req.params.attachmentId);
  if (!att) throw ApiError.notFound('Attachment not found');

  res.setHeader('Content-Type', att.mimeType);
  res.download(storage.filePath(att.fileName), att.originalName, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: 'File is missing from storage' });
  });
});

module.exports = {
  listTickets,
  ticketStats,
  createTicket,
  getTicket,
  updateTicket,
  assignTicket,
  submitFeedback,
  reopenTicket,
  uploadAttachments,
  downloadAttachment,
};
