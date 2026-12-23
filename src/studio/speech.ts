import type { Placed } from "./covers";
import lines from "./lines.json";

/** `written` is how a line looks on paper, where that differs from how it is said. */
export type Line = { text: string; written?: string };
/** `hello` is said to visitors. `read` are things a voice has to know how to read. */
export type Script = keyof typeof lines;
/** How long one line takes, in seconds. The loudness of each moment is in levels.json. */
export const SECONDS = 1.9;

/**
 * `line`: something else is being said. `write`: someone is typing a message. `sent`: it went out.
 * `frame`: the scene was drawn, with the project covers standing here.
 */
type Events = {
  line: [];
  write: [text: string];
  sent: [];
  frame: [covers: Placed[]];
};
const listeners: {
  [E in keyof Events]: Set<(...detail: Events[E]) => void>;
} = { line: new Set(), write: new Set(), sent: new Set(), frame: new Set() };

/** What is said to begin with, and what the server renders. */
export const OPENING = { script: "hello" as Script, index: 0 };
let now = OPENING;

/** Between the page and the 3D scene: both can start a line, and both hear about it. */
export const speech = {
  lines: lines as Record<Script, Line[]>,
  get now() {
    return now;
  },
  on<E extends keyof Events>(event: E, listener: (...d: Events[E]) => void) {
    listeners[event].add(listener);
    return () => {
      listeners[event].delete(listener);
    };
  },
  say(script: Script, index: number) {
    now = { script, index: index % lines[script].length };
    for (const tell of listeners.line) tell();
  },
  /** On to the next line, or to the first one when the script changes. */
  next(script: Script = now.script) {
    speech.say(script, script === now.script ? now.index + 1 : 0);
  },
  write(text: string) {
    for (const tell of listeners.write) tell(text);
  },
  sent() {
    for (const tell of listeners.sent) tell();
  },
  frame(covers: Placed[]) {
    for (const tell of listeners.frame) tell(covers);
  },
};
