"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { messages } from "@/db/schema";
import { requireAdmin } from "./session";

export async function setRead(id: string, read: boolean) {
  await requireAdmin();
  await db
    .update(messages)
    .set({ readAt: read ? new Date() : null })
    .where(eq(messages.id, z.uuid().parse(id)));
  refresh();
}

export async function deleteMessage(id: string) {
  await requireAdmin();
  await db.delete(messages).where(eq(messages.id, z.uuid().parse(id)));
  refresh();
}
