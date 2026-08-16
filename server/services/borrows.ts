import { db } from "../db/postgres.js";
import { ApiError } from "../lib/errors.js";
import type { BorrowRequestRow, BorrowStatus } from "../lib/types.js";
import { getBook, setBookStatus } from "./books.js";
import { refundDeposit } from "./payments.js";

const TRANSITIONS: Record<BorrowStatus, BorrowStatus[]> = {
  requested: ["approved", "declined", "cancelled"],
  approved: ["active", "cancelled", "declined"],
  active: ["returned"],
  returned: [],
  declined: [],
  cancelled: [],
};

export function assertTransition(from: BorrowStatus, to: BorrowStatus) {
  if (!TRANSITIONS[from].includes(to)) {
    throw ApiError.conflict(`A ${from} request cannot become ${to}.`);
  }
}

const LATE_FEE_PER_DAY = 2000;

export function lateFeeFor(dueDate: string | Date | null, returnedAt: Date): number {
  if (!dueDate) return 0;
  const iso = dueDate instanceof Date ? dueDate.toISOString() : String(dueDate);
  const due = new Date(`${iso.slice(0, 10)}T23:59:59Z`);
  const overdueMs = returnedAt.getTime() - due.getTime();
  if (overdueMs <= 0) return 0;
  return Math.ceil(overdueMs / 86_400_000) * LATE_FEE_PER_DAY;
}

