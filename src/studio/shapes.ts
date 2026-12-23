import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  mergeGeometries,
  toCreasedNormals,
} from "three/addons/utils/BufferGeometryUtils.js";
import {
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  Quaternion,
  Shape,
  ShapePath,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three/webgpu";
import type { Skin, Skins } from "./skins";

export type V3 = [x: number, y: number, z: number];
type Place = { at?: V3; turn?: V3; size?: number | V3 };

/** Collects simple solids and fuses them into one mesh per material. */
export class Model {
  private solids = new Map<Skin, BufferGeometry[]>();

  add(
    skin: Skin,
    solid: BufferGeometry,
    { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place = {},
  ) {
    const scale =
      typeof size === "number"
        ? new Vector3(size, size, size)
        : new Vector3(...size);
    const loose = solid.index ? solid.toNonIndexed() : solid;
    loose.deleteAttribute("uv");
    loose.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...turn)),
        scale,
      ),
    );
    this.solids.set(skin, [...(this.solids.get(skin) ?? []), loose]);
    return this;
  }

  /** `data` is shared by every mesh of a part, so lighting the part up is one assignment. */
  build(skins: Skins, data: { lit: number }) {
    const group = new Group();
    for (const [skin, solids] of this.solids) {
      const mesh = new Mesh(mergeGeometries(solids), skins[skin]);
      mesh.castShadow = skin !== "glass" && skin !== "light";
      mesh.receiveShadow = true;
      mesh.userData = data;
      group.add(mesh);
      for (const solid of solids) solid.dispose();
    }
    return group;
  }
}

export const block = (w: number, h: number, d: number, r: number, detail = 5) =>
  new RoundedBoxGeometry(w, h, d, detail, r);
export const rod = (r: number, h: number, r2 = r, detail = 40) =>
  toCreasedNormals(new CylinderGeometry(r2, r, h, detail), 0.7);
export const pill = (r: number, length: number) =>
  new CapsuleGeometry(r, length, 8, 28);
export const ball = (r: number) => new SphereGeometry(r, 36, 24);
export const hoop = (radius: number, thickness: number, arc = Math.PI * 2) =>
  new TorusGeometry(radius, thickness, 16, 64, arc);

/** Spins a chamfered profile of [radius, height] points around the y axis. */
export function turned(
  profile: [r: number, y: number][],
  chamfer = 0.02,
  detail = 64,
) {
  const at = profile.map(([x, y]) => new Vector2(x, y));
  // Anticlockwise profiles face outwards; turn the others round rather than render them inside out.
  const area = at.reduce(
    (sum, p, i) => sum + p.cross(at[(i + 1) % at.length]),
    0,
  );
  if (area < 0) at.reverse();
  const points: Vector2[] = [];
  at.forEach((p, i) => {
    const [before, after] = [at[i - 1], at[i + 1]];
    if (!before || !after) {
      points.push(p);
      return;
    }
    const cut = (to: Vector2) =>
      p.clone().lerp(to, Math.min(0.45, chamfer / p.distanceTo(to)));
    points.push(
      cut(before),
      p.clone().lerp(cut(before).add(cut(after)).multiplyScalar(0.5), 0.55),
      cut(after),
    );
  });
  return toCreasedNormals(new LatheGeometry(points, detail), 0.75);
}

/** A flat-backed ring lying in the xz plane, open in the middle. */
export const ring = (
  outer: number,
  inner: number,
  height: number,
  chamfer = 0.025,
) =>
  turned(
    [
      [inner, 0],
      [outer, 0],
      [outer, height],
      [inner, height],
      [inner, 0],
    ],
    chamfer,
  );

export function extrude(
  shapes: Shape | Shape[],
  depth: number,
  bevel = 0.02,
  curve = 10,
) {
  const solid = new ExtrudeGeometry(shapes, {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: curve,
  });
  solid.translate(0, 0, bevel);
  return flatFaces(toCreasedNormals(solid, 0.55));
}

/** Smoothing the bevel also bends the light on the front and back, so those get their straight normals back. */
function flatFaces(solid: BufferGeometry) {
  const { position, normal } = solid.attributes;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const { z } = b.cross(c).normalize();
    if (Math.abs(z) > 0.9999)
      for (let k = 0; k < 3; k++) normal.setXYZ(i + k, 0, 0, Math.sign(z));
  }
  return solid;
}

