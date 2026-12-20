// server/src/utils/bookingRef.js
const crypto = require('crypto');

function generateBookingRef() {
  return `SV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function generateQrToken() {
  return crypto.randomBytes(16).toString('hex');
}

module.exports = { generateBookingRef, generateQrToken };
