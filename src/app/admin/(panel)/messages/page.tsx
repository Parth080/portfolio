import type { Metadata } from "next";
import { Suspense } from "react";
import { Inbox } from "@/components/admin/inbox";
import { Waiting } from "@/components/admin/waiting";
import { getInbox } from "@/server/admin-queries";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <div className="shell pt-8 pb-24 lg:pt-12">
      <h1 className="display text-title">Messages</h1>
      <Suspense fallback={<Waiting rows={3} />}>
        <Messages />
      </Suspense>
    </div>
  );
}

async function Messages() {
  const { messages, total, alertsOn } = await getInbox();
  return (
    <>
      {!alertsOn && (
        <p className="mt-5 max-w-[46rem] rounded-xl bg-raised px-4 py-3 leading-snug">
          Email alerts are off, so new messages only show up here. To get them
          by email too, fill in the Resend settings listed in .env.example.
        </p>
      )}
      {total === 0 ? (
        <p className="mt-6 max-w-[34rem] text-lead text-muted">
          Nobody has written yet. Messages from your contact form land here.
        </p>
      ) : (
        <Inbox messages={messages} />
      )}
      {total > messages.length && (
        <p className="mt-6 text-muted">
          Showing the latest {messages.length} of {total}. Older ones are still
          in the database.
        </p>
      )}
    </>
  );
}
