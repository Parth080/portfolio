import {
  float,
  mix,
  positionLocal,
  positionWorld,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import {
  type BufferGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  type PerspectiveCamera,
  Vector3,
} from "three/webgpu";
import digits from "./digits.json";
import { extrude, outlines } from "./shapes";
import { hanging, SWAY } from "./shots";

/** How a figure stands in the picture: how much room it has, and how far behind the robot it is. */
export type Stand = {
  /** Hangs in the air, right under the text. Otherwise it stands on the floor. Both start where the text starts. */
  hangs?: boolean;
  /** The most it may take of the picture's width, and of its height. */
  wide: number;
  high: number;
  far: number;
  /** Ends before the robot, which reaches this many metres to the side. */
  beside?: number;
};
/** Where the upper left corner of a figure is on the page, in pixels, and how brightly it is lit. */
export type Mark = { left: number; top: number; power: number };
/** The closest a figure may stand behind the robot, and the lowest its foot may be in the picture, -1 to 1. */
const NEAREST = 1.6;
const LOWEST = -0.86;
/** How much of the margin beside the text a figure may use up when the camera leans. */
const MARGIN = 0.6;

type Glyph = keyof typeof digits;
const CAP = 729;
/** How thick the signs are, compared to their height. */
const DEPTH = 0.2;
const isGlyph = (c: string): c is Glyph => c in digits;
/**
 * Where one figure takes the place of another, the signs turn over one after the other, like those of a departure
 * board. How many seconds one needs to turn away and the next to turn up, and how much later each one starts.
 */
const AWAY = 0.15;
const UP = 0.3;
const LATE = 0.045;
const clamp = (v: number, least = 0, most = 1) =>
  Math.min(most, Math.max(least, v));

type Sign = { on: { value: number }; mesh: Mesh };
/** One figure as a row of solid signs that light up one after the other. */
class Figure {
  readonly group = new Group();
  readonly wide: number;
  private signs: Sign[];
  /** 0 is off, 1 fully lit. `goal` follows the page, `lit` follows the clock. */
  goal = 0;
  lit = 0;
  /** 0 to 1: how much of it the page has room for right now. It counts at once, so no text ever runs into it. */
  free = 1;
  /** While it turns over: for how long it has, whether it is on its way out, and 1 where the page moves up. */
  private turn: { t: number; leaves: boolean; way: number } | null = null;

  constructor(text: string, solids: Map<string, BufferGeometry>) {
    let x = 0;
    const glyphs = [...text].filter(isGlyph);
    this.signs = glyphs.map((c, i) => {
      // Narrow signs sit closer together than running text does.
      const at = x;
      x += digits[c].width / CAP - (i < glyphs.length - 1 ? 0.035 : 0);
      const on = uniform(0);
      const mesh = new Mesh(solids.get(c), sign(on));
      mesh.position.x = at;
      this.group.add(mesh);
      return { on, mesh };
    });
    // From where the first sign starts to where the last one ends, without the air around them.
    const box = (c: string) => solids.get(c)?.boundingBox;
    const start = box(glyphs[0])?.min.x ?? 0;
    const last = glyphs[glyphs.length - 1];
    const end = x - digits[last].width / CAP + (box(last)?.max.x ?? 0);
    this.wide = end - start;
    for (const { mesh } of this.signs) mesh.position.x -= start + this.wide / 2;
    this.group.visible = false;
  }

  /** Turns up in the place of another figure, or makes way for one. */
  flip(way: number, leaves: boolean) {
    this.turn = { t: 0, leaves, way };
    this.lit = leaves ? 0 : 1;
  }

  step(dt: number) {
    const { turn, free } = this;
    if (turn) {
      turn.t += dt;
      this.signs.forEach((sign, i) => {
        const begun = turn.t - i * LATE;
        const k = clamp(
          turn.leaves ? begun / AWAY : (begun - AWAY - LATE) / UP,
        );
        const over = turn.leaves ? -(k ** 3) : (1 - k) ** 3;
        // Edge on nobody sees that it is another one.
        const on = turn.leaves ? k < 1 : k > 0;
        this.set(sign, on ? free : 0, (turn.way * over * Math.PI) / 2);
      });
      this.group.visible = free > 0;
      if (turn.t > AWAY + UP + LATE * (this.signs.length + 1)) this.turn = null;
      return;
    }
    const way = this.goal > this.lit ? dt / 0.9 : dt / 0.2;
    this.lit += clamp(this.goal - this.lit, -way, way);
    if (!free) this.lit = Math.min(this.lit, this.goal);
    this.group.visible = this.lit * free > 0.001;
    this.signs.forEach((sign, i) => {
      const late = (i / this.signs.length) * 0.45;
      const k = clamp((this.lit - late) / 0.55);
      // Tubes catch in two goes.
      const flash = k < 0.3 ? k * 1.6 : k < 0.42 ? 0.16 : (k - 0.42) / 0.58;
      this.set(sign, Math.min(1, flash) * free);
    });
  }
  private set({ on, mesh }: Sign, lit: number, angle = 0) {
    on.value = lit;
    // Even in the dark it would cover what is behind it.
    mesh.visible = lit > 0;
    tip(mesh, angle);
  }
  /** How much of it can be read, from 0 to 1. */
  get power() {
    const { turn, free } = this;
    if (turn?.leaves) return (1 - clamp(turn.t / AWAY)) * free;
    if (turn) return clamp((turn.t - AWAY - LATE) / UP) * free;
    return (
      this.signs.reduce((sum, { on }) => sum + on.value, 0) / this.signs.length
    );
  }
  /** How much light it gives. That stays the same while one takes over from another. */
  get shine() {
    return this.turn ? this.free : this.power;
  }
  get turns() {
    return this.turn !== null;
  }
  /** Stops turning over. From here on it only lights up or goes out. */
  settle() {
    if (this.turn) this.lit = this.free && this.power / this.free;
    this.turn = null;
  }
  dispose() {
    for (const { mesh } of this.signs)
      (mesh.material as MeshBasicNodeMaterial).dispose();
  }
}

/** Turns a sign around the level line through its middle. */
function tip({ position, rotation }: Mesh, angle: number) {
  const [s, c] = [Math.sin(angle), Math.cos(angle)];
  const [y, z] = [0.5, DEPTH / 2];
  rotation.x = angle;
  position.y = y - y * c + z * s;
  position.z = z - y * s - z * c;
}

/** The front is the light, the sides only catch some of it. */
function sign(on: ReturnType<typeof uniform<"float", number>>) {
  const material = new MeshBasicNodeMaterial({ transparent: true });
  const front = smoothstep(DEPTH - 0.018, DEPTH - 0.004, positionLocal.z);
  const high = positionLocal.y.clamp(0, 1);
  const face = mix(vec3(0.7, 0.8, 1), vec3(1, 0.98, 0.94), high).mul(
    mix(float(0.62), float(1.5), high.pow(1.4)),
  );
  const side = vec3(0.05, 0.065, 0.1).mul(positionLocal.z.mul(4).clamp(0.1, 1));
  material.colorNode = mix(side, face, front).mul(on);
  // Gone into the dark where it meets the floor, so it never looks cut off.
  material.opacityNode = smoothstep(0, 0.04, on).mul(
    smoothstep(-0.02, 0.02, positionWorld.y),
  );
  return material;
}

/** What came of the work, in letters taller than the robot. */
export class Figures {
  readonly group = new Group();
  readonly all: Figure[];
  private solids = new Map<string, BufferGeometry>();
  /** The one that can be seen, or -1. There is never a second one, however quickly the page moves. */
  private now = -1;

  /** Those with the same number in `places` take turns in one place. */
  constructor(
    texts: readonly string[],
    private places: readonly number[] = texts.map((_, i) => i),
  ) {
    for (const c of new Set(texts.join(""))) {
      if (!isGlyph(c)) continue;
      const solid = extrude(outlines(digits[c].path, 1 / CAP), DEPTH, 0.018, 9);
      solid.computeBoundingBox();
      this.solids.set(c, solid);
    }
    this.all = texts.map((text) => new Figure(text, this.solids));
    for (const { group } of this.all) this.group.add(group);
  }

  /** How brightly each is to be lit, for all but one of them 0, and how much of each the page has room for. */
  light(goals: readonly number[], free?: readonly number[]) {
    this.all.forEach((figure, i) => {
      figure.goal = goals[i];
      figure.free = free?.[i] ?? 1;
    });
  }

  step(dt: number) {
    const { all, places, now } = this;
    const next = all.findIndex(({ goal }) => goal > 0);
    if (next !== now) {
      const here = next >= 0 && now >= 0 && places[next] === places[now];
      const shown = all[now];
      // Those the page has rushed past in the meantime are left out.
      if (all.some(({ turns }) => turns)) {
        if (!here) for (const one of all) one.settle();
      } else if (here && shown.lit >= 0.5) {
        const way = Math.sign(next - now);
        shown.flip(way, true);
        all[next].flip(way, false);
        this.now = next;
      } else if (!shown?.lit) this.now = next;
    }
    all.forEach((one, i) => {
      if (i !== this.now || i !== next) one.goal = 0;
      one.step(dt);
    });
  }

  /**
   * Puts a figure where it looks right from a camera at height `y`, `back` from the robot, pitched down by `pitch`.
   * Where the text above leaves too little room it comes closer, because the floor is lower in the picture there.
   */
  place(
    i: number,
    stand: Stand,
    at: {
      y: number;
      pitch: number;
      back: number;
      tan: number;
      aspect: number;
      side: number;
      up: number;
      /** Where the text starts and where it ends below, -1 to 1. */
      edge: number;
      text: number;
    },
  ) {
    const { group, wide } = this.all[i];
    const [s, c] = [Math.sin(at.pitch), Math.cos(at.pitch)];
    const eye = { y: at.y + s * at.back, z: c * at.back };
    /** Where the floor is in the picture, that far behind the robot. */
    const floor = (far: number) => {
      const q = eye.y / (eye.z + far);
      return at.up + (s - q * c) / (c + q * s) / at.tan;
    };
    const share = stand.beside
      ? (at.side - at.edge) / 2 -
        stand.beside / (at.back * at.tan * 2 * at.aspect) +
        0.012
      : 1;
    let { far } = stand;
    let [size, foot, fits] = [1, 0, false];
    // How far away it is depends on its size and the other way round, so this closes in on both.
    for (let round = 0; round < 60; round++) {
      if (round % 4 === 0 && round > 0) {
        const closer = far - 0.4;
        if (fits || closer < NEAREST || floor(closer) < LOWEST) break;
        far = closer;
      }
      const z = eye.z + far - DEPTH * size;
      /** The height that is seen at `v` on the screen, that far away. */
      const height = (v: number) => {
        const t = (v - at.up) * at.tan;
        return eye.y + (z * (t * c - s)) / (c + t * s);
      };
      /** Half of what the picture shows at the middle of the figure. */
      const half = (z * c + (eye.y - foot - size / 2) * s) * at.tan;
      const top = height(at.text);
      const wish = Math.min(
        (stand.hangs ? hanging(at.text) : stand.high) * half * 2,
        (Math.min(stand.wide, share) * half * 2 * at.aspect) / wide,
      );
      fits = Boolean(stand.hangs) || top > wish * 0.9;
      size = Math.max(0.05, stand.hangs ? wish : Math.min(wish, top));
      foot = stand.hangs ? top - size : 0;
      const left = (at.edge - at.side) * half * at.aspect;
      group.position.set(left + (size * wide) / 2, foot, -far);
    }
    group.scale.setScalar(size);
  }

  /**
   * Keeps them where the text starts while the camera moves. Takes the same as `place`, and how far the camera leans to
   * the side. Standing so far behind the robot they swing a lot then: as far as the margin of the page allows.
   */
  align(at: {
    y: number;
    pitch: number;
    back: number;
    tan: number;
    aspect: number;
    side: number;
    edge: number;
    lean: number;
  }) {
    const [s, c] = [Math.sin(at.pitch), Math.cos(at.pitch)];
    const across = at.tan * at.aspect;
    for (const { group, wide } of this.all) {
      if (!group.visible) continue;
      const { position, scale } = group;
      const z = position.z + DEPTH * scale.x;
      // Lined up at the top, where its label is.
      const back = at.back - (position.y + scale.x - at.y) * s;
      /** Where a point of its front is on the screen, -1 to 1, and which point is there. */
      const seen = (x: number, lean: number) => {
        const [ls, lc] = [Math.sin(lean), Math.cos(lean)];
        const away = back - (x * ls + z * lc) * c;
        return at.side + (x * lc - z * ls) / (away * across);
      };
      const point = (v: number, lean: number) => {
        const [ls, lc] = [Math.sin(lean), Math.cos(lean)];
        const w = (v - at.side) * across;
        return (z * ls + w * (back - z * lc * c)) / (lc + w * ls * c);
      };
      const rest = point(at.edge, 0);
      const swing = (lean: number) => seen(rest, lean) - at.edge;
      const most = Math.max(1e-6, -swing(-SWAY.x));
      const calm = Math.min(1, ((1 + at.edge) * MARGIN) / most);
      const left = point(at.edge + swing(at.lean) * calm, at.lean);
      position.x = left + (scale.x * wide) / 2;
    }
  }

  private corner = new Vector3();
  /** Where they are on a page of `w` by `h`. */
  placed(camera: PerspectiveCamera, w: number, h: number): Mark[] {
    return this.all.map(({ group, wide, power }) => {
      const { position, scale } = group;
      const { x, y } = this.corner
        .set(
          position.x - (scale.x * wide) / 2,
          position.y + scale.y,
          position.z + scale.z * DEPTH,
        )
        .project(camera);
      return { left: ((x + 1) / 2) * w, top: ((1 - y) / 2) * h, power };
    });
  }

  dispose() {
    for (const one of this.all) one.dispose();
    for (const solid of this.solids.values()) solid.dispose();
  }
}
