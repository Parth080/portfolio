import {
  abs,
  color,
  length,
  max,
  min,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
} from "three/tsl";
import {
  Color,
  Group,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Texture,
} from "three/webgpu";
import type { Shot } from "./shots";
import { LAMP } from "./skins";

/** One cover in metres, how far from the robot they stand, and how high. */
export const COVER = { wide: 2.88, high: 1.8, out: 2.75, up: 1.14, round: 0.1 };

/** The angle between two covers. A few stand next to each other in front, many go all the way round. */
export const apart = (count: number) =>
  Math.min(Math.PI / 3, (Math.PI * 2) / Math.max(1, count));

/** What the page needs to know to lie exactly on top of a cover. */
export type Placed = {
  /** 0 to 1: how close it is to being the one in front. */
  near: number;
  /** A CSS transform for an element `COVER.wide` by `COVER.high`, or null when it cannot be seen. */
  place: ((wide: number) => string) | null;
};

/** The project covers, standing around the robot like screens. */
export class Covers {
  readonly group = new Group();
  private all: {
    picture: HTMLImageElement;
    mesh: Mesh;
    print: Texture;
    on: { value: number };
  }[] = [];
  private pane = new PlaneGeometry(COVER.wide, COVER.high);

  /** Takes over the pictures on the page. */
  hang(pictures: HTMLImageElement[]) {
    const same =
      pictures.length === this.all.length &&
      pictures.every((picture, i) => picture === this.all[i].picture);
    if (same) return;
    this.clear();
    this.all = pictures.map((picture) => {
      const print = new Texture();
      print.colorSpace = SRGBColorSpace;
      print.minFilter = LinearMipmapLinearFilter;
      print.generateMipmaps = true;
      print.anisotropy = 8;
      print.flipY = false;
      const on = uniform(0);
      const mesh = new Mesh(this.pane, glass(print, on));
      mesh.visible = false;
      this.group.add(mesh);
      const one = { picture, mesh, print, on };
      const develop = async () => {
        // Safari calls a picture loaded before it is decoded, and a copy made by then is empty.
        await picture.decode();
        const image = await createImageBitmap(picture, {
          resizeWidth: 1024,
          resizeHeight: 640,
          resizeQuality: "high",
          imageOrientation: "flipY",
        });
        if (!this.all.includes(one)) return image.close();
        print.image = image;
        print.needsUpdate = true;
      };
      const ready = () => {
        develop().catch((error) =>
          console.warn("A project cover is missing from the scene.", error),
        );
      };
      if (picture.complete && picture.naturalWidth) ready();
      else picture.addEventListener("load", ready, { once: true });
      return one;
    });
  }

  aim({ ring, cover }: Shot) {
    const step = apart(this.all.length);
    this.all.forEach(({ mesh, print, on }, i) => {
      const turn = (i - cover) * step;
      // They come up out of the dark one after the other.
      const late = Math.min(1, Math.abs(i - cover) * 0.16);
      const k = Math.min(1, Math.max(0, (ring - late * 0.6) / 0.4));
      const up = 1 - (1 - k) ** 3;
      const out = COVER.out + (1 - up) * 2.2;
      mesh.position.set(
        Math.sin(turn) * out,
        COVER.up - (1 - up) * 0.5,
        Math.cos(turn) * out,
      );
      // Those at the sides turn a little toward the visitor. Those behind the robot stay out of sight.
      mesh.rotation.y = turn * 0.74;
      const seen = Math.min(1, Math.max(0, (Math.cos(turn) + 0.3) / 0.5));
      on.value = up * seen;
      mesh.visible = Boolean(print.image) && on.value > 0.002;
    });
  }

  private m = new Matrix4();
  private v = new Matrix4();
  /** Where the covers are on a page of `w` by `h`. */
  placed(
    { ring, cover }: Shot,
    camera: PerspectiveCamera,
    w: number,
    h: number,
  ) {
    const step = apart(this.all.length);
    return this.all.map(({ mesh }, i): Placed => {
      const near = Math.max(0, 1 - Math.abs(i - cover)) * Math.min(1, ring);
      const facing = Math.cos((i - cover) * step);
      if (ring < 0.05 || facing < 0.2) return { near, place: null };
      mesh.updateMatrixWorld();
      // From the element to the pane, to the lens, to the page.
      const seen = this.m
        .makeScale(w / 2, -h / 2, 1)
        .setPosition(w / 2, h / 2, 0)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
        .multiply(mesh.matrixWorld)
        .clone();
      return {
        near,
        place: (wide) => {
          const size = COVER.wide / wide;
          const e = seen
            .clone()
            .multiply(
              this.v
                .makeScale(size, -size, 1)
                .setPosition(-COVER.wide / 2, COVER.high / 2, 0),
            ).elements;
          // The page has no depth: drop what the third row and column would do.
          const line = [
            e[0],
            e[1],
            0,
            e[3],
            e[4],
            e[5],
            0,
            e[7],
            0,
            0,
            1,
            0,
            e[12],
            e[13],
            0,
            e[15],
          ].map((n) => +(n / e[15]).toFixed(8));
          line[10] = 1;
          return `matrix3d(${line.join()})`;
        },
      };
    });
  }

  private clear() {
    for (const { mesh, print } of this.all) {
      this.group.remove(mesh);
      (mesh.material as MeshBasicNodeMaterial).dispose();
      (print.image as ImageBitmap | null)?.close?.();
      print.dispose();
    }
    this.all = [];
  }
  dispose() {
    this.clear();
    this.pane.dispose();
  }
}

/** A picture that shines by itself, with round corners and a lit edge. */
function glass(
  print: Texture,
  on: ReturnType<typeof uniform<"float", number>>,
) {
  const material = new MeshBasicNodeMaterial({ transparent: true });
  const plain = uv();
  const inside = vec2(
    plain.x.sub(0.5).mul(COVER.wide),
    plain.y.sub(0.5).mul(COVER.high),
  );
  const corner = abs(inside).sub(
    vec2(COVER.wide / 2 - COVER.round, COVER.high / 2 - COVER.round),
  );
  const edge = length(max(corner, 0))
    .add(min(max(corner.x, corner.y), 0))
    .sub(COVER.round);
  const picture = texture(print, plain).rgb;
  const rim = smoothstep(-0.021, -0.009, edge);
  material.colorNode = picture
    .mul(1.12)
    .add(color(new Color(LAMP)).mul(rim.mul(0.5)))
    .mul(on);
  material.opacityNode = smoothstep(0.004, -0.004, edge).mul(
    smoothstep(0, 0.2, on),
  );
  return material;
}
