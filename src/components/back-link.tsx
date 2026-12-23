"use client";

import Link from "next/link";
import { BackIcon } from "./icons";

/** Which project someone is coming back from. `ProjectRing` takes them to its cover. */
export const returning = { slug: null as string | null };

export function BackLink({ slug }: { slug: string }) {
  return (
    <Link
      href="/#projects"
      scroll={false}
      transitionTypes={["back"]}
      onClick={() => {
        returning.slug = slug;
      }}
      className="button button-line mb-8"
    >
      <BackIcon />
      All projects
    </Link>
  );
}
