import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PMREMGenerator,
  Scene,
  type WebGPURenderer,
} from "three/webgpu";
import type { Skins } from "./skins";

/** A dark room with a few soft boxes in it: what the paint and the metal reflect. */
function room() {
  const scene = new Scene();
  const box = new BoxGeometry();
  const add = (
    [x, y, z]: [number, number, number],
    [w, h, d]: [number, number, number],
    tone: string,
    power: number,
  ) => {
    const material = new MeshBasicNodeMaterial({
      color: new Color(tone).multiplyScalar(power),
    });
    const mesh = new Mesh(box, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    scene.add(mesh);
    return material;
  };
  const walls = add([0, 4, 0], [30, 18, 30], "#121a28", 0.5);
  walls.side = BackSide;
  // Overhead, a little to the front.
  add([-1, 10.5, 3], [9, 0.2, 5], "#ffffff", 9);
  // A tall strip on the left, close to the camera.
  add([-10, 4.5, 6], [0.3, 8, 2.2], "#fff1e2", 7);
  // Two cool ones behind, for the edges.
  add([11, 4, -5], [0.3, 9, 3], "#9cc3ff", 10);
  add([-9, 4, -9], [2.5, 8, 0.3], "#7ba9ff", 5);
  // Low and wide in front, so the lower halves are not lost.
  add([3, 0.6, 13], [9, 0.8, 0.3], "#cfdcf2", 1.6);
  return scene;
}

export function createLight(
  renderer: WebGPURenderer,
  scene: Scene,
  skins: Skins,
  small: boolean,
) {
  const pmrem = new PMREMGenerator(renderer);
  const boxes = room();
  const target = pmrem.fromScene(boxes, 0.02);
  // Only the robot reflects the room: the floor has a real mirror instead.
  const shiny = Object.values(skins).filter(
    (skin) => skin instanceof MeshStandardNodeMaterial,
  );
  for (const skin of shiny) skin.envMap = target.texture;
  pmrem.dispose();
  boxes.traverse((o) => {
    if (o instanceof Mesh) (o.material as MeshBasicNodeMaterial).dispose();
  });

  const key = new DirectionalLight("#fff0de", 2.7);
  key.position.set(-4.4, 7.4, 6.2);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  const lens = key.shadow.camera;
  [lens.left, lens.right, lens.top, lens.bottom] = [-3.6, 3.6, 3.6, -3.6];
  [lens.near, lens.far] = [1, 22];
  key.target.position.set(0, 1.9, 0);

  const rim = new DirectionalLight("#8fbaff", 4.2);
  rim.position.set(6.5, 4.6, -6);
  rim.target.position.set(0, 1.8, 0);
  const back = new DirectionalLight("#6f9dff", 1.8);
  back.position.set(-6, 5, -7);
  back.target.position.set(0, 1.8, 0);
  const fill = new HemisphereLight("#c9d8f2", "#0b0f18", 0.22);
  scene.add(key, key.target, rim, rim.target, back, back.target, fill);

  return {
    key,
    rim,
    back,
    fill,
    /** 0 is a dark room, 1 the full light. */
    power(k: number) {
      key.intensity = 2.7 * k;
      rim.intensity = 4.2 * k;
      back.intensity = 1.8 * k;
      fill.intensity = 0.22 * k;
      for (const skin of shiny) skin.envMapIntensity = 0.5 * k;
    },
    dispose() {
      target.dispose();
      key.dispose();
    },
  };
}
export type Light = ReturnType<typeof createLight>;
