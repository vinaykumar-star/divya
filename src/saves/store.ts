import { stages, type Station, fresh, path } from "../puzzles/rules";
import { route } from "../levels/route";
export interface Save {
  version: 1;
  level: number;
  cp: number;
  done: Station[];
  ms: number;
  moves: number;
  hints: number;
  falls: number;
  hard: boolean;
  values: number[];
  updated: number;
}
export const blank = (hard = false): Save => ({
  version: 1,
  level: 0,
  cp: 0,
  done: [],
  ms: 0,
  moves: 0,
  hints: 0,
  falls: 0,
  hard,
  values: [],
  updated: 0,
});
export function valid(p: Save) {
  if (
    !p ||
    p.version !== 1 ||
    typeof p.hard !== "boolean" ||
    ![p.level, p.cp, p.ms, p.moves, p.hints, p.falls, p.updated].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n < 1e14,
    ) ||
    p.level > 4 ||
    !Array.isArray(p.done) ||
    !p.done.every((k, i) => k === stages[p.level][i]) ||
    !Array.isArray(p.values) ||
    p.values.length > 8 ||
    !p.values.every((v) => Number.isInteger(v) && v >= -1 && v <= 11)
  )
    return false;
  const tiles = route(p.level);
  if (
    !tiles[p.cp]?.safe ||
    tiles.slice(0, p.cp).some((t) => t.station && !p.done.includes(t.station))
  )
    return false;
  const k = stages[p.level][p.done.length],
    v = p.values;
  if (!v.length) return true;
  if (!k) return false;
  if (k === "lamps") return v.every((n, i) => n === [-1, ...path][i]);
  if (k === "final") return v.every((n, i) => i === n) && v.length <= 5;
  if (v.length !== fresh(k).length) return false;
  if (k === "mandala") return v.every((x) => x < 8);
  if (v.some((x) => x < 0)) return false;
  if (k === "bowls") return v.reduce((a, b) => a + b, 0) === 11;
  if (k === "jugs") return v[0] <= 5 && v[1] <= 3;
  return v.every(
    (n) =>
      n <=
      (
        { balance: 4, water: 3, mirrors: 1, shadow: 6 } as Record<
          string,
          number
        >
      )[k],
  );
}
const id = "divya.v1",
  headers = { "Content-Type": "application/json", "x-divya": "1" };
export function read<T>(key: string, otherwise: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? otherwise;
  } catch {
    return otherwise;
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function local(): Save | null {
  const p = read<Save | null>(id, null);
  return p && valid(p) ? p : null;
}
let chain = Promise.resolve(),
  timer = 0;
export let status = "On this device";
export async function recover() {
  try {
    const r = await fetch("/api/save", { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const data = await r.json();
    if (valid(data)) {
      status = "Cloud save found";
      return data as Save;
    }
  } catch {}
  return null;
}
function send(p: Save) {
  if (import.meta.env.DEV) return;
  const body = JSON.stringify(p);
  chain = chain.then(async () => {
    try {
      const r = await fetch("/api/save", {
        method: "PUT",
        headers,
        body,
        keepalive: true,
        signal: AbortSignal.timeout(7500),
      });
      status = r.ok ? "Cloud synced" : "On this device";
    } catch {
      status = "On this device";
    }
  });
}
export function save(p: Save, immediate = false) {
  p.updated = Date.now();
  write(id, p);
  clearTimeout(timer);
  const snapshot = structuredClone(p);
  if (immediate) send(snapshot);
  else timer = window.setTimeout(() => send(snapshot), 1200);
}
export async function erase() {
  clearTimeout(timer);
  await chain;
  try {
    localStorage.removeItem(id);
    const r = await fetch("/api/save", {
      method: "DELETE",
      headers,
      body: "{}",
      signal: AbortSignal.timeout(6000),
    });
    status = r.ok ? "Save deleted" : "Local save deleted · Cloud unavailable";
  } catch {
    status = "Local save deleted · Cloud unavailable";
  }
}
export function download(p: Save) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(p)], { type: "application/json" }),
  );
  link.download = "Divya-journey.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
