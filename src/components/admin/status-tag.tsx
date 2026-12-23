import type { Project } from "@/db/schema";

export function StatusTag({ status }: { status: Project["status"] }) {
  const live = status === "published";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[0.875rem] leading-5 font-semibold ${live ? "bg-good text-dark" : "bg-line"}`}
    >
      {live ? "Published" : "Draft"}
    </span>
  );
}
