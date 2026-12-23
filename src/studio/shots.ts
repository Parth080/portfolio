import type { Stand } from "./figures";

/** Which parts are on the robot: 1 is in place, 0 is hovering nearby, -1 is out of sight. */
export type Built = {
  head: number;
  voice: number;
  mouth: number;
  screen: number;
  eyes: number;
  arms: number;
  legs: number;
};

/** What the camera sees at one moment. The robot always stands in the middle of the room. */
export type Shot = Built & {
  /** Metres from the top to the bottom of the picture, measured at the robot, and the height it looks at. */
  high: number;
  y: number;
  /** Angle of the lens, and how far it looks down, in degrees. */
  fov: number;
  pitch: number;
  /** Where on the screen the robot is: -1 is the left or lower edge, 1 the right or upper one. */
  side: number;
  up: number;
  /** Which way the robot faces, in degrees: below 0 is to the left. */
  turn: number;
  /** Which giant figure is lit, see MARKS. Halfway between two there is none. */
  mark: number;
  /** 0 to 1: the row of lights behind it follows its voice. */
  sound: number;
  /** 0 to 1: a ring of lights around it shows what it is studying. Then which topic that is, counted from 0. */
  study: number;
  topic: number;
  /** 0 to 1: the recording that runs across its face while it speaks. */
  track: number;
  /** 0 to 1: a document in front of it, and how far down that it has read. */
  paper: number;
  scan: number;
  /** 0 to 1: how many of the voices on the floor around it are live. */
  crowd: number;
  /**
   * 0 to 1: the frames of light it walks through. Then which one it stands in, and which of all the things done on the
   * way the page is telling about, both counted from 0.
   */
  gates: number;
  walk: number;
  told: number;
  /** 0 to 1: the project covers stand around it. Then which of them is in front, counted from 0. */
  ring: number;
  cover: number;
  /** 0 to 1: a veil over it all. */
  dim: number;
  /** 1 where the robot stands behind something on the page and moves along with it. */
  behind: number;
};

const whole: Built = {
  head: 1,
  voice: 1,
  mouth: 1,
  screen: 1,
  eyes: 1,
  arms: 1,
  legs: 1,
};
const gone: Built = {
  head: -1,
  voice: -1,
  mouth: -1,
  screen: -1,
  eyes: -1,
  arms: -1,
  legs: -1,
};
const first: Shot = {
  ...whole,
  high: 5.5,
  y: 1.98,
  fov: 26,
  pitch: 3,
  side: 0.44,
  up: 0,
  turn: -20,
  mark: 0,
  sound: 0,
  study: 0,
  topic: 0,
  track: 0,
  paper: 0,
  scan: 0,
  crowd: 0,
  gates: 0,
  walk: 0,
  told: 0,
  ring: 0,
  cover: 0,
  dim: 0,
  behind: 0,
};

/** On an upright screen the text is on top and the robot under it. */
const upright: Partial<Shot> = { side: 0, up: -0.4, high: 9, y: 2 };

/** How many topics the scene about research goes through, and how many screens of scrolling each of them gets. */
export const TOPICS = 6;
export const STUDY = 0.5;
/** Which giant figure is lit in the scenes from the research on, see MARKS. Most of the page has none. */
const RESEARCH = 4;
const RUN = 5;
const NONE = 6;
const LOST = 7;

/** `fit` is for upright screens: the highest and the lowest thing to show under the figure, and how much from left to right, in metres. */
type Take = {
  from: Partial<Shot>;
  to?: Partial<Shot>;
  fit?: { top: number; low: number; wide: number };
};
/**
 * Each section of the page has a shot. The camera drifts through it, then moves on to the next. The robot turns one way
 * through a scene and the other way through the one after, so that it never swings back in between.
 */
