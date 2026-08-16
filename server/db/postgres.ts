import "dotenv/config";
import knexFactory, { type Knex } from "knex";
import config from "../../knexfile.js";

declare global {
  var __bookiefyPg: Knex | undefined;
}

function create(): Knex {
  const env = process.env.NODE_ENV === "production" ? "production" : "development";
  return knexFactory(config[env]);
}

export const db: Knex = globalThis.__bookiefyPg ?? create();

if (process.env.NODE_ENV !== "production") {
  globalThis.__bookiefyPg = db;
}

export async function pingPostgres(): Promise<boolean> {
  try {
    await db.raw("select 1");
    return true;
  } catch {
    return false;
  }
}
