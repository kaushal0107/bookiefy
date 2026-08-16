import type { ObjectId } from "mongodb";

export type BookCondition = "new" | "good" | "fair" | "worn";
export type BookStatus = "available" | "borrowed" | "unlisted";

export interface BookLocation {
  city: string;
  pincode?: string;
}

export interface BookDocument {
  _id?: ObjectId;
  ownerUid: string;
  title: string;
  author: string;
  isbn?: string;
  description: string;
  genres: string[];
  tags: string[];
  language: string;
  condition: BookCondition;
  coverImageUrl?: string;
  pricePerWeek: number;
  depositAmount: number;
  status: BookStatus;
  location: BookLocation;
  createdAt: Date;
  updatedAt: Date;
}

export type BorrowStatus =
  | "requested"
  | "approved"
  | "active"
  | "returned"
  | "declined"
  | "cancelled";

export interface BorrowRequestRow {
  id: string;
  book_id: string;
  book_title: string;
  owner_uid: string;
  borrower_uid: string;
  status: BorrowStatus;
  rent_amount: number;
  deposit_amount: number;
  start_date: string | null;
  due_date: string | null;
  returned_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentStatus = "created" | "paid" | "failed" | "refunded";

export interface PaymentRow {
  id: string;
  borrow_request_id: string;
  provider: string;
  provider_order_id: string;
  provider_payment_id: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  raw_event: unknown;
  created_at: string;
  updated_at: string;
}

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName?: string;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthenticatedUser;
  }
}
