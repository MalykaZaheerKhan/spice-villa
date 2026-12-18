// server/src/routes/menuRoutes.js
const express = require('express');
const { getMenu, toggleAvailability } = require('../controllers/menuController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.get('/', getMenu);
router.patch('/:id/availability', authenticate, authorize('admin', 'receptionist'), toggleAvailability);
module.exports = router;