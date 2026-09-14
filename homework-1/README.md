# 🏦 Homework 1: Banking Transactions API

> **Student Name**: Evan Raftis
> **Date Submitted**: 2026-09-13
> **AI Tools Used**: Claude Code (Claude Opus 5)

---

## 📋 Project Overview

A minimal REST API for banking transactions, built with **Node.js + Express 5** and
in-memory storage. It implements all three required tasks from `TASKS.md` plus
**Task 4, Option A** (account summary), and ships with a 51-case automated test
suite and a scripted demo walkthrough.

| Task | Status | Where |
|------|--------|-------|
| **1** — Core API (4 endpoints, in-memory store, status codes, error handling) | ✅ | [src/routes/](src/routes/) |
| **2** — Validation (amount, account format, currency, error messages) | ✅ | [src/validators/transactionValidator.js](src/validators/transactionValidator.js) |
| **3** — History filters (account, type, date range, combinable) | ✅ | [src/validators/queryValidator.js](src/validators/queryValidator.js), [src/models/transactionStore.js](src/models/transactionStore.js) |
| **4A** — Account summary endpoint | ✅ | [src/routes/accounts.js](src/routes/accounts.js) |
| Automated tests (51 cases, zero test dependencies) | ✅ | [test/](test/) |

**Only runtime dependency: `express`.** Tests use Node's built-in test runner and
global `fetch`, so `npm install` pulls nothing beyond Express itself.

---

## 🚀 Quick Start

```bash
cd homework-1
npm install
npm start                 # http://localhost:3000

# in a second terminal
npm run seed              # load demo/sample-data.json
./demo/sample-requests.sh # full walkthrough of every endpoint
npm test                  # 51 tests
```

Full instructions, including troubleshooting, are in [HOWTORUN.md](HOWTORUN.md).

---

## 📡 API Reference

| Method | Endpoint | Description | Codes |
|--------|----------|-------------|-------|
| `POST` | `/transactions` | Create a transaction | 201, 400 |
| `GET` | `/transactions` | List transactions, with optional filters | 200, 400 |
| `GET` | `/transactions/:id` | Fetch one transaction | 200, 404 |
| `GET` | `/accounts/:accountId/balance` | Current balance | 200, 400, 404 |
| `GET` | `/accounts/:accountId/summary` | **Task 4A** — totals and activity | 200, 400, 404 |
| `GET` | `/health` | Liveness probe | 200 |

### Transaction model

```json
{
  "id": "625a5b20-63fc-4e42-806c-54d825a9aff2",
  "fromAccount": "ACC-12345",
  "toAccount": "ACC-67890",
  "amount": 100.5,
  "currency": "USD",
  "type": "transfer",
  "timestamp": "2026-09-13T23:55:59.858Z",
  "status": "completed"
}
```

`id` and `timestamp` are always generated server-side. `status` is optional on
create and defaults to `completed`. Unused account fields are stored as `null`
(a deposit has no `fromAccount`).

### `GET /transactions` filters (Task 3)

| Parameter | Example | Behaviour |
|-----------|---------|-----------|
| `accountId` | `?accountId=ACC-12345` | Matches **either** side of the transaction |
| `type` | `?type=transfer` | `deposit`, `withdrawal` or `transfer` |
| `from` / `to` | `?from=2026-01-01&to=2026-01-31` | Inclusive; accepts `YYYY-MM-DD` or full ISO 8601 |

Filters combine with AND. A date-only bound covers the whole day, so
`from=2026-01-31&to=2026-01-31` returns everything that happened on the 31st.

```bash
curl "http://localhost:3000/transactions?accountId=ACC-12345&type=transfer&from=2026-01-01"
```

```json
{ "count": 2, "transactions": [ ... ] }
```

### `GET /accounts/:accountId/balance`

```json
{
  "accountId": "ACC-12345",
  "balances": [
    { "currency": "USD", "balance": 1648.25, "credits": 2500, "debits": 851.75 }
  ],
  "completedTransactions": 5,
  "excludedFromBalance": { "pending": 0, "failed": 0 },
  "asOf": "2026-09-13T23:54:42.134Z"
}
```