function addWeeks(weeks: number): string {
  const date = new Date();
  date.setDate(date.getDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

export async function createBorrowRequest(borrowerUid: string, bookId: string, weeks: number) {
  const book = await getBook(bookId);

  if (book.ownerUid === borrowerUid) {
    throw ApiError.badRequest("You cannot borrow your own book.");
  }
  if (book.status !== "available") {
    throw ApiError.conflict("This book is not available right now.");
  }

  await db("users").insert({ uid: book.ownerUid, email: `${book.ownerUid}@placeholder.local` }).onConflict("uid").ignore();

  const rent = book.pricePerWeek * weeks;

  try {
    const [row] = await db("borrow_requests")
      .insert({
        book_id: bookId,
        book_title: book.title,
        owner_uid: book.ownerUid,
        borrower_uid: borrowerUid,
        status: "requested",
        rent_amount: rent,
        deposit_amount: book.depositAmount,
        due_date: addWeeks(weeks),
      })
      .returning("*");
    return row as BorrowRequestRow;
  } catch (error) {
    const message = String((error as Error).message);
    if (message.includes("borrow_requests_one_open_per_book")) {
      throw ApiError.conflict("Someone else already has an open request for this book.");
    }
    throw error;
  }
}

export async function getBorrow(id: string): Promise<BorrowRequestRow> {
  const row = await db("borrow_requests").where({ id }).first();
  if (!row) throw ApiError.notFound("That request does not exist.");
  return row as BorrowRequestRow;
}

export async function listMine(uid: string) {
  return db("borrow_requests").where({ borrower_uid: uid }).orderBy("created_at", "desc");
}

export async function listIncoming(uid: string) {
  return db("borrow_requests").where({ owner_uid: uid }).orderBy("created_at", "desc");
}

async function requireOwner(id: string, uid: string) {
  const row = await getBorrow(id);
  if (row.owner_uid !== uid) throw ApiError.forbidden("This request is not against your book.");
  return row;
}

async function requireBorrower(id: string, uid: string) {
  const row = await getBorrow(id);
  if (row.borrower_uid !== uid) throw ApiError.forbidden("This request is not yours.");
  return row;
}

export async function approve(id: string, ownerUid: string, dueDate?: string) {
  const row = await requireOwner(id, ownerUid);
  assertTransition(row.status, "approved");

  const [updated] = await db("borrow_requests")
    .where({ id })
    .update({
      status: "approved",
      start_date: new Date().toISOString().slice(0, 10),
      due_date: dueDate ?? row.due_date,
      updated_at: db.fn.now(),
    })
    .returning("*");
  return updated as BorrowRequestRow;
}

export async function decline(id: string, ownerUid: string) {
  const row = await requireOwner(id, ownerUid);
  assertTransition(row.status, "declined");
  const [updated] = await db("borrow_requests")
    .where({ id })
    .update({ status: "declined", updated_at: db.fn.now() })
    .returning("*");
  return updated as BorrowRequestRow;
}

export async function cancel(id: string, borrowerUid: string) {
  const row = await requireBorrower(id, borrowerUid);
  assertTransition(row.status, "cancelled");
  const [updated] = await db("borrow_requests")
    .where({ id })
    .update({ status: "cancelled", updated_at: db.fn.now() })
    .returning("*");
  return updated as BorrowRequestRow;
}

export async function markReturned(id: string, ownerUid: string) {
  const row = await requireOwner(id, ownerUid);
  assertTransition(row.status, "returned");

  const returnedAt = new Date();
  const lateFee = Math.min(lateFeeFor(row.due_date, returnedAt), row.deposit_amount);
  const payment = await db("payments").where({ borrow_request_id: id, status: "paid" }).first();

  let outcome = { refunded: 0, withheld: 0, providerRefundId: null as string | null };
  if (payment && row.deposit_amount > 0) {
    outcome = await refundDeposit(payment.id, row.deposit_amount, lateFee);
  }

  const updated = await db.transaction(async (trx) => {
    const [result] = await trx("borrow_requests")
      .where({ id })
      .update({ status: "returned", returned_at: returnedAt, updated_at: trx.fn.now() })
      .returning("*");

    if (payment && row.deposit_amount > 0) {
      const entries = [];
      if (lateFee > 0) {
        entries.push({
          payment_id: payment.id,
          borrow_request_id: id,
          uid: row.borrower_uid,
          direction: "debit" as const,
          amount: lateFee,
          reason: "late_fee" as const,
        });
      }
      if (outcome.refunded > 0) {
        entries.push({
          payment_id: payment.id,
          borrow_request_id: id,
          uid: row.borrower_uid,
          direction: "credit" as const,
          amount: outcome.refunded,
          reason: "deposit_refund" as const,
        });
      }
      if (entries.length > 0) await trx("ledger_entries").insert(entries);

      await trx("payments").where({ id: payment.id }).update({
        status: "refunded",
        updated_at: trx.fn.now(),
      });
    }

    return result as BorrowRequestRow;
  });

  await setBookStatus(row.book_id, "available");
  return { ...updated, late_fee: lateFee, refunded: outcome.refunded };
}

export async function activateAfterPayment(borrowRequestId: string, paymentId: string) {
  const row = await getBorrow(borrowRequestId);
  if (row.status === "active") return row;
  assertTransition(row.status, "active");

  const updated = await db.transaction(async (trx) => {
    const [result] = await trx("borrow_requests")
      .where({ id: borrowRequestId })
      .update({ status: "active", updated_at: trx.fn.now() })
      .returning("*");

    const entries: Array<{
      payment_id: string;
      borrow_request_id: string;
      uid: string;
      direction: "debit" | "credit";
      amount: number;
      reason: "rent" | "deposit" | "deposit_refund" | "late_fee";
    }> = [
      {
        payment_id: paymentId,
        borrow_request_id: borrowRequestId,
        uid: row.borrower_uid,
        direction: "debit",
        amount: row.rent_amount,
        reason: "rent",
      },
    ];
    if (row.deposit_amount > 0) {
      entries.push({
        payment_id: paymentId,
        borrow_request_id: borrowRequestId,
        uid: row.borrower_uid,
        direction: "debit",
        amount: row.deposit_amount,
        reason: "deposit",
      });
    }
    await trx("ledger_entries").insert(entries);

    return result as BorrowRequestRow;
  });

  await setBookStatus(row.book_id, "borrowed");
  return updated;
}
