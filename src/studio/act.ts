import { Euler, Quaternion, Vector3 } from "three/webgpu";
import { ANSWERS, Moves } from "./moves";
import { HIP, LEG, type PartName, type Robot, SIGN } from "./robot";
import { type Built, lift, type Shot } from "./shots";
import { type Mouth, REST } from "./speech";

/** Steps it takes from one frame of light to the next. An even number, so that it always arrives on both feet. */
const STEPS = 6;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;

/** Follows a goal like something with weight: a little late, a little too far. */
class Spring {
  speed = 0;
  constructor(
    public value = 0,
    private pull = 90,
    private drag = 13,
  ) {}
  to(goal: number, dt: number) {
    // Small steps, so that a late frame cannot throw it off.
    const steps = Math.ceil(dt / 0.008);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.speed +=
        ((goal - this.value) * this.pull - this.speed * this.drag) * h;
      this.value += this.speed * h;
    }
    return this.value;
  }
}

/** Which number in a shot says whether a part is on. */
const belongs: Record<PartName, keyof Built | null> = {
  torso: null,
  head: "head",
  antenna: "screen",
  voice: "voice",
  mouth: "mouth",
  screen: "screen",
  eyeL: "eyes",
  eyeR: "eyes",
  armL: "arms",
  armR: "arms",
  legL: "legs",
  legR: "legs",
};

/** What the robot does with itself. */
export class Act {
  /** 0 asleep in the dark, 1 awake. */
  awake = 0;
  /** What it looks at, in radians to the right and up from straight ahead of the camera. Null: whatever it likes. */
  look: { x: number; y: number } | null = null;
  /** What its mouth and its voice are doing, see speech.ts. */
  says: Mouth = REST;
  smile = 1;
  /** 1 while it doesn't know the answer, and 1 while it knows that there is none. */
  unsure = 0;
  denies = 0;
  private time = 0;
  private yaw = new Spring(0, 70, 13);
  private nod = new Spring(0.34, 70, 13);
  private hop = new Spring(0, 160, 9);
  private jolt = new Spring(0, 260, 13);
  private whip = new Spring(0, 130, 5);
  /** Its right arm, which it greets with, and its left one. */
  private raised = [new Spring(0, 60, 11), new Spring(0, 60, 11)];
  private shrug = new Spring(0, 80, 14);
  private shake = new Spring(0, 90, 15);
  private pace = new Spring(0, 40, 12);
  private walked = 0;
  private waving = [0, 0];
  private moves = new Moves();
  private lid = { next: 2.4, shut: 0 };
  private idle = { x: 0, y: 0, next: 0 };
  private seen = new Map<PartName, number>();
  private flash = new Map<PartName, number>();
  private left = new Map<PartName, number>();

  constructor(private robot: Robot) {}

  /** A little jump, when someone touches it. */
  bounce(power = 1) {
    this.hop.speed += 2.6 * power;
    this.whip.speed += 6 * power;
  }
  wave(seconds = 2.2) {
    this.waving = [seconds, 0];
  }
  /** Someone touches a part of it. False if it is still busy with the last time. */
  poke(part: PartName) {
    const { moves } = this;
    if (moves.is("apart")) return false;
    const move = ANSWERS[part];
    if (move && !moves.start(move, part)) return false;
    if (part === "armL") this.waving[0] = 1.5;
    if (part === "armR") this.waving[1] = 1.5;
    if (part === "antenna") this.whip.speed += 16;
    if (part === "torso") this.bounce(1.1);
    else this.whip.speed += 4;
    this.flash.set(part, 1);
    return true;
  }
  /** Enough of it: everything comes off, and goes back on. */
  burst() {
    return this.moves.start("apart", "torso");
  }
  /** Whether all of it is where it belongs. */
  get whole() {
    return !this.moves.is("apart");
  }
  /** A nod, when it has the answer. */
  agree() {
    this.nod.speed += 2.2;
    this.whip.speed += 3;
  }

