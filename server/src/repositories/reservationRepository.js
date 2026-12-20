// server/src/repositories/reservationRepository.js
const pool = require('../config/db');

async function findBySubmissionToken(client, submissionToken) {
  const { rows } = await client.query(
    `SELECT r.reservation_id, r.booking_ref, r.qr_token, r.guest_name, r.guest_phone,
            r.start_time, r.end_time, r.guest_count, r.status, r.deposit_amount,
            t.table_code, a.area_name AS area
     FROM reservations r
     LEFT JOIN restaurant_tables t ON r.table_id = t.table_id
     LEFT JOIN dining_areas a ON r.area_id = a.area_id
     WHERE r.submission_token = $1`,
    [submissionToken]
  );
  return rows[0] || null;
}

async function findAvailableTables({ area, guestCount, startIso, endIso }, client = pool, lock = false) {
  const sql = `SELECT t.table_id, t.table_code, t.capacity, t.area_id, a.area_name
     FROM restaurant_tables t
     JOIN dining_areas a ON t.area_id = a.area_id
     WHERE LOWER(a.area_name) = LOWER($1)
       AND t.capacity >= $2
       AND t.status != 'Blocked'
       AND NOT (
         t.status = 'Occupied'
         AND tstzrange(NOW(), NOW() + INTERVAL '2 hours') &&
             tstzrange($3::timestamptz, $4::timestamptz + INTERVAL '15 minutes')
       )
       AND NOT EXISTS (
         SELECT 1 FROM reservations r
         WHERE r.table_id = t.table_id
           AND r.status IN ('Held', 'Confirmed', 'Arrived', 'Seated')
           AND tstzrange(r.start_time, r.end_time + INTERVAL '15 minutes') &&
               tstzrange($3::timestamptz, $4::timestamptz + INTERVAL '15 minutes')
       )
     ORDER BY t.capacity ASC, t.table_code ASC
     ${lock ? 'LIMIT 1 FOR UPDATE OF t' : ''}`;

  const { rows } = await client.query(sql, [area, Number(guestCount), startIso, endIso]);
  return rows;
}

async function createReservationRecord(client, data) {
  const { rows } = await client.query(
    `INSERT INTO reservations
       (submission_token, booking_ref, qr_token, guest_name, guest_phone, guest_email, area_id, table_id, start_time, end_time, guest_count, status, deposit_amount)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Confirmed', 1000)
     RETURNING reservation_id, booking_ref, qr_token, guest_name, guest_phone, start_time, end_time, guest_count, status, deposit_amount`,
    [
      data.submission_token || null,
      data.booking_ref,
      data.qr_token,
      data.guest_name,
      data.guest_phone,
      data.guest_email || null,
      data.area_id,
      data.table_id,
      data.start_time,
      data.end_time,
      data.guest_count,
    ]
  );
  return rows[0];
}

async function insertDepositTransaction(client, reservationId, amount = 1000) {
  await client.query(
    `INSERT INTO payment_transactions (transaction_type, reservation_id, method, amount, status)
     VALUES ('Deposit', $1, 'Online', $2, 'Successful')`,
    [reservationId, amount]
  );
}

async function insertRefundTransaction(client, reservationId, amount) {
  await client.query(
    `INSERT INTO payment_transactions (transaction_type, reservation_id, method, amount, status)
     VALUES ('Refund', $1, 'Online', $2, 'Successful')`,
    [reservationId, amount]
  );
}

async function findAllReservations() {
  const { rows } = await pool.query(
    `SELECT r.*, t.table_code, a.area_name
     FROM reservations r
     LEFT JOIN restaurant_tables t ON r.table_id = t.table_id
     LEFT JOIN dining_areas a ON r.area_id = a.area_id
     ORDER BY r.start_time DESC
     LIMIT 100`
  );
  return rows;
}

async function findByRef(ref) {
  const { rows } = await pool.query(
    `SELECT r.reservation_id, r.booking_ref, r.qr_token, r.guest_name, r.guest_phone,
            r.start_time, r.end_time, r.guest_count, r.status, r.deposit_amount,
            t.table_code, a.area_name
     FROM reservations r
     LEFT JOIN restaurant_tables t ON r.table_id = t.table_id
     LEFT JOIN dining_areas a ON r.area_id = a.area_id
     WHERE UPPER(r.booking_ref) = UPPER($1)`,
    [ref.trim()]
  );
  return rows[0] || null;
}

async function findConfirmedForCheckIn(client, code) {
  const { rows } = await client.query(
    `SELECT * FROM reservations
     WHERE (qr_token = $1 OR UPPER(booking_ref) = UPPER($1))
       AND status IN ('Confirmed', 'Arrived')
     FOR UPDATE`,
    [code.trim()]
  );
  return rows[0] || null;
}

async function findByIdForUpdate(client, id) {
  const { rows } = await client.query(
    `SELECT reservation_id, booking_ref, guest_phone, status
     FROM reservations
     WHERE reservation_id = $1
     FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

async function markStatus(client, reservationId, status) {
  await client.query(
    'UPDATE reservations SET status = $1 WHERE reservation_id = $2',
    [status, reservationId]
  );
}

async function markCancelled(client, reservationId, reason) {
  const { rows } = await client.query(
    `UPDATE reservations
     SET status = 'Cancelled', cancelled_at = NOW(), cancel_reason = $1
     WHERE reservation_id = $2 AND status IN ('Held', 'Confirmed')
     RETURNING reservation_id, booking_ref, status, deposit_amount, created_at, start_time`,
    [reason, reservationId]
  );
  return rows[0] || null;
}

async function createReservationSession(client, { tableId, reservationId, guestCount, userId }) {
  const { rows } = await client.query(
    `INSERT INTO dining_sessions (table_id, reservation_id, session_type, guest_count, status, created_by)
     VALUES ($1, $2, 'Reservation', $3, 'Open', $4)
     RETURNING *`,
    [tableId, reservationId, guestCount, userId || null]
  );
  return rows[0];
}

module.exports = {
  findBySubmissionToken,
  findAvailableTables,
  createReservationRecord,
  insertDepositTransaction,
  insertRefundTransaction,
  findAllReservations,
  findByRef,
  findConfirmedForCheckIn,
  findByIdForUpdate,
  markStatus,
  markCancelled,
  createReservationSession,
};
