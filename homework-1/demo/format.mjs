/**
 * Formats an API response read from stdin, for demo/sample-requests.sh.
 *
 * A list response (`{ count, transactions }`) is collapsed into a one-line-per-
 * transaction table — a full JSON dump of twenty records is unreadable in a
 * terminal screenshot. Everything else is pretty-printed JSON.
 */
let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let payload;
try {
  payload = JSON.parse(raw);
} catch {
  console.log(raw.trim());
  process.exit(0);
}

if (!Array.isArray(payload?.transactions)) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

console.log(`count: ${payload.count}`);

if (payload.transactions.length === 0) {
  console.log('(no matching transactions)');
  process.exit(0);
}

for (const transaction of payload.transactions) {
  const time = transaction.timestamp.slice(11, 19);
  const amount = transaction.amount.toFixed(2).padStart(9);
  const from = (transaction.fromAccount ?? '—').padEnd(9);
  const to = (transaction.toAccount ?? '—').padEnd(9);

  console.log(
    `${time}  ${transaction.type.padEnd(10)} ${amount} ${transaction.currency}  ` +
      `${from} → ${to}  ${transaction.status}`,
  );
}