  step(dt: number, shot: Shot) {
    this.time += dt;
    const { robot, time, moves } = this;
    moves.step(dt);
    const beat = moves.knocks("beat", 3);
    const laugh = moves.knocks("laugh", 4);
    const { joints, face } = robot;
    const up = this.awake;
    const { loud } = this.says;

    // ---- Walking: how far it has come says where its feet are, how fast it goes says how big its steps are
    const went = shot.gates > 0.05 ? Math.abs(shot.walk - this.walked) : 0;
    this.walked = shot.walk;
    const pace = this.pace.to(clamp((went / Math.max(dt, 0.001)) * 2.2), dt);
    const stride = shot.walk * STEPS * Math.PI;
    const swing = Math.sin(stride) * pace;
    for (const { side, hip } of joints.legs) {
      const kick = moves.arc("kick", side < 0 ? "legL" : "legR");
      hip.rotation.x = -swing * side * 0.46 - kick * 0.75;
      hip.position.y = HIP + clamp(Math.cos(stride) * side) * pace * 0.13;
      hip.position.z = swing * side * 0.12;
    }

    // ---- Standing, breathing, hopping
    const floating = 1 - Math.max(0, shot.legs);
    const hop = Math.max(-0.05, this.hop.to(0, dt));
    robot.root.position.y =
      lift(shot) +
      hop +
      moves.hold("apart") * 0.1 +
      floating * Math.sin(time * 1.1) * 0.05;
    const facing =
      shot.turn * RAD + Math.sin(time * 0.6) * 0.025 * up * (1 + floating);
    robot.root.rotation.y = facing + moves.turn("twirl");
    robot.body.position.y =
      LEG + 0.7 + Math.sin(time * 1.9) * 0.009 * up - Math.abs(swing) * 0.05;
    robot.body.rotation.x = this.jolt.to(0, dt) * 0.05 + pace * 0.03;
    robot.body.rotation.y = swing * 0.09;
    robot.body.rotation.z =
      Math.sin(time * 0.95) * 0.008 * up - Math.cos(stride) * pace * 0.035;

    // ---- Looking
    this.idle.next -= dt;
    if (this.idle.next < 0) {
      this.idle = {
        x: (Math.random() - 0.5) * 0.9,
        y: (Math.random() - 0.4) * 0.24,
        next: 1.6 + Math.random() * 2.6,
      };
    }
    const goal = this.look ?? this.idle;
    const wish = clamp(goal.x - facing, -1.05, 1.05);
    const asleep = 0.34 * (1 - up);
    const yaw = this.yaw.to(wish * 0.8 * up, dt);
    const nod = this.nod.to(
      clamp(-goal.y, -0.34, 0.4) * 0.75 * up + asleep,
      dt,
    );
    const shrug = this.shrug.to(this.unsure * clamp(shot.arms), dt);
    const shake = this.shake.to(this.denies, dt) * Math.sin(time * 9) * 0.24;
    robot.head.rotation.set(
      nod + loud * 0.03 + beat * 0.3 - laugh * 0.1,
      yaw - swing * 0.09 + shake + moves.turn("spin"),
      -yaw * 0.07 +
        Math.sin(time * 0.7) * 0.012 * up -
        shrug * 0.12 +
        (moves.hold("wink", "eyeL") - moves.hold("wink", "eyeR")) * 0.13,
    );
    robot.head.position.y =
      0.7 - 0.035 * (1 - up) + loud * 0.008 + moves.arc("spin") * 0.1;
    robot.sign.position.y = SIGN + moves.arc("flip") * 0.42;
    robot.sign.rotation.y = moves.turn("flip");

    // ---- Eyes
    const eyeX = clamp((wish - yaw) * 0.55 + wish * 0.12, -0.22, 0.22);
    const eyeY = clamp((goal.y + nod) * 0.5, -0.2, 0.2);
    this.lid.next -= dt;
    if (this.lid.next < 0) {
      this.lid.next = Math.random() < 0.2 ? 0.28 : 2 + Math.random() * 3.6;
      this.lid.shut = 1;
    }
    this.lid.shut = Math.max(0, this.lid.shut - dt / 0.17);
    const blink = 1 - Math.sin(this.lid.shut * Math.PI) ** 2;
    const lids = clamp((up - 0.35) / 0.4) * blink;
    for (const [i, eye] of face.eyes.entries()) {
      const wink = moves.hold("wink", i ? "eyeR" : "eyeL");
      eye.at.value.setRGB(eyeX, eyeY, 0);
      eye.open.value = Math.max(0.03, lids * (1 - wink));
      eye.calm.value += (1 - this.unsure - eye.calm.value) * clamp(dt * 7);
    }

    // ---- Mouth and voice
    const talk = loud * up;
    const { mouth } = face;
    const soon = clamp(dt * 30);
    const open = Math.max(this.says.open * up, laugh);
    mouth.open.value += (open - mouth.open.value) * soon;
    mouth.wide.value += (this.says.wide - mouth.wide.value) * soon;
    const still = loud < 0.001 && mouth.open.value < 0.03;
    mouth.smile.value +=
      ((still ? this.smile * (1 - Math.max(shrug, this.denies)) : 0) -
        mouth.smile.value) *
      clamp(dt * (still ? 4 : 20));
    joints.membrane.position.z =
      Math.sin(time * 88) * 0.014 * talk + talk * 0.022 + beat * 0.13;

    // ---- Antenna and arms
    joints.antennaTip.rotation.z =
      this.whip.to(this.yaw.speed * 0.12, dt) * 0.4;
    joints.antennaTip.rotation.x = -this.hop.speed * 0.03;
    this.waving = this.waving.map((left) => Math.max(0, left - dt));
    const raised = this.raised.map((arm, i) =>
      arm.to(this.waving[i] > 0 ? 1 : 0, dt),
    );
    for (const { side, shoulder, elbow, claws } of joints.arms) {
      const lifted = raised[side > 0 ? 1 : 0];
      const idle = Math.sin(time * 0.95 + side) * 0.03 * up;
      shoulder.position.y = 0.26 + shrug * 0.06 + (laugh + beat) * 0.05;
      shoulder.rotation.set(
        idle - 0.05 + hop * 0.5 + swing * side * 0.42 - shrug * 0.22,
        0,
        side * (0.07 + clamp(hop * 1.4, 0, 0.9) + shrug * 0.24) +
          side * lifted * 1.75,
      );
      elbow.rotation.set(
        -0.16 * (1 - lifted) -
          Math.sin(time * 0.95 + side + 0.6) * 0.04 * up -
          pace * 0.3 -
          shrug * 0.5,
        0,
        side * lifted * (0.95 + Math.sin(time * 9.5) * 0.34) +
          side * shrug * 1.5,
      );
      const grip = 0.12 + Math.sin(time * 0.8 + side) * 0.05 + lifted * 0.18;
      claws[0].rotation.z = -grip;
      claws[1].rotation.z = grip;
    }

    robot.root.updateMatrixWorld(true);
    this.pose(shot, dt, loud, beat);
  }

  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private e = new Euler();

