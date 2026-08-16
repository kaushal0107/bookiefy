import { Router } from "express";
import { approveSchema, borrowRequestSchema } from "../lib/schemas.js";
import { currentUser, requireAuth } from "../middleware/auth.js";
import * as service from "../services/borrows.js";

export const borrowsRouter = Router();

borrowsRouter.use(requireAuth);

borrowsRouter.post("/", async (req, res, next) => {
  try {
    const input = borrowRequestSchema.parse(req.body);
    const row = await service.createBorrowRequest(currentUser(req).uid, input.bookId, input.weeks);
    res.status(201).json(row);
  } catch (error) {
    next(error);
  }
});

borrowsRouter.get("/mine", async (req, res, next) => {
  try {
    res.json({ items: await service.listMine(currentUser(req).uid) });
  } catch (error) {
    next(error);
  }
});

borrowsRouter.get("/incoming", async (req, res, next) => {
  try {
    res.json({ items: await service.listIncoming(currentUser(req).uid) });
  } catch (error) {
    next(error);
  }
});

borrowsRouter.post("/:id/approve", async (req, res, next) => {
  try {
    const { dueDate } = approveSchema.parse(req.body ?? {});
    res.json(await service.approve(req.params.id, currentUser(req).uid, dueDate));
  } catch (error) {
    next(error);
  }
});

borrowsRouter.post("/:id/decline", async (req, res, next) => {
  try {
    res.json(await service.decline(req.params.id, currentUser(req).uid));
  } catch (error) {
    next(error);
  }
});

borrowsRouter.post("/:id/cancel", async (req, res, next) => {
  try {
    res.json(await service.cancel(req.params.id, currentUser(req).uid));
  } catch (error) {
    next(error);
  }
});

borrowsRouter.post("/:id/return", async (req, res, next) => {
  try {
    res.json(await service.markReturned(req.params.id, currentUser(req).uid));
  } catch (error) {
    next(error);
  }
});
