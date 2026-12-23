import { color, texture, uniform, uv } from "three/tsl";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  NoColorSpace,
  type PerspectiveCamera,
  PlaneGeometry,
  Vector3,
} from "three/webgpu";
import { block, Model } from "./shapes";
import type { Shot } from "./shots";
import { LAMP, type Skins } from "./skins";

/** One frame in metres. The robot fits through with its arms down. */
export const GATE = { wide: 3.9, high: 4.5, thick: 0.05 };
/** How far behind the robot a frame stands while the robot rests in it. */
const BEHIND = 0.5;

/** Where a frame is on the page, in pixels: its left post, and the beam on top. */
export type Post = { left: number; top: number };

/** Doors made of light, one for every place on the way. The date over a door is when it was opened. */
export class Gates {
  readonly group = new Group();
  private all: {
    frame: Group;
    data: { lit: number };
    lit: { value: number };
  }[] = [];
  private plane = new PlaneGeometry(1.6, 0.3);
  private prints: CanvasTexture[] = [];
  private materials: MeshBasicNodeMaterial[] = [];
  /** Metres from one frame to the next: far enough that the one to come can't be seen yet. */
  private apart = 11;

  constructor(skins: Skins, dates: readonly string[], font: string) {
    const { wide, high, thick } = GATE;
    this.all = dates.map((date) => {
      const data = { lit: 0 };
      const frame = new Model()
        .add("light", block(thick, high, thick, thick * 0.3, 2), {
          at: [-wide / 2, high / 2, 0],
        })
        .add("light", block(thick, high, thick, thick * 0.3, 2), {
          at: [wide / 2, high / 2, 0],
        })
        .add("light", block(wide + thick, thick, thick, thick * 0.3, 2), {
          at: [0, high, 0],
        })
        .build(skins, data);
      const lit = uniform(0);
      const sign = this.sign(date, font, lit);
      sign.position.set(-wide / 2 + 0.16 + 0.8, high - 0.3, 0);
      frame.add(sign);
      frame.visible = false;
      this.group.add(frame);
      return { frame, data, lit };
    });
  }

  private sign(
    text: string,
    font: string,
    lit: ReturnType<typeof uniform<"float", number>>,
  ) {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [768, 144];
    const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#fff";
    pen.font = `560 semi-expanded 92px ${font}`;
    pen.letterSpacing = "-2px";
    pen.fillText(text, 4, 104);
    const print = new CanvasTexture(canvas);
    print.colorSpace = NoColorSpace;
    print.anisotropy = 8;
    this.prints.push(print);
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    material.colorNode = color(new Color(LAMP)).mul(
      texture(print, uv()).r.mul(lit).mul(1.2),
    );
    this.materials.push(material);
    return new Mesh(this.plane, material);
  }

  /** For a camera like `lens`: `back` is how far it is from the robot, which stands at `side` on the screen. */
  size(
    { back, tan }: { back: number; tan: number },
    side: number,
    aspect: number,
  ) {
    // So close to the camera that its left post is just beyond the edge of the screen.
    const beyond = GATE.wide / 2 / (tan * aspect * (side + 1.08));
    this.apart = Math.max(back * 0.84, back - beyond + BEHIND);
  }

  private z(i: number, walk: number) {
    return (i - walk) * this.apart - BEHIND;
  }

  aim({ gates, walk }: Shot) {
    this.all.forEach(({ frame, data, lit }, i) => {
      const z = this.z(i, walk);
      // They come on one after the other, the closest first, and the light of those left behind fades.
      const late = Math.min(3, Math.abs(i - walk)) * 0.18;
      const on = Math.min(1, Math.max(0, (gates - late) / (1 - late)));
      const power = on * (z > 0 ? 1 : Math.exp(z / 15));
      frame.position.z = z;
      frame.visible = power > 0.003;
      data.lit = power * 0.85;
      lit.value = power;
    });
  }

  /** How close a frame is to the robot, 0 to 1, and where. Its light falls on the robot as it goes through. */
  near({ gates, walk }: Shot) {
    const z = this.z(Math.round(walk), walk);
    return { z, power: gates * Math.exp(-((z / 2.6) ** 2)) };
  }

  private at = new Vector3();
  placed(shot: Shot, camera: PerspectiveCamera, w: number, h: number): Post[] {
    if (shot.gates < 0.02) return [];
    return this.all.map((_, i) => {
      const { at } = this;
      const z = this.z(i, shot.walk);
      const seen = (x: number, y: number) => {
        at.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
        if (at.z > -0.2) return null;
        return at.applyMatrix4(camera.projectionMatrix);
      };
      // One the camera hasn't passed yet is beyond the edge of the page.
      const post = seen(-GATE.wide / 2, 2.2);
      const left = post ? ((post.x + 1) / 2) * w : -w;
      const beam = seen(0, GATE.high);
      const top = beam ? ((1 - beam.y) / 2) * h : -h;
      return { left, top };
    });
  }

  dispose() {
    this.plane.dispose();
    for (const one of [...this.prints, ...this.materials]) one.dispose();
  }
}
