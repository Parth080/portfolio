/** The public pages, as visitors with different screens and devices get them. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { TELL } from "../src/studio/shots";

/** Collects anything the page complains about. `allow` skips complaints a test provokes on purpose. */
function listen(page: Page, allow = /^$/) {
  const complaints: string[] = [];
  page.on("pageerror", (e) => complaints.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !allow.test(m.text()))
      complaints.push(m.text());
  });
  return complaints;
}

/** The 3D scene has taken over from the picture. */
const live = (page: Page) =>
  expect(
    page.locator(".studio:is([data-live=webgpu], [data-live=webgl2]) > canvas"),
  ).toBeVisible({ timeout: 20_000 });

/** Scrolls to where something is in the middle of the window. */
const toMiddle = (thing: Locator) =>
  thing.evaluate((e) => {
    const { top, height } = e.getBoundingClientRect();
    scrollTo({
      top: top + scrollY + (height - innerHeight) / 2,
      behavior: "instant",
    });
  });

const projects = (page: Page) => page.locator("#projects a.project");
/** The robot has turned this project to the front: its cover and its text can be seen in full. */
async function facing(project: Locator) {
  await expect(project.locator("[data-cover]")).toBeInViewport({ ratio: 0.9 });
  await expect(project.locator("[data-about]")).toHaveCSS("opacity", "1");
  await expect(project.locator("[data-about]")).toHaveCSS(
    "pointer-events",
    "auto",
  );
}
/** Scrolls until a project is the one in front. */
const turnTo = (page: Page, index: number) =>
  page.locator("#projects").evaluate((section, i) => {
    const { top, height } = section.getBoundingClientRect();
    const last = section.querySelectorAll("a.project").length - 1;
    scrollTo({
      top: top + scrollY + (i / last) * (height - innerHeight),
      behavior: "instant",
    });
  }, index);

/** Every scene brings its own figures and a picture, and all of its texts can be read. */
async function showsPictures(page: Page) {
  for (const scene of await page.locator(".scene").all()) {
    const texts = await scene.locator(".scene-did").all();
    const figures = await scene.locator(".scene-figure").all();
    expect(figures.length).toBe(texts.length);
    for (const one of [...texts, ...figures]) await expect(one).toBeVisible();
    await expect(scene.locator(".word").last()).toHaveCSS("opacity", "1");
    await expect(scene.locator(".scene-robot")).toBeVisible();
    await expect(scene.locator(".scene-text")).toHaveCSS("opacity", "1");
  }
}

/** Without the live scene no scene takes more room than its texts and pictures need. */
async function standsStill(page: Page) {
  const tall = await page
    .locator(".scene:not(:has(.topics))")
    .evaluateAll((all) =>
      all.map((e) => e.getBoundingClientRect().height / innerHeight),
    );
  expect(tall.length).toBeGreaterThan(3);
  for (const screens of tall) expect(screens).toBeLessThan(1.3);
  await showsPictures(page);
}

test("the robot starts, and every scene has its say", async ({ page }) => {
  const complaints = listen(page);
  const pictures: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/studio/")) pictures.push(new URL(r.url()).pathname);
  });
  await page.goto("/");
  await live(page);
  const scenes = page.locator(".scene");
  expect(await scenes.count()).toBeGreaterThan(3);
  for (const scene of await scenes.all()) {
    await toMiddle(scene);
    await expect(scene.locator(".scene-does")).toBeInViewport();
    await expect(scene.locator(".scene-text")).toHaveCSS("opacity", "1");
    // The figure stands in the room, not on the page. Its label is on the page, right above it.
    await expect(scene.locator(".scene-figure").first()).toBeHidden();
    const label = scene.locator(".scene-label").filter({ visible: true });
    await expect(label).toBeVisible();
    await expect(label).toHaveCSS("opacity", "1");
    const between = async () => {
      const text = await scene.locator(".scene-text").boundingBox();
      const box = await label.boundingBox();
      if (!text || !box) throw new Error("The scene isn't on screen");
      return box.y - text.y - text.height;
    };
    await expect.poll(between).toBeGreaterThan(-1);
    await expect(label).toBeInViewport({ ratio: 0.99 });
  }
  for (const name of ["Where I built it", "What I build with", "Let’s talk."]) {
    await toMiddle(page.getByRole("heading", { name }));
    await expect(page.getByRole("heading", { name })).toBeInViewport();
  }
  // Only the picture it opens with. The others are for devices without 3D.
  expect([...new Set(pictures)]).toEqual(["/studio/dark.webp"]);
  expect(complaints).toEqual([]);
});

