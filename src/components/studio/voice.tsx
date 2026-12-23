"use client";

import { type CSSProperties, useSyncExternalStore } from "react";
import { type Now, saying, speech } from "@/studio/speech";

const subscribe = (listener: () => void) => speech.on("line", listener);
const first: Now = { script: "read", index: 0, turn: 0 };

/** Something written, and how it is said. Where the two differ they are lit, and the words follow the voice. */
export function Voice() {
  const { index, turn } = useSyncExternalStore(
    subscribe,
    () => (speech.now.script === "read" ? speech.now : first),
    () => first,
  );
  const line = speech.lines.read[index];
  const { seconds, words } = saying(line.said);
  let n = 0;
  return (
    <button type="button" onClick={() => speech.next("read")} className="voice">
      <span key={turn} className="voice-line">
        <span className="voice-written">
          {line.pieces.map(({ written, said }) =>
            written === said ? written : <mark key={said}>{written}</mark>,
          )}
        </span>
        <span className="voice-said">
          {line.pieces.map(({ written, said }) => {
            const changed = written !== said;
            return said
              .split(" ")
              .filter(Boolean)
              .map((part) => {
                // A full stop right after a number belongs to the word before it.
                const word = words[n];
                const alone = /^[.,?!]/.test(part);
                if (!alone) n++;
                const Tag = changed ? "mark" : "span";
                return (
                  <Tag
                    key={`${n}${part}`}
                    className="voice-word"
                    style={
                      {
                        "--s": `${((word ?? words[n - 1]).at * seconds).toFixed(2)}s`,
                      } as CSSProperties
                    }
                  >
                    {alone ? part : ` ${part}`}
                  </Tag>
                );
              });
          })}
        </span>
      </span>
      <span className="scripted voice-again">Read another one</span>
    </button>
  );
}
