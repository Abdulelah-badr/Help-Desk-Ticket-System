const { app, request, userWithToken, createUser } = require('./helpers');

describe('Admin user management', () => {
  it('employee cannot list users (403)', async () => {
    const { auth } = await userWithToken('employee');
    const res = await request(app).get('/api/users').set(auth);
    expect(res.status).toBe(403);
  });

  it('agent cannot list users (403)', async () => {
    const { auth } = await userWithToken('agent');
    const res = await request(app).get('/api/users').set(auth);
    expect(res.status).toBe(403);
  });

  it('admin can list users', async () => {
    const { auth } = await userWithToken('admin');
    await createUser('employee');
    const res = await request(app).get('/api/users').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBe(2);
  });

  it('admin can filter users by role', async () => {
    const { auth } = await userWithToken('admin');
    await createUser('agent');
    await createUser('employee');
    const res = await request(app).get('/api/users?role=agent').set(auth);
    expect(res.body.users.every((u) => u.role === 'agent')).toBe(true);
    expect(res.body.users.length).toBe(1);
  });

  it('admin can create a user', async () => {
    const { auth } = await userWithToken('admin');
    const res = await request(app)
      .post('/api/users')
      .set(auth)
      .send({ name: 'Sara', email: 'sara@test.com', password: 'Password123!', role: 'agent' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('agent');
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects duplicate email with 409', async () => {
    const { auth } = await userWithToken('admin');
    const u = await createUser();
    const res = await request(app)
      .post('/api/users')
      .set(auth)
      .send({ name: 'Dup', email: u.email, password: 'Password123!' });
    expect(res.status).toBe(409);
  });

  it('rejects invalid role and short password with 400', async () => {
    const { auth } = await userWithToken('admin');
    const r1 = await request(app).post('/api/users').set(auth)
      .send({ name: 'X', email: 'x1@test.com', password: 'Password123!', role: 'boss' });
    const r2 = await request(app).post('/api/users').set(auth)
      .send({ name: 'X', email: 'x2@test.com', password: '123' });
    expect(r1.status).toBe(400);
    expect(r2.status).toBe(400);
  });

  it('admin can change role and disable a user', async () => {
    const { auth } = await userWithToken('admin');
    const u = await createUser('employee');
    const res = await request(app).patch(`/api/users/${u._id}`).set(auth).send({ role: 'agent', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('agent');
    expect(res.body.user.isActive).toBe(false);
  });

  it('admin cannot disable or demote themselves', async () => {
    const { user, auth } = await userWithToken('admin');
    const r1 = await request(app).patch(`/api/users/${user._id}`).set(auth).send({ isActive: false });
    const r2 = await request(app).patch(`/api/users/${user._id}`).set(auth).send({ role: 'employee' });
    expect(r1.status).toBe(400);
    expect(r2.status).toBe(400);
  });

  it('agents list is available to agents for assignment', async () => {
    const { auth } = await userWithToken('agent');
    await createUser('agent');
    await createUser('agent', { isActive: false });
    const res = await request(app).get('/api/users/agents').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBe(2); // self + one active
  });
});

describe('Categories and departments', () => {
  it('any logged-in user can list categories; only admin can create', async () => {
    const emp = await userWithToken('employee');
    const admin = await userWithToken('admin');
    const denied = await request(app).post('/api/categories').set(emp.auth).send({ name: 'Network' });
    expect(denied.status).toBe(403);
    const created = await request(app).post('/api/categories').set(admin.auth).send({ name: 'Network' });
    expect(created.status).toBe(201);
    const list = await request(app).get('/api/categories').set(emp.auth);
    expect(list.body.categories.map((c) => c.name)).toContain('Network');
  });

  it('admin can rename and deactivate a category', async () => {
    const admin = await userWithToken('admin');
    const c = await request(app).post('/api/categories').set(admin.auth).send({ name: 'Softwre' });
    const res = await request(app).patch(`/api/categories/${c.body.category._id}`).set(admin.auth)
      .send({ name: 'Software', isActive: false });
    expect(res.body.category.name).toBe('Software');
    expect(res.body.category.isActive).toBe(false);
  });

  it('admin can create departments', async () => {
    const admin = await userWithToken('admin');
    const res = await request(app).post('/api/departments').set(admin.auth).send({ name: 'Finance' });
    expect(res.status).toBe(201);
    const list = await request(app).get('/api/departments').set(admin.auth);
    expect(list.body.departments.length).toBe(1);
  });

  it('returns 400 for a malformed id', async () => {
    const admin = await userWithToken('admin');
    const res = await request(app).patch('/api/categories/not-an-id').set(admin.auth).send({ name: 'X' });
    expect(res.status).toBe(400);
  });
});
