/**
 * Loads demo/sample-data.json into a running API.
 *
 *   npm run seed
 *   BASE_URL=http://localhost:4000 npm run seed
 *
 * Storage is in-memory, so re-run this after every server restart.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const DATA_FILE = join(dirname(fileURLToPath(import.meta.url)), 'sample-data.json');

try {
  const health = await fetch(`${BASE_URL}/health`);
  if (!health.ok) throw new Error(`health check returned ${health.status}`);
} catch (error) {
  console.error(`Error: no API responding at ${BASE_URL} (${error.message}).`);
  console.error('Start it first with ./demo/run.sh or npm start.');
  process.exit(1);
}

const { transactions } = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
let created = 0;

for (const transaction of transactions) {
  const response = await fetch(`${BASE_URL}/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(transaction),
  });
  const body = await response.json();

  if (response.status === 201) {
    created += 1;
    const from = body.fromAccount ?? '—';
    const to = body.toAccount ?? '—';
    console.log(
      `  ✔ ${body.type.padEnd(10)} ${String(body.amount).padStart(8)} ${body.currency}  ` +
        `${from} → ${to}  [${body.status}]`,
    );
  } else {
    console.error(`  ✘ HTTP ${response.status} ${JSON.stringify(body)}`);
  }
}

console.log(`\nSeeded ${created}/${transactions.length} transactions into ${BASE_URL}.`);
process.exit(created === transactions.length ? 0 : 1);
