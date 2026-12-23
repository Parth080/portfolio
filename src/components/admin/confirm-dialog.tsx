"use client";

import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { danger, quiet } from "./styles";

type Props = {
  open: boolean;
  title: string;
  children: ReactNode;
  /** What the red button does, as a verb. */
  confirm: string;
  cancel?: string;
  busy?: boolean;
  onConfirm: () => void;
  /** Also runs after Escape, a click outside, and once the dialog has closed. */
  onClose: () => void;
};

export function ConfirmDialog({
  open,
  title,
  children,
  confirm,
  cancel = "Cancel",
  busy = false,
  onConfirm,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const el = dialog.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  // Next keeps pages it leaves in the document, hidden. Don't leave an open dialog in one.
  useLayoutEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      closedby="any"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      onClose={onClose}
      className="m-auto w-[min(29rem,calc(100vw-2.5rem))] rounded-2xl bg-raised p-6 text-ink backdrop:bg-night/80 sm:p-7"
    >
      <h2 id={`${id}-title`} className="display text-heading break-words">
        {title}
      </h2>
      <div id={`${id}-body`} className="mt-2.5 text-muted">
        {children}
      </div>
      <div className="mt-7 flex flex-wrap gap-3 sm:justify-end">
        <button
          type="button"
          className={quiet}
          onClick={() => dialog.current?.close()}
        >
          {cancel}
        </button>
        <button
          type="button"
          className={danger}
          disabled={busy}
          onClick={onConfirm}
        >
          {confirm}
        </button>
      </div>
    </dialog>
  );
}
