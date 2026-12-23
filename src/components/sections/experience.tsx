import type { CSSProperties } from "react";
import { Walk } from "@/components/walk";
import { roles } from "@/content/profile";
import { walkOf } from "@/studio/shots";

const stops = roles.map(({ did }) => did.length);
const { from, long } = walkOf(stops);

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
      data-stops={stops.join(" ")}
      className="career"
      style={{ "--long": long } as CSSProperties}
      aria-labelledby="experience-title"
    >
      {roles.map(({ id }, i) => (
        <span
          key={id}
          id={id}
          className="career-stop"
          style={{ "--at": from[i] } as CSSProperties}
        />
      ))}
      <div className="career-view shell">
        <h2 id="experience-title" className="career-title display">
          Where I built it
        </h2>
        <ol className="career-roles" data-text="">
          {roles.map(({ id, company, title, when, where, did }) => (
            <li key={id} data-say={company} className="career-role">
              <h3 className="career-company display">{company}</h3>
              <p className="career-job">{title}</p>
              <p className="text-muted">
                {when}, {where}
              </p>
              <dl className="career-did">
                {did.map(({ what, how, sign, form }) => (
                  <div key={what} data-say={sign} data-form={form}>
                    <dt>{what}</dt>
                    <dd>{how}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
        <nav className="career-index" aria-label="Places">
          {roles.map(({ id, company, short }) => (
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
