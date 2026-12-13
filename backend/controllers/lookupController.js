// Generic CRUD for simple admin-managed lists (categories, departments).
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { requireFields, assertObjectId, pick } = require('../utils/validate');

function makeLookupController(Model, { plural, singular, fields }) {
  return {
    list: asyncHandler(async (req, res) => {
      const filter = req.query.active === 'true' ? { isActive: true } : {};
      const items = await Model.find(filter).sort({ name: 1 });
      res.json({ [plural]: items });
    }),

    create: asyncHandler(async (req, res) => {
      requireFields(req.body, ['name']);
      const item = await Model.create(pick(req.body, fields));
      res.status(201).json({ [singular]: item });
    }),

    update: asyncHandler(async (req, res) => {
      assertObjectId(req.params.id);
      const item = await Model.findByIdAndUpdate(req.params.id, pick(req.body, fields), {
        new: true,
        runValidators: true,
      });
      if (!item) throw ApiError.notFound(`${singular} not found`);
      res.json({ [singular]: item });
    }),
  };
}

module.exports = makeLookupController;