test("the names of the topics I research lead to each of them", async ({
  page,
}) => {
  await page.goto("/");
  await live(page);
  const scene = page.locator("[data-shot=research]");
  await toMiddle(scene);
  const names = scene.getByRole("navigation").getByRole("link");
  const texts = scene.locator(".scene-did");
  const labels = scene.locator(".scene-label");
  const count = await names.count();
  expect(count).toBeGreaterThan(3);
  expect(await texts.count()).toBe(count);
  for (const at of [count - 1, 0, 2]) {
    await names.nth(at).click();
    await expect(names.nth(at)).toHaveAttribute("aria-current", "true");
    // One text and one label at a time.
    for (let i = 0; i < count; i++) {
      const word = texts.nth(i).locator(".word").last();
      await expect(word).toHaveCSS("opacity", i === at ? "1" : "0");
      await expect(labels.nth(i)).toBeVisible({ visible: i === at });
    }
    await expect(names.nth(at)).toBeInViewport();
  }
});

test("wherever the page stops, the number of the topic is there", async ({
  page,
}) => {
  await page.goto("/");
  await live(page);
  const scene = page.locator("[data-shot=research]");
  const labels = scene.locator(".scene-label");
  const count = await labels.count();
  for (let i = 0; i < count; i++)
    // Right after it has taken over from the last one, or after the scene has come in, and right before it is over.
    for (const at of [i + (i ? 0.02 : 0.12), i + 0.98]) {
      await scene.evaluate((e, k) => {
        const { top, height } = e.getBoundingClientRect();
        scrollTo({
          top: top + scrollY + k * (height - innerHeight),
          behavior: "instant",
        });
      }, at / count);
      const shown = labels.filter({ visible: true });
      await expect(shown, `at ${at}`).toHaveCount(1);
      await expect(labels.nth(i), `at ${at}`).toBeVisible();
      await expect(shown).toHaveCSS("opacity", "1");
    }
});

test("the links in the header land where their sections begin", async ({
  page,
}) => {
  await page.goto("/");
  await live(page);
  const menu = page.locator(".site-header");
  for (const [link, id] of [
    ["Projects", "projects"],
    ["Experience", "experience"],
    ["Skills", "skills"],
    ["Contact", "contact"],
  ]) {
    await menu.getByRole("link", { name: link }).click();
    const missedBy = () =>
      page
        .locator(`#${id}`)
        .evaluate((e) => Math.abs(e.getBoundingClientRect().top));
    await expect.poll(missedBy, { message: link }).toBeLessThan(1);
    await expect(menu.getByRole("link", { name: link })).toHaveAttribute(
      "aria-current",
      "true",
    );
  }
});

