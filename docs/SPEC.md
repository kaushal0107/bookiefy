# BookieFY — specification

A peer-to-peer book borrowing platform. Owners list books they are willing to
lend; borrowers discover them, request a loan, pay a rent fee plus a refundable
deposit, and return the book by a due date.

Originally built as a college project and lost with a stolen laptop. This is a
rebuild to the same specification and the same stack.

---

## 1. Stack

| Layer | Choice |
| --- | --- |
| Frontend | React, Vite, TypeScript |
| Styling | Tailwind CSS for layout and utilities, Styled Components for themed UI primitives |
| Identity | Firebase Authentication (email/password + Google) |
| File storage | Firebase Storage (book cover images) |
| Catalog store | MongoDB |
| Transaction store | PostgreSQL, accessed through Knex |
| API | Express on Node, deployed as a Vercel serverless function |
| Payments | Razorpay (orders, checkout, signature verification, webhooks) |

### Why three data stores

The single question this project has to answer well.

- **Firebase** owns identity. Auth is a solved problem with real security
  consequences; hand-rolling password storage and OAuth is not a good use of
  effort on a project this size.
- **MongoDB** owns the catalog. A book listing is heterogeneous — an art book
  has different meaningful fields than a textbook, tags and genres are
  open-ended, and listings are read far more often than written. Documents plus
  a text index fit that shape, and the schema can move without a migration.
- **PostgreSQL** owns money and obligations. A borrow is a state machine tied to
  payments, refunds and due dates. That needs transactions, foreign keys and
  constraints — exactly what a document store does not give you.

The rule: **anything that can cost someone money lives in Postgres.**

---

## 2. Roles

| Role | Can |
| --- | --- |
| Guest | Browse and search the catalog, view book detail |
| Member | Everything a guest can, plus list books, request borrows, pay, manage own loans |
| Owner | A member, in the context of a book they listed — approve or decline requests, mark returned |

There is no separate admin role. Ownership is per-book, derived from
`ownerUid`, not a global privilege.

---

## 3. Data models

### PostgreSQL (Knex migrations)

**`users`** — a local mirror of the Firebase identity, so transactional tables
can hold foreign keys.

| Column | Type | Notes |
| --- | --- | --- |
| `uid` | text PK | Firebase UID |
| `email` | text unique not null | |
| `display_name` | text | |
| `phone` | text | |
| `city` | text | |
| `created_at` / `updated_at` | timestamptz | |

**`borrow_requests`** — the core state machine.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `book_id` | text not null | MongoDB ObjectId as string |
| `book_title` | text not null | denormalised for history |
| `owner_uid` | text FK → users | |
| `borrower_uid` | text FK → users | |
| `status` | text not null | see state machine |
| `rent_amount` | integer not null | paise |
| `deposit_amount` | integer not null | paise |
| `start_date` / `due_date` | date | set on approval |
| `returned_at` | timestamptz | |
| `created_at` / `updated_at` | timestamptz | |

Constraints: `owner_uid <> borrower_uid`; amounts non-negative; a partial unique
index preventing two simultaneously open requests for the same book.

**`payments`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `borrow_request_id` | uuid FK → borrow_requests | |
| `provider` | text | `razorpay` or `mock` |
| `provider_order_id` | text unique | |
| `provider_payment_id` | text | |
| `amount` | integer | paise, rent + deposit |
| `currency` | text | `INR` |
| `status` | text | `created` → `paid` / `failed` / `refunded` |
| `raw_event` | jsonb | last webhook payload, for audit |
| `created_at` / `updated_at` | timestamptz | |

**`ledger_entries`** — append-only. Every money movement writes a row; nothing
is ever updated or deleted.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `payment_id` | uuid FK → payments | |
| `borrow_request_id` | uuid FK → borrow_requests | |
| `uid` | text FK → users | whose balance moved |
| `direction` | text | `debit` or `credit` |
| `amount` | integer | paise, always positive |
| `reason` | text | `rent`, `deposit`, `deposit_refund`, `late_fee` |
| `created_at` | timestamptz | |

**`webhook_events`** — idempotency guard, keyed by provider event id.

### MongoDB — `books`

```jsonc
{
  "_id": ObjectId,
  "ownerUid": "firebase-uid",
  "title": "The Design of Everyday Things",
  "author": "Don Norman",
  "isbn": "9780465050659",
  "description": "…",
  "genres": ["design", "psychology"],
  "tags": ["classic", "non-fiction"],
  "language": "English",
  "condition": "good",            // new | good | fair | worn
  "coverImageUrl": "https://…",
  "pricePerWeek": 4900,           // paise
  "depositAmount": 30000,         // paise
  "status": "available",          // available | borrowed | unlisted
  "location": { "city": "Pune", "pincode": "411001" },
  "createdAt": ISODate,
  "updatedAt": ISODate
}
```

Indexes: text index on `title`, `author`, `description`, `tags`;
`{ ownerUid: 1 }`; `{ status: 1, "location.city": 1 }`; `{ createdAt: -1 }`.

