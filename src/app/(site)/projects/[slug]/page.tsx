import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { BackLink } from "@/components/back-link";
import { PageFade } from "@/components/page-fade";
import { ProjectView } from "@/components/project-view";
import { profile } from "@/content/profile";
import { getPublished, listPublished } from "@/server/projects";

/** Stands in when nothing is published: the build needs one address to check. It renders the 404 page. */
const NONE = "no-projects-yet";

export async function generateStaticParams() {
  const projects = await listPublished();
  return projects.length > 0
    ? projects.map(({ slug }) => ({ slug }))
    : [{ slug: NONE }];
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const project = await getPublished((await params).slug);
  if (!project) return { title: "Project not found" };
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      type: "article",
      siteName: profile.name,
      title: project.title,
      description: project.summary,
      // Through the image optimizer, because some sites' previews can't read WebP: it sends those a JPEG.
      images: [
        {
          url: `/_next/image?url=${encodeURIComponent(project.cover)}&w=1200&q=75`,
          alt: project.coverAlt,
        },
      ],
    },
  };
}

export default function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  return (
    <PageFade>
      <Suspense fallback={<div data-shot="still" className="min-h-svh" />}>
        <Content params={params} />
      </Suspense>
    </PageFade>
  );
}

async function Content({
  params,
}: Pick<PageProps<"/projects/[slug]">, "params">) {
  const { slug } = await params;
  const [project, all] = await Promise.all([
    getPublished(slug),
    listPublished(),
  ]);
  if (!project) notFound();
  const next = all[(all.findIndex((p) => p.slug === slug) + 1) % all.length];
  return (
    <>
      <ProjectView project={project} back={<BackLink slug={slug} />} />
      {next && next.slug !== slug && (
        <Link
          href={`/projects/${next.slug}`}
          prefetch={true}
          transitionTypes={["deeper"]}
          className="project-next shell"
        >
          <span className="min-w-0">
            <span className="block text-lead text-muted">Next project</span>
            <span className="display mt-2 block text-display break-words">
              {next.title}
            </span>
          </span>
          <ViewTransition
            name={`cover-${next.slug}`}
            share="morph"
            default="none"
          >
            <span className="project-cover">
              <Image
                src={next.cover}
                alt=""
                fill
                sizes="(min-width: 60rem) 30vw, 92vw"
                className="object-cover"
              />
            </span>
          </ViewTransition>
        </Link>
      )}
    </>
  );
}
