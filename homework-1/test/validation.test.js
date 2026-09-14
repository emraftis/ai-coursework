import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import * as store from '../src/models/transactionStore.js';
import { VALID_TRANSFER, errorFor, startTestServer } from './helpers.js';

describe('Task 2 — transaction validation', () => {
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

  describe('amount', () => {
    it('rejects a negative amount', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        amount: -50,
      });

      assert.equal(status, 400);
      assert.equal(body.error, 'Validation failed');
      assert.equal(errorFor(body, 'amount'), 'Amount must be a positive number');
    });

    it('rejects zero', async () => {
      const { status, body } = await api.post('/transactions', { ...VALID_TRANSFER, amount: 0 });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'amount'), 'Amount must be a positive number');
    });

    it('rejects more than two decimal places', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        amount: 10.555,
      });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'amount'), 'Amount must have at most 2 decimal places');
    });

    it('accepts exactly two decimal places', async () => {
      const { status } = await api.post('/transactions', { ...VALID_TRANSFER, amount: 10.55 });

      assert.equal(status, 201);
    });

    it('rejects a non-numeric amount', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        amount: '100.50',
      });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'amount'), 'Amount must be a number');
    });

    it('rejects a missing amount', async () => {
      const payload = { ...VALID_TRANSFER };
      delete payload.amount;

      const { status, body } = await api.post('/transactions', payload);

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'amount'), 'Amount is required');
    });
  });

  describe('account numbers', () => {
    it('rejects an account that does not match ACC-XXXXX', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        fromAccount: '12345',
      });

      assert.equal(status, 400);
      assert.match(errorFor(body, 'fromAccount'), /ACC-XXXXX/);
    });

    it('rejects an account with the wrong length', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        toAccount: 'ACC-123',
      });

      assert.equal(status, 400);
      assert.match(errorFor(body, 'toAccount'), /ACC-XXXXX/);
    });

    it('accepts alphanumeric account suffixes', async () => {
      const { status } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        fromAccount: 'ACC-AB12C',
      });

      assert.equal(status, 201);
    });
  });

  describe('currency', () => {
    it('rejects an unknown currency code', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        currency: 'XYZ',
      });

      assert.equal(status, 400);
      assert.match(errorFor(body, 'currency'), /Invalid currency code/);
    });

    it('rejects a lowercase currency code', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        currency: 'usd',
      });

      assert.equal(status, 400);
      assert.match(errorFor(body, 'currency'), /Invalid currency code/);
    });

    it('accepts other ISO 4217 codes', async () => {
      for (const currency of ['EUR', 'GBP', 'JPY']) {
        const { status } = await api.post('/transactions', { ...VALID_TRANSFER, currency });
        assert.equal(status, 201, `expected ${currency} to be accepted`);
      }
    });
  });

  describe('type and account combinations', () => {
    it('rejects an unknown type', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        type: 'refund',
      });

      assert.equal(status, 400);
      assert.match(errorFor(body, 'type'), /deposit, withdrawal, transfer/);
    });

    it('requires toAccount on a deposit', async () => {
      const { status, body } = await api.post('/transactions', {
        amount: 100,
        currency: 'USD',
        type: 'deposit',
      });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'toAccount'), 'toAccount is required for a deposit');
    });

    it('rejects a fromAccount on a deposit', async () => {
      const { status, body } = await api.post('/transactions', {
        fromAccount: 'ACC-12345',
        toAccount: 'ACC-67890',
        amount: 100,
        currency: 'USD',
        type: 'deposit',
      });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'fromAccount'), 'fromAccount must not be provided for a deposit');
    });

    it('requires fromAccount on a withdrawal', async () => {
      const { status, body } = await api.post('/transactions', {
        amount: 100,
        currency: 'USD',
        type: 'withdrawal',
      });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'fromAccount'), 'fromAccount is required for a withdrawal');
    });

    it('rejects a transfer to the same account', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        toAccount: VALID_TRANSFER.fromAccount,
      });

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'toAccount'), 'toAccount must differ from fromAccount');
    });

    it('rejects an unknown status', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        status: 'reversed',
      });

      assert.equal(status, 400);
      assert.match(errorFor(body, 'status'), /pending, completed, failed/);
    });
  });

  describe('error response shape', () => {
    it('reports every invalid field in one response', async () => {
      const { status, body } = await api.post('/transactions', {
        ...VALID_TRANSFER,
        amount: -1,
        currency: 'XYZ',
        fromAccount: 'nope',
      });

      assert.equal(status, 400);
      assert.equal(body.error, 'Validation failed');
      assert.equal(body.details.length, 3);

      const fields = body.details.map((detail) => detail.field).sort();
      assert.deepEqual(fields, ['amount', 'currency', 'fromAccount']);

      for (const detail of body.details) {
        assert.equal(typeof detail.field, 'string');
        assert.equal(typeof detail.message, 'string');
      }
    });

    it('rejects malformed JSON with 400', async () => {
      const { status, body } = await api.request('/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"amount": ',
      });

      assert.equal(status, 400);
      assert.equal(body.error, 'Validation failed');
      assert.equal(errorFor(body, 'body'), 'Request body is not valid JSON');
    });

    it('rejects a non-object body with 400', async () => {
      const { status, body } = await api.post('/transactions', [1, 2, 3]);

      assert.equal(status, 400);
      assert.equal(errorFor(body, 'body'), 'Request body must be a JSON object');
    });
  });
});
