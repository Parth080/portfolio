/**
 * Renders the pictures that come from the 3D scene: the robot in the dark that the page opens with, one of each
 * scene for devices without 3D, placeholder covers, and the preview shown when the site is shared.
 * Run `pnpm images` after changing the robot, the lights or the floor in src/studio. Needs Google Chrome.
 *
 *   pnpm images                     all of them
 *   pnpm images covers wave steps   some covers
 *   pnpm images robot lit           one picture of the robot
 *   pnpm images share               the preview
 *   pnpm images icons               the small icons, from src/app/icon.svg
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { type Browser, chromium } from "@playwright/test";
import sharp from "sharp";
import { createServer } from "vite";
import { profile } from "../src/content/profile.ts";
import { found } from "../src/studio/document.ts";

type Studio = {
  studies: string[];
  ready?: boolean;
  study(name: string): Promise<void>;
  robot(pose: Pose): Promise<void>;
  caption(name: string, line: string): void;
};
type Pose = {
  shot: string;
  lit: boolean;
  change?: Record<string, number>;
  say?: string;
  speaks?: { script: "read" | "sync"; at: number };
  unsure?: boolean;
  draws?: { form: string; asked: Record<string, unknown>; room: number };
  wave?: boolean;
  seconds?: number;
  wall?: number;
};

const PORT = 5190;
const [what = "all", ...names] = process.argv.slice(2);
const wants = (kind: string) => what === "all" || what === kind;

const server = await createServer({
  configFile: false,
  logLevel: "warn",
  server: { port: PORT, strictPort: true, fs: { allow: ["."] } },
});
await server.listen();
const browser: Browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-webgpu",
    "--use-angle=metal",
    "--ignore-gpu-blocklist",
  ],
});

/** A new page for every picture: each one sets up its own renderer. */
async function shoot(
  [width, height]: [number, number],
  scale: number,
  pose: (studio: Studio) => Promise<void>,
  detail: unknown = null,
) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  page.on("pageerror", (e) => console.error("studio:", e.message));
  await page.goto(`http://localhost:${PORT}/scripts/images/index.html`);
  await page.waitForFunction(() => (window as unknown as Studio).ready, null, {
    timeout: 30_000,
  });
  await page.evaluate(
    `(${pose.toString()})(window, ${JSON.stringify(detail)})`,
  );
  const picture = await page.screenshot();
  await page.close();
  return sharp(picture);
}

/** Every picture of the robot on the page. Where 3D runs, only the dark one is ever loaded. */
const robots: Record<string, Pose> = {
  dark: { shot: "hello", lit: false },
  lit: { shot: "hello", lit: true },
  voice: {
    shot: "voice",
    lit: true,
    change: { high: 3.7, y: 1.55 },
    speaks: { script: "read", at: 3.1 },
  },
  lips: {
    shot: "lips",
    lit: true,
    change: { high: 3.3, y: 2.5 },
    speaks: { script: "sync", at: 1.25 },
  },
  page: {
    shot: "page",
    lit: true,
    change: { high: 4.9, y: 2.42, scan: 0.62 },
    say: found.findLast(({ at }) => at < 0.62)?.say,
  },
  research: {
    shot: "research",
    lit: true,
    change: { high: 5.3, y: 2.2 },
    say: "I don’t know",
    unsure: true,
    draws: {
      form: "guesses",
      asked: { t: 3, given: 1, pass: true, turn: 0 },
      room: 2.35,
    },
  },
  run: {
    shot: "run",
    lit: true,
    change: { high: 5.9 },
    say: "64 live",
    wave: true,
  },
};

if (wants("robot")) {
  await mkdir("public/studio", { recursive: true });
  // Its edges run out into the page.
  const side = 1200;
  const fade = (x2: number, y2: number, wide: number) =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><defs><linearGradient id="g" x2="${x2}" y2="${y2}"><stop offset="0" stop-opacity="0"/><stop offset="${wide}" stop-color="#fff"/><stop offset="${1 - wide}" stop-color="#fff"/><stop offset="1" stop-opacity="0"/></linearGradient></defs><rect width="${side}" height="${side}" fill="url(#g)"/></svg>`,
    );
  for (const [name, pose] of Object.entries(robots)) {
    if (names.length > 0 && !names.includes(name)) continue;
    const picture = await shoot(
      [900, 900],
      2,
      ((studio: Studio, pose: Pose) => studio.robot(pose)) as never,
      pose,
    );
    await picture
      .resize(side, side)
      .ensureAlpha()
      .composite([
        { input: fade(1, 0, 0.14), blend: "dest-in" },
        { input: fade(0, 1, 0.07), blend: "dest-in" },
      ])
      .webp({ quality: 80, alphaQuality: 80 })
      .toFile(`public/studio/${name}.webp`);
  }
}

if (wants("covers")) {
  await mkdir("public/covers", { recursive: true });
  const probe = await browser.newPage();
  await probe.goto(`http://localhost:${PORT}/scripts/images/index.html`);
  await probe.waitForFunction(() => (window as unknown as Studio).ready);
  const all = await probe.evaluate(() => (window as unknown as Studio).studies);
  await probe.close();
  await Promise.all(
    all
      .filter((name) => names.length === 0 || names.includes(name))
      .map(async (name) => {
        const picture = await shoot(
          [1600, 1000],
          1.5,
          ((studio: Studio, name: string) => studio.study(name)) as never,
          name,
        );
        await picture
          .resize(1600, 1000)
          .webp({ quality: 84 })
          .toFile(`public/covers/${name}.webp`);
      }),
  );
}

if (wants("share")) {
  const picture = await shoot(
    [1200, 630],
    1,
    (async (studio: Studio, [name, role]: [string, string]) => {
      await studio.robot({
        shot: "hello",
        lit: true,
        change: { side: 0.5, high: 5.1, y: 2.02 },
        say: "Hi",
        wall: 1,
      });
      studio.caption(name, role);
    }) as never,
    [profile.name, profile.role],
  );
  await picture.png().toFile("src/app/opengraph-image.png");
}

if (wants("icons")) {
  // Phones round the corners themselves.
  const drawing = (await readFile("src/app/icon.svg", "utf8")).replace(
    ' rx="15"',
    "",
  );
  await sharp(Buffer.from(drawing), { density: 300 })
    .resize(180, 180)
    .png()
    .toFile("src/app/apple-icon.png");
  const small = await sharp("src/app/icon.svg", { density: 300 })
    .resize(48, 48)
    .png()
    .toBuffer();
  // An .ico file is a short table of contents followed by the picture itself.
  const table = Buffer.alloc(22);
  table.writeUInt16LE(1, 2);
  table.writeUInt16LE(1, 4);
  table.writeUInt8(48, 6);
  table.writeUInt8(48, 7);
  table.writeUInt16LE(1, 10);
  table.writeUInt16LE(32, 12);
  table.writeUInt32LE(small.length, 14);
  table.writeUInt32LE(22, 18);
  await writeFile("src/app/favicon.ico", Buffer.concat([table, small]));
}

await browser.close();
await server.close();
