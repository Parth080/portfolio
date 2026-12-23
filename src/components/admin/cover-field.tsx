"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import type { Change, Cover } from "./fields";
import { PictureIcon } from "./icons";
import { errorText, hintText, quiet } from "./styles";
import { TextField } from "./text-field";
import { IMAGE_TYPES, uploadImage } from "./upload";

type Props = {
  cover: string;
  alt: string;
  ready: Cover[];
  error?: string;
  altError?: string;
  onChange: (change: Change) => void;
};

export function CoverField({
  cover,
  alt,
  ready,
  error,
  altError,
  onChange,
}: Props) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{ busy: boolean; problem?: string }>({
    busy: false,
  });
  /** Swaps the description along with the picture, unless it is one that was typed by hand. */
  const pick = (next: Cover) =>
    onChange((f) => {
      const stock =
        f.coverAlt.trim() === "" || ready.some((c) => c.alt === f.coverAlt);
      return stock
        ? { cover: next.src, coverAlt: next.alt }
        : { cover: next.src };
    });

  const send = async (image: File) => {
    setUpload({ busy: true });
    try {
      pick({ src: await uploadImage(image), alt: "" });
      setUpload({ busy: false });
    } catch (problem) {
      setUpload({
        busy: false,
        problem:
          problem instanceof Error ? problem.message : "The upload failed.",
      });
    }
  };
  const problem = upload.problem ?? error;

  return (
    <fieldset className="min-w-0">
      <legend className="font-semibold">Cover</legend>
      <p className={hintText}>
        Shown with your other projects and at the top of its page.
      </p>
      <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-xl bg-raised">
        <Image
          src={cover}
          alt=""
          fill
          sizes="(min-width: 64rem) 22rem, 92vw"
          loading="eager"
          className={`object-cover transition-opacity ${upload.busy ? "opacity-40" : ""}`}
        />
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
          // Lets the same file be picked again after a failure.
          e.target.value = "";
          if (image) void send(image);
        }}
      />
      <button
        type="button"
        className={`${quiet} mt-3 w-full`}
        disabled={upload.busy}
        aria-describedby={problem ? `${id}-error` : undefined}
        data-problem={problem ? "" : undefined}
        onClick={() => file.current?.click()}
      >
        <PictureIcon />
        {upload.busy ? "Uploading…" : "Upload an image"}
      </button>
      {problem && (
        <p id={`${id}-error`} role="alert" className={errorText}>
          {problem}
        </p>
      )}

      <p id={`${id}-ready`} className="mt-5 text-[0.9375rem] text-muted">
        Or use a ready-made one
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-ready`}
        className="mt-2 grid grid-cols-6 gap-2 lg:grid-cols-3"
      >
        {ready.map((c, i) => (
          <label
            key={c.src}
            className="relative aspect-square cursor-pointer lg:aspect-[4/3] overflow-hidden rounded-lg outline-ink has-checked:outline-3 has-checked:outline-offset-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-4"
          >
            <input
              type="radio"
              name={`${id}-cover`}
              // As large as the picture, so that all of it is scrolled into view on focus.
              className="absolute inset-0 size-full cursor-pointer appearance-none outline-none"
              checked={cover === c.src}
              onChange={() => pick(c)}
            />
            <Image
              src={c.src}
              alt={c.alt || `Ready-made cover ${i + 1}`}
              fill
              sizes="8rem"
              className="object-cover"
            />
          </label>
        ))}
      </div>

      <TextField
        className="mt-6"
        label="Describe the cover"
        hint="For people who can’t see it."
        name="coverAlt"
        value={alt}
        error={altError}
        placeholder="The app listing three transcripts"
        autoComplete="off"
        onChange={(e) => onChange({ coverAlt: e.target.value })}
      />
    </fieldset>
  );
}
