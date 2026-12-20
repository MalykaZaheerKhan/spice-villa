// server/src/utils/validators.js
const { z } = require('zod');

// Phone validation rule: exactly 11 numeric digits, no spaces/dashes/letters/symbols
const PHONE_11_REGEX = /^\d{11}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}$/;

const phone11Schema = z
  .string()
  .trim()
  .regex(PHONE_11_REGEX, 'Phone number must be exactly 11 numeric digits (numbers only, no spaces or dashes)');

const idParamSchema = z.object({
  id: z.coerce.number().int('ID must be a positive integer').positive('ID must be a positive integer'),
});

const refParamSchema = z.object({
  ref: z.string().trim().min(3, 'Booking reference is required').max(20, 'Invalid booking reference'),
});

const areaSchema = z
  .string()
  .trim()
  .refine((val) => ['indoor', 'outdoor'].includes(val.toLowerCase()), {
    message: 'Please select a valid dining area (Indoor or Outdoor)',
  });

function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTime(timeStr) {
  if (!TIME_REGEX.test(timeStr)) return false;
  const [h, m] = timeStr.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

module.exports = {
  PHONE_11_REGEX,
  DATE_REGEX,
  TIME_REGEX,
  phone11Schema,
  idParamSchema,
  refParamSchema,
  areaSchema,
  isValidCalendarDate,
  isValidTime,
};