const takes = {
  /** Where the page shows the robot in the dark, see `Screen.robot`. */
  hello: { wide: { from: {} } },
  /** Speech: the speaker goes in, and what it says travels along the horizon. */
  voice: {
    wide: {
      from: {
        ...gone,
        voice: 0,
        high: 4.3,
        y: 1.5,
        side: 0.42,
        turn: 2,
        pitch: 6,
        mark: 0.7,
        sound: 0,
      },
      to: { voice: 1, high: 3.4, turn: -28, mark: 1, sound: 1 },
    },
    tall: {
      from: { ...upright, ...gone, voice: 0, turn: 16 },
      to: { turn: -18 },
      fit: { top: 3.05, low: 0.7, wide: 2.5 },
    },
  },
  /** Lip-sync: a recording runs across its face, and the mouth follows. */
  lips: {
    wide: {
      from: {
        ...gone,
        voice: 1,
        head: 1,
        mouth: 0,
        high: 3.7,
        y: 2.6,
        side: 0.45,
        turn: -30,
        pitch: 5,
        mark: 1.7,
        track: 0,
      },
      to: { mouth: 1, high: 3, turn: -8, mark: 2, track: 1 },
    },
    tall: {
      from: { ...upright, ...gone, voice: 1, head: 1, mouth: 0, turn: -24 },
      to: { turn: 6 },
      fit: { top: 4.35, low: 1.9, wide: 2.6 },
    },
  },
  /** Documents: its lamps read a page from top to bottom. */
  page: {
    wide: {
      from: {
        ...gone,
        voice: 1,
        head: 1,
        mouth: 1,
        screen: 0,
        eyes: 0,
        high: 4.5,
        y: 2.62,
        side: 0.46,
        turn: -4,
        pitch: 7,
        mark: 2.7,
      },
      to: {
        screen: 1,
        eyes: 1,
        high: 4.7,
        y: 2.45,
        turn: -26,
        mark: 3,
        paper: 1,
        scan: 1,
      },
    },
    tall: {
      from: {
        ...upright,
        ...gone,
        voice: 1,
        head: 1,
        mouth: 1,
        screen: 0,
        eyes: 0,
      },
      to: { turn: -18 },
      fit: { top: 5, low: 0.9, wide: 2.9 },
    },
  },
  /** Research: one topic after the other on the ring of lights, and what it does when there is no answer. */
  research: {
    wide: {
      from: {
        ...whole,
        arms: 0,
        legs: -1,
        high: 5.6,
        y: 2.3,
        side: 0.46,
        turn: -28,
        pitch: 6,
        mark: RESEARCH - 0.3,
        study: 0,
      },
      to: { arms: 1, high: 5, y: 2.25, turn: -6, mark: RESEARCH, study: 1 },
    },
    tall: {
      from: { ...upright, arms: 0, legs: -1, turn: -22 },
      to: { turn: 8 },
      fit: { top: 5, low: 0.9, wide: 4 },
    },
  },
  /** In production: it stands, and every light around it is someone talking to it. */
  run: {
    wide: {
      from: {
        ...whole,
        legs: 0,
        high: 5.8,
        y: 1.9,
        side: 0.48,
        turn: -2,
        pitch: 7,
        mark: RUN - 0.3,
        crowd: 0,
      },
      to: { legs: 1, high: 6.5, y: 1.95, turn: -26, mark: RUN, crowd: 1 },
    },
    tall: {
      from: upright,
      fit: { top: 4.3, low: -0.5, wide: 3.2 },
    },
  },
  /** Where I built it: it walks through one frame of light per job. */
  work: {
    wide: {
      from: {
        high: 6.3,
        y: 2.28,
        side: 0.5,
        turn: -23,
        pitch: 1,
        mark: NONE,
        gates: 1,
      },
      to: { turn: -10 },
    },
    tall: {
      from: { ...upright, turn: -6 },
      fit: { top: 4.75, low: -0.4, wide: 3.5 },
    },
  },
  projects: {
    wide: {
      from: {
        high: 6.6,
        y: 1.62,
        side: 0.31,
        up: 0.02,
        turn: 0,
        pitch: 9,
        mark: NONE,
        ring: 1,
      },
    },
    tall: { from: { ...upright, up: -0.2, dim: 0.92 } },
  },
  tools: {
    wide: {
      from: { high: 3.5, y: 3, side: 0.6, turn: -28, pitch: 3, mark: NONE },
      to: { high: 3.2, turn: -22 },
    },
    tall: { from: { ...upright, up: -0.2, dim: 0.88 } },
  },
  /** `y` is where the top of the form cuts the robot off. */
  contact: {
    wide: {
      from: { high: 5.3, y: 2.05, side: 0.5, turn: -10, mark: NONE, behind: 1 },
    },
    tall: { from: { ...upright, high: 7.6, y: 2.05, turn: 0 } },
  },
  /** Where there is no page. */
  lost: {
    wide: {
      from: { high: 5.8, y: 2, side: 0.46, turn: -24, pitch: 4, mark: LOST },
    },
    tall: {
      from: upright,
      fit: { top: 4.3, low: -0.5, wide: 3.2 },
    },
  },
  /** The first screen of a project: its cover stands on the right, its text in front of the robot. */
  project: {
    wide: {
      from: { high: 7.4, y: 2.4, side: -0.5, turn: 30, mark: NONE, dim: 0.9 },
    },
    tall: { from: { ...upright, dim: 0.88 } },
  },
  /** For pages with a lot to read: only a hint of the robot, so the text in front of it stays easy to read. */
  still: {
    wide: {
      from: { high: 6, y: 1.9, side: 0.66, turn: -30, mark: NONE, dim: 0.8 },
    },
    tall: { from: { ...upright, dim: 0.88 } },
  },
} satisfies Record<string, { wide: Take; tall?: Take }>;

