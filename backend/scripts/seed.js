/* eslint-disable no-console, no-await-in-loop */
// Fills the database with demo data: fake people, categories and ~40 tickets.
// Usage: npm run seed            (refuses to run when NODE_ENV=production)
//        npm run seed -- --force (wipe + seed even in production; be careful)
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Department = require('../models/Department');
const Category = require('../models/Category');
const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const Counter = require('../models/Counter');

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@12345';
const HOUR = 3600 * 1000;

// Small deterministic random generator so every seed looks the same.
let state = 42;
const rand = () => { state = (state * 1664525 + 1013904223) % 2 ** 32; return state / 2 ** 32; };
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const ISSUES = [
  ['Hardware', 'Computer not starting', 'My computer does not turn on after the power cut this morning.'],
  ['Hardware', 'Second monitor flickering', 'The external monitor flickers every few seconds.'],
  ['Hardware', 'Keyboard keys not working', 'Several keys (E, R, T) stopped responding.'],
  ['Software', 'Outlook crashes on start', 'Outlook closes immediately after opening.'],
  ['Software', 'Need Adobe Acrobat installed', 'I need Acrobat Pro to edit contracts.'],
  ['Software', 'Excel very slow with large files', 'Excel freezes when opening the monthly report.'],
  ['Network', 'No internet on 3rd floor', 'Wi-Fi shows connected but no internet access.'],
  ['Network', 'VPN keeps disconnecting', 'VPN drops every 10 minutes when working from home.'],
  ['Email', 'Not receiving external emails', 'Emails from clients are not arriving since yesterday.'],
  ['Email', 'Shared mailbox access', 'Please give me access to the finance@ shared mailbox.'],
  ['Access & Accounts', 'Password reset for ERP', 'I am locked out of the ERP system.'],
  ['Access & Accounts', 'New employee account setup', 'New hire starts Sunday, needs laptop and accounts.'],
  ['Printer', 'Printer jammed', 'The 2nd floor printer shows a paper jam error.'],
  ['Printer', 'Cannot print to color printer', 'Print jobs stay in the queue forever.'],
  ['Other', 'Meeting room screen not working', 'The TV in meeting room B does not detect HDMI.'],
];

const RESOLUTIONS = [
  'Replaced the faulty cable and tested.',
  'Reinstalled the application and cleared the cache.',
  'Reset the password and enabled MFA.',
  'Restarted the access point and updated firmware.',
  'Granted the requested permissions.',
  'Cleared the jam and replaced the drum unit.',
];

