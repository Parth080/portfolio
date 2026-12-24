"use client";

import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "./icons";

/** Copies `text`, for people who write or call from another device. `what` says what it is. */
export function Copy({ text, what }: { text: string; what: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <span className="scripted copy">
      <button
        type="button"
        className="copy-button"
        aria-label={`Copy ${what}`}
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => setState("copied"),
            () => setState("failed"),
          )
        }
      >
        {state === "copied" ? <CheckIcon /> : <CopyIcon />}
      </button>
      <span
        aria-live="polite"
        className={state === "copied" ? "max-sm:sr-only" : undefined}
      >
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Couldn’t copy"
            : ""}
      </span>
    </span>
  );
}
