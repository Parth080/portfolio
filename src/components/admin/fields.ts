import type { Project } from "@/db/schema";
import type { ProjectDraft } from "@/lib/project-input";

export type Status = Project["status"];
export type Row<K extends string = string> = { key: string } & Record<
  K,
  string
>;
export type Cover = { src: string; alt: string };

type Text =
  | "title"
  | "slug"
  | "summary"
  | "year"
  | "role"
  | "stack"
  | "body"
  | "cover"
  | "coverAlt"
  | "repoUrl"
  | "liveUrl";

/** The editor's own copy of a project: all text, and every row has a key that survives edits. */
export type Fields = Record<Text, string> & {
  results: Row<"value" | "label">[];
  links: Row<"label" | "url">[];
};

/** New values, or a way to work them out from whatever the fields hold by then. */
export type Change = Partial<Fields> | ((now: Fields) => Partial<Fields>);

/** Messages by field name. Rows are named by key, "results.r2.label". */
export type Errors = Record<string, string>;

export function toFields(p: Project): Fields {
  return {
    title: p.title,
    slug: p.slug,
    summary: p.summary,
    year: p.year,
    role: p.role,
    stack: p.stack.join(", "),
    body: p.body,
    cover: p.cover,
    coverAlt: p.coverAlt,
    repoUrl: p.repoUrl ?? "",
    liveUrl: p.liveUrl ?? "",
    results: p.results.map((r, i) => ({ key: `r${i}`, ...r })),
    links: p.links.map((l, i) => ({ key: `r${i}`, ...l })),
  };
}

export function blankFields(cover: Cover): Fields {
  return {
    title: "",
    slug: "",
    summary: "",
    year: "",
    role: "",
    stack: "",
    body: "",
    repoUrl: "",
    liveUrl: "",
    cover: cover.src,
    coverAlt: cover.alt,
    results: [{ key: "r0", value: "", label: "" }],
    links: [],
  };
}

/** What gets sent to the server. Rows left blank are dropped, so an unused row never blocks saving. */
export function toDraft(f: Fields, status: Status) {
  const results = f.results.filter((r) => r.value.trim() || r.label.trim());
  const links = f.links.filter((l) => l.label.trim() || l.url.trim());
  const draft: ProjectDraft = {
    title: f.title,
    slug: f.slug,
    summary: f.summary,
    year: f.year,
    role: f.role,
    body: f.body,
    cover: f.cover,
    coverAlt: f.coverAlt,
    repoUrl: f.repoUrl,
    liveUrl: f.liveUrl,
    stack: [
      ...new Set(
        f.stack
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ],
    results: results.map(({ value, label }) => ({ value, label })),
    links: links.map(({ label, url }) => ({ label, url })),
    status,
  };
  return {
    draft,
    rows: {
      results: results.map((r) => r.key),
      links: links.map((l) => l.key),
    },
  };
}

/** Two copies with the same fingerprint would save as the same thing. */
export const fingerprint = (f: Fields) =>
  JSON.stringify(toDraft(f, "draft").draft);

/** The server counts the rows it was sent; the form needs to know which row that was. */
export function placeErrors(
  errors: Errors,
  rows: { results: string[]; links: string[] },
): Errors {
  const placed: Errors = {};
  for (const [path, message] of Object.entries(errors)) {
    const [field, index, part] = path.split(".");
    if ((field === "results" || field === "links") && part)
      placed[`${field}.${rows[field][Number(index)]}.${part}`] = message;
    else placed[field] = message;
  }
  return placed;
}
