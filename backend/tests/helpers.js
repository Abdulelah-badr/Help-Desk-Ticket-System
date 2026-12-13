const request = require('supertest');
const createApp = require('../app');
const User = require('../models/User');
const Category = require('../models/Category');

const app = createApp();
let counter = 0;

async function createUser(role = 'employee', overrides = {}) {
  counter += 1;
  return User.create({
    name: `${role} ${counter}`,
    email: `${role}${counter}@test.com`,
    password: 'Password123!',
    role,
    ...overrides,
  });
}

async function login(user, password = 'Password123!') {
  const res = await request(app).post('/api/auth/login').send({ email: user.email, password });
  return res.body.token;
}

async function userWithToken(role, overrides) {
  const user = await createUser(role, overrides);
  const token = await login(user);
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
}

async function createCategory(name = 'Hardware') {
  return Category.create({ name });
}

module.exports = { app, request, createUser, login, userWithToken, createCategory };
