"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
];

/** The main links. The one for the part of the page that is on screen is marked. */
export function SiteNav() {
  const path = usePathname();
  const [here, setHere] = useState<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page has other sections
  useEffect(() => {
    setHere(null);
    const seen = new Set<string>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting) seen.add(target.id);
          else seen.delete(target.id);
        setHere(links.findLast(({ id }) => seen.has(id))?.id ?? null);
      },
      // Whatever crosses the middle of the screen.
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const { id } of links) {
      const section = document.getElementById(id);
      if (section) watch.observe(section);
    }
    return () => watch.disconnect();
  }, [path]);
  const current = path.startsWith("/projects") ? "projects" : here;
  return (
    <nav aria-label="Main" className="-mr-2 flex sm:-mr-4">
      {links.map(({ id, label }) => (
        <Link
          key={id}
          href={`/#${id}`}
          aria-current={current === id ? "true" : undefined}
          className={
            id === "skills" ? "nav-link max-[27rem]:hidden" : "nav-link"
          }
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
