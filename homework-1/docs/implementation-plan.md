# Homework 1 — Banking Transactions API

## Context

`homework-1/` is an untouched course template: `README.md` and `HOWTORUN.md` are placeholders, `src/` holds only a `.gitkeep`, and there is no `demo/` directory at all. Nothing in the repo is implemented — every homework folder is a blank stub, so there is no existing code or convention to reuse. The branch `homework-1-submission` exists and is identical to `main`.

The goal is a complete, submittable homework-1: a working in-memory REST API for banking transactions (TASKS.md Tasks 1–3 required, Task 4 Option A), plus the documentation, demo files, and screenshots that the root `README.md` grading rubric requires (Functionality 30%, AI Usage Documentation 25%, Code Quality 20%, Documentation 15%, Demo & Screenshots 10%).

**Scope: homework-1 only.** No work in homework-2 … homework-6.

**Decisions made:** Node.js + Express · Task 4 Option A (account summary) · automated test suite.

---

## Design decisions to encode

These are the ambiguous points in TASKS.md; the choices below get documented in `homework-1/README.md` under "Architecture decisions".

| Question | Decision |
|---|---|
| Account format `ACC-XXXXX` | Exactly 5 alphanumerics: `/^ACC-[A-Za-z0-9]{5}$/`. Matches the spec's `ACC-12345` examples. |
| Which accounts are debited/credited | `deposit` credits `toAccount` (no `fromAccount`); `withdrawal` debits `fromAccount` (no `toAccount`); `transfer` debits `fromAccount`, credits `toAccount`, and the two must differ. |
| `status` on create | Optional in the request body, defaults to `completed`. Only `completed` transactions affect balance and summary — this is what makes `pending`/`failed` meaningful. |
| Balance of an unseen account | `404` with a clear message. There is no account registry, so an account exists only if a transaction references it — this is also how the required 404 path gets exercised. |
| `id` / `timestamp` in request body | Ignored; always server-generated (`crypto.randomUUID()`, `new Date().toISOString()`). |
| `GET /transactions` response shape | `{ "count": n, "transactions": [...] }` so filter results are self-describing. |
| Date filters | `?from=`/`?to=` accept `YYYY-MM-DD` or full ISO 8601; both bounds inclusive, and a date-only `to` covers the whole day. |
| Invalid query params | Validated with the same `{ error, details[] }` shape and a `400`, not silently ignored. |

---

## Files to create

```
homework-1/
├── package.json                  # name, type:module, scripts: start / dev / test, dep: express
├── README.md                     # REWRITE placeholder
├── HOWTORUN.md                   # REWRITE placeholder (currently one line)
├── src/
│   ├── index.js                  # bootstrap: reads PORT (default 3000), app.listen
│   ├── app.js                    # createApp() → express app; no listen, so tests can mount it
│   ├── routes/transactions.js    # POST /transactions, GET /transactions, GET /transactions/:id
│   ├── routes/accounts.js        # GET /accounts/:accountId/balance, GET /accounts/:accountId/summary
│   ├── models/transactionStore.js# in-memory array + create/findById/list/reset
│   ├── validators/transactionValidator.js  # Task 2 body rules
│   ├── validators/queryValidator.js        # Task 3 filter-param rules
│   ├── utils/currencies.js       # ISO 4217 allowlist (~25 common codes)
│   ├── utils/accounting.js       # shared credit/debit reducer → balance + summary
│   └── middleware/errorHandler.js# 404 handler, JSON-parse 400, 500 fallback
├── test/
│   ├── validation.test.js        # Task 2: amount, decimals, account format, currency, type
│   ├── transactions.test.js      # Task 1 + Task 3: CRUD, status codes, each filter, combined
│   └── accounts.test.js          # balance math, pending exclusion, summary, 404
├── demo/
│   ├── run.sh                    # chmod +x — npm install && npm start
│   ├── sample-requests.sh        # curl walkthrough incl. error cases; doubles as screenshot source
│   ├── sample-requests.http      # same calls for VS Code REST Client / IntelliJ
│   └── sample-data.json          # ~8 transactions across 3 accounts, mixed types, one `pending`
└── docs/screenshots/             # exists; PNGs added by you (see Screenshots below)
```

The root `.gitignore` already covers `node_modules/` and `.env`, satisfying that deliverable — no new ignore file needed.

### Key implementation notes

