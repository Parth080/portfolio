import levels from "./levels.json";
import {
  blend,
  isShot,
  MARKS,
  RING,
  ROBOT,
  type Screen,
  type Shot,
  type ShotName,
  type Station,
  shotAt,
  stationAt,
  take,
} from "./shots";
import { SECONDS, speech } from "./speech";
import { type Words, World } from "./world";

const INTERACTIVE = "a, button, input, textarea, select, label";
/** Seconds between the end of one line and the start of the next. */
const PAUSE = 2.4;
/** The most pixels worth drawing: beyond this it looks the same and only gets slower. */
const PIXELS = 3_200_000;
/** How long the robot takes to wake up. */
const WAKE = 1.7;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Pages someone has left stay in the document, hidden, so that going back is instant. Only the open one counts. */
const inPage = <T extends HTMLElement>(what: string) =>
  [...document.querySelectorAll<T>(what)].filter(
    (e) => e.getClientRects().length > 0,
  );

/** Measures the page: `.shell` is the column all text stands in. */
function screenOf(w: number, h: number): Screen {
  const [shell] = inPage("main .shell");
  const left = shell
    ? shell.getBoundingClientRect().left +
      Number.parseFloat(getComputedStyle(shell).paddingLeft)
    : 0;
  return {
    tall: w / h < 0.9,
    aspect: w / h,
    edge: (left / w) * 2 - 1,
    // Once a scene has settled, its text is this far down the screen. A little air belongs to it.
    texts: MARKS.map(({ shot }) => {
      const [text] = inPage(`[data-shot="${shot}"] .scene-text`);
      if (!text) return 0;
      const end = text.offsetTop + text.offsetHeight + Math.min(60, h * 0.05);
      return 1 - (end / h) * 2;
    }),
    robot: robotOf(w, h),
    over: overOf(h),
    ring: matchMedia(RING).matches,
  };
}

/** The room between the header and what the robot stands behind, when the page is scrolled all the way down. */
function overOf(h: number) {
  const [panel] = inPage("[data-behind]");
  if (!panel) return null;
  const top = panel.getBoundingClientRect().top + scrollY;
  const end = document.documentElement.scrollHeight - h;
  return Math.max(0.1, (top - end - 84) / h);
}

/** The opening shot is wherever the page has put its picture of the robot. */
function robotOf(w: number, h: number): Screen["robot"] {
  const [picture] = inPage(".hero-robot");
  if (!picture) return null;
  const { left, top, width, height } = picture.getBoundingClientRect();
  return {
    high: (ROBOT.high * h) / height,
    side: ((left + width / 2) / w) * 2 - 1,
    up: 1 - ((top + scrollY + height / 2) / h) * 2,
  };
}

/**
 * Keeps the robot in step with the page. Sections name their shot with `data-shot`, and the camera moves from
 * one to the next as the page scrolls. Sections marked `data-solid` hide the room while they fill the screen,
 * `data-say` is what the robot reads out from an element, and it stands behind whatever has `data-behind`.
 */
export class Stage {
  private stations: Station[] = [{ name: "hello", from: 0, to: 0 }];
  private solid: { from: number; to: number }[] = [];
  private screen: Screen = {
    tall: false,
    aspect: 1.6,
    edge: -0.93,
    texts: [],
    robot: null,
    over: null,
    ring: false,
  };
  private shot: Shot = take("hello", 0, this.screen);
  private behind: { top: number; middle: number } | null = null;
  private raf = 0;
  private last = 0;
  /** Counts down after a change of page, while the camera takes its time to get to the new one. */
  private journey = 0;
  private pointer = { x: 0, y: 0, seen: -9999, inside: false };
  private lean = { x: 0, y: 0 };
  private off = new AbortController();
  private sizes = new ResizeObserver(() => this.measure());
  private pace = { frames: 0, total: 0, since: 0, step: 0 };
  /** Seconds since the 3D scene appeared, and since the current line began. */
  private up = 0;
  private spoken = SECONDS + PAUSE - 0.7;
  private place: ShotName | null = null;
  private typed = "";
  /** What it reads out from the page: the element, and seconds until the next one. */
  private item: { at: HTMLElement | null; next: number } = {
    at: null,
    next: 0,
  };
  private over: HTMLElement | null = null;

  private constructor(private world: World) {}

