/**
 * What the strokes of light around the robot draw on its way past the jobs: one drawing for each thing done there.
 * White is what goes in, orange is what the work makes of it. All lengths are in metres, the robot stands in the
 * middle, and angles count from the camera to the right.
 */

/** How far the drawings reach to each side of the robot, in metres, as the camera sees it. */
export const REACH = 2.7;
/** The most strokes a drawing may have. */
export const MOST = 320;
/** What there is to know about a stroke: both ends, how thick, how bright, and how orange it is from 0 to 1. */
export const SIZE = 9;

type Spot = readonly [x: number, y: number, z: number];
/** On a sheet of glass, seen from outside: to the right and up from its middle. */
type Dot = readonly [u: number, v: number];

const TAU = Math.PI * 2;
const { sin, cos, abs, floor, min, max } = Math;
const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Spot, b: Spot, t: number): Spot => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 at `at`, and nothing any further away from it than `reach`. */
const peak = (v: number, at: number, reach: number) =>
  clamp(1 - abs(v - at) / reach);
/** A place around the robot. */
const around = (angle: number, y: number, r: number): Spot => [
  sin(angle) * r,
  y,
  cos(angle) * r,
];
/** The same angle, between half a turn to the left and half a turn to the right. */
export const wrap = (a: number) => a - TAU * floor(a / TAU + 0.5);
/** Something that looks like chance, but is the same every time. */
const own = (i: number, of = 1) => {
  const v = sin(i * 127.1 + of * 311.7) * 43758.5453;
  return v - floor(v);
};

