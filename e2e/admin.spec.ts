/**
 * The admin, end to end in a real browser: `pnpm test:e2e`
 *
 * playwright.config.ts gives it a site and database of its own. The images it uploads do land in
 * data/uploads, next to real ones, so it removes exactly those afterwards.
 */
import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { createClient } from "@libsql/client";
import {
  type APIRequestContext,
  type BrowserContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import sharp from "sharp";

const file = path.resolve("data/e2e.db");
if (
  path.resolve((process.env.TURSO_DATABASE_URL ?? "").replace(/^file:/, "")) !==
  file
) {
  throw new Error(
    "These tests create and delete projects, so they only run on data/e2e.db. TURSO_DATABASE_URL points somewhere else.",
  );
}
const db = createClient({ url: `file:${file}` });

const run = Date.now().toString(36);
const owner = { email: "owner@example.com", password: `only-for-run-${run}` };
const visitor = { name: "Test Visitor", email: "visitor@example.com" };
const title = "Speech Kit";
const slug = "speech-kit";

const rows = async (sql: string, args: string[] = []) =>
  (await db.execute({ sql, args })).rows.map((r) => ({ ...r }));
const content = async () =>
  JSON.stringify([
    await rows("select * from projects order by id"),
    await rows("select id, read_at from messages order by id"),
  ]);
const order = async () =>
  (await rows("select id from projects order by position, created_at")).map(
    (r) => String(r.id),
  );

test.describe.configure({ mode: "serial" });

let context: BrowserContext;
let page: Page;
let stranger: APIRequestContext;
let startOrder: string[] = [];
const uploads: string[] = [];
const refusals: string[] = [];

test.beforeAll(async ({ browser, playwright, baseURL }) => {
  startOrder = await order();
  await promisify(execFile)("node", ["scripts/admin.ts"], {
    env: {
      ...process.env,
      ADMIN_EMAIL: owner.email,
      ADMIN_PASSWORD: owner.password,
    },
  });
  stranger = await playwright.request.newContext({ baseURL });
  context = await browser.newContext({ baseURL });
  page = await context.newPage();
  page.on("response", async (res) => {
    if (res.url().endsWith("/api/admin/media") && res.ok())
      uploads.push((await res.json()).url);
  });
  // Every admin action is tried without a session first. It must be refused and change nothing.
  await page.route(/\/admin(\/|\?|$)/, async (route) => {
    const request = route.request();
    const {
      cookie,
      "content-length": _,
      ...headers
    } = await request.allHeaders();
    const action = headers["next-action"];
    if (
      request.method() === "POST" &&
      action &&
      cookie?.includes("session_token")
    ) {
      const before = await content();
      await stranger.post(request.url(), {
        headers,
        data: request.postDataBuffer() ?? undefined,
        maxRedirects: 0,
      });
      expect(await content(), "an action worked without a session").toBe(
        before,
      );
      refusals.push(action);
    }
    await route.continue();
  });
});

test.afterAll(async () => {
  await context?.close();
  await stranger?.dispose();
  for (const url of uploads)
    if (/^\/media\/[0-9a-f-]{36}\.webp$/.test(url))
      await rm(path.join("data/uploads", path.basename(url)), { force: true });
});

async function signIn(on: Page, password = owner.password) {
  await on.getByLabel("Email").filter({ visible: true }).fill(owner.email);
  await on.getByLabel("Password").filter({ visible: true }).fill(password);
  await on.getByRole("button", { name: "Sign in" }).click();
}
/** Too big to send as it is, like many screenshots. The browser has to scale it down first. */
const photo = () =>
  sharp({
    create: {
      width: 2400,
      height: 1600,
      channels: 3,
      background: "#e0a030",
      noise: { type: "gaussian", mean: 128, sigma: 40 },
    },
  })
    .png()
    .toBuffer();
const picture = (background: string) =>
  sharp({ create: { width: 1200, height: 900, channels: 3, background } })
    .png()
    .toBuffer();
/** Next keeps the last few pages in the document, hidden, so only what is on screen counts. */
const field = (label: string, options?: { exact: boolean }) =>
  page.getByLabel(label, options).filter({ visible: true });
const bar = () => page.getByRole("status").last();
const listed = () =>
  page.getByRole("list").last().getByRole("link").allTextContents();

test("a visitor without a session can't reach anything", async ({
  browser,
  baseURL,
}) => {
  const outside = await browser.newContext({ baseURL });
  const tab = await outside.newPage();
  const [{ id }] = await rows("select id from projects limit 1");
  for (const path of [
    "",
    "/messages",
    "/projects/new",
    `/projects/${id}`,
    `/projects/${id}/preview`,
  ]) {
    await tab.goto(`/admin${path}`);
    await expect(tab, path).toHaveURL(/\/admin\/login/);
  }
  const file = {
    name: "a.png",
    mimeType: "image/png",
    buffer: await picture("red"),
  };
  expect(
    (
      await outside.request.post("/api/admin/media", { multipart: { file } })
    ).status(),
  ).toBe(401);
  // A made-up cookie gets past the first check, not past the page.
  await outside.addCookies([
    { name: "better-auth.session_token", value: "made-up.value", url: baseURL },
  ]);
  await tab.goto("/admin/messages");
  await expect(tab).toHaveURL(/\/admin\/login/);
  await outside.close();
});

test("signing in", async () => {
  await page.goto("/admin/messages");
  await expect(page).toHaveURL(/\/admin\/login\?next=/);
  await signIn(page, "not-the-password");
  await expect(
    page.getByText("That email and password don’t match."),
  ).toBeVisible();
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/messages$/);
});

