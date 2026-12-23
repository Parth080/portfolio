import "server-only";
import { profile } from "@/content/profile";

export type AlertOutcome =
  { state: "sent" } | { state: "off" } | { state: "failed"; reason: string };

/** Emails the owner about a new message through Resend. Reports the outcome instead of throwing. */
export async function sendAlert(message: {
  name: string;
  email: string;
  body: string;
}): Promise<AlertOutcome> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { state: "off" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM ?? "Portfolio <onboarding@resend.dev>",
        to: process.env.CONTACT_TO ?? profile.email,
        reply_to: message.email,
        subject: `${message.name.replace(/[\r\n]+/g, " ")} wrote to you from your portfolio`,
        text: `${message.body}\n\n${message.name}\n${message.email}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { state: "sent" };
    const reason = `Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`;
    console.error("Email alert failed.", reason);
    return { state: "failed", reason };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error("Email alert failed.", reason);
    return { state: "failed", reason };
  }
}
