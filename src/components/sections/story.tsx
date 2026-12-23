import type { CSSProperties } from "react";
import { SceneRobot } from "@/components/scene-robot";
import { Voice } from "@/components/studio/voice";
import { story } from "@/content/profile";

/** What I do and what came of it, one scene each. The words light up as the page scrolls. */
export function Story() {
  return story.map(({ shot, does, did, figure }) => (
    <section key={shot} data-shot={shot} className="scene">
      <div className="scene-view shell">
        <div className="scene-text">
          <h2 className="scene-does display">{does}</h2>
          <p className="scene-did">
            {did.split(" ").map((word, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed text, never reordered
                key={i}
                className="word"
                style={{ "--i": i } as CSSProperties}
              >
                {word}{" "}
              </span>
            ))}
          </p>
          {shot === "read" && <Voice />}
        </div>
        <p className="scene-figure" aria-hidden="true">
          {figure}
        </p>
        <SceneRobot of={shot} />
      </div>
    </section>
  ));
}
