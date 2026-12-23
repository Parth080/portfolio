"use server";

import { createHmac } from "node:crypto";
import { and, count, eq, gt } from "drizzle-orm";
import { headers } from "next/headers";
import { profile } from "@/content/profile";
import { db } from "@/db/client";
import { messages } from "@/db/schema";
import { type ContactFields, contactInput } from "@/lib/contact-input";
import { sendAlert } from "./mail";

export type ContactState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | {
      status: "error";
      message: string;
      errors: Partial<Record<keyof ContactFields, string>>;
      fields: ContactFields;
    };

const HOURLY_LIMIT = 4;

async function senderKey() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  const address =
    (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return createHmac("sha256", secret)
    .update(address)
    .digest("base64url")
    .slice(0, 22);
}

export async function sendMessage(
  _: ContactState,
  form: FormData,
): Promise<ContactState> {
  const text = (key: string) => String(form.get(key) ?? "");
  const fields = {
    name: text("name"),
    email: text("email"),
    body: text("body"),
  };
  const fail = (
    message: string,
    errors: Partial<Record<keyof ContactFields, string>> = {},
  ): ContactState => ({
    status: "error",
    message,
    errors,
    fields,
  });

  // A field people never see. Say so rather than pretend it went through, in case autofill did it.
  if (text("company_fax"))
    return fail(
      `That looked automated, so it wasn’t sent. Email me at ${profile.email} instead.`,
    );

  const parsed = contactInput.safeParse(fields);
  if (!parsed.success) {
    const errors = Object.fromEntries(
      parsed.error.issues.toReversed().map((i) => [i.path[0], i.message]),
    );
    return fail("Fix the marked fields and send it again.", errors);
  }

  try {
    const sender = await senderKey();
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const [{ recent }] = await db
      .select({ recent: count() })
      .from(messages)
      .where(and(eq(messages.sender, sender), gt(messages.createdAt, hourAgo)));
    if (recent >= HOURLY_LIMIT) {
      return fail(
        `That’s ${HOURLY_LIMIT} messages in an hour. Email me at ${profile.email} for anything else.`,
      );
    }

    // Save first: a mail outage must never lose a message.
    const [saved] = await db
      .insert(messages)
      .values({ ...parsed.data, sender })
      .returning({ id: messages.id });
    const alert = await sendAlert(parsed.data);
    await db
      .update(messages)
      .set({
        alert: alert.state,
        alertError: alert.state === "failed" ? alert.reason : null,
      })
      .where(eq(messages.id, saved.id));
    return { status: "sent", email: parsed.data.email };
  } catch (error) {
    console.error("Contact form failed", error);
    return fail(
      `Your message wasn’t sent: something broke on my side. Please email me at ${profile.email}.`,
    );
  }
}
