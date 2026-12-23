"use client";

import { type CSSProperties, useSyncExternalStore } from "react";
import { type Line, speech } from "@/studio/speech";

const subscribe = (listener: () => void) => speech.on("line", listener);

/** Something written, and how it is read out. The robot shows the first and says the second. */
export function Voice() {
  const line = useSyncExternalStore(
    subscribe,
    (): Line =>
      speech.lines.read[speech.now.script === "read" ? speech.now.index : 0],
    () => speech.lines.read[0],
  );
  const words = line.text.split(" ");
  return (
    <button type="button" onClick={() => speech.next("read")} className="voice">
      <span key={line.text} className="block">
        <span className="voice-written display">{line.written}</span>
        {words.map((word, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a new line replaces them all
            key={i}
            className="voice-word"
            style={{ "--k": i / words.length } as CSSProperties}
          >
            {word}{" "}
          </span>
        ))}
      </span>
      <span className="scripted voice-again">Try another one</span>
    </button>
  );
}
