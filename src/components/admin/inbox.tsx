"use client";

import { unstable_rethrow } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import type { InboxMessage } from "@/server/admin-queries";
import { deleteMessage, setRead } from "@/server/messages";
import { ConfirmDialog } from "./confirm-dialog";
import { TrashIcon } from "./icons";
import { errorText, quiet } from "./styles";
import { When } from "./when";

type Edit = { id: string; readAt?: Date | null; gone?: true };

/** Opens the reply in the owner's own mail app, with the message quoted. */
function replyLink({ name, email, body }: InboxMessage) {
  // Mail apps cut off very long links, so only the start is quoted.
  const quoted = (
    body.length > 1200 ? `${body.slice(0, 1200)}…` : body
  ).replaceAll(/^/gm, "> ");
  const text = `Hi ${name.split(" ")[0]},\n\n\n\n${name} wrote:\n${quoted}`;
  return `mailto:${email}?subject=${encodeURIComponent("Re: your message")}&body=${encodeURIComponent(text)}`;
}

export function Inbox({ messages }: { messages: InboxMessage[] }) {
  const [list, edit] = useOptimistic(
    messages,
    (now, { id, gone, readAt }: Edit) =>
      gone
        ? now.filter((m) => m.id !== id)
        : now.map((m) => (m.id === id ? { ...m, readAt: readAt ?? null } : m)),
  );
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState<InboxMessage | null>(null);

  const run = (change: Edit, work: () => Promise<void>) =>
    start(async () => {
      edit(change);
      try {
        await work();
        setFailed(false);
      } catch (error) {
        unstable_rethrow(error);
        console.error("Changing a message failed", error);
        setFailed(true);
      }
    });
  const mark = (id: string, read: boolean) =>
    run({ id, readAt: read ? new Date() : null }, () => setRead(id, read));

  return (
    <>
      {failed && (
        <p role="alert" className={errorText}>
          That didn’t go through, so nothing changed. Check your connection and
          try again.
        </p>
      )}
      <ul className="mt-6 border-t border-line">
        {list.map((m) => (
          <li
            key={m.id}
            className="grid gap-x-12 gap-y-4 border-b border-line py-7 lg:grid-cols-[18rem_minmax(0,1fr)]"
          >
            <div className="min-w-0">
              <h2 className="flex gap-2.5 text-heading font-semibold break-words">
                {!m.readAt && (
                  <span
                    className="mt-[0.4em] size-2.5 shrink-0 rounded-full bg-lamp"
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0">{m.name}</span>
                {!m.readAt && <span className="sr-only">(unread)</span>}
              </h2>
              <p className="mt-0.5 text-muted [overflow-wrap:anywhere]">
                {m.email}
              </p>
              <p className="text-[0.9375rem] text-muted">
                <When date={m.createdAt} />
              </p>
            </div>
            <div className="min-w-0">
              <p className="max-w-[44rem] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {m.body}
              </p>
              {m.alert === "failed" && (
                <p className={errorText}>
                  The email alert for this message failed. {m.alertError}
                </p>
              )}
              {m.alert === "pending" && (
                <p className={errorText}>
                  The email alert for this message never finished.
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-2 sm:gap-3">
                <a
                  href={replyLink(m)}
                  className="button button-solid"
                  onClick={() => !m.readAt && mark(m.id, true)}
                >
                  Reply
                </a>
                <button
                  type="button"
                  className={quiet}
                  onClick={() => mark(m.id, !m.readAt)}
                >
                  {m.readAt ? "Mark as unread" : "Mark as read"}
                </button>
                <button
                  type="button"
                  className={`${quiet} px-3.5`}
                  aria-label={`Delete the message from ${m.name}`}
                  onClick={() => setAsking(m)}
                >
                  <TrashIcon />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asking !== null}
        title={`Delete the message from ${asking?.name ?? "this sender"}?`}
        confirm="Delete message"
        cancel="Keep it"
        onClose={() => setAsking(null)}
        onConfirm={() => {
          if (asking)
            run({ id: asking.id, gone: true }, () => deleteMessage(asking.id));
          setAsking(null);
        }}
      >
        <p>It can’t be brought back.</p>
      </ConfirmDialog>
    </>
  );
}
