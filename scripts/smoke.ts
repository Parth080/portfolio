/**
 * Checks a deployment from the outside: node scripts/smoke.ts https://example.com
 * It only reads. VERCEL_AUTOMATION_BYPASS_SECRET opens deployments that aren't public yet.
 */
const base = process.argv[2];
if (!base) throw new Error("Usage: node scripts/smoke.ts <address>");
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const headers: Record<string, string> = secret
  ? { "x-vercel-protection-bypass": secret }
  : {};

const get = (path: string) =>
  fetch(new URL(path, base), {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  });
function check(ok: boolean, problem: string) {
  if (!ok) throw new Error(problem);
}
async function page(path: string, ...texts: string[]) {
  const res = await get(path);
  check(res.status === 200, `answered ${res.status}`);
  const body = await res.text();
  for (const text of texts) check(body.includes(text), `has no “${text}”`);
  return body;
}

const checks: [string, () => Promise<unknown>][] = [
  [
    "home page",
    () => page("/", "Parth", "mailto:", "tel:", "Send message", 'id="skills"'),
  ],
  ["database", () => page("/api/health", '"ok":true')],
  ["projects", () => page("/projects", "Projects")],
  [
    "every project in the sitemap",
    async () => {
      const map = await page("/sitemap.xml", "<loc>");
      const urls = [...map.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, u]) => u);
      check(
        !urls.some((u) => u.includes("localhost")),
        "SITE_URL is missing: the sitemap says localhost",
      );
      for (const url of urls) await page(new URL(url).pathname);
    },
  ],
  [
    "résumé",
    async () => {
      const res = await get("/parth-abhang-resume.pdf");
      check(res.status === 200, `answered ${res.status}`);
      const start = Buffer.from(await res.arrayBuffer()).subarray(0, 4);
      check(start.toString() === "%PDF", "isn’t a PDF");
    },
  ],
  [
    "admin is locked",
    async () => {
      const res = await get("/admin");
      const to = res.headers.get("location") ?? "";
      check(
        res.status >= 300 && res.status < 400 && to.includes("/admin/login"),
        `answered ${res.status} ${to}`,
      );
    },
  ],
  [
    "unknown addresses",
    async () => {
      const { status } = await get("/no-such-page");
      check(status === 404, `answered ${status}`);
    },
  ],
];

let failed = 0;
for (const [name, run] of checks) {
  // A new deployment can need a moment.
  for (let tries = 1; ; tries++) {
    try {
      await run();
      console.log(`ok      ${name}`);
      break;
    } catch (error) {
      if (tries < 4) {
        await new Promise((done) => setTimeout(done, 3000));
        continue;
      }
      failed++;
      console.error(`FAILED  ${name}: ${(error as Error).message}`);
      break;
    }
  }
}
process.exit(failed ? 1 : 0);

export {};
