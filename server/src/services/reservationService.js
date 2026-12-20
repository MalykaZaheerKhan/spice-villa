// server/src/services/reservationService.js
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const reservationRepo = require('../repositories/reservationRepository');
const tableRepo = require('../repositories/tableRepository');
const { generateBookingRef, generateQrToken } = require('../utils/bookingRef');
const { generateQrDataUrl } = require('../utils/qr');
const { PHONE_11_REGEX } = require('../utils/validators');
const { env } = require('../config/env');

function makeHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function isStaffHeader(authHeader = '') {
  if (!authHeader.startsWith('Bearer ')) return false;
  try {
    const decoded = jwt.verify(authHeader.slice(7), env.JWT_SECRET);
    return ['admin', 'receptionist'].includes(decoded?.role);
  } catch {
    return false;
  }
}

function parseSlot(date, startTime, durationHours = 2) {
  const start = new Date(`${date}T${startTime}:00+05:00`);
  if (Number.isNaN(start.getTime())) {
    throw makeHttpError(400, 'Invalid date or start time');
  }
  const hours = Number(durationHours);
  if (Number.isNaN(hours) || hours < 1 || hours > 3) {
    throw makeHttpError(400, 'Duration must be between 1 and 3 hours');
  }
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);

  if (start.getTime() < Date.now() + 30 * 60 * 1000) {
    throw makeHttpError(400, 'Reservations must be booked at least 30 minutes in advance');
  }

  return { start, end };
}

async function checkAvailability({ area, date, start_time, duration_hours = 2, guest_count }) {
  const { start, end } = parseSlot(date, start_time, duration_hours);
  const tables = await reservationRepo.findAvailableTables({
    area,
    guestCount: guest_count,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  });

  return {
    available: tables.length > 0,
    tables,
    start_time: start.toISOString(),
    end_time: end.toISOString(),
  };
}

async function createReservation(payload) {
  const {
    submission_token,
    guest_name,
    guest_phone,
    guest_email,
    area,
    date,
    start_time,
    duration_hours = 2,
    guest_count,
  } = payload;

  const { start, end } = parseSlot(date, start_time, duration_hours);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Serialize duplicate reservation submissions by submission_token
    if (submission_token) {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`res:${submission_token}`]);
      const existing = await reservationRepo.findBySubmissionToken(client, submission_token);
      if (existing) {
        await client.query('COMMIT');
        const qrCode = await generateQrDataUrl(existing.qr_token);
        return { reservation: { ...existing, qr_code: qrCode }, isDuplicate: true };
      }
    }

    // Serialize slot allocation within the same dining area & date to avoid race conditions
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `slot:${area.toLowerCase()}:${date}`,
    ]);

    const tables = await reservationRepo.findAvailableTables(
      {
        area,
        guestCount: guest_count,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      },
      client,
      true
    );

    if (!tables[0]) {
      throw makeHttpError(409, 'No tables available for the selected slot');
    }

    const chosen = tables[0];
    const bookingRef = generateBookingRef();
    const qrToken = generateQrToken();

    const reservation = await reservationRepo.createReservationRecord(client, {
      submission_token: submission_token || null,
      booking_ref: bookingRef,
      qr_token: qrToken,
      guest_name: guest_name.trim(),
      guest_phone: guest_phone.trim(),
      guest_email: guest_email?.trim() || null,
      area_id: chosen.area_id,
      table_id: chosen.table_id,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      guest_count: Number(guest_count),
    });

    await reservationRepo.insertDepositTransaction(client, reservation.reservation_id, 1000);
    await client.query('COMMIT');

    const qrCode = await generateQrDataUrl(reservation.qr_token);
    return {
      reservation: {
        ...reservation,
        table_code: chosen.table_code,
        area,
        qr_code: qrCode,
      },
      isDuplicate: false,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505' && submission_token) {
      const existing = await reservationRepo.findBySubmissionToken(pool, submission_token);
      if (existing) {
        const qrCode = await generateQrDataUrl(existing.qr_token);
        return { reservation: { ...existing, qr_code: qrCode }, isDuplicate: true };
      }
    }
    if (err.code === '23P01') {
      throw makeHttpError(409, 'That table was just booked. Please try again.');
    }
    throw err;
  } finally {
    client.release();
  }
}

async function listReservations() {
  return reservationRepo.findAllReservations();
}

