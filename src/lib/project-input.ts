import { z } from "zod";

export function slugify(title: string) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

const line = (max: number) =>
  z.string().trim().max(max, `Keep this under ${max} characters.`);
const webAddress = z
  .url({
    protocol: /^https?$/,
    error: "Use a full web address, starting with https://",
  })
  .max(500);
const optionalAddress = z
  .string()
  .trim()
  .transform((v) => v || null)
  .pipe(webAddress.nullable());

export const projectInput = z.object({
  title: line(120).min(1, "Give the project a title."),
  slug: line(80).regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers and single hyphens.",
  ),
  summary: line(240),
  year: line(40),
  role: line(80),
  body: z.string().max(60_000, "Keep the write-up under 60,000 characters."),
  cover: z
    .string()
    .refine(
      (v) =>
        /^\/(covers|media)\/[\w.-]+$/.test(v) ||
        /^https:\/\/[\w.-]+\.public\.blob\.vercel-storage\.com\//.test(v),
      {
        error: "Pick a cover or upload an image.",
      },
    ),
  coverAlt: line(200),
  repoUrl: optionalAddress,
  liveUrl: optionalAddress,
  links: z
    .array(
      z.object({ label: line(40).min(1, "Name this link."), url: webAddress }),
    )
    .max(8, "Use at most 8."),
  stack: z.array(line(40).min(1)).max(20, "Use at most 20."),
  results: z
    .array(
      z.object({
        value: line(16).min(1, "Add the number."),
        label: line(80).min(1, "Say what the number means."),
      }),
    )
    .max(6, "Use at most 6."),
  status: z.enum(["draft", "published"]),
});

export type ProjectDraft = z.input<typeof projectInput>;
