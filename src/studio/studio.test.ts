import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  fields,
  profile,
  roles,
  skills,
  story,
  studies,
} from "@/content/profile";
import { placeholders } from "@/db/placeholders";
import digits from "./digits.json";
import { boxes, found, line, PRINT, reached } from "./document";
import lines from "./lines.json";
import { Pace } from "./pace";
import {
  type Built,
  between,
  GATE,
  isShot,
  lens,
  litAt,
  MARKS,
  type Screen,
  STUDY,
  type Station,
  SWAY,
  seen,
  shotAt,
  stationAt,
  TELL,
  TOPICS,
  take,
  WAY,
  walkOf,
} from "./shots";
import { mouthAt, REST, saying, speech, waveAt } from "./speech";

const desk: Screen = {
  tall: false,
  aspect: 1.6,
  edge: -0.89,
  column: -0.11,
  jobs: -0.01,
  texts: {
    voice: -0.4,
    lips: 0,
    page: -0.1,
    research: -0.1,
    run: 0,
    lost: 0.2,
  },
  robot: { high: 5.4, side: 0.44, up: 0 },
  over: 0.4,
  ring: true,
  walk: true,
};
const phone: Screen = {
  tall: true,
  aspect: 0.46,
  edge: -0.88,
  column: 0.88,
  jobs: 0.88,
  texts: {
    voice: -0.1,
    lips: 0.2,
    page: 0.2,
    research: 0.1,
    run: 0.2,
    work: -0.2,
  },
  robot: { high: 11, side: 0, up: -0.35 },
  over: 0.2,
  ring: false,
  walk: true,
};
const screens = { desk, phone };

describe("the pace", () => {
  /** A device that shows `most` frames a second and needs `work` seconds for one at full quality. */
  const run = (pace: Pace, most: number, work: number, seconds = 60) => {
    const steps = new Set([pace.step]);
    let changes = 0;
    for (let t = 0; t < seconds; ) {
      const needs = work * [1, 0.5, 0.25, 0.14][pace.step];
      // Screens only show a frame when their next turn comes.
      const frame = Math.ceil((needs * most) / 1.0001) / most;
      t += frame;
      if (pace.frame(frame)) changes++;
      steps.add(pace.step);
    }
    return { step: pace.step, changes, lightest: Math.max(...steps) };
  };

  it("leaves everything as it is where it is fast", () => {
    for (const most of [60, 90, 120, 144])
      expect(run(new Pace(3), most, 0.004)).toEqual({
        step: 0,
        changes: 0,
        lightest: 0,
      });
  });

  it("gives the pixels back where a screen saves power, after trying once", () => {
    for (const most of [30, 40])
      expect(run(new Pace(3), most, 0.008)).toEqual({
        step: 0,
        changes: 2,
        lightest: 1,
      });
  });

  it("draws less where the device is slow, as far as that helps", () => {
    expect(run(new Pace(3), 60, 0.03).step).toBe(1);
    expect(run(new Pace(3), 60, 0.06).step).toBe(2);
    expect(run(new Pace(3), 60, 0.11).step).toBe(3);
  });

  it("still reacts when it gets slow later on a screen that saves power", () => {
    const pace = new Pace(3);
    expect(run(pace, 30, 0.01).step).toBe(0);
    expect(run(pace, 30, 0.06).step).toBe(1);
  });

  it("doesn't count the time on another tab", () => {
    const pace = new Pace(3);
    for (let i = 0; i < 600; i++) pace.frame(i % 5 ? 1 / 60 : 0.4);
    expect(pace.step).toBe(0);
  });
});

