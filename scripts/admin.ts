/**
 * Creates the owner account, or changes its password: `pnpm admin`
 * Point TURSO_DATABASE_URL and TURSO_AUTH_TOKEN at production to do the same there.
 */
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { db } = await import("../src/db/client.ts");
const { account, session, user } = await import("../src/db/schema.ts");

// Everything typed is echoed through here, so the password can be kept off the screen.
let hidden = false;
const screen = new Writable({
  write(text, encoding, done) {
    if (!hidden) process.stdout.write(text, encoding);
    done();
  },
});
const ask = createInterface({
  input: process.stdin,
  output: screen,
  terminal: process.stdin.isTTY,
});
async function askPassword() {
  process.stdout.write("Password (12 characters or more, stays hidden): ");
  hidden = true;
  const typed = await ask.question("");
  hidden = false;
  process.stdout.write("\n");
  return typed;
}
const email = (process.env.ADMIN_EMAIL ?? (await ask.question("Email: ")))
  .trim()
  .toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? (await askPassword());
ask.close();

function stop(reason: string): never {
  console.error(reason);
  process.exit(1);
}
if (!/^\S+@\S+\.\S+$/.test(email))
  stop("That doesn’t look like an email address. Nothing was changed.");
if (password.length < 12)
  stop("Use at least 12 characters. Nothing was changed.");

const others = (await db.select({ email: user.email }).from(user)).filter(
  (u) => u.email !== email,
);
if (others.length > 0) {
  stop(
    `This site already belongs to ${others[0].email}. Use that address to change its password.`,
  );
}

const hash = await hashPassword(password);
const [existing] = await db
  .select({ id: user.id })
  .from(user)
  .where(eq(user.email, email));
if (existing) {
  await db
    .update(account)
    .set({ password: hash, updatedAt: new Date() })
    .where(
      and(
        eq(account.userId, existing.id),
        eq(account.providerId, "credential"),
      ),
    );
  await db.delete(session).where(eq(session.userId, existing.id));
  console.log(
    `Password changed for ${email}. Every open session was signed out.`,
  );
} else {
  const [created] = await db
    .insert(user)
    .values({ email, name: "Owner", emailVerified: true })
    .returning({ id: user.id });
  await db.insert(account).values({
    accountId: created.id,
    providerId: "credential",
    userId: created.id,
    password: hash,
  });
  console.log(`Created ${email}. Sign in at /admin`);
}
process.exit(0);
