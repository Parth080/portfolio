import "server-only";
import { asc, count, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { messages, projects, user } from "@/db/schema";
import { requireAdmin } from "./session";

/** Every project, drafts included, in the order the site shows them. */
export async function listProjects() {
  await requireAdmin();
  return db
    .select({
      id: projects.id,
      slug: projects.slug,
      title: projects.title,
      status: projects.status,
      cover: projects.cover,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .orderBy(asc(projects.position), asc(projects.createdAt));
}
export type ProjectRow = Awaited<ReturnType<typeof listProjects>>[number];

export async function getProject(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return null;
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);
  return project ?? null;
}

/** The inbox shows this many. Older messages stay in the database. */
export const INBOX_SIZE = 200;

export async function getInbox() {
  await requireAdmin();
  const [list, [{ total }]] = await Promise.all([
    db
      .select({
        id: messages.id,
        name: messages.name,
        email: messages.email,
        body: messages.body,
        alert: messages.alert,
        alertError: messages.alertError,
        readAt: messages.readAt,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .orderBy(desc(messages.createdAt))
      .limit(INBOX_SIZE),
    db.select({ total: count() }).from(messages),
  ]);
  return {
    messages: list,
    total,
    alertsOn: Boolean(process.env.RESEND_API_KEY),
  };
}
export type InboxMessage = Awaited<
  ReturnType<typeof getInbox>
>["messages"][number];

export async function countUnread() {
  await requireAdmin();
  const [{ unread }] = await db
    .select({ unread: count() })
    .from(messages)
    .where(isNull(messages.readAt));
  return unread;
}

/** For the sign-in page, which is why this one needs no session. It says nothing about who the owner is. */
export async function hasOwner() {
  const [{ owners }] = await db.select({ owners: count() }).from(user);
  return owners > 0;
}
