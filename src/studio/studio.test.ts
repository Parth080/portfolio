import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { roles, skills, story } from "@/content/profile";
import { placeholders } from "@/db/placeholders";
import levels from "./levels.json";
import lines from "./lines.json";
import {
  type Built,
  isShot,
  lens,
  MARKS,
  type Screen,
  type Station,
  shotAt,
  stationAt,
  take,
} from "./shots";

const desk: Screen = {
  tall: false,
  aspect: 1.6,
  edge: -0.89,
  texts: [0.18, 0.18, -0.27, 0.18, 0.11, 0.2],
  robot: { high: 5.4, side: 0.44, up: 0 },
  over: 0.4,
  ring: true,
};
const phone: Screen = {
  tall: true,
  aspect: 0.46,
  edge: -0.88,
  texts: [0.26, 0.26, -0.09, 0.31, 0.26, 0.3],
  robot: { high: 11, side: 0, up: -0.35 },
  over: 0.2,
  ring: false,
};
const screens = { desk, phone };

describe("the story", () => {
  it("has a shot, a figure and a picture for every scene, in the same order", () => {
    // Figures are matched by their place in the list; the last one is for pages that don't exist.
    expect(MARKS.map((m) => m.shot)).toEqual([
      ...story.map((s) => s.shot),
      "lost",
    ]);
    for (const { shot, figure } of story) {
      expect(isShot(shot)).toBe(true);
      expect(figure).toMatch(/\d/);
      expect(existsSync(`public/studio/${shot}.webp`), shot).toBe(true);
    }
  });

  it("puts the robot together piece by piece, and has its figure lit at the end of each scene", () => {
    for (const screen of Object.values(screens)) {
      const on = (shot: Built) =>
        (["head", "voice", "mouth", "screen", "eyes", "arms", "legs"] as const)
          .filter((part) => shot[part] === 1)
          .sort();
      let before: string[] = [];
      for (const { shot } of story) {
        const end = take(shot, 1, screen);
        expect(end.mark).toBe(MARKS.find((m) => m.shot === shot)?.mark);
        expect(on(end)).toEqual(expect.arrayContaining(before));
        before = on(end);
      }
      expect(before).toHaveLength(7);
    }
  });

  it("is in English only", () => {
    const words = JSON.stringify([lines, story, roles, skills, placeholders]);
    // Latin letters, digits and punctuation.
    expect(words).not.toMatch(/[^ -\u024f\u2010-\u2027\u2190-\u21ff]/);
    expect(words).not.toContain("₹");
  });

  it("has loudness for every line it says", () => {
    for (const script of ["hello", "read"] as const) {
      expect(levels[script]).toHaveLength(lines[script].length);
      for (const one of levels[script])
        expect(Math.max(...one)).toBeGreaterThan(90);
    }
  });
});

describe("the camera", () => {
  const stations: Station[] = [
    { name: "hello", from: 0, to: 0 },
    { name: "clone", from: 900, to: 2070 },
    { name: "lips", from: 2970, to: 4140 },
    { name: "work", from: 5040, to: 5900 },
    { name: "projects", from: 6800, to: 10700, count: 6 },
    { name: "tools", from: 11600, to: 11600 },
    { name: "contact", from: 12500, to: 12500 },
  ];

  it("never jumps while the page scrolls", () => {
    for (const [name, screen] of Object.entries(screens)) {
      let last = shotAt(0, stations, screen);
      for (let y = 4; y <= 12500; y += 4) {
        const now = shotAt(y, stations, screen);
        const [a, b] = [lens(last).eye, lens(now).eye];
        const at = `${name} at ${y}`;
        expect(Math.hypot(...a.map((v, i) => v - b[i])), at).toBeLessThan(0.35);
        expect(Math.abs(now.side - last.side), at).toBeLessThan(0.02);
        expect(Math.abs(now.up - last.up), at).toBeLessThan(0.02);
        expect(Math.abs(now.turn - last.turn), at).toBeLessThan(1);
        last = now;
      }
    }
  });

  it("stays above the floor", () => {
    for (const screen of Object.values(screens))
      for (let y = 0; y <= 12500; y += 50)
        for (const lean of [-0.03, 0, 0.03])
          expect(
            lens(shotAt(y, stations, screen), { x: 0, y: lean }).eye[1],
          ).toBeGreaterThan(0.1);
  });

  it("knows which section is on screen", () => {
    expect(stationAt(0, stations, 900).name).toBe("hello");
    expect(stationAt(1300, stations, 900).name).toBe("clone");
    expect(stationAt(99999, stations, 900).name).toBe("contact");
  });

  it("rests with each project in front, however many there are", () => {
    for (const count of [2, 3, 6])
      for (let i = 0; i < count; i++) {
        const at = (k: number) => take("projects", k, desk, count).cover;
        expect(at(i / (count - 1))).toBeCloseTo(i);
        if (i < count - 1) expect(at((i + 0.1) / (count - 1))).toBeCloseTo(i);
      }
    expect(take("projects", 0, desk, 1).cover).toBe(0);
    expect(take("projects", 0.5, phone, 6).cover).toBe(0);
  });
});
