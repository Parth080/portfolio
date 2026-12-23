import type { Metadata } from "next";
import { readyCovers } from "@/components/admin/covers";
import { ProjectEditor } from "@/components/admin/project-editor";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = { title: "New project" };
/** Loading is shown by the layout, see there. */
export const instant = false;

export default async function NewProjectPage() {
  await requireAdmin();
  return <ProjectEditor project={null} covers={readyCovers} />;
}
