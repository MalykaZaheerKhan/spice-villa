// server/src/services/orderService.js
const crypto = require('crypto');
const pool = require('../config/db');
const menuRepo = require('../repositories/menuRepository');
const orderRepo = require('../repositories/orderRepository');

function makeHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function createOrder(payload, user = null) {
  const {
    submission_token,
    session_id,
    order_source = 'Online',
    customer_name,
    customer_phone,
    fulfilment_type = 'Pickup',
    payment_method = 'Online',
    items = [],
  } = payload;

  // Prevent public/unauthenticated callers from creating Dine-in orders or attaching to table sessions
  const isStaff = user && ['admin', 'receptionist'].includes(user.role);
  if ((order_source === 'Dine-in' || session_id) && !isStaff) {
    throw makeHttpError(403, 'Staff authentication is required to create dine-in table orders.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (submission_token) {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`order:${submission_token}`]);
      const existing = await orderRepo.findBySubmissionToken(client, submission_token);
      if (existing) {
        await client.query('COMMIT');
        return { order: existing, isDuplicate: true };
      }
    }

    // Merge duplicate item IDs safely while checking expected_price if supplied
    const mergedMap = new Map();
    for (const line of items) {
      const id = Number(line.id);
      const qty = Number(line.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        throw makeHttpError(400, 'Item quantity must be a positive whole number.');
      }
      if (mergedMap.has(id)) {
        const prev = mergedMap.get(id);
        prev.quantity += qty;
        if (prev.quantity > 100) {
          throw makeHttpError(400, 'Quantity cannot exceed 100 per item.');
        }
      } else {
        mergedMap.set(id, {
          id,
          name: line.name,
          quantity: qty,
          expected_price: line.expected_price,
        });
      }
    }

    const itemIds = Array.from(mergedMap.keys());
    const dbItems = await menuRepo.findMenuItemsByIds(itemIds, client);
    const dbMap = new Map(dbItems.map((d) => [d.item_id, d]));

    let totalAmount = 0;
    const verifiedLines = [];

    for (const line of mergedMap.values()) {
      const dbItem = dbMap.get(line.id);
      if (!dbItem) {
        throw makeHttpError(400, `Menu item #${line.id} does not exist. Please refresh your cart.`);
      }
      if (!dbItem.is_available) {
        throw makeHttpError(
          409,
          `${dbItem.item_name} is no longer available. Please review your cart and resubmit.`
        );
      }
      const unitPrice = Number(dbItem.price);
      if (
        line.expected_price !== undefined &&
        Math.abs(Number(line.expected_price) - unitPrice) > 0.009
      ) {
        throw makeHttpError(
          409,
          `Price for ${dbItem.item_name} changed to Rs. ${unitPrice}. Please review your cart and resubmit.`
        );
      }

      const lineTotal = unitPrice * line.quantity;
      totalAmount += lineTotal;
      verifiedLines.push({
        item_id: dbItem.item_id,
        item_name: dbItem.item_name,
        unit_price: unitPrice,
        quantity: line.quantity,
        line_total: lineTotal,
      });
    }

    if (session_id) {
      const { rows: sessionRows } = await client.query(
        `SELECT session_id FROM dining_sessions WHERE session_id = $1 AND status IN ('Open', 'BillPending')`,
        [session_id]
      );
      if (!sessionRows[0]) {
        throw makeHttpError(404, 'Active dining session not found.');
      }
    }

    const token = submission_token || crypto.randomBytes(16).toString('hex');
    const paymentStatus =
      order_source === 'Online' && payment_method === 'Online' ? 'Paid' : 'Unpaid';

    const order = await orderRepo.createOrderRecord(client, {
      submission_token: token,
      user_id: user?.user_id || null,
      session_id: session_id || null,
      order_source,
      customer_name: customer_name ? customer_name.trim() : null,
      customer_phone: customer_phone ? customer_phone.trim() : null,
      fulfilment_type,
      total_amount: totalAmount,
      payment_status: paymentStatus,
    });

    for (const line of verifiedLines) {
      await orderRepo.insertOrderItem(client, order.order_id, line);
    }

    if (paymentStatus === 'Paid') {
      await orderRepo.insertOrderPayment(client, order.order_id, payment_method, totalAmount);
    }

    await client.query('COMMIT');
    return { order: { ...order, items: verifiedLines }, isDuplicate: false };
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505' && submission_token) {
      const existing = await orderRepo.findBySubmissionToken(pool, submission_token);
      if (existing) return { order: existing, isDuplicate: true };
    }
    throw err;
  } finally {
    client.release();
  }
}

async function listOrders() {
  return orderRepo.findAllOrders();
}

async function updateOrderPayment(id, paymentStatus, cancelReason = null, user = null) {
  if (paymentStatus === 'Cancelled' && (!cancelReason || !String(cancelReason).trim())) {
    throw makeHttpError(400, 'Cancellation reason is required');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await orderRepo.findOrderForUpdate(client, id);
    if (!existing) {
      throw makeHttpError(404, 'Order not found');
    }

    if (existing.payment_status === 'Cancelled' && paymentStatus !== 'Cancelled') {
      throw makeHttpError(409, 'Cancelled orders cannot be reopened or marked paid.');
    }
    if (existing.payment_status === 'Paid' && paymentStatus === 'Unpaid') {
      throw makeHttpError(409, 'Paid orders cannot be reverted to Unpaid.');
    }
    if (existing.payment_status === paymentStatus) {
      throw makeHttpError(409, `Order is already marked ${paymentStatus}.`);
    }

    const updated = await orderRepo.updateOrderPaymentStatus(
      client,
      id,
      paymentStatus,
      paymentStatus === 'Cancelled' ? String(cancelReason).trim() : null,
      paymentStatus === 'Cancelled' ? user?.user_id || null : null
    );

    if (paymentStatus === 'Paid') {
      await client.query(
        `INSERT INTO payment_transactions (transaction_type, order_id, method, amount, status, recorded_by)
         SELECT 'Payment', o.order_id, 'Cash', o.total_amount, 'Successful', $2
         FROM orders o
         WHERE o.order_id = $1
         ON CONFLICT DO NOTHING`,
        [id, user?.user_id || null]
      );
    }

    await client.query('COMMIT');
    return updated;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createOrder, listOrders, updateOrderPayment };
