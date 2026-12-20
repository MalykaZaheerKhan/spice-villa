// server/src/services/billingService.js
const pool = require('../config/db');

function makeHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function listBills() {
  const { rows } = await pool.query(
    `SELECT b.*, ds.table_id, ds.session_type, ds.guest_count, t.table_code, r.booking_ref, r.guest_name
     FROM bills b
     JOIN dining_sessions ds ON b.session_id = ds.session_id
     JOIN restaurant_tables t ON ds.table_id = t.table_id
     LEFT JOIN reservations r ON ds.reservation_id = r.reservation_id
     ORDER BY b.created_at DESC
     LIMIT 100`
  );
  return rows;
}

async function generateBill(sessionId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: sessionRows } = await client.query(
      `SELECT ds.*, r.deposit_amount
       FROM dining_sessions ds
       LEFT JOIN reservations r ON ds.reservation_id = r.reservation_id
       WHERE ds.session_id = $1`,
      [sessionId]
    );
    const session = sessionRows[0];
    if (!session) {
      throw makeHttpError(404, 'Dining session not found');
    }

    const { rows: sumRows } = await client.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS subtotal
       FROM orders
       WHERE session_id = $1 AND payment_status != 'Cancelled'`,
      [sessionId]
    );

    const subtotal = Number(sumRows[0].subtotal);
    const depositDeducted = session.reservation_id ? Number(session.deposit_amount || 1000) : 0;
    const amountDue = Math.max(0, subtotal - depositDeducted);

    const { rows: existingBillRows } = await client.query(
      'SELECT status FROM bills WHERE session_id = $1 FOR UPDATE',
      [sessionId]
    );
    if (existingBillRows[0]?.status === 'Paid') {
      throw makeHttpError(409, 'Bill for this session has already been paid');
    }

    const { rows: billRows } = await client.query(
      `INSERT INTO bills (session_id, subtotal, deposit_deducted, amount_due, status)
       VALUES ($1, $2, $3, $4, 'Open')
       ON CONFLICT (session_id) DO UPDATE
         SET subtotal = EXCLUDED.subtotal,
             deposit_deducted = EXCLUDED.deposit_deducted,
             amount_due = EXCLUDED.amount_due
       RETURNING *`,
      [sessionId, subtotal, depositDeducted, amountDue]
    );

    await client.query(
      "UPDATE dining_sessions SET status = 'BillPending' WHERE session_id = $1",
      [sessionId]
    );

    await client.query('COMMIT');
    return billRows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      throw makeHttpError(409, 'Payment has already been recorded for this bill.');
    }
    throw err;
  } finally {
    client.release();
  }
}

async function payBill(billId, method = 'Cash', user = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: billRows } = await client.query(
      'SELECT * FROM bills WHERE bill_id = $1 FOR UPDATE',
      [billId]
    );
    const bill = billRows[0];
    if (!bill || bill.status === 'Paid') {
      throw makeHttpError(400, 'Open bill not found');
    }

    await client.query(
      "UPDATE bills SET status = 'Paid', closed_at = NOW() WHERE bill_id = $1",
      [billId]
    );

    await client.query(
      "UPDATE orders SET payment_status = 'Paid' WHERE session_id = $1 AND payment_status = 'Unpaid'",
      [bill.session_id]
    );

    if (Number(bill.amount_due) > 0) {
      await client.query(
        `INSERT INTO payment_transactions (transaction_type, bill_id, method, amount, status, recorded_by)
         VALUES ('Payment', $1, $2, $3, 'Successful', $4)`,
        [billId, method, bill.amount_due, user?.user_id || null]
      );
    }

    const { rows: sessionRows } = await client.query(
      `UPDATE dining_sessions
       SET status = 'Completed', end_time = NOW()
       WHERE session_id = $1
       RETURNING table_id, reservation_id`,
      [bill.session_id]
    );

    const session = sessionRows[0];
    if (session?.reservation_id) {
      await client.query(
        "UPDATE reservations SET status = 'Completed' WHERE reservation_id = $1",
        [session.reservation_id]
      );
    }

    if (session?.table_id) {
      await client.query(
        "UPDATE restaurant_tables SET status = 'Cleaning' WHERE table_id = $1",
        [session.table_id]
      );
    }

    await client.query('COMMIT');
    return { bill_id: Number(billId), status: 'Paid', table_status: 'Cleaning' };
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      throw makeHttpError(409, 'Payment has already been recorded for this bill.');
    }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { listBills, generateBill, payBill };
