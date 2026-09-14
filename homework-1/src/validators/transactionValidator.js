import {
  DEFAULT_STATUS,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
  isValidAccountNumber,
} from '../models/transaction.js';
import { SUPPORTED_CURRENCIES, isSupportedCurrency } from '../utils/currencies.js';

/** Maximum decimal places allowed on an amount (Task 2). */
const MAX_DECIMAL_PLACES = 2;

/**
 * Counts decimal places without float round-tripping.
 * Exponential notation (1e-7) is treated as too precise rather than parsed.
 *
 * @param {number} value
 * @returns {number} decimal places, or Infinity for exponential notation
 */
function decimalPlaces(value) {
  const text = String(value);
  if (text.includes('e') || text.includes('E')) return Number.POSITIVE_INFINITY;
  const separator = text.indexOf('.');
  return separator === -1 ? 0 : text.length - separator - 1;
}

/**
 * Which account fields a given transaction type requires.
 * `required` must be present and valid; `forbidden` must be absent (or null).
 */
const ACCOUNT_RULES = {
  deposit: { required: ['toAccount'], forbidden: ['fromAccount'] },
  withdrawal: { required: ['fromAccount'], forbidden: ['toAccount'] },
  transfer: { required: ['fromAccount', 'toAccount'], forbidden: [] },
};

/** True for values the client may legitimately omit. */
function isAbsent(value) {
  return value === undefined || value === null || value === '';
}

function validateAmount(amount, details) {
  if (amount === undefined || amount === null) {
    details.push({ field: 'amount', message: 'Amount is required' });
    return;
  }
  if (typeof amount !== 'number' || Number.isNaN(amount)) {
    details.push({ field: 'amount', message: 'Amount must be a number' });
    return;
  }
  if (!Number.isFinite(amount)) {
    details.push({ field: 'amount', message: 'Amount must be a finite number' });
    return;
  }
  if (amount <= 0) {
    details.push({ field: 'amount', message: 'Amount must be a positive number' });
    return;
  }
  if (decimalPlaces(amount) > MAX_DECIMAL_PLACES) {
    details.push({
      field: 'amount',
      message: `Amount must have at most ${MAX_DECIMAL_PLACES} decimal places`,
    });
  }
}

function validateCurrency(currency, details) {
  if (isAbsent(currency)) {
    details.push({ field: 'currency', message: 'Currency is required' });
    return;
  }
  if (!isSupportedCurrency(currency)) {
    details.push({
      field: 'currency',
      message: `Invalid currency code. Supported ISO 4217 codes: ${SUPPORTED_CURRENCIES.join(', ')}`,
    });
  }
}

function validateType(type, details) {
  if (isAbsent(type)) {
    details.push({ field: 'type', message: 'Type is required' });
    return false;
  }
  if (!TRANSACTION_TYPES.includes(type)) {
    details.push({
      field: 'type',
      message: `Type must be one of: ${TRANSACTION_TYPES.join(', ')}`,
    });
    return false;
  }
  return true;
}

function validateStatus(status, details) {
  if (isAbsent(status)) return DEFAULT_STATUS;
  if (!TRANSACTION_STATUSES.includes(status)) {
    details.push({
      field: 'status',
      message: `Status must be one of: ${TRANSACTION_STATUSES.join(', ')}`,
    });
    return DEFAULT_STATUS;
  }
  return status;
}

/**
 * Validates the account fields against the rules for the transaction type.
 * Only runs when the type itself is valid — otherwise there is no rule to apply.
 */
function validateAccounts(body, type, details) {
  const rules = ACCOUNT_RULES[type];

  for (const field of rules.required) {
    const value = body[field];
    if (isAbsent(value)) {
      details.push({ field, message: `${field} is required for a ${type}` });
    } else if (!isValidAccountNumber(value)) {
      details.push({
        field,
        message: 'Account number must match the format ACC-XXXXX (5 alphanumeric characters)',
      });
    }
  }

  for (const field of rules.forbidden) {
    if (!isAbsent(body[field])) {
      details.push({ field, message: `${field} must not be provided for a ${type}` });
    }
  }

  if (
    type === 'transfer' &&
    isValidAccountNumber(body.fromAccount) &&
    body.fromAccount === body.toAccount
  ) {
    details.push({
      field: 'toAccount',
      message: 'toAccount must differ from fromAccount',
    });
  }
}

/**
 * Validates a `POST /transactions` body.
 *
 * Every field is checked before returning so the response lists *all* problems
 * at once, matching the multi-entry `details` array in TASKS.md.
 *
 * @param {unknown} body the parsed request body
 * @returns {{valid: boolean, details: {field: string, message: string}[], value: object|null}}
 */
export function validateTransaction(body) {
  const details = [];

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      details: [{ field: 'body', message: 'Request body must be a JSON object' }],
      value: null,
    };
  }

  const typeIsValid = validateType(body.type, details);
  validateAmount(body.amount, details);
  validateCurrency(body.currency, details);
  const status = validateStatus(body.status, details);

  if (typeIsValid) {
    validateAccounts(body, body.type, details);
  }

  if (details.length > 0) {
    return { valid: false, details, value: null };
  }

  // Client-supplied `id` and `timestamp` are deliberately dropped here; the
  // model generates both.
  return {
    valid: true,
    details: [],
    value: {
      fromAccount: isAbsent(body.fromAccount) ? null : body.fromAccount,
      toAccount: isAbsent(body.toAccount) ? null : body.toAccount,
      amount: body.amount,
      currency: body.currency,
      type: body.type,
      status,
    },
  };
}
