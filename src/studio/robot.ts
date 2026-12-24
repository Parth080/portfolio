import { type Group, Object3D } from "three/webgpu";
import { createEye, createMouth, createScreen } from "./face";
import {
  ball,
  band,
  block,
  bulge,
  hoop,
  Model,
  pane,
  pebble,
  pill,
  plate,
  ring,
  rod,
  seam,
  turned,
  type V3,
} from "./shapes";
import type { Skins } from "./skins";
import { createTrack } from "./track";

const Q = Math.PI / 2;

/** Where the recording runs across its face: how wide, how high, and how far up. */
const TRACK = { wide: 1.5, high: 0.375, y: 0.17 };

export type PartName =
  | "torso"
  | "head"
  | "antenna"
  | "voice"
  | "mouth"
  | "screen"
  | "eyeL"
  | "eyeR"
  | "armL"
  | "armR"
  | "legL"
  | "legR";

export type Part = {
  name: PartName;
  /** Lives directly in the scene and is posed every frame. */
  object: Group;
  /** Where it belongs on the finished robot. */
  socket: Object3D;
  /** Where it hovers while the robot is apart, seen from its socket, and how it is turned there. */
  away: V3;
  tilt: V3;
  /** Turns it makes while being screwed in. */
  screw: number;
  data: { lit: number };
};

/** Room between the ground and the hips, and where those are, seen from the middle of the body. */
export const LEG = 0.72;
export const HIP = -0.71;
/** Where the eyes and the mouth sit on the face. */
const EYE = { x: 0.43, y: 0.1 };
const MOUTH = -0.27;
/** How high on the head its sign is plugged in. */
export const SIGN = 0.69;

const HEAD = [2.06, 1.32, 1.34, 4.2] as const;
const TORSO = [1.56, 1.32, 1.14, 3.9] as const;

