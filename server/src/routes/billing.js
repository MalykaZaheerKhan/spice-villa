// server/src/routes/billing.js
const express = require('express');
const { listBills, generateBill, payBill } = require('../controllers/billingController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.get('/', authenticate, authorize('admin', 'receptionist'), listBills);
router.post('/generate', authenticate, authorize('admin', 'receptionist'), generateBill);
router.post('/:id/pay', authenticate, authorize('admin', 'receptionist'), payBill);
module.exports = router;