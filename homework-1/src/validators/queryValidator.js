import { TRANSACTION_TYPES, isValidAccountNumber } from '../models/transaction.js';

/** `YYYY-MM-DD` — a whole calendar day rather than an instant. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a `from`/`to` filter value.
 *
 * A date-only value covers the entire day: `from=2024-01-01` starts at
 * 00:00:00.000Z and `to=2024-01-31` runs through 23:59:59.999Z, so the range is
 * inclusive on both ends. A full ISO 8601 timestamp is used verbatim.
 *
 * @param {string} value
 * @param {'start'|'end'} edge which end of the range this bound represents
 * @returns {Date|null} null when the value cannot be parsed
 */
function parseBoundary(value, edge) {
  if (DATE_ONLY.test(value)) {
    const suffix = edge === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    const parsed = new Date(`${value}${suffix}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Validates the Task 3 query filters on `GET /transactions`.
 *
 * Unrecognised query parameters are ignored, but a *recognised* parameter with a
 * bad value is rejected with 400 rather than silently dropped — a typo'd filter
 * that quietly returns everything is worse than an error.
 *
 * @param {Record<string, unknown>} query
 * @returns {{valid: boolean, details: {field: string, message: string}[], value: object}}
 */
export function validateTransactionQuery(query) {
  const details = [];
  const filters = {};

  if (query.accountId !== undefined) {
    if (!isValidAccountNumber(query.accountId)) {
      details.push({
        field: 'accountId',
        message: 'accountId must match the format ACC-XXXXX (5 alphanumeric characters)',
      });
    } else {
      filters.accountId = query.accountId;
    }
  }

  if (query.type !== undefined) {
    if (!TRANSACTION_TYPES.includes(query.type)) {
      details.push({
        field: 'type',
        message: `type must be one of: ${TRANSACTION_TYPES.join(', ')}`,
      });
    } else {
      filters.type = query.type;
    }
  }

  for (const [field, edge] of [
    ['from', 'start'],
    ['to', 'end'],
  ]) {
    if (query[field] === undefined) continue;

    const parsed = typeof query[field] === 'string' ? parseBoundary(query[field], edge) : null;
    if (parsed === null) {
      details.push({
        field,
        message: `${field} must be a valid date (YYYY-MM-DD) or ISO 8601 datetime`,
      });
    } else {
      filters[field] = parsed;
    }
  }

  if (filters.from && filters.to && filters.from > filters.to) {
    details.push({ field: 'from', message: 'from must be earlier than or equal to to' });
  }

  return { valid: details.length === 0, details, value: filters };
}
