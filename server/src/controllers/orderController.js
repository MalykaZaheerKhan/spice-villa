// server/src/controllers/orderController.js
const jwt = require('jsonwebtoken');
const orderService = require('../services/orderService');
const { env } = require('../config/env');

function extractOptionalUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(header.slice(7), env.JWT_SECRET);
  } catch {
    return null;
  }
}

async function createOrder(req, res) {
  try {
    const user = req.user || extractOptionalUser(req);
    const { order, isDuplicate } = await orderService.createOrder(req.body, user);
    res.status(isDuplicate ? 200 : 201).json(order);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('createOrder error:', err);
    res.status(500).json({ message: 'Failed to place order' });
  }
}

async function listOrders(req, res) {
  try {
    const rows = await orderService.listOrders();
    res.json(rows);
  } catch (err) {
    console.error('listOrders error:', err);
    res.status(500).json({ message: 'Failed to load orders' });
  }
}

async function updateOrderPayment(req, res) {
  try {
    const updated = await orderService.updateOrderPayment(
      req.params.id,
      req.body.payment_status,
      req.body.cancel_reason,
      req.user
    );
    res.json(updated);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('updateOrderPayment error:', err);
    res.status(500).json({ message: 'Failed to update order' });
  }
}

module.exports = { createOrder, listOrders, updateOrderPayment };