/** Words of different lengths, with a gap after each: how loud the `i`-th sound of a voice is, from 0 to 1. */
const WORDS = [4, 7, 3, 9, 5, 2, 6, 8];
const SOUNDS = WORDS.reduce((sum, word) => sum + word + 1, 0);
const tone = (i: number) => {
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

/** Draws itself, `t` seconds after it began. `spin` turns with the scrolling. */
type Form = (pen: Pen, t: number, spin: number) => void;

/** Text comes in from the left, letter by letter, and leaves as sound. */
const speech: Form = (pen, t, spin) => {
  const all = SOUNDS * 2;
  const turned = spin + t * 0.17;
  pen.start();
  for (let i = 0; i < all; i++) {
    const a = wrap((i / all) * TAU + turned);
    const loud = tone(i);
    const said = smooth(-0.22, 0.22, a) * smooth(Math.PI, Math.PI - 0.6, a);
    // A letter lies flat, its sound stands up.
    const half = mix(loud ? 0.048 : 0, 0.02 + 0.42 * loud, said);
    const [u, v] = [cos((said * TAU) / 4) * half, sin((said * TAU) / 4) * half];
    pen.hold(a, 1.25, 2.2);
    pen.draw([-u, -v], [u, v], mix(0.8, 1.15, said), said, 0.026);
  }
  pen.loud = tone(Math.round((-turned / TAU) * all));
};

/** A voice, and above it the same voice again, copied in one quick sweep. */
const cloning: Form = (pen, t, spin) => {
  const all = SOUNDS * 2;
  const turned = spin + t * 0.17;
  const round = t % 7;
  const copied = smooth(0.35, 1.5, round) - smooth(6.3, 6.9, round);
  pen.start();
  for (let i = 0; i < all; i++) {
    const a = wrap((i / all) * TAU + turned);
    const half = 0.014 + 0.27 * tone(i);
    pen.hold(a, 0.72, 2.2);
    pen.draw([0, -half], [0, half], 0.75, 0, 0.026);
    // The copy grows from the front to both sides.
    const there = clamp((copied * 1.15 - abs(a) / Math.PI) / 0.15);
    pen.hold(a, 0.72 + 0.86 * smooth(0, 0.5, there), 2.2);
    pen.draw([0, -half], [0, half], 1.2 * there, 1, 0.026);
  }
  pen.loud = tone(Math.round((-turned / TAU) * all));
};

/** How far each mouth on the film is open, and how wide it is. */
const MOUTHS = [
  [0.05, 1],
  [0.6, 0.85],
  [1, 0.7],
  [0.35, 1],
  [0.75, 0.55],
  [0.1, 0.95],
  [0.5, 1],
  [0.9, 0.75],
  [0.2, 0.9],
  [0.65, 0.6],
  [0, 1],
  [0.8, 0.8],
  [0.3, 0.7],
  [0.95, 0.85],
] as const;
/** A strip of film. Every frame has its own mouth, and the robot's follows the one in front. */
const film: Form = (pen, t, spin) => {
  const all = MOUTHS.length;
  const each = TAU / all;
  const turned = spin + t * 1.4 * each;
  pen.start();
  MOUTHS.forEach(([open, wide], i) => {
    const a = wrap(i * each + turned);
    const near = peak(a, 0, each);
    pen.hold(a, 1.02, 2.3);
    pen.box([-0.41, -0.3], [0.41, 0.3], 0.5 + 0.7 * near);
    const lip = (k: number): Dot => [
      cos((k / 12) * TAU) * 0.24 * wide,
      sin((k / 12) * TAU) * (0.015 + 0.17 * open),
    ];
    for (let k = 0; k < 12; k++)
      pen.draw(lip(k), lip(k + 1), 0.95 + 0.5 * near, 1, 0.026);
  });
  const front = (((-turned / each) % all) + all) % all;
  const [now, next] = [floor(front), (floor(front) + 1) % all];
  pen.loud = mix(
    MOUTHS[now][0],
    MOUTHS[next][0],
    smooth(0.2, 0.8, front - now),
  );
};

/** One column per language. The higher the light, the better the best model does. */
const scores: Form = (pen, t, spin) => {
  const [columns, steps] = [20, 15];
  const tested = (t * 0.28) % 1.35;
  pen.start(spin + t * 0.07);
  for (let c = 0; c < columns; c++) {
    const at = c / columns;
    const news = smooth(at, at + 0.2, tested);
    const level = mix(own(c, 7), own(c, 8 + floor(t * 0.28)), news);
    const best = steps * (0.28 + 0.68 * level);
    const now = peak(tested, at + 0.1, 0.1);
    pen.hold(at * TAU, 0.22, 2.2);
    for (let s = 0; s < steps; s++) {
      const on = clamp(best - s);
      const top = on * clamp(s + 2.6 - best);
      const lit = 0.03 + on * 0.42 + top * 0.8 + now * on * 0.4;
      const y = s * 0.13;
      pen.draw([-0.13, y], [0.13, y], lit, top, 0.036);
    }
  }
};

/** How high each of the tools hangs. */
const TOOLS = [0.7, 2.35, 1.35, 2.75, 0.55, 1.95, 1.1, 2.6];
/** Tools it can call. A request goes out, the tool lights up, the answer comes back. */
const tools: Form = (pen, t, spin) => {
  const all = TOOLS.length;
  const [turn, k] = [floor(t / 1.15), (t / 1.15) % 1];
  const called = (turn * 3 + 1) % all;
  // The way there and back.
  const way = k < 0.45 ? k / 0.35 : 1 - (k - 0.55) / 0.35;
  pen.start(spin + t * 0.09);
  TOOLS.forEach((y, i) => {
    const a = (i / all) * TAU;
    const on = i === called ? 1 : 0;
    const lit = on * (smooth(0.24, 0.36, k) - smooth(0.8, 1, k));
    const [body, tool] = [around(a, 1.45, 1.15), around(a, y, 2.2)];
    for (let j = 0; j < 12; j++) {
      const [from, to] = [j / 12, (j + 0.72) / 12];
      const pulse = on * peak((j + 0.5) / 12, way, 0.2);
      pen.line(
        between(body, tool, from),
        between(body, tool, to),
        0.13 + pulse * 1.6,
        pulse,
        0.016,
      );
    }
    pen.hold(a, y, 2.35);
    const half = 0.27 + lit * 0.03;
    pen.box([-half, -half], [half, half], 0.55 + lit, lit, 0.026);
    // Each does something else.
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.12;
      const h = 0.05 + 0.11 * own(i * 3 + j, 5);
      if (i % 2) pen.draw([x, -h], [x, h], 0.5 + lit, lit, 0.026);
      else pen.draw([-h * 1.2, x], [h * 1.2, x], 0.5 + lit, lit, 0.026);
    }
  });
};

