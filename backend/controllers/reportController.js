const Ticket = require('../models/Ticket');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { PRIORITIES, STATUSES } = require('../utils/constants');

const HOUR = 3600 * 1000;
const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

function parseDate(value, label, endOfDay = false) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw ApiError.badRequest(`${label} must be a date like 2026-12-31`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw ApiError.badRequest(`${label} is not a valid date`);
  if (endOfDay) d.setUTCHours(23, 59, 59, 999);
  return d;
}

const getReports = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, 'from');
  const to = parseDate(req.query.to, 'to', true);
  const match = {};
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = from;
    if (to) match.createdAt.$lte = to;
  }

  // Trend covers the chosen range, or the last 30 days.
  const trendFrom = from || new Date(Date.now() - 29 * 24 * HOUR);
  const trendMatch = { createdAt: { $gte: new Date(trendFrom.toISOString().slice(0, 10)) } };
  if (to) trendMatch.createdAt.$lte = to;

  const [facets] = await Ticket.aggregate([
    { $match: match },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        byCategory: [
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'cat' } },
          { $project: { _id: 0, name: { $ifNull: [{ $first: '$cat.name' }, 'Unknown'] }, count: 1 } },
          { $sort: { count: -1, name: 1 } },
        ],
        unassigned: [
          { $match: { assignedTo: null, status: { $in: ['Open', 'In Progress', 'Pending'] } } },
          { $count: 'n' },
        ],
        times: [
          {
            $group: {
              _id: null,
              avgResolution: {
                $avg: { $cond: [{ $ne: ['$resolvedAt', null] }, { $subtract: ['$resolvedAt', '$createdAt'] }, null] },
              },
              avgFirstResponse: {
                $avg: {
                  $cond: [{ $ne: ['$firstResponseAt', null] }, { $subtract: ['$firstResponseAt', '$createdAt'] }, null],
                },
              },
              avgRating: { $avg: '$feedback.rating' },
              ratedCount: { $sum: { $cond: [{ $gt: ['$feedback.rating', 0] }, 1, 0] } },
            },
          },
        ],
        agents: [
          { $match: { assignedTo: { $ne: null } } },
          {
            $group: {
              _id: '$assignedTo',
              assigned: { $sum: 1 },
              resolved: { $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0] } },
              open: { $sum: { $cond: [{ $in: ['$status', ['Open', 'In Progress', 'Pending']] }, 1, 0] } },
              avgResolution: {
                $avg: { $cond: [{ $ne: ['$resolvedAt', null] }, { $subtract: ['$resolvedAt', '$createdAt'] }, null] },
              },
              avgRating: { $avg: '$feedback.rating' },
            },
          },
        ],
      },
    },
  ]);

  const trendRaw = await Ticket.aggregate([
    { $match: trendMatch },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  facets.byStatus.forEach((r) => { byStatus[r._id] = r.count; });
  const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
  facets.byPriority.forEach((r) => { byPriority[r._id] = r.count; });
  const times = facets.times[0] || {};

  // Include every active agent, even ones with no tickets yet.
  const staff = await User.find({ role: { $in: ['agent', 'admin'] } }).select('name role isActive');
  const perfById = new Map(facets.agents.map((a) => [String(a._id), a]));
  const agentPerformance = staff
    .filter((u) => perfById.has(String(u._id)) || (u.role === 'agent' && u.isActive))
    .map((u) => {
      const p = perfById.get(String(u._id)) || {};
      return {
        agentId: String(u._id),
        name: u.name,
        assigned: p.assigned || 0,
        resolved: p.resolved || 0,
        open: p.open || 0,
        avgResolutionHours: p.avgResolution != null ? round1(p.avgResolution / HOUR) : null,
        avgRating: p.avgRating != null ? round1(p.avgRating) : null,
      };
    })
    .sort((a, b) => b.resolved - a.resolved || b.assigned - a.assigned);

  // Fill missing days with 0 so the chart has a continuous line.
  const trendMap = new Map(trendRaw.map((t) => [t._id, t.count]));
  const trend = [];
  const end = to || new Date();
  for (let d = new Date(trendMatch.createdAt.$gte); d <= end; d = new Date(d.getTime() + 24 * HOUR)) {
    const key = d.toISOString().slice(0, 10);
    trend.push({ date: key, count: trendMap.get(key) || 0 });
  }

  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  res.json({
    range: { from: from ? req.query.from : null, to: to ? req.query.to : null },
    totals: {
      total,
      open: byStatus.Open + byStatus['In Progress'] + byStatus.Pending,
      resolved: byStatus.Resolved,
      closed: byStatus.Closed,
      unassigned: facets.unassigned[0] ? facets.unassigned[0].n : 0,
    },
    byStatus,
    byPriority,
    byCategory: facets.byCategory,
    avgResolutionHours: times.avgResolution != null ? round1(times.avgResolution / HOUR) : null,
    avgFirstResponseHours: times.avgFirstResponse != null ? round1(times.avgFirstResponse / HOUR) : null,
    avgRating: times.avgRating != null ? round1(times.avgRating) : null,
    ratedCount: times.ratedCount || 0,
    agentPerformance,
    trend,
  });
});

module.exports = { getReports };
