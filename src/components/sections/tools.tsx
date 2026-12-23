import { skills } from "@/content/profile";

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
          <div key={group}>
            <h3 className="text-heading font-semibold tracking-[-0.02em]">
              {group}
            </h3>
            <p className="mt-0.5 text-muted">{how}</p>
            <ul className="skills-items">
              {items.map((item) => (
                <li key={item}>
                  <span data-say={item} className="tool">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