type Line = readonly [from: Dot, to: Dot];
const path = (...dots: Dot[]): Line[] =>
  dots.slice(1).map((to, i) => [dots[i], to] as const);
const circle = (u: number, v: number, r: number, parts: number) =>
  path(
    ...Array.from({ length: parts + 1 }, (_, i): Dot => {
      const a = (i / parts) * TAU;
      return [u + sin(a) * r, v + cos(a) * r];
    }),
  );
/** Three things to make out of noise: a landscape, a person who speaks, and a voice. */
const MEDIA: Line[][] = [
  [
    ...circle(0.24, 0.14, 0.09, 10),
    ...path([-0.48, -0.16], [-0.3, 0.06], [-0.2, -0.04], [-0.06, 0.18]),
    ...path([-0.06, 0.18], [0.1, -0.04], [0.2, 0.02], [0.48, -0.18]),
    ...path([-0.44, -0.24], [-0.1, -0.24]),
    ...path([0, -0.24], [0.42, -0.24]),
    ...path([-0.3, -0.3], [0.16, -0.3]),
  ],
  [
    ...circle(0, 0.09, 0.15, 12),
    ...path([-0.3, -0.28], [-0.26, -0.16], [-0.12, -0.1]),
    ...path([0.12, -0.1], [0.26, -0.16], [0.3, -0.28]),
    ...path([-0.05, 0.03], [0.05, 0.03]),
    ...path([-0.44, -0.33], [0.1, -0.33]),
  ],
  Array.from({ length: 21 }, (_, i): Line => {
    const h = 0.015 + 0.25 * tone(i + 12);
    const u = -0.42 + i * 0.042;
    return [
      [u, -h],
      [u, h],
    ];
  }),
];
/** Noise that turns into something, step by step, as a diffusion model does it. */
const noise: Form = (pen, t, spin) => {
  const [all, steps] = [7, 9];
  pen.start(spin + t * 0.09);
  for (let i = 0; i < all; i++) {
    const round = (t + own(i, 2) * 1.6) % 8.5;
    // Each step comes quickly and waits for the next.
    const raw = clamp((round - 0.4) / 2.7) * steps;
    const done = (floor(raw) + smooth(0, 0.55, raw % 1)) / steps;
    const clear = done - smooth(7.7, 8.4, round);
    pen.hold((i / all) * TAU, i % 2 ? 1.85 : 0.95, 2.25);
    pen.box([-0.56, -0.42], [0.56, 0.42], 0.6, 0, 0.024);
    for (const [k, [from, to]] of MEDIA[i % MEDIA.length].entries()) {
      const n = i * 40 + k;
      const e = smooth(own(n, 6) * 0.35, 0.65 + own(n, 6) * 0.35, clear);
      const [u, v] = [own(n, 1) - 0.5, (own(n, 3) - 0.5) * 0.7];
      const a = own(n, 4) * TAU;
      const [du, dv] = [cos(a) * 0.05, sin(a) * 0.05];
      pen.draw(
        [mix(u - du, from[0], e), mix(v - dv, from[1], e)],
        [mix(u + du, to[0], e), mix(v + dv, to[1], e)],
        mix(0.45, 1.05, e),
        e,
        0.024,
      );
    }
  }
};

