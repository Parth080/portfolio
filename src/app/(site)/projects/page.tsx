import type { Metadata } from "next";
import { PageFade } from "@/components/page-fade";
import { ProjectGrid } from "@/components/projects";
import { listPublished } from "@/server/projects";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Everything written up so far: what it does, how it was built and what came of it.",
  alternates: { canonical: "/projects" },
};

export default async function ProjectsPage() {
  const projects = await listPublished();
  return (
    <PageFade>
      <div
        data-shot="still"
        className="shell min-h-svh pt-32 pb-28 lg:pt-40 lg:pb-40"
      >
        <h1 className="display mb-12 text-display lg:mb-20">Projects</h1>
        {projects.length > 0 ? (
          <ProjectGrid projects={projects} heading="h2" eager />
        ) : (
          <p className="text-lead text-muted">Nothing published yet.</p>
        )}
      </div>
    </PageFade>
  );
}
