"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, Suspense, useState } from "react";
import { Mark } from "@/components/icons";
import { GuardedLink, useUnsaved } from "./unsaved";

const item =
  "flex h-11 items-center rounded-xl px-3 font-semibold hover:bg-raised";

export function PanelHeader({ unread }: { unread: ReactNode }) {
  return (
    <header className="border-b border-line">
      <div className="shell flex flex-wrap items-center gap-x-5 py-2">
        <GuardedLink
          href="/admin"
          aria-label="All projects"
          className="-ml-2 grid h-11 place-items-center rounded-lg px-2"
        >
          <Mark />
        </GuardedLink>
        <nav
          aria-label="Admin"
          className="-mx-3 flex gap-1 max-sm:order-last max-sm:w-full"
        >
          {/* Some admin addresses hold an id, so the current one isn't known until the request. */}
          <Suspense fallback={<Tabs unread={null} />}>
            <CurrentTabs unread={unread} />
          </Suspense>
        </nav>
        <div className="-mr-3 ml-auto flex">
          <GuardedLink href="/" className={item}>
            View site
          </GuardedLink>
          <SignOut />
        </div>
      </div>
    </header>
  );
}

const CurrentTabs = ({ unread }: { unread: ReactNode }) => (
  <Tabs path={usePathname()} unread={unread} />
);

function Tabs({ path, unread }: { path?: string; unread: ReactNode }) {
  const inbox = path === "/admin/messages";
  const tab = `${item} aria-[current]:bg-raised`;
  return (
    <>
      <GuardedLink
        href="/admin"
        aria-current={path && !inbox ? "page" : undefined}
        className={tab}
      >
        Projects
      </GuardedLink>
      <GuardedLink
        href="/admin/messages"
        aria-current={inbox ? "page" : undefined}
        className={tab}
      >
        Messages
        {unread}
      </GuardedLink>
    </>
  );
}

function SignOut() {
  const { leave } = useUnsaved();
  const [state, setState] = useState<"ready" | "busy" | "failed">("ready");
  const signOut = async () => {
    setState("busy");
    const res = await fetch("/api/auth/sign-out", { method: "POST" }).catch(
      () => null,
    );
    // A full page load, so nothing from the session stays in memory.
    if (res?.ok) window.location.assign("/admin/login");
    else setState("failed");
  };
  return (
    <button
      type="button"
      className={`${item} disabled:opacity-55`}
      disabled={state === "busy"}
      onClick={() => leave(() => void signOut())}
    >
      {state === "failed" ? "Sign-out failed. Try again" : "Sign out"}
    </button>
  );
}
