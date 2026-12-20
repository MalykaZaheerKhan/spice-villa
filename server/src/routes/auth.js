// server/src/routes/auth.js
const express = require('express');
const { z } = require('zod');
const { login, getMe } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please provide a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .refine((val) => val.trim().length > 0, 'Password cannot be only spaces')
    .refine((val) => val.length >= 6, 'Password must be at least 6 characters'),
});

const router = express.Router();

router.post('/login', validate(loginSchema), login);
router.get('/me', authenticate, getMe);

module.exports = router;
