import { describe, expect, it } from "vitest";
import { landing } from "./landing";

const order = ["a", "b", "c", "d", "e"];
const even = () => 100;

describe("letting go of a dragged row", () => {
  it("leaves it alone where it already is", () => {
    order.forEach((row, i) => {
      expect(landing(order, even, row, i * 100 + 50)).toEqual(order);
      // Not far enough to change places.
      expect(landing(order, even, row, i * 100 + 50 + 49)).toEqual(order);
      expect(landing(order, even, row, i * 100 + 50 - 49)).toEqual(order);
    });
  });

  it("takes it all the way, however far that is", () => {
    expect(landing(order, even, "e", -20).join("")).toBe("eabcd");
    expect(landing(order, even, "e", 150).join("")).toBe("aebcd");
    expect(landing(order, even, "a", 900).join("")).toBe("bcdea");
    expect(landing(order, even, "b", 350).join("")).toBe("acdbe");
  });

  it("changes places once an edge has passed the middle of the next row", () => {
    expect(landing(order, even, "b", 201).join("")).toBe("acbde");
    expect(landing(order, even, "b", 99).join("")).toBe("bacde");
  });

  it("allows for rows of different heights", () => {
    const height = (row: string) => (row === "b" ? 300 : 100);
    // a 0-100, b 100-400, c 400-500
    expect(landing(order, height, "c", 310).join("")).toBe("abcde");
    expect(landing(order, height, "c", 290).join("")).toBe("acbde");
    expect(landing(order, height, "b", 310).join("")).toBe("acbde");
  });

  it("gives back the same order for a row that is gone", () => {
    expect(landing(order, even, "x", 0)).toEqual(order);
  });
});
