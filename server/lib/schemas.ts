import { z } from "zod";

export const bookConditions = ["new", "good", "fair", "worn"] as const;
export const bookStatuses = ["available", "borrowed", "unlisted"] as const;

export const moneyPaise = z
  .number()
  .int("Amount must be a whole number of paise.")
  .min(0, "Amount cannot be negative.")
  .max(50_000_00, "Amount is unrealistically high.");

export const bookInputSchema = z.object({
  title: z.string().trim().min(2).max(200),
  author: z.string().trim().min(2).max(120),
  isbn: z
    .string()
    .trim()
    .regex(/^[0-9-]{10,17}$/, "Enter a valid ISBN.")
    .optional()
    .or(z.literal("")),
  description: z.string().trim().min(20, "Give borrowers a little detail.").max(2000),
  genres: z.array(z.string().trim().min(2).max(40)).min(1).max(6),
  tags: z.array(z.string().trim().min(2).max(30)).max(10).default([]),
  language: z.string().trim().min(2).max(40).default("English"),
  condition: z.enum(bookConditions),
  coverImageUrl: z.string().url().optional().or(z.literal("")),
  pricePerWeek: moneyPaise,
  depositAmount: moneyPaise,
  location: z.object({
    city: z.string().trim().min(2).max(60),
    pincode: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter a 6 digit pincode.")
      .optional()
      .or(z.literal("")),
  }),
});

export const bookUpdateSchema = bookInputSchema.partial().extend({
  status: z.enum(bookStatuses).optional(),
});

export const bookQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  genre: z.string().trim().max(40).optional(),
  condition: z.enum(bookConditions).optional(),
  city: z.string().trim().max(60).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(["recent", "price_asc", "price_desc", "relevance"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export const borrowRequestSchema = z.object({
  bookId: z.string().regex(/^[a-f\d]{24}$/i, "Unknown book."),
  weeks: z.number().int().min(1).max(8).default(2),
  message: z.string().trim().max(500).optional(),
});

export const approveSchema = z.object({
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
    .optional(),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+()\d][\d\s-]{7,}$/, "Enter a valid phone number.")
    .optional()
    .or(z.literal("")),
  city: z.string().trim().min(2).max(60).optional(),
});

export const paymentOrderSchema = z.object({
  borrowRequestId: z.string().uuid(),
});

export const paymentVerifySchema = z.object({
  borrowRequestId: z.string().uuid(),
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(8),
});

export type BookInput = z.infer<typeof bookInputSchema>;
export type BookQuery = z.infer<typeof bookQuerySchema>;
export type BorrowRequestInput = z.infer<typeof borrowRequestSchema>;
