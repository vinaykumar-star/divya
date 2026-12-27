import {
  type Tile,
  clamp,
  tileY,
  tileX,
  ringAt,
  cords,
  route,
} from "../levels/route";
import type { Station } from "../puzzles/rules";
export type Input = {
  x: number;
  z: number;
  run: boolean;
  low: boolean;
  jump: boolean;
  grab: boolean;
  walk?: boolean;
};
const approach = (v: number, t: number, k: number) => v + clamp(t - v, -k, k);
export class Run {
  tiles: Tile[];
  i = 0;
  cp = 0;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  time = 0;
  ground = true;
  grace = 0.12;
  queue = 0;
  pace = 0;
  impact = 0;
  distance = 0;
  low = false;
  falls = 0;
  timed = 0;
  mode = "";
  phase = 0;
  duration = 1;
  target = 0;
  start = [0, 0, 0];
  angle = 0;
  omega = 0;
  anchor = 0;
  lastCord = -1;
  grabBuffer = 0;
  events: string[] = [];
  hint = "";
  broken = new Map<number, number>();
  roll = 0;
  finished = false;
  constructor(
    public level: number,
    public done: Station[] = [],
    cp = 0,
    public hard = false,
  ) {
    this.tiles = route(level);
    this.cp = this.tiles[cp]?.safe ? cp : 0;
    this.reset();
  }
  get t() {
    return this.tiles[this.i];
  }
  get next() {
    return this.tiles[this.i + 1];
  }
  get edge() {
    return this.t.b - this.z;
  }
  get station() {
    return this.t.station &&
      !this.done.includes(this.t.station) &&
      this.z >= this.t.a + 4.7
      ? this.t.station
      : undefined;
  }
  get wind() {
    return Math.sin(this.time * 1.7) * (this.hard ? 2.35 : 1.64);
  }
  reset() {
    this.i = this.cp;
    this.x = this.t.x;
    this.z = this.t.a + (this.cp === 0 ? 5 : 2);
    this.y = tileY(this.t, this.z);
    this.vx =
      this.vy =
      this.vz =
      this.pace =
      this.queue =
      this.grabBuffer =
      this.roll =
        0;
    this.grace = 0.12;
    this.ground = true;
    this.mode = "";
    this.broken.clear();
    this.low = false;
    this.lastCord = -1;
    this.timed =
      this.level === 4 &&
      this.done.includes("mandala") &&
      !this.done.includes("shrine")
        ? this.hard
          ? 43
          : 64
        : 0;
  }
  fail() {
    this.falls++;
    this.reset();
    this.events.push("fall");
  }
  move(k: string, index: number, d: number) {
    this.mode = k;
    this.phase = 0;
    this.duration = d;
    this.target = index;
    this.start = [this.x, this.y, this.z];
    this.queue = 0;
    this.ground = false;
    this.vx = this.vy = this.vz = 0;
    this.events.push("grip");
  }
  tick(input: Input, dt = 1 / 60) {
    const u = input,
      t = this.t,
      n = this.next;
    this.time += dt;
    this.hint = "";
    this.impact = Math.max(0, this.impact - dt * 4);
    this.roll = Math.max(0, this.roll - dt);
    if (this.timed > 0) {
      this.timed -= dt;
      if (this.timed <= 0) {
        this.fail();
        return;
      }
    }
    this.grabBuffer = u.grab ? 0.42 : this.grabBuffer - dt;
    if (this.mode === "rope") {
      this.hint = "Pump with W / S   ·   Space to release on the upswing";
      const L = 5.7;
      this.omega +=
        ((-9.81 / L) * Math.sin(this.angle) + u.z * 0.72 - 0.075 * this.omega) *
        dt;
      this.omega = clamp(this.omega, -1.95, 1.95);
      this.angle += this.omega * dt;
      if (Math.abs(this.angle) > 1.33) {
        this.angle = Math.sign(this.angle) * 1.33;
        this.omega *= -0.42;
      }
      this.z = this.anchor + L * Math.sin(this.angle);
      this.y = t.h + 3.85 - L * Math.cos(this.angle);
      this.x += u.x * dt * 1.7;
      if (u.jump) {
        this.mode = "";
        this.vz = clamp(L * Math.cos(this.angle) * this.omega, -7.9, 8.4);
        this.vy = clamp(L * Math.sin(this.angle) * this.omega + 1.45, -4, 5.1);
        this.grace = 0;
        this.lastCord = this.anchor;
        this.grabBuffer = 0;
        this.events.push("jump");
      }
      return;
    }
    if (this.mode) {
      const q = this.tiles[this.target],
        a = this.start;
      this.phase += dt / this.duration;
      if (this.mode === "hang") {
        this.hint = "A / D to shimmy   ·   Space to pull up";
        this.x = clamp(
          this.x + u.x * dt * 1.8,
          q.x - q.w / 2 + 0.3,
          q.x + q.w / 2 - 0.3,
        );
        if (u.jump || this.phase >= 1) this.move("climb", this.target, 0.75);
        return;
      }
      const p = clamp(this.phase, 0, 1),
        f = p * p * (3 - 2 * p);
      this.x = a[0] + (q.x - a[0]) * f * 0.55;
      this.z = a[2] + (q.a + 1.25 - a[2]) * (this.mode === "wall" ? f : f * f);
      this.y =
        a[1] +
        (q.h - a[1]) * Math.min(1, f * 1.65) +
        Math.sin(p * Math.PI) * (this.mode === "wall" ? 1.72 : 0.28);
      if (this.mode === "wall") this.x -= Math.sin(p * Math.PI) * 1.92;
      if (p >= 1) {
        this.i = this.target;
        this.mode = "";
        this.ground = true;
        this.events.push("land");
      }
      return;
    }
    if (t.kind === "break" && !this.broken.has(this.i)) {
      this.broken.set(this.i, this.time);
      this.events.push("creak");
    }
    if (t.kind === "break") {
      this.hint = "The bridge is breaking · Sprint";
      if (
        this.time - this.broken.get(this.i)! > (this.hard ? 1.68 : 2.5) &&
        this.ground
      ) {
        this.fail();
        return;
      }
    }
    if (t.kind === "wind")
      this.hint =
        Math.abs(this.wind) < 0.7
          ? "Wind easing · Cross now"
          : this.wind > 0
            ? "Gust  →   Lean left"
            : "←  Gust   Lean right";
    if (
      t.kind === "pendulum" &&
      Math.abs(this.z - t.a - 5) < 0.55 &&
      Math.abs(this.x - t.x - 3.6 * Math.sin(this.time * 2.25)) < 0.88 &&
      this.y < t.h + 1.18
    ) {
      this.fail();
      return;
    }
    if (t.kind === "slide") this.hint = "Hold Ctrl to slide under the lintel";
    if (n?.kind === "rings" || t.kind === "rings")
      this.hint = "Cross the turning gold sectors · Jump the gaps";
    if (this.ground) this.grace = 0.125;
    else this.grace -= dt;
    this.queue = u.jump ? 0.15 : this.queue - dt;
    if (n && this.edge < 4.5) {
      if (["climb", "vault", "wall"].includes(n.kind)) {
        this.hint =
          "Space   ·   " +
          (
            { vault: "Vault", wall: "Wall jump", climb: "Climb" } as Record<
              string,
              string
            >
          )[n.kind];
        if (this.queue > 0 && this.ground && this.edge < 3) {
          this.move(n.kind, this.i + 1, n.kind === "vault" ? 0.5 : 0.9);
          return;
        }
      } else if (n.kind === "swing")
        this.hint = "Sprint + jump   ·   F near each hanging rope";
      else if (n.gap)
        this.hint =
          n.gap > 3
            ? "Shift + Space   ·   Long jump"
            : "Space   ·   Jump from the gold edge";
    }
    if (n?.kind === "swing" && !this.ground) {
      this.hint = "F   ·   Catch the next rope";
      for (const c of cords(n)) {
        const offset = this.z - c;
        if (
          c !== this.lastCord &&
          offset >= -4.48 &&
          offset < -0.4 &&
          Math.abs(this.x - n.x) < 2.2 &&
          this.y > t.h - 2.8 &&
          this.grabBuffer > 0
        ) {
          this.angle = Math.asin(offset / 5.7);
          this.omega = clamp(
            (this.vz * Math.cos(this.angle) + this.vy * Math.sin(this.angle)) /
              5.7,
            0.65,
            1.32,
          );
          this.anchor = c;
          this.mode = "rope";
          this.events.push("creak");
          return;
        }
      }
    }
    this.low = u.low && this.ground;
    let speed = u.run ? 6.5 : u.walk ? 1.6 : 3.5;
    if (this.low) speed = this.pace > 3 ? 4.45 : 1.95;
    const accel = (this.ground ? (t.kind === "wet" ? 10 : 25) : 7.5) * dt;
    this.vx = approach(this.vx, u.x * speed, accel);
    this.vz = approach(this.vz, u.z * speed, accel);
    if (this.queue > 0 && this.grace > 0 && !this.low) {
      this.vy = Math.sqrt(2 * 9.81 * 0.85);
      this.queue = this.grace = 0;
      this.ground = false;
      this.events.push("jump");
    }
    this.pace = Math.hypot(this.vx, this.vz);
    const oldY = this.y,
      oldZ = this.z,
      was = this.ground;
    this.vy -= 9.81 * dt;
    this.y += this.vy * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    if (was) {
      this.x += tileX(t, this.time) - tileX(t, this.time - dt);
      if (t.kind === "wind") this.x += this.wind * dt;
      if (t.kind === "rings") {
        const a = ringAt(t, this.x, this.z, this.time).turn;
        this.x += a * (this.z - t.a - 12) * dt * 0.42;
        this.z -= a * (this.x - t.x) * dt * 0.42;
      }
    }
    if (this.i === 0) this.z = Math.max(t.a + 1, this.z);
    if (t.station && !this.done.includes(t.station)) {
      this.z = Math.min(this.z, t.a + 8.15);
      if (this.z >= t.a + 7.98) this.vz = 0;
    }
    if (t.kind === "slide" && !u.low && this.z > t.a + 4 && this.z < t.a + 6) {
      this.z = t.a + 4;
      this.vz = 0;
    }
    if (
      n &&
      ["vault", "climb", "wall"].includes(n.kind) &&
      this.z >= t.b - 0.38
    ) {
      this.z = t.b - 0.38;
      this.vz = 0;
    }
    if (!n && this.z > t.b - 3 && t.station && this.done.includes(t.station)) {
      this.finished = true;
      return;
    }
    this.ground = false;
    for (
      let j = Math.max(0, this.i - 1);
      j <= Math.min(this.i + 1, this.tiles.length - 1);
      j++
    ) {
      const q = this.tiles[j],
        h = tileY(q, this.z);
      if (
        this.z < q.a - 0.09 ||
        this.z > q.b + 0.09 ||
        Math.abs(this.x - tileX(q, this.time)) > q.w / 2 + 0.08
      )
        continue;
      if (
        q.kind === "break" &&
        this.time - (this.broken.get(j) ?? Infinity) > (this.hard ? 1.68 : 2.5)
      )
        continue;
      if (q.kind === "rings" && !ringAt(q, this.x, this.z, this.time).ok)
        continue;
      if (this.y <= h + (was ? 0.1 : 0) && this.vy <= 0 && oldY >= h - 0.12) {
        if (this.vy < -3) {
          this.impact = Math.min(0.8, Math.abs(this.vy) * 0.11);
          this.events.push("land");
          if (this.vy < -6.5) this.roll = 0.55;
        }
        this.i = j;
        this.ground = true;
        this.y = h;
        this.vy = 0;
        this.lastCord = -1;
        break;
      }
      if (
        j === this.i + 1 &&
        oldZ < q.a + 0.05 &&
        this.vy < 0 &&
        this.y < h &&
        this.y > h - 1.45
      ) {
        this.y = h - 1.85;
        this.z = q.a - 0.25;
        this.move("hang", j, 1.1);
        return;
      }
    }
    if (this.ground) {
      const before = this.distance;
      this.distance += this.pace * dt;
      if (Math.floor(before / 0.93) !== Math.floor(this.distance / 0.93))
        this.events.push(
          this.t.kind === "wet"
            ? "wet"
            : ["bridge", "break", "drift"].includes(this.t.kind)
              ? "wood"
              : "stone",
        );
      if (this.i > this.cp && this.t.safe && this.z > this.t.a + 1) {
        this.cp = this.i;
        this.events.push("checkpoint");
      }
      if (this.t.station === "shrine") this.timed = 0;
    }
    if (this.y < t.h - 5) this.fail();
  }
}
