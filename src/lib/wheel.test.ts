import { describe, expect, it } from "vitest";
import { Wheel } from "./wheel";

/** Follows a row of steps that are `gap` milliseconds apart. */
const feel = (steps: number[], gap: number, zoom = 1) => {
  const wheel = new Wheel();
  return steps.map((deltaY, i) =>
    wheel.follow({ deltaY, timeStamp: 1000 + i * gap }, zoom),
  );
};

describe("telling a wheel from a trackpad", () => {
  it("leaves a trackpad alone, slow or fast", () => {
    expect(feel([1, 1, 2, 1], 16)).toEqual([null, null, null, null]);
    expect(feel([1, 1, 1], 400)).toEqual([null, null, null]);
    expect(feel([-3, -18, -64, -120, -90, -41], 8)).toEqual(
      new Array(6).fill(null),
    );
  });
  it("leaves it alone on a zoomed page as well", () => {
    expect(feel([1 / 1.1, 2 / 1.1], 16, 2.2)).toEqual([null, null]);
  });
  it("evens out the clicks of a wheel, on Windows and on a Mac", () => {
    for (const click of [100, -100, 4.000244140625, 100 / 1.1])
      for (const pull of feel([click, click, click], 420))
        expect(pull).toBeCloseTo(0.09);
  });
  it("gets there sooner when the wheel spins", () => {
    const [, ...spinning] = feel([100, 100, 100], 30);
    for (const pull of spinning) expect(pull).toBeGreaterThan(0.18);
  });
});
