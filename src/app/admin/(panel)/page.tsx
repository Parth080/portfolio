import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlusIcon } from "@/components/admin/icons";
import { ProjectList } from "@/components/admin/project-list";
import { Waiting } from "@/components/admin/waiting";
import { listProjects } from "@/server/admin-queries";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="shell pt-8 pb-24 lg:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
        <h1 className="display text-title">Projects</h1>
        <Link href="/admin/projects/new" className="button button-solid">
          <PlusIcon />
          New project
        </Link>
      </div>
      <Suspense fallback={<Waiting rows={6} />}>
        <Projects />
      </Suspense>
    </div>
  );
}

async function Projects() {
  const projects = await listProjects();
  if (projects.length === 0)
    return (
      <p className="mt-6 max-w-[34rem] text-lead text-muted">
        No projects yet. Add one, and it stays private until you publish it.
      </p>
    );
  return <ProjectList projects={projects} />;
}