  static async open(
    canvas: HTMLCanvasElement,
    options: Words,
    signal: AbortSignal,
  ) {
    await document.fonts.load(`600 66px ${options.font}`);
    signal.throwIfAborted();
    const small = Math.min(innerWidth, innerHeight) < 600;
    const world = await World.open(canvas, small, options);
    try {
      signal.throwIfAborted();
      const stage = new Stage(world);
      stage.measure();
      stage.cut();
      await world.prepare();
      signal.throwIfAborted();
      stage.listen();
      return stage;
    } catch (error) {
      world.dispose();
      throw error;
    }
  }

  get backend() {
    return (this.world.renderer.backend as { isWebGPUBackend?: boolean })
      .isWebGPUBackend
      ? "webgpu"
      : "webgl2";
  }

  private listen() {
    const { signal } = this.off;
    const passive = { signal, passive: true };
    this.sizes.observe(document.body);
    addEventListener("resize", () => this.measure(), passive);
    document.addEventListener("visibilitychange", () => this.run(), passive);
    const { act } = this.world;
    for (const off of [
      speech.on("line", () => {
        this.spoken = 0;
      }),
      speech.on("write", (text) => {
        this.typed = text;
      }),
      speech.on("sent", () => {
        this.typed = "Thank you";
        act.bounce();
        act.wave();
      }),
    ])
      signal.addEventListener("abort", off);
    addEventListener("pointermove", (e) => this.point(e), passive);
    addEventListener("pointerdown", (e) => this.touch(e), passive);
    document.documentElement.addEventListener(
      "pointerleave",
      () => {
        this.pointer.inside = false;
        this.over = null;
      },
      passive,
    );
    this.world.power = 0;
    this.run();
  }

  /** Reads where the sections are. */
  measure() {
    const { clientWidth: w, clientHeight: h } = this.world.canvas;
    if (!w || !h) return;
    const place = (e: Element) => {
      const { top, height } = e.getBoundingClientRect();
      return { from: top + scrollY, to: top + scrollY + height - h };
    };
    const found = inPage("[data-shot]")
      .flatMap((e) => {
        const name = e.dataset.shot;
        if (!isShot(name)) return [];
        const { from, to } = place(e);
        const count = Number(e.dataset.count) || undefined;
        // Shorter than the screen: its shot is reached when it is in the middle.
        const middle = (from + to) / 2;
        return to > from
          ? [{ name, from, to, count }]
          : [{ name, from: middle, to: middle, count }];
      })
      .sort((a, b) => a.from - b.from);
    if (found.length > 0) this.stations = found;
    this.solid = inPage("[data-solid]").map(place);
    const panel = inPage("[data-behind]")[0]?.getBoundingClientRect();
    this.behind = panel
      ? {
          top: panel.top + scrollY,
          middle: (panel.left + panel.right) / w - 1,
        }
      : null;
    this.screen = screenOf(w, h);
    this.world.covers.hang(
      this.screen.ring
        ? inPage<HTMLImageElement>(".carousel [data-cover] img")
        : [],
    );
    const most = [2, 1.4, 1, 0.75][this.pace.step];
    this.world.size(
      w,
      h,
      Math.min(devicePixelRatio || 1, most, Math.sqrt(PIXELS / (w * h))),
      this.screen,
    );
    this.world.simple = this.pace.step > 1;
  }

  /** The page has changed: go over to the new one. */
  travel() {
    this.measure();
    this.journey = 1.6;
    this.typed = "";
    this.over = null;
    this.item = { at: null, next: 0 };
  }
  /** Straight to where the page is, without moving there. */
  private cut() {
    this.shot = shotAt(scrollY, this.stations, this.screen);
    this.world.aim(this.shot);
  }

  private point(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    this.pointer = {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
      seen: performance.now(),
      inside: true,
    };
    this.over = (e.target as Element).closest?.("[data-say]") ?? null;
    document.documentElement.toggleAttribute("data-touchable", this.hits(e));
  }
  /** Whether the pointer is on the robot, with nothing of the page in between. */
  private hits(e: PointerEvent) {
    if ((e.target as Element).closest?.(INTERACTIVE)) return false;
    if (this.shot.dim > 0.3) return false;
    const { face, canvas } = this.world;
    const x = ((e.clientX / innerWidth) * 2 - 1 - face.x) * this.screen.aspect;
    const y = 1 - (e.clientY / canvas.clientHeight) * 2 - face.y;
    const size = 2 / this.shot.high;
    return Math.abs(x) < 1.2 * size && y < 0.8 * size && y > -3 * size;
  }
  /** Touching the robot makes it jump and say something else. */
  private touch(e: PointerEvent) {
    if (e.button || !this.hits(e)) return;
    const { act } = this.world;
    act.bounce();
    if (this.place === "hello" || this.place === "read") speech.next();
    else act.wave(1.4);
  }

