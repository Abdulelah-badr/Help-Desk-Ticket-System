const { app, request, userWithToken, createCategory } = require('./helpers');
const Ticket = require('../models/Ticket');

async function make(ctx, extra) {
  const res = await request(app).post('/api/tickets').set(ctx.emp.auth).send({
    title: 'Issue', description: 'Details', category: ctx.hw._id, priority: 'Medium', ...extra,
  });
  return res.body.ticket._id;
}

describe('GET /api/reports', () => {
  it('only admin can view reports', async () => {
    const emp = await userWithToken('employee');
    const agent = await userWithToken('agent');
    expect((await request(app).get('/api/reports').set(emp.auth)).status).toBe(403);
    expect((await request(app).get('/api/reports').set(agent.auth)).status).toBe(403);
  });

  it('numbers match the actual ticket data', async () => {
    const hw = await createCategory('Hardware');
    const net = await createCategory('Network');
    const emp = await userWithToken('employee');
    const agent = await userWithToken('agent');
    const admin = await userWithToken('admin');
    const ctx = { hw, emp };

    const a = await make(ctx, { priority: 'Critical' });
    const b = await make(ctx, { priority: 'High', category: net._id });
    await make(ctx, { priority: 'Low' }); // unassigned, Open

    for (const id of [a, b]) {
      // eslint-disable-next-line no-await-in-loop
      await request(app).patch(`/api/tickets/${id}/assign`).set(admin.auth).send({ agentId: agent.user._id });
    }
    await request(app).patch(`/api/tickets/${a}`).set(agent.auth).send({ status: 'Resolved', resolution: 'Fixed' });
    // Make resolution time deterministic: 2 hours.
    const t = await Ticket.findById(a);
    t.resolvedAt = new Date(t.createdAt.getTime() + 2 * 3600 * 1000);
    await t.save();
    await request(app).post(`/api/tickets/${a}/feedback`).set(emp.auth).send({ rating: 4 });
    await request(app).patch(`/api/tickets/${b}`).set(agent.auth).send({ status: 'In Progress' });

    const res = await request(app).get('/api/reports').set(admin.auth);
    expect(res.status).toBe(200);
    const r = res.body;
    expect(r.totals).toMatchObject({ total: 3, open: 2, closed: 1, unassigned: 1 });
    expect(r.byStatus).toMatchObject({ Open: 1, 'In Progress': 1, Closed: 1 });
    expect(r.byPriority).toMatchObject({ Critical: 1, High: 1, Low: 1 });
    expect(r.byCategory).toEqual(expect.arrayContaining([
      { name: 'Hardware', count: 2 }, { name: 'Network', count: 1 },
    ]));
    expect(r.avgResolutionHours).toBeCloseTo(2, 1);
    expect(r.avgRating).toBe(4);
    const perf = r.agentPerformance.find((p) => p.agentId === agent.user._id.toString());
    expect(perf).toMatchObject({ assigned: 2, resolved: 1, avgRating: 4 });
    expect(r.trend.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it('respects a date range', async () => {
    const hw = await createCategory('Hardware');
    const emp = await userWithToken('employee');
    const admin = await userWithToken('admin');
    await make({ hw, emp });
    const res = await request(app).get('/api/reports?from=2020-01-01&to=2020-12-31').set(admin.auth);
    expect(res.body.totals.total).toBe(0);
  });

  it('rejects a bad date', async () => {
    const admin = await userWithToken('admin');
    const res = await request(app).get('/api/reports?from=yesterday').set(admin.auth);
    expect(res.status).toBe(400);
  });
});
