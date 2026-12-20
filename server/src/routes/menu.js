// server/src/routes/menu.js
const express = require('express');
const { z } = require('zod');
const {
  getMenu,
  getCategories,
  createMenuItem,
  updateMenuItem,
  toggleAvailability,
  deleteMenuItem,
} = require('../controllers/menuController');
const { authenticate } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../utils/validators');

const menuItemSchema = z.object({
  category_id: z.coerce.number().int('Invalid category').positive('Please select a valid category'),
  name: z
    .string()
    .trim()
    .min(2, 'Dish name must be at least 2 characters')
    .max(120, 'Dish name cannot exceed 120 characters'),
  description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional().nullable(),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a valid number' })
    .finite('Price must be a valid number')
    .gt(0, 'Price must be greater than 0')
    .max(1000000, 'Price exceeds allowed limit'),
  image: z.string().trim().max(255, 'Image path cannot exceed 255 characters').optional().nullable(),
  is_available: z.boolean().optional().default(true),
});

const availabilitySchema = z.object({
  is_available: z.boolean({ invalid_type_error: 'Availability must be a boolean' }),
});

const router = express.Router();

router.get('/', getMenu);
router.get('/categories', getCategories);
router.post('/', authenticate, requireRole('admin'), validate(menuItemSchema), createMenuItem);
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(idParamSchema, 'params'),
  validate(menuItemSchema),
  updateMenuItem
);
router.patch(
  '/:id/availability',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(idParamSchema, 'params'),
  validate(availabilitySchema),
  toggleAvailability
);
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(idParamSchema, 'params'),
  deleteMenuItem
);

module.exports = router;
