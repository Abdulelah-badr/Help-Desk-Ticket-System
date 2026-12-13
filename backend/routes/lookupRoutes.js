const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const makeLookupController = require('../controllers/lookupController');
const Category = require('../models/Category');
const Department = require('../models/Department');

function lookupRouter(Model, opts) {
  const router = express.Router();
  const c = makeLookupController(Model, opts);
  router.use(authenticate);
  router.get('/', c.list);
  router.post('/', requireRole('admin'), c.create);
  router.patch('/:id', requireRole('admin'), c.update);
  return router;
}

module.exports = {
  categoryRoutes: lookupRouter(Category, {
    plural: 'categories', singular: 'category', fields: ['name', 'description', 'isActive'],
  }),
  departmentRoutes: lookupRouter(Department, {
    plural: 'departments', singular: 'department', fields: ['name', 'isActive'],
  }),
};
