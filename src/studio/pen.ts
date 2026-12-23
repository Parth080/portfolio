/**
 * What it takes to draw with strokes of light around the robot. All lengths are in metres, the robot stands in the
 * middle, and angles count from the camera to the right.
 */

/** How far the drawings reach to each side of the robot, in metres, as the camera sees it. */
export const REACH = 2.7;
/** The most strokes a drawing may have. */
export const MOST = 320;
/** What there is to know about a stroke: both ends, how thick, how bright, and how orange it is from 0 to 1. */
export const SIZE = 9;

export type Spot = readonly [x: number, y: number, z: number];
/** On a sheet of glass, seen from outside: to the right and up from its middle. */
export type Dot = readonly [u: number, v: number];

export const TAU = Math.PI * 2;
const { sin, cos, abs, floor, min, max } = Math;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (a: Spot, b: Spot, t: number): Spot => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 at `at`, and nothing any further away from it than `reach`. */
export const peak = (v: number, at: number, reach: number) =>
  clamp(1 - abs(v - at) / reach);
/** A place around the robot. */
export const around = (angle: number, y: number, r: number): Spot => [
  sin(angle) * r,
  y,
  cos(angle) * r,
];
/** The same angle, between half a turn to the left and half a turn to the right. */
export const wrap = (a: number) => a - TAU * floor(a / TAU + 0.5);
/** Something that looks like chance, but is the same every time. */
export const own = (i: number, of = 1) => {
  const v = sin(i * 127.1 + of * 311.7) * 43758.5453;
  return v - floor(v);
};

/** Words of different lengths, with a gap after each: how loud the `i`-th sound of a voice is, from 0 to 1. */
const WORDS = [4, 7, 3, 9, 5, 2, 6, 8];
export const SOUNDS = WORDS.reduce((sum, word) => sum + word + 1, 0);
export const tone = (i: number) => {
  const sound = ((i % SOUNDS) + SOUNDS) % SOUNDS;
  let at = sound;
  for (const word of WORDS) {
    if (at === word) return 0;
    if (at < word) {
      const swell = sin((Math.PI * (at + 0.6)) / (word + 0.2)) ** 0.6;
      return swell * (0.35 + 0.65 * own(sound, 3));
    }
    at -= word + 1;
  }
  return 0;
};

/** Collects the strokes of a drawing. */
export class Pen {
  readonly ink = new Float32Array(MOST * SIZE);
  count = 0;
  /** How wide the robot's mouth is open meanwhile, from 0 to 1. */
  loud = 0;
  private turn = { sin: 0, cos: 1 };
  private glass = { x: 0, y: 0, z: 0, sin: 0, cos: 1 };

  /** An empty sheet. Everything on it is turned around the robot by `spin`. */
  start(spin = 0) {
    this.count = 0;
    this.loud = 0;
    this.turn = { sin: sin(spin), cos: cos(spin) };
  }

  line(a: Spot, b: Spot, lit: number, hot = 0, thick = 0.02) {
    if (this.count >= MOST) throw new Error("Too many strokes");
    const { sin: s, cos: c } = this.turn;
    this.ink.set(
      [
        a[0] * c + a[2] * s,
        a[1],
        a[2] * c - a[0] * s,
        b[0] * c + b[2] * s,
        b[1],
        b[2] * c - b[0] * s,
        thick,
        lit,
        hot,
      ],
      this.count++ * SIZE,
    );
  }

  /** Holds a sheet of glass up around the robot, `r` away from it and with its middle `y` high. */
  hold(angle: number, y: number, r: number) {
    this.put(around(angle, y, r), angle);
  }
  /** Holds it up anywhere, turned to the right by `angle`. */
  put([x, y, z]: Spot, angle = 0) {
    this.glass = { x, y, z, sin: sin(angle), cos: cos(angle) };
  }
  private on([u, v]: Dot): Spot {
    const { x, y, z, sin: s, cos: c } = this.glass;
    return [x + u * c, y + v, z - u * s];
  }
  /** A stroke on that glass. */
  draw(a: Dot, b: Dot, lit: number, hot = 0, thick = 0.02) {
    this.line(this.on(a), this.on(b), lit, hot, thick);
  }
  box([l, b]: Dot, [r, t]: Dot, lit: number, hot = 0, thick = 0.02) {
    this.draw([l, b], [r, b], lit, hot, thick);
    this.draw([r, b], [r, t], lit, hot, thick);
    this.draw([r, t], [l, t], lit, hot, thick);
    this.draw([l, t], [l, b], lit, hot, thick);
  }
}

/**
 * What has come of the question on the robot's display: seconds since it was asked, how much of the answer is there,
 * from 0 to 1, whether the answer is that there is none, and which of the questions it is.
 */
export type Asked = { t: number; given: number; pass: boolean; turn: number };
export const SILENCE: Asked = { t: 0, given: 0, pass: false, turn: 0 };

/** Draws itself, `t` seconds after it began. `spin` turns with the scrolling. */
export type Form = (pen: Pen, t: number, spin: number, asked: Asked) => void;