test("mistakes are shown next to the field, and nothing is saved", async () => {
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await page.getByRole("link", { name: "New project" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Give the project a title.")).toBeVisible();
  await expect(field("Title")).toBeFocused();

  const [taken] = await rows(
    "select slug from projects order by position limit 1",
  );
  await field("Title").fill(title);
  await expect(page.getByText("Give the project a title.")).toBeHidden();
  await expect(field("Address")).toHaveValue(slug);
  await field("Address").fill(String(taken.slug));
  await field("Number").fill("5×");
  await field("Live link").fill("not an address");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(
    page.getByText("Use a full web address, starting with https://"),
  ).toBeVisible();
  await expect(page.getByText("Say what the number means.")).toBeVisible();
  await expect(bar()).toContainText("Fix the 2 marked fields");
  await field("Live link").fill("example.com/demo");
  await field("What it means").fill("faster than before");
  await expect(field("Live link")).toHaveValue("https://example.com/demo");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(
    page.getByText("Another project already uses this address."),
  ).toBeVisible();
  await expect(field("Address")).toBeFocused();
  expect(
    await rows("select id from projects where slug = ? and title = ?", [
      slug,
      title,
    ]),
  ).toHaveLength(0);
});

test("the line being typed never hides behind the save bar", async () => {
  const body = field("Write-up");
  await body.fill(Array.from({ length: 40 }, (_, i) => `Line ${i}`).join("\n"));
  // Put the end of the text at the bottom edge of the window, where the bar is, and type on.
  await body.evaluate((area) =>
    window.scrollBy({
      top: area.getBoundingClientRect().bottom - window.innerHeight,
      behavior: "instant",
    }),
  );
  await page.keyboard.type("\nThe last line");
  const gap = () =>
    body.evaluate((area) => {
      const covered = [...document.querySelectorAll("form > .sticky")].find(
        (e) => e.checkVisibility(),
      );
      const { paddingBottom } = getComputedStyle(area);
      const below = area.scrollHeight - area.clientHeight - area.scrollTop;
      return (
        (covered?.getBoundingClientRect().top ?? 0) -
        (area.getBoundingClientRect().bottom -
          Number.parseFloat(paddingBottom) +
          below)
      );
    });
  await expect.poll(gap).toBeGreaterThanOrEqual(0);
  await body.fill("");
});

test("a draft with everything filled in", async () => {
  await field("Address").fill(slug);
  await field("Summary").fill("Clones a voice from ten seconds of audio.");
  await page.getByRole("button", { name: "Add a result" }).click();
  await expect(field("Number").last()).toBeFocused();
  await page.keyboard.type("60+");
  await field("What it means").last().fill("languages");
  // A row left blank must not get in the way.
  await page.getByRole("button", { name: "Add a result" }).click();
  await field("GitHub link").fill("https://github.com/example/speech-kit");
  await page.getByRole("button", { name: "Add a link" }).click();
  await page.keyboard.type("Paper");
  await field("Link", { exact: true }).fill("https://example.com/paper");
  await field("Your role").fill("Sole developer");
  await field("Built with").fill("PyTorch, FastAPI, , Redis");

  const cover = page.locator("input[type=file]").last();
  await cover.setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(
    page.getByText("isn’t an image this site can read"),
  ).toBeVisible();
  await cover.setInputFiles({
    name: "cover.png",
    mimeType: "image/png",
    buffer: await picture("#3b8ea5"),
  });
  await expect(
    page.getByText("isn’t an image this site can read"),
  ).toBeHidden();
  await expect(field("Describe the cover")).toHaveValue("");
  await field("Describe the cover").fill("A teal test card");

  const body = field("Write-up");
  await body.fill("## How it works\n\nIt **listens** first.");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "chart.png",
      mimeType: "image/png",
      buffer: await photo(),
    });
  await expect(body).toHaveValue(/!\[Describe this image\]\(\S+\.webp\)/);
  // The description is selected, so typing replaces it.
  await page.keyboard.type("An orange chart");
  await expect(body).toHaveValue(
    /It \*\*listens\*\* first\.\n\n!\[An orange chart\]\(/,
  );

  await page
    .getByRole("button", { name: "Preview", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "How it works" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "An orange chart" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Write", exact: true }).click();

  // The first save moves the editor to an address of its own. Typing straight through that loses nothing.
  await page.getByRole("button", { name: "Save draft" }).click();
  await field("When").pressSequentially("Summer 2026", { delay: 50 });
  await expect(page).toHaveURL(/\/admin\/projects\/[0-9a-f-]{36}$/);
  await expect(field("When")).toHaveValue("Summer 2026");
  await expect(field("When")).toBeFocused();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(bar()).toContainText("Draft saved.");
  const [saved] = await rows("select * from projects where slug = ?", [slug]);
  expect(saved).toMatchObject({
    title,
    status: "draft",
    role: "Sole developer",
    year: "Summer 2026",
    cover_alt: "A teal test card",
    live_url: "https://example.com/demo",
  });
  expect(JSON.parse(String(saved.stack))).toEqual([
    "PyTorch",
    "FastAPI",
    "Redis",
  ]);
  expect(JSON.parse(String(saved.results))).toEqual([
    { value: "5×", label: "faster than before" },
    { value: "60+", label: "languages" },
  ]);
  expect(JSON.parse(String(saved.links))).toEqual([
    { label: "Paper", url: "https://example.com/paper" },
  ]);
});

test("preview, publish, edit, unpublish", async ({ browser, baseURL }) => {
  const outside = await browser.newContext({ baseURL });
  const site = await outside.newPage();
  const gone = async () => {
    await site.goto(`/projects/${slug}`);
    await expect(
      site.getByRole("link", { name: "Go to the start" }),
    ).toBeVisible();
    await expect(
      site.locator("meta[name=robots][content=noindex]").first(),
    ).toBeAttached();
    await expect(site.getByRole("heading", { name: title })).toHaveCount(0);
  };
  await gone();

  // The other "Preview" switches the write-up to its finished look.
  await page
    .getByRole("button", { name: "Preview", exact: true })
    .last()
    .click();
  await expect(
    page.getByText("Draft preview. Only you can see this page."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to editing" }).click();

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(bar()).toContainText("Published.");
  await site.goto(`/projects/${slug}`);
  await expect(
    site.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(site.getByText("faster than before")).toBeVisible();
  await expect(site.getByRole("link", { name: "Paper" })).toHaveAttribute(
    "href",
    "https://example.com/paper",
  );
  const cover = site.getByRole("img", { name: "A teal test card" }).first();
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  await field("Summary").fill("Now it needs only five seconds.");
  await expect(bar()).toContainText("Unsaved changes");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(bar()).toContainText("The public page is up to date.");
  await site.reload();
  await expect(site.getByText("Now it needs only five seconds.")).toBeVisible();

  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(bar()).toContainText("It’s a draft again.");
  await gone();
  await outside.close();
});

test("changing the order", async () => {
  await page
    .getByRole("link", { name: "All projects", exact: true })
    .last()
    .click();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  const start = await listed();
  expect(start.at(-1)).toBe(title);

  await page.getByRole("button", { name: `Move ${title} up` }).click();
  await page.getByRole("button", { name: `Move ${title} up` }).click();
  await expect
    .poll(listed)
    .toEqual([...start.slice(0, -3), title, ...start.slice(-3, -1)]);
  await expect
    .poll(async () =>
      (await order()).indexOf(
        String(
          (await rows("select id from projects where slug = ?", [slug]))[0].id,
        ),
      ),
    )
    .toBe(start.length - 3);
  await page.reload();
  await expect
    .poll(listed)
    .toEqual([...start.slice(0, -3), title, ...start.slice(-3, -1)]);

  // By its handle, all the way to the top.
  const line = page.getByRole("listitem").filter({ hasText: title });
  const grip = await line
    .locator("div[aria-hidden=true]")
    .first()
    .boundingBox();
  const top = await page
    .getByRole("listitem")
    .filter({ hasText: start[0] })
    .boundingBox();
  if (!grip || !top) throw new Error("The list isn't on screen");
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  // A quick flick: the row is let go long before it could have passed the others one by one.
  await page.mouse.move(grip.x + grip.width / 2, top.y + 8, { steps: 2 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await expect.poll(listed).toEqual([title, ...start.slice(0, -1)]);
  await expect
    .poll(
      async () =>
        (await rows("select slug from projects order by position limit 1"))[0]
          .slug,
    )
    .toBe(slug);
  await page.reload();
  await expect.poll(listed).toEqual([title, ...start.slice(0, -1)]);
});

test("unsaved text survives", async () => {
  await page.getByRole("link", { name: title }).click();
  const role = field("Your role");
  await role.fill("Typed but not saved");

  // Leaving by a link asks first.
  await page.getByRole("link", { name: "Messages" }).click();
  await expect(
    page.getByRole("heading", { name: "Leave without saving?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(role).toHaveValue("Typed but not saved");
  // So does closing or reloading the tab.
  const asked = page.waitForEvent("dialog");
  const reload = page.reload({ timeout: 4000 }).catch(() => "stayed");
  const dialog = await asked;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  expect(await reload).toBe("stayed");

  // Signed out from another tab: saving says so, and the text stays.
  const cookies = await context.cookies();
  const elsewhere = await context.newPage();
  await elsewhere.goto("/admin/messages");
  await elsewhere.getByRole("button", { name: "Sign out" }).click();
  await expect(elsewhere).toHaveURL(/\/admin\/login/);
  expect(cookies.some((c) => c.name.endsWith("session_token"))).toBe(true);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(bar()).toContainText("you’re signed out");
  await expect(role).toHaveValue("Typed but not saved");
  expect(
    (await rows("select role from projects where slug = ?", [slug]))[0].role,
  ).toBe("Sole developer");

  await signIn(elsewhere);
  await expect(
    elsewhere.getByRole("heading", { name: "Projects" }),
  ).toBeVisible();
  await elsewhere.close();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(bar()).toContainText("Draft saved.");
  expect(
    (await rows("select role from projects where slug = ?", [slug]))[0].role,
  ).toBe("Typed but not saved");
});

test("a message from the contact form reaches the inbox", async ({
  browser,
  baseURL,
}) => {
  const outside = await browser.newContext({ baseURL });
  const site = await outside.newPage();
  await site.goto("/#contact");
  await site.getByLabel("Your name").fill(visitor.name);
  await site.getByLabel("Your email").fill(visitor.email);
  await site.getByLabel("Message").fill("Hello!\nIs the kit open source?");
  await site.getByRole("button", { name: "Send message" }).click();
  await expect(site.getByText(`I’ll reply to ${visitor.email}`)).toBeVisible();
  await outside.close();

  await page.goto("/admin");
  await page.getByRole("link", { name: /Messages/ }).click();
  const message = page.getByRole("listitem").filter({ hasText: visitor.email });
  await expect(message.getByText("Is the kit open source?")).toBeVisible();
  await expect(message.getByRole("link", { name: "Reply" })).toHaveAttribute(
    "href",
    new RegExp(`^mailto:${visitor.email}\\?`),
  );
  await message.getByRole("button", { name: "Mark as read" }).click();
  await expect(
    message.getByRole("button", { name: "Mark as unread" }),
  ).toBeVisible();
  await expect
    .poll(
      async () =>
        (
          await rows("select read_at from messages where email = ?", [
            visitor.email,
          ])
        )[0].read_at,
    )
    .not.toBeNull();
  await message.getByRole("button", { name: /Delete the message/ }).click();
  await page.getByRole("button", { name: "Delete message" }).click();
  await expect(message).toHaveCount(0);
  await expect
    .poll(async () =>
      rows("select id from messages where email = ?", [visitor.email]),
    )
    .toHaveLength(0);
});

test("deleting a project, then signing out", async () => {
  await page.goto("/admin");
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("button", { name: "Delete project" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  expect(
    await rows("select id from projects where slug = ?", [slug]),
  ).toHaveLength(1);
  await page.getByRole("button", { name: "Delete project" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete project" })
    .click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  expect(await order()).toEqual(startOrder);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  // Saving, previewing, reordering, deleting, and both message actions.
  expect(new Set(refusals).size).toBeGreaterThanOrEqual(6);
});
