"use client";

import { catchError } from "next/error";
import { unstable_rethrow } from "next/navigation";
import {
  type ReactNode,
  startTransition,
  useId,
  useRef,
  useState,
} from "react";
import { renderWriteUp } from "./actions";
import { PictureIcon } from "./icons";
import { box, errorText, hintText, quiet } from "./styles";
import { IMAGE_TYPES, uploadImage } from "./upload";

const ALT = "Describe this image";
const EXAMPLE = `## The problem

What was hard, and why it mattered.

## What I built

How it works, in a few short paragraphs.

- **Lists**, tables and code blocks all work`;

const Mark = ({ children }: { children: string }) => (
  <code className="rounded bg-raised px-1 font-mono text-[0.875rem] text-ink">
    {children}
  </code>
);

/** A preview that arrives broken must not take the editor, and everything typed in it, down too. */
const PreviewGuard = catchError(() => (
  <p role="alert" className={errorText}>
    The preview broke off. Your text is safe: go back to Write, then try the
    preview again.
  </p>
));

/** Puts text at the caret the way typing would, so undo still works. */
function type(area: HTMLTextAreaElement, text: string) {
  area.focus();
  if (document.execCommand("insertText", false, text)) return;
  area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
  area.dispatchEvent(new Event("input", { bubbles: true }));
}

export function BodyField({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [view, setView] = useState<ReactNode>(null);
  const [upload, setUpload] = useState<{ busy: boolean; problem?: string }>({
    busy: false,
  });
  const [previewProblem, setPreviewProblem] = useState<string>();
  /** Counts preview requests: a late answer to an older one must not replace the newest. */
  const asked = useRef(0);
  // A mistake in the text can only be fixed where the text is.
  const writing = tab === "write" || error !== undefined;

  const preview = () => {
    const mine = ++asked.current;
    setTab("preview");
    setPreviewProblem(undefined);
    setView(null);
    startTransition(async () => {
      try {
        const result = await renderWriteUp(value);
        if (mine !== asked.current) return;
        if (result.ok) setView(result.view);
        else setPreviewProblem(result.problem);
      } catch (problem) {
        unstable_rethrow(problem);
        if (mine === asked.current)
          setPreviewProblem(
            "The preview couldn’t be made. Check your connection and try again.",
          );
      }
    });
  };

  const insert = async (image: File) => {
    setUpload({ busy: true });
    try {
      const url = await uploadImage(image);
      setUpload({ busy: false });
      const el = area.current;
      if (!el) return;
      const elsewhere =
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
          ? document.activeElement
          : null;
      const before = el.value.slice(0, el.selectionStart);
      const gap =
        before === "" || before.endsWith("\n\n")
          ? ""
          : before.endsWith("\n")
            ? "\n"
            : "\n\n";
      type(el, `${gap}![${ALT}](${url})\n\n`);
      // Leave the description selected, ready to be typed over, unless they have moved on to another field.
      if (elsewhere && elsewhere !== el) return elsewhere.focus();
      const at = before.length + gap.length + 2;
      el.setSelectionRange(at, at + ALT.length);
    } catch (problem) {
      setUpload({
        busy: false,
        problem:
          problem instanceof Error ? problem.message : "The upload failed.",
      });
    }
  };

  const tabStyle =
    "h-11 rounded-lg px-4 font-semibold text-muted hover:text-ink aria-pressed:bg-line aria-pressed:text-ink";

  return (
    <div>
      <label htmlFor={id} className="font-semibold">
        Write-up
      </label>
      <p id={`${id}-hint`} className={hintText}>
        Uses Markdown: <Mark>##</Mark> starts a heading, <Mark>-</Mark> a list,{" "}
        <Mark>```</Mark> a block of code, and <Mark>**this**</Mark> is bold.
        Paste a screenshot to add it.
      </p>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-xl bg-raised p-1">
          <button
            type="button"
            aria-pressed={writing}
            className={tabStyle}
            onClick={() => setTab("write")}
          >
            Write
          </button>
          <button
            type="button"
            aria-pressed={!writing}
            className={tabStyle}
            onClick={preview}
          >
            Preview
          </button>
        </div>
        <button
          type="button"
          className={`${quiet} max-sm:px-3`}
          disabled={!writing || upload.busy}
          onClick={() => file.current?.click()}
        >
          <PictureIcon />
          {upload.busy ? "Uploading…" : "Insert image"}
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept={IMAGE_TYPES}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const [image] = e.target.files ?? [];
          e.target.value = "";
          if (image) void insert(image);
        }}
      />
      {/* Hidden rather than removed while previewing, which keeps the caret and undo history. */}
      <textarea
        ref={area}
        id={id}
        name="body"
        hidden={!writing}
        value={value}
        placeholder={EXAMPLE}
        spellCheck
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => {
          const image = [...e.clipboardData.files].find((f) =>
            f.type.startsWith("image/"),
          );
          if (!image) return;
          e.preventDefault();
          void insert(image);
        }}
        className={`mt-2.5 field-sizing-content max-h-[75svh] min-h-96 font-mono text-[0.9375rem]! leading-relaxed ${box}`}
      />
      {!writing && (
        <div className="mt-2.5 min-h-96 rounded-xl border border-line px-4 py-5 sm:px-7 sm:py-6">
          {previewProblem ? (
            <p role="alert" className={errorText}>
              {previewProblem}
            </p>
          ) : value.trim() === "" ? (
            <p className="text-muted">Nothing written yet.</p>
          ) : view ? (
            <PreviewGuard>{view}</PreviewGuard>
          ) : (
            <p className="text-muted">Making the preview…</p>
          )}
        </div>
      )}
      {(error ?? upload.problem) && (
        <p id={`${id}-error`} role="alert" className={errorText}>
          {error ?? upload.problem}
        </p>
      )}
    </div>
  );
}
