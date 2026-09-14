import { randomUUID } from 'node:crypto';

/** Transaction types supported by the API. */
export const TRANSACTION_TYPES = Object.freeze(['deposit', 'withdrawal', 'transfer']);

/** Lifecycle states a transaction can be in. */
export const TRANSACTION_STATUSES = Object.freeze(['pending', 'completed', 'failed']);

/** Status applied when the client does not supply one. */
export const DEFAULT_STATUS = 'completed';

/**
 * Account numbers follow `ACC-XXXXX` where X is alphanumeric.
 * TASKS.md shows exactly five characters (`ACC-12345`), so the length is fixed.
 */
export const ACCOUNT_PATTERN = /^ACC-[A-Za-z0-9]{5}$/;

/**
 * @param {unknown} value
 * @returns {boolean} true when `value` is a well-formed account number.
 */
export function isValidAccountNumber(value) {
  return typeof value === 'string' && ACCOUNT_PATTERN.test(value);
}

/**
 * Builds a persisted transaction from already-validated input.
 *
 * `id` and `timestamp` are always generated server-side — any values the client
 * sent for those fields were stripped by the validator.
 *
 * @param {{fromAccount: string|null, toAccount: string|null, amount: number, currency: string, type: string, status: string}} input
 * @returns {object} the frozen transaction record
 */
export function createTransaction(input) {
  return Object.freeze({
    id: randomUUID(),
    fromAccount: input.fromAccount ?? null,
    toAccount: input.toAccount ?? null,
    amount: input.amount,
    currency: input.currency,
    type: input.type,
    timestamp: new Date().toISOString(),
    status: input.status,
  });
}
