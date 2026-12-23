"use client";

import { type ComponentProps, type ReactNode, useId } from "react";
import { box, errorText, hintText } from "./styles";

type Common = {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
};

/** Ids come from useId because Next keeps recently visited pages in the document, hidden. */
function useParts({ hint, error }: Common) {
  const id = useId();
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined;
  return {
    id,
    control: {
      id,
      "aria-invalid": error ? (true as const) : undefined,
      "aria-describedby": describedBy,
    },
  };
}

function Frame({
  id,
  label,
  hint,
  error,
  className,
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className={hintText}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  lead,
  ...input
}: Common & { lead?: string } & Omit<ComponentProps<"input">, "id">) {
  const { id, control } = useParts({ label, hint, error });
  return (
    <Frame {...{ id, label, hint, error, className }}>
      {lead ? (
        <div className="mt-1.5 flex min-h-12 items-center rounded-xl border border-field bg-night outline-offset-3 outline-lamp has-focus-visible:outline-3 has-aria-invalid:border-2 has-aria-invalid:border-danger">
          <span className="pl-3.5 text-muted" aria-hidden="true">
            {lead}
          </span>
          <input
            {...control}
            {...input}
            className="min-w-0 flex-1 scroll-my-16 rounded-xl bg-transparent py-2.5 pr-3.5 text-base outline-none"
          />
        </div>
      ) : (
        <input {...control} {...input} className={`mt-1.5 ${box}`} />
      )}
    </Frame>
  );
}

export function TextArea({
  label,
  hint,
  error,
  className,
  ...input
}: Common & Omit<ComponentProps<"textarea">, "id">) {
  const { id, control } = useParts({ label, hint, error });
  return (
    <Frame {...{ id, label, hint, error, className }}>
      <textarea
        {...control}
        {...input}
        className={`mt-1.5 field-sizing-content leading-normal ${box}`}
      />
    </Frame>
  );
}
