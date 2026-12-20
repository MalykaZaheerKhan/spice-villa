// server/src/routes/orders.js
const express = require('express');
const { z } = require('zod');
const { createOrder, listOrders, updateOrderPayment } = require('../controllers/orderController');
const { authenticate } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { publicWriteLimiter } = require('../middleware/rateLimit');
const { idParamSchema, phone11Schema } = require('../utils/validators');

const createOrderSchema = z
  .object({
    submission_token: z.string().trim().min(8).max(64).optional(),
    session_id: z.coerce.number().int().positive().optional().nullable(),
    order_source: z.enum(['Online', 'Dine-in']).optional().default('Online'),
    customer_name: z.string().trim().max(100, 'Customer name is too long').optional().nullable(),
    customer_phone: z.string().trim().optional().nullable(),
    fulfilment_type: z.enum(['Pickup', 'Delivery', 'Dine-in']).optional().default('Pickup'),
    payment_method: z.enum(['Online', 'Cash', 'Card']).optional().default('Online'),
    items: z
      .array(
        z.object({
          id: z.coerce.number().int('Invalid menu item ID').positive('Invalid menu item ID'),
          name: z.string().optional(),
          quantity: z.coerce
            .number({ invalid_type_error: 'Quantity must be a number' })
            .int('Quantity must be a whole number')
            .min(1, 'Quantity must be at least 1')
            .max(100, 'Quantity cannot exceed 100 per item'),
          expected_price: z.coerce.number().finite().positive().optional(),
        })
      )
      .min(1, 'Order must include at least one item')
      .max(50, 'Order cannot contain more than 50 line items'),
  })
  .superRefine((data, ctx) => {
    if (data.order_source === 'Online') {
      if (!data.customer_name || data.customer_name.trim().length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['customer_name'],
          message: 'Customer name is required (at least 2 characters)',
        });
      }
      const phoneCheck = phone11Schema.safeParse(data.customer_phone ?? '');
      if (!phoneCheck.success) {
        ctx.addIssue({
          code: 'custom',
          path: ['customer_phone'],
          message:
            'Phone number must be exactly 11 numeric digits (numbers only, no spaces or dashes)',
        });
      }
      if (data.fulfilment_type === 'Dine-in') {
        ctx.addIssue({
          code: 'custom',
          path: ['fulfilment_type'],
          message: 'Online orders must be Pickup or Delivery',
        });
      }
    } else if (!data.session_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['session_id'],
        message: 'A valid dining session is required for dine-in orders',
      });
    }
  });

const updatePaymentSchema = z
  .object({
    payment_status: z.enum(['Unpaid', 'Paid', 'Cancelled'], {
      message: 'Invalid payment status',
    }),
    cancel_reason: z
      .string()
      .trim()
      .max(200, 'Cancellation reason cannot exceed 200 characters')
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.payment_status === 'Cancelled' && (!data.cancel_reason || !data.cancel_reason.trim())) {
      ctx.addIssue({
        code: 'custom',
        path: ['cancel_reason'],
        message: 'Cancellation reason is required when cancelling an order',
      });
    }
  });

const router = express.Router();

router.post('/', publicWriteLimiter, validate(createOrderSchema), createOrder);
router.get('/', authenticate, requireRole('admin', 'receptionist'), listOrders);
router.patch(
  '/:id/payment',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(idParamSchema, 'params'),
  validate(updatePaymentSchema),
  updateOrderPayment
);

module.exports = router;
