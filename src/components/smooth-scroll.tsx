"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Evens out the steps of a mouse wheel, so the camera glides. Touch keeps the device's own scrolling, and
 * people who asked for less motion get theirs as it was.
 */
export function SmoothScroll() {
  const lenis = useRef<Lenis>(null);
  const path = usePathname();
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const start = () => {
      lenis.current?.destroy();
      lenis.current = motion.matches
        ? null
        : new Lenis({
            autoRaf: true,
            lerp: 0.14,
            anchors: { lerp: 0.075 },
            stopInertiaOnNavigate: true,
          });
    };
    start();
    motion.addEventListener("change", start);
    return () => {
      motion.removeEventListener("change", start);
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
