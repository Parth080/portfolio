import type { Fields, Status } from "./fields";

export type Caret = { name: string; start: number; end: number };

/**
 * The first save of a new project moves the editor to that project's own address, which mounts a new
 * editor. This carries the live text and the caret over, so nothing typed during the save is lost.
 */
export type Handoff = {
  id: string;
  status: Status;
  /** Fingerprint of what the server has. */
  saved: string;
  note: string;
  now: () => { fields: Fields; caret: Caret | null };
};

let current: Handoff | null = null;

export const handOver = (next: Handoff) => {
  current = next;
};
export const takeOver = (id: string) => (current?.id === id ? current : null);
export const endHandoff = () => {
  current = null;
};

export function caretIn(form: HTMLFormElement | null): Caret | null {
  const at = document.activeElement;
  if (
    !(at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement) ||
    !at.name ||
    !form?.contains(at)
  )
    return null;
  return {
    name: at.name,
    start: at.selectionStart ?? 0,
    end: at.selectionEnd ?? 0,
  };
}

export function placeCaret(
  form: HTMLFormElement | null,
  { name, start, end }: Caret,
) {
  const to = form?.elements.namedItem(name);
  if (!(to instanceof HTMLInputElement || to instanceof HTMLTextAreaElement))
    return;
  to.focus({ preventScroll: true });
  // Only text-like inputs have a caret to place.
  if (to.selectionStart !== null) to.setSelectionRange(start, end);
}