**Consistency note.** `books.status` is a cache of state that Postgres owns. The
borrow state machine is authoritative; the Mongo flag is updated after the
Postgres transaction commits, and a reconciliation script can rebuild it. This
is a deliberate trade — the alternative is a distributed transaction across two
engines, which is not worth it at this scale, and the failure mode (a book
showing as available when it is not) is caught at request time by the partial
unique index.

---

## 4. Borrow state machine

```
                 ┌────────────┐
                 │ requested  │  borrower asks
                 └─────┬──────┘
             owner     │     owner
             declines  │     approves
          ┌────────────┴─────────────┐
          ▼                          ▼
    ┌──────────┐              ┌─────────────┐
    │ declined │              │  approved   │  awaiting payment
    └──────────┘              └──────┬──────┘
                                     │ payment captured
                                     ▼
                              ┌─────────────┐
                              │   active    │  book is with borrower
                              └──────┬──────┘
                                     │ owner marks returned
                                     ▼
                              ┌─────────────┐
                              │  returned   │  deposit refunded
                              └─────────────┘
```

`cancelled` is reachable from `requested` and `approved` by the borrower.
Transitions are validated server-side; the client never sends a target status it
has not been offered.

---

## 5. API surface

All under `/api`. Authenticated routes expect `Authorization: Bearer <Firebase
ID token>`, verified with the Firebase Admin SDK.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | — | Liveness, reports DB connectivity |
| POST | `/auth/sync` | member | Upsert Firebase user into `users` |
| GET | `/books` | — | Search + filter + paginate the catalog |
| GET | `/books/mine` | member | Listings owned by caller |
| GET | `/books/:id` | — | Single listing |
| POST | `/books` | member | Create a listing |
| PATCH | `/books/:id` | owner | Edit a listing |
| DELETE | `/books/:id` | owner | Unlist |
| POST | `/borrows` | member | Request a borrow |
| GET | `/borrows/mine` | member | Requests the caller made |
| GET | `/borrows/incoming` | member | Requests against the caller's books |
| POST | `/borrows/:id/approve` | owner | Approve, set due date |
| POST | `/borrows/:id/decline` | owner | Decline |
| POST | `/borrows/:id/cancel` | borrower | Cancel |
| POST | `/borrows/:id/return` | owner | Mark returned, refund deposit |
| POST | `/payments/order` | borrower | Create a Razorpay order |
| POST | `/payments/verify` | borrower | Verify checkout signature |
| POST | `/payments/webhook` | signature | Razorpay webhook, idempotent |

Errors are `{ error: { code, message, details? } }` with conventional status
codes. Request bodies are validated with Zod at the route boundary.

---

## 6. Payment flow

1. Borrower opens an `approved` request and presses Pay.
2. `POST /payments/order` computes the amount **server-side** from the borrow
   record — never trusting a client-supplied figure — creates a Razorpay order
   and writes a `payments` row with status `created`.
3. Razorpay Checkout opens in the browser with the order id.
4. On success the client posts the handler payload to `/payments/verify`, which
   recomputes `HMAC_SHA256(order_id + "|" + payment_id, key_secret)` and
   compares it to the returned signature with a timing-safe comparison.
5. The webhook is the source of truth. `payment.captured` moves the payment to
   `paid`, transitions the borrow to `active`, and writes two ledger entries
   (rent, deposit) in a single Postgres transaction. `webhook_events` makes
   redelivery a no-op.
6. On return, the deposit is refunded and a `deposit_refund` credit is written.

**Without credentials.** If `RAZORPAY_KEY_ID` is unset the API uses a mock
provider implementing the same interface, including signature generation. The
whole flow is demoable locally with no Razorpay account.

---

## 7. Screens

| Route | Access | Contents |
| --- | --- | --- |
| `/` | public | Hero, search entry, recently listed |
| `/books` | public | Discovery — search, filters (genre, condition, city, price), sort, pagination |
| `/books/:id` | public | Detail, owner card, availability, borrow CTA |
| `/list` | member | Create listing, cover upload with preview |
| `/dashboard/listings` | member | Own listings, edit, unlist |
| `/dashboard/borrows` | member | Requests made, payment CTA, status timeline |
| `/dashboard/requests` | member | Incoming requests, approve/decline/return |
| `/login`, `/signup` | guest | Email + Google |
| `/profile` | member | Profile and city |

---

## 8. Non-functional

- **Validation** — Zod at every API boundary; the client shares the schemas.
- **Auth** — ID token verified server-side per request. Ownership checked
  against the resource, never inferred from a client claim.
- **Money** — integer paise everywhere. No floats.
- **Idempotency** — webhooks keyed by provider event id.
- **Accessibility** — labelled inputs, visible focus, keyboard-operable dialogs,
  `prefers-reduced-motion` respected.
- **Serverless** — DB clients cached on `globalThis` so warm invocations reuse
  connections; Postgres reached through a pooled endpoint.

---

## 9. Out of scope

Chat between users, delivery and logistics, ratings and reviews, multi-currency,
admin moderation. Named here so the boundary is a decision rather than an
omission.
