import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type ReactNode, ViewTransition } from "react";
import type { ProjectCard } from "@/server/projects";
import { ProjectRing } from "./project-ring";

type Props = {
  projects: ProjectCard[];
  /** The level of the project titles: one below whatever stands over them. */
  heading?: "h2" | "h3";
  /** Whether the first covers are on screen right away. */
  eager?: boolean;
};

/** All of them side by side. */
export function ProjectGrid({
  projects,
  heading: Heading = "h3",
  eager = false,
}: Props) {
  return (
    <ul className="project-list">
      {projects.map((project, i) => (
        <li key={project.slug}>
          <Link
            href={`/projects/${project.slug}`}
            prefetch={true}
            transitionTypes={["deeper"]}
            className="project"
          >
            <ViewTransition
              name={`cover-${project.slug}`}
              share="morph"
              default="none"
            >
              <div className="project-cover" data-cover="">
                {/* The project's own page describes it. Here it would only make the link's name longer. */}
                <Image
                  src={project.cover}
                  alt=""
                  fill
                  sizes="(min-width: 48rem) 48vw, 92vw"
                  loading={eager && i < 2 ? "eager" : "lazy"}
                  className="object-cover"
                />
              </div>
            </ViewTransition>
            <div className="project-about" data-about="">
              <Heading className="display text-title break-words">
                {project.title}
              </Heading>
              <p className="mt-3 max-w-[32rem] text-lead">{project.summary}</p>
              <span className="project-open button button-solid">
                Open project
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The same list, but where there is room the covers stand around the robot and turn as the page scrolls. */
export function ProjectCarousel({
  projects,
  children,
}: Props & { children: ReactNode }) {
  return (
    <section
      id="projects"
      data-shot="projects"
      data-stops={projects.map(() => 1).join(" ")}
      className="carousel"
      style={{ "--count": projects.length } as CSSProperties}
    >
      {/* As wide as the window: the covers are placed from its corner, like in the scene. */}
      <div className="carousel-view">
        <div className="shell">
          {children}
          <ProjectGrid projects={projects} />
          <div className="carousel-ticks" aria-hidden="true">
            {projects.map(({ slug }) => (
              <span key={slug} className="carousel-tick" />
            ))}
          </div>
        </div>
      </div>
      <ProjectRing />
    </section>
  );
}
