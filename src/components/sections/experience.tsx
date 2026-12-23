import type { CSSProperties } from "react";
import { Walk } from "@/components/walk";
import { education, roles } from "@/content/profile";

const places = [...roles, education];

/**
 * The robot walks through one frame of light per place, and every frame changes the text as it passes over it.
 * The section is as tall as the walk is long, and the empty spans are where it stops. Without 3D, or where
 * there is no room for it, this is a list.
 */
export function Experience() {
  return (
    <section
      id="experience"
      data-shot="work"
      data-count={places.length}
      className="career"
      style={{ "--count": places.length } as CSSProperties}
      aria-labelledby="experience-title"
    >
      {places.map(({ id }, i) => (
        <span
          key={id}
          id={id}
          className="career-stop"
          style={{ "--i": i } as CSSProperties}
        />
      ))}
      <div className="career-view shell">
        <h2 id="experience-title" className="career-title display">
          Where I built it
        </h2>
        <ol className="career-roles" data-text="">
          {places.map(({ id, company, title, when, where, did }) => (
            <li key={id} data-say={company} className="career-role">
              <h3 className="career-company display">{company}</h3>
              <p className="career-job">{title}</p>
              <p className="text-muted">
                {when}, {where}
              </p>
              <dl className="career-did">
                {did.map(({ what, how }) => (
                  <div key={what}>
                    <dt>{what}</dt>
                    <dd>{how}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
        <nav className="career-index" aria-label="Places">
          {places.map(({ id, company, short }) => (
            <a key={id} href={`#${id}`} data-along="" className="career-link">
              <span>{short ?? company}</span>
            </a>
          ))}
        </nav>
      </div>
      <Walk />
    </section>
  );
}
