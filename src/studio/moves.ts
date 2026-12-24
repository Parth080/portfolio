import type { PartName } from "./robot";
import { ease } from "./shots";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** How many seconds each move takes. */
const SECONDS = {
  /** One eye closes. */
  wink: 0.7,
  /** A chuckle. */
  laugh: 1.1,
  /** The head goes once all the way around. */
  spin: 1.15,
  /** The sign jumps out of its slot and lands again. */
  flip: 0.95,
  /** Three beats out of the speaker. */
  beat: 1.35,
  /** One foot goes up. */
  kick: 0.75,
  /** All of it goes once around, in the air. */
  twirl: 0.9,
  /** Everything comes off and finds its way back. */
  apart: 2.6,
};
export type Move = keyof typeof SECONDS;

/** What a touch on each part sets off. A touched arm waves and the antenna swings, see act.ts. */
export const ANSWERS: Partial<Record<PartName, Move>> = {
  eyeL: "wink",
  eyeR: "wink",
  mouth: "laugh",
  head: "spin",
  screen: "flip",
  voice: "beat",
  legL: "kick",
  legR: "kick",
  torso: "twirl",
};
/** What its sign says meanwhile. */
export const REMARKS: Partial<Record<PartName, string>> = {
  antenna: "Online",
  head: "Whoa",
  screen: "Hey",
  voice: "Louder",
  armL: "Hi there",
  armR: "Hi there",
  legL: "Careful",
  legR: "Careful",
  torso: "Wheee",
};

/** The order in which the parts come back, and how far each one goes, seen from where it belongs. */
const OFF: [PartName, number, number, number][] = [
  ["legL", -0.28, 0, 0.1],
  ["legR", 0.28, 0, 0.1],
  ["voice", 0, -0.05, 0.75],
  ["armL", -0.5, 0.08, 0.15],
  ["armR", 0.5, 0.08, 0.15],
  ["head", 0, 0.26, 0],
  ["mouth", 0, -0.16, 0.6],
  ["eyeL", -0.3, 0.06, 0.6],
  ["eyeR", 0.3, 0.06, 0.6],
  ["antenna", -0.3, 0.1, 0],
  ["screen", 0.35, 0.1, 0.1],
];

/** Everything a touch can set off. All of it is 0 before and after. */
export class Moves {
  private going = new Map<Move, { t: number; part: PartName }>();

  /** False if it is busy with just that, or in pieces. */
  start(move: Move, part: PartName) {
    if (this.going.has(move) || this.going.has("apart")) return false;
    this.going.set(move, { t: 0, part });
    return true;
  }
  step(dt: number) {
    for (const [move, one] of this.going) {
      one.t += dt;
      if (one.t >= SECONDS[move]) this.going.delete(move);
    }
  }
  is(move: Move) {
    return this.going.has(move);
  }
  /** How far a move has come, 0 to 1. */
  private at(move: Move, part?: PartName) {
    const one = this.going.get(move);
    return !one || (part && one.part !== part) ? 0 : one.t / SECONDS[move];
  }
  /** Up and down again once. */
  arc(move: Move, part?: PartName) {
    return Math.sin(this.at(move, part) * Math.PI);
  }
  /** Radians of one full turn. */
  turn(move: Move) {
    return ease(this.at(move)) * Math.PI * 2;
  }
  /** Quickly there, stays for a while, and back. */
  hold(move: Move, part?: PartName) {
    const t = this.at(move, part);
    return ease(clamp(Math.min(t, 1 - t) * 4));
  }
  /** `times` knocks, each one weaker than the one before. */
  knocks(move: Move, times: number) {
    const t = this.at(move);
    return Math.sin(t * times * Math.PI) ** 2 * (1 - t);
  }
  /** Where a part is while everything is off, and how much of the way is left. */
  off(part: PartName) {
    const order = OFF.findIndex(([name]) => name === part);
    const t = this.at("apart") * SECONDS.apart;
    if (order < 0 || t === 0) return null;
    const out = 1 - (1 - clamp(t / 0.4)) ** 3;
    const back = clamp((t - 1 - order * 0.11) / 0.34);
    // Slow at first, then it snaps into place.
    const left = out * (1 - back ** 3);
    const [, x, y, z] = OFF[order];
    return { left, x: x * left, y: y * left, z: z * left };
  }
}
