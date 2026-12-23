import {
  color,
  exp,
  float,
  mix,
  mx_noise_float,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec3,
} from "three/tsl";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  NoColorSpace,
  type Object3D,
  PlaneGeometry,
  Vector3,
} from "three/webgpu";
import { boxes, line, PRINT } from "./document";
import { LAMP, ORANGE } from "./skins";

/** The page in metres. */
const [WIDE, HIGH] = [1.3, 1.757];
const { wide: PW, high: PH } = PRINT;

/**
 * Prints the page: ink in the red channel, the boxes around what is found in the green one, and in the blue one how
 * far down each box ends, so that it lights up once the reading has got there.
 */
function press(font: string) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [PW, PH];
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, PW, PH);
  // Colours add up, so every channel keeps to itself.
  pen.globalCompositeOperation = "lighter";
  const ink = (
    text: string,
    x: number,
    y: number,
    size: number,
    { weight = 480, dark = 255, right = false } = {},
  ) => {
    pen.fillStyle = `rgb(${dark} 0 0)`;
    pen.font = `${weight} ${size}px ${font}`;
    pen.textAlign = right ? "right" : "left";
    pen.fillText(text, x, y);
  };
  ink("Invoice", 80, 180, 104, { weight: 620 });
  ink("Number", 692, 124, 28, { dark: 150 });
  ink("1042", 692, 184, 56, { weight: 600 });
  ink("Billed to", 80, 324, 28, { dark: 150 });
  ink("Harbour Street Studio", 80, 368, 36, { weight: 600 });
  ink("18 Harbour Street", 80, 406, 30);
  ink("Lisbon", 80, 440, 30);
  ink("Due", 692, 324, 28, { dark: 150 });
  ink("Mar 31, 2026", 692, 372, 40, { weight: 600 });
  const rows = [
    ["Description", "Days", "Amount"],
    ["Design review", "2", "1,200.00"],
    ["Prototype", "5", "3,000.00"],
    ["Handover", "1", "720.00"],
  ];
  rows.forEach(([what, days, amount], i) => {
    const y = 588 + i * 104;
    const look = i === 0 ? { dark: 150 } : {};
    ink(what, 84, y, i === 0 ? 28 : 36, look);
    ink(days, 640, y, i === 0 ? 28 : 36, { ...look, right: true });
    ink(amount, 940, y, i === 0 ? 28 : 36, { ...look, right: true });
    pen.fillStyle = "rgb(120 0 0)";
    if (i < rows.length - 1) pen.fillRect(84, y + 40, 856, 2);
  });
  ink("Total", 584, 1080, 36, { dark: 190 });
  ink("$4,920.00", 940, 1082, 50, { weight: 640, right: true });
  pen.strokeStyle = "rgb(255 0 0)";
  pen.lineWidth = 6;
  pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(96, 1262);
  pen.bezierCurveTo(150, 1160, 178, 1190, 160, 1262);
  pen.bezierCurveTo(150, 1304, 214, 1244, 236, 1222);
  pen.bezierCurveTo(262, 1196, 250, 1290, 290, 1244);
  pen.bezierCurveTo(330, 1200, 334, 1278, 372, 1240);
  pen.bezierCurveTo(396, 1218, 420, 1262, 474, 1206);
  pen.stroke();
  pen.fillStyle = "rgb(120 0 0)";
  pen.fillRect(84, 1296, 400, 2);

  for (const [kind, [x, y, w, h]] of Object.entries(boxes)) {
    pen.fillStyle = `rgb(0 0 ${Math.round(((y + h) / PH) * 255)})`;
    pen.fillRect(x - 10, y - 44, w + 20, h + 56);
    pen.strokeStyle = "rgb(0 255 0)";
    pen.lineWidth = 5;
    pen.beginPath();
    pen.roundRect(x, y, w, h, 10);
    pen.stroke();
    pen.fillStyle = "rgb(0 255 0)";
    pen.font = `600 30px ${font}`;
    pen.textAlign = "left";
    pen.fillText(kind, x + 2, y - 14);
  }
  const print = new CanvasTexture(canvas);
  print.colorSpace = NoColorSpace;
  print.anisotropy = 8;
  return print;
}

/** How a sheet of paper that somebody holds up is never quite flat. */
const bend = (x: number, y: number) =>
  -0.13 * (x / (WIDE / 2)) ** 2 + 0.03 * Math.sin(y * 2.2 + 0.6);

/** A document in front of the robot. Two fans of light from its eyes go down it, and what they pass is found. */
export class Paper {
  readonly group = new Group();
  private sheet: Mesh;
  private print;
  private fans: { mesh: Mesh; eye: { value: Vector3 } }[];
  private read = uniform(0);
  private there = uniform(0);
  private power = uniform(0);
  private time = uniform(0);
  private left = uniform(new Vector3());
  private right = uniform(new Vector3());
  /** Where it is being read right now, in the room. */
  readonly spot = new Vector3();
  /** On an upright screen it is in front of the robot, otherwise beside the text. */
  tall = false;

