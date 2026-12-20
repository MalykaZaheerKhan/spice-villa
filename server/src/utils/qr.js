// server/src/utils/qr.js
const QRCode = require('qrcode');

async function generateQrDataUrl(data) {
  if (!data) return null;
  return QRCode.toDataURL(String(data), {
    width: 180,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}

module.exports = { generateQrDataUrl };
