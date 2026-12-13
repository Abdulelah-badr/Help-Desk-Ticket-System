const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../utils/constants');
const {
  requireFields, assertEmail, assertPassword, assertOneOf, assertObjectId, pick, escapeRegex,
} = require('../utils/validate');

const listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.active === 'true') filter.isActive = true;
  if (req.query.active === 'false') filter.isActive = false;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter).populate('department', 'name').sort({ createdAt: -1 });
  res.json({ users });
});

// Active agents + admins: who a ticket can be assigned to.
const listAgents = asyncHandler(async (_req, res) => {
  const users = await User.find({ role: { $in: ['agent', 'admin'] }, isActive: true })
    .select('name email role')
    .sort({ name: 1 });
  res.json({ users });
});

const createUser = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  assertEmail(req.body.email);
  assertPassword(req.body.password);
  if (req.body.role !== undefined) assertOneOf(req.body.role, ROLES, 'role');
  if (req.body.department) assertObjectId(req.body.department, 'department');

  const exists = await User.exists({ email: String(req.body.email).toLowerCase().trim() });
  if (exists) throw ApiError.conflict('A user with this email already exists');

  const user = await User.create(pick(req.body, ['name', 'email', 'password', 'role', 'department', 'isActive']));
  await user.populate('department', 'name');
  res.status(201).json({ user });
});

const updateUser = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  const user = await User.findById(req.params.id).select('+password');
  if (!user) throw ApiError.notFound('User not found');

  const updates = pick(req.body, ['name', 'email', 'role', 'department', 'isActive', 'password']);
  const isSelf = user._id.equals(req.user._id);

  if (updates.role !== undefined) assertOneOf(updates.role, ROLES, 'role');
  if (updates.email !== undefined) assertEmail(updates.email);
  if (updates.password !== undefined) assertPassword(updates.password);
  if (updates.department) assertObjectId(updates.department, 'department');
  if (updates.department === '') updates.department = null;
  if (isSelf && updates.isActive === false) throw ApiError.badRequest('You cannot disable your own account');
  if (isSelf && updates.role && updates.role !== 'admin') throw ApiError.badRequest('You cannot remove your own admin role');

  Object.assign(user, updates);
  await user.save();
  await user.populate('department', 'name');
  res.json({ user });
});

module.exports = { listUsers, listAgents, createUser, updateUser };
