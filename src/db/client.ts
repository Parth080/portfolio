import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema.ts";

const LOCAL = "file:./data/portfolio.db";

function connect() {
  const url =
    process.env.TURSO_DATABASE_URL ?? (process.env.VERCEL ? undefined : LOCAL);
  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL is not set. Vercel has no permanent disk, so the site needs a Turso database there. See README.md, “Put it online”.",
    );
  }
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  return drizzle({ client, schema, casing: "snake_case" });
}

// Reuse one connection across hot reloads in development.
const cache = globalThis as { __db?: ReturnType<typeof connect> };
export const db = cache.__db ?? connect();
if (process.env.NODE_ENV !== "production") cache.__db = db;