test("the mark in the header flies back to the top", async ({ page }) => {
  await page.goto("/");
  await live(page);
  await toMiddle(page.locator("#contact"));
  await page.locator(".home-link").click();
  // The text is out of the way for as long as the camera flies.
  await expect(page.locator("html[data-gliding]")).toBeAttached();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator("html[data-gliding]")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#main")).toBeFocused();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

test("the walk shows one job at a time, and its links lead to each", async ({
  page,
}) => {
  await page.goto("/");
  await live(page);
  await toMiddle(page.getByRole("heading", { name: "Where I built it" }));
  const links = page.getByRole("navigation", { name: "Places" });
  const roles = page.locator(".career-role");
  const count = await roles.count();
  expect(await links.getByRole("link").count()).toBe(count);
  /** How much of each text the frames of light leave open, 0 to 1. */
  const open = () =>
    roles.evaluateAll((all) =>
      all.map((role) => {
        // Short forms leave out values that repeat, just like those of a margin.
        const [, right = 0, , left = right] = getComputedStyle(role)
          .clipPath.replace(/^inset\(|\)$/g, "")
          .split(" ")
          .map((v) => Number.parseFloat(v) || 0);
        return Math.max(0, 1 - (left + right) / role.clientWidth);
      }),
    );
  // There and back, so that the frames pass over the texts in both directions.
  for (const at of [1, count - 1, 0]) {
    const link = links.getByRole("link").nth(at);
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "true");
    await expect
      .poll(async () => (await open()).map((k) => Math.round(k * 50) / 50))
      .toEqual(Array.from({ length: count }, (_, i) => Number(i === at)));
  }
});

test("on the walk one line after the other is told, and pointing at one picks it", async ({
  page,
}) => {
  await page.goto("/");
  await live(page);
  const first = page.locator(".career-role").first();
  const lines = first.locator("[data-form]");
  /** The page is stopped in the middle of what it tells about the `i`-th line. */
  const tell = (i: number) =>
    page.locator(".career").evaluate(
      (section, k) =>
        scrollTo({
          top: section.getBoundingClientRect().top + scrollY + k * innerHeight,
          behavior: "instant",
        }),
      (i + 0.5) * TELL,
    );
  const told = () =>
    lines.evaluateAll((all) => all.map((e) => "said" in e.dataset));
  const only = (i: number) => async () =>
    (await told()).every((said, at) => said === (at === i));
  const shades = () =>
    lines
      .locator("dd")
      .evaluateAll((all) => all.map((e) => getComputedStyle(e).color));
  for (const i of [0, 3, 1]) {
    await tell(i);
    await expect.poll(only(i)).toBe(true);
    // The robot shows which one it is. The text itself reads equally well all the time.
    expect(new Set(await shades()).size).toBe(1);
  }
  await lines.nth(4).hover();
  await expect.poll(only(4)).toBe(true);
  // The next step of the scroll takes over again.
  await tell(2);
  await expect.poll(only(2)).toBe(true);
});

test("on a phone the walk shows the text of one line at a time, and tapping a name shows its own", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("/");
  await live(page);
  const lines = page.locator(".career-role").first().locator("[data-form]");
  const shows = () =>
    lines
      .locator("dd")
      .evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity));
  const only = (i: number) => async () =>
    (await shows()).every((v, at) => v === (at === i ? "1" : "0"));
  for (const i of [0, 4]) {
    await page.locator(".career").evaluate(
      (section, k) =>
        scrollTo({
          top: section.getBoundingClientRect().top + scrollY + k * innerHeight,
          behavior: "instant",
        }),
      (i + 0.5) * TELL,
    );
    await expect.poll(only(i)).toBe(true);
  }
  await lines.nth(1).locator("dt").tap();
  await expect.poll(only(1)).toBe(true);
  // All of the names and the text are above the robot, on the screen.
  await expect(lines.nth(1).locator("dd")).toBeInViewport({ ratio: 1 });
  await context.close();
});

test("phones open with the robot in full light, and the address bar leaves the canvas alone", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const pictures: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/studio/")) pictures.push(new URL(r.url()).pathname);
  });
  // The 3D code never arrives, so only the picture can be there.
  let arrive = () => {};
  const held = new Promise<void>((done) => {
    arrive = done;
  });
  await page.route(/\/chunks\/.*\.js/, async (route) => {
    const response = await route.fetch();
    if ((await response.body()).length > 600_000) await held;
    await route.fulfill({ response });
  });
  await page.goto("/", { waitUntil: "commit" });
  const robot = page.locator(".hero-robot");
  await expect(robot).toHaveCSS("background-image", /lit\.webp/);
  await expect(robot).toHaveCSS("opacity", "1");
  await expect(page.locator(".studio canvas")).toHaveCount(0);
  arrive();
  await live(page);
  await expect(robot).toHaveCSS("opacity", "0");
  expect([...new Set(pictures)]).toEqual(["/studio/lit.webp"]);

  // Setting its size, even to the same one, empties a canvas and costs a frame.
  const sized = await page.evaluate(async () => {
    const canvas = document.querySelector(".studio canvas");
    if (!canvas) throw new Error("There is no canvas");
    let times = 0;
    const watch = new MutationObserver((all) => {
      times += all.length;
    });
    watch.observe(canvas, { attributeFilter: ["width", "height"] });
    for (let i = 0; i < 5; i++) {
      dispatchEvent(new Event("resize"));
      await new Promise((done) => setTimeout(done, 50));
    }
    return times;
  });
  expect(sized).toBe(0);
  await context.close();
});

test("the voice reads another line when asked", async ({ page }) => {
  await page.goto("/");
  await live(page);
  const button = page.getByRole("button", { name: "Read another one" });
  await toMiddle(page.locator("[data-shot=voice]"));
  const line = button.locator(".voice-written");
  const before = await line.innerText();
  await button.click();
  await expect(line).not.toHaveText(before);
});

