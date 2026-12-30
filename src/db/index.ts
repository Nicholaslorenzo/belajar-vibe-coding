import { sql } from "drizzle-orm";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql, { type Pool } from "mysql2/promise";
import { env } from "../config/env";
import * as schema from "./schema";

export type Database = MySql2Database<typeof schema>;

export type DatabaseHealth =
  | { status: "connected" }
  | { status: "unconfigured"; message: string }
  | { status: "disconnected"; message: string };

let pool: Pool | null = null;
let dbInstance: Database | null = null;

/**
 * Returns the shared Drizzle MySQL instance, lazily creating the connection pool.
 */
export function getDb(): Database {
  if (dbInstance) {
    return dbInstance;
  }

  if (!env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and configure your MySQL connection string.",
    );
  }

  pool = mysql.createPool({
    uri: env.DATABASE_URL,
    connectTimeout: 3000,
  });

  dbInstance = drizzle({
    client: pool,
    schema,
    mode: "default",
  });

  return dbInstance;
}

function extractErrorMessage(error: unknown): string {
  const rootError =
    error instanceof Error && error.cause instanceof Error
      ? error.cause
      : error;

  if (rootError instanceof Error) {
    const code =
      "code" in rootError && typeof rootError.code === "string"
        ? rootError.code
        : undefined;
    return rootError.message || code || rootError.name;
  }

  return "Unknown database error";
}

/**
 * Checks MySQL connectivity without crashing the server when the DB is unavailable.
 */
export async function checkDatabaseConnection(): Promise<DatabaseHealth> {
  if (!env.DATABASE_URL) {
    return {
      status: "unconfigured",
      message: "DATABASE_URL is not set",
    };
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return { status: "connected" };
  } catch (error) {
    return {
      status: "disconnected",
      message: extractErrorMessage(error),
    };
  }
}

/**
 * Closes the active MySQL pool if one has been initialized.
 */
export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    dbInstance = null;
  }
}
