// server/src/jobs/cleaningBuffer.js
const pool = require('../config/db');

function startCleaningBufferJob() {
  setInterval(async () => {
    try {
      await pool.query(
        `UPDATE restaurant_tables t
         SET status = 'Available'
         WHERE t.status = 'Cleaning'
           AND EXISTS (
             SELECT 1
             FROM dining_sessions ds
             JOIN bills b ON b.session_id = ds.session_id
             WHERE ds.table_id = t.table_id
               AND b.status = 'Paid'
               AND b.closed_at + INTERVAL '15 minutes' <= NOW()
           )
           AND NOT EXISTS (
             SELECT 1
             FROM dining_sessions ds2
             WHERE ds2.table_id = t.table_id
               AND ds2.status IN ('Open', 'BillPending')
           )`
      );
    } catch (err) {
      console.error('cleaningBuffer job error:', err.message);
    }
  }, 60 * 1000);
}

module.exports = startCleaningBufferJob;