// server/src/controllers/reservationController.js
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Public: Check available tables for area, date, start_time, duration_hours, guest_count
async function checkAvailability(req, res) {
  const { area, date, start_time, duration_hours = 2, guest_count } = req.body;

  if (!area || !date || !start_time || !guest_count) {
    return res.status(400).json({ message: 'Area, date, time, and guest count are required' });
  }

  const start = new Date(`${date}T${start_time}:00+05:00`);
  if (Number.isNaN(start.getTime())) {
    return res.status(400).json({ message: 'Invalid date or start time' });
  }
  const hours = Math.min(3, Math.max(1, Number(duration_hours)));
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);

  // Enforce 30-minute lead time
  if (start.getTime() < Date.now() + 30 * 60 * 1000) {
    return res.status(400).json({ message: 'Reservations must be booked at least 30 minutes in advance' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT t.table_id, t.table_code, t.capacity, a.area_name
       FROM restaurant_tables t
       JOIN dining_areas a ON t.area_id = a.area_id
       WHERE LOWER(a.area_name) = LOWER($1)
         AND t.capacity >= $2
         AND t.status != 'Blocked'
         AND NOT EXISTS (
           SELECT 1 FROM reservations r
           WHERE r.table_id = t.table_id
             AND r.status IN ('Held', 'Confirmed', 'Arrived', 'Seated')
             AND tstzrange(r.start_time, r.end_time + INTERVAL '15 minutes') &&
                 tstzrange($3::timestamptz, $4::timestamptz + INTERVAL '15 minutes')
         )
       ORDER BY t.capacity ASC, t.table_code ASC`,
      [area, Number(guest_count), start.toISOString(), end.toISOString()]
    );

    res.json({
      available: rows.length > 0,
      tables: rows,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
    });
  } catch (err) {
    console.error('checkAvailability error:', err);
    res.status(500).json({ message: 'Failed to check table availability' });
  }
}

// Public: Confirm reservation with Rs. 1,000 deposit & QR token
async function createReservation(req, res) {
  const {
    guest_name,
    guest_phone,
    guest_email,
    area,
    date,
    start_time,
    duration_hours = 2,
    guest_count,
  } = req.body;

  if (!guest_name || !guest_phone || !area || !date || !start_time || !guest_count) {
    return res.status(400).json({ message: 'All booking fields are required' });
  }

  const start = new Date(`${date}T${start_time}:00+05:00`);
  if (Number.isNaN(start.getTime())) {
    return res.status(400).json({ message: 'Invalid date or start time' });
  }
  const hours = Math.min(3, Math.max(1, Number(duration_hours)));
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);

  if (start.getTime() < Date.now() + 30 * 60 * 1000) {
    return res.status(400).json({ message: 'Reservations must be at least 30 minutes in advance' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Pick smallest fitting available table and lock it (respecting 15-min cleaning buffer)
    const { rows: tables } = await client.query(
      `SELECT t.table_id, t.table_code, t.area_id
       FROM restaurant_tables t
       JOIN dining_areas a ON t.area_id = a.area_id
       WHERE LOWER(a.area_name) = LOWER($1)
         AND t.capacity >= $2
         AND t.status != 'Blocked'
         AND NOT EXISTS (
           SELECT 1 FROM reservations r
           WHERE r.table_id = t.table_id
             AND r.status IN ('Held', 'Confirmed', 'Arrived', 'Seated')
             AND tstzrange(r.start_time, r.end_time + INTERVAL '15 minutes') &&
                 tstzrange($3::timestamptz, $4::timestamptz + INTERVAL '15 minutes')
         )
       ORDER BY t.capacity ASC, t.table_code ASC
       LIMIT 1
       FOR UPDATE OF t`,
      [area, Number(guest_count), start.toISOString(), end.toISOString()]
    );

    if (!tables[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'No tables available for the selected slot' });
    }

    const chosen = tables[0];
    const bookingRef = 'SV-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const qrToken = crypto.randomBytes(16).toString('hex');

    const { rows: resRows } = await client.query(
      `INSERT INTO reservations
         (booking_ref, qr_token, guest_name, guest_phone, guest_email, area_id, table_id, start_time, end_time, guest_count, status, deposit_amount)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'Confirmed', 1000)
       RETURNING reservation_id, booking_ref, qr_token, guest_name, guest_phone, start_time, end_time, guest_count, status, deposit_amount`,
      [
        bookingRef,
        qrToken,
        guest_name.trim(),
        guest_phone.trim(),
        guest_email?.trim() || null,
        chosen.area_id,
        chosen.table_id,
        start.toISOString(),
        end.toISOString(),
        Number(guest_count),
      ]
    );

    const reservation = resRows[0];

    await client.query(
      `INSERT INTO payment_transactions (transaction_type, reservation_id, method, amount, status)
       VALUES ('Deposit', $1, 'Online', 1000, 'Successful')`,
      [reservation.reservation_id]
    );

    await client.query('COMMIT');
    res.status(201).json({ ...reservation, table_code: chosen.table_code, area });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23P01') {
      return res.status(409).json({ message: 'That table was just booked. Please try again.' });
    }
    console.error('createReservation error:', err);
    res.status(500).json({ message: 'Failed to create reservation' });
  } finally {
    client.release();
  }
}

// Staff: List reservations
async function listReservations(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT r.*, t.table_code, a.area_name
       FROM reservations r
       LEFT JOIN restaurant_tables t ON r.table_id = t.table_id
       LEFT JOIN dining_areas a ON r.area_id = a.area_id
       ORDER BY r.start_time DESC
       LIMIT 100`
    );
    res.json(rows);
  } catch (err) {
    console.error('listReservations error:', err);
    res.status(500).json({ message: 'Failed to load reservations' });
  }
}

