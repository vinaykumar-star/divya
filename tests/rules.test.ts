import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/physics/traverse";
import {
  fresh,
  solved,
  vessel,
  stages,
  path,
  flow,
  trace,
  type Station,
} from "../src/puzzles/rules";
import { pilot } from "./pilot";
test("All mechanisms start unsolved and have a valid solution", () => {
  const jugs = [0, 2, 5, 2, 0, 2].reduce(vessel, [0, 0]);
  assert.deepEqual(jugs, [4, 3]);
  const v: Record<Station, number[]> = {
    bowls: [2, 4, 5],
    lamps: [-1, ...path],
    balance: [2, 2],
    water: [2, 0, 2],
    jugs,
    pour: [1],
    mirrors: [0, 0, 1, 1, 0],
    shadow: [3, 5, 2],
    mandala: [0, 1, 2, 3, 4, 5, 6, 7],
    shrine: [1],
    final: [0, 1, 2, 3, 4],
  };
  for (const k of Object.keys(v) as Station[]) {
    assert(!solved(k, fresh(k)), k);
    assert(solved(k, v[k]), k);
  }
  assert.equal(flow([2, 2, 2]), 1);
  assert.equal(
    Array.from(
      { length: 32 },
      (_, i) => trace(v.mirrors.map((_, j) => (i >> j) & 1)).hits.size,
    ).filter((x) => x === 3).length,
    1,
  );
});
for (let level = 0; level < 5; level++)
  test("Route " + level, () => {
    const s = new Run(level);
    let max = 0,
      events = [];
    for (let j = 0; j < 15000 && !s.finished; j++) {
      if (s.station) {
        s.done.push(s.station);
        if (s.station === "mandala") s.timed = 64;
      }
      s.tick(pilot(s));
      max = Math.max(max, s.i);
      if (s.events.includes("fall")) events.push([max, s.tiles[max].kind]);
      s.events.length = 0;
    }
    assert(
      s.finished,
      JSON.stringify([level, max, s.i, s.z, s.x, s.mode, events.slice(0, 5)]),
    );
    assert.deepEqual(s.done, stages[level]);
    console.log(
      "level",
      level,
      "seconds",
      s.time.toFixed(1),
      "retries",
      s.falls,
    );
  });