/** How far things reach to the left of the robot's middle, in metres: its head, its arms, and the page it reads. */
const HEAD = 1.12;
const ARMS = 1.46;
const PAPER = 2.3;
/** On upright screens the figures hang in the air between the text and the robot. */
const hung: Stand = { hangs: true, wide: 0.86, high: 0.125, far: 5 };
/** How much of the screen's height such a figure gets when the text ends at `text`. */
export const hanging = (text: number) =>
  Math.min(hung.high, ((text + 1) / 2) * 0.24);
/** Where there are giant figures, and how they stand on wide and on upright screens. Every topic of a scene has one. */
export const MARKS: {
  mark: number;
  shot: ShotName;
  /** Topics take turns in the same place. */
  topic?: number;
  wide: Stand;
  tall: Stand;
}[] = [
  {
    mark: 1,
    shot: "voice",
    wide: { wide: 0.4, high: 0.32, far: 5, beside: HEAD },
    tall: hung,
  },
  {
    mark: 2,
    shot: "lips",
    wide: { wide: 0.42, high: 0.3, far: 8, beside: HEAD },
    tall: hung,
  },
  {
    mark: 3,
    shot: "page",
    wide: { wide: 0.42, high: 0.3, far: 5, beside: PAPER },
    tall: hung,
  },
  ...Array.from({ length: TOPICS }, (_, topic) => ({
    mark: RESEARCH,
    topic,
    shot: "research" as const,
    // Up to the ring of lights: see World.size.
    wide: { wide: 0.42, high: 0.3, far: 4 },
    tall: hung,
  })),
  {
    mark: RUN,
    shot: "run",
    wide: { wide: 0.5, high: 0.3, far: 2.6, beside: ARMS },
    tall: hung,
  },
  {
    mark: LOST,
    shot: "lost",
    wide: { wide: 0.46, high: 0.32, far: 2.5, beside: ARMS },
    tall: hung,
  },
];

export type ShotName = keyof typeof takes;
export const isShot = (name: unknown): name is ShotName =>
  typeof name === "string" && name in takes;

export type Screen = {
  tall: boolean;
  aspect: number;
  /** Where the text starts, seen from the middle: -1 is the left edge of the screen. */
  edge: number;
  /** Where it ends on the right in the scenes, on wide screens. */
  column: number;
  /** Where the text about the jobs ends on the right, on wide screens. */
  jobs: number;
  /** Where the text of a section ends, 1 to -1 from top to bottom. */
  texts: Partial<Record<ShotName, number>>;
  /** Where the page shows the robot at the start, as a square picture of ROBOT.high metres. */
  robot: { high: number; side: number; up: number } | null;
  /** How much of the screen's height is free above what the robot stands behind. */
  over: number | null;
  /** Whether there is room for the project covers to stand around the robot, and for it to walk past the jobs. */
  ring: boolean;
  walk: boolean;
};

