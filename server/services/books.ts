import { ObjectId, type Filter, type Sort } from "mongodb";
import { books } from "../db/mongo.js";
import { ApiError } from "../lib/errors.js";
import type { BookDocument } from "../lib/types.js";
import type { BookInput, BookQuery } from "../lib/schemas.js";

export interface BookView extends Omit<BookDocument, "_id"> {
  id: string;
}

function toView(doc: BookDocument): BookView {
  const { _id, ...rest } = doc;
  return { id: String(_id), ...rest };
}

export function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) throw ApiError.notFound("That book does not exist.");
  return new ObjectId(id);
}

export async function searchBooks(query: BookQuery) {
  const collection = await books();
  const filter: Filter<BookDocument> = { status: { $ne: "unlisted" } };

  if (query.q) filter.$text = { $search: query.q };
  if (query.genre) filter.genres = query.genre;
  if (query.condition) filter.condition = query.condition;
  if (query.city) filter["location.city"] = { $regex: `^${query.city}$`, $options: "i" };
  if (query.maxPrice !== undefined) filter.pricePerWeek = { $lte: query.maxPrice };

  const sort: Sort =
    query.sort === "price_asc"
      ? { pricePerWeek: 1 }
      : query.sort === "price_desc"
        ? { pricePerWeek: -1 }
        : query.sort === "relevance" && query.q
          ? { score: { $meta: "textScore" } }
          : { createdAt: -1 };

  const skip = (query.page - 1) * query.limit;
  const projection = query.q ? { score: { $meta: "textScore" } } : undefined;

  const [items, total] = await Promise.all([
    collection.find(filter, { projection }).sort(sort).skip(skip).limit(query.limit).toArray(),
    collection.countDocuments(filter),
  ]);

  return {
    items: items.map(toView),
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getBook(id: string): Promise<BookView> {
  const collection = await books();
  const doc = await collection.findOne({ _id: toObjectId(id) });
  if (!doc) throw ApiError.notFound("That book does not exist.");
  return toView(doc);
}

export async function listByOwner(ownerUid: string): Promise<BookView[]> {
  const collection = await books();
  const docs = await collection.find({ ownerUid }).sort({ createdAt: -1 }).toArray();
  return docs.map(toView);
}

export async function createBook(ownerUid: string, input: BookInput): Promise<BookView> {
  const collection = await books();
  const now = new Date();
  const doc: BookDocument = {
    ownerUid,
    title: input.title,
    author: input.author,
    isbn: input.isbn || undefined,
    description: input.description,
    genres: input.genres,
    tags: input.tags ?? [],
    language: input.language,
    condition: input.condition,
    coverImageUrl: input.coverImageUrl || undefined,
    pricePerWeek: input.pricePerWeek,
    depositAmount: input.depositAmount,
    status: "available",
    location: { city: input.location.city, pincode: input.location.pincode || undefined },
    createdAt: now,
    updatedAt: now,
  };
  const result = await collection.insertOne(doc);
  return toView({ ...doc, _id: result.insertedId });
}

async function assertOwner(id: string, ownerUid: string) {
  const collection = await books();
  const doc = await collection.findOne({ _id: toObjectId(id) });
  if (!doc) throw ApiError.notFound("That book does not exist.");
  if (doc.ownerUid !== ownerUid) throw ApiError.forbidden("This listing is not yours.");
  return doc;
}

export async function updateBook(
  id: string,
  ownerUid: string,
  patch: Partial<BookInput> & { status?: BookDocument["status"] },
): Promise<BookView> {
  await assertOwner(id, ownerUid);
  const collection = await books();
  const updated = await collection.findOneAndUpdate(
    { _id: toObjectId(id) },
    { $set: { ...patch, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw ApiError.notFound("That book does not exist.");
  return toView(updated);
}

export async function unlistBook(id: string, ownerUid: string): Promise<void> {
  const doc = await assertOwner(id, ownerUid);
  if (doc.status === "borrowed") {
    throw ApiError.conflict("This book is out on loan. Mark it returned first.");
  }
  const collection = await books();
  await collection.updateOne(
    { _id: toObjectId(id) },
    { $set: { status: "unlisted", updatedAt: new Date() } },
  );
}

export async function setBookStatus(id: string, status: BookDocument["status"]): Promise<void> {
  const collection = await books();
  await collection.updateOne(
    { _id: toObjectId(id) },
    { $set: { status, updatedAt: new Date() } },
  );
}
