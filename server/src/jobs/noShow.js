// server/src/jobs/noShow.js
const pool = require('../config/db');

function startNoShowJob() {
  setInterval(async () => {
    try {
      const { rows } = await pool.query(
        `UPDATE reservations
         SET status = 'No-show'
         WHERE status = 'Confirmed'
           AND start_time + INTERVAL '30 minutes' < NOW()
         RETURNING table_id`
      );

      const tableIds = rows.map((r) => r.table_id).filter(Boolean);
      if (tableIds.length > 0) {
        await pool.query(
          `UPDATE restaurant_tables
           SET status = 'Available'
           WHERE table_id = ANY($1::int[])
             AND status = 'Reserved'`,
          [tableIds]
        );
      }
    } catch (err) {
      console.error('noShow job error:', err.message);
    }
  }, 60 * 1000);
}

module.exports = startNoShowJob;