/** The steps of a workflow, to the left of the robot, in front of its feet and to the right. */
const NODES: Spot[] = [
  [-2.28, 3, 0.2],
  [-2.28, 2.1, 0.3],
  [-2.28, 1.2, 0.4],
  [-1.6, 2.55, 0.2],
  [-1.72, 0.66, 0.8],
  [-0.56, 0.42, 1.7],
  [0.56, 0.42, 1.7],
  [1.72, 0.66, 0.8],
  [1.6, 2.55, 0.2],
  [2.28, 1.2, 0.4],
  [2.28, 2.1, 0.3],
  [2.28, 3, 0.2],
];
/** What leads where. The upper way goes behind the head. */
const LINKS = [
  [0, 3],
  [1, 3],
  [1, 4],
  [2, 4],
  [3, 8],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 9],
  [7, 10],
  [8, 10],
  [8, 11],
] as const;
/** A workflow: boxes with settings, and what flows through them from left to right. */
const graph: Form = (pen, t, spin) => {
  const wave = ((t * 0.34) % 1.5) * 5.4 - 2.7;
  const reached = (x: number) => peak(x, wave, 0.75);
  pen.start(sin(spin * 1.2) * 0.12);
  NODES.forEach((spot, i) => {
    const lit = reached(spot[0]);
    pen.put(spot, spot[0] * 0.13);
    pen.box([-0.27, -0.19], [0.27, 0.19], 0.6 + lit, lit, 0.026);
    for (const [k, v] of [0.07, -0.05].entries()) {
      const long = 0.14 + own(i, k + 1) * 0.24;
      pen.draw([-0.19, v], [-0.19 + long, v], 0.45 + lit, lit, 0.026);
    }
  });
  for (const [from, to] of LINKS) {
    const [[x0, y0, z0], [x1, y1, z1]] = [NODES[from], NODES[to]];
    const far = from === 3 ? -1.4 : 0;
    // It leaves on the right, arrives on the left, and swings from one height to the other in between.
    const at = (v: number): Spot => [
      mix(x0 + 0.27, x1 - 0.27, v),
      mix(y0, y1, smooth(0, 1, v)),
      mix(z0, z1, v) + sin(v * Math.PI) * far,
    ];
    for (let k = 0; k < 11; k++) {
      const lit = reached(at((k + 0.5) / 11)[0]);
      pen.line(at(k / 11), at((k + 1) / 11), 0.34 + lit * 1.2, lit, 0.018);
    }
  }
};

/** The lines of text on a page: how far down each is, and how long. */
const TEXT = [
  [0.23, 0.66],
  [0.41, 0.6],
  [0.49, 0.62],
  [0.57, 0.5],
  [0.65, 0.64],
  [0.8, 0.3],
] as const;
/** Pages, and the light that reads them. What it has found gets a frame of its own. */
const pages: Form = (pen, t, spin) => {
  const all = 7;
  const v = (down: number) => 0.62 - down * 1.24;
  pen.start(spin + t * 0.1);
  for (let i = 0; i < all; i++) {
    const read = ((t * 0.3 + own(i, 2)) % 1.5) * 1.25 - 0.1;
    const found = (at: number) =>
      clamp((read - at) * 8) * (1 - smooth(1.45, 1.7, read)) * 1.2;
    pen.hold((i / all) * TAU, 1.3, 2.25);
    pen.box([-0.46, -0.66], [0.46, 0.66], 0.6, 0, 0.024);
    pen.box([-0.38, v(0.17)], [0.12, v(0.05)], found(0.14), 1);
    pen.box([-0.38, v(0.72)], [0.38, v(0.34)], found(0.6), 1);
    pen.box([0.02, v(0.95)], [0.38, v(0.85)], found(0.92), 1);
    pen.draw([-0.33, v(0.11)], [0.05, v(0.11)], 0.6, 0, 0.034);
    pen.draw([0.09, v(0.9)], [0.31, v(0.9)], 0.5, 0, 0.03);
    for (const [down, long] of TEXT)
      pen.draw([-0.33, v(down)], [-0.33 + long, v(down)], 0.42);
    const here = v(clamp(read));
    const on = read > 0 && read < 1 ? 1.5 : 0;
    pen.draw([-0.5, here], [0.5, here], on, 0.4, 0.016);
  }
};

