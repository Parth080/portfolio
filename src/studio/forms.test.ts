import { describe, expect, it } from "vitest";
import { roles, studies } from "@/content/profile";
import { dials, STEP } from "./dial";
import { type FormName, forms, isForm, tunnel } from "./forms";
import { type Asked, MOST, Pen, REACH, SILENCE, SIZE } from "./pen";
import { GATE, type Screen, seen, take } from "./shots";

const names = Object.keys(forms) as FormName[];
const times = Array.from({ length: 30 }, (_, i) => i * 0.73);
const laptop = { tall: false, aspect: 1.6, walk: true, texts: {} };
const work = take("work", 0, laptop as unknown as Screen);
/** All strokes on the sheet, by what is known about them. */
const strokes = (pen: Pen) =>
  Array.from({ length: pen.count }, (_, i) => {
    const [ax, ay, az, bx, by, bz, thick, lit, hot] = pen.ink.subarray(
      i * SIZE,
      (i + 1) * SIZE,
    );
    return {
      a: [ax, ay, az] as const,
      b: [bx, by, bz] as const,
      ...{ thick, lit, hot },
    };
  });

describe("the drawings", () => {
  it("has one of its own for everything that was done, and for every topic of research", () => {
    const used = [
      ...studies.map(({ form }) => form),
      ...roles.flatMap(({ did }) => did.map(({ form }) => form)),
    ];
    expect(used.every(isForm)).toBe(true);
    expect([...used].sort()).toEqual([...names].sort());
  });

  it("shows something short on the display for each of them", () => {
    for (const { sign } of roles.flatMap(({ did }) => did))
      expect(sign.length, sign).toBeLessThan(16);
  });

  for (const name of names)
    it(`${name}: the same strokes all along, in the room and off the text`, () => {
      const pen = new Pen();
      forms[name](pen, 0, 0, SILENCE);
      const { count } = pen;
      expect(count).toBeGreaterThan(80);
      expect(count).toBeLessThanOrEqual(MOST);
      const all = times.flatMap((t, i) => {
        const given = Number(t % 4 > 1.2);
        const asked = { t: t % 4, given, pass: i % 3 === 0, turn: i % 2 };
        forms[name](pen, t, t * 0.8, asked);
        expect(pen.count).toBe(count);
        expect(pen.loud).toBeGreaterThanOrEqual(0);
        expect(pen.loud).toBeLessThanOrEqual(1);
        return strokes(pen);
      });
      const span = (of: (one: (typeof all)[number]) => number[]) => {
        const values = all.flatMap(of);
        return values.reduce(
          ([low, high], v) => [Math.min(low, v), Math.max(high, v)],
          [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
        );
      };
      const inside = (
        [low, high]: number[],
        [least, most]: readonly [number, number],
      ) => {
        expect(low).toBeGreaterThanOrEqual(least);
        expect(high).toBeLessThanOrEqual(most);
      };
      inside(
        span(({ a, b }) => [a[1], b[1]]),
        [0, 5],
      );
      inside(
        span(({ a, b }) => [a[2], b[2]]),
        [-7, 3],
      );
      inside(
        span(({ lit }) => [lit]),
        [0, 3],
      );
      inside(
        span(({ hot }) => [hot]),
        [0, 1],
      );
      // How far it reaches to the left, where the text is, as the camera sees it.
      const [left] = span(({ a, b, lit }) =>
        lit < 0.1 ? [] : [a, b].map((at) => seen(work, 1.6, at)?.x ?? -9),
      );
      expect(((work.side - left) * 1.6 * work.high) / 2).toBeLessThan(REACH);
      // White is what goes in, orange is what comes of it.
      const orange = all.filter(({ lit, hot }) => lit > 0.5 && hot > 0.5);
      expect(orange.length).toBeGreaterThan(name in dials ? 0 : times.length);
    });

  it("answers on the ring only when there is an answer", () => {
    const pen = new Pen();
    /** How many lights are orange, and how high the highest one is. */
    const shown = (name: keyof typeof dials, asked: Partial<Asked>) => {
      dials[name](pen, 3, 0, { ...SILENCE, t: 3, given: 1, ...asked });
      const all = strokes(pen).filter(({ lit }) => lit > 0.5);
      return {
        orange: all.filter(({ hot }) => hot > 0.5).length,
        high: Math.max(...all.map(({ a, b }) => Math.abs(b[1] - a[1]))),
      };
    };
    // One guess stands out, or all are the same.
    expect(shown("guesses", {})).toMatchObject({ orange: 1 });
    const flat = shown("guesses", { pass: true });
    expect(flat.orange).toBe(0);
    expect(flat.high).toBeLessThan(0.2);
    expect(shown("hearing", {}).orange).toBeGreaterThan(20);
    expect(shown("hearing", { pass: true }).orange).toBe(0);
    expect(shown("matches", {}).orange).toBe(3);
    // The last ones of a crowd wait about three times as long on one side as on the other.
    dials.queues(pen, 3, 0, { t: 3, given: 1, pass: false, turn: 1 });
    const [white, orange] = [0, 1].map((hot) =>
      Math.max(
        ...strokes(pen)
          .filter((one) => one.hot === hot)
          .map(({ a, b }) => b[1] - a[1]),
      ),
    );
    expect(white / orange).toBeCloseTo(3.15, 1);
  });

  it("keeps every light of the ring in its place from one topic to the next", () => {
    const [before, after] = [new Pen(), new Pen()];
    const all = Object.values(dials);
    for (let i = 1; i < all.length; i++) {
      all[i - 1](before, 3, STEP * i - 1e-4, SILENCE);
      all[i](after, 0, STEP * i, SILENCE);
      const next = strokes(after);
      strokes(before).forEach(({ a }, n) => {
        const [dx, dz] = [a[0] - next[n].a[0], a[2] - next[n].a[2]];
        expect(Math.hypot(dx, dz)).toBeLessThan(0.01);
      });
    }
  });

  it("walks through a tunnel that fits into the frames and moves with the room", () => {
    const pen = new Pen();
    tunnel(pen, 0);
    const before = strokes(pen);
    tunnel(pen, 0.5);
    const after = strokes(pen);
    let moved = 0;
    before.forEach(({ a, b }, i) => {
      expect(Math.abs(a[0])).toBeLessThan(GATE.wide / 2);
      expect(a[1]).toBeGreaterThan(0);
      expect(a[1]).toBeLessThan(GATE.high);
      expect(b[2]).toBeGreaterThan(a[2]);
      const gone = a[2] - after[i].a[2];
      if (Math.abs(gone - 0.5) < 1e-3) moved++;
    });
    // All but those that start again at the front.
    expect(moved / before.length).toBeGreaterThan(0.9);
  });
});