// Public: Find booking by booking_ref (and optional phone verification)
async function getReservationByRef(req, res) {
  const { ref } = req.params;
  const { phone } = req.query;
  try {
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
    const reservation = rows[0];
    if (!reservation) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (phone && reservation.guest_phone.trim() !== String(phone).trim()) {
      return res.status(404).json({ message: 'Booking not found for this phone number' });
    }
    res.json(reservation);
  } catch (err) {
    console.error('getReservationByRef error:', err);
    res.status(500).json({ message: 'Failed to look up reservation' });
  }
}

// Staff: Check-in guest via QR token or booking_ref -> opens dining_session & sets table Occupied
async function checkInReservation(req, res) {
  const { code } = req.body; // qr_token or booking_ref
  if (!code) return res.status(400).json({ message: 'Booking reference or QR token is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT * FROM reservations
       WHERE (qr_token = $1 OR UPPER(booking_ref) = UPPER($1))
         AND status IN ('Confirmed', 'Arrived')
       FOR UPDATE`,
      [code.trim()]
    );

    const reservation = rows[0];
    if (!reservation) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Valid confirmed reservation not found' });
    }

    // Enforce 30-minute arrival window from start_time
    const arrivalDeadline = new Date(reservation.start_time).getTime() + 30 * 60 * 1000;
    if (Date.now() > arrivalDeadline) {
      await client.query(
        "UPDATE reservations SET status = 'No-show' WHERE reservation_id = $1",
        [reservation.reservation_id]
      );
      await client.query('COMMIT');
      return res.status(410).json({
        message: 'Arrival window expired (more than 30 minutes past start time).',
      });
    }

    await client.query(
      "UPDATE reservations SET status = 'Seated' WHERE reservation_id = $1",
      [reservation.reservation_id]
    );

    await client.query(
      "UPDATE restaurant_tables SET status = 'Occupied' WHERE table_id = $1",
      [reservation.table_id]
    );

    const { rows: sessionRows } = await client.query(
      `INSERT INTO dining_sessions (table_id, reservation_id, session_type, guest_count, status, created_by)
       VALUES ($1, $2, 'Reservation', $3, 'Open', $4)
       RETURNING *`,
      [reservation.table_id, reservation.reservation_id, reservation.guest_count, req.user?.user_id || null]
    );

    await client.query('COMMIT');
    res.json({ reservation_id: reservation.reservation_id, session: sessionRows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('checkInReservation error:', err);
    res.status(500).json({ message: 'Failed to check in guest' });
  } finally {
    client.release();
  }
}

// Public / Staff: Cancel reservation with tiered refund calculation
async function cancelReservation(req, res) {
  const { id } = req.params;
  const { reason, cancel_reason, booking_ref, guest_phone } = req.body || {};
  const finalReason = reason || cancel_reason || 'Cancelled by request';

  // Verify either authenticated staff or matching guest booking_ref + phone
  let isStaff = false;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
      if (['admin', 'receptionist'].includes(decoded?.role)) {
        isStaff = true;
      }
    } catch {
      // Fall through to guest verification
    }
  }

  if (!isStaff && (!booking_ref || !guest_phone)) {
    return res.status(401).json({
      message: 'Staff authentication or booking reference and phone number are required to cancel.',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: existingRows } = await client.query(
      `SELECT reservation_id, booking_ref, guest_phone, status
       FROM reservations
       WHERE reservation_id = $1
       FOR UPDATE`,
      [id]
    );
    const existing = existingRows[0];
    if (!existing || !['Held', 'Confirmed'].includes(existing.status)) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Active reservation not found' });
    }

    if (
      !isStaff &&
      (String(existing.booking_ref).toUpperCase() !== String(booking_ref).trim().toUpperCase() ||
        String(existing.guest_phone).trim() !== String(guest_phone).trim())
    ) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Booking reference or phone number does not match.' });
    }

    const { rows } = await client.query(
      `UPDATE reservations
       SET status = 'Cancelled', cancelled_at = NOW(), cancel_reason = $1
       WHERE reservation_id = $2 AND status IN ('Held', 'Confirmed')
       RETURNING reservation_id, booking_ref, status, deposit_amount, created_at, start_time`,
      [finalReason, id]
    );
    const cancelled = rows[0];

    const nowMs = Date.now();
    const createdMs = new Date(cancelled.created_at).getTime();
    const startMs = new Date(cancelled.start_time).getTime();
    const deposit = Number(cancelled.deposit_amount || 1000);
    const halfWayMs = createdMs + (startMs - createdMs) / 2;

    let refundAmount = 0;
    if (nowMs - createdMs <= 60 * 60 * 1000) {
      refundAmount = deposit;
    } else if (nowMs <= halfWayMs) {
      refundAmount = Math.round(deposit * 0.5);
    }

    if (refundAmount > 0) {
      await client.query(
        `INSERT INTO payment_transactions (transaction_type, reservation_id, method, amount, status)
         VALUES ('Refund', $1, 'Online', $2, 'Successful')`,
        [cancelled.reservation_id, refundAmount]
      );
    }

    await client.query('COMMIT');
    res.json({
      reservation_id: cancelled.reservation_id,
      booking_ref: cancelled.booking_ref,
      status: cancelled.status,
      refund_amount: refundAmount,
      message:
        refundAmount > 0
          ? `Reservation cancelled. Refund of Rs. ${refundAmount} initiated.`
          : 'Reservation cancelled. No refund applies for this cancellation window.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('cancelReservation error:', err);
    res.status(500).json({ message: 'Failed to cancel reservation' });
  } finally {
    client.release();
  }
}

module.exports = {
  checkAvailability,
  createReservation,
  listReservations,
  getReservationByRef,
  checkInReservation,
  cancelReservation,
};
