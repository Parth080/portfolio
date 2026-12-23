import { skills } from "@/content/profile";

export function Tools() {
  return (
    <section
      data-shot="tools"
      className="shell flex min-h-svh calm:min-h-0 flex-col justify-center py-28 lg:py-24"
    >
      <h2 className="display text-display">What I build with</h2>
      <dl className="mt-10 grid gap-6 lg:mt-12 lg:w-[56%] calm:lg:w-full calm:lg:grid-cols-2 calm:lg:gap-x-16">
        {skills.map(({ group, items }) => (
          <div
            key={group}
            className="grid gap-x-8 gap-y-1 sm:grid-cols-[8rem_1fr]"
          >
            <dt className="text-muted sm:pt-[0.25em]">{group}</dt>
            <dd className="flex flex-wrap gap-x-[1.1em] gap-y-0.5 text-[clamp(1.25rem,1.05rem+0.55vw,1.75rem)] leading-[1.35] font-medium tracking-[-0.02em]">
              {items.map((item) => (
                <span key={item} data-say={item} className="tool">
                  {item}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