test("a project opens from its cover, and coming back lands in front of it", async ({
  page,
}) => {
  const complaints = listen(page);
  await page.goto("/");
  await live(page);
  const titles = await projects(page).locator("h3").allInnerTexts();
  await turnTo(page, 2);
  await facing(projects(page).nth(2));
  const cover = await projects(page)
    .nth(2)
    .locator("[data-cover]")
    .boundingBox();
  if (!cover) throw new Error("The cover isn't on screen");
  await page.mouse.click(cover.x + cover.width / 2, cover.y + cover.height / 2);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText(titles[2]);
  await page.getByRole("link", { name: "Next project" }).click();
  await expect(title).toHaveText(titles[3]);
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(page).toHaveURL(/\/#projects$/);
  await facing(projects(page).nth(3));
  // The browser's own button works as well.
  await page.goBack();
  await expect(title).toHaveText(titles[3]);
  await page.goForward();
  await expect(page).toHaveURL(/\/#projects$/);
  await turnTo(page, 1);
  await facing(projects(page).nth(1));
  expect(complaints).toEqual([]);
});

test("the words change over during a change of pages, not after it", async ({
  page,
}) => {
  // Stops every change of pages shortly before its end.
  await page.addInitScript(() => {
    const real = document.startViewTransition;
    document.startViewTransition = function (
      this: Document,
      ...rest: Parameters<typeof real>
    ) {
      const change = Reflect.apply(real, this, rest) as ViewTransition;
      change.ready.then(() => {
        for (const a of document.getAnimations()) {
          const { pseudoElement } = (a.effect ?? {}) as KeyframeEffect;
          if (!pseudoElement?.startsWith("::view-transition")) continue;
          a.pause();
          a.currentTime = 700;
        }
        document.documentElement.dataset.stopped = "";
      });
      return change;
    } as typeof real;
  });
  await page.goto("/projects");
  await live(page);
  const href = await page.locator("main li a").first().getAttribute("href");
  await page.goto(href ?? "");
  await live(page);
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(page.locator("html[data-stopped]")).toBeAttached();
  const heading = page.getByRole("heading", { name: "Projects", exact: true });
  const box = await heading.boundingBox();
  if (!box) throw new Error("The heading isn't there");
  const { channels } = await sharp(
    await page.screenshot({ clip: { ...box, width: 300 } }),
  ).stats();
  // White letters on the dark room.
  expect(channels[0].max).toBeGreaterThan(200);
});

test("the covers stand in the same place however wide the window is", async ({
  page,
}) => {
  const middles: number[] = [];
  for (const [width, height] of [
    [1200, 760],
    [2200, 1200],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await live(page);
    await turnTo(page, 1);
    await facing(projects(page).nth(1));
    const box = await projects(page)
      .nth(1)
      .locator("[data-cover]")
      .boundingBox();
    if (!box) throw new Error("The cover isn't on screen");
    middles.push((box.x + box.width / 2) / width);
  }
  expect(middles[1]).toBeCloseTo(middles[0], 2);
});

test("however fast one scrolls, no text runs into a figure or its label", async ({
  page,
}) => {
  await page.goto("/");
  await live(page);
  test.setTimeout(120_000);
  const wrong = await page.evaluate(async () => {
    const found: string[] = [];
    const labels = [...document.querySelectorAll<HTMLElement>(".scene-label")];
    const texts = [
      ...document.querySelectorAll<HTMLElement>(
        ".scene-text, #experience-title",
      ),
    ];
    const end =
      (document.querySelector("#experience-title")?.closest("section")
        ?.offsetTop ?? 0) + innerHeight;
    // Looks once everything in a frame has had its turn, at what is really on the screen then.
    const frame = () =>
      new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    let seen = 0;
    const look = () => {
      const shown = labels.filter(
        (e) =>
          e.style.visibility === "visible" && Number(e.style.opacity) > 0.06,
      );
      seen += shown.length;
      if (shown.length > 1) found.push(`${scrollY}: ${shown.length} labels`);
      for (const label of shown) {
        const { top } = label.getBoundingClientRect();
        for (const text of texts) {
          if (Number(getComputedStyle(text).opacity) < 0.06) continue;
          const box = text.getBoundingClientRect();
          // The last lines of a text may just touch the air around the label.
          if (box.bottom > top + 12 && box.top < innerHeight * 0.95)
            found.push(`${scrollY}: ${text.textContent?.slice(0, 24)}`);
        }
      }
    };
    // Down and up, faster and faster, with a stop now and then for a figure to light up.
    for (const speed of [0.2, 0.5]) {
      for (const way of [1, -1]) {
        let y = way > 0 ? 0 : end;
        for (let i = 0; y >= 0 && y <= end; i++) {
          scrollTo({ top: y, behavior: "instant" });
          await frame();
          look();
          if (i % 7 === 6)
            for (let n = 0; n < 30; n++) {
              await frame();
              look();
            }
          y += way * speed * innerHeight;
        }
      }
    }
    return { found, seen };
  });
  expect(wrong.seen).toBeGreaterThan(100);
  expect(wrong.found).toEqual([]);
});

test("a phone held sideways gets pictures, and the scene again when it is turned back", async ({
  page,
}) => {
  const complaints = listen(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await expect(page.locator(".studio[data-live=picture]")).toBeAttached();
  await showsPictures(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await live(page);
  await expect(page.locator(".scene-figure").first()).toBeHidden();
  expect(complaints).toEqual([]);
});

test("the keyboard turns the projects too", async ({ page }) => {
  await page.goto("/");
  await live(page);
  await page.getByRole("link", { name: "See all as a list" }).focus();
  for (const project of await projects(page).all()) {
    await page.keyboard.press("Tab");
    await expect(project).toBeFocused();
    await facing(project);
  }
});

test("without 3D there are pictures, and everything still works", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined });
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith("webgl")
        ? null
        : Reflect.apply(real, this, [kind, ...rest]);
    } as typeof real;
  });
  const complaints = listen(page, /3D could not start/);
  const picture = page.waitForResponse(/\/studio\/lit\.webp/);
  await page.goto("/");
  await expect(page.locator(".studio[data-live=picture]")).toBeAttached({
    timeout: 20_000,
  });
  expect((await picture).status()).toBe(200);
  await standsStill(page);
  await projects(page).nth(1).scrollIntoViewIfNeeded();
  await projects(page).nth(1).click();
  await expect(page).toHaveURL(/\/projects\/.+/);
  expect(complaints).toEqual([]);
});

