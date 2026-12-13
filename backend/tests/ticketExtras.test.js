const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, request, userWithToken, createCategory } = require('./helpers');
const Notification = require('../models/Notification');

process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'helpdesk-uploads-'));

async function setup() {
  const category = await createCategory('Software');
  const emp = await userWithToken('employee');
  const emp2 = await userWithToken('employee');
  const agent = await userWithToken('agent');
  const agent2 = await userWithToken('agent');
  const admin = await userWithToken('admin');
  const t = await request(app).post('/api/tickets').set(emp.auth).send({
    title: 'Outlook crashes', description: 'Crashes on start', category: category._id, priority: 'Medium',
  });
  const id = t.body.ticket._id;
  await request(app).patch(`/api/tickets/${id}/assign`).set(admin.auth).send({ agentId: agent.user._id });
  await Notification.deleteMany({});
  return { category, emp, emp2, agent, agent2, admin, id };
}

async function resolve(ctx) {
  await request(app).patch(`/api/tickets/${ctx.id}`).set(ctx.agent.auth)
    .send({ status: 'Resolved', resolution: 'Repaired Office install' });
}

describe('Comments', () => {
  it('owner and assignee can comment; other party gets notified', async () => {
    const ctx = await setup();
    const c1 = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.emp.auth).send({ message: 'Any update?' });
    expect(c1.status).toBe(201);
    expect(await Notification.countDocuments({ userId: ctx.agent.user._id })).toBe(1);
    const c2 = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent.auth).send({ message: 'Checking now' });
    expect(c2.status).toBe(201);
    expect(await Notification.countDocuments({ userId: ctx.emp.user._id })).toBe(1);
  });

  it('another employee cannot comment', async () => {
    const ctx = await setup();
    const res = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.emp2.auth).send({ message: 'hi' });
    expect(res.status).toBe(404);
  });

  it('an agent not assigned to the ticket can read it but not comment', async () => {
    const ctx = await setup();
    const view = await request(app).get(`/api/tickets/${ctx.id}`).set(ctx.agent2.auth);
    expect(view.status).toBe(200);
    const res = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent2.auth).send({ message: 'hi', isInternal: true });
    expect(res.status).toBe(403);
  });

  it('rejects empty comments', async () => {
    const ctx = await setup();
    const res = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.emp.auth).send({ message: '  ' });
    expect(res.status).toBe(400);
  });

  it('internal notes are hidden from the employee', async () => {
    const ctx = await setup();
    await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent.auth).send({ message: 'Public reply' });
    await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent.auth).send({ message: 'Secret note', isInternal: true });
    const empView = await request(app).get(`/api/tickets/${ctx.id}`).set(ctx.emp.auth);
    expect(empView.body.comments.map((c) => c.message)).toEqual(['Public reply']);
    const agentView = await request(app).get(`/api/tickets/${ctx.id}`).set(ctx.agent.auth);
    expect(agentView.body.comments.length).toBe(2);
  });

  it('employee cannot post an internal note', async () => {
    const ctx = await setup();
    const res = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.emp.auth).send({ message: 'x', isInternal: true });
    expect(res.body.comment.isInternal).toBe(false);
  });

  it('cannot comment on a closed ticket', async () => {
    const ctx = await setup();
    await resolve(ctx);
    await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.emp.auth).send({ rating: 5 });
    const res = await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.emp.auth).send({ message: 'late' });
    expect(res.status).toBe(400);
  });
});