  /** Puts every part where it belongs, or lets it hover nearby. */
  private pose(shot: Shot, dt: number, loud: number, beat: number) {
    const { p, q, s, e, time } = this;
    this.robot.parts.forEach((part, i) => {
      const { name, object, socket, away, tilt, screw, data } = part;
      const key = belongs[name];
      const on = key ? shot[key] : 1;
      // Below nothing it is further away, and too small to see.
      const free = 1 - on;
      object.visible = on > -0.98;
      // Whatever belongs on the head waits further up while there is no head.
      const high = key && socket.parent === this.robot.head ? 1 - shot.head : 0;
      socket.matrixWorld.decompose(object.position, object.quaternion, s);
      if (free > 0.0005) {
        const drift = Math.sin(time * 0.8 + i * 1.7);
        p.set(
          away[0] * free,
          (away[1] + high * 1.9 + drift * 0.045) * free,
          away[2] * free,
        );
        object.position.add(p.applyQuaternion(object.quaternion));
        e.set(
          (tilt[0] + drift * 0.07) * free,
          (tilt[1] + Math.cos(time * 0.6 + i) * 0.09) * free,
          (tilt[2] + screw * Math.PI * 2) * free,
        );
        object.quaternion.multiply(q.setFromEuler(e));
      }
      const off = this.moves.off(name);
      if (off) {
        const near = clamp(on);
        p.set(off.x, off.y, off.z).multiplyScalar(near);
        object.position.add(p.applyQuaternion(object.quaternion));
        e.set(0, 0, Math.sin(time * 2.4 + i * 1.7) * 0.22 * off.left * near);
        object.quaternion.multiply(q.setFromEuler(e));
      }
      const left = off?.left ?? 0;
      const landed = left === 0 && (this.left.get(name) ?? 0) > 0;
      this.left.set(name, left);
      object.scale.setScalar(on < 0 ? 1 + on : 1);
      const before = this.seen.get(name) ?? on;
      this.seen.set(name, on);
      if (key && on >= 0.985 && (before < 0.985 || landed)) {
        this.flash.set(name, 1);
        this.jolt.speed += name.startsWith("leg") ? 3 : -5;
        this.whip.speed += 5;
      }
      const flash = Math.max(0, (this.flash.get(name) ?? 0) - dt / 0.7);
      this.flash.set(name, flash);
      const power = clamp((on - 0.9) / 0.1) * clamp((this.awake - 0.2) / 0.3);
      const pulse = name === "voice" ? 0.62 + (loud + beat) * 0.9 : 0.8;
      data.lit = power * (pulse + flash * 0.8);
      const { face } = this.robot;
      if (name === "mouth") face.mouth.lit.value = power * (1 + flash * 0.4);
      if (name === "screen")
        face.screen.lit.value = power * (0.85 + flash * 0.5);
      if (name === "eyeL") face.eyes[0].lit.value = power * (0.9 + flash * 0.5);
      if (name === "eyeR") face.eyes[1].lit.value = power * (0.9 + flash * 0.5);
    });
  }
}
