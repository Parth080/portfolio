"use server";

import { and, eq, max, ne, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { projects } from "@/db/schema";
import { type ProjectDraft, projectInput } from "@/lib/project-input";
import { PROJECTS_TAG } from "./projects";
import { getAdmin, requireAdmin } from "./session";

export type SaveResult =
  | { ok: true; id: string }
  | { ok: false; signedOut?: true; errors: Record<string, string> };

/** Creates the project when `id` is null, otherwise updates it. */
export async function saveProject(
  id: string | null,
  draft: ProjectDraft,
): Promise<SaveResult> {
  // Answer rather than redirect: leaving the page would throw away what was typed on it.
  if (!(await getAdmin())) return { ok: false, signedOut: true, errors: {} };
  const parsed = projectInput.safeParse(draft);
  if (!parsed.success) {
    // Keyed by path, "results.0.label", so the form can point at the exact field.
    return {
      ok: false,
      errors: Object.fromEntries(
        parsed.error.issues.map((i) => [i.path.join("."), i.message]),
      ),
    };
  }
  const data = parsed.data;

  const [clash] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(
      id
        ? and(eq(projects.slug, data.slug), ne(projects.id, id))
        : eq(projects.slug, data.slug),
    )
    .limit(1);
  if (clash)
    return {
      ok: false,
      errors: { slug: "Another project already uses this address." },
    };

  let saved: { id: string } | undefined;
  if (id) {
    [saved] = await db
      .update(projects)
      .set(data)
      .where(eq(projects.id, id))
      .returning({ id: projects.id });
    if (!saved)
      return {
        ok: false,
        errors: {
          form: "This project was deleted. Copy your text and create a new one.",
        },
      };
  } else {
    const [{ last }] = await db
      .select({ last: max(projects.position) })
      .from(projects);
    [saved] = await db
      .insert(projects)
      .values({ ...data, position: (last ?? -1) + 1 })
      .returning({ id: projects.id });
  }
  updateTag(PROJECTS_TAG);
  return { ok: true, id: saved.id };
}

export async function deleteProject(id: string) {
  await requireAdmin();
  await db.delete(projects).where(eq(projects.id, z.uuid().parse(id)));
  updateTag(PROJECTS_TAG);
}

/** Saves the order shown in the admin list; the public pages follow it. */
export async function reorderProjects(ids: string[]) {
  await requireAdmin();
  const order = z.array(z.uuid()).min(1).max(500).parse(ids);
  const [first, ...rest] = order.map((id, position) =>
    // Moving a project is not an edit, so its "last edited" date stays.
    db
      .update(projects)
      .set({ position, updatedAt: sql`${projects.updatedAt}` })
      .where(eq(projects.id, id)),
  );
  await db.batch([first, ...rest]);
  updateTag(PROJECTS_TAG);
}
