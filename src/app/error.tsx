"use client";

import { profile } from "@/content/profile";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="shell flex min-h-svh flex-col items-start justify-center gap-6 py-20">
      <h1 className="display text-display">This page broke.</h1>
      <p className="max-w-[34rem] text-lead text-muted">
        That’s an error on my side. Try again, or email me at{" "}
        <a
          href={`mailto:${profile.email}`}
          className="text-link underline underline-offset-4"
        >
          {profile.email}
        </a>
        {error.digest ? ` and mention ${error.digest}` : ""}.
      </p>
      <button type="button" onClick={retry} className="button button-solid">
        Try again
      </button>
    </main>
  );
}