describe("the story", () => {
  it("has a shot, a picture and all its figures for every scene, in the same order", () => {
    // Figures are matched by their place in the list; the last one is for pages that don't exist.
    expect(MARKS.map((m) => m.shot)).toEqual([
      ...story.flatMap(({ shot, told }) => told.map(() => shot)),
      "lost",
    ]);
    for (const { shot, told } of story) {
      expect(isShot(shot)).toBe(true);
      expect(existsSync(`public/studio/${shot}.webp`), shot).toBe(true);
      for (const { figure } of told) {
        expect(figure).toMatch(/\d/);
        // Anything that isn't in the list of outlines would be missing from the giant figure.
        for (const sign of figure.replaceAll(" ", ""))
          expect(digits, figure).toHaveProperty([sign]);
      }
    }
  });

  it("goes through everything I research, one topic at a time, each with its own figure", () => {
    expect(studies).toHaveLength(TOPICS);
    for (const screen of Object.values(screens))
      studies.forEach(({ asks }, i) => {
        const at = (k: number) => take("research", (i + k) / TOPICS, screen);
        for (const k of [0.2, 0.5, 0.8])
          expect(Math.floor(at(k).topic)).toBe(i);
        expect(asks.length).toBeGreaterThan(1);
        // What fits on its display.
        for (const { ask, says } of asks)
          for (const text of [ask, says])
            expect(text.length, text).toBeLessThanOrEqual(20);
      });
  });

  it("reads out every tool once, with names that fit its display", () => {
    const tool = /\[(.+?)\]/g;
    const names = skills.flatMap((one) =>
      [...one.matchAll(tool)].map(([, name]) => name),
    );
    expect(names.length).toBeGreaterThan(40);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name.length, name).toBeLessThan(16);
    // A bracket that was left open would be on the page.
    for (const one of skills)
      expect(one.replace(tool, "")).not.toMatch(/[[\]]/);
  });

  it("shows the number of a scene from where it stands still until it leaves", () => {
    for (const screen of Object.values(screens))
      for (const name of new Set(MARKS.map(({ shot }) => shot))) {
        if (name === "lost") continue;
        const own = MARKS.findIndex(({ shot }) => shot === name);
        const long = name === "research" ? TOPICS * STUDY : 1;
        for (let at = 0.05; at <= long; at += 0.01) {
          const shot = take(name, at / long, screen);
          const lit = litAt(shot);
          // Of the topics, always the one the text is about.
          const nth = own + Math.floor(name === "research" ? shot.topic : 0);
          expect(lit[nth], `${name} ${at}`).toBe(1);
          expect(lit.filter(Boolean), `${name} ${at}`).toHaveLength(1);
        }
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
        expect(end.mark).toBe(MARKS.findLast((m) => m.shot === shot)?.mark);
        expect(on(end)).toEqual(expect.arrayContaining(before));
        before = on(end);
      }
      expect(before).toHaveLength(7);
    }
  });

  it("is in English only", () => {
    const words = JSON.stringify([
      ...[lines, profile, story, fields],
      ...[roles, skills, placeholders],
    ]);
    // Latin letters, digits and punctuation.
    expect(words).not.toMatch(/[^ -\u024f\u2010-\u2027\u2190-\u21ff]/);
    expect(words).not.toContain("₹");
  });

  it("has a place of its own on the page for every job", () => {
    const ids = roles.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { since, did } of roles) {
      expect(since).toMatch(/20\d\d$/);
      expect(did.length).toBeGreaterThan(0);
    }
  });
});

describe("speaking", () => {
  const said = [speech.lines.hello, speech.lines.read, speech.lines.sync]
    .flat()
    .map((one) => one.said);

  it("reads out every number in words", () => {
    for (const { written, said } of speech.lines.read) {
      expect(written).toMatch(/\d/);
      expect(said).not.toMatch(/\d/);
    }
  });

  it("takes a natural amount of time, and is loud enough to see", () => {
    for (const text of said) {
      const { seconds, words } = saying(text);
      expect(seconds, text).toBeGreaterThan(0.7);
      expect(seconds, text).toBeLessThan(6);
      expect(words.map(({ word }) => word)).toEqual(text.split(" "));
      const heard = Array.from({ length: 200 }, (_, i) =>
        waveAt(text, i / 200),
      );
      expect(Math.max(...heard), text).toBeGreaterThan(0.6);
      expect(Math.min(...heard), text).toBeGreaterThanOrEqual(0);
    }
  });

  it("closes its lips for m, b and p, opens them for vowels, and rests in between", () => {
    const at = (text: string, letter: string) => {
      const { mouths } = saying(text);
      return mouthAt(text, mouths[text.indexOf(letter)].at).open;
    };
    for (const letter of ["m", "b", "p"])
      expect(at(`a${letter}a`, letter)).toBeLessThan(0.05);
    expect(at("mam", "a")).toBeGreaterThan(0.8);
    expect(mouthAt("anything", -0.1)).toBe(REST);
    expect(mouthAt("anything", 1)).toBe(REST);
  });
});

describe("the document", () => {
  it("is found from top to bottom, before the reading ends", () => {
    const order = found.map(({ at }) => at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.at(-1)).toBeLessThan(1);
    // The reading line starts above the page and ends below it.
    expect(line(0)).toBeLessThan(0);
    expect(line(1)).toBeGreaterThan(1);
  });

  it("fits on the page, and says the same as the text next to it", () => {
    for (const [x, y, w, h] of Object.values(boxes)) {
      expect(x + w).toBeLessThan(PRINT.wide);
      expect(y + h).toBeLessThan(PRINT.high);
    }
    for (const { value, from } of fields) {
      const short = found.find(({ at }) => at === reached(from));
      expect(value.startsWith(short?.say ?? "?"), value).toBe(true);
    }
  });
});