/** What browsers of a few years ago, and Safari on phones to this day, know nothing about. */
const forget = (page: Page) =>
  page.addInitScript(() => {
    for (const name of ["requestIdleCallback", "cancelIdleCallback"]) {
      Reflect.deleteProperty(window, name);
      Reflect.deleteProperty(Window.prototype, name);
    }
    Reflect.deleteProperty(Document.prototype, "startViewTransition");
    Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined });
  });

for (const when of ["while it loads", "after it has loaded"])
  test(`the robot starts on a phone that knows less, ${when}`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const complaints = listen(page);
    await forget(page);
    // On slow lines the page is long there when its scripts arrive.
    if (when.startsWith("after"))
      await page.addInitScript(() => {
        Object.defineProperty(document, "readyState", {
          get: () => "complete",
        });
      });
    for (const visit of ["goto", "reload"] as const) {
      await (visit === "goto" ? page.goto("/") : page.reload());
      await live(page);
      await expect(page.locator("h1")).toHaveText(/Parth/);
      const scene = page.locator(".scene").first();
      await toMiddle(scene);
      await expect(
        scene.locator(".scene-label").filter({ visible: true }),
      ).toHaveCSS("opacity", "1");
    }
    expect(complaints).toEqual([]);
    await context.close();
  });

test("a computer without a graphics card gets pictures, and the page keeps answering", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined });
    const real = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      // UNMASKED_RENDERER_WEBGL
      return name === 0x9246 ? "Google SwiftShader" : real.call(this, name);
    };
  });
  const complaints = listen(page, /3D could not start/);
  await page.goto("/");
  await expect(page.locator(".studio[data-live=picture]")).toBeAttached();
  await expect(page.locator(".studio canvas")).toHaveCount(0);
  await standsStill(page);
  await showsPictures(page);
  expect(complaints).toEqual([]);
});

test("where the 3D scene breaks down later on, pictures take over", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined });
  });
  const complaints = listen(page, /3D could not start|(Context|Device) Lost/i);
  await page.goto("/");
  await live(page);
  await page.locator(".studio canvas").evaluate((canvas) => {
    (canvas as HTMLCanvasElement)
      .getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  });
  await expect(page.locator(".studio[data-live=picture]")).toBeAttached();
  await expect(page.locator(".studio canvas")).toHaveCount(0);
  await standsStill(page);
  await showsPictures(page);
  expect(complaints).toEqual([]);
});

