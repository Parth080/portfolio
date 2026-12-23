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
        {skills.map(({ group, how, items }) => (
          <div key={group} className="skills-group">
            <h3 className="skills-name">{group}</h3>
            <ul className="skills-items">
              {items.map((item) => (
                <li key={item} data-say={item} className="tool">
                  {item}
                </li>
              ))}
            </ul>
            <p className="skills-how">{how}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
