import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readyCovers } from "@/components/admin/covers";
import { ProjectEditor } from "@/components/admin/project-editor";
import { getProject } from "@/server/admin-queries";

export const metadata: Metadata = { title: "Edit project" };
/** Loading is shown by the layout, see there. */
export const instant = false;

export default async function EditProjectPage({
  params,
}: PageProps<"/admin/projects/[id]">) {
  const project = await getProject((await params).id);
  if (!project) notFound();
  return <ProjectEditor project={project} covers={readyCovers} />;
}
