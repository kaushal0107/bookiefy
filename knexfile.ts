import "dotenv/config";
import type { Knex } from "knex";

const connection =
  process.env.DATABASE_URL ??
  "postgres://bookiefy:bookiefy@localhost:5434/bookiefy";

const shared: Knex.Config = {
  client: "pg",
  connection,
  migrations: {
    directory: "./server/db/migrations",
    extension: "ts",
  },
  seeds: {
    directory: "./server/db/seeds",
    extension: "ts",
  },
};

const config: Record<string, Knex.Config> = {
  development: { ...shared, pool: { min: 0, max: 10 } },
  production: {
    ...shared,
    pool: { min: 0, max: 5 },
    connection: { connectionString: connection, ssl: { rejectUnauthorized: false } },
  },
};

export default config;