  constructor(font: string, eyes: number) {
    this.print = press(font);
    const plane = new PlaneGeometry(WIDE, HIGH, 24, 24);
    const { position } = plane.attributes;
    for (let i = 0; i < position.count; i++)
      position.setZ(i, bend(position.getX(i), position.getY(i)));
    plane.computeVertexNormals();
    const seen = texture(this.print, uv());
    const down = uv().y.oneMinus();
    const past = smoothstep(-0.004, 0.012, this.read.sub(down));
    const band = exp(down.sub(this.read).div(0.011).pow(2).negate()).mul(
      this.power,
    );
    const material = new MeshStandardNodeMaterial({
      roughness: 0.9,
      side: DoubleSide,
      transparent: true,
    });
    // Dark until it has been read. From then on it shines a little by itself, or its ink would be hard to make out.
    const box = seen.g.mul(step(0.01, seen.b)).mul(step(seen.b, this.read));
    const page = mix(
      vec3(0.94, 0.925, 0.9).mul(seen.r.mul(0.95).oneMinus()),
      color(new Color(ORANGE)),
      box,
    );
    material.colorNode = page.mul(mix(0.16, 0.3, past));
    material.emissiveNode = page
      .mul(mix(0.012, 0.5, past))
      .add(color(new Color(LAMP)).mul(band.mul(1.5)));
    material.opacityNode = this.there;
    this.sheet = new Mesh(plane, material);
    this.sheet.castShadow = true;
    this.group.add(this.sheet);
    this.fans = Array.from({ length: eyes }, () => {
      const eye = uniform(new Vector3());
      const mesh = new Mesh(new PlaneGeometry(1, 1, 1, 8), this.fan(eye));
      mesh.frustumCulled = false;
      return { mesh, eye };
    });
    this.group.visible = false;
  }
  get beams() {
    return this.fans.map(({ mesh }) => mesh);
  }

  /** Light from one eye, spread out into a line across the page. */
  private fan(eye: ReturnType<typeof uniform<"vec3", Vector3>>) {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    const [across, along] = [uv().x, uv().y];
    const way = this.right.sub(this.left).normalize();
    const start = eye.add(way.mul(across.sub(0.5).mul(0.2)));
    material.positionNode = mix(
      start,
      mix(this.left, this.right, across),
      along,
    );
    const rim = smoothstep(0, 0.1, across).mul(smoothstep(1, 0.9, across));
    const haze = mx_noise_float(
      positionWorld.mul(2.6).add(vec3(0, this.time.mul(-0.25), 0)),
    )
      .mul(0.35)
      .add(0.8);
    material.colorNode = vec3(1, 0.93, 0.84)
      .mul(rim)
      .mul(haze)
      .mul(mix(float(0.3), float(0.1), along))
      .mul(this.power);
    return material;
  }

  private at = new Vector3();
  /** `paper` brings it in, `scan` is how far it has been read, both from 0 to 1. */
  step(
    dt: number,
    { paper, scan }: { paper: number; scan: number },
    eyes: Object3D[],
    seeing: boolean,
  ) {
    const { group, sheet, tall } = this;
    this.time.value += dt;
    group.visible = paper > 0.004;
    this.there.value = Math.min(1, paper * 1.8);
    const reading = seeing && scan > 0.004 && scan < 0.996 ? paper : 0;
    this.power.value += (reading - this.power.value) * (1 - Math.exp(-dt * 9));
    for (const { mesh } of this.fans)
      mesh.visible = group.visible && this.power.value > 0.004;
    if (!group.visible) return;
    const away = 1 - paper;
    const t = this.time.value;
    group.position.set(
      (tall ? 0.02 : -1.12) - away * 0.5,
      (tall ? 1.98 : 2.5) - away * 1.5 + Math.sin(t * 0.9) * 0.018,
      tall ? 1.7 : 1.5,
    );
    group.rotation.set(
      -0.12 - away * 0.5,
      (tall ? 0.06 : 0.34) + away * 1.1 + Math.sin(t * 0.7) * 0.015,
      0.015 - away * 0.2,
    );
    group.updateMatrixWorld(true);
    const down = line(scan);
    this.read.value = down;
    const y = HIGH * (0.5 - Math.min(1, Math.max(0, down)));
    const point = (x: number, to: Vector3) =>
      to.set(x, y, bend(x, y) + 0.012).applyMatrix4(sheet.matrixWorld);
    point(-WIDE / 2, this.left.value);
    point(WIDE / 2, this.right.value);
    point(0, this.spot);
    this.fans.forEach(({ eye }, i) => {
      eye.value.copy(this.at.setFromMatrixPosition(eyes[i].matrixWorld));
    });
  }

  dispose() {
    this.print.dispose();
    for (const mesh of [this.sheet, ...this.beams]) {
      mesh.geometry.dispose();
      (mesh.material as MeshBasicNodeMaterial).dispose();
    }
  }
}
