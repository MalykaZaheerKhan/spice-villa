// server/src/repositories/orderRepository.js
const pool = require('../config/db');

async function findOrderForUpdate(client, id) {
  const { rows } = await client.query(
    'SELECT order_id, payment_status, order_source, session_id FROM orders WHERE order_id = $1 FOR UPDATE',
    [id]
  );
  return rows[0] || null;
}

async function findBySubmissionToken(client, submissionToken) {
  const { rows } = await client.query(
    `SELECT o.order_id, o.total_amount, o.payment_status, o.created_at,
            COALESCE(
              json_agg(
                json_build_object(
                  'item_id', oi.item_id,
                  'item_name', oi.item_name,
                  'unit_price', oi.unit_price,
                  'quantity', oi.quantity,
                  'line_total', oi.line_total
                )
              ) FILTER (WHERE oi.order_item_id IS NOT NULL),
              '[]'
            ) AS items
     FROM orders o
     LEFT JOIN order_items oi ON o.order_id = oi.order_id
     WHERE o.submission_token = $1
     GROUP BY o.order_id`,
    [submissionToken]
  );
  return rows[0] || null;
}

async function createOrderRecord(client, data) {
  const { rows } = await client.query(
    `INSERT INTO orders
       (submission_token, user_id, session_id, order_source, customer_name, customer_phone, fulfilment_type, total_amount, payment_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING order_id, total_amount, payment_status, created_at`,
    [
      data.submission_token,
      data.user_id || null,
      data.session_id || null,
      data.order_source,
      data.customer_name || null,
      data.customer_phone || null,
      data.fulfilment_type,
      data.total_amount,
      data.payment_status,
    ]
  );
  return rows[0];
}

async function insertOrderItem(client, orderId, line) {
  await client.query(
    `INSERT INTO order_items (order_id, item_id, item_name, unit_price, quantity, line_total)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [orderId, line.item_id, line.item_name, line.unit_price, line.quantity, line.line_total]
  );
}

async function insertOrderPayment(client, orderId, method, amount) {
  await client.query(
    `INSERT INTO payment_transactions (transaction_type, order_id, method, amount, status)
     VALUES ('Payment', $1, $2, $3, 'Successful')`,
    [orderId, method, amount]
  );
}

async function findAllOrders() {
  const { rows } = await pool.query(
    `SELECT o.order_id,
            o.order_source,
            o.customer_name,
            o.customer_phone,
            o.fulfilment_type,
            o.total_amount,
            o.payment_status,
            o.cancel_reason,
            o.cancelled_at,
            o.cancelled_by,
            u.full_name AS cancelled_by_name,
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
     LEFT JOIN users u ON o.cancelled_by = u.user_id
     GROUP BY o.order_id, t.table_code, u.full_name
     ORDER BY o.created_at DESC
     LIMIT 100`
  );
  return rows;
}

async function updateOrderPaymentStatus(client, id, paymentStatus, cancelReason = null, cancelledBy = null) {
  if (paymentStatus === 'Cancelled') {
    const { rows } = await client.query(
      `UPDATE orders
       SET payment_status = $1,
           cancel_reason = $2,
           cancelled_at = NOW(),
           cancelled_by = $3
       WHERE order_id = $4
       RETURNING order_id, payment_status, cancel_reason, cancelled_at, cancelled_by`,
      [paymentStatus, cancelReason, cancelledBy, id]
    );
    return rows[0] || null;
  }

  const { rows } = await client.query(
    `UPDATE orders
     SET payment_status = $1
     WHERE order_id = $2
     RETURNING order_id, payment_status, cancel_reason, cancelled_at, cancelled_by`,
    [paymentStatus, id]
  );
  return rows[0] || null;
}

module.exports = {
  findBySubmissionToken,
  findOrderForUpdate,
  createOrderRecord,
  insertOrderItem,
  insertOrderPayment,
  findAllOrders,
  updateOrderPaymentStatus,
};
