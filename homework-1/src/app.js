import express from 'express';

import accountsRouter from './routes/accounts.js';
import transactionsRouter from './routes/transactions.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/**
 * Builds the Express application.
 *
 * The app is created without calling `listen()` so the test suite can bind it to
 * an ephemeral port, and so the server bootstrap stays in `index.js`.
 *
 * @returns {import('express').Express}
 */
export function createApp() {
  const app = express();

  app.use(express.json({ limit: '100kb' }));

  // Liveness probe — also the quickest way to confirm the server is up.
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  app.use('/transactions', transactionsRouter);
  app.use('/accounts', accountsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
