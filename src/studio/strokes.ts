import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import { dials } from "./dial";
import { type FormName, forms, tunnel } from "./forms";
import { type Asked, MOST, Pen, REACH, SIZE, wrap } from "./pen";
import { ease } from "./shots";
import { LAMP, ORANGE } from "./skins";

/** Seconds a stroke flies from one drawing to the next, and how much later the last one leaves. */
const FLIGHT = 0.75;
const LATE = 0.4;
/** Orange looks darker than white, so it shines a little brighter. */
const WARMER = 1.5;

/** No stroke is thinner than this, in pixels. Small screens show the room from far away. */
const THIN = 1.6;

/** What is drawn: one of the drawings, or the tunnel between two stops of the walk. */
export type Drawn = FormName | "tunnel";
/** How it is drawn right now. */
export type Moment = {
  /** How much of it all there is to see, from 0 to 1. */
  power: number;
  /** How far the scrolling has turned it, in radians. */
  spin: number;
  /** How many metres the robot has walked. */
  way: number;
  /** How many metres there are next to the robot, up to the text or the edge of the screen. */
  room: number;
  /** The size of a pixel in metres. */
  fine: number;
  /** What the robot was asked. */
  asked: Asked;
};

/** How much wider or narrower than drawn it all gets, to fill the room there is. */
export const fill = (room: number) =>
  Math.min(1.2, Math.max(0.75, room / REACH));
const isDial = (what: Drawn | null) => what !== null && what in dials;

/** From this far away, in metres, strokes come straight. Those close to the robot fly around it. */
const [NEAR, FAR] = [2.7, 3.8];

/** Where the middle of a stroke is, and what it looks like. */
type Pose = {
  x: number;
  y: number;
  z: number;
  /** From its middle to its end. */
  half: [x: number, y: number, z: number];
  thick: number;
  lit: number;
  hot: number;
};
const still = (): Pose => ({
  x: 0,
  y: 0.02,
  z: 0,
  half: [0, 0, 0],
  thick: 0.02,
  lit: 0,
  hot: 0,
});

/**
 * Strokes of light around the robot that draw what I research and what I built. There is always the same number of
 * them: what is left of one drawing flies off and becomes the next.
 */
