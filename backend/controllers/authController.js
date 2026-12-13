const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');
const { requireFields, assertEmail, assertPassword } = require('../utils/validate');

const login = asyncHandler(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const email = String(req.body.email).toLowerCase().trim();
  const user = await User.findOne({ email }).select('+password').populate('department', 'name');

  if (!user || !(await user.comparePassword(String(req.body.password)))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled. Contact your administrator.');

  res.json({ token: signToken(user), user });
});

// Only used when ALLOW_SELF_REGISTER=true. New accounts are always employees.
const register = asyncHandler(async (req, res) => {
  if (!env.allowSelfRegister) throw ApiError.forbidden('Self-registration is disabled. Ask an administrator for an account.');
  requireFields(req.body, ['name', 'email', 'password']);
  assertEmail(req.body.email);
  assertPassword(req.body.password);

  const user = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    role: 'employee',
  });
  res.status(201).json({ token: signToken(user), user });
});

const me = asyncHandler(async (req, res) => {
  await req.user.populate('department', 'name');
  res.json({ user: req.user });
});

module.exports = { login, register, me };
