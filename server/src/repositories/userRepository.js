// server/src/repositories/userRepository.js
const pool = require('../config/db');

async function findByEmail(email) {
  const { rows } = await pool.query(
    `SELECT u.user_id, u.full_name, u.email, u.password_hash, u.is_active, r.role_name AS role
     FROM users u
     JOIN roles r ON u.role_id = r.role_id
     WHERE u.email = $1`,
    [email.trim().toLowerCase()]
  );
  return rows[0] || null;
}

module.exports = { findByEmail };
