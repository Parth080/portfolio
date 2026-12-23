"use client";

import { useEffect, useId, useRef } from "react";
import type { Errors, Row } from "./fields";
import { CrossIcon, PlusIcon } from "./icons";
import { box, errorText, hintText, iconButton, quiet } from "./styles";

type Column<K extends string> = {
  part: K;
  label: string;
  placeholder: string;
  type?: "url";
  onBlur?: (value: string) => string;
};

type Props<K extends string> = {
  name: "results" | "links";
  legend: string;
  hint?: string;
  add: string;
  /** One row, as a screen reader should call it: "result". */
  item: string;
  max: number;
  columns: [Column<K>, Column<K>];
  /** Keeps the second input below the first on wide screens too, for long values such as an address. */
  stacked?: boolean;
  rows: Row<K>[];
  errors: Errors;
  /** `edited` is the name of the input that changed, if it was one. */
  onChange: (rows: Row<K>[], edited?: string) => void;
};

/** A short list of paired inputs: a number and what it means, or a link and its address. */
export function RowsField<K extends string>({
  name,
  legend,
  hint,
  add,
  item,
  max,
  columns,
  stacked,
  rows,
  errors,
  onChange,
}: Props<K>) {
  const id = useId();
  const group = useRef<HTMLFieldSetElement>(null);
  /** Where focus goes once the new list is on screen. */
  const focusNext = useRef<"last" | "add" | null>(null);

  useEffect(() => {
    if (focusNext.current === "add")
      group.current?.querySelector<HTMLElement>("[data-add]")?.focus();
    if (focusNext.current === "last") {
      const inputs =
        group.current?.querySelectorAll<HTMLElement>("[data-first]");
      inputs?.[rows.length - 1]?.focus();
    }
    focusNext.current = null;
  }, [rows.length]);

  const edit = (key: string, part: K, value: string) =>
    onChange(
      rows.map((r) => (r.key === key ? { ...r, [part]: value } : r)),
      `${name}.${key}.${part}`,
    );

  return (
    <fieldset
      ref={group}
      aria-describedby={hint ? `${id}-hint` : undefined}
      className="min-w-0"
    >
      <legend className="font-semibold">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className={hintText}>
          {hint}
        </p>
      )}
      {rows.length > 0 && (
        <ul className={`mt-3 grid gap-6 ${stacked ? "" : "sm:gap-3"}`}>
          {rows.map((row, i) => (
            <li
              key={row.key}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 ${stacked ? "" : "sm:grid-cols-[9rem_minmax(0,1fr)_auto]"}`}
            >
              {columns.map((c, n) => {
                const field = `${name}.${row.key}.${c.part}`;
                const error = errors[field];
                return (
                  <div
                    key={c.part}
                    className={
                      n === 0
                        ? "min-w-0"
                        : `col-span-2 row-start-2 min-w-0 ${stacked ? "" : "sm:col-span-1 sm:row-start-auto"}`
                    }
                  >
                    <label
                      htmlFor={`${id}-${field}`}
                      // Side by side, the first row's labels do for all of them.
                      className={`text-[0.9375rem] text-muted ${stacked || i === 0 ? "" : "sm:sr-only"}`}
                    >
                      {c.label}
                    </label>
                    <input
                      id={`${id}-${field}`}
                      name={field}
                      type={c.type ?? "text"}
                      value={row[c.part]}
                      placeholder={c.placeholder}
                      data-first={n === 0 ? "" : undefined}
                      autoComplete="off"
                      aria-invalid={error ? true : undefined}
                      aria-describedby={
                        error ? `${id}-${field}-error` : undefined
                      }
                      onChange={(e) => edit(row.key, c.part, e.target.value)}
                      onBlur={(e) => {
                        const tidy = c.onBlur?.(e.target.value);
                        if (tidy !== undefined && tidy !== e.target.value)
                          edit(row.key, c.part, tidy);
                      }}
                      className={`mt-1 ${box}`}
                    />
                    {error && (
                      <p id={`${id}-${field}-error`} className={errorText}>
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                aria-label={`Remove ${item} ${i + 1}`}
                className={`${iconButton} col-start-2 row-start-1 mt-[1.85rem] ${stacked ? "" : "sm:col-start-auto sm:row-start-auto"} ${stacked || i === 0 ? "" : "sm:mt-1.5"}`}
                onClick={() => {
                  focusNext.current = "add";
                  onChange(rows.filter((r) => r.key !== row.key));
                }}
              >
                <CrossIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      {errors[name] && <p className={errorText}>{errors[name]}</p>}
      {rows.length < max ? (
        <button
          type="button"
          data-add=""
          className={`${quiet} mt-3`}
          onClick={() => {
            focusNext.current = "last";
            const blank = Object.fromEntries(
              columns.map((c) => [c.part, ""]),
            ) as Record<K, string>;
            onChange([
              ...rows,
              { key: crypto.randomUUID().slice(0, 8), ...blank } as Row<K>,
            ]);
          }}
        >
          <PlusIcon />
          {add}
        </button>
      ) : (
        <p className={`${hintText} mt-3`}>
          That’s the most this page has room for.
        </p>
      )}
    </fieldset>
  );
}
