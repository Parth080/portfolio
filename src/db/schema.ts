import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export type ProjectResult = { value: string; label: string };
export type ProjectLink = { label: string; url: string };

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const date = () => integer({ mode: "timestamp_ms" });
const now = () => new Date();

export const projects = sqliteTable(
  "projects",
  {
    id: id(),
    slug: text().notNull().unique(),
    title: text().notNull(),
    summary: text().notNull().default(""),
    year: text().notNull().default(""),
    role: text().notNull().default(""),
    /** Markdown. */
    body: text().notNull().default(""),
    cover: text().notNull(),
    coverAlt: text().notNull().default(""),
    repoUrl: text(),
    liveUrl: text(),
    links: text({ mode: "json" }).$type<ProjectLink[]>().notNull().default([]),
    stack: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    results: text({ mode: "json" })
      .$type<ProjectResult[]>()
      .notNull()
      .default([]),
    status: text({ enum: ["draft", "published"] })
      .notNull()
      .default("draft"),
    position: integer().notNull().default(0),
    createdAt: date().notNull().$defaultFn(now),
    updatedAt: date().notNull().$defaultFn(now).$onUpdateFn(now),
  },
  (t) => [index("projects_status_position").on(t.status, t.position)],
);

export type Project = typeof projects.$inferSelect;

export const messages = sqliteTable(
  "messages",
  {
    id: id(),
    name: text().notNull(),
    email: text().notNull(),
    body: text().notNull(),
    /** Keyed hash of the sender's address, used only for rate limiting. */
    sender: text().notNull(),
    /** What happened to the email alert. "off" means no mail key is configured. */
    alert: text({ enum: ["pending", "sent", "failed", "off"] })
      .notNull()
      .default("pending"),
    alertError: text(),
    readAt: date(),
    createdAt: date().notNull().$defaultFn(now),
  },
  (t) => [
    index("messages_sender_created").on(t.sender, t.createdAt),
    index("messages_created").on(t.createdAt),
  ],
);

export type Message = typeof messages.$inferSelect;

// ---- Better Auth's tables. Names and fields are dictated by the library.

export const user = sqliteTable("user", {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer({ mode: "boolean" }).notNull().default(false),
  image: text(),
  createdAt: date().notNull().$defaultFn(now),
  updatedAt: date().notNull().$defaultFn(now),
});

export const session = sqliteTable("session", {
  id: id(),
  expiresAt: date().notNull(),
  token: text().notNull().unique(),
  createdAt: date().notNull().$defaultFn(now),
  updatedAt: date().notNull().$defaultFn(now),
  ipAddress: text(),
  userAgent: text(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: id(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: date(),
  refreshTokenExpiresAt: date(),
  scope: text(),
  password: text(),
  createdAt: date().notNull().$defaultFn(now),
  updatedAt: date().notNull().$defaultFn(now),
});

export const verification = sqliteTable("verification", {
  id: id(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: date().notNull(),
  createdAt: date().notNull().$defaultFn(now),
  updatedAt: date().notNull().$defaultFn(now),
});

export const rateLimit = sqliteTable("rate_limit", {
  id: id(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: integer().notNull(),
});
