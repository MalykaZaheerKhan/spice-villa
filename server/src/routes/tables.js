// server/src/routes/tables.js
const express = require('express');
const { listTables, seatWalkIn, updateTableStatus } = require('../controllers/tableController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.get('/', authenticate, authorize('admin', 'receptionist'), listTables);
router.post('/:id/seat', authenticate, authorize('admin', 'receptionist'), seatWalkIn);
router.patch('/:id/status', authenticate, authorize('admin', 'receptionist'), updateTableStatus);
module.exports = router;