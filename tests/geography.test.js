import test from "node:test";
import assert from "node:assert/strict";
import { TASKS } from "../src/state.js";
import {
  WORLD,
  CLEARINGS,
  PONDS,
  TREES,
  terrainHeight,
  floorHeight,
  waterHeight,
  findRoute,
  isWalkable,
  nearestWalkable,
  moveSafely,
} from "../src/geography.js";

const spawn = { x: -5.4, z: 2.8 };
function followRoute(start, route) {
  assert.ok(route.length, "A walking route must exist");
  let position = { ...start };
  for (const waypoint of route) {
    let steps = 0;
    while (
      Math.hypot(position.x - waypoint.x, position.z - waypoint.z) > 0.08
    ) {
      const dx = waypoint.x - position.x,
        dz = waypoint.z - position.z,
        length = Math.hypot(dx, dz),
        step = Math.min(0.12, length);
      position = moveSafely(position, {
        x: position.x + (dx / length) * step,
        z: position.z + (dz / length) * step,
      });
      assert.ok(
        isWalkable(position.x, position.z),
        "Walking must not enter a lake, building, tree, or map edge",
      );
      assert.ok(++steps < 2000, "Following a route must not get stuck");
    }
  }
  return position;
}
test("expanded forest and every clearing are accessible with actual walking collision", () => {
  assert.equal((WORLD.maxX - WORLD.minX) * (WORLD.maxZ - WORLD.minZ), 480 * 48);
  assert.ok(TREES.length > 1500);
  for (const from of [spawn, ...CLEARINGS.slice(1)])
    for (const to of CLEARINGS.slice(1)) {
      const finish = followRoute(from, findRoute(from, to));
      assert.ok(
        Math.hypot(finish.x - to.x, finish.z - to.z) < 0.1,
        `${from.id || "shop"} → ${to.id}`,
      );
    }
});
test("the outer forest can be reached and tapping blocked ground chooses a safe destination", () => {
  for (const [x, z] of [
    [-69, -69],
    [84, -69],
    [84, 69],
    [-69, 69],
    [-69, 0],
    [84, 0],
  ]) {
    const destination = nearestWalkable(x, z),
      finish = followRoute(spawn, findRoute(spawn, destination));
    assert.ok(
      Math.hypot(finish.x - destination.x, finish.z - destination.z) < 0.1,
    );
  }
  for (const point of [
    ...PONDS,
    { x: -5, z: -6 },
    { x: 500, z: 500 },
    TREES.find((t) => t.x > 0 && t.x < 60 && t.z > 0 && t.z < 60),
  ]) {
    const route = findRoute(spawn, point),
      destination = route.at(-1);
    assert.ok(destination && isWalkable(destination.x, destination.z));
    followRoute(spawn, route);
  }
});
test("manual movement cannot tunnel through the shop, a lake, or a tree", () => {
  const house = moveSafely({ x: -5, z: 0 }, { x: -5, z: -12 });
  assert.ok(house.z > -3.95);
  const pond = moveSafely({ x: -42, z: 29 }, { x: -19, z: 29 });
  assert.ok(pond.x < -37);
  const tree = TREES.find(
    (t) =>
      t.x > 10 && t.x < 70 && t.z > 10 && t.z < 60 && isWalkable(t.x - 2, t.z),
  );
  const trunk = moveSafely(
    { x: tree.x - 2, z: tree.z },
    { x: tree.x + 2, z: tree.z },
  );
  assert.ok(trunk.x < tree.x - tree.radius);
  const edge = moveSafely({ x: 87, z: 0 }, { x: 100, z: 0 });
  assert.ok(edge.x < WORLD.maxX);
});
test("rolling ground, porch, and dock have consistent elevations", () => {
  assert.equal(floorHeight(-7, 0.6), 0.27);
  assert.equal(floorHeight(-34, -40), terrainHeight(-34, -40) + 0.275);
  assert.equal(floorHeight(-29, 34), waterHeight(PONDS[1]) + 0.25);
  assert.ok(isWalkable(-29, 34), "The dock can be walked onto");
  for (const c of CLEARINGS.slice(1))
    assert.ok(Number.isFinite(terrainHeight(c.x, c.z)));
  assert.ok(
    Math.abs(terrainHeight(54, 29) - terrainHeight(47, -39)) > 0.1,
    "New areas have varied terrain",
  );
});

test("the magic helper can return from every clearing to every pet task", () => {
  for (const clearing of CLEARINGS.slice(1))
    for (const task of TASKS) {
      const finish = followRoute(clearing, findRoute(clearing, task));
      assert.ok(Math.hypot(finish.x - task.x, finish.z - task.z) < 0.1);
    }
});
