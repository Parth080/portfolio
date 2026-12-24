/** Runs in a browser: sets up the pictures made by scripts/make-images.ts, with the site's own robot, lights and floor. */
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import {
  dot,
  normalize,
  oneMinus,
  pass,
  positionWorldDirection,
  renderOutput,
  screenUV,
  smoothstep,
  vec4,
} from "three/tsl";
import {
  NeutralToneMapping,
  PerspectiveCamera,
  RenderPipeline,
  Scene,
  WebGPURenderer,
} from "three/webgpu";
import type { FormName } from "../../src/studio/forms";
import { createLight } from "../../src/studio/light";
import type { Asked } from "../../src/studio/pen";
import { createFloor, glow, wall } from "../../src/studio/room";
import {
  ball,
  block,
  hoop,
  Model,
  pill,
  ring,
  rod,
} from "../../src/studio/shapes";
import { ROBOT, type Shot, type ShotName, take } from "../../src/studio/shots";
import { createSkins, type Skin } from "../../src/studio/skins";
import { mouthAt, saying, speech, waveAt } from "../../src/studio/speech";
import { World } from "../../src/studio/world";

type Study = {
  /** Metres from top to bottom, the height looked at, how far down the camera looks, and from which side. */
  view: { high: number; y: number; pitch: number; yaw?: number; x?: number };
  build(model: Model): void;
};
const Q = Math.PI / 2;

/** Placeholder covers: things made of the same paint, metal and light as the robot, but none of its parts. */
export const studies: Record<string, Study> = {
  orbit: {
    view: { high: 4.3, y: 1.42, pitch: 7 },
    build(m) {
      m.add("shell", ball(1.12), { at: [0, 1.5, 0] });
      const turn: [number, number, number] = [1.18, 0.34, 0];
      m.add("light", hoop(1.78, 0.017), { at: [0, 1.5, 0], turn });
      m.add("graphite", hoop(1.62, 0.05), { at: [0, 1.5, 0], turn });
      m.add("steel", ball(0.24), { at: [1.62, 1.86, 0.62] });
    },
  },
  stack: {
    view: { high: 3.9, y: 1.26, pitch: 11, yaw: 0.5 },
    build(m) {
      const layers: [Skin, number, number][] = [
        ["graphite", 0.42, 0],
        ["satin", 0.2, 0.05],
        ["black", 0.5, -0.06],
        ["shell", 0.46, 0.1],
        ["graphite", 0.3, -0.04],
      ];
      let y = 0.02;
      layers.forEach(([skin, high, turn], i) => {
        const wide = 2.5 - i * 0.16;
        m.add(skin, block(wide, high, wide * 0.72, 0.09, 6), {
          at: [turn * 0.8, y + high / 2, 0],
          turn: [0, turn, 0],
        });
        y += high;
        if (i === 2 || i === 0) {
          m.add("light", block(wide - 0.2, 0.05, wide * 0.72 - 0.2, 0.02, 2), {
            at: [turn * 0.8, y + 0.025, 0],
            turn: [0, turn, 0],
          });
          y += 0.05;
        }
      });
    },
  },
  wave: {
    view: { high: 4.2, y: 1.3, pitch: 7, yaw: -0.42 },
    build(m) {
      const heights = [
        0.3, 0.62, 0.44, 1.1, 1.7, 1.24, 2.35, 1.5, 1.9, 0.9, 1.2, 0.5, 0.72,
        0.34,
      ];
      heights.forEach((high, i) => {
        const x = (i - (heights.length - 1) / 2) * 0.37;
        const lead = i === 6;
        m.add(
          lead ? "shell" : i % 2 ? "graphite" : "satin",
          pill(0.125, high),
          {
            at: [x, high / 2 + 0.13, 0],
          },
        );
      });
      m.add("light", hoop(0.142, 0.014), {
        at: [-0.185, 0.6, 0],
        turn: [Q, 0, 0],
      });
      m.add("light", hoop(0.142, 0.014), {
        at: [-0.185, 1.98, 0],
        turn: [Q, 0, 0],
      });
    },
  },
  gates: {
    view: { high: 4.7, y: 1.62, pitch: 4, yaw: 0.2 },
    build(m) {
      for (let i = 0; i < 6; i++) {
        const at: [number, number, number] = [0, 1.78, 1.2 - i * 1.9];
        m.add(i === 2 ? "shell" : "graphite", hoop(1.62, 0.15), { at });
        m.add("light", hoop(1.455, 0.014), { at });
      }
      m.add("steel", ball(0.4), { at: [0.1, 1.78, -1.6] });
    },
  },
  blocks: {
    view: { high: 4.5, y: 0.45, pitch: 33, yaw: 0.62 },
    build(m) {
      for (let i = 0; i < 7; i++)
        for (let k = 0; k < 7; k++) {
          const chosen = i === 3 && k === 4;
          const rise = chosen ? 0.62 : Math.sin(i * 2.4 + k * 1.7) * 0.1 + 0.1;
          const at: [number, number, number] = [
            (i - 3) * 0.82,
            0.36 + rise,
            (k - 3) * 0.82,
          ];
          const skin = chosen
            ? "shell"
            : (i * 3 + k * 5) % 7 === 0
              ? "satin"
              : "black";
          m.add(skin, block(0.74, 0.74, 0.74, 0.1, 5), { at });
          if (chosen)
            m.add("light", block(0.6, 0.08, 0.6, 0.03, 2), {
              at: [at[0], 0.52, at[2]],
            });
        }
    },
  },
  steps: {
    view: { high: 4.4, y: 1.42, pitch: 8, yaw: -0.56 },
    build(m) {
      for (let i = 0; i < 5; i++) {
        const high = 0.42 * (i + 1);
        const x = (i - 2) * 0.84;
        m.add(i % 2 ? "graphite" : "black", block(0.82, high, 1.7, 0.05, 4), {
          at: [x, high / 2, 0],
        });
        m.add("light", block(0.62, 0.018, 0.03, 0.006, 1), {
          at: [x, high + 0.004, 0.72],
        });
      }
      m.add("shell", ball(0.44), { at: [1.68, 2.1 + 0.44, -0.1] });
      m.add("satin", ring(0.2, 0.12, 0.05, 0.012), { at: [1.68, 2.1, -0.1] });
      m.add("steel", rod(0.09, 0.05), { at: [0.84, 1.7, 0.3] });
    },
  },
};

