// server/src/controllers/reservationController.js
const reservationService = require('../services/reservationService');

async function checkAvailability(req, res) {
  try {
    const result = await reservationService.checkAvailability(req.body);
    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('checkAvailability error:', err);
    res.status(500).json({ message: 'Failed to check table availability' });
  }
}

async function createReservation(req, res) {
  try {
    const { reservation, isDuplicate } = await reservationService.createReservation(req.body);
    res.status(isDuplicate ? 200 : 201).json(reservation);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('createReservation error:', err);
    res.status(500).json({ message: 'Failed to create reservation' });
  }
}

async function listReservations(req, res) {
  try {
    const rows = await reservationService.listReservations();
    res.json(rows);
  } catch (err) {
    console.error('listReservations error:', err);
    res.status(500).json({ message: 'Failed to load reservations' });
  }
}

async function getReservationByRef(req, res) {
  try {
    const result = await reservationService.getReservationByRef(
      req.params.ref,
      req.query.phone,
      req.headers.authorization || ''
    );
    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('getReservationByRef error:', err);
    res.status(500).json({ message: 'Failed to look up reservation' });
  }
}

async function checkInReservation(req, res) {
  try {
    const result = await reservationService.checkInReservation(req.body.code, req.user);
    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('checkInReservation error:', err);
    res.status(500).json({ message: 'Failed to check in guest' });
  }
}

async function cancelReservation(req, res) {
  try {
    const result = await reservationService.cancelReservation(
      req.params.id,
      req.body,
      req.headers.authorization || ''
    );
    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('cancelReservation error:', err);
    res.status(500).json({ message: 'Failed to cancel reservation' });
  }
}

module.exports = {
  checkAvailability,
  createReservation,
  listReservations,
  getReservationByRef,
  checkInReservation,
  cancelReservation,
};
