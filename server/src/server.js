// server/src/server.js
require('dotenv').config();
const app = require('./app');
const startCleaningBufferJob = require('./jobs/cleaningBuffer');
const startHoldExpiryJob = require('./jobs/holdExpiry');
const startNoShowJob = require('./jobs/noShow');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Spice Villa API running on http://localhost:${PORT}`);
  startCleaningBufferJob();
  startHoldExpiryJob();
  startNoShowJob();
});