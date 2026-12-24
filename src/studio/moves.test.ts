import { describe, expect, it } from "vitest";
import { ANSWERS, type Move, Moves } from "./moves";
import type { PartName } from "./robot";

const parts: PartName[] = [
  "legL",
  "legR",
  "voice",
  "armL",
  "armR",
  "head",
  "mouth",
  "eyeL",
  "eyeR",
  "antenna",
  "screen",
];
const run = (moves: Moves, seconds: number, each: () => void = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    moves.step(1 / 60);
    each();
  }
};

describe("what a touch sets off", () => {
  it("ends by itself, exactly where it began", () => {
    for (const [part, move] of Object.entries(ANSWERS) as [PartName, Move][]) {
      const moves = new Moves();
      expect(moves.start(move, part)).toBe(true);
      let most = 0;
      run(moves, 3, () => {
        most = Math.max(most, moves.arc(move, part));
      });
      expect(most).toBeGreaterThan(0.9);
      expect(moves.is(move)).toBe(false);
      expect([moves.arc(move), moves.hold(move), moves.turn(move)]).toEqual([
        0, 0, 0,
      ]);
    }
  });

  it("doesn't start again halfway, which would make it jump", () => {
    const moves = new Moves();
    moves.start("spin", "head");
    run(moves, 0.5);
    const { PI } = Math;
    expect(moves.turn("spin")).toBeGreaterThan(PI / 4);
    expect(moves.start("spin", "head")).toBe(false);
    expect(moves.start("wink", "eyeL")).toBe(true);
  });

  it("only closes the eye that was touched", () => {
    const moves = new Moves();
    moves.start("wink", "eyeR");
    run(moves, 0.35);
    expect(moves.hold("wink", "eyeR")).toBeGreaterThan(0.95);
    expect(moves.hold("wink", "eyeL")).toBe(0);
  });

  it("takes every part off and puts every one back before it is over", () => {
    const moves = new Moves();
    moves.start("apart", "torso");
    run(moves, 0.6);
    for (const part of parts)
      expect(moves.off(part)?.left).toBeGreaterThan(0.9);
    expect(moves.start("twirl", "torso")).toBe(false);
    run(moves, 1.95);
    expect(moves.is("apart")).toBe(true);
    for (const part of parts) expect(moves.off(part)?.left).toBe(0);
  });
});
