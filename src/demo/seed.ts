import type { Book, BorrowRequest } from "../lib/types";

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const id = (index: number) => index.toString(16).padStart(24, "0");

type SeedBook = Omit<Book, "id" | "createdAt" | "updatedAt">;

// Same catalogue as scripts/seed.ts, plus one book already out on loan.
const catalogue: SeedBook[] = [
  {
    ownerUid: "seed-asha",
    title: "The Design of Everyday Things", author: "Don Norman",
    isbn: "9780465050659",
    description: "The classic on affordances, signifiers and why doors confuse people. Cover has a small crease, pages are clean.",
    genres: ["design", "psychology"], tags: ["classic", "non-fiction"],
    language: "English", condition: "good",
    pricePerWeek: 4900, depositAmount: 30000, status: "available",
    location: { city: "Pune", pincode: "411001" },
  },
  {
    ownerUid: "seed-asha",
    title: "Designing Data-Intensive Applications", author: "Martin Kleppmann",
    isbn: "9781449373320",
    description: "Reference on storage engines, replication and consensus. Heavily annotated in pencil throughout chapters five to nine.",
    genres: ["engineering", "databases"], tags: ["reference", "technical"],
    language: "English", condition: "fair",
    pricePerWeek: 7900, depositAmount: 60000, status: "available",
    location: { city: "Pune", pincode: "411004" },
  },
  {
    ownerUid: "seed-rahul",
    title: "The God of Small Things", author: "Arundhati Roy",
    isbn: "9780679457312",
    description: "Booker winner set in Kerala. First edition paperback, spine intact, no markings anywhere.",
    genres: ["fiction", "literary"], tags: ["award-winning", "indian-writing"],
    language: "English", condition: "new",
    pricePerWeek: 3900, depositAmount: 25000, status: "available",
    location: { city: "Mumbai", pincode: "400001" },
  },
  {
    ownerUid: "seed-rahul",
    title: "Sapiens", author: "Yuval Noah Harari",
    isbn: "9780062316097",
    description: "Sweeping history of the species. Reading copy, corners bumped, a coffee ring on the back cover.",
    genres: ["history", "non-fiction"], tags: ["popular-science"],
    language: "English", condition: "worn",
    pricePerWeek: 2900, depositAmount: 20000, status: "available",
    location: { city: "Mumbai", pincode: "400050" },
  },
  {
    ownerUid: "seed-neha",
    title: "Refactoring", author: "Martin Fowler",
    isbn: "9780134757599",
    description: "Second edition with JavaScript examples. Kept on a shelf, barely opened, looks unread.",
    genres: ["engineering", "software"], tags: ["reference", "technical"],
    language: "English", condition: "new",
    pricePerWeek: 6900, depositAmount: 55000, status: "available",
    location: { city: "Bengaluru", pincode: "560001" },
  },
  {
    ownerUid: "seed-neha",
    title: "Midnight's Children", author: "Salman Rushdie",
    isbn: "9780099578512",
    description: "Magic realism and the partition. Yellowed pages, still perfectly readable, a much loved copy.",
    genres: ["fiction", "literary"], tags: ["classic", "indian-writing"],
    language: "English", condition: "fair",
    pricePerWeek: 3500, depositAmount: 22000, status: "available",
    location: { city: "Bengaluru", pincode: "560034" },
  },
  {
    ownerUid: "seed-asha",
    title: "Thinking, Fast and Slow", author: "Daniel Kahneman",
    isbn: "9780374533557",
    description: "System one and system two, at length. Good condition with a cracked spine from repeated reading.",
    genres: ["psychology", "non-fiction"], tags: ["behavioural-economics"],
    language: "English", condition: "good",
    pricePerWeek: 4200, depositAmount: 28000, status: "borrowed",
    location: { city: "Pune", pincode: "411038" },
  },
  {
    ownerUid: "seed-rahul",
    title: "The Pragmatic Programmer", author: "Andrew Hunt",
    isbn: "9780135957059",
    description: "Twentieth anniversary edition. Hardback, dust jacket present, no highlighting.",
    genres: ["engineering", "software"], tags: ["career", "technical"],
    language: "English", condition: "good",
    pricePerWeek: 5900, depositAmount: 45000, status: "available",
    location: { city: "Mumbai", pincode: "400070" },
  },
];

export function seedBooks(): Book[] {
  return catalogue.map((book, index) => ({
    ...structuredClone(book),
    id: id(index + 1),
    createdAt: at(-index),
    updatedAt: at(0),
  }));
}

export function seedBorrows(): BorrowRequest[] {
  return [
    {
      id: "11111111-1111-4111-8111-111111111111",
      book_id: id(2),
      book_title: "Designing Data-Intensive Applications",
      owner_uid: "seed-asha",
      borrower_uid: "seed-rahul",
      status: "requested",
      rent_amount: 15800,
      deposit_amount: 60000,
      start_date: null,
      due_date: at(14).slice(0, 10),
      returned_at: null,
      created_at: at(-1),
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      book_id: id(7),
      book_title: "Thinking, Fast and Slow",
      owner_uid: "seed-asha",
      borrower_uid: "seed-rahul",
      status: "active",
      rent_amount: 8400,
      deposit_amount: 28000,
      start_date: at(-17).slice(0, 10),
      due_date: at(-3).slice(0, 10),
      returned_at: null,
      created_at: at(-18),
    },
  ];
}
