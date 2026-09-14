/**
 * Shared error helpers so every failure response has the same shape.
 */

/**
 * Sends the `{ error, details }` payload TASKS.md specifies for validation
 * failures.
 *
 * @param {import('express').Response} res
 * @param {{field: string, message: string}[]} details
 */
export function sendValidationError(res, details) {
  return res.status(400).json({ error: 'Validation failed', details });
}

/**
 * @param {import('express').Response} res
 * @param {string} message
 */
export function sendNotFound(res, message) {
  return res.status(404).json({ error: 'Not found', message });
}

/** Catch-all for unmatched routes. Registered after every route. */
export function notFoundHandler(req, res) {
  return res.status(404).json({
    error: 'Not found',
    message: `Cannot ${req.method} ${req.path}`,
  });
}

/**
 * Final error handler.
 *
 * A malformed JSON body surfaces here as `entity.parse.failed` from
 * `express.json()`; that is a client mistake, so it becomes a 400 rather than a
 * 500. Anything else is unexpected and is logged before returning a generic 500
 * (no internals leak to the caller).
 */
// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity (4 args).
export function errorHandler(err, req, res, next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Validation failed',
      details: [{ field: 'body', message: 'Request body is not valid JSON' }],
    });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(400).json({
      error: 'Validation failed',
      details: [{ field: 'body', message: 'Request body is too large' }],
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    error: 'Internal server error',
    message: 'An unexpected error occurred while processing the request',
  });
}
