import { found } from "./document";
import { type FormName, isForm } from "./forms";
import { REMARKS } from "./moves";
import { Pace } from "./pace";
import { SILENCE } from "./pen";
import {
  blend,
  ease,
  isShot,
  RING,
  ROBOT,
  type Screen,
  type Shot,
  type ShotName,
  type Station,
  SWAY,
  shotAt,
  stationAt,
  take,
  WALK,
} from "./shots";
import { mouthAt, REST, saying, speech, waveAt } from "./speech";
import { SIDE } from "./voices";
import { type Words, World } from "./world";

const INTERACTIVE = "a, button, input, textarea, select, label";
/** What it says where, and how many seconds pass before and after each line. */
const scripts: Partial<Record<ShotName, keyof typeof LOOK>> = {
  hello: "hello",
  voice: "read",
  lips: "sync",
};
const LOOK = { hello: 0.1, read: 1.1, sync: 0.2 };
const PAUSE = { hello: 0.85, read: 1.9, sync: 0.9 };
/** How long it thinks about a question, and how long its answer stands. */
const THINK = 1.15;
const ANSWER = 2.7;
/** Seconds in which the answer appears around it, and goes away again. */
const APPEAR = 0.35;
/** This many touches within so many seconds are too many: it falls apart. */
const ENOUGH = { touches: 4, seconds: 2.4 };
/** The most pixels worth drawing: beyond this it looks the same and only gets slower. */
const PIXELS = 3_200_000;
/** Pixels per point at most, for every step of the pace. From the third one on there is no glow either. */
const SHARP = [2, 1.4, 1, 0.75];
/** The same for phones. Their points are so small that more can't be told apart. */
const SHARP_SMALL = [1.5, 1.25, 1, 0.75];
/** Whether the texts come and go with the scrolling, see globals.css. Not every browser can do that yet. */
const FADES = globalThis.CSS?.supports("animation-timeline: view()") ?? false;
/** How long the robot takes to wake up. */
const WAKE = 1.7;

/** What the scene about research shows for one of its topics. */
export type Topic = {
  form: FormName;
  asks: readonly {
    ask: string;
    says: string;
    /** There is no answer, and that is what it says: with a shrug, or shaking its head. */
    pass?: "shrug" | "shake";
  }[];
};
export type Options = Words & { topics: readonly Topic[] };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Pages someone has left stay in the document, hidden, so that going back is instant. Only the open one counts. */
const inPage = <T extends HTMLElement>(what: string) =>
  [...document.querySelectorAll<T>(what)].filter(
    (e) => e.getClientRects().length > 0,
  );