/** More than a hundred conversations at once, each with a voice of its own. */
const sessions: Form = (pen, t, spin) => {
  const [levels, each] = [4, 26];
  pen.start(spin * 0.8 + t * 0.06);
  for (let one = 0; one < levels * each; one++) {
    const level = floor(one / each);
    const [pace, late] = [0.8 + own(one, 1) * 0.8, own(one, 2) * 40];
    const word = max(0, sin(t * pace + late)) ** 0.5;
    pen.hold(
      (((one % each) + (level % 2) / 2) / each) * TAU,
      0.42 + level * 0.72,
      2.3,
    );
    for (let bar = -1; bar <= 1; bar++) {
      const sound = abs(sin(t * (5 + own(one, 3) * 3) + bar * 1.7 + late));
      const half = 0.02 + word * (bar ? 0.1 : 0.2) * (0.35 + 0.65 * sound);
      const x = bar * 0.085;
      pen.draw([x, -half], [x, half], 0.35 + word * 0.85, word, 0.028);
    }
  }
};

/** The same thing from every side, over and over: samples to learn from. */
const samples: Form = (pen, t, spin) => {
  const [levels, each, half] = [3, 8, 0.21];
  const shot = t * 3.2;
  pen.start(spin + t * 0.08);
  for (let one = 0; one < levels * each; one++) {
    const level = floor(one / each);
    const taken = (floor(shot) * 7) % (levels * each) === one;
    const lit = taken ? 1 - (shot % 1) : 0;
    const angle = (((one % each) + (level % 2) / 2) / each) * TAU;
    const [cx, cy, cz] = around(angle, 0.62 + level * 0.98, 2.25);
    const p = own(one, 1) * TAU + t * 0.35;
    const q = own(one, 2) * TAU + t * 0.2;
    const corner = (n: number): Spot => {
      const x = n & 1 ? half : -half;
      const y = n & 2 ? half : -half;
      const z = n & 4 ? half : -half;
      const deep = y * sin(q) + z * cos(q);
      return [
        cx + x * cos(p) + deep * sin(p),
        cy + y * cos(q) - z * sin(q),
        cz + deep * cos(p) - x * sin(p),
      ];
    };
    for (let n = 0; n < 8; n++)
      for (const bit of [1, 2, 4])
        if (!(n & bit))
          pen.line(corner(n), corner(n | bit), 0.5 + lit * 1.2, lit, 0.018);
  }
};

/** Suppliers, stores and customers, from the floor up. */
const TIERS = [
  { many: 9, y: 0.45 },
  { many: 6, y: 1.35 },
  { many: 12, y: 2.3 },
];
/** From each supplier to a store, and from each store to two customers. */
const WAYS = [
  ...Array.from({ length: 9 }, (_, i) => [0, i, Math.round((i / 9) * 6) % 6]),
  ...Array.from({ length: 12 }, (_, i) => [1, floor(i / 2), i]),
];
/** The goods find their own way through all of it. */
const network: Form = (pen, t, spin) => {
  const r = 2.25;
  const angle = (tier: number, i: number) =>
    ((i + tier * 0.3) / TIERS[tier].many) * TAU;
  pen.start(spin + t * 0.08);
  TIERS.forEach(({ many, y }, tier) => {
    const store = tier === 1;
    const half = store ? 0.17 : 0.085;
    for (let i = 0; i < many; i++) {
      pen.hold(angle(tier, i), y, r);
      const lit = store ? 1.1 : 0.7;
      pen.box([-half, -half], [half, half], lit, store ? 1 : 0, 0.026);
    }
  });
  WAYS.forEach(([tier, from, to], n) => {
    const a = around(angle(tier, from), TIERS[tier].y, r);
    const b = around(angle(tier + 1, to), TIERS[tier + 1].y, r);
    const goods = ((t * 0.55 + own(n, 4)) % 1.4) / 1.1;
    const at = (v: number) => between(a, b, mix(0.12, 0.88, v));
    for (let k = 0; k < 8; k++) {
      const lit = peak((k + 0.5) / 8, goods, 0.17);
      pen.line(at(k / 8), at((k + 1) / 8), 0.24 + lit * 1.4, lit, 0.016);
    }
  });
};

