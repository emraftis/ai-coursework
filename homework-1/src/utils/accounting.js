/**
 * Account aggregation — the single place where money is added up.
 *
 * Both `GET /accounts/:accountId/balance` and `GET /accounts/:accountId/summary`
 * read from `summarizeAccount()`, so the two endpoints can never disagree.
 *
 * Two rules are applied consistently:
 *   1. Only `completed` transactions move money. `pending` and `failed` ones are
 *      counted in `transactionCount` but contribute nothing to the balance.
 *   2. Amounts are accumulated as integer cents. Validation caps input at two
 *      decimal places, so cents are exact and float drift (0.1 + 0.2) is avoided.
 */

/** Converts a validated 2-decimal amount to integer cents. */
function toCents(amount) {
  return Math.round(amount * 100);
}

/** Converts integer cents back to a 2-decimal number. */
function toAmount(cents) {
  return Number((cents / 100).toFixed(2));
}

/** Lazily creates the per-currency accumulator bucket. */
function bucketFor(buckets, currency) {
  if (!buckets.has(currency)) {
    buckets.set(currency, {
      currency,
      creditCents: 0,
      debitCents: 0,
      depositCents: 0,
      withdrawalCents: 0,
      transferInCents: 0,
      transferOutCents: 0,
    });
  }
  return buckets.get(currency);
}

/**
 * Aggregates every transaction touching an account.
 *
 * Balances are reported per currency: the API never sums USD and EUR into a
 * single figure, because no exchange rate is available (and inventing one would
 * silently corrupt the number).
 *
 * @param {object[]} transactions transactions that reference `accountId` on either side
 * @param {string} accountId
 * @returns {{
 *   accountId: string,
 *   transactionCount: number,
 *   completedCount: number,
 *   pendingCount: number,
 *   failedCount: number,
 *   lastTransactionAt: string|null,
 *   currencies: string[],
 *   balances: object[],
 *   totals: object[]
 * }}
 */
export function summarizeAccount(transactions, accountId) {
  const buckets = new Map();
  let completedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let lastTransactionAt = null;

  for (const transaction of transactions) {
    if (transaction.status === 'pending') pendingCount += 1;
    if (transaction.status === 'failed') failedCount += 1;

    // The most recent activity on the account, regardless of status.
    if (lastTransactionAt === null || transaction.timestamp > lastTransactionAt) {
      lastTransactionAt = transaction.timestamp;
    }

    if (transaction.status !== 'completed') continue;
    completedCount += 1;

    const bucket = bucketFor(buckets, transaction.currency);
    const cents = toCents(transaction.amount);
    const isCredit = transaction.toAccount === accountId;
    const isDebit = transaction.fromAccount === accountId;

    if (isCredit) {
      bucket.creditCents += cents;
      if (transaction.type === 'deposit') bucket.depositCents += cents;
      if (transaction.type === 'transfer') bucket.transferInCents += cents;
    }

    if (isDebit) {
      bucket.debitCents += cents;
      if (transaction.type === 'withdrawal') bucket.withdrawalCents += cents;
      if (transaction.type === 'transfer') bucket.transferOutCents += cents;
    }
  }

  const ordered = [...buckets.values()].sort((a, b) => a.currency.localeCompare(b.currency));

  return {
    accountId,
    transactionCount: transactions.length,
    completedCount,
    pendingCount,
    failedCount,
    lastTransactionAt,
    currencies: ordered.map((bucket) => bucket.currency),
    balances: ordered.map((bucket) => ({
      currency: bucket.currency,
      balance: toAmount(bucket.creditCents - bucket.debitCents),
      credits: toAmount(bucket.creditCents),
      debits: toAmount(bucket.debitCents),
    })),
    totals: ordered.map((bucket) => ({
      currency: bucket.currency,
      totalDeposits: toAmount(bucket.depositCents),
      totalWithdrawals: toAmount(bucket.withdrawalCents),
      totalTransfersIn: toAmount(bucket.transferInCents),
      totalTransfersOut: toAmount(bucket.transferOutCents),
      netChange: toAmount(bucket.creditCents - bucket.debitCents),
    })),
  };
}
