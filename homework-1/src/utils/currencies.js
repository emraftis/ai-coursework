/**
 * ISO 4217 currency codes accepted by the API.
 *
 * The full ISO 4217 list has ~180 entries; this is a curated allowlist of the
 * codes a retail banking demo realistically needs. Anything outside it is
 * rejected by the validator rather than silently stored.
 */
export const SUPPORTED_CURRENCIES = Object.freeze([
  'AUD',
  'BRL',
  'CAD',
  'CHF',
  'CNY',
  'CZK',
  'DKK',
  'EUR',
  'GBP',
  'HKD',
  'HUF',
  'ILS',
  'INR',
  'JPY',
  'KRW',
  'MXN',
  'NOK',
  'NZD',
  'PLN',
  'SEK',
  'SGD',
  'TRY',
  'USD',
  'ZAR',
]);

const CURRENCY_SET = new Set(SUPPORTED_CURRENCIES);

/**
 * @param {unknown} code
 * @returns {boolean} true when `code` is a supported ISO 4217 code (case-sensitive, uppercase).
 */
export function isSupportedCurrency(code) {
  return typeof code === 'string' && CURRENCY_SET.has(code);
}