/** Measures the page: `.shell` is the column all text stands in. */
function screenOf(w: number, h: number): Screen {
  const [shell] = inPage("main .shell");
  const [text] = inPage(".scene-text");
  const [jobs] = inPage(".career-roles");
  const left = shell
    ? shell.getBoundingClientRect().left +
      Number.parseFloat(getComputedStyle(shell).paddingLeft)
    : 0;
  return {
    tall: w / h < 0.9,
    aspect: w / h,
    edge: (left / w) * 2 - 1,
    column: text ? (text.getBoundingClientRect().right / w) * 2 - 1 : -1,
    jobs: jobs ? (jobs.getBoundingClientRect().right / w) * 2 - 1 : 0,
    // Once a section has settled, its text ends this far down the screen. Some air and the label belong to it.
    texts: Object.fromEntries(
      inPage("[data-shot] [data-text]").map((text) => {
        const section = text.closest<HTMLElement>("[data-shot]");
        const labels = section?.querySelectorAll<HTMLElement>("[data-label]");
        const end =
          text.offsetTop +
          text.offsetHeight +
          Math.min(28, h * 0.03) +
          Math.max(0, ...[...(labels ?? [])].map((e) => e.offsetHeight));
        return [section?.dataset.shot, 1 - (end / h) * 2];
      }),
    ),
    robot: robotOf(w, h),
    over: overOf(h),
    ring: matchMedia(RING).matches,
    walk: matchMedia(WALK).matches,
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
    column: -1,
    jobs: 0,
    texts: {},
    robot: null,
    over: null,
    ring: false,
    walk: false,
  };
  private shot: Shot = take("hello", 0, this.screen);
  private behind: { top: number; middle: number } | null = null;
  private raf = 0;
  private last = 0;
  /** Counts down after a change of page, while the camera takes its time to get to the new one. */
  private journey = 0;
  /** On its way straight to another part of the page, past everything in between. */
  private flight: {
    from: Shot;
    y: number;
    seconds: number;
    t: number;
  } | null = null;
  private pointer = { x: 0, y: 0, seen: -9999, inside: false };
  private lean = { x: 0, y: 0 };
  private off = new AbortController();
  private sizes = new ResizeObserver(() => this.measure());
  private pace = new Pace(SHARP.length - 1);
  /** The size of the canvas the page was measured for. */
  private size = { w: 0, h: 0 };
  /** Seconds since the 3D scene appeared, and since the current line came up. */
  private up = 0;
  private spoken = 0;
  /** The topic it is asked about, which of the questions it is, and seconds since then. */
  private question = { topic: 0, index: 0, t: 0 };
  private place: ShotName | null = null;
  private typed = "";
  /** What it reads out from the page: the element, and seconds until the next one. */
  private item: { at: HTMLElement | null; next: number } = {
    at: null,
    next: 0,
  };
  private over: HTMLElement | null = null;
  /** The scenes with a giant figure, and the text that comes after each one. */
  private scenes: {
    name: ShotName;
    text: HTMLElement;
    next: Element | null;
  }[] = [];
  /** The jobs on the page, and everything that was done there. */
  private jobs: HTMLElement[] = [];
  private things: HTMLElement[] = [];
  /** The one of them someone points at. Scrolling on to the next one ends that. */
  private pointed: { at: HTMLElement; told: number } | null = null;

  private constructor(
    private world: World,
    private topics: readonly Topic[],
    private fail: (error: unknown) => void,
    private sharp: readonly number[],
  ) {}

  static async open(
    canvas: HTMLCanvasElement,
    options: Options,
    signal: AbortSignal,
    fail: (error: unknown) => void,
  ) {
    // Without its typeface the robot still works.
    await document.fonts.load(`600 66px ${options.font}`).catch(() => {});
    signal.throwIfAborted();
    const small = Math.min(innerWidth, innerHeight) < 600;
    const world = await World.open(canvas, small, options);
    try {
      signal.throwIfAborted();
      const sharp = small ? SHARP_SMALL : SHARP;
      const stage = new Stage(world, options.topics, fail, sharp);
      // Phones take the graphics card away from pages they need the memory of.
      const { renderer } = world;
      const stop = renderer.onDeviceLost.bind(renderer);
      renderer.onDeviceLost = (info) => {
        stop(info);
        fail(new Error(info.message));
      };
      stage.measure();
      stage.cut();
      // Upright screens open with a picture that has the light on already. See .hero-robot in globals.css.
      if (stage.screen.tall) stage.up = WAKE + 0.35;
      stage.lighten();
      world.step(0);
      // At the top of the page that is the robot alone. The other scenes follow while it is already there.
      const top = scrollY < innerHeight / 2;
      await world.prepare(!top);
      signal.throwIfAborted();
      world.draw();
      stage.listen();
      if (top)
        world.prepare(true).catch((error) => {
          if (!stage.off.signal.aborted) fail(error);
        });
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
    addEventListener("resize", () => this.resized(), passive);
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
      speech.on("glide", (to) => {
        this.flight = to && { ...to, from: this.standing(this.shot), t: 0 };
      }),
    ])
      signal.addEventListener("abort", off);
    addEventListener("pointermove", (e) => this.point(e), passive);
    addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType !== "mouse") this.pick(e);
      },
      passive,
    );
    // Not already when a finger comes down: that may be the beginning of scrolling.
    addEventListener("click", (e) => this.touch(e), passive);
    document.documentElement.addEventListener(
      "pointerleave",
      () => {
        this.pointer.inside = false;
        this.over = null;
      },
      passive,
    );
    this.run();
  }

  /** On phones the address bar comes and goes with the scrolling. That changes the window, but nothing on the page. */
  private resized() {
    const { clientWidth: w, clientHeight: h } = this.world.canvas;
    if (w !== this.size.w || h !== this.size.h) this.measure();
  }
  /** The light comes on, and the robot wakes up. */
  private lighten() {
    this.world.power = clamp(this.up / 1.1) ** 1.5;
    this.world.act.awake = clamp((this.up - 0.35) / WAKE);
  }

  /** Reads where the sections are. */
  measure() {
    const { clientWidth: w, clientHeight: h } = this.world.canvas;
    if (!w || !h) return;
    this.size = { w, h };
    const place = (e: Element) => {
      const { top, height } = e.getBoundingClientRect();
      return { from: top + scrollY, to: top + scrollY + height - h };
    };
    const found = inPage("[data-shot]")
      .flatMap((e) => {
        const name = e.dataset.shot;
        if (!isShot(name)) return [];
        const { from, to } = place(e);
        const stops = e.dataset.stops?.split(" ").map(Number);
        // Shorter than the screen: its shot is reached when it is in the middle.
        const middle = (from + to) / 2;
        return to > from
          ? [{ name, from, to, stops }]
          : [{ name, from: middle, to: middle, stops }];
      })
      .sort((a, b) => a.from - b.from);
    if (found.length > 0) this.stations = found;
    const sections = inPage("[data-shot]");
    this.scenes = sections.flatMap((section, i) => {
      const { shot: name } = section.dataset;
      const text = section.querySelector<HTMLElement>(
        ":scope > .scene-view > .scene-text",
      );
      const next = sections[i + 1]?.querySelector(".scene-text, h2") ?? null;
      return isShot(name) && text ? [{ name, text, next }] : [];
    });
    this.jobs = inPage('[data-shot="work"] li[data-say]');
    // Not each for itself: on phones they are only their name and their text, without a box around both.
    this.things = this.jobs.flatMap((job) => [
      ...job.querySelectorAll<HTMLElement>("[data-form]"),
    ]);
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
    const most = this.sharp[this.pace.step];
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
    this.flight = null;
    this.typed = "";
    this.remark = { text: "", left: 0 };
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
    this.pick(e);
    document.documentElement.toggleAttribute("data-touchable", this.hits(e));
  }
  /** Pointing at something that was done draws it. */
  private pick(e: PointerEvent) {
    const at = (e.target as Element).closest?.<HTMLElement>("[data-form]");
    this.pointed = at ? { at, told: Math.floor(this.shot.told) } : null;
  }
  /** Whether the pointer is on the robot, with nothing of the page in between. */
  private hits(e: MouseEvent) {
    if ((e.target as Element).closest?.(INTERACTIVE)) return false;
    if (this.shot.dim > 0.3) return false;
    const { face, canvas } = this.world;
    const x = ((e.clientX / innerWidth) * 2 - 1 - face.x) * this.screen.aspect;
    const y = 1 - (e.clientY / canvas.clientHeight) * 2 - face.y;
    const size = 2 / this.shot.high;
    return Math.abs(x) < 1.2 * size && y < 1.35 * size && y > -3 * size;
  }
  /** Every part of the robot has its own answer to being touched. */
  private touch(e: MouseEvent) {
    if (e.button || !this.hits(e)) return;
    const { shot, place, world } = this;
    const { act, canvas } = world;
    if (!act.whole) return;
    const part = world.partAt(
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / canvas.clientHeight) * 2,
    );
    // While it reads, walks or is still being put together, it can't do without any of its parts.
    const busy =
      shot.paper > 0.1 ||
      Math.abs(shot.walk - Math.round(shot.walk)) > 0.05 ||
      Math.min(shot.head, shot.eyes, shot.mouth, shot.voice, shot.screen) <
        0.99 ||
      Math.min(shot.arms, shot.legs) < 0.99;
    if (busy || !part) {
      act.bounce(0.7);
      if (place && scripts[place]) speech.next();
      return;
    }
    const now = performance.now();
    this.touches = this.touches.filter((t) => now - t < ENOUGH.seconds * 1000);
    this.touches.push(now);
    if (this.touches.length >= ENOUGH.touches && act.burst()) {
      this.touches = [];
      this.remark = { text: "Oops", left: 9 };
      return;
    }
    if (!act.poke(part)) return;
    const text = REMARKS[part];
    if (text) this.remark = { text, left: 1.5 };
    if (place && scripts[place] && (place !== "hello" || !text)) speech.next();
  }
  private touches: number[] = [];
  /** What the sign says about being touched, and for how many more seconds. */
  private remark = { text: "", left: 0 };

  private run() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (document.hidden || this.off.signal.aborted) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    try {
      this.frame(now);
    } catch (error) {
      this.fail(error);
    }
  };
  private frame(now: number) {
    const { world } = this;
    const raw = (now - this.last) / 1000;
    this.last = now;
    const { flight } = this;
    if (!flight && this.solid.some((s) => s.from <= scrollY && s.to >= scrollY))
      return;
    const dt = Math.min(raw, 1 / 20);
    this.up += dt;
    this.lighten();

    const y = flight ? flight.y : scrollY;
    const { name } = stationAt(y, this.stations, innerHeight);
    if (name !== this.place) this.arrive(name);
    const goal = shotAt(y, this.stations, this.screen);
    if (flight) this.fly(flight, goal, dt);
    else this.follow(goal, dt);

    this.talk(name, dt);
    this.gaze(name);
    this.draw();
    const k = 1 - Math.exp(-dt * 2.6);
    const { pointer, lean } = this;
    const far = pointer.inside
      ? 1 + (SWAY.walking - 1) * Math.min(1, this.shot.gates)
      : 0;
    lean.x += (pointer.x * SWAY.x * far - lean.x) * k;
    lean.y += (pointer.y * -SWAY.y * far - lean.y) * k;
    world.free = this.room();
    world.aim(this.standing(this.shot), lean);
    world.step(dt);
    world.draw();
    speech.tell("frame", world.placed);
    if (this.pace.frame(raw)) this.measure();
  }

  /**
   * How much room the page leaves the giant figures. This goes by where the texts are, not by the clock: a figure is
   * gone before a text gets to it, however fast someone scrolls.
   */
  private room() {
    return Object.fromEntries(
      this.scenes.map(({ name, text, next }) => {
        // Its own text is above it only once that has come to a stand.
        const low = text.getBoundingClientRect().top - text.offsetTop;
        const own = 1 - low / (innerHeight * 0.03);
        const coming = next?.getBoundingClientRect().top ?? innerHeight * 2;
        // Where the next scene's text fades in it can't be seen until it is further up than that.
        const end = FADES && next?.matches(".scene-text") ? 0.68 : 0.96;
        const other = (coming / innerHeight - end) / 0.14;
        return [name, clamp(Math.min(own, other))];
      }),
    );
  }

  /** Keeps up with the scrolling, a little behind it. */
  private follow(goal: Shot, dt: number) {
    this.journey = Math.max(0, this.journey - dt);
    const hurry = this.journey > 0 ? 2.6 + (1.6 - this.journey) * 2 : 14;
    // Figures of the scenes in between don't have to light up on the way.
    if (Math.abs(goal.mark - this.shot.mark) > 1) this.shot.mark = goal.mark;
    this.shot = blend(this.shot, goal, 1 - Math.exp(-dt * hurry));
  }

  /** Goes straight to where the page will be, whatever lies in between. */
  private fly(flight: NonNullable<Stage["flight"]>, goal: Shot, dt: number) {
    flight.t = Math.min(1, flight.t + dt / flight.seconds);
    if (flight.t === 1) {
      this.flight = null;
      this.shot = goal;
      if (this.place === "hello") this.world.act.wave(1.8);
      return;
    }
    this.shot = blend(
      flight.from,
      this.standing(goal, flight.y),
      ease(flight.t),
    );
    this.shot.mark = flight.t < 0.5 ? flight.from.mark : goal.mark;
  }

  /** Where the page has something for the robot to stand behind, it moves with that instead of with the camera. */
  private standing(shot: Shot, y = scrollY): Shot {
    const { behind } = this;
    if (!behind || shot.behind < 0.001) return shot;
    const k = shot.behind;
    const edge = 1 - ((behind.top - y) / innerHeight) * 2;
    return {
      ...shot,
      up: shot.up + (edge - shot.up) * k,
      side: shot.side + (behind.middle - shot.side) * k,
      behind: 0,
    };
  }

  private arrive(name: ShotName) {
    const { act } = this.world;
    this.place = name;
    this.item = { at: null, next: 0.5 };
    const script = scripts[name];
    if (script && speech.now.script !== script) speech.next(script);
    this.greet = name === "run" ? 0.9 : 0;
    if (name !== "run" && name !== "hello") act.wave(0);
    act.smile = name === "lost" ? 0 : 1;
  }
  private greet = 0;

  /** What it says, what its mouth does meanwhile, and what stands on its display. */
  private talk(name: ShotName, dt: number) {
    const { act, robot, world } = { ...this.world, world: this.world };
    const { screen, track } = robot.face;
    act.says = REST;
    act.unsure = 0;
    act.denies = 0;
    world.sound = 0;
    this.spoken += dt;
    const { remark } = this;
    remark.left = Math.max(0, remark.left - dt);
    if (remark.text === "Oops" && act.whole)
      this.remark = { text: "All good", left: 1.4 };
    const script = scripts[name];
    if (script && this.up > WAKE * 0.7) this.say(script);
    track.step(this.spoken - LOOK.sync, this.shot.track * act.awake);
    this.ask(dt);
    if (name === "run" && this.greet > 0 && this.shot.legs > 0.99) {
      this.greet -= dt;
      if (this.greet <= 0) act.wave(2.4);
    }
    if (name === "work" || name === "tools") this.browse(name, dt);
    if (name === "work") {
      const { loud } = world.strokes;
      act.says = { open: loud * 0.9, wide: 0.95 - loud * 0.3, loud };
    }
    screen.show(this.caption(name));
  }

  private say(script: keyof typeof LOOK) {
    const { world } = this;
    const { said } = speech.lines[script][speech.now.index];
    if (script === "sync") world.robot.face.track.say(said);
    const { seconds } = saying(said);
    const t = (this.spoken - LOOK[script]) / seconds;
    world.act.says = mouthAt(said, t);
    world.sound = waveAt(said, t);
    if (this.spoken > LOOK[script] + seconds + PAUSE[script])
      speech.next(script);
  }

  /** Thinks about a question of the topic the page is at, then answers it, or says that there is no answer. */
  private ask(dt: number) {
    const { world, question, shot } = this;
    const topic = Math.floor(shot.topic);
    const asks = this.topics[topic]?.asks;
    if (!asks || shot.study < 0.4) {
      question.t = 0;
      world.asked = SILENCE;
      return;
    }
    const before = question.t;
    question.t += dt;
    const over = question.t > THINK + ANSWER;
    if (topic !== question.topic) this.question = { topic, index: 0, t: 0 };
    else if (over) {
      question.index = (question.index + 1) % asks.length;
      question.t = 0;
    }
    const { index, t } = this.question;
    const { pass } = asks[index];
    const [begun, left] = [t - THINK, THINK + ANSWER - t];
    world.asked = {
      t,
      given: ease(clamp(Math.min(begun, left) / APPEAR)),
      pass: Boolean(pass),
      turn: index,
    };
    if (begun < 0) return;
    if (pass === "shrug") world.act.unsure = 1;
    if (pass === "shake") world.act.denies = clamp((1.5 - begun) * 2);
    if (!pass && before < THINK) world.act.agree();
  }

  /** Goes through whatever the page has to read out: the job it stands at, what the pointer is on, or one by one. */
  private browse(name: "work" | "tools", dt: number) {
    const { item, over } = this;
    item.next -= dt;
    const all = () => inPage(`[data-shot="${name}"] [data-say]`);
    let at = item.at;
    if (name === "work") {
      at = this.screen.walk ? this.doing() : null;
    } else if (over?.closest(`[data-shot="${name}"]`)) {
      at = over;
      item.next = 1.32;
    } else if (item.next < 0 || !at) {
      // Of those on the screen, the next one.
      const seen = all().filter((e) => {
        const { top, bottom } = e.getBoundingClientRect();
        return top > innerHeight * 0.1 && bottom < innerHeight * 0.96;
      });
      at = seen[(at ? seen.indexOf(at) + 1 : 0) % (seen.length || 1)] ?? null;
      item.next = 1.32;
    }
    if (at === item.at) return;
    item.at?.removeAttribute("data-said");
    at?.setAttribute("data-said", "");
    item.at = at ?? null;
  }

  /** What the page tells about at this point of the walk. On the way to the next stop, that is the place itself. */
  private doing(): HTMLElement | null {
    const { walk, told } = this.shot;
    const now = Math.floor(told);
    if (this.pointed?.told !== now) this.pointed = null;
    const away = Math.abs(walk - Math.round(walk));
    const at =
      away > 0.05
        ? this.jobs[Math.round(walk)]
        : (this.pointed?.at ?? this.things[now]);
    return at ?? null;
  }
  /** What the strokes of light draw. On the way from job to job they are a tunnel. */
  private draw() {
    const { world, shot } = this;
    if (shot.study > shot.gates) {
      const topic = this.topics[Math.floor(shot.topic)];
      if (topic) world.drawn = topic.form;
      return;
    }
    if (shot.gates < 0.002) return;
    const form = this.doing()?.dataset.form;
    world.drawn = isForm(form) ? form : "tunnel";
  }

  private caption(name: ShotName) {
    const { shot, item, question } = this;
    if (this.up < WAKE) return "";
    if (this.remark.left > 0) return this.remark.text;
    if (name === "contact" || name === "hello") {
      const at = this.over?.closest(`[data-shot="${name}"]`) && this.over;
      const says = (at as HTMLElement | null)?.dataset.say;
      if (says) return says;
    }
    if (name === "contact") return this.typed.slice(-14) || "Hello";
    if (name === "work" || name === "tools") return item.at?.dataset.say ?? "";
    if (name === "page")
      return found.findLast(({ at }) => at < shot.scan)?.say ?? "";
    if (name === "research") {
      const asked = this.topics[question.topic]?.asks[question.index];
      if (!asked || !question.t) return "";
      return question.t < THINK ? asked.ask : asked.says;
    }
    if (name === "run")
      return shot.crowd > 0.02
        ? `${Math.round(shot.crowd * SIDE * SIDE)} live`
        : "";
    if (name === "projects") {
      const count =
        this.stations.find((s) => s.name === name)?.stops?.length ?? 0;
      return shot.ring > 0.5 && count
        ? `${Math.round(shot.cover) + 1} of ${count}`
        : "";
    }
    if (name !== "hello" || speech.now.script !== "hello") return "";
    return speech.lines.hello[speech.now.index].written;
  }

  /** Where it looks: at the pointer while that moves, otherwise at what the page is about. */
  private gaze(name: ShotName) {
    const { act, face, paper } = this.world;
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
    /** How far it is from standing in a frame of light, 0 to 1. While it walks it looks ahead. */
    const between = Math.abs(shot.walk - Math.round(shot.walk)) * 2;
    if (name === "contact" && field) act.look = box(field);
    else if (name === "projects" && shot.ring > 0.5 && !fresh)
      act.look = { x: 0, y: -0.42 };
    else if (name === "page" && shot.paper > 0.5 && shot.scan < 0.995)
      act.look = this.world.toward(paper.spot);
    else if (act.unsure || act.denies) act.look = { x: 0.1, y: 0.1 };
    else if (fresh) act.look = toward(pointer.x, pointer.y);
    else if (name === "work" && between > 0.06) act.look = { x: 0, y: 0 };
    else if (at && (name === "work" || name === "tools")) act.look = box(at);
    else if (name === "lips") act.look = { x: -0.06, y: 0 };
    else act.look = null;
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
