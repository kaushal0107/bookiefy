import "dotenv/config";
import { MongoClient, type Collection, type Db } from "mongodb";
import type { BookDocument } from "../lib/types.js";

const uri = process.env.MONGODB_URI ?? "mongodb://localhost:27018";
const dbName = process.env.MONGODB_DB ?? "bookiefy";

declare global {
  var __bookiefyMongo: Promise<MongoClient> | undefined;
}

function connect(): Promise<MongoClient> {
  return new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  }).connect();
}

const clientPromise: Promise<MongoClient> = globalThis.__bookiefyMongo ?? connect();

if (process.env.NODE_ENV !== "production") {
  globalThis.__bookiefyMongo = clientPromise;
}

export async function mongo(): Promise<Db> {
  const client = await clientPromise;
  return client.db(dbName);
}

export async function books(): Promise<Collection<BookDocument>> {
  const database = await mongo();
  return database.collection<BookDocument>("books");
}

export async function ensureIndexes(): Promise<void> {
  const collection = await books();
  await collection.createIndexes([
    {
      key: { title: "text", author: "text", description: "text", tags: "text" },
      name: "book_text_search",
      weights: { title: 10, author: 6, tags: 3, description: 1 },
    },
    { key: { ownerUid: 1 }, name: "by_owner" },
    { key: { status: 1, "location.city": 1 }, name: "by_status_city" },
    { key: { createdAt: -1 }, name: "recent_first" },
  ]);
}

export async function pingMongo(): Promise<boolean> {
  try {
    const database = await mongo();
    await database.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}