export function buildRobot(skins: Skins, font: string) {
  const root = new Object3D();
  const body = new Object3D();
  body.position.y = LEG + 0.7;
  root.add(body);
  const neck = new Object3D();
  neck.position.y = 0.72;
  body.add(neck);
  const head = new Object3D();
  head.position.y = 0.7;
  neck.add(head);
  const [face, chest] = [bulge(...HEAD), bulge(...TORSO)];
  const track = createTrack(
    pane(
      TRACK.wide,
      TRACK.high,
      8,
      (x, y) => face(x, y + TRACK.y),
      0.032,
      8,
      64,
    ),
    font,
  );

  const parts: Part[] = [];
  const add = (
    name: PartName,
    parent: Object3D,
    at: V3,
    object: Group,
    data: Part["data"],
    {
      away,
      tilt,
      screw = 0,
    }: Pick<Part, "away" | "tilt"> & Partial<Pick<Part, "screw">>,
  ) => {
    const socket = new Object3D();
    socket.position.set(...at);
    parent.add(socket);
    parts.push({ name, object, socket, data, away, tilt, screw });
    return socket;
  };

  // ---- Torso
  {
    const data = { lit: 0 };
    const m = new Model()
      .add("shell", pebble(...TORSO))
      .add("void", rod(0.4, 0.03), {
        at: [0, 0.08, chest(0, 0.08) - 0.005],
        turn: [Q, 0, 0],
      })
      .add("graphite", ring(0.485, 0.395, 0.05, 0.02), {
        at: [0, 0.08, chest(0.3, 0.08) - 0.012],
        turn: [Q, 0, 0],
      })
      .add("graphite", pebble(1.0, 0.22, 0.74, 3, 18), { at: [0, -0.63, 0] })
      .add("void", seam(TORSO, -0.47), { at: [0, -0.47, 0] })
      // A line of light that says it is on.
      .add("light", pill(0.011, 0.1), {
        at: [0.5, -0.36, chest(0.5, -0.36) + 0.002],
        turn: [0, 0, Q],
      });
    for (const y of [0.66, 0.73, 0.8])
      m.add("rubber", hoop(0.25, 0.046), { at: [0, y, 0], turn: [Q, 0, 0] });
    for (const x of [-1, 1]) {
      m.add("graphite", ring(0.27, 0.16, 0.05, 0.02), {
        at: [0.745 * x, 0.26, 0],
        turn: [0, 0, -Q * x],
      });
      for (const z of [-0.2, -0.1, 0, 0.1, 0.2])
        m.add("void", pebble(0.03, 0.2, 0.034, 3, 6), {
          at: [0.777 * x, -0.2, z],
        });
    }
    add("torso", body, [0, 0, 0], m.build(skins, data), data, {
      away: [0, 0, 0],
      tilt: [0, 0, 0],
    });
  }

  // ---- Head
  {
    const data = { lit: 0 };
    const m = new Model()
      .add("shell", pebble(...HEAD, 56))
      .add("graphite", pane(1.79, 1.09, 4.4, face, 0.01))
      .add("black", pane(1.69, 0.99, 4.4, face, 0.026))
      .add("graphite", pebble(1.0, 0.06, 0.34, 3, 18), { at: [0.24, 0.655, 0] })
      .add("void", pebble(0.84, 0.03, 0.16, 3, 12), { at: [0.24, 0.683, 0] })
      .add("void", seam(HEAD, -0.58), { at: [0, -0.58, 0] });
    for (const x of [-1, 1]) {
      const at: V3 = [0.985 * x, 0, 0];
      const turn: V3 = [0, 0, -Q * x];
      m.add("graphite", ring(0.35, 0.2, 0.09, 0.03), { at, turn });
      m.add(
        "satin",
        turned(
          [
            [0, 0.13],
            [0.12, 0.13],
            [0.24, 0.115],
            [0.27, 0.05],
            [0.27, 0],
          ],
          0.02,
        ),
        { at, turn },
      );
      m.add("light", hoop(0.3, 0.0085), {
        at: [1.076 * x, 0, 0],
        turn: [0, Q, 0],
      });
    }
    const object = m.build(skins, data);
    track.mesh.position.y = TRACK.y;
    object.add(track.mesh);
    add("head", head, [0, 0, 0], object, data, {
      away: [0, 0.62, 0],
      tilt: [0.06, 0, 0],
    });
  }

  // ---- Antenna
  const antennaTip = new Object3D();
  {
    const data = { lit: 0 };
    const base = new Model()
      .add(
        "graphite",
        turned(
          [
            [0, 0.1],
            [0.05, 0.1],
            [0.105, 0],
            [0, 0],
          ],
          0.015,
        ),
      )
      .build(skins, data);
    antennaTip.add(
      new Model()
        .add("steel", rod(0.013, 0.46, 0.01, 16), { at: [0, 0.3, 0] })
        .add("light", ball(0.052), { at: [0, 0.55, 0] })
        .build(skins, data),
    );
    base.add(antennaTip);
    add("antenna", head, [-0.6, 0.64, 0], base, data, {
      away: [-0.5, 0.45, 0],
      tilt: [0, 0, 0.35],
    });
  }

  // ---- Voice: the speaker in the chest
  const membrane = new Object3D();
  {
    const data = { lit: 0 };
    const object = new Model()
      .add("satin", ring(0.425, 0.34, 0.13, 0.022), { turn: [Q, 0, 0] })
      .add("light", hoop(0.334, 0.011), { at: [0, 0, 0.112] })
      .add("graphite", rod(0.35, 0.02), { at: [0, 0, 0.01], turn: [Q, 0, 0] })
      .build(skins, data);
    membrane.add(
      new Model()
        .add("rubber", hoop(0.278, 0.036), { at: [0, 0, 0.07] })
        .add(
          "graphite",
          turned(
            [
              [0.09, 0.0],
              [0.115, 0.012],
              [0.262, 0.082],
              [0.262, 0.05],
              [0.1, -0.02],
              [0.09, 0.0],
            ],
            0.003,
          ),
          { turn: [Q, 0, 0] },
        )
        .add("steel", ball(0.15), { at: [0, 0, 0.012], size: [1, 1, 0.52] })
        .build(skins, data),
    );
    object.add(membrane);
    add("voice", body, [0, 0.08, chest(0, 0.08) - 0.055], object, data, {
      away: [0.1, -0.12, 1.35],
      tilt: [-0.2, 0.5, 0],
      screw: 0.5,
    });
  }

  // ---- Mouth: a pill of black glass with a line of light
  const mouth = createMouth();
  {
    const data = { lit: 0 };
    const object = new Model()
      .add("satin", plate(0.76, 0.3, 0.15, 0.055, 0.016))
      .add("black", plate(0.725, 0.265, 0.132, 0.02, 0.008), {
        at: [0, 0, 0.044],
      })
      .build(skins, data);
    mouth.mesh.position.z = 0.0665;
    object.add(mouth.mesh);
    add("mouth", head, [0, MOUTH, face(0, MOUTH) - 0.012], object, data, {
      away: [0.15, -0.3, 1.35],
      tilt: [0.35, -0.45, 0.12],
    });
  }

  // ---- Screen: plugs into the slot on top
  const screen = createScreen(font);
  let sign: Object3D;
  {
    const data = { lit: 0 };
    const object = new Model()
      .add("graphite", block(0.7, 0.16, 0.09, 0.03, 3), { at: [0, -0.02, 0] })
      .add("satin", plate(1.2, 0.5, 0.13, 0.1, 0.022), { at: [0, 0.3, -0.05] })
      .add("black", plate(1.14, 0.44, 0.105, 0.02, 0.008), {
        at: [0, 0.3, 0.038],
      })
      .build(skins, data);
    screen.mesh.position.set(0, 0.3, 0.0605);
    object.add(screen.mesh);
    sign = add("screen", head, [0.24, SIGN, 0], object, data, {
      away: [0.35, 0.75, 0.3],
      tilt: [0.12, -0.55, -0.2],
    });
  }

  // ---- Eyes
  const eyes = (["eyeL", "eyeR"] as const).map((name) => {
    const side = name === "eyeL" ? -1 : 1;
    const data = { lit: 0 };
    const object = new Model()
      .add("satin", ring(0.248, 0.2, 0.095, 0.018), { turn: [Q, 0, 0] })
      .add("void", rod(0.205, 0.03), { at: [0, 0, 0.03], turn: [Q, 0, 0] })
      .build(skins, data);
    const eye = createEye();
    eye.mesh.position.z = 0.054;
    object.add(
      eye.mesh,
      new Model()
        .add(
          "glass",
          turned(
            [
              [0, 0.165],
              [0.06, 0.16],
              [0.12, 0.142],
              [0.17, 0.11],
              [0.2, 0.074],
            ],
            0.001,
          ),
          { turn: [Q, 0, 0] },
        )
        .build(skins, data),
    );
    const at: V3 = [EYE.x * side, EYE.y, face(EYE.x, EYE.y) - 0.012];
    add(name, head, at, object, data, {
      // Both to the right of the head, clear of the text.
      away: side < 0 ? [1.95, -0.42, 0.55] : [1.05, 0.28, 0.6],
      tilt: [-0.25, -0.35, 0],
      screw: 1.1,
    });
    return eye;
  });

  // ---- Arms
  const arms = ([-1, 1] as const).map((side) => {
    const data = { lit: 0 };
    const object = new Model()
      .add("graphite", ball(0.17), { at: [0.08 * side, 0, 0] })
      .add("shell", pebble(0.33, 0.56, 0.34, 2.7, 26), {
        at: [0.17 * side, -0.27, 0],
      })
      .add("graphite", ball(0.135), { at: [0.17 * side, -0.56, 0] })
      .build(skins, data);
    const elbow = new Object3D();
    elbow.position.set(0.17 * side, -0.56, 0);
    elbow.add(
      new Model()
        .add(
          "shell",
          turned(
            [
              [0, -0.5],
              [0.2, -0.5],
              [0.196, -0.3],
              [0.15, -0.08],
              [0.08, -0.03],
              [0, -0.03],
            ],
            0.045,
          ),
        )
        .add("satin", ring(0.207, 0.12, 0.05, 0.015), { at: [0, -0.545, 0] })
        .add("graphite", rod(0.115, 0.14), { at: [0, -0.59, 0] })
        .build(skins, data),
    );
    object.add(elbow);
    const claws = [-1, 1].map((half) => {
      const claw = new Object3D();
      claw.position.set(0, -0.64, 0);
      const from = half > 0 ? -Q * 0.82 : Q * 0.72;
      claw.add(
        new Model()
          .add(
            "graphite",
            band(0.115, 0.205, from, from + Math.PI * 0.78, 0.19),
            {
              at: [0, -0.165, -0.095],
            },
          )
          .build(skins, data),
      );
      elbow.add(claw);
      return claw;
    });
    const socket = add(
      side < 0 ? "armL" : "armR",
      body,
      [0.79 * side, 0.26, 0],
      object,
      data,
      // Both wait on the same side, clear of the figures and the text.
      side < 0
        ? { away: [3.9, 0.3, -1.6], tilt: [0.2, 0.4, 0.4] }
        : { away: [0.66, -0.06, 0.1], tilt: [-0.1, 0.2, 0.28] },
    );
    return { side, shoulder: socket, elbow, claws };
  });

  // ---- Legs
  const legs = ([-1, 1] as const).map((side) => {
    const data = { lit: 0 };
    const m = new Model()
      .add("graphite", ball(0.17))
      .add("graphite", rod(0.13, 0.26), { at: [0, -0.2, 0] })
      .add("satin", ring(0.2, 0.11, 0.06, 0.018), { at: [0, -0.36, 0] })
      .add("shell", pebble(0.6, 0.38, 0.92, 3, 34), { at: [0, -0.53, 0.1] })
      .add("graphite", pebble(0.64, 0.13, 0.98, 3.4, 26), {
        at: [0, -0.65, 0.1],
      });
    const hip = add(
      side < 0 ? "legL" : "legR",
      body,
      [0.37 * side, HIP, 0],
      m.build(skins, data),
      data,
      { away: [0.2 * side, -0.5, 0.1], tilt: [0.15, 0.3 * side, 0.1 * side] },
    );
    return { side, hip };
  });

  return {
    root,
    body,
    neck,
    head,
    sign,
    parts,
    joints: { antennaTip, membrane, arms, legs },
    face: { eyes, mouth, screen, track },
  };
}
export type Robot = ReturnType<typeof buildRobot>;
