import { Router } from 'express';

import * as store from '../models/transactionStore.js';
import { sendNotFound, sendValidationError } from '../middleware/errorHandler.js';
import { validateTransaction } from '../validators/transactionValidator.js';
import { validateTransactionQuery } from '../validators/queryValidator.js';

const router = Router();

/**
 * POST /transactions — create a transaction.
 * 201 on success, 400 with `{ error, details }` on any validation failure.
 */
router.post('/', (req, res) => {
  const { valid, details, value } = validateTransaction(req.body);

  if (!valid) {
    return sendValidationError(res, details);
  }

  const transaction = store.create(value);
  return res.status(201).json(transaction);
});

/**
 * GET /transactions — list transactions, optionally filtered (Task 3).
 * Supports ?accountId=, ?type=, ?from=, ?to=, combinable.
 */
router.get('/', (req, res) => {
  const { valid, details, value: filters } = validateTransactionQuery(req.query);

  if (!valid) {
    return sendValidationError(res, details);
  }

  const transactions = store.list(filters);
  return res.status(200).json({ count: transactions.length, transactions });
});

/**
 * GET /transactions/:id — fetch one transaction.
 * 404 when the id is unknown.
 */
router.get('/:id', (req, res) => {
  const transaction = store.findById(req.params.id);

  if (!transaction) {
    return sendNotFound(res, `No transaction found with id '${req.params.id}'`);
  }

  return res.status(200).json(transaction);
});

export default router;
