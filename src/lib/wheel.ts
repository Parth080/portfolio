/** Longer than this without a step, in milliseconds, and a new gesture begins. */
const PAUSE = 180;
/** No trackpad starts a gesture with a step this big, in pixels. */
const CLICK = 40;

type Step = { deltaY: number; timeStamp: number };

/**
 * Tells a mouse wheel from a trackpad. A trackpad glides by itself, in many small steps, and any smoothing on top
 * only makes the page lag behind the fingers. A wheel jumps by one step per click, and those jumps need evening out.
 */
export class Wheel {
  private last = Number.NEGATIVE_INFINITY;
  private clicks = false;

  /** How quickly to follow this step, as Lenis counts it. Null for a trackpad: the browser knows best. */
  follow({ deltaY, timeStamp }: Step, zoom = 1) {
    const gap = timeStamp - this.last;
    this.last = timeStamp;
    if (gap > PAUSE) {
      // In real pixels a trackpad counts in whole ones, even on a zoomed page. The wheel on a Mac doesn't.
      const real = Math.abs(deltaY) * zoom;
      this.clicks =
        Math.abs(deltaY) >= CLICK || Math.abs(real - Math.round(real)) > 2e-4;
    }
    if (!this.clicks) return null;
    // One click at a time glides on until the next one. A spinning wheel gets there sooner.
    return 0.2 - 0.11 * Math.min(1, Math.max(0, (gap - 20) / 130));
  }
}
