import { Router } from 'express';

import * as store from '../models/transactionStore.js';
import { isValidAccountNumber } from '../models/transaction.js';
import { sendNotFound, sendValidationError } from '../middleware/errorHandler.js';
import { summarizeAccount } from '../utils/accounting.js';

const router = Router();

/**
 * Resolves `:accountId` into an aggregate, or writes the appropriate error.
 *
 * There is no account registry in an in-memory demo, so an account "exists"
 * only once a transaction references it — an unknown account is a 404.
 *
 * @returns {object|null} the aggregate, or null when a response has already been sent
 */
function resolveAccount(req, res) {
  const { accountId } = req.params;

  if (!isValidAccountNumber(accountId)) {
    sendValidationError(res, [
      {
        field: 'accountId',
        message: 'Account number must match the format ACC-XXXXX (5 alphanumeric characters)',
      },
    ]);
    return null;
  }

  if (!store.accountExists(accountId)) {
    sendNotFound(res, `No transactions found for account '${accountId}'`);
    return null;
  }

  return summarizeAccount(store.findByAccount(accountId), accountId);
}

/**
 * GET /accounts/:accountId/balance — current balance.
 *
 * Balances are reported per currency because no exchange rate is available to
 * combine them. Only `completed` transactions count.
 */
router.get('/:accountId/balance', (req, res) => {
  const aggregate = resolveAccount(req, res);
  if (!aggregate) return undefined;

  return res.status(200).json({
    accountId: aggregate.accountId,
    balances: aggregate.balances,
    completedTransactions: aggregate.completedCount,
    excludedFromBalance: {
      pending: aggregate.pendingCount,
      failed: aggregate.failedCount,
    },
    asOf: new Date().toISOString(),
  });
});

/**
 * GET /accounts/:accountId/summary — Task 4, Option A.
 *
 * `transactionCount` and `lastTransactionAt` cover transactions of every status;
 * the monetary totals count `completed` ones only.
 */
router.get('/:accountId/summary', (req, res) => {
  const aggregate = resolveAccount(req, res);
  if (!aggregate) return undefined;

  return res.status(200).json({
    accountId: aggregate.accountId,
    transactionCount: aggregate.transactionCount,
    completedTransactions: aggregate.completedCount,
    pendingTransactions: aggregate.pendingCount,
    failedTransactions: aggregate.failedCount,
    lastTransactionAt: aggregate.lastTransactionAt,
    currencies: aggregate.currencies,
    totals: aggregate.totals,
  });
});

export default router;
