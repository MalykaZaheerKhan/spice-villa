// server/src/controllers/orderController.js
const crypto = require('crypto');
const pool = require('../config/db');

// Public & Staff: Create an order (Online or Dine-in)
async function createOrder(req, res) {
  const {
    submission_token,
    session_id,
    order_source = 'Online',
    customer_name,
    customer_phone,
    fulfilment_type = 'Pickup',
    payment_method = 'Online',
    items = [],
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Order must include at least one item' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Idempotency check if submission_token is provided
    if (submission_token) {
      const existing = await client.query(
        'SELECT order_id, total_amount, payment_status FROM orders WHERE submission_token = $1',
        [submission_token]
      );
      if (existing.rows[0]) {
        await client.query('COMMIT');
        return res.status(200).json(existing.rows[0]);
      }
    }

    // Fetch live prices & availability from DB
    const itemIds = items.map((i) => Number(i.id));
    const { rows: dbItems } = await client.query(
      'SELECT item_id, item_name, price, is_available FROM menu_items WHERE item_id = ANY($1::int[])',
      [itemIds]
    );

    const dbMap = new Map(dbItems.map((d) => [d.item_id, d]));
    let totalAmount = 0;
    const verifiedLines = [];

    for (const line of items) {
      const dbItem = dbMap.get(Number(line.id));
      if (!dbItem || !dbItem.is_available) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          message: `${line.name || 'An item'} is no longer available. Please refresh your cart.`,
        });
      }
      const qty = Math.max(1, Number(line.quantity) || 1);
      const unitPrice = Number(dbItem.price);
      const lineTotal = unitPrice * qty;
      totalAmount += lineTotal;
      verifiedLines.push({
        item_id: dbItem.item_id,
        item_name: dbItem.item_name,
        unit_price: unitPrice,
        quantity: qty,
        line_total: lineTotal,
      });
    }

    const token = submission_token || crypto.randomBytes(16).toString('hex');
    const paymentStatus = order_source === 'Online' && payment_method === 'Online' ? 'Paid' : 'Unpaid';

    const { rows: orderRows } = await client.query(
      `INSERT INTO orders
         (submission_token, user_id, session_id, order_source, customer_name, customer_phone, fulfilment_type, total_amount, payment_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING order_id, total_amount, payment_status, created_at`,
      [
        token,
        req.user?.user_id || null,
        session_id || null,
        order_source,
        customer_name || null,
        customer_phone || null,
        fulfilment_type,
        totalAmount,
        paymentStatus,
      ]
    );

    const order = orderRows[0];

    for (const line of verifiedLines) {
      await client.query(
        `INSERT INTO order_items (order_id, item_id, item_name, unit_price, quantity, line_total)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.order_id, line.item_id, line.item_name, line.unit_price, line.quantity, line.line_total]
      );
    }

    if (paymentStatus === 'Paid') {
      await client.query(
        `INSERT INTO payment_transactions (transaction_type, order_id, method, amount, status)
         VALUES ('Payment', $1, $2, $3, 'Successful')`,
        [order.order_id, payment_method, totalAmount]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ ...order, items: verifiedLines });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('createOrder error:', err);
    res.status(500).json({ message: 'Failed to place order' });
  } finally {
    client.release();
  }
}

// Staff: List all orders with line items & table info
async function listOrders(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT o.order_id,
              o.order_source,
              o.customer_name,
              o.customer_phone,
              o.fulfilment_type,
              o.total_amount,
              o.payment_status,
              o.created_at,
              t.table_code,
              COALESCE(
                json_agg(
                  json_build_object(
                    'item_name', oi.item_name,
                    'quantity', oi.quantity,
                    'unit_price', oi.unit_price,
                    'line_total', oi.line_total
                  )
                ) FILTER (WHERE oi.order_item_id IS NOT NULL),
                '[]'
              ) AS items
       FROM orders o
       LEFT JOIN dining_sessions ds ON o.session_id = ds.session_id
       LEFT JOIN restaurant_tables t ON ds.table_id = t.table_id
       LEFT JOIN order_items oi ON o.order_id = oi.order_id
       GROUP BY o.order_id, t.table_code
       ORDER BY o.created_at DESC
       LIMIT 100`
    );
    res.json(rows);
  } catch (err) {
    console.error('listOrders error:', err);
    res.status(500).json({ message: 'Failed to load orders' });
  }
}

// Staff: Update payment_status ('Unpaid', 'Paid', 'Cancelled')
async function updateOrderPayment(req, res) {
  const { id } = req.params;
  const { payment_status } = req.body;
  if (!['Unpaid', 'Paid', 'Cancelled'].includes(payment_status)) {
    return res.status(400).json({ message: 'Invalid payment status' });
  }

  try {
    const { rows } = await pool.query(
      'UPDATE orders SET payment_status = $1 WHERE order_id = $2 RETURNING order_id, payment_status',
      [payment_status, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Order not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('updateOrderPayment error:', err);
    res.status(500).json({ message: 'Failed to update order' });
  }
}

module.exports = { createOrder, listOrders, updateOrderPayment };