async function getReservationByRef(ref, phone, authHeader = '') {
  const isStaff = isStaffHeader(authHeader);

  if (!isStaff) {
    const trimmedPhone = String(phone || '').trim();
    if (!trimmedPhone) {
      throw makeHttpError(
        400,
        'Phone number is required to look up your reservation.'
      );
    }
    if (!PHONE_11_REGEX.test(trimmedPhone)) {
      throw makeHttpError(
        400,
        'Phone number must be exactly 11 numeric digits (numbers only, no spaces or dashes).'
      );
    }
  }

  const reservation = await reservationRepo.findByRef(ref);
  if (!reservation) {
    throw makeHttpError(404, 'Booking not found');
  }
  if (!isStaff && reservation.guest_phone.trim() !== String(phone).trim()) {
    throw makeHttpError(404, 'Booking not found for this phone number');
  }
  const qrCode = await generateQrDataUrl(reservation.qr_token || reservation.booking_ref);
  return { ...reservation, qr_code: qrCode };
}

async function checkInReservation(code, user = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const reservation = await reservationRepo.findConfirmedForCheckIn(client, code);
    if (!reservation) {
      throw makeHttpError(404, 'Valid confirmed reservation not found');
    }

    const arrivalDeadline = new Date(reservation.start_time).getTime() + 30 * 60 * 1000;
    if (Date.now() > arrivalDeadline) {
      await reservationRepo.markStatus(client, reservation.reservation_id, 'No-show');
      await client.query('COMMIT');
      throw makeHttpError(410, 'Arrival window expired (more than 30 minutes past start time).');
    }

    const table = await tableRepo.findTableForUpdate(client, reservation.table_id);
    if (!table || ['Occupied', 'Blocked'].includes(table.status)) {
      throw makeHttpError(409, 'Assigned table is currently unavailable for check-in.');
    }

    const activeSession = await tableRepo.findActiveSession(reservation.table_id, client);
    if (activeSession) {
      throw makeHttpError(409, 'Assigned table already has an active dining session.');
    }

    await reservationRepo.markStatus(client, reservation.reservation_id, 'Seated');
    await tableRepo.updateTableStatus(reservation.table_id, 'Occupied', client);

    const session = await reservationRepo.createReservationSession(client, {
      tableId: reservation.table_id,
      reservationId: reservation.reservation_id,
      guestCount: reservation.guest_count,
      userId: user?.user_id || null,
    });

    await client.query('COMMIT');
    return { reservation_id: reservation.reservation_id, session };
  } catch (err) {
    if (!err.statusCode || err.statusCode !== 410) {
      await client.query('ROLLBACK');
    }
    throw err;
  } finally {
    client.release();
  }
}

async function cancelReservation(id, body, authHeader) {
  const { reason, cancel_reason, booking_ref, guest_phone } = body || {};
  const finalReason = (reason || cancel_reason || '').trim() || 'Cancelled by request';
  const isStaff = isStaffHeader(authHeader);

  if (!isStaff) {
    if (!booking_ref || !guest_phone) {
      throw makeHttpError(
        401,
        'Staff authentication or booking reference and phone number are required to cancel.'
      );
    }
    if (!PHONE_11_REGEX.test(String(guest_phone).trim())) {
      throw makeHttpError(
        400,
        'Phone number must be exactly 11 numeric digits (numbers only, no spaces or dashes).'
      );
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await reservationRepo.findByIdForUpdate(client, id);
    if (!existing || !['Held', 'Confirmed'].includes(existing.status)) {
      throw makeHttpError(404, 'Active reservation not found');
    }

    if (
      !isStaff &&
      (String(existing.booking_ref).toUpperCase() !== String(booking_ref).trim().toUpperCase() ||
        String(existing.guest_phone).trim() !== String(guest_phone).trim())
    ) {
      throw makeHttpError(403, 'Booking reference or phone number does not match.');
    }

    const cancelled = await reservationRepo.markCancelled(client, id, finalReason);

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
      await reservationRepo.insertRefundTransaction(client, cancelled.reservation_id, refundAmount);
    }

    await client.query('COMMIT');
    return {
      reservation_id: cancelled.reservation_id,
      booking_ref: cancelled.booking_ref,
      status: cancelled.status,
      refund_amount: refundAmount,
      message:
        refundAmount > 0
          ? `Reservation cancelled. Refund of Rs. ${refundAmount} initiated.`
          : 'Reservation cancelled. No refund applies for this cancellation window.',
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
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
