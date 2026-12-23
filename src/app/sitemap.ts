import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";
import { listPublished } from "@/server/projects";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = await listPublished();
  return ["/", "/projects", ...projects.map((p) => `/projects/${p.slug}`)].map(
    (path) => ({
      url: new URL(path, siteUrl).href,
    }),
  );
}
