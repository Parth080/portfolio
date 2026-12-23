import {
  cameraPosition,
  clamp,
  exp,
  length,
  max,
  mix,
  mx_noise_float,
  normalize,
  oneMinus,
  output,
  positionWorld,
  reflector,
  screenUV,
  smoothstep,
  textureBicubicLevel,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  CircleGeometry,
  Mesh,
  MeshLambertNodeMaterial,
  type Node,
} from "three/webgpu";

/** Light on the back wall, and how far to the right of the middle it falls. */
export const glow = uniform(1);
export const glowAt = uniform(0);

// The tone curve takes the smallest channel off dark colours, which would leave only their blue. These allow for it.
const DEEP = vec3(0.0128, 0.0131, 0.014);
const HAZE = vec3(0.0135, 0.0155, 0.0215);

/** The wall behind everything, in the direction `way`: dark, with a wide soft light low down on it. */
export const wall = (way: Node<"vec3">) => {
  const side = way.x.div(max(way.z.negate(), 0.05)).sub(glowAt);
  const high = max(way.y, 0);
  const pool = exp(side.mul(side).mul(-1.1).sub(high.mul(high).mul(9)));
  return DEEP.add(HAZE.mul(pool).mul(glow)).add(
    HAZE.mul(0.16).mul(exp(high.mul(-5))),
  );
};

/** A black lacquered floor. It mirrors what stands on it, softer the further away, and ends in the dark. */
export function createFloor(sharp: number) {
  const mirror = reflector({ resolutionScale: sharp, generateMipmaps: true });
  const flat = positionWorld.xz;
  // Not perfectly even: that is what makes it a floor and not a mirror.
  const grain = mx_noise_float(flat.mul(1.6))
    .mul(0.6)
    .add(mx_noise_float(flat.mul(vec2(7, 9))).mul(0.4));
  mirror.uvNode = screenUV
    .flipX()
    .add(vec2(0, grain.mul(0.0016)))
    .clamp(0.002, 0.998);
  const line = positionWorld.sub(cameraPosition);
  const away = length(line);
  const soft = clamp(grain.mul(0.5).add(2.1), 0, 4);
  const seen = textureBicubicLevel(mirror, soft).rgb;
  const steep = clamp(line.y.negate().div(away), 0, 1);
  const flatness = oneMinus(steep).pow(3);
  const share = mix(0.26, 0.72, flatness);
  // The key light makes a pool on the floor, with the shadow in it.
  const pool = exp(flat.dot(flat).mul(-0.085));

  const material = new MeshLambertNodeMaterial();
  material.colorNode = vec3(0.0052, 0.0062, 0.0082).add(
    vec3(0.024, 0.027, 0.034).mul(pool),
  );
  material.emissiveNode = seen.mul(share);
  // Far away it turns into the wall.
  const horizon = wall(normalize(vec3(line.x, 0, line.z)));
  const lost = smoothstep(10, 46, away);
  material.outputNode = vec4(mix(output.rgb, horizon, lost), 1);
  const mesh = new Mesh(new CircleGeometry(90, 64), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  mesh.add(mirror.target);
  return {
    mesh,
    dispose() {
      mirror.dispose();
      material.dispose();
      mesh.geometry.dispose();
    },
  };
}
