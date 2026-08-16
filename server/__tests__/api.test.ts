import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import crypto from "node:crypto";
import { createApp } from "../app.js";
import { db } from "../db/postgres.js";
import { books, ensureIndexes } from "../db/mongo.js";

const OWNER = "dev:test-owner:owner@example.com";
const BORROWER = "dev:test-borrower:borrower@example.com";
const OTHER = "dev:test-other:other@example.com";

let server: Server;
let base: string;

async function call(
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

const listing = {
  title: "A Test Book About Testing",
  author: "Test Author",
  description: "A description long enough to satisfy the twenty character minimum rule.",
  genres: ["engineering"],
  tags: ["testing"],
  language: "English",
  condition: "good" as const,
  pricePerWeek: 5000,
  depositAmount: 20000,
  location: { city: "Pune", pincode: "411001" },
};

beforeAll(async () => {
  process.env.ALLOW_DEV_TOKENS = "true";
  await ensureIndexes();
  const collection = await books();
  await collection.deleteMany({ ownerUid: { $in: ["test-owner", "test-borrower", "test-other"] } });
  await db("ledger_entries").whereIn("uid", ["test-owner", "test-borrower", "test-other"]).del();
  await db("borrow_requests").whereIn("owner_uid", ["test-owner", "test-borrower", "test-other"]).del();
  await db("users").whereIn("uid", ["test-owner", "test-borrower", "test-other"]).del();

  server = createApp().listen(0);
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  server?.close();
  await db.destroy();
});

describe("health", () => {
  it("reports both stores", async () => {
    const { status, body } = await call("/api/health");
    expect(status).toBe(200);
    expect(body.services).toEqual({ postgres: true, mongodb: true });
  });
});

describe("auth", () => {
  it("rejects an unauthenticated write", async () => {
    const { status } = await call("/api/books", { method: "POST", body: listing });
    expect(status).toBe(401);
  });
});

describe("books", () => {
  it("rejects an invalid listing with field level detail", async () => {
    const { status, body } = await call("/api/books", {
      method: "POST",
      token: OWNER,
      body: { ...listing, description: "too short", pricePerWeek: -5 },
    });
    expect(status).toBe(422);
    const paths = body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toContain("description");
    expect(paths).toContain("pricePerWeek");
  });

  it("creates, finds by full text search, and blocks edits by a stranger", async () => {
    const created = await call("/api/books", { method: "POST", token: OWNER, body: listing });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const found = await call("/api/books?q=Testing&sort=relevance");
    expect(found.status).toBe(200);
    expect(found.body.items.some((b: { id: string }) => b.id === id)).toBe(true);

    const filtered = await call("/api/books?city=Pune&condition=good&maxPrice=6000");
    expect(filtered.body.items.some((b: { id: string }) => b.id === id)).toBe(true);

    const stranger = await call(`/api/books/${id}`, {
      method: "PATCH",
      token: OTHER,
      body: { title: "Hijacked" },
    });
    expect(stranger.status).toBe(403);
  });
});

describe("borrow lifecycle", () => {
  it("runs request through payment to return, and refuses illegal moves", async () => {
    const created = await call("/api/books", { method: "POST", token: OWNER, body: listing });
    const bookId = created.body.id;

    const own = await call("/api/borrows", {
      method: "POST",
      token: OWNER,
      body: { bookId, weeks: 2 },
    });
    expect(own.status).toBe(400);

    const requested = await call("/api/borrows", {
      method: "POST",
      token: BORROWER,
      body: { bookId, weeks: 2 },
    });
    expect(requested.status).toBe(201);
    expect(requested.body.rent_amount).toBe(10000);
    const borrowId = requested.body.id;

    const second = await call("/api/borrows", {
      method: "POST",
      token: OTHER,
      body: { bookId, weeks: 1 },
    });
    expect(second.status).toBe(409);

    const earlyPay = await call("/api/payments/order", {
      method: "POST",
      token: BORROWER,
      body: { borrowRequestId: borrowId },
    });
    expect(earlyPay.status).toBe(409);

    const wrongApprover = await call(`/api/borrows/${borrowId}/approve`, {
      method: "POST",
      token: OTHER,
      body: {},
    });
    expect(wrongApprover.status).toBe(403);

    const approved = await call(`/api/borrows/${borrowId}/approve`, {
      method: "POST",
      token: OWNER,
      body: {},
    });
    expect(approved.status).toBe(200);
    expect(approved.body.status).toBe("approved");

    const order = await call("/api/payments/order", {
      method: "POST",
      token: BORROWER,
      body: { borrowRequestId: borrowId },
    });
    expect(order.status).toBe(200);
    expect(order.body.amount).toBe(30000);

    const badSig = await call("/api/payments/verify", {
      method: "POST",
      token: BORROWER,
      body: {
        borrowRequestId: borrowId,
        razorpayOrderId: order.body.orderId,
        razorpayPaymentId: "pay_test_1",
        razorpaySignature: "deadbeefdeadbeef",
      },
    });
    expect(badSig.status).toBe(400);

    const secret = process.env.RAZORPAY_KEY_SECRET ?? "mock-key-secret";
    const signature = crypto
      .createHmac("sha256", secret)
      .update(`${order.body.orderId}|pay_test_2`)
      .digest("hex");

    const verified = await call("/api/payments/verify", {
      method: "POST",
      token: BORROWER,
      body: {
        borrowRequestId: borrowId,
        razorpayOrderId: order.body.orderId,
        razorpayPaymentId: "pay_test_2",
        razorpaySignature: signature,
      },
    });
    expect(verified.status).toBe(200);

    const event = {
      id: `evt_${crypto.randomBytes(6).toString("hex")}`,
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_test_2", order_id: order.body.orderId } } },
    };
    const raw = JSON.stringify(event);
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? secret;
    const webhookSig = crypto.createHmac("sha256", webhookSecret).update(raw).digest("hex");

    const hook = await fetch(`${base}/api/payments/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-razorpay-signature": webhookSig },
      body: raw,
    });
    expect(hook.status).toBe(200);
    expect(await hook.json()).toEqual({ status: "ok" });

    const replay = await fetch(`${base}/api/payments/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-razorpay-signature": webhookSig },
      body: raw,
    });
    expect(await replay.json()).toEqual({ status: "duplicate" });

    const forged = await fetch(`${base}/api/payments/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-razorpay-signature": "nope" },
      body: raw,
    });
    expect(forged.status).toBe(401);

    const mine = await call("/api/borrows/mine", { token: BORROWER });
    const active = mine.body.items.find((r: { id: string }) => r.id === borrowId);
    expect(active.status).toBe("active");

    const bookAfter = await call(`/api/books/${bookId}`);
    expect(bookAfter.body.status).toBe("borrowed");

    const ledger = await db("ledger_entries").where({ borrow_request_id: borrowId });
    expect(ledger.map((l) => l.reason).sort()).toEqual(["deposit", "rent"]);

    const returned = await call(`/api/borrows/${borrowId}/return`, {
      method: "POST",
      token: OWNER,
      body: {},
    });
    expect(returned.status).toBe(200);
    expect(returned.body.status).toBe("returned");

    const refund = await db("ledger_entries").where({
      borrow_request_id: borrowId,
      reason: "deposit_refund",
    });
    expect(refund).toHaveLength(1);
    expect(refund[0].direction).toBe("credit");
    expect(refund[0].amount).toBe(20000);
    expect(returned.body.late_fee).toBe(0);
    expect(returned.body.refunded).toBe(20000);

    const balance = await db("ledger_entries")
      .where({ borrow_request_id: borrowId })
      .select("direction", "amount");
    const net = balance.reduce(
      (total, entry) => total + (entry.direction === "debit" ? entry.amount : -entry.amount),
      0,
    );
    expect(net).toBe(10000);

    const available = await call(`/api/books/${bookId}`);
    expect(available.body.status).toBe("available");

    const again = await call(`/api/borrows/${borrowId}/return`, {
      method: "POST",
      token: OWNER,
      body: {},
    });
    expect(again.status).toBe(409);
  });
});
