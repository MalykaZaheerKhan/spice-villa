// server/src/routes/orders.js
const express = require('express');
const { createOrder, listOrders, updateOrderPayment } = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.post('/', createOrder);
router.get('/', authenticate, authorize('admin', 'receptionist'), listOrders);
router.patch('/:id/payment', authenticate, authorize('admin', 'receptionist'), updateOrderPayment);
module.exports = router;