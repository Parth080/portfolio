"use client";

import { useEffect } from "react";
import { MARKS } from "@/studio/shots";
import { speech } from "@/studio/speech";

/** Keeps the label of the giant figure that is lit right above it, wherever the camera goes. */
export function FigureLabels() {
  useEffect(() => {
    // A scene can have several. They come in the same order as the figures.
    const taken = new Map<string, number>();
    const labels = MARKS.map(({ shot }) => {
      const nth = taken.get(shot) ?? 0;
      taken.set(shot, nth + 1);
      const all = document.querySelectorAll<HTMLElement>(
        `[data-shot="${shot}"] [data-label]`,
      );
      return all[nth];
    });
    const off = speech.on("frame", ({ marks }) => {
      marks.forEach(({ left, top, power }, i) => {
        const label = labels[i];
        if (!label) return;
        const { style } = label;
        const shown = power > 0.02;
        style.visibility = shown ? "visible" : "hidden";
        if (!shown) return;
        style.opacity = String(Math.min(1, power * 1.2));
        style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) translateY(-100%)`;
      });
    });
    return () => {
      off();
      for (const label of labels) label?.removeAttribute("style");
    };
  }, []);
  return null;
}
