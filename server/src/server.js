// server/src/server.js
const { env, validateEnv } = require('./config/env');
const app = require('./app');
const startCleaningBufferJob = require('./jobs/cleaningBuffer');
const startHoldExpiryJob = require('./jobs/holdExpiry');
const startNoShowJob = require('./jobs/noShow');

validateEnv();

app.listen(env.PORT, () => {
  console.log(`Spice Villa API running on http://localhost:${env.PORT}`);
  startCleaningBufferJob();
  startHoldExpiryJob();
  startNoShowJob();
});
