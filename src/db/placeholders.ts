import type { projects } from "./schema.ts";

type NewProject = typeof projects.$inferInsert;

const body = `## The problem

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

## What I built

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur:

- **Lorem ipsum** dolor sit amet, consectetur adipiscing elit
- **Sed do eiusmod** tempor incididunt ut labore et dolore
- **Ut enim ad minim** veniam, quis nostrud exercitation

\`\`\`python
def lorem(ipsum: str, dolor: int = 0) -> str:
    """Placeholder. Swap in a snippet worth showing."""
    return ipsum[dolor:]
\`\`\`

## What happened

Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

| Lorem | Ipsum | Dolor |
| --- | --- | --- |
| Sit amet | 00.0 | 00.0 |
| Consectetur | 00.0 | 00.0 |
`;

const results = [
  { value: "00×", label: "lorem ipsum dolor" },
  { value: "00%", label: "sit amet consectetur" },
  { value: "00 ms", label: "adipiscing elit" },
];

const entries: [title: string, summary: string, cover: string, alt: string][] =
  [
    [
      "Lorem ipsum",
      "Dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.",
      "orbit",
      "An orange ball with a glowing ring around it and a small steel moon",
    ],
    [
      "Dolor sit amet",
      "Incididunt ut labore et dolore magna aliqua, ut enim ad minim.",
      "wave",
      "A row of rods of different heights, like a sound wave, with one orange rod",
    ],
    [
      "Consectetur",
      "Quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea.",
      "stack",
      "A stack of dark slabs with light between them, one of them orange",
    ],
    [
      "Adipiscing elit",
      "Duis aute irure dolor in reprehenderit in voluptate velit esse.",
      "gates",
      "A tunnel of glowing rings with a steel ball in the middle",
    ],
    [
      "Sed do eiusmod",
      "Excepteur sint occaecat cupidatat non proident, sunt in culpa.",
      "blocks",
      "A field of black blocks with one orange block rising out of it",
    ],
    [
      "Tempor incididunt",
      "Officia deserunt mollit anim id est laborum, ut labore et dolore.",
      "steps",
      "Dark steps with lit edges and an orange ball at the top",
    ],
  ];

/** Lorem ipsum projects for a fresh database. Zeroes stand in for results so nothing reads as a real claim. */
export const placeholders: NewProject[] = entries.map(
  ([title, summary, cover, coverAlt], position) => ({
    slug: title.toLowerCase().replaceAll(" ", "-"),
    title,
    summary,
    year: "20XX",
    role: "Lorem ipsum",
    body,
    cover: `/covers/${cover}.webp`,
    coverAlt,
    repoUrl: "https://github.com/Parth0124",
    stack: ["Lorem", "Ipsum", "Dolor"],
    results,
    status: "published",
    position,
  }),
);
