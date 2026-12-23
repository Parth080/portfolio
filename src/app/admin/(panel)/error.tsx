"use client";

export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="shell grid justify-items-start gap-5 pt-12 pb-24">
      <h1 className="display text-title">This page didn’t load.</h1>
      <p className="max-w-[36rem] text-lead text-muted">
        The server log has the reason
        {error.digest ? `, under ${error.digest}` : ""}. Nothing you saved is
        affected.
      </p>
      <button type="button" className="button button-solid" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
