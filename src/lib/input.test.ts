import { describe, expect, it } from "vitest";
import { placeholders } from "@/db/placeholders";
import { contactInput } from "./contact-input";
import { type ProjectDraft, projectInput, slugify } from "./project-input";

const draft: ProjectDraft = {
  title: "Lorem ipsum",
  slug: "lorem-ipsum",
  summary: "",
  year: "",
  role: "",
  body: "",
  cover: "/covers/orbit.webp",
  coverAlt: "",
  repoUrl: "",
  liveUrl: "",
  links: [],
  stack: [],
  results: [],
  status: "draft",
};
const problems = (change: Partial<ProjectDraft>) =>
  projectInput
    .safeParse({ ...draft, ...change })
    .error?.issues.map((i) => i.path.join(".")) ?? [];

describe("project form", () => {
  it("makes tidy addresses from titles", () => {
    expect(slugify("  Café & Crème: 60+ Languages! ")).toBe(
      "cafe-creme-60-languages",
    );
    expect(slugify("€€€")).toBe("");
    expect(slugify("a".repeat(200))).toHaveLength(80);
  });

  it("accepts a bare draft and turns empty links into nothing", () => {
    expect(projectInput.parse(draft)).toMatchObject({
      repoUrl: null,
      liveUrl: null,
    });
  });

  it("points at the field that is wrong", () => {
    expect(problems({ title: " " })).toEqual(["title"]);
    expect(problems({ slug: "Not OK" })).toEqual(["slug"]);
    expect(problems({ results: [{ value: "5×", label: "" }] })).toEqual([
      "results.0.label",
    ]);
  });

  it("refuses links and images that could run code or load from elsewhere", () => {
    expect(problems({ repoUrl: "javascript:alert(1)" })).toEqual(["repoUrl"]);
    expect(
      problems({ links: [{ label: "x", url: "data:text/html,hi" }] }),
    ).toEqual(["links.0.url"]);
    for (const cover of [
      "https://example.com/a.png",
      "/covers/../../etc/passwd",
      "//evil.test/a.webp",
      "",
    ])
      expect(problems({ cover }), cover).toEqual(["cover"]);
  });
});

describe("placeholder projects", () => {
  it("would pass the project form themselves", () => {
    for (const p of placeholders)
      expect(
        projectInput.safeParse({ ...draft, ...p }).error,
        p.title,
      ).toBeUndefined();
  });
  it("make no claims: every result is zero", () => {
    for (const p of placeholders)
      for (const r of p.results ?? [])
        expect(r.value.replace(/\D/g, "")).toMatch(/^0+$/);
  });
});

describe("contact form", () => {
  it("wants a name, a real address and a sentence", () => {
    const { error } = contactInput.safeParse({
      name: " ",
      email: "nope",
      body: "hi",
    });
    expect(error?.issues.map((i) => i.path[0])).toEqual([
      "name",
      "email",
      "body",
    ]);
    expect(
      contactInput.safeParse({
        name: "Ada",
        email: "ada@example.com",
        body: "Hello there, robot.",
      }).success,
    ).toBe(true);
  });
});
