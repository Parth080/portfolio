import { connection } from "next/server";
import { db } from "@/db/client";
import { messages } from "@/db/schema";

/** Whether messages could be saved right now. A deployment only goes live once this says so. */
export async function GET() {
  await connection();
  try {
    if (!process.env.BETTER_AUTH_SECRET)
      throw new Error("BETTER_AUTH_SECRET is not set");
    await db.select({ id: messages.id }).from(messages).limit(1);
    return Response.json({ ok: true });
  } catch (error) {
    // The reason stays in the log: this address is public.
    console.error("Health check failed", error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