test("with less motion wished for, nothing moves by itself", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const complaints = listen(page);
  await page.goto("/");
  await expect(page.locator(".studio[data-live=picture]")).toBeAttached();
  await expect(page.locator(".studio canvas")).toHaveCount(0);
  await standsStill(page);
  await projects(page).nth(1).click();
  await expect(page).toHaveURL(/\/projects\/.+/);
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(projects(page).nth(1)).toBeInViewport();
  expect(complaints).toEqual([]);
  await context.close();
});

test("without JavaScript the page can be read, projects open and messages arrive", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    // Its own place in the hourly limit for messages.
    extraHTTPHeaders: { "x-forwarded-for": "203.0.113.77" },
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await standsStill(page);
  // Nothing on offer that couldn't work.
  await expect(page.getByText("Read another one")).toBeHidden();
  const copies = page.locator(".copy");
  await expect(copies).toHaveCount(2);
  for (const copy of await copies.all()) await expect(copy).toBeHidden();
  const project = projects(page).first();
  const name = await project.locator("h3").innerText();
  await project.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.locator(".prose")).toBeVisible();

  await page.goto("/#contact");
  await page.getByLabel("Your name").fill("Grace");
  await page.getByLabel("Your email").fill("grace@example.com");
  await page.getByLabel("Message").fill("Sent from a very old browser.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Got it, thank you")).toBeVisible();
  await context.close();
});

test("email, phone and résumé are on the first screen, and all of them lead somewhere", async ({
  page,
  request,
}) => {
  // About what is left of a small laptop's screen.
  await page.setViewportSize({ width: 1296, height: 612 });
  await page.goto("/");
  await live(page);
  for (const place of [".hero", "#contact"]) {
    const part = page.locator(place);
    const mail = part.locator('a[href="mailto:abhangparth@gmail.com"]');
    const phone = part.locator('a[href="tel:+919552903486"]');
    if (place !== ".hero") await toMiddle(part);
    await expect(mail).toBeInViewport({ ratio: 1 });
    await expect(phone).toBeInViewport({ ratio: 1 });
    const resume = part.getByRole("link", { name: "Résumé" });
    const file = await request.get((await resume.getAttribute("href")) ?? "");
    expect(file.headers()["content-type"]).toBe("application/pdf");
  }
});

test("the site can say that it and its database are well", async ({
  request,
}) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ ok: true });
});

test("wrong addresses say so and offer a way back", async ({ page }) => {
  const nowhere = await page.goto("/nope");
  expect(nowhere?.status()).toBe(404);
  // Project pages start from a cached shell, so by the time the slug turns out to be
  // wrong the status is already sent. This tag keeps search engines away instead.
  await page.goto("/projects/nope");
  await expect(
    page.locator("meta[name=robots][content=noindex]").first(),
  ).toBeAttached();
  await expect(
    page.getByRole("heading", { name: "There’s nothing at this address." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to the start" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a rejected message keeps what was typed and points at the problem", async ({
  page,
}) => {
  await page.goto("/#contact");
  await page.getByLabel("Your name").fill("Ada");
  await page.getByLabel("Your email").fill("not an address");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByText("Check the email address, so I can reply."),
  ).toBeVisible();
  await expect(page.getByLabel("Your email")).toBeFocused();
  await expect(page.getByLabel("Your name")).toHaveValue("Ada");
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`nothing readable sticks out of a ${width} px window`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width, height: 800 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.goto("/projects");
    const project = await page
      .locator("main li a")
      .first()
      .getAttribute("href");
    for (const path of ["/", "/projects", project ?? "", "/nope"]) {
      await page.goto(path);
      const outside = await page.evaluate(() => {
        const found: string[] = [];
        const texts = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        const range = document.createRange();
        while (texts.nextNode()) {
          const text = texts.currentNode as Text;
          const box = text.parentElement;
          if (!text.data.trim() || !box?.checkVisibility()) continue;
          // Code and tables scroll inside their own boxes; decoration may run off the page.
          if (
            box.closest(
              "[aria-hidden=true], .sr-only, .table-scroll, pre, script, style, nextjs-portal",
            )
          )
            continue;
          range.selectNodeContents(text);
          if (
            [...range.getClientRects()].some(
              (r) => r.width > 1 && (r.right > innerWidth + 1 || r.left < -1),
            )
          )
            found.push(text.data.trim());
        }
        return found;
      });
      expect(outside, `${path} at ${width} px`).toEqual([]);
    }
    await context.close();
  });
}
