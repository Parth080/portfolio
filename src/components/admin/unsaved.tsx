"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ConfirmDialog } from "./confirm-dialog";

type Unsaved = {
  /** An editor reports here whether it holds text that isn't saved. */
  mark: (editor: string, dirty: boolean) => void;
  isDirty: () => boolean;
  /** Runs `go` straight away, or once the person agrees to lose their changes. */
  leave: (go: () => void) => void;
};
const Context = createContext<Unsaved | null>(null);

export function useUnsaved() {
  const unsaved = use(Context);
  if (!unsaved) throw new Error("useUnsaved needs <UnsavedChanges> above it");
  return unsaved;
}

/** Stands between unsaved text and every way off the page: links, back and forward, closing the tab. */
export function UnsavedChanges({ children }: { children: ReactNode }) {
  const editors = useRef(new Set<string>());
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);

  const unsaved = useMemo<Unsaved>(
    () => ({
      mark: (editor, dirty) =>
        void (dirty
          ? editors.current.add(editor)
          : editors.current.delete(editor)),
      isDirty: () => editors.current.size > 0,
      leave: (go) => (editors.current.size > 0 ? setLeaving({ go }) : go()),
    }),
    [],
  );

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (unsaved.isDirty()) e.preventDefault();
    };
    window.addEventListener("beforeunload", onUnload);

    // Back and forward, in browsers that let a page hold them. Elsewhere the text survives for a
    // while anyway: Next keeps the page, and going forward again brings it back.
    const history = window.navigation;
    const onNavigate = (e: NavigateEvent) => {
      if (
        e.navigationType !== "traverse" ||
        !e.cancelable ||
        !unsaved.isDirty()
      )
        return;
      const { key } = e.destination;
      e.preventDefault();
      setLeaving({ go: () => history.traverseTo(key) });
    };
    history?.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      history?.removeEventListener("navigate", onNavigate);
    };
  }, [unsaved]);

  return (
    <Context value={unsaved}>
      {children}
      <ConfirmDialog
        open={leaving !== null}
        title="Leave without saving?"
        cancel="Keep editing"
        confirm="Leave and lose changes"
        onClose={() => setLeaving(null)}
        onConfirm={() => {
          editors.current.clear();
          setLeaving(null);
          leaving?.go();
        }}
      >
        <p>Your latest changes to this project haven’t been saved.</p>
      </ConfirmDialog>
    </Context>
  );
}

/** A link that asks before it takes unsaved text away. */
export function GuardedLink({
  href,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const unsaved = useUnsaved();
  const router = useRouter();
  return (
    <Link
      href={href}
      {...props}
      onNavigate={(e) => {
        if (!unsaved.isDirty()) return;
        e.preventDefault();
        unsaved.leave(() => router.push(href));
      }}
    />
  );
}
