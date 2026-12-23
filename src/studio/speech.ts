import type { Placed } from "./covers";
import type { Mark } from "./figures";
import type { Post } from "./gates";
import lines from "./lines.json";

/**
 * `hello` is the sign at the start, `read` shows how written things are said, `sync` is spoken face to face, and
 * `ask` is a question with its answer, or with none.
 */
export type Script = keyof typeof lines;

/**
 * What stands in lines.json: `[3m|three million]` is written one way and said another. Those pairs are what the
 * speech engine really puts out, word for word.
 */
export type Piece = { written: string; said: string };
const pieces = (line: string): Piece[] =>
  [...line.matchAll(/\[([^|\]]*)\|([^\]]*)\]|[^[]+/g)].map(
    ([all, written, said]) =>
      written === undefined ? { written: all, said: all } : { written, said },
  );
export type Line = { pieces: Piece[]; written: string; said: string };
const read = (line: string): Line => {
  const all = pieces(line);
  return {
    pieces: all,
    written: all.map((p) => p.written).join(""),
    said: all.map((p) => p.said).join(""),
  };
};

/** What a mouth does for one sound: how far it opens, how wide it is, and how loud the sound is, 0 to 1. */
export type Mouth = { open: number; wide: number; loud: number };
export const REST: Mouth = { open: 0, wide: 1, loud: 0 };
const mouths: [letters: string, mouth: Mouth, length: number][] = [
  ["a", { open: 0.95, wide: 0.72, loud: 1 }, 1.7],
  ["e", { open: 0.55, wide: 0.95, loud: 0.86 }, 1.4],
  ["iy", { open: 0.34, wide: 1.06, loud: 0.8 }, 1.4],
  ["o", { open: 0.78, wide: 0.44, loud: 0.95 }, 1.7],
  ["uw", { open: 0.4, wide: 0.3, loud: 0.76 }, 1.5],
  // Lips together, and lip to teeth.
  ["mbp", { open: 0, wide: 0.8, loud: 0.16 }, 1.2],
  ["fv", { open: 0.12, wide: 0.86, loud: 0.26 }, 0.9],
  ["lrn", { open: 0.3, wide: 0.78, loud: 0.56 }, 0.9],
  ["dtgkcqxszjh", { open: 0.22, wide: 0.86, loud: 0.38 }, 0.8],
  [" -", { open: 0.02, wide: 0.92, loud: 0.02 }, 0.8],
  [",.", { open: 0, wide: 0.98, loud: 0 }, 2.4],
];
const sounds = new Map(
  mouths.flatMap(([letters, mouth, length]) =>
    [...letters].map((letter) => [letter, { mouth, length }] as const),
  ),
);
/** Seconds for one unit of length above. */
const PACE = 0.056;

type Said = {
  seconds: number;
  /** Every mouth and the moment it is reached, from 0 to 1. */
  mouths: { mouth: Mouth; at: number }[];
  /** Every word and the moment it begins, from 0 to 1. */
  words: { word: string; at: number }[];
};
const known = new Map<string, Said>();

/** Works out how a line is said: how long it takes, and what the mouth does along the way. */
export function saying(text: string): Said {
  const before = known.get(text);
  if (before) return before;
  const row = [...text.toLowerCase()].map((letter) => sounds.get(letter));
  const total = row.reduce((sum, sound) => sum + (sound?.length ?? 0), 0) || 1;
  const said: Said = {
    seconds: Math.max(0.75, total * PACE),
    mouths: [],
    words: [],
  };
  let at = 0;
  row.forEach((sound, i) => {
    if (text[i] !== " ") {
      if (i === 0 || text[i - 1] === " ")
        said.words.push({ word: "", at: at / total });
      said.words[said.words.length - 1].word += text[i];
    }
    if (!sound) return;
    said.mouths.push({
      mouth: sound.mouth,
      at: (at + sound.length / 2) / total,
    });
    at += sound.length;
  });
  known.set(text, said);
  return said;
}

/** What the mouth looks like `t` of the way through a line, from 0 to 1. Outside of that it rests. */
export function mouthAt(text: string, t: number): Mouth {
  if (t <= 0 || t >= 1) return REST;
  const row = saying(text).mouths;
  const next = row.findIndex(({ at }) => at > t);
  const a = next === 0 ? { mouth: REST, at: 0 } : row.at(next - 1);
  const b = next < 0 ? { mouth: REST, at: 1 } : row[next];
  if (!a) return REST;
  const k = Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at || 1)));
  const mix = (key: keyof Mouth) =>
    a.mouth[key] + (b.mouth[key] - a.mouth[key]) * k * k * (3 - 2 * k);
  return { open: mix("open"), wide: mix("wide"), loud: mix("loud") };
}

/** The sound itself, for drawing: how loud it is, with the grain of a voice on it. */
export function waveAt(text: string, t: number) {
  const { loud } = mouthAt(text, t);
  const s = t * saying(text).seconds;
  const grain =
    0.6 +
    0.4 * Math.sin(s * 61 + text.length) * Math.sin(s * 23.7 + text.length * 2);
  return loud * grain;
}

/**
 * `line`: something else is being said. `write`: someone is typing a message. `sent`: it went out.
 * `glide`: the page is on its way to `y` and arrives in so many seconds, or null when a visitor stops it.
 * `frame`: the scene was drawn. This is where the project covers, the frames of light and the giant figures are now,
 * which of the frames the robot is walking through, and which of all the things done on the way is being told.
 */
type Events = {
  line: [];
  write: [text: string];
  sent: [];
  glide: [to: { y: number; seconds: number } | null];
  frame: [
    scene: {
      covers: Placed[];
      posts: Post[];
      marks: Mark[];
      walk: number;
      told: number;
    },
  ];
};
const listeners: {
  [E in keyof Events]: Set<(...detail: Events[E]) => void>;
} = {
  line: new Set(),
  write: new Set(),
  sent: new Set(),
  glide: new Set(),
  frame: new Set(),
};

const scripts = Object.fromEntries(
  Object.entries(lines).map(([name, all]) => [name, all.map(read)]),
) as Record<Script, Line[]>;
/** `turn` counts the lines, so that the same line said twice is still two lines. */
export type Now = { script: Script; index: number; turn: number };
let now: Now = { script: "hello", index: 0, turn: 0 };

/** Between the page and the 3D scene: both can start a line, and both hear about it. */
export const speech = {
  lines: scripts,
  get now() {
    return now;
  },
  on<E extends keyof Events>(event: E, listener: (...d: Events[E]) => void) {
    listeners[event].add(listener);
    return () => {
      listeners[event].delete(listener);
    };
  },
  tell<E extends keyof Events>(event: E, ...detail: Events[E]) {
    for (const listener of listeners[event]) listener(...detail);
  },
  /** On to the next line, or to the first one when the script changes. */
  next(script: Script = now.script) {
    const index = script === now.script ? now.index + 1 : 0;
    now = {
      script,
      index: index % scripts[script].length,
      turn: now.turn + 1,
    };
    speech.tell("line");
  },
};
