# Portfolio

A personal site with a robot in a dark studio. It comes together as you scroll: each part stands for something I do. Next.js 16, React 19, three.js on WebGPU (WebGL 2 where that is missing), Tailwind CSS 4, SQLite through Drizzle, Better Auth.

## Run it

Needs Node 24 and pnpm.

```bash
pnpm install
pnpm admin   # once: creates your sign-in
pnpm dev     # http://localhost:3000
```

The first run creates `.env.local` with a secret, a local database in `data/`, and six lorem ipsum projects.

To see the site as visitors get it, run `pnpm build` and `pnpm start`. Pages are only fetched ahead of a click there, so the transitions between pages don't always play in `pnpm dev`.

## Edit it

| What                                                            | Where                                                 |
| --------------------------------------------------------------- | ----------------------------------------------------- |
| Projects: text, results, links, covers, order                   | Sign in at `/admin`                                   |
| Messages from the contact form                                  | `/admin/messages`                                     |
| Name, links, experience, skills, the five scenes and their text | `src/content/profile.ts`                              |
| The topics I research, and what the robot is asked about them   | `told` and `asks` in `src/content/profile.ts`         |
| What the light draws: next to each job line, for each topic     | `forms.ts` and `dial.ts` in `src/studio`              |
| Résumé download                                                 | `public/parth-abhang-resume.pdf`                      |
| Colours and type                                                | `src/app/globals.css`                                 |
| What the robot says and reads out                               | `src/studio/lines.json`                               |
| The invoice it reads                                            | `src/studio/document.ts`                              |
| The robot's parts, paint and light                              | `robot.ts`, `skins.ts` and `light.ts` in `src/studio` |
| Where the camera stands in each section                         | `src/studio/shots.ts`                                 |

`pnpm admin` also changes your password. Drafts are only visible to you; use Preview in the editor to see one.

The home page shows the first six projects. All of them are at `/projects`.

## The 3D scene

`src/components/studio/studio.tsx` starts it once the page has loaded, and it stays while visitors move between pages. Sections of the page name their shot with `data-shot`; `src/studio/stage.ts` reads where they are and moves the camera along.

Everything drawn with light around the robot is made of up to 320 strokes. A drawing is a function in `src/studio/forms.ts` that says where they are at a given moment, and a job line in `src/content/profile.ts` names the one it wants as its `form`. When the next line has its turn, the same strokes fly over into the next drawing. The topics of research work the same way, on the ring in `src/studio/dial.ts`.

Where frames arrive too slowly, `src/studio/pace.ts` draws fewer pixels, and takes that back if it doesn't help.

People who asked for less motion or less data, devices without 3D and browsers without JavaScript get pictures from `public/studio` instead, in a layout of their own: see the `calm` variant in `src/app/globals.css`.

After changing the robot, its light or the floor, run `pnpm images` to render those pictures, the placeholder covers and the share image again. It needs Google Chrome.

## Check it

```bash
pnpm check      # lint, types, unit tests
pnpm test:e2e   # drives a real browser against a production build with its own database
```

The browser tests need Google Chrome. They replace the build in `.next`, so run `pnpm build` again before `pnpm start`.

## Put it online

Made for Vercel. It has no permanent disk, so the database lives at [Turso](https://turso.tech) and uploads in a [Vercel Blob](https://vercel.com/docs/vercel-blob) store.

`.github/workflows/main.yml` does the deploying:

- **A pull request to `main`** gets lint, types, unit tests and all browser tests.
- **A merge to `main`** runs them again. Only if all pass, it builds the site with the live settings, uploads it out of sight, checks it there with `scripts/smoke.ts`, puts it live and checks again. If that last check fails, the version before comes back.

Vercel's own deployments from Git are off in `vercel.json`, so nothing gets around the tests.

Set up once:

1. `vercel login`, then `vercel link` to create the project, and connect a Blob store to it.
2. Create a Turso database.
3. Put the variables from `.env.example` into the project's Production environment. Not as “Sensitive”: the build on GitHub couldn't read them.
4. In the project's Deployment Protection, create a “Protection Bypass for Automation” secret.
5. On GitHub, under Settings, Secrets and variables, Actions: the secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (the last two are in `.vercel/project.json`) and `VERCEL_AUTOMATION_BYPASS_SECRET`, and the variable `SITE_URL`.
6. After the first deployment, create your sign-in on the live database: `TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... pnpm admin`

The build changes the live database's tables before the new version is live. So only add tables and columns; remove them in a later release. A new database starts with the lorem ipsum projects.

Without the email settings, messages are still saved and wait for you in `/admin/messages`. `/api/health` says whether the database answers.

## Fonts

Mona Sans by GitHub, SIL Open Font License 1.1, through `next/font`.