describe("the camera", () => {
  const stations: Station[] = [
    { name: "hello", from: 0, to: 0 },
    { name: "voice", from: 900, to: 2070 },
    { name: "lips", from: 2970, to: 4140 },
    { name: "research", from: 5040, to: 7290 },
    { name: "work", from: 8190, to: 11790, stops: [5, 5, 2, 2, 3] },
    { name: "projects", from: 12690, to: 16590, stops: [1, 1, 1, 1, 1, 1] },
    { name: "tools", from: 17490, to: 17490 },
    { name: "contact", from: 18390, to: 18390 },
  ];
  const end = 18390;

  it("never jumps while the page scrolls", () => {
    for (const [name, screen] of Object.entries(screens)) {
      let last = shotAt(0, stations, screen);
      for (let y = 4; y <= end; y += 4) {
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
      for (let y = 0; y <= end; y += 50)
        for (const lean of [-0.03, 0, 0.03])
          expect(
            lens(shotAt(y, stations, screen), { x: 0, y: lean }).eye[1],
          ).toBeGreaterThan(0.1);
  });

  it("keeps the next frame of light off the text while the robot rests, wherever the pointer is", () => {
    const all: Screen[] = [];
    for (let aspect = 0.95; aspect < 3.6; aspect += 0.05)
      all.push({ ...desk, aspect });
    // On upright screens the robot stands lower the longer the text is.
    for (let aspect = 0.4; aspect < 0.9; aspect += 0.05)
      for (const work of [-0.6, -0.4, -0.2, 0, 0.2])
        all.push({ ...phone, aspect, texts: { ...phone.texts, work } });
    for (const screen of all) {
      const { aspect, tall, texts } = screen;
      const work = take("work", 0, screen);
      const z = between(work, screen) - GATE.behind;
      for (const x of [-1, 0, 1])
        for (const y of [-1, 0, 1]) {
          const lean = { x: x * SWAY.x, y: y * SWAY.y };
          for (const key of ["x", "y"] as const) lean[key] *= SWAY.walking;
          const about = `${aspect.toFixed(2)}, text to ${texts.work}, pointer ${x}, ${y}`;
          const at = seen(
            work,
            aspect,
            tall ? [0, GATE.high, z] : [-GATE.wide / 2, 2.2, z],
            lean,
          );
          if (tall) expect(at?.y ?? 9, about).toBeGreaterThan(1);
          else expect(at?.x ?? -9, about).toBeLessThan(-1);
        }
    }
  });

  it("knows where on the screen something is", () => {
    // The point it looks at is where the shot puts the robot.
    const work = take("work", 0, desk);
    const { look, back, tan } = lens(work);
    expect(seen(work, desk.aspect, look)).toEqual({ x: work.side, y: work.up });
    // At the robot's distance, half of `high` reaches from there to the edge.
    const top = seen({ ...work, pitch: 0 }, 1, [0, look[1] + back * tan, 0]);
    expect(top?.y).toBeCloseTo(work.up + 1);
    expect(seen(work, 1, [0, 1, back + 1])).toBeNull();
  });

  it("knows which section is on screen", () => {
    expect(stationAt(0, stations, 900).name).toBe("hello");
    expect(stationAt(1300, stations, 900).name).toBe("voice");
    expect(stationAt(99999, stations, 900).name).toBe("contact");
  });

  it("lingers with each project in front, however many there are", () => {
    for (const count of [2, 3, 6])
      for (let i = 0; i < count; i++) {
        const stops = new Array(count).fill(1);
        const at = (k: number) => take("projects", k, desk, stops).cover;
        expect(at(i / (count - 1))).toBeCloseTo(i);
        if (i === count - 1) continue;
        // Slow there, but on the move with every step of the scroll.
        const soon = at((i + 0.1) / (count - 1)) - i;
        expect(soon).toBeGreaterThan(0.015);
        expect(soon).toBeLessThan(0.05);
      }
    expect(take("projects", 0, desk).cover).toBe(0);
    expect(take("projects", 0.5, phone, [1, 1, 1]).cover).toBe(0);
  });

  it("stands in each frame of light until everything done there has been told", () => {
    for (const stops of [[1], [5, 5, 2, 2, 3], [1, 4]]) {
      const { from, long } = walkOf(stops);
      const at = (screens: number) => take("work", screens / long, desk, stops);
      let before = 0;
      stops.forEach((things, i) => {
        for (let one = 0; one < things; one++) {
          // A link leads to the first of them. Each one after that gets as much of the scrolling.
          const spot = one ? from[i] + (one + 0.5) * TELL : from[i];
          expect(at(spot).walk).toBe(i);
          expect(Math.floor(at(spot).told)).toBe(before + one);
        }
        before += things;
      });
      expect(at(long).walk).toBeCloseTo(stops.length - 1);
    }
  });

  it("answers every step of the scroll on the walk", () => {
    const stops = [5, 5, 2, 2, 3];
    const { long } = walkOf(stops);
    let last = take("work", 0, desk, stops);
    // A click of a mouse wheel is about a ninth of a screen.
    for (let at = 0.1; at < long; at += 0.1) {
      const now = take("work", at / long, desk, stops);
      expect(now.told).toBeGreaterThan(last.told);
      const told = (now.told - last.told) / (0.1 / TELL);
      const gone = (now.walk - last.walk) / (0.1 / WAY);
      expect(told + gone, `${at.toFixed(1)} screens`).toBeGreaterThan(0.09);
      last = now;
    }
  });
});
