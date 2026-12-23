/** A picture of the robot for a scene, for visitors who don't get the 3D one. Nobody else downloads it. */
export function SceneRobot({ of }: { of: string }) {
  return (
    <div
      className="scene-robot"
      style={{ backgroundImage: `url("/studio/${of}.webp")` }}
      aria-hidden="true"
    />
  );
}
