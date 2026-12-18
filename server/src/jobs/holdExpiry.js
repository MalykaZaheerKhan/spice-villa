// server/src/jobs/holdExpiry.js
const pool = require('../config/db');

function startHoldExpiryJob() {
  setInterval(async () => {
    try {
      await pool.query(
        `UPDATE reservations
         SET status = 'Cancelled',
             cancelled_at = NOW(),
             cancel_reason = 'Hold expired'
         WHERE status = 'Held'
           AND hold_expires_at IS NOT NULL
           AND hold_expires_at <= NOW()`
      );
    } catch (err) {
      console.error('holdExpiry job error:', err.message);
    }
  }, 60 * 1000);
}

module.exports = startHoldExpiryJob;