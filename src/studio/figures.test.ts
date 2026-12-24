import { PerspectiveCamera } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { Figures } from "./figures";
import { lens, MARKS, type Screen, SWAY, take } from "./shots";

const screens: Record<string, Screen> = {
  "a laptop": {
    tall: false,
    aspect: 1.6,
    edge: -0.89,
    column: -0.11,
    jobs: -0.01,
    texts: { voice: -0.4, lips: 0, page: -0.1, research: -0.1, run: 0 },
    robot: { high: 5.4, side: 0.44, up: 0 },
    over: 0.4,
    ring: true,
    walk: true,
  },
  "a small window": {
    tall: false,
    aspect: 4 / 3,
    edge: -0.89,
    column: -0.05,
    jobs: -0.01,
    texts: { voice: -0.35, lips: 0.1, page: 0, research: 0, run: 0.1 },
    robot: { high: 5.8, side: 0.44, up: 0 },
    over: 0.4,
    ring: true,
    walk: true,
  },
};

/** Where the figure of every scene starts on the screen, -1 to 1, with the camera leaning `x` to the side. */
function starts(screen: Screen, x: number) {
  const figures = new Figures(MARKS.map(() => "35%"));
  const { aspect, edge } = screen;
  return MARKS.map(({ shot: name, wide }, i) => {
    const shot = take(name, 1, screen);
    const at = { aspect, edge, side: shot.side };
    const still = lens(shot);
    figures.place(i, wide, {
      ...still,
      ...at,
      y: still.look[1],
      up: shot.up,
      text: screen.texts[name] ?? 0,
    });
    const view = lens(shot, { x, y: 0 });
    figures.all[i].group.visible = true;
    figures.align({ ...view, ...at, y: view.look[1], lean: x });
    // The same camera as in World.aim.
    const camera = new PerspectiveCamera(shot.fov, aspect);
    camera.position.set(...view.eye);
    camera.lookAt(...view.look);
    const [w, h] = [1000 * aspect, 1000];
    camera.setViewOffset(w, h, (-shot.side * w) / 2, (shot.up * h) / 2, w, h);
    camera.updateMatrixWorld();
    return (figures.placed(camera, w, h)[i].left / w) * 2 - 1;
  });
}

describe.each(Object.entries(screens))(
  "the giant figures on %s",
  (_, screen) => {
    it("start where the text starts", () => {
      for (const x of starts(screen, 0)) expect(x).toBeCloseTo(screen.edge, 3);
    });

    it("follow the pointer, but never out of the window", () => {
      const margin = 1 + screen.edge;
      const [left, still, right] = [-SWAY.x, 0, SWAY.x].map((x) =>
        starts(screen, x),
      );
      left.forEach((x, i) => {
        expect(x).toBeLessThan(still[i] - margin * 0.2);
        expect(right[i]).toBeGreaterThan(still[i] + margin * 0.2);
        expect(x).toBeGreaterThan(-1 + margin * 0.39);
      });
    });
  },
);

describe("figures that take turns in one place", () => {
  /** How much of the fronts of all signs can be seen, and which way they are turned. */
  const shown = (figures: Figures) =>
    figures.all.map((figure) => {
      const { signs } = figure as unknown as {
        signs: { on: { value: number }; mesh: { rotation: { x: number } } }[];
      };
      return signs.map(({ on, mesh }) => ({
        seen: on.value * Math.cos(mesh.rotation.x),
        turned: mesh.rotation.x,
      }));
    });
  const run = (figures: Figures, seconds: number, each = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      figures.step(1 / 60);
      each();
    }
  };
  const texts = ["89%", "<1%", "48%"];

  it("turn over into each other, so the place is never empty", () => {
    for (const [from, to] of [
      [0, 1],
      [1, 0],
    ]) {
      const figures = new Figures(texts, [0, 0, 0]);
      const lit = (at: number) => texts.map((_, i) => Number(i === at));
      figures.light(lit(from));
      run(figures, 1);
      expect(figures.all.map(({ power }) => power)).toEqual(lit(from));
      figures.light(lit(to));
      run(figures, 0.8, () => {
        figures.light(lit(to));
        const all = shown(figures).flat();
        expect(Math.max(...all.map(({ seen }) => seen))).toBeGreaterThan(0.45);
        // The light it throws on the floor doesn't flicker meanwhile.
        expect(Math.max(...figures.all.map(({ shine }) => shine))).toBe(1);
      });
      expect(figures.all.map(({ power }) => power)).toEqual(lit(to));
      for (const { turned } of shown(figures)[to])
        expect(turned).toBeCloseTo(0);
    }
  });

  it("keep up when the page rushes past several of them", () => {
    const figures = new Figures(texts, [0, 0, 0]);
    figures.light([1, 0, 0]);
    run(figures, 1);
    figures.light([0, 1, 0]);
    run(figures, 0.1, () => figures.light([0, 1, 0]));
    run(figures, 1.5, () => figures.light([0, 0, 1]));
    expect(figures.all.map(({ power }) => power)).toEqual([0, 0, 1]);
  });

  it("just light up where nothing has been there before", () => {
    const figures = new Figures(texts, [0, 0, 0]);
    figures.light([0, 0, 1]);
    run(figures, 1);
    expect(figures.all.map(({ power }) => power)).toEqual([0, 0, 1]);
  });

  it("never stand in each other, whatever order they come in", () => {
    // The first two share a place, the last one has its own.
    const figures = new Figures(texts, [0, 0, 1]);
    const order = [0, 1, 0, 2, 1, 2, 0, 1, 2, 0];
    for (const hurry of [0.05, 0.12, 0.3, 0.7])
      for (const at of order) {
        const goals = texts.map((_, i) => Number(i === at));
        run(figures, hurry, () => {
          figures.light(goals);
          // While one turns over into another, no sign of the old one is left where the new one comes up.
          const all = shown(figures).map((signs) => signs.map((s) => s.seen));
          const seen = all.map((signs) => Math.max(...signs) > 0.02);
          expect(Number(seen[0] || seen[1]) + Number(seen[2])).toBeLessThan(2);
          if (!seen[0] || !seen[1]) return;
          const [a, b] = all;
          const first = (s: number[]) => s.findIndex((v) => v > 0);
          const last = (s: number[]) => s.findLastIndex((v) => v > 0);
          expect(last(a) < first(b) || last(b) < first(a)).toBe(true);
        });
      }
  });

  it("are gone at once where the page has no room for them", () => {
    const figures = new Figures(texts, [0, 0, 0]);
    figures.light([1, 0, 0]);
    run(figures, 1);
    figures.light([1, 0, 0], [0, 0, 0]);
    figures.step(1 / 60);
    expect(figures.all.map(({ power }) => power)).toEqual([0, 0, 0]);
    figures.light([1, 0, 0]);
    figures.step(1 / 60);
    expect(figures.all[0].power).toBe(1);
  });
});