  private run() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (document.hidden || this.off.signal.aborted) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const { world } = this;
    this.raf = requestAnimationFrame(this.tick);
    const raw = (now - this.last) / 1000;
    this.last = now;
    if (this.solid.some((s) => s.from <= scrollY && s.to >= scrollY)) return;
    const dt = Math.min(raw, 1 / 20);
    this.up += dt;
    world.power = clamp(this.up / 1.1) ** 1.5;
    world.act.awake = clamp((this.up - 0.35) / WAKE);

    const { name } = stationAt(scrollY, this.stations, innerHeight);
    if (name !== this.place) this.arrive(name);
    this.journey = Math.max(0, this.journey - dt);
    const goal = shotAt(scrollY, this.stations, this.screen);
    const hurry = this.journey > 0 ? 2.6 + (1.6 - this.journey) * 2 : 8;
    // What nobody sees doesn't have to travel: the figures of scenes in between, and covers that aren't up.
    if (Math.abs(goal.mark - this.shot.mark) > 1) this.shot.mark = goal.mark;
    if (this.shot.ring < 0.02) this.shot.cover = goal.cover;
    this.shot = blend(this.shot, goal, 1 - Math.exp(-dt * hurry));

    this.talk(name, dt);
    this.gaze(name, dt);
    const k = 1 - Math.exp(-dt * 2.6);
    const { pointer, lean } = this;
    lean.x += ((pointer.inside ? pointer.x * 0.075 : 0) - lean.x) * k;
    lean.y += ((pointer.inside ? pointer.y * -0.03 : 0) - lean.y) * k;
    world.aim(this.standing(this.shot), lean);
    world.step(dt);
    world.draw();
    speech.frame(world.placed);
    this.watchPace(raw);
  };

  /** Where the page has something for the robot to stand behind, it moves with that instead of with the camera. */
  private standing(shot: Shot): Shot {
    const { behind } = this;
    if (!behind || shot.behind < 0.001) return shot;
    const k = shot.behind;
    const edge = 1 - ((behind.top - scrollY) / innerHeight) * 2;
    return {
      ...shot,
      up: shot.up + (edge - shot.up) * k,
      side: shot.side + (behind.middle - shot.side) * k,
    };
  }

  private arrive(name: ShotName) {
    const { act } = this.world;
    this.place = name;
    this.item = { at: null, next: 0.5 };
    if (name === "read") speech.next("read");
    else if (name === "hello" && speech.now.script !== "hello")
      speech.next("hello");
    else this.spoken = Math.max(this.spoken, SECONDS + PAUSE - 1.1);
    if (name === "run") this.greet = 0.9;
    act.smile = name === "lost" ? 0.2 : 1;
  }
  private greet = 0;

  /** What it says, how loud each moment is, and what stands on its display meanwhile. */
  private talk(name: ShotName, dt: number) {
    const { act, robot } = this.world;
    const speaks = ["hello", "clone", "lips", "read"].includes(name);
    this.spoken += dt;
    // Something written stays on the display for a moment before it is read out.
    const wait = speech.now.script === "read" ? 0.9 : 0;
    const t = (this.spoken - wait) / SECONDS;
    if (
      speaks &&
      this.spoken > wait + SECONDS + (name === "lips" ? 0.5 : PAUSE)
    )
      speech.next(name === "read" ? "read" : "hello");
    // A line without a loudness of its own borrows one.
    const all = levels[speech.now.script];
    const loud = all[speech.now.index % all.length];
    act.loud =
      speaks && t >= 0 && t < 1 && this.up > WAKE
        ? loud[Math.floor(t * loud.length)] / 99
        : 0;
    if (name === "run" && this.greet > 0 && this.shot.legs > 0.99) {
      this.greet -= dt;
      if (this.greet <= 0) act.wave(2.6);
    }
    if (name === "work" || name === "tools") {
      this.browse(name, dt);
      const age = 0.42 - (this.item.next - 0.9);
      if (name === "tools" && age > 0 && age < 0.42 && !this.over)
        act.loud = Math.sin((age / 0.42) * Math.PI) * 0.7;
    }
    robot.face.screen.show(this.caption(name));
  }

  /** Goes through whatever the page has to read out: what the pointer is on, or one after the other. */
  private browse(name: ShotName, dt: number) {
    const { item } = this;
    item.next -= dt;
    const all = inPage(`[data-shot="${name}"] [data-say]`);
    let at = this.over && all.includes(this.over) ? this.over : null;
    if (!at && name === "work") {
      // The one in the middle of the screen.
      const far = (e: HTMLElement) => {
        const { top, bottom } = e.getBoundingClientRect();
        return Math.abs((top + bottom) / 2 - innerHeight * 0.45);
      };
      at = all.reduce<HTMLElement | null>(
        (best, e) => (!best || far(e) < far(best) ? e : best),
        null,
      );
    } else if (!at) {
      if (item.next > 0 && item.at) return;
      const from = item.at ? all.indexOf(item.at) : -1;
      at = all[(from + 1) % all.length] ?? null;
      item.next = 1.32;
    } else item.next = 1.32;
    if (at === item.at) return;
    item.at?.removeAttribute("data-said");
    at?.setAttribute("data-said", "");
    item.at = at;
  }

  private caption(name: ShotName) {
    const { script, index } = speech.now;
    if (name === "contact") return this.typed.slice(-14) || "Hi";
    if (name === "work" || name === "tools")
      return this.item.at?.dataset.say ?? "";
    if (name === "test") return this.shot.eyes > 0.99 ? "Testing" : "";
    if (name === "run") return this.shot.legs > 0.99 ? "Live" : "";
    if (name === "projects") {
      const count = this.stations.find((s) => s.name === name)?.count ?? 0;
      const { ring, cover } = this.shot;
      return ring > 0.5 && count ? `${Math.round(cover) + 1} of ${count}` : "";
    }
    if (!["hello", "clone", "lips", "read"].includes(name)) return "";
    if (this.up < WAKE) return "";
    const { text, written } = speech.lines[script][index];
    const wait = written ? 0.9 : 0;
    const t = (this.spoken - wait) / SECONDS;
    if (written && (t < 0 || t > 1.25)) return written;
    const words = text.replaceAll("-", "- ").split(" ");
    const long = words.reduce((sum, w) => sum + w.length + 1, 0);
    let passed = 0;
    for (const word of words) {
      passed += word.length + 1;
      if (passed / long > t) return word.replace(/[.,-]$/, "");
    }
    return words[words.length - 1].replace(/[.,]$/, "");
  }

  /** Where it looks: at the pointer while that moves, otherwise at what the page is about. */
  private gaze(name: ShotName, _dt: number) {
    const { act, face } = this.world;
    const { pointer, screen, shot } = this;
    const toward = (x: number, y: number) => ({
      x: clamp((x - face.x) * screen.aspect * shot.high * 0.36, -1.1, 1.1),
      y: clamp((y - face.y) * shot.high * 0.24, -0.5, 0.5),
    });
    const fresh = pointer.inside && performance.now() - pointer.seen < 3200;
    const { at } = this.item;
    const box = (e: Element) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return toward(
        (Math.min(right, left + 420) + left) / innerWidth - 1,
        1 - (top + bottom) / innerHeight,
      );
    };
    const field = document.activeElement?.matches?.("input, textarea")
      ? document.activeElement
      : null;
    if (name === "contact" && field) act.look = box(field);
    else if (name === "projects" && shot.ring > 0.5 && !fresh)
      act.look = { x: 0, y: -0.42 };
    else if (fresh) act.look = toward(pointer.x, pointer.y);
    else if (at && (name === "work" || name === "tools")) act.look = box(at);
    else if (name === "lips") act.look = { x: -0.12, y: 0 };
    else act.look = null;
  }

  /** If frames keep arriving late, draw fewer pixels, then leave out the glow. */
  private watchPace(raw: number) {
    const { pace } = this;
    pace.since += raw;
    if (pace.step > 2 || pace.since < 2.5 || raw > 0.25) return;
    pace.frames++;
    pace.total += raw;
    if (pace.frames < 50) return;
    if (pace.total / pace.frames > 0.024) {
      pace.step++;
      pace.since = 1;
      this.measure();
    }
    pace.frames = 0;
    pace.total = 0;
  }

  close() {
    cancelAnimationFrame(this.raf);
    this.off.abort();
    this.item.at?.removeAttribute("data-said");
    document.documentElement.removeAttribute("data-touchable");
    this.sizes.disconnect();
    this.world.dispose();
  }
}
