# ▶️ How to Run the application

Step-by-step instructions for the Homework 1 Banking Transactions API.

---

## 1. Prerequisites

| Requirement | Version | Check |
|-------------|---------|-------|
| **Node.js** | 18 or newer | `node --version` |
| **npm** | ships with Node | `npm --version` |
| **curl** | any | `curl --version` |

No database, no Docker, no environment file. Storage is in memory, so **all data
is lost when the server stops** — that is intentional per the assignment.

> Developed and verified on Node v26.7.0 / npm 11.19.0 (macOS).

---

## 2. Install

```bash
cd homework-1
npm install
```

This installs one package: `express`. The test suite uses Node's built-in test
runner, so there are no development dependencies.

---

## 3. Start the server

```bash
npm start
```

```
🏦 Banking Transactions API listening on http://localhost:3000
   POST   /transactions
   GET    /transactions[?accountId=&type=&from=&to=]
   GET    /transactions/:id
   GET    /accounts/:accountId/balance
   GET    /accounts/:accountId/summary
   GET    /health
```

Alternatives:

```bash
./demo/run.sh              # checks your Node version and installs if needed
PORT=4000 npm start        # run on a different port
npm run dev                # auto-restart on file changes
```

Confirm it is up:

```bash
curl http://localhost:3000/health
# {"status":"ok","uptimeSeconds":3}
```

Stop it with **Ctrl-C**.

---

## 4. Load the sample data

In a **second terminal**, with the server still running:

```bash
cd homework-1
npm run seed
```

```
  ✔ deposit        2500 USD  — → ACC-12345  [completed]
  ✔ deposit        1000 USD  — → ACC-67890  [completed]
  ✔ withdrawal   250.75 USD  ACC-12345 → —  [completed]
  ✔ transfer      100.5 USD  ACC-12345 → ACC-67890  [completed]
  ✔ transfer        400 USD  ACC-12345 → ACC-AB123  [completed]
  ✔ withdrawal    19.99 USD  ACC-67890 → —  [completed]
  ✔ deposit         750 EUR  — → ACC-AB123  [completed]
  ✔ deposit        5000 USD  — → ACC-AB123  [pending]
  ✔ withdrawal       60 EUR  ACC-AB123 → —  [failed]

Seeded 9/9 transactions into http://localhost:3000.
```

The data lives in [demo/sample-data.json](demo/sample-data.json). Because storage
is in memory, **re-run this after every server restart**.

---

## 5. Run the guided demo

```bash
./demo/sample-requests.sh
```

This seeds the data and then walks through every endpoint — the happy paths, all
the validation failures, and the 404s — printing the status code and response for
each. It is the quickest way to see the whole API at once, and the source of the
screenshots in `docs/screenshots/`.

```bash
BASE_URL=http://localhost:4000 ./demo/sample-requests.sh   # non-default port
```

> **Restart the server before each run.** The script seeds on every run, so a
> second run against the same process doubles the data and changes the balances.
> The script warns you when it detects a non-empty store.

Prefer a GUI? Open [demo/sample-requests.http](demo/sample-requests.http) in VS
Code with the **REST Client** extension (or IntelliJ) and click *Send Request* on
any block. Postman works too — point it at `http://localhost:3000`.

---

## 6. Run the tests

```bash
npm test
```

```
ℹ tests 51
ℹ suites 10
ℹ pass 51
ℹ fail 0
```

The tests start the app on an ephemeral port and drive it over real HTTP, so they
do **not** need the server from step 3 to be running, and they will not disturb it
if it is.

Run a single file:

```bash
node --test test/accounts.test.js
```

---

## 7. Try it by hand

Every command below is copy-pasteable against a freshly started server.

### Create a transaction → `201`

```bash
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "fromAccount": "ACC-12345",
    "toAccount": "ACC-67890",
    "amount": 100.50,
    "currency": "USD",
    "type": "transfer"
  }'
```

```json
{"id":"625a5b20-...","fromAccount":"ACC-12345","toAccount":"ACC-67890","amount":100.5,
 "currency":"USD","type":"transfer","timestamp":"2026-09-13T23:55:59.858Z","status":"completed"}
```

A deposit omits `fromAccount`; a withdrawal omits `toAccount`:

```bash
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -d '{"toAccount":"ACC-12345","amount":2500.00,"currency":"USD","type":"deposit"}'
```

### List and filter → `200`

```bash
curl http://localhost:3000/transactions
curl "http://localhost:3000/transactions?accountId=ACC-12345"
curl "http://localhost:3000/transactions?type=transfer"
curl "http://localhost:3000/transactions?from=2026-01-01&to=2026-12-31"
curl "http://localhost:3000/transactions?accountId=ACC-12345&type=transfer&from=2026-01-01"
```

```json
{"count":2,"transactions":[ ... ]}
```

### Fetch one transaction → `200` / `404`

```bash
curl http://localhost:3000/transactions/<paste-an-id-here>
curl http://localhost:3000/transactions/does-not-exist     # 404
```

### Balance and summary → `200`

```bash
curl http://localhost:3000/accounts/ACC-12345/balance
curl http://localhost:3000/accounts/ACC-12345/summary
curl http://localhost:3000/accounts/ACC-AB123/summary      # multi-currency
```

### See the validation → `400`

```bash
# three problems reported at once
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -d '{"fromAccount":"12345","toAccount":"ACC-67890","amount":-5,"currency":"XYZ","type":"transfer"}'

# more than two decimal places
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -d '{"fromAccount":"ACC-12345","toAccount":"ACC-67890","amount":10.555,"currency":"USD","type":"transfer"}'

# a typo'd filter is rejected, not ignored
curl "http://localhost:3000/transactions?type=transfar"
```

```json
{"error":"Validation failed","details":[{"field":"amount","message":"Amount must be a positive number"}]}
```

### See a `404`

```bash
curl http://localhost:3000/accounts/ACC-99999/balance
```

---

## 8. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| `EADDRINUSE: address already in use :::3000` | Something else holds port 3000 | `PORT=4000 npm start`, or `lsof -ti:3000 \| xargs kill` |
| `Error: no API responding at http://localhost:3000` | Server not started, or on another port | Start it (step 3), or set `BASE_URL` |
| Balances do not match this guide | The demo was run twice without restarting | Restart the server, then re-seed |
| `GET /transactions` returns `count: 0` | Server restarted — memory cleared | `npm run seed` |
| `404` on an account you expect to exist | No transaction references it yet | An account only exists once it appears in a transaction |
| `permission denied: ./demo/run.sh` | Lost executable bit | `chmod +x demo/*.sh` |
| `Cannot use import statement outside a module` | Node older than 18 | Upgrade Node; check with `node --version` |

---

## 9. Reference

| Command | Purpose |
|---------|---------|
| `npm start` | Start the API on port 3000 |
| `npm run dev` | Start with auto-restart on change |
| `npm test` | Run the 51-case test suite |
| `npm run seed` | Load `demo/sample-data.json` into a running API |
| `./demo/run.sh` | Start with prerequisite checks |
| `./demo/sample-requests.sh` | Guided walkthrough of every endpoint |

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `3000` | Port the server listens on |
| `BASE_URL` | `http://localhost:3000` | Target for `npm run seed` and the demo script |
