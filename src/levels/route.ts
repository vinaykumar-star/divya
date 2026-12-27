import { stationNames, type Station } from "../puzzles/rules";
export const roads = [
  "entry stairs bowls hall lamps hop hop rest hop drift hop stairs vault bridge leap rest beam climb shrine",
  "entry leap bridge balance bridge swing drift rest wind wind rest break break leap rest slide wall stairs shrine",
  "entry stairs wet hop water wet drift leap rest climb jugs hall beam pour wet stairs hop slide wet shrine",
  "entry stairs rings rest climb mirrors hop drift rest shadow stairs lift leap beam vault shrine",
  "entry stairs hall mandala rest break hop spin rest pendulum leap swing rest wind drift slide rest stairs break break wall stairs shrine hall final",
];
export type Tile = {
  kind: string;
  x: number;
  w: number;
  a: number;
  b: number;
  h: number;
  rise: number;
  gap: number;
  station?: Station;
  safe: boolean;
};
export function route(level: number) {
  let z = -5,
    h = 0,
    x = 0;
  return roads[level].split(" ").map((kind, i) => {
    let w = 6,
      l = 10,
      rise = 0,
      gap = 0;
    const station = Object.hasOwn(stationNames, kind)
      ? (kind as Station)
      : undefined;
    if (station) {
      w = 13;
      l = 17;
    }
    if (kind === "entry" || kind === "hall") {
      l = 15;
      w = 11;
    }
    if (kind === "stairs") {
      rise = 2.4;
      w = 7;
      l = 11;
    }
    if (kind === "vault") h += 1.04;
    if (kind === "climb") h += 1.93;
    if (kind === "hop" || kind === "drift" || kind === "spin") {
      w = 4.3;
      l = 7;
      gap = kind === "hop" ? 1.92 : 1.6;
    }
    if (kind === "leap") {
      w = 5;
      l = 9;
      gap = 3.68;
    }
    if (kind === "wall") {
      gap = 5.45;
    }
    if (kind === "swing") {
      gap = level === 1 ? 26 : 10;
      w = 6;
    }
    if (kind === "rings") {
      l = 24;
      w = 8;
    }
    if (kind === "beam" || kind === "wind") {
      w = kind === "wind" ? 2.65 : 1.85;
      l = 10;
    }
    if (kind === "break") {
      w = 4;
      l = 7;
    }
    if (kind === "lift") {
      rise = 3;
      l = 10;
    }
    if (["rest", "hall", "hop", "stairs", "bridge", "wet"].includes(kind))
      x += 1.65 * Math.sin(i * 1.34 + level);
    z += gap;
    let t: Tile = {
      x,
      a: z,
      b: z + l,
      h,
      w,
      kind,
      gap,
      rise,
      station,
      safe: !!station || ["entry", "rest", "stairs", "hall"].includes(kind),
    };
    z += l;
    h += rise;
    return t;
  });
}
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
export const tileY = (t: Tile, z: number) =>
  t.h + t.rise * clamp((z - t.a) / (t.b - t.a), 0, 1);
export const tileX = (t: Tile, time: number) =>
  t.x +
  (t.kind === "drift" || t.kind === "swing"
    ? Math.sin(time * 1.38) * 1.04
    : t.kind === "spin"
      ? Math.sin(time * 1.7) * 1.52
      : 0);
export const ringAngle = (i: number, time: number) =>
  [0.54, -0.69, 0.85][i] * time;
export function ringAt(t: Tile, x: number, z: number, time: number) {
  const dx = x - t.x,
    dz = z - t.a - 12,
    r = Math.hypot(dx, dz);
  if (r < 2.8) return { ok: true, turn: 0 };
  if (r > 11.75) return { ok: Math.abs(dx) < 3.8, turn: 0 };
  const i = Math.min(2, Math.floor((r - 2.8) / 3));
  const theta = Math.atan2(dx, dz) - ringAngle(i, time);
  const turn = ringAngle(i, 1);
  return { ok: Math.cos(theta * 4) > -0.42, turn };
}
export const cords = (t: Tile) =>
  Array.from(
    { length: Math.round((t.gap - 2) / 8) },
    (_, i) => t.a - t.gap + 5 + i * 8,
  );
