"use client";

import { useEffect, useRef } from "react";
import { speech } from "@/studio/speech";

/** Shows the text of the topic the scene is at. The light under its name grows as the page scrolls through it. */
export function Topics() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const scene = mark.current?.closest<HTMLElement>(".scene");
    if (!scene) return;
    const parts = [...scene.querySelectorAll<HTMLElement>(".scene-part")];
    const links = [...scene.querySelectorAll<HTMLElement>(".topics-name")];
    let [last, here] = [0, 0];
    const show = (at: number) => {
      here = at;
      parts.forEach((part, i) => {
        part.toggleAttribute("data-told", i === at);
      });
      links.forEach((link, i) => {
        if (i === at) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    };
    const off = speech.on("frame", ({ topic }) => {
      if (Math.abs(topic - last) < 0.002) return;
      last = topic;
      const at = Math.min(parts.length - 1, Math.floor(topic));
      if (at !== here) show(at);
      links[at].style.setProperty("--along", (topic - at).toFixed(3));
    });
    return () => {
      off();
      show(0);
      for (const link of links) link.removeAttribute("style");
    };
  }, []);
  return <span ref={mark} hidden />;
}