/** What the picture of the robot in the dark shows: public/studio, made by scripts/make-images.ts. */
export const ROBOT = { high: 5.2, y: 1.94 };

/** When the covers stand around the robot instead of in a list. Has to match the media query around `.carousel` in globals.css. */
export const RING =
  "(min-width: 60rem) and (min-height: 34.01rem) and (min-aspect-ratio: 9/10) and (prefers-reduced-motion: no-preference)";
/** When it walks through the jobs one by one instead of next to a list. Has to match the variant `walk` in globals.css. */
export const WALK =
  "(min-width: 60rem) and (min-height: 37.5rem) and (min-aspect-ratio: 9/10) and (prefers-reduced-motion: no-preference), (max-aspect-ratio: 9/10) and (min-height: 44rem) and (prefers-reduced-motion: no-preference)";
/**
 * When pictures stand in for the 3D scene: less motion wished for, or a window too low for scenes that fill the screen,
 * like a phone held sideways. Has to match the variants `lively` and `calm` in globals.css.
 */
export const STILL =
  "(prefers-reduced-motion: reduce), (max-height: 34rem) and (min-width: 35rem)";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Slow at both ends. */
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** The same, but it never quite stands still: `least` of its way it goes evenly. Scrolling always has to show. */
const drift = (t: number, least: number) => least * t + (1 - least) * ease(t);
/**
 * When each thing happens in a scene, in screens of scrolling. Its figure is there as soon as its text stands still, and
 * the part it is about comes together first. Whatever isn't here takes the whole scene.
 */
const FIRST = [0.04, 0.44] as const;
/** When the document is read. The page uses it too, to show what has been found. */
export const SCAN = [0.36, 0.92] as const;
const timing: Partial<Record<keyof Shot, readonly [number, number]>> = {
  ...Object.fromEntries(Object.keys(whole).map((part) => [part, FIRST])),
  mark: [0, 0.05],
  sound: [0.16, 0.5],
  track: [0.3, 0.48],
  paper: [0.1, 0.36],
  scan: SCAN,
  study: [0.12, 0.4],
  crowd: [0.22, 0.96],
};
/** These follow the scrolling as it is, without starting and stopping softly. */
const plain = ["scan", "crowd"];

/**
 * A shot `k` of the way through, from 0 to 1. `stops` has a number for each cover or frame there is to go through: how
 * many things there are to tell about it.
 */
export function take(
  name: ShotName,
  k: number,
  screen: Screen,
  stops: readonly number[] = [1],
): Shot {
  const { wide, tall }: { wide: Take; tall?: Take } = takes[name];
  const from = { ...first, ...wide.from, ...(screen.tall && tall?.from) };
  const to = { ...from, ...wide.to, ...(screen.tall && tall?.to) };
  // On an upright screen the parts come together all the same, but the camera has its own place.
  if (screen.tall)
    for (const key of ["high", "y", "side", "up"] as const)
      to[key] = tall?.to?.[key] ?? from[key];
  const shot = { ...from };
  const long = name === "research" ? TOPICS * STUDY : 1;
  for (const key of Object.keys(from) as (keyof Shot)[]) {
    const [a, b] = timing[key] ?? [0, long];
    const t = clamp((k * long - a) / (b - a));
    const soft = key in timing && !plain.includes(key);
    shot[key] = from[key] + (to[key] - from[key]) * (soft ? ease(t) : t);
  }
  if (name === "hello" && screen.robot)
    return { ...shot, ...screen.robot, y: ROBOT.y };
  if (name === "work" && !screen.walk) return { ...shot, gates: 0, dim: 0.9 };
  if (screen.tall && tall?.fit) {
    const { top, low, wide } = tall.fit;
    const text = screen.texts[name] ?? 0;
    // Whatever the text and the figure leave.
    const figure = MARKS.some((m) => m.shot === name) ? hanging(text) : 0;
    const ceiling = text - figure * 2 - 0.045;
    const room = Math.max(0.3, ceiling + 0.98);
    shot.high =
      Math.max((2 * (top - low)) / room, wide / screen.aspect) *
      (1.08 - 0.08 * k);
    shot.up = ceiling - (2 * (top - shot.y - lift(shot))) / shot.high;
    return onward(name, shot, k, stops);
  }
  // Narrow windows see less to the left and right, so the camera steps back.
  const narrow = 1.6 / screen.aspect;
  shot.high *= screen.tall
    ? Math.max(0.82, 0.47 / screen.aspect)
    : Math.max(1, name === "projects" ? narrow : narrow ** 0.7);
  // Its head and its display have to fit between the header and the form.
  if (name === "contact" && screen.over && !screen.tall)
    shot.high = Math.min(10, Math.max(shot.high, 2.24 / screen.over));
  // Without that room, lists run across the whole screen, and the robot stands behind them.
  if (!screen.tall && !screen.ring && (name === "projects" || name === "tools"))
    shot.dim = 0.9;
  if (name === "projects" && !screen.ring) return shot;
  return onward(name, shot, k, stops);
}

