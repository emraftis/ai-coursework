import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import * as store from '../src/models/transactionStore.js';
import { VALID_TRANSFER, errorFor, startTestServer } from './helpers.js';

/** Seeds one transaction of each type and returns the created records. */
async function seed(api) {
  const deposit = await api.post('/transactions', {
    toAccount: 'ACC-12345',
    amount: 500,
    currency: 'USD',
    type: 'deposit',
  });
  const withdrawal = await api.post('/transactions', {
    fromAccount: 'ACC-12345',
    amount: 75.25,
    currency: 'USD',
    type: 'withdrawal',
  });
  const transfer = await api.post('/transactions', VALID_TRANSFER);

  return {
    deposit: deposit.body,
    withdrawal: withdrawal.body,
    transfer: transfer.body,
  };
}

describe('Task 1 — core transaction endpoints', () => {
  let api;

  before(async () => {
    api = await startTestServer();
  });

  after(async () => {
    await api.close();
  });

  beforeEach(() => {
    store.reset();
  });

  it('creates a transaction with 201 and a complete record', async () => {
    const { status, body } = await api.post('/transactions', VALID_TRANSFER);

    assert.equal(status, 201);
    assert.deepEqual(Object.keys(body).sort(), [
      'amount',
      'currency',
      'fromAccount',
      'id',
      'status',
      'timestamp',
      'toAccount',
      'type',
    ]);
    assert.equal(body.fromAccount, 'ACC-12345');
    assert.equal(body.toAccount, 'ACC-67890');
    assert.equal(body.amount, 100.5);
    assert.equal(body.currency, 'USD');
    assert.equal(body.type, 'transfer');
    assert.equal(body.status, 'completed', 'status defaults to completed');
    assert.match(body.id, /^[0-9a-f-]{36}$/);
    assert.equal(new Date(body.timestamp).toISOString(), body.timestamp);
  });

  it('honours an explicitly supplied status', async () => {
    const { body } = await api.post('/transactions', { ...VALID_TRANSFER, status: 'pending' });

    assert.equal(body.status, 'pending');
  });

  it('ignores a client-supplied id and timestamp', async () => {
    const { body } = await api.post('/transactions', {
      ...VALID_TRANSFER,
      id: 'client-chosen-id',
      timestamp: '1999-01-01T00:00:00.000Z',
    });

    assert.notEqual(body.id, 'client-chosen-id');
    assert.notEqual(body.timestamp, '1999-01-01T00:00:00.000Z');
  });

  it('lists all transactions with a count', async () => {
    await seed(api);

    const { status, body } = await api.get('/transactions');

    assert.equal(status, 200);
    assert.equal(body.count, 3);
    assert.equal(body.transactions.length, 3);
  });

  it('returns an empty list before anything is created', async () => {
    const { status, body } = await api.get('/transactions');

    assert.equal(status, 200);
    assert.deepEqual(body, { count: 0, transactions: [] });
  });

  it('fetches a single transaction by id', async () => {
    const { transfer } = await seed(api);

    const { status, body } = await api.get(`/transactions/${transfer.id}`);

    assert.equal(status, 200);
    assert.deepEqual(body, transfer);
  });

  it('returns 404 for an unknown transaction id', async () => {
    const { status, body } = await api.get('/transactions/does-not-exist');

    assert.equal(status, 404);
    assert.equal(body.error, 'Not found');
    assert.match(body.message, /does-not-exist/);
  });

  it('returns 404 for an unknown route', async () => {
    const { status, body } = await api.get('/nope');

    assert.equal(status, 404);
    assert.equal(body.error, 'Not found');
  });

  it('exposes a health check', async () => {
    const { status, body } = await api.get('/health');

    assert.equal(status, 200);
    assert.equal(body.status, 'ok');
  });
});

describe('Task 3 — transaction history filters', () => {
  let api;

  before(async () => {
    api = await startTestServer();
  });

  after(async () => {
    await api.close();
  });

  beforeEach(() => {
    store.reset();
  });

  it('filters by account across both sides of the transaction', async () => {
    await seed(api);

    const { status, body } = await api.get('/transactions?accountId=ACC-12345');

    assert.equal(status, 200);
    assert.equal(body.count, 3, 'ACC-12345 is the deposit target, withdrawal and transfer source');

    const other = await api.get('/transactions?accountId=ACC-67890');
    assert.equal(other.body.count, 1, 'ACC-67890 only receives the transfer');
    assert.equal(other.body.transactions[0].type, 'transfer');
  });

  it('returns an empty list for an account with no transactions', async () => {
    await seed(api);

    const { status, body } = await api.get('/transactions?accountId=ACC-99999');

    assert.equal(status, 200, 'filtering is not a lookup, so an unused account is not a 404');
    assert.equal(body.count, 0);
  });

  it('filters by type', async () => {
    await seed(api);

    const { body } = await api.get('/transactions?type=transfer');

    assert.equal(body.count, 1);
    assert.equal(body.transactions[0].type, 'transfer');
  });

  it('filters by date range', async () => {
    await seed(api);

    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

    const inclusive = await api.get(`/transactions?from=${yesterday}&to=${tomorrow}`);
    assert.equal(inclusive.body.count, 3);

    const todayOnly = await api.get(`/transactions?from=${today}&to=${today}`);
    assert.equal(todayOnly.body.count, 3, 'a date-only bound covers the whole day');

    const future = await api.get(`/transactions?from=${tomorrow}`);
    assert.equal(future.body.count, 0);

    const past = await api.get(`/transactions?to=${yesterday}`);
    assert.equal(past.body.count, 0);
  });

  it('combines multiple filters with AND', async () => {
    await seed(api);

    const today = new Date().toISOString().slice(0, 10);
    const { body } = await api.get(
      `/transactions?accountId=ACC-12345&type=withdrawal&from=${today}`,
    );

    assert.equal(body.count, 1);
    assert.equal(body.transactions[0].type, 'withdrawal');
    assert.equal(body.transactions[0].fromAccount, 'ACC-12345');
  });

  it('rejects an invalid type filter with 400', async () => {
    const { status, body } = await api.get('/transactions?type=refund');

    assert.equal(status, 400);
    assert.match(errorFor(body, 'type'), /deposit, withdrawal, transfer/);
  });

  it('rejects a malformed accountId filter with 400', async () => {
    const { status, body } = await api.get('/transactions?accountId=12345');

    assert.equal(status, 400);
    assert.match(errorFor(body, 'accountId'), /ACC-XXXXX/);
  });

  it('rejects an unparseable date with 400', async () => {
    const { status, body } = await api.get('/transactions?from=not-a-date');

    assert.equal(status, 400);
    assert.match(errorFor(body, 'from'), /valid date/);
  });

  it('rejects an inverted date range with 400', async () => {
    const { status, body } = await api.get('/transactions?from=2024-06-01&to=2024-01-01');

    assert.equal(status, 400);
    assert.match(errorFor(body, 'from'), /earlier than or equal/);
  });

  it('ignores unrecognised query parameters', async () => {
    await seed(api);

    const { status, body } = await api.get('/transactions?sortBy=amount');

    assert.equal(status, 200);
    assert.equal(body.count, 3);
  });
});
