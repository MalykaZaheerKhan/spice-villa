// server/src/middleware/errorHandler.js
function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON payload' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request payload is too large' });
  }
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Origin is not allowed by CORS policy' });
  }

  console.error('Unhandled error:', err);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    message: status >= 500 ? 'Internal server error' : err.message || 'Request failed',
  });
}

module.exports = { notFound, errorHandler };
