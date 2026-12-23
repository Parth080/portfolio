import { color, mx_noise_float, positionLocal, uniform } from "three/tsl";
import {
  AdditiveBlending,
  Color,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  type NodeFrame,
  type NodeMaterial,
} from "three/webgpu";

/** The one strong colour on the whole site. */
export const ORANGE = "#ff5a1f";
export const LAMP = "#ffeedd";

export type Skin =
  | "shell"
  | "steel"
  | "satin"
  | "graphite"
  | "rubber"
  | "black"
  | "void"
  | "light"
  | "glass";
export type Skins = Record<Skin, NodeMaterial>;

export function createSkins(): Skins {
  /** How brightly a part shines. Every mesh brings its own. */
  const lit = uniform(1).onObjectUpdate(
    ({ object }: NodeFrame) => object?.userData.lit ?? 0,
  );

  // Satin paint under a clear coat: soft colour, sharp reflections.
  const shell = new MeshPhysicalNodeMaterial({
    color: ORANGE,
    clearcoat: 1,
    clearcoatRoughness: 0.13,
  });
  shell.roughnessNode = mx_noise_float(positionLocal.mul(90))
    .mul(0.05)
    .add(0.46);

  const steel = new MeshStandardNodeMaterial({
    color: "#d5d8de",
    metalness: 1,
    roughness: 0.2,
  });
  // Fine lines around the turned parts.
  const satin = new MeshStandardNodeMaterial({
    color: "#aeb3bb",
    metalness: 1,
  });
  satin.roughnessNode = mx_noise_float(positionLocal.xy.length().mul(420))
    .mul(0.1)
    .add(0.36);

  const graphite = new MeshPhysicalNodeMaterial({
    color: "#17191e",
    roughness: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
  });
  const rubber = new MeshStandardNodeMaterial({
    color: "#0d0e11",
    roughness: 0.82,
  });
  const black = new MeshPhysicalNodeMaterial({
    color: "#020305",
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  const hole = new MeshStandardNodeMaterial({
    color: "#020203",
    roughness: 1,
  });

  const light = new MeshBasicNodeMaterial();
  light.colorNode = color(new Color(LAMP)).mul(lit.mul(2.3).add(0.015));

  // Only its reflections show, on top of whatever is behind it.
  const glass = new MeshPhysicalNodeMaterial({
    color: "#000000",
    roughness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  return {
    shell,
    steel,
    satin,
    graphite,
    rubber,
    black,
    void: hole,
    light,
    glass,
  };
}
