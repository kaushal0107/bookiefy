/**
 * In-browser stand-in for the Express API, used only by the hosted demo build.
 *
 * It validates with the same Zod schemas as the server and follows the same
 * borrow lifecycle, late-fee and deposit rules. Data lives in localStorage and
 * payments are simulated, so the demo needs no databases or provider keys.
 */
import { ZodError } from "zod";
import { bookInputSchema, bookQuerySchema, borrowRequestSchema } from "../../server/lib/schemas";
import type { Book, BorrowRequest, BorrowStatus } from "../lib/types";
import { seedBooks, seedBorrows } from "./seed";

const STORE_KEY = "bookiefy.demo-data.v1";
const DAY = 86_400_000;
const LATE_FEE_PER_DAY = 2000;

interface DemoData {
  books: Book[];
  borrows: BorrowRequest[];
}

export class DemoError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const TRANSITIONS: Record<BorrowStatus, BorrowStatus[]> = {
  requested: ["approved", "declined", "cancelled"],
  approved: ["active", "cancelled", "declined"],
  active: ["returned"],
  returned: [],
  declined: [],
  cancelled: [],
};

const OPEN: BorrowStatus[] = ["requested", "approved", "active"];

function load(): DemoData {
  try {
    const stored = localStorage.getItem(STORE_KEY);
    if (stored) return JSON.parse(stored) as DemoData;
  } catch {
    // Fall through to fresh sample data.
  }
  return { books: seedBooks(), borrows: seedBorrows() };
}

let data = load();

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch {
    // Storage can be full or blocked; the demo still works for this visit.
  }
}

export function resetDemo() {
  data = { books: seedBooks(), borrows: seedBorrows() };
  save();
}

function hex(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length / 2));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function requireUid(token: string | null): string {
  const uid = token?.startsWith("dev:") ? token.split(":")[1] : null;
  if (!uid) throw new DemoError(401, "unauthorized", "Sign in to continue.");
  return uid;
}

function findBook(id: string): Book {
  const book = data.books.find((item) => item.id === id);
  if (!book) throw new DemoError(404, "not_found", "That book does not exist.");
  return book;
}

function findBorrow(id: string): BorrowRequest {
  const row = data.borrows.find((item) => item.id === id);
  if (!row) throw new DemoError(404, "not_found", "That request does not exist.");
  return row;
}

function move(row: BorrowRequest, to: BorrowStatus) {
  if (!TRANSITIONS[row.status].includes(to)) {
    throw new DemoError(409, "conflict", `A ${row.status} request cannot become ${to}.`);
  }
  row.status = to;
}

function lateFee(row: BorrowRequest): number {
  if (!row.due_date) return 0;
  const overdue = Date.now() - new Date(`${row.due_date.slice(0, 10)}T23:59:59Z`).getTime();
  if (overdue <= 0) return 0;
  return Math.min(Math.ceil(overdue / DAY) * LATE_FEE_PER_DAY, row.deposit_amount);
}

