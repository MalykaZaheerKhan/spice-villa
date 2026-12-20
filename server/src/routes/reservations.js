// server/src/routes/reservations.js
const express = require('express');
const { z } = require('zod');
const {
  checkAvailability,
  createReservation,
  listReservations,
  getReservationByRef,
  checkInReservation,
  cancelReservation,
} = require('../controllers/reservationController');
const { authenticate } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { publicWriteLimiter } = require('../middleware/rateLimit');
const {
  idParamSchema,
  refParamSchema,
  phone11Schema,
  areaSchema,
  isValidCalendarDate,
  isValidTime,
} = require('../utils/validators');

const checkAvailabilitySchema = z.object({
  area: areaSchema,
  date: z
    .string()
    .trim()
    .refine(isValidCalendarDate, 'Please enter a valid date in YYYY-MM-DD format'),
  start_time: z
    .string()
    .trim()
    .refine(isValidTime, 'Please enter a valid start time in HH:MM format'),
  duration_hours: z.coerce
    .number({ invalid_type_error: 'Duration must be a number' })
    .min(1, 'Duration must be at least 1 hour')
    .max(3, 'Duration cannot exceed 3 hours')
    .optional()
    .default(2),
  guest_count: z.coerce
    .number({ invalid_type_error: 'Guest count must be a number' })
    .int('Guest count must be a whole number')
    .min(1, 'Guest count must be at least 1')
    .max(12, 'Party size must be between 1 and 12'),
});

const createReservationSchema = checkAvailabilitySchema.extend({
  submission_token: z.string().trim().min(8).max(64).optional(),
  guest_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
  guest_phone: phone11Schema,
  guest_email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .max(120, 'Email cannot exceed 120 characters')
    .optional()
    .or(z.literal('')),
});

const checkInSchema = z.object({
  code: z.string().trim().min(1, 'Booking reference or QR token is required').max(64),
});

const cancelReservationSchema = z.object({
  reason: z.string().trim().max(200).optional(),
  cancel_reason: z.string().trim().max(200).optional(),
  booking_ref: z.string().trim().max(20).optional(),
  guest_phone: z.string().trim().optional(),
});

const router = express.Router();

router.post('/check', publicWriteLimiter, validate(checkAvailabilitySchema), checkAvailability);
router.post('/', publicWriteLimiter, validate(createReservationSchema), createReservation);
router.get('/', authenticate, requireRole('admin', 'receptionist'), listReservations);
router.get('/:ref', validate(refParamSchema, 'params'), getReservationByRef);
router.post(
  '/checkin',
  authenticate,
  requireRole('admin', 'receptionist'),
  validate(checkInSchema),
  checkInReservation
);
router.patch(
  '/:id/cancel',
  publicWriteLimiter,
  validate(idParamSchema, 'params'),
  validate(cancelReservationSchema),
  cancelReservation
);

module.exports = router;
