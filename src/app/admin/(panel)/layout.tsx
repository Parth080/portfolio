import { Suspense } from "react";
import { PanelHeader } from "@/components/admin/panel-header";
import { UnsavedChanges } from "@/components/admin/unsaved";
import { countUnread } from "@/server/admin-queries";

export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <UnsavedChanges>
      <a
        href="#main"
        className="button button-solid fixed top-3 left-3 z-50 -translate-y-20 focus:translate-y-0 motion-reduce:transition-none"
      >
        Skip to content
      </a>
      <PanelHeader
        unread={
          <Suspense fallback={null}>
            <Unread />
          </Suspense>
        }
      />
      {/* Each page checks the session itself: a layout doesn't run again when you move between pages. */}
      <main id="main">{children}</main>
    </UnsavedChanges>
  );
}

async function Unread() {
  const unread = await countUnread();
  if (unread === 0) return null;
  return (
    <span className="ml-2 grid h-6 min-w-6 place-items-center rounded-full bg-lamp px-1.5 text-[0.875rem] text-dark tabular-nums">
      {unread}
      <span className="sr-only">unread</span>
    </span>
  );
}
