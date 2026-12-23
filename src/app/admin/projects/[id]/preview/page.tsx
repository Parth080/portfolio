import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quiet } from "@/components/admin/styles";
import { BackIcon } from "@/components/icons";
import { ProjectView } from "@/components/project-view";
import { getProject } from "@/server/admin-queries";

export const metadata: Metadata = { title: "Preview" };

export default function PreviewPage({
  params,
}: PageProps<"/admin/projects/[id]/preview">) {
  return (
    <Suspense
      fallback={<p className="shell py-16 text-muted">Making the preview…</p>}
    >
      <Preview params={params} />
    </Suspense>
  );
}

async function Preview({
  params,
}: Pick<PageProps<"/admin/projects/[id]/preview">, "params">) {
  const { id } = await params;
  const project = await getProject(id);
  if (!project) notFound();
  return (
    <>
      <div className="sticky top-0 z-40 bg-raised">
        <div className="shell flex items-center justify-between gap-5 py-2.5">
          <p className="font-semibold leading-snug">
            {project.status === "draft"
              ? "Draft preview. Only you can see this page."
              : "This project is on your site."}
          </p>
          <Link
            href={`/admin/projects/${project.id}`}
            className={`${quiet} shrink-0`}
          >
            <BackIcon />
            Back to editing
          </Link>
        </div>
      </div>
      <main className="pb-28">
        <ProjectView project={project} />
      </main>
    </>
  );
}
