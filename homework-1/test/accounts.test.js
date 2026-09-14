import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import * as store from '../src/models/transactionStore.js';
import { errorFor, startTestServer } from './helpers.js';

/**
 * Seeds a known ledger for ACC-11111:
 *   +500.00 deposit, -200.00 withdrawal, -100.00 transfer out  →  200.00
 *   plus a 999.00 pending deposit that must NOT affect the balance.
 * ACC-22222 receives only the 100.00 transfer.
 */
async function seedLedger(api) {
  await api.post('/transactions', {
    toAccount: 'ACC-11111',
    amount: 500,
    currency: 'USD',
    type: 'deposit',
  });
  await api.post('/transactions', {
    fromAccount: 'ACC-11111',
    amount: 200,
    currency: 'USD',
    type: 'withdrawal',
  });
  await api.post('/transactions', {
    fromAccount: 'ACC-11111',
    toAccount: 'ACC-22222',
    amount: 100,
    currency: 'USD',
    type: 'transfer',
  });
  await api.post('/transactions', {
    toAccount: 'ACC-11111',
    amount: 999,
    currency: 'USD',
    type: 'deposit',
    status: 'pending',
  });
}

describe('Task 1 — account balance', () => {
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

  it('computes the balance from credits minus debits', async () => {
    await seedLedger(api);

    const { status, body } = await api.get('/accounts/ACC-11111/balance');

    assert.equal(status, 200);
    assert.equal(body.accountId, 'ACC-11111');
    assert.deepEqual(body.balances, [
      { currency: 'USD', balance: 200, credits: 500, debits: 300 },
    ]);
  });

  it('credits the receiving side of a transfer', async () => {
    await seedLedger(api);

    const { body } = await api.get('/accounts/ACC-22222/balance');

    assert.equal(body.balances[0].balance, 100);
  });

  it('excludes pending and failed transactions from the balance', async () => {
    await seedLedger(api);

    const { body } = await api.get('/accounts/ACC-11111/balance');

    assert.equal(body.completedTransactions, 3);
    assert.deepEqual(body.excludedFromBalance, { pending: 1, failed: 0 });
    assert.equal(body.balances[0].balance, 200, 'the 999.00 pending deposit is not counted');
  });

  it('keeps cent precision across many small amounts', async () => {
    for (const amount of [0.1, 0.2, 0.01, 0.99]) {
      await api.post('/transactions', {
        toAccount: 'ACC-33333',
        amount,
        currency: 'USD',
        type: 'deposit',
      });
    }

    const { body } = await api.get('/accounts/ACC-33333/balance');

    assert.equal(body.balances[0].balance, 1.3, 'no floating-point drift');
  });

  it('reports balances per currency without mixing them', async () => {
    await api.post('/transactions', {
      toAccount: 'ACC-44444',
      amount: 100,
      currency: 'USD',
      type: 'deposit',
    });
    await api.post('/transactions', {
      toAccount: 'ACC-44444',
      amount: 50,
      currency: 'EUR',
      type: 'deposit',
    });

    const { body } = await api.get('/accounts/ACC-44444/balance');

    assert.deepEqual(
      body.balances.map(({ currency, balance }) => ({ currency, balance })),
      [
        { currency: 'EUR', balance: 50 },
        { currency: 'USD', balance: 100 },
      ],
    );
  });

  it('returns 404 for an account with no transactions', async () => {
    await seedLedger(api);

    const { status, body } = await api.get('/accounts/ACC-99999/balance');

    assert.equal(status, 404);
    assert.equal(body.error, 'Not found');
    assert.match(body.message, /ACC-99999/);
  });

  it('returns 400 for a malformed account number', async () => {
    const { status, body } = await api.get('/accounts/12345/balance');

    assert.equal(status, 400);
    assert.equal(body.error, 'Validation failed');
    assert.match(errorFor(body, 'accountId'), /ACC-XXXXX/);
  });
});

describe('Task 4 Option A — account summary', () => {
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

  it('reports deposits, withdrawals, count and most recent date', async () => {
    await seedLedger(api);

    const { status, body } = await api.get('/accounts/ACC-11111/summary');

    assert.equal(status, 200);
    assert.equal(body.accountId, 'ACC-11111');
    assert.equal(body.transactionCount, 4, 'counts every status');
    assert.equal(body.completedTransactions, 3);
    assert.equal(body.pendingTransactions, 1);
    assert.equal(new Date(body.lastTransactionAt).toISOString(), body.lastTransactionAt);

    assert.deepEqual(body.totals, [
      {
        currency: 'USD',
        totalDeposits: 500,
        totalWithdrawals: 200,
        totalTransfersIn: 0,
        totalTransfersOut: 100,
        netChange: 200,
      },
    ]);
  });

  it('agrees with the balance endpoint', async () => {
    await seedLedger(api);

    const summary = await api.get('/accounts/ACC-11111/summary');
    const balance = await api.get('/accounts/ACC-11111/balance');

    assert.equal(summary.body.totals[0].netChange, balance.body.balances[0].balance);
  });

  it('separates transfers in from deposits', async () => {
    await seedLedger(api);

    const { body } = await api.get('/accounts/ACC-22222/summary');

    assert.equal(body.totals[0].totalDeposits, 0);
    assert.equal(body.totals[0].totalTransfersIn, 100);
    assert.equal(body.transactionCount, 1);
  });

  it('returns 404 for an account with no transactions', async () => {
    const { status } = await api.get('/accounts/ACC-99999/summary');

    assert.equal(status, 404);
  });
});
