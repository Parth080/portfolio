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
