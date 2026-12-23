/** Stands in for a list or form while it loads. */
export function Waiting({ rows }: { rows: number }) {
  return (
    <div role="status" className="mt-8 grid gap-3 motion-safe:animate-pulse">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical, fixed placeholders
        <div key={i} className="h-24 rounded-xl bg-raised" />
      ))}
    </div>
  );
}
