import { createTransaction } from './transaction.js';

/**
 * In-memory transaction storage.
 *
 * TASKS.md explicitly calls for in-memory storage (no database), so this module
 * owns the single source of truth: a plain array, newest-last. Every read path
 * in the app goes through `list()` or `findById()` so the query semantics live
 * in exactly one place.
 */
const transactions = [];

/**
 * @param {object} input validated transaction input
 * @returns {object} the stored transaction
 */
export function create(input) {
  const transaction = createTransaction(input);
  transactions.push(transaction);
  return transaction;
}

/**
 * @param {string} id
 * @returns {object|undefined}
 */
export function findById(id) {
  return transactions.find((transaction) => transaction.id === id);
}

/**
 * @returns {object[]} every transaction, oldest first
 */
export function all() {
  return [...transactions];
}

/**
 * @param {string} accountId
 * @returns {boolean} true when any transaction references the account on either side
 */
export function accountExists(accountId) {
  return transactions.some(
    (transaction) => transaction.fromAccount === accountId || transaction.toAccount === accountId,
  );
}

/**
 * @param {string} accountId
 * @returns {object[]} every transaction touching the account, oldest first
 */
export function findByAccount(accountId) {
  return transactions.filter(
    (transaction) => transaction.fromAccount === accountId || transaction.toAccount === accountId,
  );
}

/**
 * Applies the Task 3 filters. Filters combine with AND; an omitted filter is
 * not applied at all.
 *
 * @param {{accountId?: string, type?: string, from?: Date, to?: Date}} [filters]
 * @returns {object[]} matching transactions, oldest first
 */
export function list(filters = {}) {
  const { accountId, type, from, to } = filters;

  return transactions.filter((transaction) => {
    if (accountId && transaction.fromAccount !== accountId && transaction.toAccount !== accountId) {
      return false;
    }

    if (type && transaction.type !== type) {
      return false;
    }

    if (from || to) {
      const occurredAt = new Date(transaction.timestamp).getTime();
      if (from && occurredAt < from.getTime()) return false;
      if (to && occurredAt > to.getTime()) return false;
    }

    return true;
  });
}

/** Empties the store. Used by the test suite to isolate cases. */
export function reset() {
  transactions.length = 0;
}
