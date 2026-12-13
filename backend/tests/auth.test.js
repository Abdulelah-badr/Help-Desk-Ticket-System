const { app, request, createUser, userWithToken } = require('./helpers');
const User = require('../models/User');

describe('health', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('User model', () => {
  it('stores a bcrypt hash, never the plain password', async () => {
    await createUser('employee', { email: 'hash@test.com' });
    const raw = await User.findOne({ email: 'hash@test.com' }).select('+password').lean();
    expect(raw.password).not.toBe('Password123!');
    expect(raw.password).toMatch(/^\$2[aby]\$/);
  });

  it('does not return password in JSON', async () => {
    const u = await createUser();
    expect(JSON.stringify(u)).not.toContain('password');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials and returns a token', async () => {
    const u = await createUser('agent');
    const res = await request(app).post('/api/auth/login').send({ email: u.email, password: 'Password123!' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('agent');
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects a wrong password', async () => {
    const u = await createUser();
    const res = await request(app).post('/api/auth/login').send({ email: u.email, password: 'nope' });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown email with the same message', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x@x.com', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('rejects a disabled account', async () => {
    const u = await createUser('employee', { isActive: false });
    const res = await request(app).post('/api/auth/login').send({ email: u.email, password: 'Password123!' });
    expect(res.status).toBe(403);
  });

  it('rejects missing fields with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/register', () => {
  it('is disabled when self-registration is off (default)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'New', email: 'new@test.com', password: 'Password123!' });
    expect(res.status).toBe(403);
  });
});

describe('GET /api/auth/me and auth middleware', () => {
  it('returns the current user with a valid token', async () => {
    const { user, auth } = await userWithToken('employee');
    const res = await request(app).get('/api/auth/me').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 with a bad token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
    expect(res.status).toBe(401);
  });

  it('returns 401 if the user was disabled after login', async () => {
    const { user, auth } = await userWithToken('employee');
    await User.updateOne({ _id: user._id }, { isActive: false });
    const res = await request(app).get('/api/auth/me').set(auth);
    expect(res.status).toBe(401);
  });
});
