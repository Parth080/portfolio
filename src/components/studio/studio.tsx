"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { STILL } from "@/studio/shots";
import type { Options, Stage } from "@/studio/stage";

// The check lets the server build leave the graphics code out.
const load = () =>
  typeof window === "undefined"
    ? Promise.reject(new Error("The 3D scene only exists in a browser"))
    : import("@/studio/stage");

type Connection = { saveData?: boolean; effectiveType?: string };
const spare = () => {
  const line = (navigator as { connection?: Connection }).connection;
  return line?.saveData || /2g/.test(line?.effectiveType ?? "");
};

/**
 * The room behind every page. It opens as a picture of the robot in the dark; once the page has loaded the
 * 3D scene takes over from exactly there and the light comes on. It stays while visitors move between pages.
 *
 * People who asked for less motion or less data, devices that can't do 3D and phones held sideways get pictures
 * instead: see the `calm` variant in globals.css.
 */
export function Studio({ figures, dates, topics }: Omit<Options, "font">) {
  const holder = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage>(null);
  const path = usePathname();

  useEffect(() => {
    const home = holder.current;
    if (!home) return;
    const calm = matchMedia(STILL);
    let run = new AbortController();
    const start = async () => {
      run.abort();
      run = new AbortController();
      if (calm.matches || spare()) {
        home.dataset.live = "picture";
        return;
      }
      const { signal } = run;
      const canvas = document.createElement("canvas");
      try {
        const { Stage } = await load();
        signal.throwIfAborted();
        home.append(canvas);
        signal.addEventListener("abort", () => canvas.remove());
        const font = getComputedStyle(home).fontFamily;
        const opened = await Stage.open(
          canvas,
          { figures, dates, topics, font },
          signal,
        );
        signal.addEventListener("abort", () => opened.close());
        stage.current = opened;
        home.dataset.live = opened.backend;
      } catch (error) {
        if (signal.aborted) return;
        canvas.remove();
        home.dataset.live = "picture";
        console.error(
          "3D could not start on this device; showing a picture instead.",
          error,
        );
      }
    };
    // The page itself comes first.
    let idle = 0;
    const wait = () => {
      idle = requestIdleCallback(start, { timeout: 1200 });
    };
    if (document.readyState === "complete") wait();
    else addEventListener("load", wait, { once: true });
    calm.addEventListener("change", start);
    return () => {
      removeEventListener("load", wait);
      cancelIdleCallback(idle);
      calm.removeEventListener("change", start);
      run.abort();
      stage.current = null;
      delete home.dataset.live;
    };
  }, [figures, dates, topics]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the address is what tells us the page changed
  useEffect(() => {
    stage.current?.travel();
  }, [path]);

  return (
    <div
      ref={holder}
      className="studio"
      aria-hidden="true"
      data-home={path === "/" ? "" : undefined}
    />
  );
}