### `GET /accounts/:accountId/summary` — Task 4, Option A

```json
{
  "accountId": "ACC-AB123",
  "transactionCount": 4,
  "completedTransactions": 2,
  "pendingTransactions": 1,
  "failedTransactions": 1,
  "lastTransactionAt": "2026-09-13T23:54:54.532Z",
  "currencies": ["EUR", "USD"],
  "totals": [
    { "currency": "EUR", "totalDeposits": 750, "totalWithdrawals": 0,
      "totalTransfersIn": 0, "totalTransfersOut": 0, "netChange": 750 },
    { "currency": "USD", "totalDeposits": 0, "totalWithdrawals": 0,
      "totalTransfersIn": 400, "totalTransfersOut": 0, "netChange": 400 }
  ]
}
```

### Errors

Validation failures use exactly the shape `TASKS.md` specifies, and report
**every** invalid field at once rather than stopping at the first:

```bash
curl -X POST http://localhost:3000/transactions -H 'Content-Type: application/json' \
  -d '{"fromAccount":"12345","toAccount":"ACC-67890","amount":-5,"currency":"XYZ","type":"transfer"}'
```

```json
{
  "error": "Validation failed",
  "details": [
    { "field": "amount", "message": "Amount must be a positive number" },
    { "field": "currency", "message": "Invalid currency code. Supported ISO 4217 codes: AUD, BRL, ..." },
    { "field": "fromAccount", "message": "Account number must match the format ACC-XXXXX (5 alphanumeric characters)" }
  ]
}
```

Not-found responses use `{ "error": "Not found", "message": "..." }` with a 404.

---

## 🏗️ Architecture Decisions

`TASKS.md` leaves several things open. Each decision below is deliberate and is
covered by a test.

| Question | Decision | Why |
|----------|----------|-----|
| **Account format** | `/^ACC-[A-Za-z0-9]{5}$/` — exactly five alphanumerics | The spec writes `ACC-XXXXX` with five `X`s and every example (`ACC-12345`) matches. A stricter rule is easier to loosen later than the reverse. |
| **Which account moves** | `deposit` credits `toAccount` (no `fromAccount`); `withdrawal` debits `fromAccount` (no `toAccount`); `transfer` does both | Sending a `fromAccount` on a deposit is almost always a client bug, so it is rejected rather than ignored. A transfer to its own source is also rejected. |
| **`status` on create** | Optional, defaults to `completed`. Only `completed` transactions move money | Without this, `pending`/`failed` would be decorative. The seed data includes one pending and one failed transaction so the effect is visible in the demo. |
| **Unknown account** | `404` | There is no account registry in an in-memory demo, so an account exists only once a transaction references it. Returning `0.00` for a typo'd account number would hide the mistake. |
| **Filtering an unused account** | `200` with `count: 0`, not `404` | A *search* that matches nothing is an empty result; a *lookup* of something that does not exist is a 404. |
| **Multi-currency balances** | Reported per currency, never summed | No exchange rate is available, and inventing one would silently produce a wrong number. `ACC-AB123` in the seed data holds both EUR and USD. |
| **Money arithmetic** | Accumulated as integer cents | Validation caps amounts at two decimals, so cents are exact. Summing floats directly would drift (`0.1 + 0.2 !== 0.3`) — there is a test for this. |
| **Invalid query parameters** | `400`, not silently ignored | A typo'd `?type=transfar` that quietly returns *everything* is worse than an error. Unrecognised parameter *names* are still ignored. |
| **Client-supplied `id`/`timestamp`** | Stripped and regenerated | The server owns identity and time. |

### Project structure

