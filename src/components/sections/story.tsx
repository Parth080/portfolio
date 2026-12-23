import type { CSSProperties, ReactNode } from "react";
import { SceneRobot } from "@/components/scene-robot";
import { Voice } from "@/components/studio/voice";
import { fields, findings, story } from "@/content/profile";
import { reached } from "@/studio/document";
import { SCAN } from "@/studio/shots";

/** What some of the scenes show besides their text. */
const extras: Partial<Record<(typeof story)[number]["shot"], ReactNode>> = {
  voice: <Voice />,
  page: <Fields />,
  doubt: <Findings />,
};

/** What I do and what came of it, one scene each. The words light up as the page scrolls. */
export function Story() {
  return story.map(({ shot, does, did, figure, label }) => (
    <section key={shot} data-shot={shot} className="scene">
      <div className="scene-view shell">
        <div className="scene-text" data-text="">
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
          {extras[shot]}
        </div>
        <div className="scene-result">
          {/* In the scene this hangs over the giant figure: see FigureLabels. */}
          <p className="scene-label" data-label="">
            {label}
            <span className="sr-only">: {figure}</span>
          </p>
          <p className="scene-figure" aria-hidden="true">
            {figure}
          </p>
        </div>
        <SceneRobot of={shot} />
      </div>
    </section>
  ));
}

/** What comes out of the document. Each value appears when the reading gets to it. */
function Fields() {
  return (
    <dl className="fields">
      {fields.map(({ name, value, from }) => (
        <div
          key={name}
          style={
            {
              "--at": SCAN[0] + reached(from) * (SCAN[1] - SCAN[0]),
            } as CSSProperties
          }
        >
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Findings() {
  return (
    <dl className="findings">
      {findings.map(({ of, found }) => (
        <div key={of}>
          <dt>{of}</dt>
          <dd>{found}</dd>
        </div>
      ))}
    </dl>
  );
}
