import type { CSSProperties, ReactNode } from "react";
import { SceneRobot } from "@/components/scene-robot";
import { Voice } from "@/components/studio/voice";
import { Topics } from "@/components/topics";
import { fields, story } from "@/content/profile";
import { reached } from "@/studio/document";
import { SCAN, type ShotName, STUDY } from "@/studio/shots";

/** What some of the scenes show besides their text. */
const extras: Partial<Record<ShotName, ReactNode>> = {
  voice: <Voice />,
  page: <Fields />,
};

/** The name of a topic as part of an address. */
const idOf = (topic: string) => topic.toLowerCase().replaceAll(" ", "-");

/**
 * What I do and what came of it, one scene each. The words light up as the page scrolls. The scene about my research
 * goes through several topics: their texts take turns, and each has a stop of its own on the page.
 */
export function Story() {
  return story.map(({ shot, does, told }) => {
    const topics = told.flatMap((one) => ("topic" in one ? [one.topic] : []));
    const several = topics.length > 0;
    return (
      <section
        key={shot}
        data-shot={shot}
        className="scene"
        style={
          several
            ? ({
                "--long": topics.length * STUDY,
                "--topics": topics.length,
              } as CSSProperties)
            : undefined
        }
      >
        {topics.map((topic, i) => (
          <span
            key={topic}
            id={idOf(topic)}
            className="scene-stop"
            style={{ "--at": (i + 0.55) * STUDY } as CSSProperties}
          />
        ))}
        <div className="scene-view shell">
          <div className="scene-text" data-text="">
            <h2 className="scene-does display">{does}</h2>
            {several && (
              <nav className="topics" aria-label="What I looked into">
                {topics.map((topic, i) => (
                  <a
                    key={topic}
                    href={`#${idOf(topic)}`}
                    data-along=""
                    className="topics-name"
                    aria-current={i === 0 ? "true" : undefined}
                  >
                    {topic}
                  </a>
                ))}
              </nav>
            )}
            <div className="scene-told">
              {told.map((one, i) => (
                <div
                  key={one.label}
                  className="scene-part"
                  data-told={i === 0 ? "" : undefined}
                  style={{ "--n": i } as CSSProperties}
                >
                  {"topic" in one && (
                    <h3 className="scene-topic">{one.topic}</h3>
                  )}
                  <Words>{one.did}</Words>
                </div>
              ))}
            </div>
            {extras[shot]}
          </div>
          {told.map(({ figure, label }, i) => (
            <div
              key={label}
              className="scene-result"
              style={{ "--n": i } as CSSProperties}
            >
              {/* In the scene this hangs over the giant figure: see FigureLabels. */}
              <p className="scene-label" data-label="">
                {label}
                <span className="sr-only">: {figure}</span>
              </p>
              <p className="scene-figure" aria-hidden="true">
                {figure}
              </p>
            </div>
          ))}
          <SceneRobot of={shot} />
        </div>
        {several && <Topics />}
      </section>
    );
  });
}

function Words({ children }: { children: string }) {
  return (
    <p className="scene-did">
      {children.split(" ").map((word, i) => (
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
  );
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
