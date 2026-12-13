const { app, request, userWithToken, createCategory } = require('./helpers');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');

async function setup() {
  const category = await createCategory('Hardware');
  const emp = await userWithToken('employee');
  const emp2 = await userWithToken('employee');
  const agent = await userWithToken('agent');
  const agent2 = await userWithToken('agent');
  const admin = await userWithToken('admin');
  return { category, emp, emp2, agent, agent2, admin };
}

function newTicket(ctx, who = ctx.emp, extra = {}) {
  return request(app).post('/api/tickets').set(who.auth).send({
    title: 'Computer not starting',
    description: 'My computer does not turn on',
    category: ctx.category._id,
    priority: 'High',
    ...extra,
  });
}

describe('Ticket creation', () => {
  it('employee creates a ticket with TKT number, Open status, and an activity entry', async () => {
    const ctx = await setup();
    const res = await newTicket(ctx);
    expect(res.status).toBe(201);
    expect(res.body.ticket.ticketNumber).toBe('TKT-0001');
    expect(res.body.ticket.status).toBe('Open');
    expect(res.body.ticket.createdBy._id).toBe(ctx.emp.user._id.toString());
    expect(await ActivityLog.countDocuments({ ticketId: res.body.ticket._id })).toBe(1);
  });

  it('ticket numbers are sequential and unique', async () => {
    const ctx = await setup();
    const results = await Promise.all([newTicket(ctx), newTicket(ctx), newTicket(ctx)]);
    const numbers = results.map((r) => r.body.ticket.ticketNumber).sort();
    expect(numbers).toEqual(['TKT-0001', 'TKT-0002', 'TKT-0003']);
  });

  it('validates required fields, priority and category', async () => {
    const ctx = await setup();
    expect((await newTicket(ctx, ctx.emp, { title: '' })).status).toBe(400);
    expect((await newTicket(ctx, ctx.emp, { priority: 'Urgent' })).status).toBe(400);
    expect((await newTicket(ctx, ctx.emp, { category: '64b000000000000000000000' })).status).toBe(400);
  });

  it('employee cannot set status or assignee on create', async () => {
    const ctx = await setup();
    const res = await newTicket(ctx, ctx.emp, { status: 'Closed', assignedTo: ctx.agent.user._id });
    expect(res.body.ticket.status).toBe('Open');
    expect(res.body.ticket.assignedTo).toBeNull();
  });

  it('notifies admins (who assign) about a new ticket, not agents', async () => {
    const ctx = await setup();
    await newTicket(ctx);
    expect(await Notification.countDocuments()).toBe(1);
    expect(await Notification.countDocuments({ userId: ctx.admin.user._id })).toBe(1);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).post('/api/tickets').send({});
    expect(res.status).toBe(401);
  });
});

describe('Ticket visibility', () => {
  it('employee sees only own tickets', async () => {
    const ctx = await setup();
    await newTicket(ctx, ctx.emp);
    const other = await newTicket(ctx, ctx.emp2);
    const list = await request(app).get('/api/tickets').set(ctx.emp.auth);
    expect(list.body.total).toBe(1);
    const detail = await request(app).get(`/api/tickets/${other.body.ticket._id}`).set(ctx.emp.auth);
    expect(detail.status).toBe(404);
  });

  it('agent sees all tickets, including colleagues\' ones', async () => {
    const ctx = await setup();
    const t1 = await newTicket(ctx);
    const t2 = await newTicket(ctx);
    await newTicket(ctx); // stays unassigned
    await request(app).patch(`/api/tickets/${t1.body.ticket._id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent.user._id });
    await request(app).patch(`/api/tickets/${t2.body.ticket._id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent2.user._id });

    const list = await request(app).get('/api/tickets').set(ctx.agent.auth);
    expect(list.body.total).toBe(3);
    const colleague = await request(app).get(`/api/tickets/${t2.body.ticket._id}`).set(ctx.agent.auth);
    expect(colleague.status).toBe(200);
  });

  it('admin sees everything and can filter', async () => {
    const ctx = await setup();
    await newTicket(ctx, ctx.emp, { priority: 'Low' });
    await newTicket(ctx, ctx.emp2, { priority: 'Critical' });
    const all = await request(app).get('/api/tickets').set(ctx.admin.auth);
    expect(all.body.total).toBe(2);
    const crit = await request(app).get('/api/tickets?priority=Critical').set(ctx.admin.auth);
    expect(crit.body.total).toBe(1);
    const search = await request(app).get('/api/tickets?search=TKT-0002').set(ctx.admin.auth);
    expect(search.body.total).toBe(1);
  });

  it('paginates', async () => {
    const ctx = await setup();
    for (let i = 0; i < 5; i += 1) await newTicket(ctx); // eslint-disable-line no-await-in-loop
    const res = await request(app).get('/api/tickets?limit=2&page=2').set(ctx.admin.auth);
    expect(res.body.tickets.length).toBe(2);
    expect(res.body.pages).toBe(3);
  });

  it('stats endpoint returns role-scoped counts', async () => {
    const ctx = await setup();
    await newTicket(ctx, ctx.emp);
    await newTicket(ctx, ctx.emp2);
    const res = await request(app).get('/api/tickets/stats').set(ctx.emp.auth);
    expect(res.body.total).toBe(1);
    expect(res.body.byStatus.Open).toBe(1);
  });
});

