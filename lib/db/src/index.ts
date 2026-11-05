import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const useDatabaseTls = process.env.DATABASE_SSL?.trim().toLowerCase() === "true";
const { Pool } = pg;

export const pool = new Pool({
  connectionString: databaseUrl,
  ssl: useDatabaseTls ? { rejectUnauthorized: true } : false,
  max: 10,
});
export const db = drizzle(pool, { schema });

export * from "./schema";
