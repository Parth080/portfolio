"use client";

import { useLayoutEffect, useRef } from "react";
import type { Placed } from "@/studio/covers";
import { RING } from "@/studio/shots";
import { speech } from "@/studio/speech";
import { returning } from "./back-link";

/**
 * Lays the project links around it exactly over the covers in the 3D scene, frame by frame. The scene draws
 * the covers; the one in front is also shown by the page, which is sharper and carries over to its own page.
 */
export function ProjectRing() {
  const mark = useRef<HTMLSpanElement>(null);
  // Before the browser paints, so that coming back lands in front of the right project.
  useLayoutEffect(() => {
    const section = mark.current?.closest<HTMLElement>(".carousel");
    if (!section) return;
    const room = matchMedia(RING);
    let off = new AbortController();
    const start = () => {
      off.abort();
      off = new AbortController();
      if (room.matches) lay(section, off.signal);
    };
    const back = section.querySelector<HTMLElement>(
      `a[href="/projects/${returning.slug}"]`,
    );
    returning.slug = null;
    if (back) {
      const ring =
        room.matches && !document.querySelector(".studio[data-live=picture]");
      const { top } = back.getBoundingClientRect();
      scrollTo({
        top: ring ? stop(section, back) : top + scrollY - 104,
        behavior: "instant",
      });
    }
    start();
    room.addEventListener("change", start);
    return () => {
      room.removeEventListener("change", start);
      off.abort();
    };
  }, []);
  return <span ref={mark} hidden />;
}

/** How far down the page a project is the one in front. */
function stop(section: HTMLElement, link: Element) {
  const { top, height } = section.getBoundingClientRect();
  const links = [...section.querySelectorAll("a.project")];
  const k = links.indexOf(link) / Math.max(1, links.length - 1);
  return top + scrollY + k * (height - innerHeight);
}

function lay(section: HTMLElement, signal: AbortSignal) {
  const all = <T extends HTMLElement>(what: string) => [
    ...section.querySelectorAll<T>(what),
  ];
  const [covers, texts, links, ticks] = [
    all("[data-cover]"),
    all("[data-about]"),
    all("a.project"),
    all(".carousel-tick"),
  ];
  let shown = true;
  const show = ({ covers: placed }: { covers: Placed[] }) => {
    if (placed.length !== covers.length) return;
    const seen = placed.some(({ place }) => place);
    if (!seen && !shown) return;
    shown = seen;
    // The covers are placed on the screen, but their list scrolls until it sticks.
    const view = section.firstElementChild as HTMLElement;
    const slip = view.getBoundingClientRect().top;
    const wide = covers[0].offsetWidth || 1;
    placed.forEach(({ near, place }, i) => {
      const { style } = covers[i];
      style.visibility = place ? "visible" : "hidden";
      if (place) {
        style.transform = `translateY(${-slip}px) ${place(wide)}`;
        style.opacity = String(Math.min(1, Math.max(0, (near - 0.94) / 0.05)));
        style.zIndex = near > 0.5 ? "1" : "";
      }
      const about = Math.max(0, Math.min(1, near * 2.4 - 1.2));
      texts[i].style.opacity = String(about);
      texts[i].style.translate = `0 ${(1 - about) * 1.5}rem`;
      texts[i].style.pointerEvents = about > 0.5 ? "" : "none";
      ticks[i]?.style.setProperty("--near", String(+near.toFixed(3)));
    });
  };
  signal.addEventListener("abort", speech.on("frame", show));
  // Someone going through the links with the keyboard takes the camera along.
  section.addEventListener(
    "focusin",
    ({ target }) => {
      const link = links.find((e) => e === target);
      if (!link?.matches(":focus-visible")) return;
      scrollTo({ top: stop(section, link), behavior: "instant" });
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    for (const e of [...covers, ...texts, ...ticks]) e.removeAttribute("style");
  });
}
