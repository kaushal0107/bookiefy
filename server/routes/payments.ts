import { Router, type Request } from "express";
import { paymentOrderSchema, paymentVerifySchema } from "../lib/schemas.js";
import { currentUser, requireAuth } from "../middleware/auth.js";
import { ApiError } from "../lib/errors.js";
import * as payments from "../services/payments.js";
import { activateAfterPayment } from "../services/borrows.js";

export const paymentsRouter = Router();

paymentsRouter.post("/order", requireAuth, async (req, res, next) => {
  try {
    const { borrowRequestId } = paymentOrderSchema.parse(req.body);
    res.json(await payments.createOrder(borrowRequestId, currentUser(req).uid));
  } catch (error) {
    next(error);
  }
});

paymentsRouter.post("/verify", requireAuth, async (req, res, next) => {
  try {
    const input = paymentVerifySchema.parse(req.body);
    const payment = await payments.verifySignature({
      ...input,
      borrowerUid: currentUser(req).uid,
    });
    res.json({ verified: true, paymentId: payment.id });
  } catch (error) {
    next(error);
  }
});

paymentsRouter.post("/webhook", async (req, res, next) => {
  try {
    const signature = req.header("x-razorpay-signature") ?? "";
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if (!payments.verifyWebhookSignature(rawBody, signature)) {
      throw ApiError.unauthorized("Webhook signature did not verify.");
    }

    const event = req.body as {
      event?: string;
      id?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    };

    const eventId = event.id ?? req.header("x-razorpay-event-id");
    if (!eventId) throw ApiError.badRequest("Missing event id.");

    if (await payments.alreadyHandled(eventId)) {
      res.json({ status: "duplicate" });
      return;
    }

    if (event.event !== "payment.captured") {
      res.json({ status: "ignored" });
      return;
    }

    const entity = event.payload?.payment?.entity;
    if (!entity?.order_id || !entity.id) throw ApiError.badRequest("Malformed payload.");

    const payment = await payments.markPaid(entity.order_id, entity.id, event);
    if (!payment) throw ApiError.notFound("Unknown order.");

    await activateAfterPayment(payment.borrow_request_id, payment.id);
    res.json({ status: "ok" });
  } catch (error) {
    next(error);
  }
});
