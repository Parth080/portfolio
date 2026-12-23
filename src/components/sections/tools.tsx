import { skills } from "@/content/profile";

/** The robot reads one after the other from its display, or whatever the pointer is on. */
export function Tools() {
  return (
    <section
      id="skills"
      data-shot="tools"
      className="skills shell"
      aria-labelledby="skills-title"
    >
      <h2 id="skills-title" className="display text-display">
        What I build with
      </h2>
      <div className="skills-list">
        {skills.map((sentence) => (
          <p key={sentence}>
            {sentence.split(/\[(.+?)\]/).map((part, i) =>
              i % 2 ? (
                <b key={part} data-say={part} className="tool">
                  {part}
                </b>
              ) : (
                part
              ),
            )}
          </p>
        ))}
      </div>
    </section>
  );
}
