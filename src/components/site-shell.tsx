import type { ReactNode } from "react";
import { roles, story, studies } from "@/content/profile";
import { SiteHeader } from "./site-header";
import { SmoothScroll } from "./smooth-scroll";
import { Studio } from "./studio/studio";

/** The giant figures: all those of the story, and one for pages that don't exist. See MARKS in src/studio/shots.ts. */
const figures = [
  ...story.flatMap(({ told }) => told.map(({ figure }) => figure)),
  "404",
];
/** What the scene about my research shows for each topic. */
const topics = studies.map(({ form, asks }) => ({ form, asks }));
/** What stands over the frames of light: when each place began. */
const dates = roles.map(({ since }) => since);

/** What every public page has around it. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="button button-solid fixed top-3 left-3 z-50 -translate-y-20 focus:translate-y-0"
      >
        Skip to content
      </a>
      {/* Only an element where scripts are off: see the variants in globals.css. */}
      <noscript>
        <i className="no-scripts" hidden />
      </noscript>
      <Studio figures={figures} dates={dates} topics={topics} />
      <SmoothScroll />
      <SiteHeader />
      <main id="main">{children}</main>
    </>
  );
}
