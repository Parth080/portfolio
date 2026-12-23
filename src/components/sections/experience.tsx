import { education, roles } from "@/content/profile";

const rows = [
  ...roles.map((role) => ({ ...role, say: role.company })),
  {
    company: education.school,
    title: education.award,
    when: education.when,
    where: null,
    did: null,
    say: "IIIT Dharwad",
  },
];

export function Experience() {
  return (
    <section
      id="experience"
      data-shot="work"
      className="shell py-28 lg:py-40"
      aria-labelledby="experience-title"
    >
      <h2 id="experience-title" className="display text-display">
        Where I did it
      </h2>
      <ol className="mt-10 lg:mt-16 lg:w-[62%] calm:lg:w-full">
        {rows.map(({ company, title, when, where, did, say }) => (
          <li
            key={`${company} ${when}`}
            data-say={say}
            className="row grid gap-x-10 gap-y-2 py-8 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
          >
            <div>
              <h3 className="display text-title">{company}</h3>
              <p className="mt-1.5 text-lead">{title}</p>
            </div>
            <div className="max-w-[34rem]">
              <p className="xl:pt-2.5">
                {when}
                {where && `, ${where}`}
              </p>
              {did && <p className="mt-2 text-muted">{did}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