const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const settle = () => new Promise(requestAnimationFrame);

async function study(name: string) {
  const { view, build } = studies[name];
  const renderer = new WebGPURenderer({ canvas, antialias: true });
  await renderer.init();
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const skins = createSkins();
  createLight(renderer, scene, skins, false).power(1);
  glow.value = 1.5;
  scene.backgroundNode = vec4(wall(normalize(positionWorldDirection)), 1);
  const model = new Model();
  build(model);
  scene.add(createFloor(1).mesh, model.build(skins, { lit: 0.85 }));
  const [w, h] = [innerWidth, innerHeight];
  const camera = new PerspectiveCamera(26, w / h, 0.1, 160);
  const back = view.high / 2 / Math.tan((13 * Math.PI) / 180);
  const [pitch, yaw] = [(view.pitch * Math.PI) / 180, view.yaw ?? 0];
  // The wall has its light where z is negative, so the camera stays in front and the things turn.
  scene.children[scene.children.length - 1].rotation.y = -yaw;
  camera.position.set(
    view.x ?? 0,
    view.y + Math.sin(pitch) * back,
    Math.cos(pitch) * back,
  );
  camera.lookAt(view.x ?? 0, view.y, 0);
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(w, h, false);
  const picture = pass(scene, camera).getTextureNode();
  const from = screenUV.sub(0.5);
  const line = new RenderPipeline(renderer);
  line.outputColorTransform = false;
  line.outputNode = renderOutput(
    picture
      .add(bloom(picture, 0.32, 0.75, 0.85))
      .mul(oneMinus(smoothstep(0.3, 1, dot(from, from).mul(2)).mul(0.4))),
  );
  for (let i = 0; i < 4; i++) {
    line.render();
    await settle();
  }
}

