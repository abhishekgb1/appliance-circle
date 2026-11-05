import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const databaseUrl = new URL(process.env.DATABASE_URL);
const useDatabaseTls = process.env.DATABASE_SSL?.trim().toLowerCase() === "true";

export const pool = mysql.createPool({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port || 3306),
  user: decodeURIComponent(databaseUrl.username),
  password: decodeURIComponent(databaseUrl.password),
  database: decodeURIComponent(databaseUrl.pathname.replace(/^\//, "")),
  ...(useDatabaseTls ? { ssl: { minVersion: "TLSv1.2" as const } } : {}),
  waitForConnections: true,
  connectionLimit: 10,
});
export const db = drizzle(pool, { schema, mode: "default" });

export * from "./schema";
