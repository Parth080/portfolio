/** Slower than this many seconds per frame looks like stuttering. */
const LATE = 0.0195;
/** How many frames it takes to tell. */
const FRAMES = 50;

/**
 * How much the scene leaves out so that frames keep arriving in time: 0 is nothing, and every step after that is
 * lighter to draw. Phones and laptops that save power show only 30 frames a second, however light those are. So a step
 * that doesn't make anything faster is taken back.
 */
export class Pace {
  step = 0;
  private limit = LATE;
  private before = 0;
  private frames = 0;
  private total = 0;
  /** Seconds since something changed. The first few frames after that say little. */
  private since = -1;

  constructor(private last: number) {}

  /** Takes the seconds since the last frame, and tells whether `step` is another one now. */
  frame(seconds: number) {
    this.since += seconds;
    // Someone was on another tab, or the page was busy with something else.
    if (this.since < 1.5 || seconds > 0.25) return false;
    this.frames++;
    this.total += seconds;
    if (this.frames < FRAMES) return false;
    const now = this.total / this.frames;
    this.frames = this.total = 0;
    if (this.before && now > this.before * 0.9) {
      this.limit = now * 1.25;
      return this.to(this.step - 1, 0);
    }
    this.before = 0;
    if (now < this.limit || this.step === this.last) return false;
    return this.to(this.step + 1, now);
  }

  private to(step: number, before: number) {
    this.step = step;
    this.before = before;
    this.since = 0;
    return true;
  }
}
