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
  PerspectiveCamera,
  PointLight,
  RenderPipeline,
  Scene,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { Act } from "./act";
import { Beams } from "./beams";
import { Covers } from "./covers";
import { Figures } from "./figures";
import { createLight, type Light } from "./light";
import { buildRobot, type Robot } from "./robot";
import { createFloor, glow, glowAt, wall } from "./room";
import { lens, MARKS, type Screen, type Shot, take } from "./shots";
import { createSkins, LAMP, type Skins } from "./skins";

export type Words = {
  /** The giant figures, one for each entry in MARKS. */
  figures: readonly string[];
  /** The typeface on the robot's display. */
  font: string;
};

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
  private beams: Beams;
  /** The light the giant figures throw on the robot's back. */
  private spill = new PointLight(LAMP, 0, 0, 1.6);
  private dim = uniform(0);
  private pipeline: RenderPipeline;
  private plain: RenderPipeline;
  private shot: Shot | null = null;
  private page = { w: 1, h: 1 };
  /** Without the glow around bright things, for slower devices. */
  simple = false;
  /** 0 a dark room, 1 fully lit. */
  power = 1;

  static async open(canvas: HTMLCanvasElement, small: boolean, words: Words) {
    const renderer = new WebGPURenderer({ canvas, antialias: true });
    await renderer.init();
    return new World(renderer, canvas, small, words);
  }

  private constructor(
    readonly renderer: WebGPURenderer,
    readonly canvas: HTMLCanvasElement,
    small: boolean,
    { figures, font }: Words,
  ) {
    const { scene, camera } = this;
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    scene.backgroundNode = vec4(wall(normalize(positionWorldDirection)), 1);
    this.light = createLight(renderer, scene, this.skins, small);
    this.floor = createFloor(small ? 0.4 : 0.5);
    this.robot = buildRobot(this.skins, font);
    this.act = new Act(this.robot);
    this.figures = new Figures(figures);
    this.beams = new Beams(this.robot.face.eyes.map(({ mesh }) => mesh));
    scene.add(
      this.floor.mesh,
      ...this.robot.parts.map(({ object }) => object),
      this.figures.group,
      this.covers.group,
      this.spill,
    );

    const picture = pass(scene, camera).getTextureNode();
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
    this.page = { w, h };
    MARKS.forEach((mark, i) => {
      if (!this.figures.all[i]) return;
      const shot = take(mark.shot, 1, screen);
      this.figures.place(i, screen.tall ? mark.tall : mark.wide, {
        ...lens(shot),
        y: lens(shot).look[1],
        aspect: w / h,
        side: shot.side,
        up: shot.up,
        edge: screen.edge,
        text: screen.texts[i] ?? 0,
      });
    });
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.shot = null;
  }

  aim(shot: Shot, lean?: { x: number; y: number }) {
    const { camera, page } = this;
    const { eye, look } = lens(shot, lean);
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
    this.figures.all.forEach((figure, i) => {
      const near = 1 - Math.abs(shot.mark - MARKS[i].mark);
      const k = Math.min(1, Math.max(0, (near - 0.72) / 0.2));
      figure.goal = k * k * (3 - 2 * k);
    });
    this.covers.aim(shot);
    this.shot = shot;
  }

  /** Moves everything on by `dt` seconds. */
  step(dt: number) {
    if (!this.shot) return;
    this.act.step(dt, this.shot);
    let [power, x, y, z] = [0, 0, 0, 0];
    for (const figure of this.figures.all) {
      figure.step(dt);
      if (figure.power <= power) continue;
      power = figure.power;
      const { position, scale } = figure.group;
      [x, y, z] = [position.x, position.y + scale.x / 2, position.z + 0.6];
    }
    this.spill.position.set(x * 0.8, y, z);
    this.spill.intensity = power * 7;
    this.beams.step(dt, this.shot.beam * this.act.awake);
    this.light.power(0.12 + 0.88 * this.power);
    glow.value = 0.25 + 0.75 * this.power;
  }

  /** Where the project covers are on the page right now. */
  get placed() {
    const { shot, camera, page } = this;
    return shot ? this.covers.placed(shot, camera, page.w, page.h) : [];
  }

  private at = new Vector3();
  /** Where the middle of the robot's head is on the screen, -1 to 1. */
  get face() {
    const { x, y } = this.at
      .setFromMatrixPosition(this.robot.head.matrixWorld)
      .project(this.camera);
    return { x, y };
  }

  /** Builds every shader ahead of time, so nothing stalls the first time it appears. */
  async prepare() {
    const hidden = this.figures.all.map(({ group }) => group);
    for (const group of hidden) group.visible = true;
    await this.renderer.compileAsync(this.scene, this.camera);
  }
  draw() {
    (this.simple ? this.plain : this.pipeline).render();
  }

  dispose() {
    this.figures.dispose();
    this.beams.dispose();
    this.covers.dispose();
    this.floor.dispose();
    this.light.dispose();
    this.scene.traverse((o) => {
      const { geometry } = o as { geometry?: { dispose(): void } };
      geometry?.dispose();
    });
    const { eyes, mouth, screen } = this.robot.face;
    for (const { mesh } of [...eyes, mouth, screen])
      (mesh.material as { dispose(): void }).dispose();
    screen.print.dispose();
    for (const skin of Object.values(this.skins)) skin.dispose();
    this.pipeline.dispose();
    this.plain.dispose();
    this.renderer.dispose();
  }
}