async function main() {
  if (env.nodeEnv === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed in production. Pass --force if you are sure.');
  }
  await mongoose.connect(env.mongoUri);
  console.log(`Seeding ${mongoose.connection.name} ...`);

  await Promise.all([User, Department, Category, Ticket, Comment, Notification, ActivityLog, Counter]
    .map((M) => M.deleteMany({})));

  const depts = await Department.insertMany(
    ['IT', 'Finance', 'Human Resources', 'Sales', 'Operations'].map((name) => ({ name }))
  );
  const dept = (name) => depts.find((d) => d.name === name)._id;

  const cats = await Category.insertMany([
    { name: 'Hardware', description: 'Computers, monitors, peripherals' },
    { name: 'Software', description: 'Applications and installs' },
    { name: 'Network', description: 'Internet, Wi-Fi, VPN' },
    { name: 'Email', description: 'Mailboxes and delivery' },
    { name: 'Access & Accounts', description: 'Passwords and permissions' },
    { name: 'Printer', description: 'Printing and scanning' },
    { name: 'Other', description: 'Anything else' },
  ]);
  const cat = (name) => cats.find((c) => c.name === name);

  const mk = (name, email, role, department) => ({ name, email, password: DEMO_PASSWORD, role, department });
  const people = [
    mk('Admin User', 'admin@helpdesk.demo', 'admin', dept('IT')),
    mk('Khalid Agent', 'khalid.agent@helpdesk.demo', 'agent', dept('IT')),
    mk('Noura Agent', 'noura.agent@helpdesk.demo', 'agent', dept('IT')),
    mk('Fahad Agent', 'fahad.agent@helpdesk.demo', 'agent', dept('IT')),
    mk('Ahmed Employee', 'ahmed@helpdesk.demo', 'employee', dept('Finance')),
    mk('Sara Employee', 'sara@helpdesk.demo', 'employee', dept('Human Resources')),
    mk('Omar Employee', 'omar@helpdesk.demo', 'employee', dept('Sales')),
    mk('Layla Employee', 'layla@helpdesk.demo', 'employee', dept('Operations')),
    mk('Yousef Employee', 'yousef@helpdesk.demo', 'employee', dept('Finance')),
  ];
  const users = [];
  for (const p of people) users.push(await User.create(p)); // create() runs the bcrypt hook
  const admin = users[0];
  const agents = users.filter((u) => u.role === 'agent');
  const employees = users.filter((u) => u.role === 'employee');

  const PRIORITY_WEIGHTS = ['Critical', 'High', 'High', 'Medium', 'Medium', 'Medium', 'Low', 'Low'];
  const now = Date.now();
  const TOTAL = 40;

  for (let i = 0; i < TOTAL; i += 1) {
    const [catName, title, description] = pick(ISSUES);
    const requester = pick(employees);
    // The last few tickets are brand new so the agent queue has unassigned work.
    const isFresh = i >= TOTAL - 4;
    const createdAt = isFresh
      ? new Date(now - (TOTAL - i) * 2 * HOUR)
      : new Date(now - Math.floor(rand() * 29 * 24 + 6) * HOUR);
    const priority = pick(PRIORITY_WEIGHTS);

    // Older tickets are more likely to be finished.
    const age = (now - createdAt) / (24 * HOUR);
    let status;
    const r = rand();
    if (age > 10) status = r < 0.75 ? 'Closed' : 'Resolved';
    else if (age > 3) status = pick(['In Progress', 'Pending', 'Resolved', 'Closed', 'Closed']);
    else status = pick(['Open', 'Open', 'In Progress', 'Pending']);

    if (isFresh) status = 'Open';
    const assignee = isFresh || (status === 'Open' && rand() < 0.6) ? null : pick(agents);
    const firstResponseAt = assignee ? new Date(createdAt.getTime() + (0.3 + rand() * 6) * HOUR) : null;
    const resolvedAt = ['Resolved', 'Closed'].includes(status)
      ? new Date(createdAt.getTime() + (2 + rand() * 60) * HOUR) : null;
    const closedAt = status === 'Closed' ? new Date(resolvedAt.getTime() + (1 + rand() * 20) * HOUR) : null;
    const updatedAt = closedAt || resolvedAt || firstResponseAt || createdAt;

    const seq = i + 1;
    const ticket = new Ticket({
      ticketNumber: `TKT-${String(seq).padStart(4, '0')}`,
      title,
      description,
      category: cat(catName)._id,
      priority,
      status,
      createdBy: requester._id,
      assignedTo: assignee ? assignee._id : null,
      resolution: resolvedAt ? pick(RESOLUTIONS) : null,
      firstResponseAt,
      resolvedAt,
      closedAt,
      createdAt,
      updatedAt,
    });
    if (status === 'Closed' && rand() < 0.85) {
      const rating = pick([3, 4, 4, 5, 5, 5]);
      ticket.feedback = { rating, comment: rating >= 4 ? 'Thanks, quick help!' : 'Took a while', submittedAt: closedAt };
    }
    await ticket.save({ timestamps: false });

    const logs = [{ action: 'Ticket created', by: requester, at: createdAt, newValue: 'Open' }];
    if (assignee) logs.push({ action: 'Assigned', by: admin, at: firstResponseAt, oldValue: 'Unassigned', newValue: assignee.name });
    if (status !== 'Open') logs.push({ action: 'Status changed', by: assignee || admin, at: firstResponseAt || createdAt, oldValue: 'Open', newValue: 'In Progress' });
    if (status === 'Pending') logs.push({ action: 'Status changed', by: assignee, at: updatedAt, oldValue: 'In Progress', newValue: 'Pending' });
    if (resolvedAt) logs.push({ action: 'Status changed', by: assignee, at: resolvedAt, oldValue: 'In Progress', newValue: 'Resolved' });
    if (closedAt) logs.push({ action: 'Status changed', by: requester, at: closedAt, oldValue: 'Resolved', newValue: 'Closed' });
    if (ticket.feedback && ticket.feedback.rating) logs.push({ action: 'Feedback submitted', by: requester, at: closedAt, newValue: `${ticket.feedback.rating}/5` });
    await ActivityLog.insertMany(logs.map((l) => ({
      ticketId: ticket._id, performedBy: l.by._id, action: l.action,
      oldValue: l.oldValue || null, newValue: l.newValue || null, createdAt: l.at,
    })));

    if (assignee) {
      await Comment.insertMany([
        { ticketId: ticket._id, userId: assignee._id, message: 'Thanks for reporting. I am looking into this now.', createdAt: firstResponseAt, updatedAt: firstResponseAt },
        ...(status === 'Pending' ? [{ ticketId: ticket._id, userId: assignee._id, message: 'Could you send a photo of the error message?', createdAt: updatedAt, updatedAt }] : []),
        ...(rand() < 0.4 ? [{ ticketId: ticket._id, userId: assignee._id, message: 'Checked logs, looks related to last week\'s update.', isInternal: true, createdAt: firstResponseAt, updatedAt: firstResponseAt }] : []),
      ]);
    }
  }
  await Counter.create({ _id: 'ticket', seq: TOTAL });

  // A few unread notifications so the bell isn't empty on first login.
  const recent = await Ticket.find({ status: { $in: ['Open', 'In Progress'] } }).sort({ createdAt: -1 }).limit(3);
  await Notification.insertMany(recent.flatMap((t) => [
    { userId: t.createdBy, ticketId: t._id, message: `${t.ticketNumber} is now ${t.status}` },
    { userId: admin._id, ticketId: t._id, message: `New ${t.priority} ticket ${t.ticketNumber}: ${t.title}` },
  ]));

  console.log(`Done: ${users.length} users, ${cats.length} categories, ${TOTAL} tickets.`);
  console.log(`Demo password for all accounts: ${DEMO_PASSWORD}`);
  people.forEach((p) => console.log(`  ${p.role.padEnd(8)} ${p.email}`));
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});
