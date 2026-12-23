import Link from "next/link";
import { profile } from "@/content/profile";
import { SiteNav } from "./site-nav";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell flex h-18 items-center justify-between gap-2">
        <Link
          href="/"
          className="home-link"
          aria-label={`${profile.name}, home`}
        >
          <HomeMark />
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}

/** The mark. Its ring fills up as the page scrolls, and the eye turns into the way back up. */
function HomeMark() {
  const ring = { cx: 19, cy: 19, r: 15.5, strokeWidth: 3 };
  return (
    <svg
      viewBox="0 0 38 38"
      width="38"
      height="38"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <circle {...ring} />
      <circle {...ring} pathLength="1" className="home-way" />
      <circle
        cx="19"
        cy="19"
        r="7"
        fill="currentColor"
        stroke="none"
        className="home-eye"
      />
      <path
        d="M19 25V13.5m-5 5 5-5 5 5"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="home-up"
      />
    </svg>
  );
}
