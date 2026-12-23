import {
  abs,
  clamp,
  color,
  float,
  length,
  max,
  min,
  mix,
  oneMinus,
  select,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import {
  CanvasTexture,
  CircleGeometry,
  Color,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three/webgpu";
import { LAMP } from "./skins";

const lamp = () => color(new Color(LAMP));

/**
 * An iris of light. `at` moves it about behind the lens, `open` is how far both lids are apart, `calm` lowers the
 * upper one, `scan` sends a line across.
 */
export function createEye() {
  const [lit, open, scan] = [uniform(1), uniform(1), uniform(0)];
  const calm = uniform(1);
  const at = uniform(new Color(0, 0, 0));
  const RADIUS = 0.196;
  const p = uv().sub(0.5).mul(2);
  const from = p.sub(vec2(at.r, at.g));
  const r = length(from);
  // A bright disc, a gap, and a thin ring around it.
  const disc = smoothstep(0.5, 0.46, r);
  const middle = mix(1, 0.72, smoothstep(0.5, 0.1, r));
  const rim = smoothstep(0.045, 0.02, abs(r.sub(0.63)));
  const upper = open
    .mul(mix(0.72, 0.36, calm))
    .add(from.x.mul(from.x).mul(-0.1));
  const lid = smoothstep(0.05, -0.02, from.y.sub(upper)).mul(
    smoothstep(0.05, -0.02, from.y.negate().sub(open.mul(0.72))),
  );
  const line = smoothstep(0.09, 0, abs(p.y.sub(scan)));
  const edge = smoothstep(1, 0.93, length(p));
  const glow = disc
    .mul(middle)
    .mul(1.9)
    .add(rim.mul(0.85))
    .mul(lid)
    .add(line.mul(abs(scan).greaterThan(0.001).select(0.9, 0)))
    .add(oneMinus(smoothstep(0, 1.1, r)).mul(0.16));
  const material = new MeshBasicNodeMaterial();
  material.colorNode = lamp()
    .mul(glow)
    .mul(lit)
    .mul(edge)
    .add(vec3(0.003, 0.0035, 0.005));
  const mesh = new Mesh(new CircleGeometry(RADIUS, 48), material);
  return { mesh, lit, open, calm, scan, at };
}

/** A mouth drawn with one line of light: a smile at rest, and as open as the voice is loud. */
export function createMouth() {
  const [lit, open, wide, smile] = [
    uniform(1),
    uniform(0),
    uniform(1),
    uniform(1),
  ];
  const [W, H] = [0.7, 0.24];
  const p = uv().sub(0.5).mul(vec2(W, H));
  // At rest the line hangs a little lower in the middle.
  const half = wide.mul(0.165);
  const sag = smile.mul(oneMinus(clamp(abs(p.x).div(half), 0, 1).pow(2)));
  const q = vec2(p.x, p.y.add(sag.mul(0.02)).sub(smile.mul(0.008)));
  const tall = open.mul(0.066);
  const corner = min(tall, half);
  const d = abs(q).sub(vec2(half, tall)).add(corner);
  const box = length(max(d, 0))
    .add(min(max(d.x, d.y), 0))
    .sub(corner);
  const line = smoothstep(0.019, 0.0145, abs(box));
  const inside = smoothstep(0.004, -0.02, box).mul(0.12).mul(open);
  const halo = oneMinus(smoothstep(0, 0.075, abs(box)))
    .pow(2)
    .mul(0.09);
  const glow = line.mul(1.9).add(inside).add(halo);
  const material = new MeshBasicNodeMaterial({ transparent: true });
  material.colorNode = lamp().mul(glow).mul(lit);
  material.opacityNode = clamp(glow.mul(lit), 0, 1);
  const mesh = new Mesh(new PlaneGeometry(W, H), material);
  return { mesh, lit, open, wide, smile };
}

/** A small black display. `show` writes on it. */
export function createScreen(font: string) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [1024, 384];
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  const print = new CanvasTexture(canvas);
  print.colorSpace = SRGBColorSpace;
  print.anisotropy = 8;
  const lit = uniform(1);
  const ink = texture(print, uv()).r;
  const edge = vec2(abs(uv().sub(0.5)).mul(2));
  const inside = select(
    max(edge.x, edge.y).lessThan(float(0.995)),
    float(1),
    float(0),
  );
  const material = new MeshBasicNodeMaterial({ transparent: true });
  material.colorNode = lamp().mul(ink).mul(lit).mul(1.7);
  material.opacityNode = clamp(ink.mul(lit).mul(1.4), 0, 1).mul(inside);
  const mesh = new Mesh(new PlaneGeometry(1.06, 0.3975), material);
  let shown = "";
  const show = (text: string) => {
    if (text === shown) return;
    shown = text;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    let size = 270;
    const style = () => {
      pen.font = `600 semi-expanded ${size}px ${font}`;
      pen.letterSpacing = `${-0.03 * size}px`;
    };
    style();
    const wide = pen.measureText(text).width;
    size = Math.min(size, (size * 940) / Math.max(1, wide));
    style();
    pen.fillText(text, canvas.width / 2 - size * 0.015, 192 + size * 0.355);
    print.needsUpdate = true;
  };
  return { mesh, lit, show, print };
}
