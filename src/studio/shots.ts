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
  /** 0 to 1: the lamps in its eyes sweep the room, the project covers stand around it, and a veil over it all. */
  beam: number;
  ring: number;
  dim: number;
  /** Which project cover is in front, counted from 0. */
  cover: number;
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
const loose: Built = {
  head: 0,
  voice: 0,
  mouth: 0,
  screen: 0,
  eyes: 0,
  arms: 0,
  legs: 0,
};
const gone: Built = {
  head: -1,
  voice: -1,
  mouth: -1,
  screen: -1,
  eyes: -1,
  arms: -1,
  legs: 0,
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
  beam: 0,
  ring: 0,
  dim: 0,
  cover: 0,
  behind: 0,
};

/** On an upright screen the text is on top and the robot under it. */
const upright: Partial<Shot> = { side: 0, up: -0.4, high: 9, y: 2 };

/** `fit` is for upright screens: the highest and the lowest thing to show under the figure, and how much from left to right, in metres. */
type Take = {
  from: Partial<Shot>;
  to?: Partial<Shot>;
  fit?: { top: number; low: number; wide: number };
};
/** Each section of the page has a shot. The camera drifts through it, then moves on to the next. */
const takes = {
  /** Where the page shows the robot in the dark, see `Screen.robot`. */
  hello: { wide: { from: {} } },
  clone: {
    wide: {
      from: {
        ...loose,
        screen: -1,
        high: 3.7,
        y: 1.5,
        side: 0.4,
        turn: -14,
        pitch: 6,
        mark: 0.7,
      },
      to: { voice: 1, high: 3.2, turn: -26, mark: 1 },
    },
    tall: {
      from: { ...upright, ...gone, voice: 0, turn: 14 },
      to: { turn: -14 },
      fit: { top: 3.05, low: 0.5, wide: 2.5 },
    },
  },
  lips: {
    wide: {
      from: {
        ...loose,
        screen: -1,
        eyes: -1,
        voice: 1,
        head: 1,
        high: 3.3,
        y: 2.62,
        side: 0.44,
        turn: -4,
        pitch: 6,
        mark: 1.7,
      },
      to: { mouth: 1, high: 2.8, turn: -20, mark: 2 },
    },
    tall: {
      from: { ...upright, ...gone, voice: 1, head: 1, mouth: 0 },
      to: { turn: -12 },
      fit: { top: 4.35, low: 1.9, wide: 2.6 },
    },
  },
  read: {
    wide: {
      from: {
        ...loose,
        eyes: -1,
        voice: 1,
        head: 1,
        mouth: 1,
        high: 4.1,
        y: 2.95,
        side: 0.42,
        turn: -40,
        pitch: 9,
        mark: 2.7,
      },
      to: { screen: 1, high: 3.5, turn: -26, mark: 3 },
    },
    tall: {
      from: { ...upright, ...gone, voice: 1, head: 1, mouth: 1, screen: 0 },
      to: { turn: -14 },
      fit: { top: 5, low: 2.5, wide: 2.5 },
    },
  },
  test: {
    wide: {
      from: {
        ...whole,
        eyes: 0,
        arms: 0,
        legs: 0,
        high: 3.8,
        y: 2.6,
        side: 0.42,
        turn: -8,
        pitch: 9,
        mark: 3.7,
        beam: 0,
      },
      to: {
        eyes: 1,
        high: 4.8,
        y: 2.3,
        turn: -26,
        pitch: 13,
        mark: 4,
        beam: 1,
      },
    },
    tall: {
      from: { ...upright, y: 2.3, arms: -1 },
      fit: { top: 5.05, low: 1.2, wide: 3 },
    },
  },
  run: {
    wide: {
      from: {
        ...whole,
        arms: 0,
        legs: 0,
        high: 6,
        y: 1.9,
        side: 0.46,
        turn: -34,
        pitch: 5,
        mark: 4.7,
      },
      to: { arms: 1, legs: 1, high: 6.1, y: 1.95, turn: -22, mark: 5 },
    },
    tall: {
      from: upright,
      fit: { top: 4.3, low: -0.5, wide: 3.2 },
    },
  },
  work: {
    wide: {
      from: { high: 5.2, y: 2.1, side: 0.66, turn: -46, pitch: 2, mark: 6 },
      to: { high: 4.6, y: 2.3, turn: -52 },
    },
    tall: { from: { ...upright, dim: 0.88 } },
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
        mark: 7,
        ring: 1,
      },
    },
    tall: { from: { ...upright, up: -0.2, dim: 0.92 } },
  },
  tools: {
    wide: {
      from: { high: 3.4, y: 3, side: 0.5, turn: -28, pitch: 3, mark: 8 },
      to: { high: 3.1, turn: -22 },
    },
    tall: { from: { ...upright, up: -0.2, dim: 0.88 } },
  },
  /** `y` is where the top of the form cuts the robot off. */
  contact: {
    wide: {
      from: { high: 5.3, y: 2.05, side: 0.5, turn: -10, mark: 8, behind: 1 },
    },
    tall: { from: { ...upright, high: 7.6, y: 2.05, turn: 0 } },
  },
  /** Where there is no page. */
  lost: {
    wide: {
      from: { high: 5.8, y: 2, side: 0.46, turn: -24, pitch: 4, mark: 9 },
    },
    tall: {
      from: upright,
      fit: { top: 4.3, low: -0.5, wide: 3.2 },
    },
  },
  /** The first screen of a project: its cover stands on the right, its text in front of the robot. */
  project: {
    wide: {
      from: { high: 7.4, y: 2.4, side: -0.5, turn: 30, mark: 8, dim: 0.9 },
    },
    tall: { from: { ...upright, dim: 0.88 } },
  },
  /** For pages with a lot to read: only a hint of the robot, so the text in front of it stays easy to read. */
  still: {
    wide: {
      from: { high: 6, y: 1.9, side: 0.66, turn: -30, mark: 8, dim: 0.8 },
    },
    tall: { from: { ...upright, dim: 0.88 } },
  },
} satisfies Record<string, { wide: Take; tall?: Take }>;

