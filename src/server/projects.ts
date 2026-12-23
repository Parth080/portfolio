import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { projects } from "@/db/schema";

/** Every cached project read carries this tag; saving in the admin expires it. */
export const PROJECTS_TAG = "projects";

/** The home page shows this many projects. */
export const ON_HOME = 6;

export async function listPublished() {
  "use cache";
  cacheLife("max");
  cacheTag(PROJECTS_TAG);
  return db
    .select({
      slug: projects.slug,
      title: projects.title,
      summary: projects.summary,
      year: projects.year,
      cover: projects.cover,
      coverAlt: projects.coverAlt,
      stack: projects.stack,
    })
    .from(projects)
    .where(eq(projects.status, "published"))
    .orderBy(asc(projects.position), asc(projects.createdAt));
}

export type ProjectCard = Awaited<ReturnType<typeof listPublished>>[number];

export async function getPublished(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(PROJECTS_TAG);
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.slug, slug), eq(projects.status, "published")))
    .limit(1);
  return project ?? null;
}
