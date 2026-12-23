"use client";

import { useEffect } from "react";
import { MARKS } from "@/studio/shots";
import { speech } from "@/studio/speech";

/** Keeps the label of the giant figure that is lit right above it, wherever the camera goes. */
export function FigureLabels() {
  useEffect(() => {
    const labels = MARKS.map(({ shot }) =>
      document.querySelector<HTMLElement>(`[data-shot="${shot}"] [data-label]`),
    );
    const views = labels.map((label) => label?.closest(".scene-view"));
    const off = speech.on("frame", ({ marks }) => {
      marks.forEach(({ left, top, power }, i) => {
        const [label, view] = [labels[i], views[i]];
        if (!label || !view) return;
        const { style } = label;
        const shown = power > 0.02;
        style.visibility = shown ? "visible" : "hidden";
        if (!shown) return;
        // The figure stands in the room, its label on a page that may still be scrolling into place.
        const from = view.getBoundingClientRect();
        const [x, y] = [left - from.left, top - from.top];
        style.opacity = String(Math.min(1, power * 1.2));
        style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(-100%)`;
      });
    });
    return () => {
      off();
      for (const label of labels) label?.removeAttribute("style");
    };
  }, []);
  return null;
}