export class Strokes {
  readonly mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
    MOST,
  );
  /** How wide the robot's mouth is open, from 0 to 1, where the drawing is about its voice. */
  loud = 0;
  private pen = new Pen();
  private now = Array.from({ length: MOST }, still);
  private left = Array.from({ length: MOST }, still);
  private goal = still();
  private drawn: Drawn | null = null;
  /** From one topic to the next every light stays in its place on the ring, and only what it shows changes. */
  private stays = false;
  private t = 0;
  private thin = 0;
  private wide = 1;
  /** Which stroke of the drawing each one becomes. */
  private shift = 0;
  private colors = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private white = new Color(LAMP);
  private orange = new Color(ORANGE).multiplyScalar(WARMER);

  constructor() {
    const { mesh, colors } = this;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    colors.setUsage(DynamicDrawUsage);
    mesh.instanceColor = colors;
    mesh.frustumCulled = false;
    // Before the first drawing they wait in a circle on the floor.
    this.now.forEach((pose, i) => {
      const angle = (i / MOST) * Math.PI * 2;
      [pose.x, pose.z] = [Math.sin(angle) * 2.4, Math.cos(angle) * 2.4];
    });
  }

  step(
    dt: number,
    what: Drawn,
    { power, spin, way, room, fine, asked }: Moment,
  ) {
    this.mesh.visible = power > 0.004;
    this.loud = 0;
    if (!this.mesh.visible) {
      this.drawn = null;
      return;
    }
    const { pen, now, left } = this;
    this.t += dt;
    this.thin = fine * THIN;
    this.wide = fill(room);
    const fresh = what !== this.drawn;
    if (fresh) {
      this.t = 0;
      this.stays = isDial(this.drawn) && isDial(what);
      this.drawn = what;
      for (let i = 0; i < MOST; i++)
        Object.assign(left[i], now[i], { half: [...now[i].half] });
    }
    if (what === "tunnel") tunnel(pen, way);
    else forms[what](pen, this.t, spin, asked);
    if (fresh && !this.stays) this.shift = this.closest();
    this.loud = pen.loud;
    for (let i = 0; i < MOST; i++) {
      this.read(i, this.goal);
      this.fly(left[i], this.goal, now[i], this.along(i));
      this.write(i, now[i], power);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.colors.needsUpdate = true;
  }

  /** How far stroke `i` has come on its flight. They leave one after the other, in no order one could see. */
  private along(i: number) {
    const late = ((i * 0.618034) % 1) * LATE;
    return ease(Math.min(1, Math.max(0, (this.t - late) / FLIGHT)));
  }

  /** Where stroke `i` belongs in the drawing. Where there are more than needed, the others hide in the same place. */
  private read(i: number, into: Pose) {
    const { ink, count } = this.pen;
    const at = (i + this.shift) % MOST;
    const one = Math.floor((at * count) / MOST);
    const first = Math.ceil((one * MOST) / count) === at;
    const [ax, ay, az, bx, by, bz, thick, lit, hot] = ink.subarray(
      one * SIZE,
      (one + 1) * SIZE,
    );
    const half = this.drawn === "tunnel" ? 0.5 : this.wide / 2;
    [into.x, into.y, into.z] = [
      (ax + bx) * half,
      (ay + by) / 2,
      (az + bz) * half,
    ];
    into.half = [(bx - ax) * half, (by - ay) / 2, (bz - az) * half];
    into.thick = thick;
    into.lit = first ? lit : 0;
    into.hot = hot;
  }

  /** Turns the numbering so that most strokes find their next place close by. Often that is where they are already. */
  private closest() {
    const { goal, left, shift } = this;
    let [best, least] = [shift, Number.POSITIVE_INFINITY];
    for (let step = 0; step < 32; step++) {
      this.shift = (shift + Math.round((step / 32) * MOST)) % MOST;
      let far = 0;
      for (let i = 0; i < MOST; i += 5) {
        this.read(i, goal);
        const { x, y, z } = left[i];
        far += (goal.x - x) ** 2 + (goal.y - y) ** 2 + (goal.z - z) ** 2;
      }
      if (far < least) [best, least] = [this.shift, far];
    }
    return best;
  }

  private fly(from: Pose, to: Pose, into: Pose, k: number) {
    const mix = (a: number, b: number) => a + (b - a) * k;
    into.y = mix(from.y, to.y);
    into.thick = mix(from.thick, to.thick);
    into.lit = mix(from.lit, to.lit);
    into.hot = mix(from.hot, to.hot);
    if (this.stays) {
      [into.x, into.z] = [to.x, to.z];
      into.half = [to.half[0], mix(from.half[1], to.half[1]), to.half[2]];
      return;
    }
    // On the way it goes a little further out, and gets shorter.
    const up = Math.sin(k * Math.PI);
    const short = 1 - up * 0.55;
    const [r0, r1] = [Math.hypot(from.x, from.z), Math.hypot(to.x, to.z)];
    const start = Math.atan2(from.x, from.z);
    const angle = start + wrap(Math.atan2(to.x, to.z) - start) * k;
    const r = mix(r0, r1) + up * 0.22;
    const c = Math.max(r0, r1);
    const straight = Math.min(1, Math.max(0, (c - NEAR) / (FAR - NEAR)));
    const bend = 1 - straight;
    into.x = Math.sin(angle) * r * bend + mix(from.x, to.x) * straight;
    into.z = Math.cos(angle) * r * bend + mix(from.z, to.z) * straight;
    into.half[0] = mix(from.half[0], to.half[0]) * short;
    into.half[1] = mix(from.half[1], to.half[1]) * short;
    into.half[2] = mix(from.half[2], to.half[2]) * short;
  }

  private write(i: number, pose: Pose, power: number) {
    const { x, y, z, half, lit, hot } = pose;
    const thick = Math.max(pose.thick, this.thin);
    const [hx, hy, hz] = half;
    const long = Math.hypot(hx, hy, hz) || 1e-6;
    const [dx, dy, dz] = [hx / long, hy / long, hz / long];
    // Two directions across it. Which ones doesn't matter, as long as they are at right angles.
    const flat = Math.hypot(dx, dz);
    const [px, pz] = flat > 0.01 ? [dz / flat, -dx / flat] : [1, 0];
    const [qx, qy, qz] = [dy * pz, dz * px - dx * pz, -dy * px];
    const to = this.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    to[o] = px * thick;
    to[o + 1] = 0;
    to[o + 2] = pz * thick;
    to[o + 4] = hx * 2;
    to[o + 5] = hy * 2;
    to[o + 6] = hz * 2;
    to[o + 8] = qx * thick;
    to[o + 9] = qy * thick;
    to[o + 10] = qz * thick;
    to[o + 12] = x;
    to[o + 13] = y;
    to[o + 14] = z;
    to[o + 15] = 1;
    // Further away is darker, and the robot's face stays clear.
    const depth = 0.62 + 0.38 * Math.min(1, Math.max(-1, z / 2.2));
    const face =
      z > 0 && y > 1.85 && y < 3.5 ? Math.max(0, 1 - Math.abs(x) / 1.15) : 0;
    const shine = lit * power * depth * (1 - Math.min(1, face * 2.2) * 0.9);
    const { white, orange, colors } = this;
    const color = colors.array as Float32Array;
    color[i * 3] = (white.r + (orange.r - white.r) * hot) * shine;
    color[i * 3 + 1] = (white.g + (orange.g - white.g) * hot) * shine;
    color[i * 3 + 2] = (white.b + (orange.b - white.b) * hot) * shine;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
    this.mesh.dispose();
  }
}
