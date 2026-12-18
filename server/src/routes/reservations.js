// server/src/routes/reservations.js
const express = require('express');
const {
  checkAvailability,
  createReservation,
  listReservations,
  getReservationByRef,
  checkInReservation,
  cancelReservation,
} = require('../controllers/reservationController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.post('/check', checkAvailability);
router.post('/', createReservation);
router.get('/', authenticate, authorize('admin', 'receptionist'), listReservations);
router.get('/:ref', getReservationByRef);
router.post('/checkin', authenticate, authorize('admin', 'receptionist'), checkInReservation);
router.patch('/:id/cancel', cancelReservation);
module.exports = router;