type Pose = {
  /** The section whose shot it is, at its end. The robot always stands in the middle. */
  shot: ShotName;
  lit: boolean;
  change?: Partial<Shot>;
  say?: string;
  /** In the middle of the first line of a script, so many seconds after it began. */
  speaks?: { script: "read" | "sync"; at: number };
  unsure?: boolean;
  /** What the strokes of light around it draw, and how many metres they have on each side. */
  draws?: { form: FormName; asked: Asked; room: number };
  wave?: boolean;
  /** How long it has been awake: enough for everything that swings to come to rest, and between two blinks. */
  seconds?: number;
  /** How much of the light on the wall to keep. Without it a picture has no visible edges on the page. */
  wall?: number;
};

/** The robot, as the site shows it in one of its sections. */
async function robot({
  shot,
  lit,
  change,
  say = "",
  speaks,
  unsure,
  draws,
  wave,
  seconds = 2.1,
  wall = 0,
}: Pose) {
  // The signs and the document are printed as soon as the room opens.
  const fonts = await document.fonts.load('600 66px "Mona Sans"');
  if (fonts.length === 0) throw new Error("Mona Sans could not be loaded");
  const world = await World.open(canvas, false, {
    figures: [],
    dates: [],
    font: "Mona Sans",
  });
  const [w, h] = [innerWidth, innerHeight];
  const screen = {
    tall: false,
    aspect: w / h,
    edge: -1,
    column: -1,
    jobs: 0,
    texts: {},
    robot: { high: ROBOT.high, side: 0, up: 0 },
    over: null,
    ring: false,
    walk: false,
  };
  if (draws) {
    // The room next to it is measured from where the text ends.
    const { side, high } = take(shot, 1, screen);
    screen.column = side - (draws.room * 2) / (high * screen.aspect);
    world.drawn = draws.form;
    world.asked = draws.asked;
  }
  world.size(w, h, devicePixelRatio, screen);
  world.power = lit ? 1 : 0;
  world.act.awake = lit ? 1 : 0;
  world.act.look = lit ? { x: -0.1, y: 0 } : null;
  if (wave) world.act.wave(9);
  world.robot.face.screen.show(say);
  world.aim({ ...take(shot, 1, screen), side: 0, up: 0, mark: 0, ...change });
  await world.prepare(true);
  // It glances around and blinks by chance. Here it has to do the same thing every time. Only for these steps:
  // three.js makes the names of its objects with the same function.
  const { random } = Math;
  Math.random = () => 0.5;
  const steps = lit ? Math.round(Math.max(seconds, speaks?.at ?? 0) * 60) : 1;
  if (unsure) world.act.unsure = 1;
  for (let i = 0; i < steps; i++) {
    if (speaks) {
      const { said } = speech.lines[speaks.script][0];
      const at = speaks.at - (steps - 1 - i) / 60;
      const k = at / saying(said).seconds;
      const { track } = world.robot.face;
      track.say(said);
      track.step(at, change?.track ?? take(shot, 1, screen).track);
      world.act.says = mouthAt(said, k);
      world.sound = waveAt(said, k);
    }
    world.step(1 / 60);
  }
  Math.random = random;
  glow.value = lit ? wall : wall * 0.25;
  for (let i = 0; i < 4; i++) {
    // Its lamps are where they were last drawn, so the light that comes from them needs another look.
    world.step(0);
    glow.value = lit ? wall : wall * 0.25;
    world.draw();
    await settle();
  }
}

/** Large words on the left, for the preview that is shown when the site is shared. */
function caption(name: string, line: string) {
  const box = document.createElement("div");
  box.className = "caption";
  for (const word of name.split(" ")) {
    const part = document.createElement("strong");
    part.textContent = word;
    box.append(part);
  }
  const under = document.createElement("span");
  under.textContent = line;
  box.append(under);
  document.body.append(box);
}

Object.assign(window, {
  studies: Object.keys(studies),
  study,
  robot,
  caption,
  ready: true,
});
