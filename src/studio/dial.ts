/**
 * My research has one instrument, a ring of lights around the robot. What it shows depends on the topic, and on what
 * the robot has just been asked. White is what a model is given, orange is what it makes of it.
 */
import {
  type Asked,
  around,
  clamp,
  type Form,
  mix,
  own,
  peak,
  smooth,
  TAU,
  tone,
  wrap,
} from "./pen";

const { sin, abs, floor, min, max } = Math;

/** How many lights there are, and into how many pieces the ring under them is cut. */
const LIGHTS = 150;
const RIM = 75;
/** How high the ring floats, and how far away from the robot. */
const HIGH = 1.5;
export const RADIUS = 2.5;
/** How far it turns while the page goes through one topic, in lights and in radians. */
const TURN = 15;
export const STEP = (TURN / LIGHTS) * TAU;
/** Where on the ring it happens: on the left, between the text and the robot. */
const FOCUS = -1.05;
/** The number of the light there. */
const FIRST = Math.round((1 + FOCUS / TAU) * LIGHTS);

/** How high a light is and how far above the ring it begins, how bright it is, how orange, and how thick. */
type Light = {
  high: number;
  low?: number;
  lit: number;
  hot?: number;
  thick?: number;
};
/**
 * `show` says what the light at this angle does, `t` seconds after the topic began. The ring keeps turning from topic
 * to topic, and the lights stay where they are on it. What they show moves on to those that are in front by then.
 */
const dial =
  (show: (angle: number, i: number, t: number, asked: Asked) => Light): Form =>
  (pen, t, spin, asked) => {
    const before = floor(spin / STEP + 1e-6) * TURN;
    pen.start(spin - STEP / 2);
    for (let light = 0; light < LIGHTS; light++) {
      const i = (light + before) % LIGHTS;
      const angle = wrap(((i + 0.5) / LIGHTS) * TAU);
      const { high, low = 0, lit, hot, thick } = show(angle, i, t, asked);
      const foot = HIGH + low;
      const at = ((light + 0.5) / LIGHTS) * TAU;
      pen.line(
        around(at, foot, RADIUS),
        around(at, foot + max(0.014, high), RADIUS),
        lit,
        hot,
        thick ?? 0.03,
      );
    }
    for (let i = 0; i < RIM; i++) {
      const [from, to] = [i, i + 0.84].map((at) => (at / RIM) * TAU);
      pen.line(
        around(from, HIGH - 0.08, RADIUS),
        around(to, HIGH - 0.08, RADIUS),
        0.34,
        0,
        0.014,
      );
    }
  };

/** Everything it could say. When it knows, one guess stands out. When none does, it says that instead of picking one. */
const guesses = dial((angle, i, t, { given, pass }) => {
  const near = Math.exp(-(((angle - FOCUS) / 0.95) ** 2));
  const drift = 0.5 + 0.5 * sin(t * (1.3 + own(i, 1) * 2.4) + own(i, 2) * 40);
  const open = 0.05 + (0.1 + near * 0.72) * drift * drift;
  const lit = 0.4 + near * 0.5 * drift;
  if (pass) return { high: mix(open, 0.13, given), lit: mix(lit, 0.6, given) };
  const it = i === FIRST ? given : 0;
  return {
    high: mix(open * (1 - given * 0.85), 1.25, it),
    lit: mix(lit * (1 - given * 0.4), 1.5, it),
    hot: it,
    thick: mix(0.03, 0.075, it),
  };
});

/** A chart with a year missing. It would make up a value for that, and then it doesn't. */
const years = dial((_, i, t, { t: since, given, pass }) => {
  const each = 10;
  const [year, best] = [floor(i / each), floor(FIRST / each)];
  const missing = best + 1;
  const grown = smooth(0, 0.9, t - own(year, 4) * 0.5);
  // The space between two years.
  if (i % each > 6) return { high: 0, lit: 0 };
  if (year !== missing) {
    const it = year === best;
    const on = it && !pass ? given : 0;
    return {
      high: (it ? 0.98 : 0.22 + 0.7 * own(year, 11)) * grown,
      lit: 0.62 + on * 0.5,
      hot: on,
      thick: 0.044,
    };
  }
  const tries = pass ? smooth(0, 0.25, since) * (1 - given) : 0;
  return {
    high: (0.2 + 0.85 * own(floor(since * 5.5), 7)) * tries,
    lit: 0.3 + tries * 0.55 + (pass ? given * 0.9 : 0),
    hot: 1,
    thick: 0.044,
  };
});