- **`src/app.js` exports `createApp()`** that returns the app without listening. `src/index.js` calls it and listens. This is what lets tests start the app on an ephemeral port.
- **`src/utils/accounting.js` is the single aggregation point.** One pass over completed transactions produces credits, debits, deposit total, withdrawal total, count, and latest timestamp. Both `/balance` and `/summary` (Task 4A) read from it — no duplicated math.
- **`src/validators/transactionValidator.js` returns `{ valid, details, value }`**, accumulating *all* field errors rather than failing on the first, so the response matches the spec's multi-entry `details` array. Decimal check via `Number.isInteger(amount * 100)` guarded against float error (compare on the string representation).
- **Filtering lives in `transactionStore.list(filters)`** so the export-style query logic has one home.

### Tests

Native `node --test` with global `fetch` — Node v26 is installed, so **zero test dependencies**; `express` stays the only runtime dep. Each test file starts the app on port `0`, hits it over HTTP, and closes it in teardown. Coverage targets the graded paths: every status code (200/201/400/404), each validation rule, each filter alone and combined, and the pending-excluded-from-balance rule.

---

## Documentation to write

**`homework-1/README.md`** — replaces the placeholder. Needs: student name and date (⚠️ *tell me the name to use — no git identity is configured to infer it from*), AI tools used, project overview, endpoint table with request/response examples, the architecture-decisions table above, how to run the tests, and an **AI usage section** (prompts used, what the AI got wrong, what you verified by hand). That section is 25% of the grade — I will draft it from this session's actual work, and you should edit it to reflect your own experience before submitting.

**`homework-1/HOWTORUN.md`** — prerequisites (Node ≥ 18), install, start, port/env vars, `demo/run.sh`, running the test suite, and a copy-pasteable curl for each endpoint with expected output.

---

## Screenshots (`homework-1/docs/screenshots/`) — needs you

The rubric rejects submissions without visual documentation, and **I cannot capture PNGs**. I will run the server and the demo script so real output exists on screen; you capture:

1. `ai-prompt-1.png`, `ai-prompt-2.png` — this Claude Code session showing prompts and generated code.
2. `api-running.png` — the server startup output.
3. `sample-requests.png` — `demo/sample-requests.sh` output, or Postman.
4. `tests-passing.png` — `npm test` output.

---

## Verification

Run in order; each step must pass before moving on:

1. `cd homework-1 && npm install`
2. `npm test` — all tests green.
3. `npm start` — server logs `listening on :3000`.
4. `bash demo/sample-requests.sh` in a second terminal — walks every endpoint and prints the failure cases; check the 201/200/400/404 codes and that the balance matches the seeded data by hand.
5. Spot-check the four curl commands verbatim from TASKS.md lines 158–177 — they must work exactly as written.
6. Confirm `git status` shows no `node_modules/`.

---

## Submission — move to the personal `emraftis` fork

This clone currently points at `emr-pliant/ai-course` (your work account's fork of `Alexey-Popov/gen-ai-software-engineering`). The submission moves to your personal account instead.

**You do, before we push** — neither `gh` nor an SSH key is installed here, so I cannot create the fork or authenticate:

1. On GitHub as **`emraftis`**, fork `Alexey-Popov/gen-ai-software-engineering`. Tell me the resulting repo name if you rename it.
2. Set up push auth for `emraftis` (install `gh` and `gh auth login`, add an SSH key, or generate a PAT). Note the osxkeychain helper may already hold `emr-pliant` credentials for `github.com` — a stale entry there will silently push as the wrong account.
3. Set a commit identity — ⚠️ **blocker:** `git config user.name` and `user.email` are unset both locally *and* globally, so any commit fails outright. Use the email tied to the `emraftis` account so the commits attribute correctly.

**I do, once the fork exists:**

4. Repoint remotes — `origin` → the `emraftis` fork, and add `upstream` → `Alexey-Popov/gen-ai-software-engineering` (read-only, for pulling later assignments). The `emr-pliant` remote is dropped so nothing can push to your work account by accident.
5. Recreate `homework-1-submission` off the fork's `main`, commit the homework-1 work, push to `origin`.
6. Open a PR **into `main` of the `emraftis` fork** — *not* upstream; the course README explicitly rejects PRs to the original repo. Body: implementation summary, AI tools and prompts used, challenges, and 3–5 embedded screenshots. Add `Alexey-Popov` as reviewer; labels `homework-1`, `ready-for-review`.

The code and documentation work (everything above this section) does not depend on any of this and can proceed immediately.
