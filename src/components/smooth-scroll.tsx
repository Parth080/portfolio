"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Wheel } from "@/lib/wheel";
import { ease } from "@/studio/shots";
import { speech } from "@/studio/speech";

/** From this many screens on, the camera flies straight there instead of going through everything in between. */
const FAR = 1.6;

/** Where a link leads on this page: the element, or null for the very top. Anything else is not for us. */
function targetOf(event: MouseEvent) {
  if (event.button || event.metaKey || event.ctrlKey) return;
  if (event.shiftKey || event.altKey || event.defaultPrevented) return;
  const link = (event.target as Element).closest?.<HTMLAnchorElement>(
    "a[href]",
  );
  if (!link || link.target || link.hasAttribute("download")) return;
  const url = new URL(link.href);
  const same = (["origin", "pathname", "search"] as const).every(
    (part) => url[part] === location[part],
  );
  if (!same) return;
  const spot = url.hash
    ? document.getElementById(decodeURIComponent(url.hash.slice(1)))
    : null;
  if (url.hash && !spot) return;
  return { link, url, spot };
}

/** How far down the page a link to `spot` ends up. */
function placeOf(spot: Element | null) {
  if (!spot) return 0;
  const root = document.documentElement;
  const keep = [
    getComputedStyle(spot).scrollMarginTop,
    getComputedStyle(root).scrollPaddingTop,
  ].reduce((sum, value) => sum + (Number.parseFloat(value) || 0), 0);
  const y = spot.getBoundingClientRect().top + scrollY - keep;
  return Math.max(0, Math.min(root.scrollHeight - innerHeight, y));
}

/**
 * Evens out the steps of a mouse wheel, so the camera glides, and turns links within the page into camera moves.
 * Fingers, on a screen or a trackpad, keep the device's own scrolling, and people who asked for less motion get theirs
 * as it was.
 */
export function SmoothScroll() {
  const lenis = useRef<Lenis>(null);
  const path = usePathname();
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    let back = 0;
    /** The text comes back, wherever the page is now. */
    const show = () => {
      clearTimeout(back);
      delete root.dataset.gliding;
    };
    const start = () => {
      show();
      lenis.current?.destroy();
      lenis.current = null;
      if (motion.matches) return;
      const scroll = new Lenis({
        autoRaf: true,
        stopInertiaOnNavigate: true,
      });
      const wheel = new Wheel();
      scroll.on("virtual-scroll", ({ event }) => {
        if (event instanceof WheelEvent) {
          const pull = wheel.follow(event, devicePixelRatio);
          scroll.options.smoothWheel = pull !== null;
          if (pull !== null) scroll.options.lerp = pull;
          return;
        }
        // A finger on the page always wins.
        if (event.type !== "touchmove" || !("gliding" in root.dataset)) return;
        speech.tell("glide", null);
        show();
      });
      lenis.current = scroll;
    };
    const go = (event: MouseEvent) => {
      const scroll = lenis.current;
      const to = scroll && targetOf(event);
      if (!to) return;
      event.preventDefault();
      const { link, url, spot } = to;
      if (url.href !== location.href) history.pushState(null, "", url);
      const y = placeOf(spot);
      const screens = Math.abs(y - scrollY) / innerHeight;
      // The next press of the Tab key continues from there.
      const land = spot ?? document.getElementById("main");
      land?.setAttribute("tabindex", "-1");
      land?.focus({ preventScroll: true });
      const flies =
        screens > FAR &&
        !link.hasAttribute("data-along") &&
        document.querySelector(
          ".studio:is([data-live=webgpu], [data-live=webgl2])",
        );
      if (!flies) {
        const duration = Math.min(2.8, 0.7 + screens * 0.4);
        scroll.scrollTo(y, { duration, easing: ease });
        return;
      }
      // The text steps aside while the camera flies, and is back for the last bit of the way.
      const seconds = Math.min(1.8, 1.25 + screens * 0.025);
      root.dataset.gliding = "";
      clearTimeout(back);
      back = window.setTimeout(show, seconds * 870);
      speech.tell("glide", { y, seconds });
      scroll.scrollTo(y, { duration: seconds, easing: ease, lock: true });
    };
    start();
    motion.addEventListener("change", start);
    // Before the router hears about it.
    addEventListener("click", go, { capture: true });
    return () => {
      motion.removeEventListener("change", start);
      removeEventListener("click", go, { capture: true });
      show();
      lenis.current?.destroy();
      lenis.current = null;
    };
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the address is what tells us the page changed
  useEffect(() => {
    lenis.current?.reset();
  }, [path]);
  return null;
}