```
homework-1/
├── src/
│   ├── index.js                        # bootstrap: port, listen, graceful shutdown
│   ├── app.js                          # createApp() — no listen, so tests can bind port 0
│   ├── routes/transactions.js          # POST /transactions, GET /transactions[/:id]
│   ├── routes/accounts.js              # balance + summary
│   ├── models/transaction.js           # record factory, types, statuses, account pattern
│   ├── models/transactionStore.js      # in-memory array; all query logic lives here
│   ├── validators/transactionValidator.js  # Task 2 body rules
│   ├── validators/queryValidator.js        # Task 3 filter rules
│   ├── middleware/errorHandler.js      # shared error shapes, 404 + 500 handlers
│   └── utils/
│       ├── accounting.js               # the single aggregation point
│       └── currencies.js               # ISO 4217 allowlist
├── test/                               # 51 cases, node:test + fetch
├── demo/                               # run.sh, seed, curl walkthrough, .http file
└── docs/screenshots/
```

Two choices keep the code honest:

- **`createApp()` is separate from `listen()`.** The tests start the real app on
  an ephemeral port and drive it over HTTP, so they exercise the same routing,
  JSON parsing and status codes a reviewer's `curl` will hit — no test doubles.
- **`utils/accounting.js` is the only place money is added up.** Both `/balance`
  and `/summary` read from `summarizeAccount()`, so the two endpoints cannot
  disagree. A test asserts that `summary.netChange === balance.balance`.

---

## 🧪 Testing

```bash
npm test
```

```
ℹ tests 51
ℹ pass 51
ℹ fail 0
```

| File | Covers |
|------|--------|
| [test/validation.test.js](test/validation.test.js) | Every Task 2 rule: negative/zero/non-numeric/3-decimal amounts, account format, currency allowlist, per-type account requirements, multi-error responses, malformed JSON |
| [test/transactions.test.js](test/transactions.test.js) | Task 1 CRUD and status codes, server-generated `id`/`timestamp`, plus every Task 3 filter alone and combined |
| [test/accounts.test.js](test/accounts.test.js) | Balance arithmetic, pending/failed exclusion, cent precision, per-currency separation, Task 4A summary, 400 and 404 paths |

---

## 🤖 AI Usage

**Tool:** Claude Code (Claude Opus 5), run in the VS Code extension.

### Workflow

I worked in Claude Code's **plan mode** rather than asking for code immediately.
That turned out to be the most useful decision of the assignment: the planning
pass read `TASKS.md` and the repo, then came back with the ambiguities in the
spec as explicit questions instead of quietly guessing at them.

The opening prompt asked for a *plan*, not an implementation:

![Initial planning prompt](docs/screenshots/Initial%20Planning%20Prompt.png)

Nothing was written until that plan was reviewed and approved:

![Plan creation and approval](docs/screenshots/Plan%20Creation%20and%20Approval.png)

**📄 The plan it produced is included in full: [docs/implementation-plan.md](docs/implementation-plan.md).**
It is worth reading alongside the *Architecture Decisions* table above — the
design-decision table in that plan is where those choices were settled, before any
code existed.

1. **Explore.** Pointed it at `homework-1/TASKS.md` and asked for a plan. It read
   the assignment, the root `README.md` grading rubric, and confirmed the repo was
   an untouched template — which meant no existing convention to match.
2. **Decide.** It asked me to choose the stack, the Task 4 option, and whether to
   include tests, rather than picking for me. I chose Node/Express (it matches the
   folder layout `TASKS.md` suggests and its port-3000 curl examples), Option A,
   and a real test suite.
3. **Write the plan.** The plan captured the ambiguous design decisions as a table
   — the same table reproduced under *Architecture Decisions* above — so those
   choices were settled and written down before any code existed.
4. **Implement.** Source, then tests, then the demo scripts.
5. **Verify.** Ran `npm test`, started the server, ran the demo walkthrough, and
   executed the four sample `curl` commands from `TASKS.md` verbatim.

### Prompts that worked well

