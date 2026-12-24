import { bloom } from "three/addons/tsl/display/BloomNode.js";
import {
  dot,
  interleavedGradientNoise,
  normalize,
  oneMinus,
  pass,
  positionWorldDirection,
  renderOutput,
  screenCoordinate,
  screenUV,
  smoothstep,
  uniform,
  vec4,
} from "three/tsl";
import {
  NeutralToneMapping,
  type Object3D,
  type PassNode,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RenderPipeline,
  Scene,
  Vector2,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { Act } from "./act";
import { Covers } from "./covers";
import { RADIUS, STEP } from "./dial";
import { Figures } from "./figures";
import { Gates } from "./gates";
import { createLight, type Light } from "./light";
import { Paper } from "./paper";
import { type Asked, SILENCE } from "./pen";
import { buildRobot, type PartName, type Robot } from "./robot";
import { createFloor, glow, glowAt, wall } from "./room";
import {
  GATE,
  lens,
  litAt,
  MARKS,
  type Screen,
  type Shot,
  type ShotName,
  take,
} from "./shots";
import { createSkins, LAMP, type Skins } from "./skins";
import { type Drawn, fill, Strokes } from "./strokes";
import { Crowd, Row } from "./voices";

/**
 * Without a graphics card the processor has to paint every point of every frame. That can be done, but the page answers
 * nobody for seconds on end meanwhile.
 */
function pretends({ backend }: WebGPURenderer) {
  const { device, gl } = backend as {
    device?: { adapterInfo?: { isFallbackAdapter?: boolean } } | null;
    gl?: WebGL2RenderingContext | null;
  };
  if (!gl) return device?.adapterInfo?.isFallbackAdapter ?? false;
  const more = gl.getExtension("WEBGL_debug_renderer_info");
  const name = gl.getParameter(more?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(
    String(name),
  );
}

export type Words = {
  /** The giant figures, one for each entry in MARKS. */
  figures: readonly string[];
  /** What stands over the frames of light, one for each place in the career. */
  dates: readonly string[];
  /** The typeface on the robot's display. */
  font: string;
};

/** How far the drawings on the walk turn while the page scrolls through one of them, in radians. */
const SPIN = 0.6;

/** The room, the robot and everything around it, drawn on one canvas. */
export class World {
  readonly camera = new PerspectiveCamera(26, 1, 0.1, 160);
  readonly robot: Robot;
  readonly act: Act;
  readonly figures: Figures;
  readonly covers = new Covers();
  private scene = new Scene();
  private skins: Skins = createSkins();
  private light: Light;
  private floor: ReturnType<typeof createFloor>;
  private row = new Row();
  private crowd = new Crowd();
  readonly paper: Paper;
  private gates: Gates;
  readonly strokes = new Strokes();
  /** What the strokes of light around the robot draw, and what the robot was asked meanwhile. */
  drawn: Drawn = "tunnel";
  asked: Asked = SILENCE;
  /** How many metres they have next to the robot, in the scene about research and on the walk. */
  private room = { study: 1, gates: 1 };
  /** The light that the giant figures and the frames throw on the robot. */
  private spill = new PointLight(LAMP, 0, 0, 1.6);
  private dim = uniform(0);
  private pipeline: RenderPipeline;
  private plain: RenderPipeline;
  private picture: PassNode;
  private shot: Shot | null = null;
  private page = { w: 1, h: 1, edge: -1, column: -1 };
  private ratio = 0;
  /** Without the glow around bright things, for slower devices. */
  simple = false;
  /** How much room the page has for the giant figure of a scene, 0 to 1. All of it where nothing is said. */
  free: Partial<Record<ShotName, number>> = {};
  /** 0 a dark room, 1 fully lit. */
  power = 1;
  /** The sound of its voice right now, from 0 to 1. */
  sound = 0;

  static async open(canvas: HTMLCanvasElement, small: boolean, words: Words) {
    const renderer = new WebGPURenderer({ canvas, antialias: true });
    await renderer.init();
    if (pretends(renderer)) {
      renderer.dispose();
      throw new Error("There is no graphics card to draw with.");
    }
    return new World(renderer, canvas, small, words);
  }

  private constructor(
    readonly renderer: WebGPURenderer,
    readonly canvas: HTMLCanvasElement,
    small: boolean,
    { figures, dates, font }: Words,
  ) {
    const { scene, camera } = this;
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    scene.backgroundNode = vec4(wall(normalize(positionWorldDirection)), 1);
    this.light = createLight(renderer, scene, this.skins, small);
    this.floor = createFloor(small ? 0.4 : 0.5);
    this.robot = buildRobot(this.skins, font);
    this.act = new Act(this.robot);
    this.figures = new Figures(
      figures,
      MARKS.map(({ mark }) => mark),
    );
    this.paper = new Paper(font, this.robot.face.eyes.length);
    this.gates = new Gates(this.skins, dates, font);
    scene.add(
      this.floor.mesh,
      ...this.robot.parts.map(({ object }) => object),
      this.figures.group,
      this.covers.group,
      this.row.mesh,
      this.crowd.mesh,
      this.paper.group,
      ...this.paper.beams,
      this.gates.group,
      this.strokes.mesh,
      this.spill,
    );

    this.picture = pass(scene, camera);
    const picture = this.picture.getTextureNode();
    const from = screenUV.sub(0.5);
    const corner = oneMinus(
      smoothstep(0.3, 1, dot(from, from).mul(2)).mul(0.4),
    );
    // A trace of grain, or the long gradients show as bands.
    const grain = interleavedGradientNoise(screenCoordinate.xy)
      .sub(0.5)
      .div(150);
    const develop = (light: typeof picture) => {
      const line = new RenderPipeline(renderer);
      const seen = renderOutput(light.mul(corner).mul(oneMinus(this.dim)));
      line.outputColorTransform = false;
      line.outputNode = vec4(seen.rgb.add(grain), 1);
      return line;
    };
    const shine = bloom(picture, 0.32, 0.75, 0.85);
    this.pipeline = develop(picture.add(shine) as unknown as typeof picture);
    this.plain = develop(picture);
  }

  size(w: number, h: number, ratio: number, screen: Screen) {
    const { tall, edge, column } = screen;
    const same = this.page.w === w && this.page.h === h && this.ratio === ratio;
    this.page = { w, h, edge, column: tall ? -9 : column };
    this.ratio = ratio;
    const work = take("work", 0, screen);
    this.gates.size(work, screen);
    // Up to where the text ends, or nearly to the edge of the screen.
    const room = ({ side, high }: Shot, end: number) =>
      ((side - (tall ? -0.93 : end)) * screen.aspect * high) / 2;
    this.room = {
      study: room(take("research", 1, screen), column),
      gates: room(work, screen.jobs),
    };
    /** The figures of the topics end where the ring of lights begins. */
    const beside = RADIUS * fill(this.room.study) + 0.16;
    MARKS.forEach((mark, i) => {
      if (!this.figures.all[i]) return;
      const shot = take(mark.shot, 1, screen);
      const wide =
        mark.shot === "research" ? { ...mark.wide, beside } : mark.wide;
      this.figures.place(i, tall ? mark.tall : wide, {
        ...lens(shot),
        y: lens(shot).look[1],
        aspect: w / h,
        side: shot.side,
        up: shot.up,
        edge: screen.edge,
        text: screen.texts[mark.shot] ?? 0,
      });
    });
    this.paper.tall = tall;
    this.gather(screen);
    // Even the same size again would throw all buffers away, and that is a frame that comes late.
    if (!same) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
    }
    this.camera.aspect = w / h;
    this.shot = null;
  }

  /** Where everyone stands who talks to it: all around, but neither behind nor in front of the giant figure. */
  private gather(screen: Screen) {
    const eye = lens(take("run", 1, screen)).eye[2];
    const { group, wide } = this.figures.all[
      MARKS.findIndex(({ shot }) => shot === "run")
    ] ?? { group: null, wide: 0 };
    const free = (x: number, z: number) => {
      if (Math.hypot(x, z) < 0.95 || z > eye - 4) return false;
      if (!group || screen.tall) return true;
      const half = (group.scale.x * wide) / 2 + 0.5;
      const there = (x * (eye - group.position.z)) / (eye - z);
      return there > group.position.x + half;
    };
    if (screen.tall) this.crowd.place(0.86, 1.4, { x: 0, z: -3.2 }, free);
    else this.crowd.place(1.2, 1.5, { x: -0.4, z: -4.2 }, free);
  }

  aim(shot: Shot, lean?: { x: number; y: number }) {
    const { camera, page } = this;
    const view = lens(shot, lean);
    const { eye, look } = view;
    camera.fov = shot.fov;
    camera.position.set(...eye);
    camera.lookAt(...look);
    // Shifting the lens keeps the robot straight wherever it stands on the screen.
    camera.setViewOffset(
      page.w,
      page.h,
      (-shot.side * page.w) / 2,
      (shot.up * page.h) / 2,
      page.w,
      page.h,
    );
    camera.updateMatrixWorld();
    glowAt.value = 0;
    this.dim.value = shot.dim;
    this.figures.light(
      litAt(shot),
      MARKS.map(({ shot }) => this.free[shot] ?? 1),
    );
    const aspect = page.w / page.h;
    const { edge, column } = page;
    this.figures.align({
      ...view,
      y: look[1],
      aspect,
      side: shot.side,
      edge,
      lean: lean?.x ?? 0,
    });
    this.row.clear(column, shot, view, aspect);
    this.covers.aim(shot);
    this.gates.aim(shot);
    this.shot = shot;
  }

  /** Moves everything on by `dt` seconds. */
  step(dt: number) {
    const { shot, spill, robot, act } = this;
    if (!shot) return;
    act.step(dt, shot);
    let [power, x, y, z] = [0, 0, 0, 0];
    this.figures.step(dt);
    for (const figure of this.figures.all) {
      if (figure.shine <= power) continue;
      power = figure.shine;
      const { position, scale } = figure.group;
      [x, y, z] = [position.x, position.y + scale.x / 2, position.z + 0.6];
    }
    spill.position.set(x * 0.8, y, z);
    spill.intensity = power * 7;
    // A frame lights up the front of the robot first, then its head, then its back.
    const gate = this.gates.near(shot);
    if (gate.power > power) {
      // Once the frame is behind the robot, its light is as well: it would flare up in the glass of the face.
      const z = gate.z > 0 ? gate.z : gate.z * 5;
      spill.position.set(-GATE.wide / 2, GATE.high - 0.6, z);
      spill.intensity = gate.power * 10;
    }
    this.row.step(dt, this.sound, shot.sound);
    this.crowd.step(dt, shot.crowd);
    const { study, gates } = shot;
    const { room } = this;
    this.strokes.step(dt, this.drawn, {
      power: Math.max(study, gates),
      spin: study > gates ? shot.topic * STEP : shot.told * SPIN,
      way: this.gates.walked(shot),
      room: (study * room.study + gates * room.gates) / (study + gates || 1),
      fine: shot.high / this.page.h,
      asked: this.asked,
    });
    this.paper.step(
      dt,
      shot,
      robot.face.eyes.map(({ mesh }) => mesh),
      act.awake > 0.9 && shot.eyes > 0.98,
    );
    this.light.power(0.12 + 0.88 * this.power);
    glow.value = 0.25 + 0.75 * this.power;
  }

  /** Where things the page has to line up with are right now. */
  get placed() {
    const { shot, camera, page } = this;
    if (!shot)
      return { covers: [], posts: [], marks: [], walk: 0, told: 0, topic: 0 };
    return {
      walk: shot.walk,
      told: shot.told,
      topic: shot.topic,
      marks: this.figures.placed(camera, page.w, page.h),
      covers: this.covers.placed(shot, camera, page.w, page.h),
      posts: this.gates.placed(shot, camera, page.w, page.h),
    };
  }

  private at = new Vector3();
  /** Where the middle of the robot's head is on the screen, -1 to 1. */
  get face() {
    const { x, y } = this.at
      .setFromMatrixPosition(this.robot.head.matrixWorld)
      .project(this.camera);
    return { x, y };
  }
  private ray = new Raycaster();
  /** The part of the robot at this spot of the screen, -1 to 1, if there is one. */
  partAt(x: number, y: number): PartName | null {
    this.ray.setFromCamera(new Vector2(x, y), this.camera);
    let [near, name]: [number, PartName | null] = [
      Number.POSITIVE_INFINITY,
      null,
    ];
    // The antenna is thinner than a fingertip, so close is good enough.
    const { antennaTip } = this.robot.joints;
    const tip = this.at.set(0, 0.5, 0).applyMatrix4(antennaTip.matrixWorld);
    if (this.ray.ray.distanceToPoint(tip) < 0.14) return "antenna";
    for (const part of this.robot.parts) {
      if (!part.object.visible) continue;
      const [hit] = this.ray.intersectObject(part.object);
      if (hit && hit.distance < near) [near, name] = [hit.distance, part.name];
    }
    return name;
  }
  /** Which way something in the room is from its head, in radians to the right and up. */
  toward(spot: Vector3) {
    const { x, y, z } = this.at
      .setFromMatrixPosition(this.robot.head.matrixWorld)
      .sub(spot)
      .negate();
    return { x: Math.atan2(x, z), y: Math.atan2(y, Math.hypot(x, z)) };
  }

  /**
   * Builds shaders ahead of time, so nothing stalls the first time it appears: those of what can be seen right now, or
   * of everything there is. The scene may be drawn meanwhile.
   */
  prepare(everything: boolean) {
    const hidden: Object3D[] = [];
    if (everything)
      this.scene.traverse((thing) => {
        if (!thing.visible) hidden.push(thing);
      });
    for (const thing of hidden) thing.visible = true;
    // What there is to build is collected before this returns. For the picture, not for the canvas: those differ.
    const done = this.picture.compileAsync(this.renderer);
    for (const thing of hidden) thing.visible = false;
    return done;
  }
  draw() {
    (this.simple ? this.plain : this.pipeline).render();
  }

  dispose() {
    this.figures.dispose();
    this.row.dispose();
    this.crowd.dispose();
    this.paper.dispose();
    this.gates.dispose();
    this.strokes.dispose();
    this.covers.dispose();
    this.floor.dispose();
    this.light.dispose();
    this.scene.traverse((o) => {
      const { geometry } = o as { geometry?: { dispose(): void } };
      geometry?.dispose();
    });
    const { eyes, mouth, screen, track } = this.robot.face;
    track.dispose();
    for (const { mesh } of [...eyes, mouth, screen])
      (mesh.material as { dispose(): void }).dispose();
    screen.print.dispose();
    for (const skin of Object.values(this.skins)) skin.dispose();
    this.pipeline.dispose();
    this.plain.dispose();
    this.renderer.dispose();
  }
}
