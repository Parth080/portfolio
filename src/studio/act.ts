import { Euler, Quaternion, Vector3 } from "three/webgpu";
import { LEG, type PartName, type Robot } from "./robot";
import { type Built, lift, type Shot } from "./shots";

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
  /** How loud its voice is right now, 0 to 1. */
  loud = 0;
  /** Its mouth and its eyes. */
  smile = 1;
  private time = 0;
  private yaw = new Spring(0, 70, 13);
  private nod = new Spring(0.34, 70, 13);
  private hop = new Spring(0, 160, 9);
  private jolt = new Spring(0, 260, 13);
  private whip = new Spring(0, 130, 5);
  private raised = new Spring(0, 60, 11);
  private waving = 0;
  private lid = { next: 2.4, shut: 0 };
  private idle = { x: 0, y: 0, next: 0 };
  private seen = new Map<PartName, number>();
  private flash = new Map<PartName, number>();

  constructor(private robot: Robot) {}

  /** A little jump, when someone touches it. */
  bounce(power = 1) {
    this.hop.speed += 2.6 * power;
    this.whip.speed += 6 * power;
  }
  wave(seconds = 2.2) {
    this.waving = seconds;
  }

  step(dt: number, shot: Shot) {
    this.time += dt;
    const { robot, time } = this;
    const { joints, face } = robot;
    const up = this.awake;

    // ---- Standing, breathing, hopping
    const floating = 1 - shot.legs;
    const hop = Math.max(-0.05, this.hop.to(0, dt));
    robot.root.position.y =
      lift(shot) + hop + floating * Math.sin(time * 1.1) * 0.05;
    robot.root.rotation.y =
      shot.turn * RAD + Math.sin(time * 0.6) * 0.025 * up * (1 + floating);
    robot.body.position.y = LEG + 0.7 + Math.sin(time * 1.9) * 0.009 * up;
    robot.body.rotation.x = this.jolt.to(0, dt) * 0.05;
    robot.body.rotation.z = Math.sin(time * 0.95) * 0.008 * up;

    // ---- Looking
    this.idle.next -= dt;
    if (this.idle.next < 0) {
      this.idle = {
        x: (Math.random() - 0.5) * 0.9,
        y: (Math.random() - 0.4) * 0.24,
        next: 1.6 + Math.random() * 2.6,
      };
    }
    const sweep = shot.beam * up;
    const at = this.look ?? this.idle;
    const goal = {
      x: at.x * (1 - sweep) + Math.sin(time * 0.8) * 0.62 * sweep,
      y: at.y * (1 - sweep) + (Math.sin(time * 1.7) * 0.07 - 0.16) * sweep,
    };
    const wish = clamp(goal.x - robot.root.rotation.y, -1.05, 1.05);
    const asleep = 0.34 * (1 - up);
    const yaw = this.yaw.to(wish * 0.8 * up, dt);
    const nod = this.nod.to(
      clamp(-goal.y, -0.34, 0.4) * 0.75 * up + asleep,
      dt,
    );
    robot.head.rotation.set(
      nod + this.loud * 0.035,
      yaw,
      -yaw * 0.07 + Math.sin(time * 0.7) * 0.012 * up,
    );
    robot.head.position.y = 0.7 - 0.035 * (1 - up) + this.loud * 0.008;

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
    for (const eye of face.eyes) {
      eye.at.value.setRGB(eyeX, eyeY, 0);
      eye.open.value = Math.max(0.03, lids);
      eye.scan.value = sweep > 0.02 ? Math.sin(time * 2.6) * 0.75 * sweep : 0;
    }

    // ---- Mouth and voice
    const talk = this.loud * up;
    const { mouth } = face;
    mouth.open.value += (talk ** 0.8 - mouth.open.value) * clamp(dt * 26);
    mouth.wide.value = 1 - mouth.open.value * 0.32;
    mouth.smile.value = this.smile * (1 - clamp(mouth.open.value * 3));
    joints.membrane.position.z =
      Math.sin(time * 88) * 0.014 * talk + talk * 0.022;

    // ---- Antenna and arms
    joints.antennaTip.rotation.z =
      this.whip.to(this.yaw.speed * 0.12, dt) * 0.4;
    joints.antennaTip.rotation.x = -this.hop.speed * 0.03;
    this.waving = Math.max(0, this.waving - dt);
    const raised = this.raised.to(this.waving > 0 ? 1 : 0, dt);
    for (const { side, shoulder, elbow, claws } of joints.arms) {
      const lifted = side > 0 ? 0 : raised;
      const swing = Math.sin(time * 0.95 + side) * 0.03 * up;
      shoulder.rotation.set(
        swing - 0.05 + hop * 0.5,
        0,
        side * (0.07 + clamp(hop * 1.4, 0, 0.9)) + side * lifted * 1.75,
      );
      elbow.rotation.set(
        -0.16 * (1 - lifted) - Math.sin(time * 0.95 + side + 0.6) * 0.04 * up,
        0,
        side * lifted * (0.95 + Math.sin(time * 9.5) * 0.34),
      );
      const grip = 0.12 + Math.sin(time * 0.8 + side) * 0.05 + lifted * 0.18;
      claws[0].rotation.z = -grip;
      claws[1].rotation.z = grip;
    }

    robot.root.updateMatrixWorld(true);
    this.pose(shot, dt);
  }

  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private e = new Euler();

  /** Puts every part where it belongs, or lets it hover nearby. */
  private pose(shot: Shot, dt: number) {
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
      object.scale.setScalar(on < 0 ? 1 + on : 1);
      const before = this.seen.get(name) ?? on;
      this.seen.set(name, on);
      if (key && before < 0.985 && on >= 0.985) {
        this.flash.set(name, 1);
        this.jolt.speed += name.startsWith("leg") ? 3 : -5;
        this.whip.speed += 5;
      }
      const flash = Math.max(0, (this.flash.get(name) ?? 0) - dt / 0.7);
      this.flash.set(name, flash);
      const power = clamp((on - 0.9) / 0.1) * clamp((this.awake - 0.2) / 0.3);
      const pulse = name === "voice" ? 0.62 + this.loud * 0.9 : 0.8;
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
