import { once } from 'node:events';

import { createApp } from '../src/app.js';

/**
 * Starts the API on an ephemeral port and returns a tiny client for it.
 *
 * Tests drive the app over real HTTP (via Node's global `fetch`) rather than
 * through an in-process test double, so the routing, JSON parsing and status
 * codes exercised are exactly the ones a reviewer's curl will hit. This is also
 * why the suite needs no test dependencies at all.
 *
 * @returns {Promise<{baseUrl: string, request: Function, get: Function, post: Function, close: Function}>}
 */
export async function startTestServer() {
  const server = createApp().listen(0);
  await once(server, 'listening');

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  /**
   * @returns {Promise<{status: number, body: any}>}
   */
  async function request(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, options);
    const text = await response.text();

    let body = null;
    if (text.length > 0) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    return { status: response.status, body };
  }

  return {
    baseUrl,
    request,
    get: (path) => request(path),
    post: (path, payload) =>
      request(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: typeof payload === 'string' ? payload : JSON.stringify(payload),
      }),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Returns the `message` for a given field from a validation error body. */
export function errorFor(body, field) {
  return body?.details?.find((detail) => detail.field === field)?.message;
}

/** A valid transfer payload; spread it to build invalid variants. */
export const VALID_TRANSFER = Object.freeze({
  fromAccount: 'ACC-12345',
  toAccount: 'ACC-67890',
  amount: 100.5,
  currency: 'USD',
  type: 'transfer',
});
