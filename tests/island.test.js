// The island itself: everything the story sends the child to must be on dry land and within walking distance.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Ground } from "../src/world/ground.js";
import { Nav } from "../src/game/nav.js";
import { REGIONS, PLACES, regionAt } from "../src/world/map.js";
import { NISSE_AT } from "../src/story/nisser.js";

const file = readFileSync(new URL("../public/world/island.bin", import.meta.url)),
  ground = new Ground(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const far = new Set(["factory", "bubbleIsle", "lake", "peak", "lighthouse"]); // across the sea, or up a mountain

test("the ground is whole", () => {
  for (let z = -255; z < 256; z += 5) for (let x = -255; x < 256; x += 5) assert.ok(Number.isFinite(ground.heightAt(x, z)) && ground.heightAt(x, z) < 90, `${x},${z}`);
});

test("every land is where the map says, and dry in the middle", () => {
  for (const [id, r] of Object.entries(REGIONS)) {
    assert.equal(regionAt(r.x, r.z), id);
    assert.equal(ground.regionOf(r.x, r.z), id);
  }
});

test("the child can walk to every place", () => {
  const nav = new Nav({ ground, solids: { near() {} } });
  for (const [id, p] of Object.entries(PLACES)) {
    if (far.has(id)) continue;
    const way = nav.path(0, 16, p.x, p.z);
    assert.ok(way, `no way to ${id}`);
    const [x, z] = way.at(-1);
    assert.ok(Math.hypot(x - p.x, z - p.z) < (p.r ?? 0) + 4, `${id}: the way ends at ${x},${z}`);
  }
});

test("no nisse stands in the sea", () => {
  for (const [x, z] of NISSE_AT) assert.ok(ground.waterAt(x, z) - ground.heightAt(x, z) < 0.45, `${x},${z}`);
});

test("colours stay where they have been painted, and leave when they are taken", () => {
  assert.ok(ground.restoredAt(REGIONS.forest.x, REGIONS.forest.z) < 0.05);
  ground.setRegion("forest", 1);
  ground.rebuild();
  assert.ok(ground.restoredAt(REGIONS.forest.x, REGIONS.forest.z) > 0.9);
  assert.ok(ground.restoredAt(REGIONS.beach.x, REGIONS.beach.z) < 0.05);
  ground.setRegion("forest", 0);
  ground.rebuild();
  assert.ok(ground.restoredAt(REGIONS.forest.x, REGIONS.forest.z) < 0.05);
});
