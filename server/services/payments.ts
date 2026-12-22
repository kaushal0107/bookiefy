import crypto from "node:crypto";
import Razorpay from "razorpay";
import { db } from "../db/postgres.js";
import { ApiError } from "../lib/errors.js";
import type { PaymentRow } from "../lib/types.js";
import { getBorrow } from "./borrows.js";

const keyId = process.env.RAZORPAY_KEY_ID || undefined;
const keySecret = process.env.RAZORPAY_KEY_SECRET || undefined;
export const provider = keyId && keySecret ? "razorpay" : "mock";

const client =
  provider === "razorpay" ? new Razorpay({ key_id: keyId!, key_secret: keySecret! }) : null;

const signingSecret = keySecret ?? "mock-key-secret";
const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || signingSecret;

export function sign(payload: string): string {
  return crypto.createHmac("sha256", signingSecret).update(payload).digest("hex");
}

export function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createOrder(borrowRequestId: string, borrowerUid: string) {
  const borrow = await getBorrow(borrowRequestId);

  if (borrow.borrower_uid !== borrowerUid) {
    throw ApiError.forbidden("This request is not yours to pay for.");
  }
  if (borrow.status !== "approved") {
    throw ApiError.conflict("Only an approved request can be paid for.");
  }

  const existing = await db("payments")
    .where({ borrow_request_id: borrowRequestId })
    .whereIn("status", ["created", "paid"])
    .first();

  if (existing?.status === "paid") {
    throw ApiError.conflict("This request has already been paid for.");
  }
  if (existing) {
    return {
      orderId: existing.provider_order_id,
      amount: existing.amount,
      currency: existing.currency,
      provider,
      keyId: keyId ?? null,
    };
  }

  const amount = borrow.rent_amount + borrow.deposit_amount;
  const receipt = `bfy_${borrowRequestId.slice(0, 18)}`;

  const orderId =
    client === null
      ? `order_mock_${crypto.randomBytes(8).toString("hex")}`
      : (
          await client.orders.create({
            amount,
            currency: "INR",
            receipt,
            notes: { borrowRequestId, borrowerUid },
          })
        ).id;

  await db("payments").insert({
    borrow_request_id: borrowRequestId,
    provider,
    provider_order_id: orderId,
    amount,
    currency: "INR",
    status: "created",
  });

  return { orderId, amount, currency: "INR", provider, keyId: keyId ?? null };
}

export async function verifySignature(input: {
  borrowRequestId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  borrowerUid: string;
}): Promise<PaymentRow> {
  const payment = await db("payments")
    .where({ provider_order_id: input.razorpayOrderId })
    .first();

  if (!payment) throw ApiError.notFound("Unknown order.");
  if (payment.borrow_request_id !== input.borrowRequestId) {
    throw ApiError.badRequest("Order does not belong to this request.");
  }

  const borrow = await getBorrow(input.borrowRequestId);
  if (borrow.borrower_uid !== input.borrowerUid) {
    throw ApiError.forbidden("This request is not yours.");
  }

  const expected = sign(`${input.razorpayOrderId}|${input.razorpayPaymentId}`);
  if (!timingSafeEqual(expected, input.razorpaySignature)) {
    await db("payments").where({ id: payment.id }).update({
      status: "failed",
      updated_at: db.fn.now(),
    });
    throw ApiError.badRequest("Payment signature did not verify.");
  }

  const [updated] = await db("payments")
    .where({ id: payment.id })
    .update({
      provider_payment_id: input.razorpayPaymentId,
      updated_at: db.fn.now(),
    })
    .returning("*");

  return updated as PaymentRow;
}

export function verifyWebhookSignature(rawBody: Buffer | undefined, signature: string): boolean {
  if (!rawBody) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return timingSafeEqual(expected, signature);
}

export async function markPaid(orderId: string, paymentId: string, rawEvent: unknown) {
  const [updated] = await db("payments")
    .where({ provider_order_id: orderId })
    .update({
      status: "paid",
      provider_payment_id: paymentId,
      raw_event: JSON.stringify(rawEvent),
      updated_at: db.fn.now(),
    })
    .returning("*");
  return updated as PaymentRow | undefined;
}

export interface RefundOutcome {
  refunded: number;
  withheld: number;
  providerRefundId: string | null;
}

export async function refundDeposit(
  paymentId: string,
  depositAmount: number,
  lateFee: number,
): Promise<RefundOutcome> {
  const refundable = Math.max(0, depositAmount - lateFee);
  if (refundable === 0) {
    return { refunded: 0, withheld: depositAmount, providerRefundId: null };
  }

  const payment = await db("payments").where({ id: paymentId }).first();
  if (!payment?.provider_payment_id || client === null) {
    return {
      refunded: refundable,
      withheld: depositAmount - refundable,
      providerRefundId: `rfnd_mock_${crypto.randomBytes(6).toString("hex")}`,
    };
  }

  const refund = await client.payments.refund(payment.provider_payment_id, {
    amount: refundable,
    speed: "normal",
    notes: { reason: lateFee > 0 ? "deposit_less_late_fee" : "deposit_refund" },
  });

  return {
    refunded: refundable,
    withheld: depositAmount - refundable,
    providerRefundId: refund.id ?? null,
  };
}

export async function alreadyHandled(eventId: string): Promise<boolean> {
  const inserted = await db("webhook_events")
    .insert({ event_id: eventId, provider })
    .onConflict("event_id")
    .ignore()
    .returning("event_id");
  return inserted.length === 0;
}
