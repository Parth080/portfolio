import { describe, expect, it } from "vitest";
import { roles } from "@/content/profile";
import {
  type FormName,
  forms,
  isForm,
  MOST,
  Pen,
  REACH,
  SIZE,
  tunnel,
} from "./forms";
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

describe("the drawings on the walk", () => {
  it("has one of its own for everything that was done", () => {
    const used = roles.flatMap(({ did }) => did.map(({ form }) => form));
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
      forms[name](pen, 0, 0);
      const { count } = pen;
      expect(count).toBeGreaterThan(80);
      expect(count).toBeLessThanOrEqual(MOST);
      const all = times.flatMap((t) => {
        forms[name](pen, t, t * 0.8);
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
      expect(orange.length).toBeGreaterThan(times.length);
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
