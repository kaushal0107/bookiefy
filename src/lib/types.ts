export type BookCondition = "new" | "good" | "fair" | "worn";
export type BookStatus = "available" | "borrowed" | "unlisted";

export interface Book {
  id: string;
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
  location: { city: string; pincode?: string };
  createdAt: string;
  updatedAt: string;
}

export type BorrowStatus =
  | "requested"
  | "approved"
  | "active"
  | "returned"
  | "declined"
  | "cancelled";

export interface BorrowRequest {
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
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ApiErrorShape {
  error: { code: string; message: string; details?: Array<{ path: string; message: string }> };
}
