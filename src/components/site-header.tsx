import Link from "next/link";
import { profile } from "@/content/profile";
import { Mark } from "./icons";
import { SiteNav } from "./site-nav";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell flex h-18 items-center justify-between gap-2">
        <Link
          href="/"
          className="-ml-1.5 rounded-full p-1.5"
          aria-label={`${profile.name}, home`}
        >
          <Mark />
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