function searchBooks(params: URLSearchParams) {
  const query = bookQuerySchema.parse(Object.fromEntries(params));
  const words = (query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);

  const matches = data.books.filter((book) => {
    if (book.status === "unlisted") return false;
    if (query.genre && !book.genres.includes(query.genre)) return false;
    if (query.condition && book.condition !== query.condition) return false;
    if (query.city && book.location.city.toLowerCase() !== query.city.toLowerCase()) return false;
    if (query.maxPrice !== undefined && book.pricePerWeek > query.maxPrice) return false;
    if (words.length === 0) return true;
    const text = [book.title, book.author, book.description, ...book.tags].join(" ").toLowerCase();
    return words.some((word) => text.includes(word));
  });

  matches.sort((a, b) => {
    if (query.sort === "price_asc") return a.pricePerWeek - b.pricePerWeek;
    if (query.sort === "price_desc") return b.pricePerWeek - a.pricePerWeek;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const start = (query.page - 1) * query.limit;
  return {
    items: matches.slice(start, start + query.limit),
    page: query.page,
    limit: query.limit,
    total: matches.length,
    pages: Math.max(1, Math.ceil(matches.length / query.limit)),
  };
}

function createBook(uid: string, body: unknown): Book {
  const input = bookInputSchema.parse(body);
  const now = new Date().toISOString();
  const book: Book = {
    ...input,
    id: hex(24),
    ownerUid: uid,
    isbn: input.isbn || undefined,
    coverImageUrl: input.coverImageUrl || undefined,
    location: { city: input.location.city, pincode: input.location.pincode || undefined },
    status: "available",
    createdAt: now,
    updatedAt: now,
  };
  data.books.unshift(book);
  return book;
}

function createBorrow(uid: string, body: unknown): BorrowRequest {
  const { bookId, weeks } = borrowRequestSchema.parse(body);
  const book = findBook(bookId);
  if (book.ownerUid === uid) {
    throw new DemoError(400, "bad_request", "You cannot borrow your own book.");
  }
  if (book.status !== "available") {
    throw new DemoError(409, "conflict", "This book is not available right now.");
  }
  if (data.borrows.some((row) => row.book_id === bookId && OPEN.includes(row.status))) {
    throw new DemoError(409, "conflict", "Someone else already has an open request for this book.");
  }
  const row: BorrowRequest = {
    id: crypto.randomUUID(),
    book_id: bookId,
    book_title: book.title,
    owner_uid: book.ownerUid,
    borrower_uid: uid,
    status: "requested",
    rent_amount: book.pricePerWeek * weeks,
    deposit_amount: book.depositAmount,
    start_date: null,
    due_date: new Date(Date.now() + weeks * 7 * DAY).toISOString().slice(0, 10),
    returned_at: null,
    created_at: new Date().toISOString(),
  };
  data.borrows.unshift(row);
  return row;
}

function borrowAction(uid: string, id: string, action: string) {
  const row = findBorrow(id);
  const borrowerAction = action === "cancel";
  if ((borrowerAction ? row.borrower_uid : row.owner_uid) !== uid) {
    throw new DemoError(
      403,
      "forbidden",
      borrowerAction ? "This request is not yours." : "This request is not against your book.",
    );
  }

  if (action === "approve") {
    move(row, "approved");
    row.start_date = new Date().toISOString().slice(0, 10);
    return row;
  }
  if (action === "decline") {
    move(row, "declined");
    return row;
  }
  if (action === "cancel") {
    move(row, "cancelled");
    return row;
  }
  if (action === "return") {
    const fee = lateFee(row);
    move(row, "returned");
    row.returned_at = new Date().toISOString();
    findBook(row.book_id).status = "available";
    return { ...row, late_fee: fee, refunded: row.deposit_amount - fee };
  }
  throw new DemoError(404, "not_found", "No such endpoint.");
}

function pay(uid: string, body: unknown) {
  const { borrowRequestId } = body as { borrowRequestId: string };
  const row = findBorrow(borrowRequestId);
  if (row.borrower_uid !== uid) {
    throw new DemoError(403, "forbidden", "This request is not yours to pay for.");
  }
  move(row, "active");
  findBook(row.book_id).status = "borrowed";
  return { paid: true };
}

function route(method: string, path: string, body: unknown, token: string | null): unknown {
  const url = new URL(path, "https://demo.local");
  const [resource, id, action] = url.pathname.split("/").filter(Boolean);

  if (resource === "books") {
    if (method === "GET" && !id) return searchBooks(url.searchParams);
    if (method === "GET" && id === "mine") {
      const uid = requireUid(token);
      return { items: data.books.filter((book) => book.ownerUid === uid) };
    }
    if (method === "GET") return findBook(id);

    const uid = requireUid(token);
    if (method === "POST") return createBook(uid, body);
    if (method === "DELETE") {
      const book = findBook(id);
      if (book.ownerUid !== uid) {
        throw new DemoError(403, "forbidden", "This listing is not yours.");
      }
      if (book.status === "borrowed") {
        throw new DemoError(409, "conflict", "This book is out on loan. Mark it returned first.");
      }
      book.status = "unlisted";
      return undefined;
    }
  }

  if (resource === "borrows") {
    const uid = requireUid(token);
    if (method === "GET" && id === "mine") {
      return { items: data.borrows.filter((row) => row.borrower_uid === uid) };
    }
    if (method === "GET" && id === "incoming") {
      return { items: data.borrows.filter((row) => row.owner_uid === uid) };
    }
    if (method === "POST" && !id) return createBorrow(uid, body);
    if (method === "POST" && action) return borrowAction(uid, id, action);
  }

  if (resource === "payments" && id === "simulate" && method === "POST") {
    return pay(requireUid(token), body);
  }

  throw new DemoError(404, "not_found", "No such endpoint.");
}

export async function demoRequest<T>(
  method: string,
  path: string,
  body: unknown,
  token: string | null,
): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  try {
    const result = route(method, path, body, token);
    save();
    return structuredClone(result) as T;
  } catch (error) {
    if (error instanceof ZodError) {
      throw new DemoError(
        422,
        "validation_failed",
        "Please check the submitted values.",
        error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      );
    }
    throw error;
  }
}