function roundedRect(w: number, h: number, r: number) {
  const [x, y] = [w / 2, h / 2];
  const s = new Shape();
  s.moveTo(-x + r, -y)
    .lineTo(x - r, -y)
    .absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** A rounded panel facing +z, its back at z = 0. */
export const plate = (
  w: number,
  h: number,
  r: number,
  depth: number,
  bevel = 0.02,
) => extrude(roundedRect(w, h, r), depth, bevel, 12);

/** A curved band, for claws. Angles in radians, anticlockwise from +x. */
export function band(
  inner: number,
  outer: number,
  from: number,
  to: number,
  depth: number,
) {
  const s = new Shape();
  s.absarc(0, 0, outer, from, to, false);
  s.absarc(0, 0, inner, to, from, true);
  s.closePath();
  return extrude(s, depth, 0.03, 20);
}

/** How far a pebble's front stands out at a point: the same curve in every direction, with no flat faces. */
export const bulge =
  (w: number, h: number, d: number, n: number) => (x: number, y: number) =>
    (d / 2) *
    Math.max(0, 1 - Math.abs((2 * x) / w) ** n - Math.abs((2 * y) / h) ** n) **
      (1 / n);

/** A box without edges. The higher `n`, the boxier. */
export function pebble(w: number, h: number, d: number, n = 4.2, detail = 44) {
  const [a, b, c] = [w / 2, h / 2, d / 2];
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const sides = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ].map((v) => new Vector3(...v));
  for (const out of sides) {
    const across = new Vector3(out.y, out.z, out.x);
    const up = out.clone().cross(across);
    const first = position.length / 3;
    for (let i = 0; i <= detail; i++)
      for (let k = 0; k <= detail; k++) {
        // Evenly spread angles keep the corners as fine as the middle.
        const [u, v] = [i, k].map((t) =>
          Math.tan(((t / detail) * 2 - 1) * (Math.PI / 4)),
        );
        const way = out
          .clone()
          .addScaledVector(across, u)
          .addScaledVector(up, v)
          .normalize();
        // Push the corners of the grid out to where the shape has its own.
        way.set(way.x * a, way.y * b, way.z * c);
        const r =
          (Math.abs(way.x / a) ** n +
            Math.abs(way.y / b) ** n +
            Math.abs(way.z / c) ** n) **
          (-1 / n);
        const at = way.multiplyScalar(r);
        position.push(at.x, at.y, at.z);
        const steep = (q: number, size: number) =>
          (Math.sign(q) * Math.abs(q / size) ** (n - 1)) / size;
        const facing = new Vector3(
          steep(at.x, a),
          steep(at.y, b),
          steep(at.z, c),
        ).normalize();
        normal.push(facing.x, facing.y, facing.z);
      }
    const row = detail + 1;
    for (let i = 0; i < detail; i++)
      for (let k = 0; k < detail; k++) {
        const o = first + i * row + k;
        index.push(o, o + row, o + 1, o + 1, o + row, o + row + 1);
      }
  }
  const solid = new BufferGeometry();
  solid.setAttribute("position", new Float32BufferAttribute(position, 3));
  solid.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  solid.setIndex(index);
  return solid;
}

/** A thin line around a pebble at height `y`, where two halves of a shell meet. */
export function seam(
  [w, h, d, n]: readonly [number, number, number, number],
  y: number,
) {
  const k = (1 - Math.abs((2 * y) / h) ** n) ** (1 / n);
  return pebble(w * k + 0.002, 0.012, d * k + 0.002, n, 30);
}

/** A pane with round corners that follows a curved front, `lift` in front of it, its edge rolled down into it. */
export function pane(
  w: number,
  h: number,
  n: number,
  front: (x: number, y: number) => number,
  lift: number,
  rows = 26,
  around = 112,
) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const edge = (a: number) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n);
    return [c * r * (w / 2), s * r * (h / 2)];
  };
  // The last row goes straight down into whatever it lies on, so the edge is one clean line.
  for (let i = 0; i <= rows + 1; i++) {
    // Closer together towards the edge, where it curves.
    const t = i > rows ? 1 : 1 - (1 - i / rows) ** 1.7;
    const deep = i > rows ? -0.05 : lift * (0.25 + 0.75 * (1 - t ** 26) ** 0.5);
    for (let k = 0; k <= around; k++) {
      const [ex, ey] = edge((k / around) * Math.PI * 2);
      const [x, y] = [ex * t, ey * t];
      position.push(x, y, front(x, y) + deep);
      uv.push(x / w + 0.5, y / h + 0.5);
      if (i > rows || k === around) continue;
      const o = i * (around + 1) + k;
      const next = o + around + 1;
      index.push(o, next, o + 1, o + 1, next, next + 1);
    }
  }
  const sheet = new BufferGeometry();
  sheet.setAttribute("position", new Float32BufferAttribute(position, 3));
  sheet.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  sheet.setIndex(index);
  sheet.computeVertexNormals();
  return sheet;
}

/** Turns stored outlines (y pointing up) into shapes. */
export function outlines(path: string, unit: number) {
  const sheet = new ShapePath();
  let [x, y] = [0, 0];
  for (const [, command, rest] of path.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map((v) => Number(v) * unit);
    if (command === "H") {
      x = n[0];
      sheet.lineTo(x, y);
    } else if (command === "V") {
      y = n[0];
      sheet.lineTo(x, y);
    } else if (command === "Q")
      for (let i = 0; i < n.length; i += 4) {
        [x, y] = [n[i + 2], n[i + 3]];
        sheet.quadraticCurveTo(n[i], n[i + 1], x, y);
      }
    // Points after the first one of a move are lines.
    else
      for (let i = 0; i < n.length; i += 2) {
        [x, y] = [n[i], n[i + 1]];
        if (command === "M" && i === 0) sheet.moveTo(x, y);
        else sheet.lineTo(x, y);
      }
  }
  return sheet.toShapes();
}
