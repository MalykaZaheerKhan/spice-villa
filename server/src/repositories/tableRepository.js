// server/src/repositories/tableRepository.js
const pool = require('../config/db');

async function findAllTables() {
  const { rows } = await pool.query(
    `SELECT t.table_id, t.table_code, t.capacity, t.status, a.area_name,
            ds.session_id, ds.session_type, ds.guest_count AS active_guests, ds.start_time AS seated_at
     FROM restaurant_tables t
     JOIN dining_areas a ON t.area_id = a.area_id
     LEFT JOIN dining_sessions ds ON ds.table_id = t.table_id AND ds.status IN ('Open', 'BillPending')
     ORDER BY a.area_id, t.table_code`
  );
  return rows;
}

async function findTableForUpdate(client, tableId) {
  const { rows } = await client.query(
    'SELECT * FROM restaurant_tables WHERE table_id = $1 FOR UPDATE',
    [tableId]
  );
  return rows[0] || null;
}

async function findUpcomingReservationClash(client, tableId) {
  const { rows } = await client.query(
    `SELECT reservation_id, booking_ref, start_time
     FROM reservations
     WHERE table_id = $1
       AND status IN ('Held', 'Confirmed', 'Arrived', 'Seated')
       AND tstzrange(start_time - INTERVAL '15 minutes', end_time + INTERVAL '15 minutes') &&
           tstzrange(NOW(), NOW() + INTERVAL '2 hours')
     LIMIT 1`,
    [tableId]
  );
  return rows[0] || null;
}

async function findActiveSession(tableId, client = pool) {
  const { rows } = await client.query(
    `SELECT session_id FROM dining_sessions
     WHERE table_id = $1 AND status IN ('Open', 'BillPending')
     LIMIT 1`,
    [tableId]
  );
  return rows[0] || null;
}

async function updateTableStatus(tableId, status, client = pool) {
  const { rows } = await client.query(
    'UPDATE restaurant_tables SET status = $1 WHERE table_id = $2 RETURNING *',
    [status, tableId]
  );
  return rows[0] || null;
}

async function createWalkInSession(client, { tableId, guestCount, userId }) {
  const { rows } = await client.query(
    `INSERT INTO dining_sessions (table_id, session_type, guest_count, status, created_by)
     VALUES ($1, 'Walk-in', $2, 'Open', $3)
     RETURNING *`,
    [tableId, guestCount, userId || null]
  );
  return rows[0];
}

module.exports = {
  findAllTables,
  findTableForUpdate,
  findUpcomingReservationClash,
  findActiveSession,
  updateTableStatus,
  createWalkInSession,
};
