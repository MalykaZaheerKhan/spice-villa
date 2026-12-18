// server/src/controllers/billingController.js
const pool = require('../config/db');

// List open & recent bills
async function listBills(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT b.*, ds.table_id, ds.session_type, ds.guest_count, t.table_code, r.booking_ref, r.guest_name
       FROM bills b
       JOIN dining_sessions ds ON b.session_id = ds.session_id
       JOIN restaurant_tables t ON ds.table_id = t.table_id
       LEFT JOIN reservations r ON ds.reservation_id = r.reservation_id
       ORDER BY b.created_at DESC
       LIMIT 100`
    );
    res.json(rows);
  } catch (err) {
    console.error('listBills error:', err);
    res.status(500).json({ message: 'Failed to load bills' });
  }
}

// Generate or refresh bill for a dining_session
async function generateBill(req, res) {
  const { session_id } = req.body;
  if (!session_id) return res.status(400).json({ message: 'session_id is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: sessionRows } = await client.query(
      `SELECT ds.*, r.deposit_amount
       FROM dining_sessions ds
       LEFT JOIN reservations r ON ds.reservation_id = r.reservation_id
       WHERE ds.session_id = $1`,
      [session_id]
    );
    const session = sessionRows[0];
    if (!session) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Dining session not found' });
    }

    const { rows: sumRows } = await client.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS subtotal
       FROM orders
       WHERE session_id = $1 AND payment_status != 'Cancelled'`,
      [session_id]
    );

    const subtotal = Number(sumRows[0].subtotal);
    const depositDeducted = session.reservation_id ? Number(session.deposit_amount || 1000) : 0;
    const amountDue = Math.max(0, subtotal - depositDeducted);

    const { rows: existingBillRows } = await client.query(
      'SELECT status FROM bills WHERE session_id = $1 FOR UPDATE',
      [session_id]
    );
    if (existingBillRows[0]?.status === 'Paid') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Bill for this session has already been paid' });
    }

    const { rows: billRows } = await client.query(
      `INSERT INTO bills (session_id, subtotal, deposit_deducted, amount_due, status)
       VALUES ($1, $2, $3, $4, 'Open')
       ON CONFLICT (session_id) DO UPDATE
         SET subtotal = EXCLUDED.subtotal,
             deposit_deducted = EXCLUDED.deposit_deducted,
             amount_due = EXCLUDED.amount_due
       RETURNING *`,
      [session_id, subtotal, depositDeducted, amountDue]
    );

    await client.query(
      "UPDATE dining_sessions SET status = 'BillPending' WHERE session_id = $1",
      [session_id]
    );

    await client.query('COMMIT');
    res.json(billRows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('generateBill error:', err);
    res.status(500).json({ message: 'Failed to generate bill' });
  } finally {
    client.release();
  }
}

// Mark bill Paid -> closes session, completes reservation, moves table to 'Cleaning'
async function payBill(req, res) {
  const { id } = req.params;
  const { method = 'Cash' } = req.body;
  if (!['Cash', 'Card', 'Online'].includes(method)) {
    return res.status(400).json({ message: 'Invalid payment method' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: billRows } = await client.query(
      'SELECT * FROM bills WHERE bill_id = $1 FOR UPDATE',
      [id]
    );
    const bill = billRows[0];
    if (!bill || bill.status === 'Paid') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Open bill not found' });
    }

    await client.query(
      "UPDATE bills SET status = 'Paid', closed_at = NOW() WHERE bill_id = $1",
      [id]
    );

    await client.query(
      "UPDATE orders SET payment_status = 'Paid' WHERE session_id = $1 AND payment_status = 'Unpaid'",
      [bill.session_id]
    );

    if (Number(bill.amount_due) > 0) {
      await client.query(
        `INSERT INTO payment_transactions (transaction_type, bill_id, method, amount, status, recorded_by)
         VALUES ('Payment', $1, $2, $3, 'Successful', $4)`,
        [id, method, bill.amount_due, req.user?.user_id || null]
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
    res.json({ bill_id: Number(id), status: 'Paid', table_status: 'Cleaning' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('payBill error:', err);
    res.status(500).json({ message: 'Failed to record payment' });
  } finally {
    client.release();
  }
}

module.exports = { listBills, generateBill, payBill };