describe('Attachments', () => {
  it('owner uploads an allowed file and can download it', async () => {
    const ctx = await setup();
    const up = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.emp.auth)
      .attach('files', Buffer.from('error log line'), { filename: 'log.txt', contentType: 'text/plain' });
    expect(up.status).toBe(201);
    const att = up.body.ticket.attachments[0];
    expect(att.originalName).toBe('log.txt');
    const dl = await request(app).get(`/api/tickets/${ctx.id}/attachments/${att._id}`).set(ctx.agent.auth);
    expect(dl.status).toBe(200);
    expect(dl.text).toBe('error log line');
  });

  it('rejects a disallowed file type', async () => {
    const ctx = await setup();
    const res = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.emp.auth)
      .attach('files', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/x-msdownload' });
    expect(res.status).toBe(400);
  });

  it('rejects a file with an allowed type but wrong extension', async () => {
    const ctx = await setup();
    const res = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.emp.auth)
      .attach('files', Buffer.from('x'), { filename: 'run.sh', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('rejects files over 5 MB', async () => {
    const ctx = await setup();
    const big = Buffer.alloc(5 * 1024 * 1024 + 10, 'a');
    const res = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.emp.auth)
      .attach('files', big, { filename: 'big.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('an agent not assigned can download but not upload', async () => {
    const ctx = await setup();
    const up = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.emp.auth)
      .attach('files', Buffer.from('log'), { filename: 'a.txt', contentType: 'text/plain' });
    const attId = up.body.ticket.attachments[0]._id;
    const dl = await request(app).get(`/api/tickets/${ctx.id}/attachments/${attId}`).set(ctx.agent2.auth);
    expect(dl.status).toBe(200);
    const res = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.agent2.auth)
      .attach('files', Buffer.from('x'), { filename: 'b.txt', contentType: 'text/plain' });
    expect(res.status).toBe(403);
  });

  it('another employee cannot download', async () => {
    const ctx = await setup();
    const up = await request(app).post(`/api/tickets/${ctx.id}/attachments`).set(ctx.emp.auth)
      .attach('files', Buffer.from('x'), { filename: 'a.txt', contentType: 'text/plain' });
    const attId = up.body.ticket.attachments[0]._id;
    const res = await request(app).get(`/api/tickets/${ctx.id}/attachments/${attId}`).set(ctx.emp2.auth);
    expect(res.status).toBe(404);
  });
});

describe('Feedback and reopening', () => {
  it('owner rates a resolved ticket, which closes it', async () => {
    const ctx = await setup();
    await resolve(ctx);
    const res = await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.emp.auth)
      .send({ rating: 4, comment: 'Quick fix, thanks' });
    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('Closed');
    expect(res.body.ticket.feedback.rating).toBe(4);
    expect(res.body.ticket.closedAt).toBeTruthy();
  });

  it('cannot rate before it is resolved', async () => {
    const ctx = await setup();
    const res = await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.emp.auth).send({ rating: 5 });
    expect(res.status).toBe(400);
  });

  it('only the owner can rate, once, with 1–5', async () => {
    const ctx = await setup();
    await resolve(ctx);
    expect((await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.agent.auth).send({ rating: 5 })).status).toBe(403);
    expect((await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.emp.auth).send({ rating: 9 })).status).toBe(400);
    expect((await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.emp.auth).send({ rating: 3 })).status).toBe(200);
    expect((await request(app).post(`/api/tickets/${ctx.id}/feedback`).set(ctx.emp.auth).send({ rating: 3 })).status).toBe(400);
  });

  it('owner can reopen a resolved ticket with a reason', async () => {
    const ctx = await setup();
    await resolve(ctx);
    const res = await request(app).post(`/api/tickets/${ctx.id}/reopen`).set(ctx.emp.auth).send({ reason: 'Still crashing' });
    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('In Progress');
    expect(res.body.ticket.resolvedAt).toBeNull();
    expect(await Notification.countDocuments({ userId: ctx.agent.user._id })).toBe(1);
  });
});

describe('Notifications API', () => {
  it('lists own notifications with unread count and marks them read', async () => {
    const ctx = await setup();
    await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent.auth).send({ message: 'On it' });
    const list = await request(app).get('/api/notifications').set(ctx.emp.auth);
    expect(list.body.unreadCount).toBe(1);
    const nid = list.body.notifications[0]._id;

    const otherUser = await request(app).patch(`/api/notifications/${nid}/read`).set(ctx.emp2.auth);
    expect(otherUser.status).toBe(404);

    await request(app).patch(`/api/notifications/${nid}/read`).set(ctx.emp.auth);
    const after = await request(app).get('/api/notifications').set(ctx.emp.auth);
    expect(after.body.unreadCount).toBe(0);
  });

  it('marks all as read', async () => {
    const ctx = await setup();
    await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent.auth).send({ message: 'a' });
    await request(app).post(`/api/tickets/${ctx.id}/comments`).set(ctx.agent.auth).send({ message: 'b' });
    await request(app).patch('/api/notifications/read-all').set(ctx.emp.auth);
    const after = await request(app).get('/api/notifications').set(ctx.emp.auth);
    expect(after.body.unreadCount).toBe(0);
  });
});
