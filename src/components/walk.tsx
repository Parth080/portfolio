"use client";

import { useEffect, useRef } from "react";
import { WALK } from "@/studio/shots";
import { speech } from "@/studio/speech";

const clamp = (v: number, most: number) => Math.min(most, Math.max(0, v));

/**
 * Shows the text of the place the robot is at. A frame of light on its way to the robot uncovers the next text and
 * covers the last one, exactly along its post, or along its beam on upright screens. While the robot stands still, a
 * light runs down the text, as far as the page has been scrolled. On phones it runs along under one name after the
 * other, and only the text of that one is there.
 */
export function Walk() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const section = mark.current?.closest<HTMLElement>(".career");
    if (!section) return;
    const roles = [...section.querySelectorAll<HTMLElement>(".career-role")];
    const links = [...section.querySelectorAll<HTMLElement>(".career-index a")];
    const lists = roles.map((role) => {
      const list = role.querySelector<HTMLElement>(".career-did");
      return { list, rows: [...(list?.children ?? [])] as HTMLElement[] };
    });
    /** Where each row of each list begins, and at the end where the last one ends, in pixels. */
    let ends: number[][] = [];
    const measure = () => {
      ends = lists.map(({ rows }) => {
        const last = rows.at(-1);
        const end = last ? last.offsetTop + last.offsetHeight : 0;
        return [...rows.map((row) => row.offsetTop), end];
      });
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(section);
    const room = matchMedia(WALK);
    let laid = false;
    const clear = () => {
      laid = false;
      for (const role of roles) role.removeAttribute("style");
      for (const { list, rows } of lists) {
        list?.removeAttribute("style");
        for (const row of rows) row.removeAttribute("data-told");
      }
      for (const link of links) {
        link.removeAttribute("style");
        link.removeAttribute("aria-current");
      }
    };
    const off = speech.on("frame", ({ posts, walk, told }) => {
      if (!room.matches) {
        if (laid) clear();
        return;
      }
      if (posts.length !== roles.length) return;
      laid = true;
      const upright = innerWidth / innerHeight < 0.9;
      const box = roles[0].getBoundingClientRect();
      const [start, size] = upright
        ? [box.top, box.height]
        : [box.left, box.width];
      const edge = (i: number) =>
        i < posts.length ? posts[i][upright ? "top" : "left"] : -start - size;
      roles.forEach(({ style }, i) => {
        // From the frame that comes next to its own.
        const from = clamp(edge(i + 1) - start, size).toFixed(1);
        const to = clamp(start + size - edge(i), size).toFixed(1);
        style.clipPath = upright
          ? `inset(${from}px -1rem ${to}px)`
          : `inset(-1rem ${to}px -1rem ${from}px)`;
      });
      let before = 0;
      lists.forEach(({ list, rows }, i) => {
        const at = clamp(told - before, rows.length);
        before += rows.length;
        const row = Math.min(rows.length - 1, Math.floor(at));
        const [top, bottom] = ends[i].slice(row);
        const read = top + (bottom - top) * (at - row);
        list?.style.setProperty("--read", `${read.toFixed(1)}px`);
        list?.style.setProperty("--along", (at - row).toFixed(3));
        rows.forEach((one, n) => {
          one.toggleAttribute("data-told", n === row);
        });
      });
      const here = Math.round(walk);
      links.forEach((link, i) => {
        link.style.setProperty(
          "--near",
          clamp(1 - Math.abs(walk - i), 1).toFixed(3),
        );
        if (i === here) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    });
    return () => {
      off();
      sizes.disconnect();
      clear();
    };
  }, []);
  return <span ref={mark} hidden />;
}
