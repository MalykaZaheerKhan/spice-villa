// server/src/routes/tables.js
const express = require('express');
const { z } = require('zod');
const { listTables, seatWalkIn, updateTableStatus } = require('../controllers/tableController');
const { authenticate } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../utils/validators');

const seatWalkInSchema = z.object({
  guest_count: z.coerce
    .number({ invalid_type_error: 'Guest count must be a number' })
    .int('Guest count must be a whole number')
    .min(1, 'Guest count must be at least 1')
    .max(20, 'Guest count cannot exceed 20'),
});

const updateStatusSchema = z.object({
  status: z.enum(['Available', 'Reserved', 'Occupied', 'Cleaning', 'Blocked'], {
    message: 'Invalid table status',
  }),
});

const router = express.Router();

router.get('/', authenticate, requireRole('admin', 'receptionist'), listTables);
router.post(
  '/:id/seat',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(idParamSchema, 'params'),
  validate(seatWalkInSchema),
  seatWalkIn
);
router.patch(
  '/:id/status',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  updateTableStatus
);

module.exports = router;
