import Image from "next/image";
import { type ReactNode, ViewTransition } from "react";
import type { Project } from "@/db/schema";
import { GitHubIcon, OutIcon } from "./icons";
import { Markdown } from "./markdown";

/** One project, in full. Shared by the public page and the admin preview. */
export function ProjectView({
  project,
  back,
}: {
  project: Project;
  back?: ReactNode;
}) {
  const facts = [
    { label: "Role", value: project.role },
    { label: "When", value: project.year },
    { label: "Built with", value: project.stack.join(", ") },
  ].filter((f) => f.value);
  return (
    <article>
      <header data-shot="project" className="project-head shell">
        <div className="project-intro">
          {back}
          <h1 className="display project-title">{project.title}</h1>
          {project.summary && (
            <p className="mt-5 max-w-[32rem] text-lead">{project.summary}</p>
          )}
          <div className="mt-8 flex flex-wrap gap-3 empty:hidden">
            {project.repoUrl && (
              <a href={project.repoUrl} className="button button-solid">
                <GitHubIcon />
                View on GitHub
              </a>
            )}
            {project.liveUrl && (
              <a href={project.liveUrl} className="button button-line">
                <OutIcon />
                Try it live
              </a>
            )}
            {project.links.map((l) => (
              <a key={l.url} href={l.url} className="button button-line">
                <OutIcon />
                {l.label}
              </a>
            ))}
          </div>
        </div>
        <ViewTransition
          name={`cover-${project.slug}`}
          share="morph"
          default="none"
        >
          <div className="project-cover">
            <Image
              src={project.cover}
              alt={project.coverAlt}
              fill
              preload
              sizes="(min-width: 60rem) 52vw, 92vw"
              className="object-cover"
            />
          </div>
        </ViewTransition>
      </header>

      {project.results.length > 0 && (
        <section
          aria-label="Results"
          data-shot="still"
          className="shell py-16 lg:py-24"
        >
          <dl className="grid gap-x-10 gap-y-12 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
            {project.results.map((r) => (
              <div key={r.label}>
                <dt className="text-lead">{r.label}</dt>
                <dd className="display project-result">{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="project-text" data-solid="">
        <div className="shell grid gap-x-10 gap-y-12 pt-6 pb-20 lg:grid-cols-12 lg:pb-28">
          {facts.length > 0 && (
            <dl className="grid content-start gap-6 sm:grid-cols-3 lg:sticky lg:top-28 lg:col-span-3 lg:grid-cols-1 lg:self-start">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt className="text-muted">{f.label}</dt>
                  <dd className="mt-0.5 font-semibold">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="min-w-0 lg:col-span-8 lg:col-start-5">
            <Markdown source={project.body} />
          </div>
        </div>
      </div>
    </article>
  );
}