/** Panels full of numbers that never stand still. */
const charts: Form = (pen, t, spin) => {
  const all = 7;
  pen.start(spin + t * 0.09);
  for (let i = 0; i < all; i++) {
    const level = (k: number) =>
      0.5 +
      0.28 * sin(k * 0.9 + t * 0.9 + i * 2) +
      0.2 * sin(k * 2.1 - t * 0.6 + i);
    pen.hold((i / all) * TAU, i % 2 ? 1.75 : 0.95, 2.25);
    pen.box([-0.6, -0.42], [0.6, 0.42], 0.6, 0, 0.024);
    for (let k = 0; k < 9; k++) {
      const x = -0.48 + k * 0.12;
      const grown = smooth(k * 0.05, 0.6 + k * 0.05, t);
      const h = (0.08 + 0.34 * level(k + 40)) * grown;
      pen.draw([x, -0.34], [x, -0.34 + h], 0.55, 0, 0.05);
      if (k === 8) continue;
      const line = (at: number) => 0.32 * level(at) - 0.02;
      pen.draw([x, line(k)], [x + 0.12, line(k + 1)], 1.15 * grown, 1, 0.024);
    }
  }
};

/** It is the one being watched: measured, recognized, and told apart from the others. */
const tracking: Form = (pen, t, spin) => {
  const held = smooth(0.1, 0.9, t);
  const [w, d] = [mix(1.85, 1.6, held), mix(1.5, 1.15, held)];
  const [low, high] = [mix(0.7, 0.06, held), mix(4.7, 4.2, held)];
  pen.start(sin(spin * 1.2) * 0.1 - 0.28);
  // Only the corners of the box around it.
  for (const x of [-w, w])
    for (const y of [low, high])
      for (const z of [-d, d]) {
        const lit = z > 0 ? 1.35 : 0.8;
        const [ex, ey, ez] = [x > 0, y === high, z > 0].map((far) =>
          far ? -0.42 : 0.42,
        );
        pen.line([x, y, z], [x + ex, y, z], lit, 1, 0.032);
        pen.line([x, y, z], [x, y + ey, z], lit, 1, 0.032);
        pen.line([x, y, z], [x, y, z + ez], lit, 1, 0.032);
      }
  // The light that measures it.
  const scan = 2.1 + 1.85 * sin(t * 0.95 - 0.6);
  const ring = (k: number): Spot => {
    const a = (k / 60) * TAU;
    return [sin(a) * 1.62, scan, cos(a) * 1.2];
  };
  for (let k = 0; k < 60; k++) pen.line(ring(k), ring(k + 0.7), 0.95 * held);
  // What it is recognized by, and how sure that is.
  for (let k = 0; k < 14; k++) {
    const y = 0.4 + k * 0.27;
    const sure = (0.1 + 0.34 * own(k + floor(t * 1.6) * 14, 9)) * held;
    pen.line([1.78, y, 1], [1.78 + sure, y, 1], 0.75, 0, 0.026);
  }
  // Others walk by further back. They are seen, but they aren't the one.
  for (let i = 0; i < 4; i++) {
    const x = ((t * (0.22 + 0.08 * i) + own(i, 3) * 7) % 7) - 3.5;
    const z = -3.4 - i * 0.7;
    const lit = smooth(3.2, 2.5, abs(x)) * 0.55;
    for (const u of [-0.55, 0.55])
      for (const [y, up] of [
        [0.05, 0.28],
        [2.7, -0.28],
      ]) {
        pen.line([x + u, y, z], [x + u * 0.55, y, z], lit, 0, 0.03);
        pen.line([x + u, y, z], [x + u, y + up, z], lit, 0, 0.03);
      }
  }
};

