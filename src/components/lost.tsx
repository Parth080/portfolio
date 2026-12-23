import Link from "next/link";
import { PageFade } from "./page-fade";
import { SceneRobot } from "./scene-robot";

/** What stands at an address with nothing behind it. The 404 itself stands in the room. */
export function Lost() {
  return (
    <PageFade>
      <div data-shot="lost" className="scene-view shell">
        <div className="scene-text">
          <h1 className="scene-does display">
            There’s nothing at this address.
          </h1>
          <p className="scene-did">
            The link may be old, or the project was taken down.
          </p>
          <Link href="/" className="button button-solid mt-8">
            Go to the start
          </Link>
        </div>
        <p className="scene-figure" aria-hidden="true">
          404
        </p>
        <SceneRobot of="lit" />
      </div>
    </PageFade>
  );
}
