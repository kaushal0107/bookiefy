# BookieFY

A peer-to-peer book borrowing platform. Owners list books they are willing to lend;
borrowers discover them, request a loan, pay a weekly rent plus a refundable deposit,
and return the book by a due date.

**Stack:** React · Vite · TypeScript · Tailwind CSS · Styled Components · Firebase ·
MongoDB · PostgreSQL · Knex · Express · Node · Razorpay

Full specification in [`docs/SPEC.md`](docs/SPEC.md).

---

## Why three data stores

The question this project exists to answer well.

| Store | Owns | Because |
| --- | --- | --- |
| **Firebase** | Identity and cover images | Auth has real security consequences and is a solved problem |
| **MongoDB** | The book catalogue | Listings are heterogeneous, tags are open-ended, reads dominate writes |
| **PostgreSQL** | Borrows, payments, ledger | Money needs transactions, foreign keys and constraints |

The rule: **anything that can cost someone money lives in Postgres.**

`books.status` in Mongo is a cache of state Postgres owns. The alternative — a
distributed transaction across two engines — is not worth it at this scale, and the
failure mode is caught by a database constraint rather than hope.

## Constraints, not conventions

The schema refuses bad data instead of trusting the API to prevent it:

- a **partial unique index** on `book_id` where status is open, so double-booking is a
  constraint violation rather than a race the API has to win
- `owner_uid <> borrower_uid`, so nobody borrows their own book
- `status` and `reason` restricted to their allowed values
- ledger amounts strictly positive, borrow amounts non-negative

`ledger_entries` is append-only: every money movement inserts a row, nothing updates or
deletes, so history reconstructs a balance.

## Payments

1. Amounts are computed **server-side** from the borrow record. A client-supplied figure
   is never trusted.
2. Checkout signatures are verified with `crypto.timingSafeEqual`, not `===`.
3. **The webhook is the source of truth**, not the browser callback — a browser can close
   mid-redirect. Capture moves the payment to paid, transitions the borrow to active and
   writes both ledger entries in one transaction.
4. Replays are absorbed by inserting the provider event id into `webhook_events` and
   treating a conflict as already handled.

With no Razorpay keys present the API falls back to a mock provider implementing the same
interface, so the whole flow runs locally without an account.

## Running it

```bash
npm install
cp .env.example .env
npm run db:up        # postgres + mongo in docker
npm run migrate
npm run seed
npm run dev          # api on :4000, web on :5173
```

Without Firebase keys the sign-in page offers seeded demo accounts, so the app is fully
explorable out of the box. Dev tokens are refused when `NODE_ENV=production`.

```bash
npm test         # api suite against real postgres and mongo
npm run typecheck
npm run build
```

## Tests

`npm test` drives the real API against real databases rather than mocks, because most of
what matters here is constraints and transactions. It covers the happy path through to
deposit refund, plus the cases that matter more:

- borrowing your own book
- a second request on a book already held
- paying before approval
- a stranger approving someone else's request
- a forged checkout signature
- a forged webhook signature
- a replayed webhook
- late fee arithmetic, including the Date object Postgres returns rather than a string
- the ledger balancing to exactly the rent once a borrow completes

## Deploying

Built for Vercel: the Vite app is static, `api/index.ts` exports the same Express app as a
serverless handler, and `vercel.json` rewrites `/api/*` to it. Database clients are cached
on `globalThis` so warm invocations reuse connections instead of opening a pool per
request.

Managed services that suit this shape: Neon (Postgres, pooled endpoint), MongoDB Atlas,
Firebase. Set the variables from `.env.example` in the Vercel dashboard, point the
Razorpay webhook at `/api/payments/webhook`, and run migrations against the production
database once.

## Returns, late fees and refunds

Marking a book returned settles the money in one place:

1. The late fee is computed from the due date at ₹20 per started day overdue, capped at
   the deposit — the platform never ends up owing the borrower money it did not take.
2. The refund is `deposit − late fee`, issued through the Razorpay refund API against the
   original payment id. If no keys are configured the mock provider returns a refund id of
   the same shape.
3. Both movements are written to the ledger inside a Postgres transaction: a `late_fee`
   debit and a `deposit_refund` credit.

Summing the ledger for a completed borrow leaves exactly the rent, which the test suite
asserts rather than assumes.

The refund call happens **before** the transaction opens, deliberately. Holding a database
transaction open across a network call to a payment provider is how connection pools get
exhausted when that provider is slow.

## Known gaps

- No chat between owner and borrower; contact happens off-platform.
- Refunds are fire-and-forget: Razorpay refunds settle asynchronously and a
  `refund.processed` webhook should confirm them before the ledger treats them as final.
