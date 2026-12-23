/**
 * Gets the database ready. Runs before `pnpm dev` and `pnpm build`, and is safe to repeat.
 * A brand-new database also gets the lorem ipsum projects.
 */
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";

const ENV = ".env.local";
if (existsSync(ENV)) process.loadEnvFile(ENV);

if (!process.env.BETTER_AUTH_SECRET) {
  if (process.env.VERCEL || process.env.CI) {
    console.error(
      "BETTER_AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and add it to this environment.",
    );
    process.exit(1);
  }
  const gap =
    existsSync(ENV) && !readFileSync(ENV, "utf8").endsWith("\n") ? "\n" : "";
  appendFileSync(
    ENV,
    `${gap}BETTER_AUTH_SECRET=${randomBytes(32).toString("base64")}\n`,
  );
  console.log(`Wrote a new BETTER_AUTH_SECRET to ${ENV}`);
}

mkdirSync("data", { recursive: true });
const { db } = await import("../src/db/client.ts");
const { projects } = await import("../src/db/schema.ts");

const [known] = await db.all<{ n: number }>(
  sql`select count(*) as n from sqlite_master where type = 'table' and name = 'projects'`,
);
// Lets several build workers read a local file while something else writes.
if ((process.env.TURSO_DATABASE_URL || "file:").startsWith("file:"))
  await db.run(sql`pragma journal_mode = wal`);
await migrate(db, { migrationsFolder: "drizzle" });

if (known.n === 0) {
  const { placeholders } = await import("../src/db/placeholders.ts");
  await db.insert(projects).values(placeholders);
  console.log(
    `New database: added ${placeholders.length} placeholder projects`,
  );
}