| Prompt | Why it worked |
|--------|---------------|
| *"Given the TASKS.md in homework-1, can you help create a plan to complete the required tasks?"* | Asking for a **plan**, not code. This is what surfaced the open questions instead of burying them in an implementation. |
| *"I only want to complete homework-1, do not jump ahead to homework-2 or any other homework."* | The repo has six assignment folders. Scoping explicitly kept the work contained. |
| *"I want to fork this to my personal GitHub instead"* | Course logistics are part of the assignment; stating them mid-session got the submission steps corrected rather than discovered too late. |

### What I had to correct or decide myself

- **The spec's ambiguities were mine to resolve, not the AI's.** Whether an unknown
  account should return `404` or a `0.00` balance, whether `pending` transactions
  count toward a balance, and what happens when an account holds two currencies are
  all product decisions that `TASKS.md` does not answer. The AI surfaced them; I
  picked. Every one of those choices is documented in the table above, because a
  reviewer cannot tell a deliberate decision from an accident otherwise.
- **Scope control.** The first round of clarifying questions was ambiguous enough
  that I had to restate that "Task 4" meant homework-1's own Task 4, not a later
  assignment.
- **Demo output was initially unusable.** The first walkthrough script dumped full
  JSON for every list response — twenty transactions of raw JSON, impossible to
  screenshot. It was rewritten to print a compact table for list endpoints. Running
  the script was what exposed this; reading the code would not have.
- **In-memory storage bites on re-runs.** Running the demo twice against the same
  process doubled the seeded data and changed every balance in the output. The
  script now detects a non-empty store and warns.

### What I verified myself

Test results, the running server, and the demo output in this README are real
output from this code, not illustrative examples. I specifically confirmed by hand
that the four `curl` commands in `TASKS.md` work **verbatim**, that the seeded
balance for `ACC-12345` (2500.00 − 250.75 − 100.50 − 400.00 − 100.50 = 1648.25)
matches what the API returns, and that the pending 5000.00 deposit on `ACC-AB123`
does not move its balance.

---

## 📸 Screenshots

All images are in [docs/screenshots/](docs/screenshots/).

### The API running

`npm start` — the server boots and lists its routes.

![Server start](docs/screenshots/Server%20Start.png)

### The test suite

`npm test` — 51 cases, 0 failures.

![Automated tests](docs/screenshots/Automated%20Tests.png)

### Sample requests and responses

`./demo/sample-requests.sh` seeds nine transactions across three accounts,
including one `pending` and one `failed` so their exclusion from balances is
visible later.

![Seeding transaction data](docs/screenshots/Seeding%20Transaction%20Data.png)

**Task 1** — create a transfer (`201`), read it back by id (`200`), and check the
balance. `ACC-12345` nets 2500.00 − 250.75 − 100.50 − 400.00 − 100.50 = **1648.25**.

![Task 1 core endpoints](docs/screenshots/Task%201%20-%20Core%20Endpoints.png)

**Task 3** — filtering by account (matching either side), by type, by date range,
and all three combined.

![Task 3 history filters](docs/screenshots/Task%203%20-%20History%20Filters.png)

**Task 4 Option A** — the summary endpoint. `ACC-AB123` shows the multi-currency
case: EUR and USD are reported separately rather than summed, and its 5000.00 USD
pending deposit and 60.00 EUR failed withdrawal are counted in `transactionCount`
but contribute nothing to `netChange`.

![Task 4 account summary](docs/screenshots/Task%204%20-%20Account%20Summary%20Endpoint.png)

**Task 2** — validation failures. The first response reports a bad amount, an
unknown currency **and** a malformed account number in a single `details` array,
rather than stopping at the first problem.

![Task 2 validation, part 1](docs/screenshots/Task%202%20-%20Validation%20-%201%20of%202.png)

A typo'd filter value is rejected instead of silently returning everything, both
`404` paths behave, and `ACC-AB123`'s balance confirms that pending and failed
transactions do not move money.

![Task 2 validation, part 2](docs/screenshots/Task%202%20-%20Validation%20-%202%20of%202.png)

---

<div align="center">

*This project was completed as part of the AI-Assisted Development course.*

</div>