/** Documents as directions in space. */
const CLOUD = Array.from({ length: 250 }, (_, i) =>
  around(own(i, 1) * TAU, 0.25 + own(i, 3) * 3.7, 1.65 + own(i, 2) * 0.95),
);
/** Thousands of documents. A question finds the ones that point its way. */
const vectors: Form = (pen, t, spin) => {
  // The question stays on this side, where one can follow it.
  const ask = around(
    sin(t * 0.33 - 0.9) * 1.9 - spin - t * 0.07,
    1.3 + sin(t * 0.7) * 0.8,
    2.1,
  );
  const found = CLOUD.map((at, i) => ({
    i,
    lit: clamp(
      1.6 - Math.hypot(at[0] - ask[0], at[1] - ask[1], at[2] - ask[2]),
    ),
  }))
    .sort((a, b) => b.lit - a.lit)
    .slice(0, 9);
  const lights = new Map(found.map(({ i, lit }) => [i, lit]));
  pen.start(spin + t * 0.07);
  CLOUD.forEach((at, i) => {
    const lit = lights.get(i) ?? 0;
    // All of them point away from the robot.
    const out = (0.05 + 0.05 * lit) / Math.hypot(at[0], at[1] - 1.9, at[2]);
    const heart: Spot = [0, 1.9, 0];
    const [from, to] = [between(at, heart, out), between(at, heart, -out)];
    pen.line(from, to, 0.42 + lit, lit, 0.026);
  });
  for (const { i, lit } of found) pen.line(ask, CLOUD[i], lit * 0.9, 1, 0.014);
  for (const way of [0, 1, 2]) {
    const arm = (side: number) =>
      ask.map((v, k) => (k === way ? v + side * 0.13 : v)) as unknown as Spot;
    pen.line(arm(-1), arm(1), 1.7, 0.3, 0.034);
  }
};

/** On the left what is known. What fits the question goes over to the right and becomes the answer. */
const library: Form = (pen, t, spin) => {
  const [columns, rows, seconds] = [3, 6, 6.4];
  const [turn, round] = [floor(t / seconds), t % seconds];
  const stays = 1 - smooth(5.6, 6.3, round);
  const picked = smooth(0.2, 0.7, round) * stays;
  const place = (n: number): Spot => [
    -2.44 + (n % columns) * 0.44,
    0.4 + floor(n / columns) * 0.56,
    0.35 + (n % columns) * 0.1,
  ];
  // One from the lower third, one from the middle, one from the top.
  const three = [0, 1, 2].map((k) => k * 6 + floor(own(k + turn * 3, 6) * 6));
  pen.start(sin(spin * 1.2) * 0.12);
  for (let n = 0; n < columns * rows; n++) {
    const lit = three.includes(n) ? picked : 0;
    pen.put(place(n), 0.2);
    pen.box([-0.17, -0.23], [0.17, 0.23], 0.45 + lit * 0.9, lit, 0.022);
    for (const [k, v] of [0.12, 0.03, -0.06].entries()) {
      const long = 0.12 + own(n, k + 1) * 0.12;
      pen.draw([-0.12, v], [-0.12 + long, v], 0.36 + lit * 0.8, lit);
    }
  }
  for (const [k, n] of three.entries()) {
    const [x, y, z] = place(n);
    const flow = (round - 0.6 - k * 0.15) / 1.1;
    // Around the front of the robot, below its face.
    const at = (v: number): Spot => [
      mix(x + 0.18, 1.5, v),
      mix(y, 1.2 + k * 0.32, smooth(0, 0.6, v)) - sin(v * Math.PI) * 0.3,
      z + sin(v * Math.PI) * 1.5,
    ];
    for (let j = 0; j < 16; j++) {
      const lit = (flow > j / 16 ? 0.35 : 0) + peak(flow, j / 16, 0.2);
      pen.line(at(j / 16), at((j + 0.8) / 16), lit * stays, 1, 0.018);
    }
  }
  pen.put([2.06, 1.62, 0.35], -0.2);
  const ready = smooth(1.6, 2, round) * stays;
  pen.box([-0.52, -0.75], [0.52, 0.75], 0.6 + 0.3 * ready, 0, 0.028);
  for (let n = 0; n < 26; n++) {
    const [u, v] = [-0.4 + (n % 4) * 0.2, 0.58 - floor(n / 4) * 0.18];
    const written = clamp((round - 1.7) * 11 - n);
    const long = (0.07 + 0.08 * own(n, 4)) * written;
    pen.draw([u, v], [u + long, v], written * stays * 1.1, 1, 0.034);
  }
};

