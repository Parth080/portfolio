import {
  abs,
  color,
  float,
  floor,
  hash,
  instanceIndex,
  mod,
  positionLocal,
  sin,
  smoothstep,
  uniform,
  uniformArray,
  vec3,
} from "three/tsl";
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  Vector3,
} from "three/webgpu";
import { LAMP } from "./skins";

const lamp = () => color(new Color(LAMP));
/** A light that stands on the floor: one metre high, to be scaled. */
const post = (wide: number) =>
  new BoxGeometry(wide, 1, wide).translate(0, 0.5, 0);

/** The row of lights behind the robot: how many, how far apart, and how far back, in metres. */
const COUNT = 161;
const APART = 0.17;
const BACK = 6.4;
/** Metres per second. Much slower than sound, so that it can be seen. */
const SPEED = 7;
const HISTORY = 240;
const RATE = 60;

/** A row of lights along the back of the room. While the robot speaks, its voice runs outwards along it. */
export class Row {
  readonly mesh: InstancedMesh;
  /** How loud it has been, the latest first, `RATE` times a second. */
  private heard = new Float32Array(HISTORY);
  private rest = 0;
  private geometry = post(0.052);
  private material = new MeshBasicNodeMaterial({ transparent: true });
  private high = uniformArray(new Array<number>(COUNT).fill(0), "float");
  private lit = uniform(0);
  /** To the left of this it is dark, because the text stands there. */
  private from = uniform(-99);

  constructor() {
    const level = this.high.element(instanceIndex) as unknown as ReturnType<
      typeof float
    >;
    const mesh = new InstancedMesh(this.geometry, this.material, COUNT);
    const at = new Matrix4();
    for (let i = 0; i < COUNT; i++)
      mesh.setMatrixAt(i, at.makeTranslation(this.x(i), 0, -BACK));
    mesh.frustumCulled = false;
    this.material.positionNode = vec3(
      positionLocal.x,
      positionLocal.y.mul(level.add(0.012)),
      positionLocal.z,
    );
    const far = abs(positionLocal.x)
      .mul(-0.13)
      .exp()
      .mul(smoothstep(this.from, this.from.add(1.7), positionLocal.x));
    this.material.colorNode = lamp().mul(
      level.mul(0.75).add(0.1).mul(far).mul(this.lit),
    );
    this.material.opacityNode = this.lit
      .mul(far)
      .mul(smoothstep(0, 0.05, level).mul(0.9).add(0.1));
    this.mesh = mesh;
  }

  private x(i: number) {
    return (i - (COUNT - 1) / 2) * APART;
  }

  /** `side` is where on the screen the text ends, seen by a camera like `lens`. */
  clear(
    side: number,
    shot: { side: number },
    { back, tan }: { back: number; tan: number },
    aspect: number,
  ) {
    this.from.value = (side - shot.side) * tan * aspect * (back + BACK);
  }

  /** `loud` is its voice right now, and `shown` how much of the row there is to see, both 0 to 1. */
  step(dt: number, loud: number, shown: number) {
    this.mesh.visible = shown > 0.002;
    this.lit.value = shown;
    this.rest += dt * RATE;
    for (; this.rest >= 1; this.rest--) {
      this.heard.copyWithin(1, 0);
      this.heard[0] = loud;
    }
    if (!this.mesh.visible) return;
    const { array } = this.high as unknown as { array: number[] };
    for (let i = 0; i < COUNT; i++) {
      const far = Math.abs(this.x(i));
      const late = Math.min(HISTORY - 1, Math.round((far / SPEED) * RATE));
      array[i] = this.heard[late] * 2.5 * Math.exp(-far / 9);
    }
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
  }
}

/** How many people talk to it at once: eight times eight. */
export const SIDE = 8;
const BARS = 7;

/** A small sound wave on the floor for everyone who talks to it at the same time. */
export class Crowd {
  readonly mesh = new InstancedMesh(
    post(0.034),
    new MeshBasicNodeMaterial({ transparent: true }),
    SIDE * SIDE * BARS,
  );
  private live = uniform(0);
  private time = uniform(0);

  constructor() {
    const { mesh } = this;
    const material = mesh.material as MeshBasicNodeMaterial;
    const i = float(instanceIndex);
    const one = floor(i.div(BARS));
    const bar = mod(i, BARS);
    const own = hash(one.add(3));
    // Those closest to the robot come first.
    const on = smoothstep(one, one.add(1.4), this.live.mul(SIDE * SIDE + 1.4));
    // Words, and the sounds within them.
    const word = abs(sin(this.time.mul(own.add(0.9)).add(own.mul(50))));
    const sound = abs(
      sin(this.time.mul(own.mul(3).add(7)).add(bar.mul(1.9)).add(one.mul(2.3))),
    );
    const middle = float(1).sub(abs(bar.sub((BARS - 1) / 2)).mul(0.2));
    const loud = word.mul(sound.mul(0.7).add(0.3)).mul(middle).mul(on);
    material.positionNode = vec3(
      positionLocal.x,
      positionLocal.y.mul(loud.mul(0.44).add(on.mul(0.03)).add(0.008)),
      positionLocal.z,
    );
    material.colorNode = lamp().mul(loud.mul(1.2).add(0.35).mul(on));
    material.opacityNode = on;
    mesh.frustumCulled = false;
  }

  /**
   * Stands them in rows around the robot, `wide` and `deep` metres apart. The rows are longer than needed: of all the
   * places that are `free`, the ones closest to `middle` are taken.
   */
  place(
    wide: number,
    deep: number,
    middle: { x: number; z: number },
    free: (x: number, z: number) => boolean,
  ) {
    const ROW = SIDE * 3;
    const near = ({ x, z }: { x: number; z: number }) =>
      Math.hypot((x - middle.x) / 1.5, z - middle.z);
    const spots = Array.from({ length: ROW * ROW }, (_, i) => ({
      x: ((i % ROW) - (ROW - 1) / 2) * wide,
      z: middle.z + (Math.floor(i / ROW) - (ROW - 1) / 2) * deep,
    }))
      .filter(({ x, z }) => free(x, z))
      .sort((a, b) => near(a) - near(b))
      .slice(0, SIDE * SIDE)
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const at = new Matrix4();
    const size = new Vector3(1, 1, 1);
    spots.forEach(({ x, z }, one) => {
      for (let bar = 0; bar < BARS; bar++)
        this.mesh.setMatrixAt(
          one * BARS + bar,
          at
            .makeTranslation(x + (bar - (BARS - 1) / 2) * 0.075, 0, z)
            .scale(size),
        );
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  step(dt: number, live: number) {
    this.live.value = live;
    this.time.value += dt;
    this.mesh.visible = live > 0.002;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
    this.mesh.dispose();
  }
}