/** Sections with several stops. */
function onward(
  name: ShotName,
  shot: Shot,
  k: number,
  stops: readonly number[],
) {
  if (name === "work") return { ...shot, ...walkAt(k, stops) };
  // Never quite at the end, where another topic would begin.
  if (name === "research")
    return { ...shot, topic: Math.min(TOPICS - 0.001, k * TOPICS) };
  if (name !== "projects") return shot;
  // The camera lingers at each cover and moves on in between.
  const along = k * (stops.length - 1);
  const i = Math.floor(along);
  return { ...shot, cover: i + drift(along - i, 0.22) };
}

/** How brightly the giant figures are to be lit, from 0 to 1. Of those that take turns, one always is. */
export function litAt({ mark, topic }: Shot) {
  return MARKS.map((one) => {
    if (one.topic !== undefined && one.topic !== Math.floor(topic)) return 0;
    const k = clamp((0.28 - Math.abs(mark - one.mark)) / 0.2);
    return k * k * (3 - 2 * k);
  });
}

/** What scrolling does on the walk, in screens: how much of it each thing gets, and the way from stop to stop. */
export const TELL = 0.2;
export const WAY = 0.6;
/** Where on the walk each stop begins, and how long the walk is, in screens. The page is built with this too. */
export function walkOf(stops: readonly number[]) {
  let long = 0;
  const from = stops.map((things) => {
    const start = long;
    long += things * TELL + WAY;
    return start;
  });
  return { from, long: long - WAY };
}
/** It stands still while the page tells about one thing after the other, then walks on to the next frame. */
function walkAt(k: number, stops: readonly number[]) {
  const { from, long } = walkOf(stops);
  const at = k * long;
  const i = Math.max(
    0,
    from.findLastIndex((start) => start <= at + 1e-9),
  );
  const before = stops.slice(0, i).reduce((sum, things) => sum + things, 0);
  const rest = stops[i] * TELL;
  const [stood, gone] = [at - from[i], at - from[i] - rest];
  // Never right between two of them, or it would be unclear which one it is.
  const edge = 0.06;
  if (gone < 0)
    return {
      walk: i,
      told: before + edge + (stood / rest) * (stops[i] - 2 * edge),
    };
  const way = Math.min(1, gone / WAY);
  return {
    walk: i + drift(way, 0.1),
    told: before + stops[i] + (2 * way - 1) * edge,
  };
}

/** Where these are only counts while they can be seen, so they stay put while they come and go. */
const shownBy: Partial<Record<keyof Shot, keyof Shot>> = {
  walk: "gates",
  told: "gates",
  topic: "study",
  cover: "ring",
  scan: "paper",
};
export function blend(a: Shot, b: Shot, t: number): Shot {
  const mixed = { ...a };
  for (const key of Object.keys(a) as (keyof Shot)[]) {
    const shown = shownBy[key];
    const k = shown && a[shown] < 0.002 ? 1 : shown && b[shown] < 0.002 ? 0 : t;
    mixed[key] = a[key] + (b[key] - a[key]) * k;
  }
  return mixed;
}

/** The stretch of scrolling during which one section fills the screen. */
export type Station = {
  name: ShotName;
  from: number;
  to: number;
  /** For sections with several stops: how many things there are to tell at each. */
  stops?: readonly number[];
};