/** Many people, small amounts: each one flies in and closes the ring a little further. */
const funding: Form = (pen, t, spin) => {
  const [all, seconds] = [84, 9];
  const full = clamp((t % seconds) / 6.5) * (1 - smooth(8.3, 9, t % seconds));
  pen.start(spin + t * 0.07);
  for (let i = 0; i < all; i++) {
    const h = 0.08 + 0.05 * own(i, 2);
    pen.hold((i / all) * TAU, 0.14 + 0.05 * own(i, 1), 2.55);
    pen.draw([0, -h], [0, h], 0.6, 0, 0.034);
  }
  for (let i = 0; i < all; i++) {
    const on = clamp(full * all - i);
    pen.line(
      around((i / all) * TAU, 1.75, 2.1),
      around(((i + 0.74) / all) * TAU, 1.75, 2.1),
      0.16 + on * 1.05,
      on,
      0.02 + on * 0.04,
    );
  }
  for (let i = 0; i < 44; i++) {
    const [flight, k] = [floor(t * 0.6 + own(i, 5)), (t * 0.6 + own(i, 5)) % 1];
    const from = own(i + flight * 44, 6) * TAU;
    const at = (v: number) => {
      const e = smooth(0, 1, v);
      const angle = from + wrap(full * TAU - from) * e * 0.35;
      return around(angle, mix(0.3, 1.75, e), mix(2.55, 2.1, e));
    };
    const lit = sin(k * Math.PI) * (full < 1 ? 1.1 : 0.2);
    pen.line(at(k), at(min(1, k + 0.09)), lit, 0.8);
  }
};

/** Step after step, each holding on to the next, round and round. */
const chain: Form = (pen, t, spin) => {
  const [all, r, long, wide] = [22, 2.2, 0.27, 0.13];
  const pulse = ((t * 0.3) % 1) * TAU;
  pen.start(spin + t * 0.12);
  for (let i = 0; i < all; i++) {
    const angle = (i / all) * TAU;
    const lit = clamp(1 - abs(wrap(angle - pulse)) * 1.4);
    // Two straight sides with half a circle at each end. Every other one lies flat.
    const at = (n: number) => {
      const p = ((n + 0.5) / 12) * TAU;
      const [u, v] = [cos(p) * wide + Math.sign(cos(p)) * long, sin(p) * wide];
      return i % 2
        ? around(angle + u / r, 1.3, r + v)
        : around(angle + u / r, 1.3 + v, r);
    };
    for (let n = 0; n < 12; n++)
      pen.line(at(n), at(n + 1), 0.6 + lit, lit, 0.03);
  }
};

export const forms = {
  speech,
  cloning,
  film,
  scores,
  tools,
  noise,
  graph,
  pages,
  sessions,
  samples,
  network,
  charts,
  tracking,
  vectors,
  library,
  funding,
  chain,
} satisfies Record<string, Form>;
export type FormName = keyof typeof forms;
export const isForm = (name: unknown): name is FormName =>
  typeof name === "string" && name in forms;

/**
 * Between two stops all of them stretch into a tunnel. It stands in the room like the frames of light do, so it goes
 * by as fast as the robot walks: `way` metres so far.
 */
export const tunnel = (pen: Pen, way: number) => {
  const [all, near, far] = [260, 3.2, -9];
  const long = near - far;
  pen.start();
  for (let i = 0; i < all; i++) {
    const [x, y] = [sin(i * 2.39996), cos(i * 2.39996)];
    // Just inside the frames.
    const edge = max(abs(x) / (1.82 - own(i, 2) * 0.16), abs(y) / 2.12);
    const z = far + ((((own(i, 1) * long - way) % long) + long) % long);
    const half = 0.16 + own(i, 3) * 0.34;
    const lit = smooth(far, far + 2.5, z) * smooth(near, near - 1.2, z);
    pen.line(
      [x / edge, 2.28 + y / edge, z - half],
      [x / edge, 2.28 + y / edge, z + half],
      lit * (0.35 + 0.75 * own(i, 4)),
      own(i, 5) > 0.8 ? 1 : 0,
      0.018,
    );
  }
};
