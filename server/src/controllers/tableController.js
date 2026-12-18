// server/src/controllers/tableController.js
const pool = require('../config/db');

async function listTables(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT t.table_id, t.table_code, t.capacity, t.status, a.area_name,
              ds.session_id, ds.session_type, ds.guest_count AS active_guests, ds.start_time AS seated_at
       FROM restaurant_tables t
       JOIN dining_areas a ON t.area_id = a.area_id
       LEFT JOIN dining_sessions ds ON ds.table_id = t.table_id AND ds.status IN ('Open', 'BillPending')
       ORDER BY a.area_id, t.table_code`
    );
    res.json(rows);
  } catch (err) {
    console.error('listTables error:', err);
    res.status(500).json({ message: 'Failed to load tables' });
  }
}

// Staff: Seat a walk-in party at an Available table
async function seatWalkIn(req, res) {
  const { id } = req.params;
  const { guest_count } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: tableRows } = await client.query(
      'SELECT * FROM restaurant_tables WHERE table_id = $1 FOR UPDATE',
      [id]
    );
    const table = tableRows[0];
    if (!table || table.status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Table is not available for walk-in' });
    }

    const { rows: clashRows } = await client.query(
      `SELECT reservation_id, booking_ref, start_time
       FROM reservations
       WHERE table_id = $1
         AND status IN ('Held', 'Confirmed', 'Arrived', 'Seated')
         AND tstzrange(start_time - INTERVAL '15 minutes', end_time + INTERVAL '15 minutes') &&
             tstzrange(NOW(), NOW() + INTERVAL '2 hours')
       LIMIT 1`,
      [id]
    );
    if (clashRows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: `Table clashes with upcoming reservation ${clashRows[0].booking_ref}.`,
      });
    }

    await client.query(
      "UPDATE restaurant_tables SET status = 'Occupied' WHERE table_id = $1",
      [id]
    );

    const { rows: sessionRows } = await client.query(
      `INSERT INTO dining_sessions (table_id, session_type, guest_count, status, created_by)
       VALUES ($1, 'Walk-in', $2, 'Open', $3)
       RETURNING *`,
      [id, Math.max(1, Number(guest_count) || 2), req.user?.user_id || null]
    );

    await client.query('COMMIT');
    res.status(201).json(sessionRows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('seatWalkIn error:', err);
    res.status(500).json({ message: 'Failed to seat walk-in guests' });
  } finally {
    client.release();
  }
}

// Staff / Admin: Change table status ('Available', 'Cleaning', 'Blocked')
async function updateTableStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;
  const allowed = ['Available', 'Reserved', 'Occupied', 'Cleaning', 'Blocked'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ message: 'Invalid table status' });
  }

  try {
    if (status === 'Available') {
      const { rows: activeSessions } = await pool.query(
        `SELECT session_id FROM dining_sessions
         WHERE table_id = $1 AND status IN ('Open', 'BillPending')
         LIMIT 1`,
        [id]
      );
      if (activeSessions[0]) {
        return res.status(409).json({
          message: 'Cannot mark table Available while a dining session is still open.',
        });
      }
    }

    const { rows } = await pool.query(
      'UPDATE restaurant_tables SET status = $1 WHERE table_id = $2 RETURNING *',
      [status, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Table not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('updateTableStatus error:', err);
    res.status(500).json({ message: 'Failed to update table status' });
  }
}

module.exports = { listTables, seatWalkIn, updateTableStatus };