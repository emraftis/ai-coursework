#!/usr/bin/env bash
#
# End-to-end walkthrough of every endpoint, including the failure cases.
#
#   ./demo/run.sh                 # terminal 1
#   ./demo/sample-requests.sh     # terminal 2
#
#   BASE_URL=http://localhost:4000 ./demo/sample-requests.sh
#
set -uo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
DEMO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
rule() { printf '\033[2m%s\033[0m\n' "----------------------------------------------------------------"; }

# Formats a response: list endpoints become a compact table, everything else is
# pretty-printed JSON. Uses Node, so no jq dependency.
pretty() {
  node "$DEMO_DIR/format.mjs"
}

# call <METHOD> <PATH> [JSON_BODY] — prints the status code and response body.
call() {
  local method="$1" path="$2" data="${3:-}"
  local response status body

  printf '\033[36m%s %s\033[0m\n' "$method" "$path"

  if [ -n "$data" ]; then
    response=$(curl -s -w $'\n%{http_code}' -X "$method" "$BASE_URL$path" \
      -H 'Content-Type: application/json' -d "$data")
  else
    response=$(curl -s -w $'\n%{http_code}' -X "$method" "$BASE_URL$path")
  fi

  status=$(printf '%s' "$response" | tail -n 1)
  body=$(printf '%s' "$response" | sed '$d')

  printf '  → HTTP %s\n' "$status"
  printf '%s' "$body" | pretty | sed 's/^/  /'
  echo
}

if ! curl -sf "$BASE_URL/health" >/dev/null; then
  echo "Error: no API responding at $BASE_URL. Start it with ./demo/run.sh first." >&2
  exit 1
fi

# Storage is in-memory and this script seeds on every run, so a second run
# against the same process would double the data and change the balances below.
EXISTING=$(curl -s "$BASE_URL/transactions" | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).count')
if [ "$EXISTING" -gt 0 ]; then
  echo "Warning: $BASE_URL already holds $EXISTING transactions." >&2
  echo "         Restart the server for a clean run; balances below assume an empty store." >&2
  echo >&2
fi

bold "Seeding sample data"
rule
node "$DEMO_DIR/seed.mjs"
echo

bold "Task 1 — core endpoints"
rule
call POST /transactions '{
  "fromAccount": "ACC-12345",
  "toAccount": "ACC-67890",
  "amount": 100.50,
  "currency": "USD",
  "type": "transfer"
}'

# Capture a real id so the single-transaction lookup below is not hard-coded.
TRANSACTION_ID=$(curl -s "$BASE_URL/transactions" |
  node -e '
    let raw = "";
    process.stdin.on("data", (chunk) => (raw += chunk));
    process.stdin.on("end", () => {
      const { transactions } = JSON.parse(raw);
      process.stdout.write(transactions.at(-1)?.id ?? "");
    });
  ')

call GET "/transactions/$TRANSACTION_ID"
call GET /accounts/ACC-12345/balance

bold "Task 3 — history filters"
rule
call GET "/transactions?accountId=ACC-12345"
call GET "/transactions?type=withdrawal"
call GET "/transactions?from=$(date -u +%Y-%m-%d)&to=$(date -u +%Y-%m-%d)"
call GET "/transactions?accountId=ACC-12345&type=transfer&from=$(date -u +%Y-%m-%d)"

bold "Task 4 Option A — account summary"
rule
call GET /accounts/ACC-12345/summary
call GET /accounts/ACC-AB123/summary

bold "Task 2 — validation failures (all return 400)"
rule
echo "A negative amount, an unknown currency and a malformed account, all at once:"
call POST /transactions '{
  "fromAccount": "12345",
  "toAccount": "ACC-67890",
  "amount": -5,
  "currency": "XYZ",
  "type": "transfer"
}'

echo "More than two decimal places:"
call POST /transactions '{
  "fromAccount": "ACC-12345",
  "toAccount": "ACC-67890",
  "amount": 10.555,
  "currency": "USD",
  "type": "transfer"
}'

echo "A deposit must not carry a fromAccount:"
call POST /transactions '{
  "fromAccount": "ACC-12345",
  "toAccount": "ACC-67890",
  "amount": 10,
  "currency": "USD",
  "type": "deposit"
}'

echo "An invalid filter value is rejected rather than ignored:"
call GET "/transactions?type=refund"

bold "404 handling"
rule
call GET /transactions/00000000-0000-0000-0000-000000000000
call GET /accounts/ACC-99999/balance

bold "Pending and failed transactions are excluded from balances"
rule
echo "ACC-AB123 has a 5000.00 USD pending deposit and a 60.00 EUR failed withdrawal;"
echo "neither moves the balance."
call GET /accounts/ACC-AB123/balance

bold "Walkthrough complete."