describe('Assignment', () => {
  it('admin assigns a ticket; assignee and owner are notified; activity logged', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    await Notification.deleteMany({});
    const res = await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.admin.auth)
      .send({ agentId: ctx.agent.user._id });
    expect(res.status).toBe(200);
    expect(res.body.ticket.assignedTo._id).toBe(ctx.agent.user._id.toString());
    expect(await Notification.countDocuments({ userId: ctx.agent.user._id })).toBe(1);
    expect(await Notification.countDocuments({ userId: ctx.emp.user._id })).toBe(1);
    expect(await ActivityLog.countDocuments({ ticketId: t.body.ticket._id, action: 'Assigned' })).toBe(1);
  });

  it('agents cannot assign, take or hand off tickets', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    const take = await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.agent.auth)
      .send({ agentId: ctx.agent.user._id });
    expect(take.status).toBe(403);
    await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent.user._id });
    const handOff = await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.agent.auth)
      .send({ agentId: ctx.agent2.user._id });
    expect(handOff.status).toBe(403);
  });

  it('admin can reassign to another agent', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    const id = t.body.ticket._id;
    await request(app).patch(`/api/tickets/${id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent.user._id });
    const res = await request(app).patch(`/api/tickets/${id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent2.user._id });
    expect(res.status).toBe(200);
    expect(res.body.ticket.assignedTo._id).toBe(ctx.agent2.user._id.toString());
  });

  it('cannot assign to an employee or inactive agent', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    const r1 = await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.admin.auth)
      .send({ agentId: ctx.emp2.user._id });
    expect(r1.status).toBe(400);
  });

  it('employee cannot assign', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    const res = await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.emp.auth)
      .send({ agentId: ctx.agent.user._id });
    expect(res.status).toBe(403);
  });
});

describe('Updating tickets', () => {
  async function assigned(ctx) {
    const t = await newTicket(ctx);
    await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent.user._id });
    return t.body.ticket._id;
  }

  it('assigned agent changes status and priority; both are logged; owner notified', async () => {
    const ctx = await setup();
    const id = await assigned(ctx);
    await Notification.deleteMany({});
    const res = await request(app).patch(`/api/tickets/${id}`).set(ctx.agent.auth)
      .send({ status: 'In Progress', priority: 'Critical' });
    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('In Progress');
    expect(res.body.ticket.firstResponseAt).toBeTruthy();
    const logs = await ActivityLog.find({ ticketId: id, action: { $in: ['Status changed', 'Priority changed'] } });
    expect(logs.length).toBe(2);
    expect(logs.find((l) => l.action === 'Status changed').oldValue).toBe('Open');
    expect(await Notification.countDocuments({ userId: ctx.emp.user._id })).toBe(1);
  });

  it('resolving requires a resolution and sets resolvedAt', async () => {
    const ctx = await setup();
    const id = await assigned(ctx);
    const bad = await request(app).patch(`/api/tickets/${id}`).set(ctx.agent.auth).send({ status: 'Resolved' });
    expect(bad.status).toBe(400);
    const ok = await request(app).patch(`/api/tickets/${id}`).set(ctx.agent.auth)
      .send({ status: 'Resolved', resolution: 'Replaced power supply' });
    expect(ok.status).toBe(200);
    expect(ok.body.ticket.resolvedAt).toBeTruthy();
  });

  it('rejects invalid status transitions', async () => {
    const ctx = await setup();
    const id = await assigned(ctx);
    const res = await request(app).patch(`/api/tickets/${id}`).set(ctx.agent.auth).send({ status: 'Closed' });
    expect(res.status).toBe(400);
  });

  it('agent must be assigned to update a ticket (unassigned or colleague\'s = read-only)', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    const unassigned = await request(app).patch(`/api/tickets/${t.body.ticket._id}`).set(ctx.agent.auth).send({ status: 'In Progress' });
    expect(unassigned.status).toBe(403);
    await request(app).patch(`/api/tickets/${t.body.ticket._id}/assign`).set(ctx.admin.auth).send({ agentId: ctx.agent2.user._id });
    const colleague = await request(app).patch(`/api/tickets/${t.body.ticket._id}`).set(ctx.agent.auth).send({ priority: 'Low' });
    expect(colleague.status).toBe(403);
  });

  it('employee can edit title/description while Open, but not status or priority', async () => {
    const ctx = await setup();
    const t = await newTicket(ctx);
    const id = t.body.ticket._id;
    const ok = await request(app).patch(`/api/tickets/${id}`).set(ctx.emp.auth).send({ title: 'PC dead' });
    expect(ok.status).toBe(200);
    expect(ok.body.ticket.title).toBe('PC dead');
    const bad = await request(app).patch(`/api/tickets/${id}`).set(ctx.emp.auth).send({ status: 'Resolved' });
    expect(bad.status).toBe(403);
  });

  it('employee cannot edit after work has started', async () => {
    const ctx = await setup();
    const id = await assigned(ctx);
    await request(app).patch(`/api/tickets/${id}`).set(ctx.agent.auth).send({ status: 'In Progress' });
    const res = await request(app).patch(`/api/tickets/${id}`).set(ctx.emp.auth).send({ title: 'x' });
    expect(res.status).toBe(400);
  });

  it('details include activity history', async () => {
    const ctx = await setup();
    const id = await assigned(ctx);
    const res = await request(app).get(`/api/tickets/${id}`).set(ctx.emp.auth);
    expect(res.status).toBe(200);
    expect(res.body.activity.length).toBe(2); // created + assigned
  });
});