/** How far the robot reaches to the side, in metres: its head, and with its arms on. */
const HEAD = 1.12;
const ARMS = 1.46;
/** On upright screens the figures hang in the air between the text and the robot. */
const hung: Stand = { hangs: true, wide: 0.86, high: 0.125, far: 5 };
/** How much of the screen's height such a figure gets when the text ends at `text`. */
export const hanging = (text: number) =>
  Math.min(hung.high, ((text + 1) / 2) * 0.24);
/** The scenes with a giant figure in them, and how it stands on wide and on upright screens. */
export const MARKS: {
  mark: number;
  shot: ShotName;
  wide: Stand;
  tall: Stand;
}[] = [
  {
    mark: 1,
    shot: "clone",
    wide: { wide: 0.4, high: 0.32, far: 6, beside: HEAD },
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
    shot: "read",
    wide: { wide: 0.42, high: 0.3, far: 7, beside: HEAD },
    tall: hung,
  },
  {
    mark: 4,
    shot: "test",
    wide: { wide: 0.42, high: 0.3, far: 4, beside: HEAD },
    tall: hung,
  },
  {
    mark: 5,
    shot: "run",
    wide: { wide: 0.5, high: 0.3, far: 2.5, beside: ARMS },
    tall: hung,
  },
  {
    mark: 9,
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
  /** Where the text of a scene ends, 1 to -1 from top to bottom, in the order of MARKS. */
  texts: readonly number[];
  /** Where the page shows the robot at the start, as a square picture of ROBOT.high metres. */
  robot: { high: number; side: number; up: number } | null;
  /** How much of the screen's height is free above what the robot stands behind. */
  over: number | null;
  /** Whether there is room for the project covers to stand around the robot. */
  ring: boolean;
};

/** What the picture of the robot in the dark shows: public/studio, made by scripts/make-images.ts. */
export const ROBOT = { high: 5.2, y: 1.94 };

/** When the covers stand around the robot instead of in a list. Has to match the media query around `.carousel` in globals.css. */
export const RING =
  "(min-width: 60rem) and (min-height: 34.01rem) and (min-aspect-ratio: 9/10) and (prefers-reduced-motion: no-preference)";
/**
 * When pictures stand in for the 3D scene: less motion wished for, or a window too low for scenes that fill the screen,
 * like a phone held sideways. Has to match the variants `lively` and `calm` in globals.css.
 */
export const STILL =
  "(prefers-reduced-motion: reduce), (max-height: 34rem) and (min-width: 35rem)";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Slow at both ends. */
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** What comes together in a scene: the parts, and the figure that lights up with them. */
const together = [...Object.keys(whole), "mark"];

/** A shot `k` of the way through, from 0 to 1. `count` is how many covers there are to go through. */
export function take(
  name: ShotName,
  k: number,
  screen: Screen,
  count = 1,
): Shot {
  const { wide, tall }: { wide: Take; tall?: Take } = takes[name];
  const from = { ...first, ...wide.from, ...(screen.tall && tall?.from) };
  const to = { ...from, ...wide.to, ...(screen.tall && tall?.to) };
  // On an upright screen the parts come together all the same, but the camera has its own place.
  if (screen.tall)
    for (const key of ["high", "y", "side", "up"] as const)
      to[key] = tall?.to?.[key] ?? from[key];
  // The part a scene is about clicks into place in the first half of it.
  const shot = blend(from, to, k, ease(clamp((k - 0.04) / 0.4)));
  if (name === "hello" && screen.robot)
    return { ...shot, ...screen.robot, y: ROBOT.y };
  if (screen.tall && tall?.fit) {
    const { top, low, wide } = tall.fit;
    const text = screen.texts[MARKS.findIndex((m) => m.shot === name)] ?? 0;
    // Whatever the text and the figure leave.
    const ceiling = text - hanging(text) * 2 - 0.045;
    const room = Math.max(0.3, ceiling + 0.98);
    shot.high =
      Math.max((2 * (top - low)) / room, wide / screen.aspect) *
      (1.08 - 0.08 * k);
    shot.up = ceiling - (2 * (top - shot.y - lift(shot))) / shot.high;
    return shot;
  }
  // Narrow windows see less to the left and right, so the camera steps back.
  const narrow = 1.6 / screen.aspect;
  shot.high *= screen.tall
    ? Math.max(0.82, 0.47 / screen.aspect)
    : Math.max(1, name === "projects" ? narrow : narrow ** 0.7);
  // Its head and its display have to fit between the header and the form.
  if (name === "contact" && screen.over && !screen.tall)
    shot.high = Math.min(7, Math.max(shot.high, 2.24 / screen.over));
  // Without that room, lists run across the whole screen, and the robot stands behind them.
  if (!screen.tall && !screen.ring && (name === "projects" || name === "tools"))
    shot.dim = 0.9;
  if (name === "projects" && screen.ring) {
    const along = k * Math.max(0, count - 1);
    const i = Math.floor(along);
    shot.cover = i + ease(clamp((along - i - 0.18) / 0.64));
  }
  return shot;
}

export function blend(a: Shot, b: Shot, t: number, built = t): Shot {
  return Object.fromEntries(
    Object.entries(a).map(([key, from]) => {
      const to = b[key as keyof Shot];
      return [key, from + (to - from) * (together.includes(key) ? built : t)];
    }),
  ) as Shot;
}

/** The stretch of scrolling during which one section fills the screen. */
export type Station = {
  name: ShotName;
  from: number;
  to: number;
  count?: number;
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
      here.count,
    );
  const after = stations[next];
  return blend(
    // A section no taller than the screen has nothing to go through, so it leaves from where it began.
    take(here.name, span > 0 ? 1 : 0, screen, here.count),
    take(after.name, 0, screen, after.count),
    ease((y - here.to) / (after.from - here.to)),
  );
}

/** Which section the page is showing, for things that change at once rather than gradually. */
export const stationAt = (y: number, stations: Station[], screen: number) =>
  stations.findLast((s) => s.from - screen / 2 <= y) ?? stations[0];

/** How far the body floats while it has no legs to stand on. */
export const lift = ({ legs }: Shot) => (1 - legs) * 0.75;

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
