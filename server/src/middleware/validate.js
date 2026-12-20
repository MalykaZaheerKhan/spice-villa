// server/src/middleware/validate.js
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issues = result.error.issues || result.error.errors || [];
      const firstMessage = issues[0]?.message || 'Validation failed';
      return res.status(400).json({
        message: firstMessage,
        errors: issues.map((issue) => ({
          field: Array.isArray(issue.path) ? issue.path.join('.') : '',
          message: issue.message,
        })),
      });
    }
    req[source] = result.data;
    next();
  };
}

module.exports = validate;
