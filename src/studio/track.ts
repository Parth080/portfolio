import {
  abs,
  color,
  float,
  mix,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
} from "three/tsl";
import {
  AdditiveBlending,
  type BufferGeometry,
  CanvasTexture,
  Color,
  Mesh,
  MeshBasicNodeMaterial,
  NoColorSpace,
  RepeatWrapping,
} from "three/webgpu";
import { LAMP } from "./skins";
import { saying, waveAt } from "./speech";

/** One bar is one frame of video: 40 milliseconds, at 25 frames a second. */
const FRAME = 0.04;
/** Wide enough that a word fits into the time it takes to say it, at the size below. */
const PIXELS = 23;
const LETTERS = 50;
const [WIDE, HIGH] = [4096, 256];
/**
 * How many seconds the strip holds, how many of them are on the face at once, and where on it a line begins. What is
 * on the face is four times as wide as it is high, like the piece of glass it runs across.
 */
const LONG = (WIDE / PIXELS) * FRAME;
const SEEN = ((HIGH * 4) / PIXELS) * FRAME;
const LEAD = 1.2;

/**
 * The recording on the robot's face: its words over its sound, running through a mark above the mouth. What stands
 * at the mark is what the mouth is doing.
 */
export function createTrack(geometry: BufferGeometry, font: string) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  const print = new CanvasTexture(canvas);
  print.colorSpace = NoColorSpace;
  print.anisotropy = 8;
  print.wrapS = RepeatWrapping;
  const [lit, now] = [uniform(0), uniform(0)];
  const p = uv();
  const side = p.x.sub(0.5);
  const ink = texture(print, vec2(now.add(side.mul(SEEN)).div(LONG), p.y)).r;
  // What has been said is bright, what is to come waits in the dark.
  const said = smoothstep(0.012, -0.012, side);
  const edge = smoothstep(0.5, 0.34, abs(side));
  const mark = smoothstep(0.0042, 0.0022, abs(side)).mul(
    smoothstep(0, 0.12, p.y).mul(smoothstep(0.7, 0.6, p.y)),
  );
  const glow = ink
    .mul(mix(float(0.34), float(1.35), said))
    .add(mark.mul(1.1))
    .mul(edge)
    .mul(lit);
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  material.colorNode = color(new Color(LAMP)).mul(glow);
  const mesh = new Mesh(geometry, material);

  let shown = "";
  /** Draws a line once. After that it only moves. */
  const say = (text: string) => {
    if (text === shown) return;
    shown = text;
    const { seconds, words } = saying(text);
    const x = (at: number) => ((LEAD + at * seconds) / LONG) * WIDE;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, WIDE, HIGH);
    pen.fillStyle = "#fff";
    pen.font = `560 ${LETTERS}px ${font}`;
    pen.letterSpacing = "-1px";
    pen.textBaseline = "alphabetic";
    for (const { word, at } of words) pen.fillText(word, x(at), 60);
    for (let i = 0; i * PIXELS < WIDE; i++) {
      const t = (i * FRAME - LEAD) / seconds;
      const high = 5 + waveAt(text, t) * 122;
      pen.beginPath();
      pen.roundRect(i * PIXELS + 6, 172 - high / 2, 10, high, 5);
      pen.fill();
    }
    print.needsUpdate = true;
  };
  return {
    mesh,
    say,
    /** `seconds` since the line began, and how bright it all is. */
    step(seconds: number, power: number) {
      now.value = LEAD + seconds;
      lit.value = power;
      mesh.visible = power > 0.002;
    },
    dispose() {
      print.dispose();
      material.dispose();
    },
  };
}
export type Track = ReturnType<typeof createTrack>;
