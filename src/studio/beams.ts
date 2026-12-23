import {
  cameraPosition,
  dot,
  float,
  mx_noise_float,
  normalize,
  normalWorld,
  positionLocal,
  positionWorld,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  type Object3D,
} from "three/webgpu";

const LONG = 7;

/** Light from the eyes, seen in the haze of the room. */
export class Beams {
  readonly power = uniform(0);
  private time = uniform(0);
  private group = new Group();
  private material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
  private cone = new CylinderGeometry(1.15, 0.13, LONG, 48, 1, true)
    .translate(0, LONG / 2, 0)
    .rotateX(Math.PI / 2);

  constructor(eyes: Object3D[]) {
    const along = positionLocal.z.div(LONG);
    // Thick in the middle, gone at the rim.
    const facing = dot(
      normalize(cameraPosition.sub(positionWorld)),
      normalWorld,
    ).abs();
    const body = smoothstep(0, 0.9, facing).pow(1.6);
    const haze = mx_noise_float(
      positionWorld.mul(1.4).add(vec3(0, this.time.mul(-0.12), 0)),
    )
      .mul(0.4)
      .add(0.75);
    this.material.colorNode = vec3(1, 0.93, 0.84)
      .mul(body)
      .mul(haze)
      .mul(float(1).sub(along).clamp(0, 1).pow(1.7))
      .mul(0.34)
      .mul(this.power);
    for (const eye of eyes) {
      const mesh = new Mesh(this.cone, this.material);
      mesh.position.z = 0.12;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      eye.add(mesh);
      this.meshes.push(mesh);
    }
  }
  private meshes: Mesh[] = [];

  step(dt: number, power: number) {
    this.time.value += dt;
    this.power.value = power;
    for (const mesh of this.meshes) mesh.visible = power > 0.002;
  }
  dispose() {
    this.material.dispose();
    this.cone.dispose();
  }
}