/** A voice in noise that is just as loud, and then in less and less of it. */
const hearing = dial((_, i, t, { given, pass }) => {
  const [step, on] = [floor(t * 15), (t * 15) % 1];
  const rough = mix(own(i, step % 97), own(i, (step + 1) % 97), on);
  const noise = (0.05 + 0.62 * rough) * mix(1, pass ? 0.12 : 0.2, given);
  const voice = pass ? 0 : 0.98 * tone(floor(i + t * 24)) * given;
  const high = max(noise, voice);
  const hot = smooth(0, 0.1, voice - noise);
  return { high, low: 0.42 - high / 2, lit: mix(0.55, 0.9, hot), hot };
});

/** The best three for each question, best one first. */
const HITS = [
  [FIRST, FIRST + 9, FIRST - 7],
  [FIRST + 5, FIRST - 4, FIRST + 14],
];
/** Every light is a document. The question goes around once, and those that mean the same stand up. */
const matches = dial((angle, i, _, { t: since, given, turn }) => {
  const rest = 0.07 + 0.2 * own(i, 2);
  const gone = since * 5.2;
  const passing =
    gone < TAU + 0.6 ? peak(wrap(angle - FOCUS - gone), 0, 0.42) : 0;
  const rank = HITS[turn % HITS.length].indexOf(i);
  const hit = rank < 0 ? 0 : given;
  return {
    high: mix(rest + passing * 0.32, 1.2 - rank * 0.27, hit),
    lit: mix(0.42 + passing * 0.7, 1.45, hit),
    hot: hit,
    thick: mix(0.03, 0.07, hit),
  };
});

/** How many times longer the slower engine takes for the last requests of a crowd. */
const SLOWER = 3.15;
/** The same requests for two engines, one on each side. A light grows while its request waits. The faster ones are orange. */
const queues = dial((angle, _, __, { t: since, turn, given }) => {
  const place = abs(angle) / Math.PI;
  const alone = turn % 2 === 0;
  if (alone && place > 0.035) return { high: 0, lit: 0.3 };
  // Alone the one on the left is even a little faster.
  const [left, right] = alone ? [0.3, 0.34] : [1, 1 / SLOWER];
  const wait = (alone ? 1 : 0.4 + 0.75 * place) * (angle < 0 ? left : right);
  const waited = since * 0.8;
  // It all goes away again before the next question.
  const leaves = since > 2 ? given : 1;
  const done = smooth(wait, wait + 0.08, waited);
  const hot = alone || angle > 0 ? done : 0;
  return {
    high: min(wait, waited) * leaves,
    lit: mix(0.62, 0.9, hot),
    hot,
    thick: 0.036,
  };
});

/** How many tests run at a time, side by side around the ring. */
const TESTS = 10;
/** Tests that are still running. Each draws its curve, shows how good it got, and makes room for the next one. */
const runs = dial((_, i, t) => {
  const each = LIGHTS / TESTS;
  const [test, at] = [floor(i / each), i % each];
  const points = each - 3;
  const clock = t / (5 + own(test, 5) * 4) + own(test, 6);
  const [round, k] = [floor(clock), clock % 1];
  /** Which one of these it is, so that no two are alike. */
  const which = test + round * TESTS;
  const drawn = min(1, k / 0.7) * (points + 1);
  const there = clamp(drawn - at) * (1 - smooth(0.93, 1, k));
  if (at >= points || !there) return { high: 0, lit: at < points ? 0.3 : 0 };
  const best = 0.35 + 0.75 * own(which, 7);
  const rough = 0.12 * (own(i, 8 + (round % 50)) - 0.5);
  const tip = k < 0.7 ? peak(drawn, at + 0.5, 1.1) : 0;
  // The best ones stand out once they are done.
  const good = best > 0.86 ? smooth(0.7, 0.76, k) : 0;
  const hot = max(tip, good) * there;
  return {
    high: (0.1 + best * (1 - Math.exp(-3.2 * (at / points))) + rough) * there,
    lit: mix(0.6, 1.15, hot),
    hot,
    thick: mix(0.032, 0.05, hot),
  };
});

export const dials = { guesses, years, hearing, matches, queues, runs };
