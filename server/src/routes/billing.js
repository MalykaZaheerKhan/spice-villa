// server/src/routes/billing.js
const express = require('express');
const { z } = require('zod');
const { listBills, generateBill, payBill } = require('../controllers/billingController');
const { authenticate } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../utils/validators');

const generateBillSchema = z.object({
  session_id: z.coerce.number().int('Invalid session ID').positive('session_id is required'),
});

const payBillSchema = z.object({
  method: z
    .enum(['Cash', 'Card', 'Online'], {
      message: 'Invalid payment method',
    })
    .optional()
    .default('Cash'),
});

const router = express.Router();

router.get('/', authenticate, requireRole('admin', 'receptionist'), listBills);
router.post(
  '/generate',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(generateBillSchema),
  generateBill
);
router.post(
  '/:id/pay',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(idParamSchema, 'params'),
  validate(payBillSchema),
  payBill
);

module.exports = router;
