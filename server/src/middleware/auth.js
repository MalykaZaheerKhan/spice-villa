// server/src/middleware/auth.js
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const requireRole = require('./requireRole');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    req.user = jwt.verify(token, env.JWT_SECRET); // { user_id, name, email, role }
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

module.exports = { authenticate, authorize: requireRole, requireRole };
