import Link from "next/link";
import { PageFade } from "@/components/page-fade";
import { ProjectCarousel } from "@/components/projects";
import { Contact } from "@/components/sections/contact";
import { Experience } from "@/components/sections/experience";
import { Story } from "@/components/sections/story";
import { Tools } from "@/components/sections/tools";
import { FigureLabels } from "@/components/studio/figure-labels";
import { profile } from "@/content/profile";
import { siteUrl } from "@/lib/site-url";
import { listPublished, ON_HOME } from "@/server/projects";

/** Tells search engines who this is. */
const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.role,
  description: profile.description,
  url: siteUrl.href,
  sameAs: [profile.github, profile.linkedin],
};

export default async function Home() {
  const projects = await listPublished();
  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: fixed text from src/content/profile.ts
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(person).replaceAll("<", "\\u003c"),
        }}
      />
      {/* What phones open with. Style sheets would only ask for it later. */}
      <link
        rel="preload"
        as="image"
        href="/studio/lit.webp"
        media="(max-aspect-ratio: 9/10)"
        fetchPriority="high"
      />
      <PageFade>
        <section data-shot="hello" className="hero shell">
          <h1 className="hero-name display">
            {profile.name.split(" ").map((word) => (
              <span key={word}>{word} </span>
            ))}
          </h1>
          <p className="mt-5 max-w-[29rem] text-lead lg:mt-9">
            {profile.headline}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3 lg:mt-9 lg:max-xl:max-w-[30rem]">
            <Link href="#projects" className="button button-solid">
              See projects
            </Link>
            <p className="hero-reach">
              <a
                href={`mailto:${profile.email}`}
                className="reach-link"
                data-say="Write me"
              >
                {profile.email}
              </a>
              <a
                href={`tel:${profile.phone.replaceAll(" ", "")}`}
                className="reach-link"
                data-say="Call me"
              >
                {profile.phone}
              </a>
              <a
                href={profile.resume}
                download
                className="reach-link"
                data-say="Résumé"
              >
                Résumé
              </a>
            </p>
          </div>
          <div className="hero-robot" aria-hidden="true" />
        </section>

        <Story />
        <FigureLabels />
        <Experience />

        {projects.length > 0 ? (
          <ProjectCarousel projects={projects.slice(0, ON_HOME)}>
            <div className="mb-12 flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
              <h2 className="display text-display">Projects</h2>
              <Link href="/projects" className="button button-line">
                See all as a list
              </Link>
            </div>
          </ProjectCarousel>
        ) : (
          <section id="projects" data-shot="work" className="shell py-32">
            <h2 className="display text-display">Projects</h2>
            <p className="mt-6 max-w-[34rem] text-lead">
              Write-ups are on their way. Until then, the code is on{" "}
              <a
                href={profile.github}
                className="text-link underline underline-offset-4"
              >
                GitHub
              </a>
              .
            </p>
          </section>
        )}

        <Tools />
        <Contact />
      </PageFade>
    </>
  );
}