/** The shot for a page scrolled to `y`. Stations have to be in order. */
export function shotAt(y: number, stations: Station[], screen: Screen): Shot {
  const next = stations.findIndex((s) => s.from > y);
  const here = stations[next < 0 ? stations.length - 1 : Math.max(0, next - 1)];
  const span = here.to - here.from;
  if (next <= 0 || y <= here.to)
    return take(
      here.name,
      span > 0 ? clamp((y - here.from) / span) : 0,
      screen,
      here.stops,
    );
  const after = stations[next];
  return blend(
    // A section no taller than the screen has nothing to go through, so it leaves from where it began.
    take(here.name, span > 0 ? 1 : 0, screen, here.stops),
    take(after.name, 0, screen, after.stops),
    drift((y - here.to) / (after.from - here.to), 0.3),
  );
}

/** Which section the page is showing, for things that change at once rather than gradually. */
export const stationAt = (y: number, stations: Station[], screen: number) =>
  stations.findLast((s) => s.from - screen / 2 <= y) ?? stations[0];

/** How far the body floats while it has no legs to stand on. */
export const lift = ({ legs }: Shot) => (1 - Math.max(0, legs)) * 0.75;

/** How far the camera leans toward the pointer, in radians. On the walk, next to all that text, it is calmer. */
export const SWAY = { x: 0.075, y: 0.03, walking: 0.4 };

/** A frame of light in metres. The robot fits through with its arms down, and rests a little in front of it. */
export const GATE = { wide: 3.9, high: 4.5, thick: 0.05, behind: 0.5 };

/**
 * Metres from one frame to the next. While the robot rests, the one to come waits beyond the edge of the screen it
 * comes in from, which is the left one, or the top of upright screens. That holds however the camera sways.
 */
export function between(work: Shot, { aspect, tall }: Screen) {
  const { wide, high, thick, behind } = GATE;
  const points = tall
    ? [-1, 1].map((side) => [(side * wide) / 2, high - thick] as const)
    : [0, high].map((y) => [thick - wide / 2, y] as const);
  const sways = [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => ({
      x: x * SWAY.x * SWAY.walking,
      y: y * SWAY.y * SWAY.walking,
    })),
  );
  const hidden = (z: number) =>
    sways.every((lean) =>
      points.every(([x, y]) => {
        const at = seen(work, aspect, [x, y, z], lean);
        return !at || (tall ? at.y > 1.06 : at.x < -1.06);
      }),
    );
  let apart = lens(work).back * 0.84;
  while (!hidden(apart - behind)) apart += 0.05;
  return apart;
}

/** Where the camera for a shot sees a point of the room, from -1 to 1 across the screen and up. Null if it can't. */
export function seen(
  shot: Shot,
  aspect: number,
  [x, y, z]: readonly [number, number, number],
  lean = { x: 0, y: 0 },
) {
  const { look, tan, pitch, back } = lens(shot, lean);
  const high = y - look[1];
  const near = x * Math.sin(lean.x) + z * Math.cos(lean.x);
  const away = back - near * Math.cos(pitch) - high * Math.sin(pitch);
  if (away < 0.2) return null;
  const across = x * Math.cos(lean.x) - z * Math.sin(lean.x);
  const up = high * Math.cos(pitch) - near * Math.sin(pitch);
  return {
    x: shot.side + across / (away * tan * aspect),
    y: shot.up + up / (away * tan),
  };
}

/** The camera for a shot, `lean` radians to the side and up. */
export function lens(shot: Shot, lean = { x: 0, y: 0 }) {
  const tan = Math.tan((shot.fov * Math.PI) / 360);
  const back = shot.high / 2 / tan;
  const y = shot.y + lift(shot);
  // Never under the floor.
  const low = Math.asin(Math.max(-1, Math.min(1, (0.12 - y) / back)));
  const pitch = Math.max(low, (shot.pitch * Math.PI) / 180 + lean.y);
  return {
    tan,
    back,
    pitch,
    look: [0, y, 0] as const,
    eye: [
      Math.sin(lean.x) * Math.cos(pitch) * back,
      y + Math.sin(pitch) * back,
      Math.cos(lean.x) * Math.cos(pitch) * back,
    ] as const,
  };
}
