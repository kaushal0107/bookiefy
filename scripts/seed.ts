import "dotenv/config";
import { db } from "../server/db/postgres.js";
import { books, ensureIndexes } from "../server/db/mongo.js";
import type { BookDocument } from "../server/lib/types.js";

const owners = [
  { uid: "seed-asha", email: "asha@example.com", display_name: "Asha Menon", city: "Pune" },
  { uid: "seed-rahul", email: "rahul@example.com", display_name: "Rahul Iyer", city: "Mumbai" },
  { uid: "seed-neha", email: "neha@example.com", display_name: "Neha Kapoor", city: "Bengaluru" },
];

const catalogue: Array<Omit<BookDocument, "createdAt" | "updatedAt">> = [
  { ownerUid: "seed-asha", title: "The Design of Everyday Things", author: "Don Norman", isbn: "9780465050659", description: "The classic on affordances, signifiers and why doors confuse people. Cover has a small crease, pages are clean.", genres: ["design", "psychology"], tags: ["classic", "non-fiction"], language: "English", condition: "good", pricePerWeek: 4900, depositAmount: 30000, status: "available", location: { city: "Pune", pincode: "411001" } },
  { ownerUid: "seed-asha", title: "Designing Data-Intensive Applications", author: "Martin Kleppmann", isbn: "9781449373320", description: "Reference on storage engines, replication and consensus. Heavily annotated in pencil throughout chapters five to nine.", genres: ["engineering", "databases"], tags: ["reference", "technical"], language: "English", condition: "fair", pricePerWeek: 7900, depositAmount: 60000, status: "available", location: { city: "Pune", pincode: "411004" } },
  { ownerUid: "seed-rahul", title: "The God of Small Things", author: "Arundhati Roy", isbn: "9780679457312", description: "Booker winner set in Kerala. First edition paperback, spine intact, no markings anywhere.", genres: ["fiction", "literary"], tags: ["award-winning", "indian-writing"], language: "English", condition: "new", pricePerWeek: 3900, depositAmount: 25000, status: "available", location: { city: "Mumbai", pincode: "400001" } },
  { ownerUid: "seed-rahul", title: "Sapiens", author: "Yuval Noah Harari", isbn: "9780062316097", description: "Sweeping history of the species. Reading copy, corners bumped, a coffee ring on the back cover.", genres: ["history", "non-fiction"], tags: ["popular-science"], language: "English", condition: "worn", pricePerWeek: 2900, depositAmount: 20000, status: "available", location: { city: "Mumbai", pincode: "400050" } },
  { ownerUid: "seed-neha", title: "Refactoring", author: "Martin Fowler", isbn: "9780134757599", description: "Second edition with JavaScript examples. Kept on a shelf, barely opened, looks unread.", genres: ["engineering", "software"], tags: ["reference", "technical"], language: "English", condition: "new", pricePerWeek: 6900, depositAmount: 55000, status: "available", location: { city: "Bengaluru", pincode: "560001" } },
  { ownerUid: "seed-neha", title: "Midnight's Children", author: "Salman Rushdie", isbn: "9780099578512", description: "Magic realism and the partition. Yellowed pages, still perfectly readable, a much loved copy.", genres: ["fiction", "literary"], tags: ["classic", "indian-writing"], language: "English", condition: "fair", pricePerWeek: 3500, depositAmount: 22000, status: "available", location: { city: "Bengaluru", pincode: "560034" } },
  { ownerUid: "seed-asha", title: "Thinking, Fast and Slow", author: "Daniel Kahneman", isbn: "9780374533557", description: "System one and system two, at length. Good condition with a cracked spine from repeated reading.", genres: ["psychology", "non-fiction"], tags: ["behavioural-economics"], language: "English", condition: "good", pricePerWeek: 4200, depositAmount: 28000, status: "available", location: { city: "Pune", pincode: "411038" } },
  { ownerUid: "seed-rahul", title: "The Pragmatic Programmer", author: "Andrew Hunt", isbn: "9780135957059", description: "Twentieth anniversary edition. Hardback, dust jacket present, no highlighting.", genres: ["engineering", "software"], tags: ["career", "technical"], language: "English", condition: "good", pricePerWeek: 5900, depositAmount: 45000, status: "available", location: { city: "Mumbai", pincode: "400070" } },
];

async function main() {
  await db("ledger_entries").del();
  await db("payments").del();
  await db("borrow_requests").del();
  await db("users").del();
  await db("webhook_events").del();
  await db("users").insert(owners);

  const collection = await books();
  await collection.deleteMany({});
  const now = new Date();
  await collection.insertMany(
    catalogue.map((book, index) => ({
      ...book,
      createdAt: new Date(now.getTime() - index * 86_400_000),
      updatedAt: now,
    })),
  );
  await ensureIndexes();

  console.log(`seeded ${owners.length} users and ${catalogue.length} books`);
  await db.destroy();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
