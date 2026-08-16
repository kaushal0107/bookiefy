import { Router } from "express";
import { bookInputSchema, bookQuerySchema, bookUpdateSchema } from "../lib/schemas.js";
import { currentUser, optionalAuth, requireAuth } from "../middleware/auth.js";
import * as service from "../services/books.js";

export const booksRouter = Router();

booksRouter.get("/", optionalAuth, async (req, res, next) => {
  try {
    res.json(await service.searchBooks(bookQuerySchema.parse(req.query)));
  } catch (error) {
    next(error);
  }
});

booksRouter.get("/mine", requireAuth, async (req, res, next) => {
  try {
    res.json({ items: await service.listByOwner(currentUser(req).uid) });
  } catch (error) {
    next(error);
  }
});

booksRouter.get("/:id", async (req, res, next) => {
  try {
    res.json(await service.getBook(String(req.params.id)));
  } catch (error) {
    next(error);
  }
});

booksRouter.post("/", requireAuth, async (req, res, next) => {
  try {
    const input = bookInputSchema.parse(req.body);
    res.status(201).json(await service.createBook(currentUser(req).uid, input));
  } catch (error) {
    next(error);
  }
});

booksRouter.patch("/:id", requireAuth, async (req, res, next) => {
  try {
    const patch = bookUpdateSchema.parse(req.body);
    res.json(await service.updateBook(String(req.params.id), currentUser(req).uid, patch));
  } catch (error) {
    next(error);
  }
});

booksRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    await service.unlistBook(String(req.params.id), currentUser(req).uid);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
