// What the lens promises: everybody it films is in the picture, on a television and on a phone held upright,
// and it knows what stands in a room.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { CameraRig } from "../src/game/camera.js";
import { Stuff } from "../src/world/stuff.js";

const WIDE = 16 / 9,
  TALL = 390 / 844;
/** An empty, flat island with nobody on it but the ones we put there. */
function studio(aspect, people = []) {
  const game = {
    space: { id: "island", outside: true, floor: () => 0, water: () => -99, solids: { push() {}, wall: () => false } },
    bodies: new Set(people.map((actor) => ({ actor, space: "island" }))),
    hero: people[0],
    player: { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, speed: 0, superNow: 0 },
    world: { ground: { heightAt: () => 0 } },
    time: 0,
    engine: { post: { u: { uDof: { value: { set() {} } } } } },
  };
  return new CameraRig(game, new THREE.PerspectiveCamera(48, aspect, 0.1, 100));
}
const person = (x, z, headHeight = 0.85, radius = 0.3) => ({ pos: new THREE.Vector3(x, 0, z), yaw: 0, headHeight, faceY: headHeight, radius, shown: true });
/** Where is this point in the picture? Edges are at -1 and 1. */
function seen(rig, x, y, z) {
  rig.handheld = 0;
  rig.write(0);
  rig.cam.updateMatrixWorld();
  const p = new THREE.Vector3(x, y, z).project(rig.cam);
  return Math.max(Math.abs(p.x), Math.abs(p.y));
}
const face = (rig, a) => seen(rig, a.pos.x, a.headHeight, a.pos.z);
// Always the same dice
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

for (const [name, aspect] of [["wide", WIDE], ["upright", TALL]]) {
  test(`two people are both in the picture (${name})`, () => {
    const roll = dice(7);
    for (let i = 0; i < 200; i++) {
      const a = person(0, 0),
        w = roll() * 6.28,
        gap = 0.8 + roll() * 1.6,
        b = person(Math.sin(w) * gap, Math.cos(w) * gap, 0.7 + roll() * 0.9, 0.3 + roll() * 0.2),
        rig = studio(aspect, [a, b]);
      rig.two(a, b, { side: roll() < 0.5 ? 1 : -1, dist: 0.95 + roll() * 0.3, onto: 0.1 + roll() * 0.8 });
      if (rig.track.length < 2) {
        // A close look at the one who matters most, but only when they are too far apart for a narrow screen
        assert.ok(aspect < 1 && gap > 1, `${name}, ${gap.toFixed(2)} m apart: only one of them`);
        continue;
      }
      for (const who of [a, b]) assert.ok(face(rig, who) < 0.98, `${name}, ${gap.toFixed(2)} m apart: ${face(rig, who).toFixed(2)}`);
    }
  });
  test(`somebody tiny stands in front, whole, and the child behind (${name})`, () => {
    for (const size of [0.1, 0.18, 0.28, 0.35])
      for (const gap of [0.9, 1.4, 2.2]) {
        const child = person(0, 0),
          frog = person(0.3, gap, size, 0.12),
          rig = studio(aspect, [child, frog]);
        rig.two(child, frog, {});
        const [near, far] = [frog, child].map((a) => a.pos.distanceTo(rig.shot.pos));
        assert.ok(near < far, "the tiny one is nearer");
        assert.ok(seen(rig, frog.pos.x, 0, frog.pos.z) < 1, "down to its feet");
        assert.ok(face(rig, frog) < 1 && face(rig, child) < 0.95, "both faces");
      }
  });
  test(`a close-up finds the face, also past somebody who stands in the way (${name})`, () => {
    const a = person(0, 0),
      tree = person(Math.sin(0.45) * 1.2, Math.cos(0.45) * 1.2, 1.6, 0.5),
      rig = studio(aspect, [a, tree]);
    rig.close(a, { yaw: 0.45 });
    assert.ok(face(rig, a) < 0.5);
    const l = rig.shot.pos,
      t = Math.max(0, Math.min(1, (tree.pos.x * l.x + tree.pos.z * l.z) / (l.x * l.x + l.z * l.z)));
    assert.ok(Math.hypot(l.x * t - tree.pos.x, l.z * t - tree.pos.z) > 0.44, "it looks past, not through");
  });
}

test("after a scene the view turns towards what comes next, and lets go when the child turns it", () => {
  const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))),
    stand = (rig, seconds, look = { x: 0, y: 0 }) => {
      rig.target.set(0, rig.height, 0);
      for (let t = 0; t < seconds; t += 1 / 30) rig.steer(1 / 30, { look });
    };
  for (const [x, z] of [[0, 30], [12, 0], [-20, -9], [3, 16]]) {
    const rig = studio(TALL);
    rig.dist = 6.6;
    rig.toward({ x, z });
    stand(rig, 1.7);
    assert.ok(off(rig.yaw, Math.atan2(x, z) + Math.PI) < 0.05, `it looks towards ${x}, ${z}`);
  }
  // Close by, beside the child and not behind it
  const near = studio(TALL);
  near.dist = 6.6;
  near.toward({ x: 3, z: 0 });
  stand(near, 1.7);
  const beside = off(near.yaw, Math.PI * 1.5);
  assert.ok(beside > 0.3 && beside < 0.5, beside.toFixed(2));
  // A finger on the picture decides
  const own = studio(TALL);
  own.dist = 6.6;
  own.toward({ x: 0, z: 30 });
  stand(own, 0.1);
  stand(own, 0.04, { x: 0.02, y: 0 });
  const chosen = own.yaw;
  stand(own, 1);
  assert.ok(off(own.yaw, chosen) < 0.01, "it stays where the child has turned it");
});

test("a room knows what stands in it, and what has been taken away", () => {
  // A wall of two triangles, from the floor to 2 m, right across at z = 1; and a floor to give the room its size
  const quad = (name, p) => ({ name, position: new Float32Array(p.flat()), index: [0, 1, 2, 0, 2, 3], ranges: [[0, 6]] });
  const s = new Stuff([quad("floor", [[-2, 0, -2], [2, 0, -2], [2, 0, 3], [-2, 0, 3]]), quad("wall", [[-2, 0, 1], [2, 0, 1], [2, 2, 1], [-2, 2, 1]])]);
  const all = () => true,
    lens = { x: 0, y: 1, z: 2.6 },
    child = { x: 0, y: 1, z: 0 };
  assert.ok(s.between(lens, child, all) > 0, "the wall is in between");
  assert.equal(s.between(lens, child, (n) => n !== "wall"), 0, "until it is lifted off, as in a doll's house");
  assert.equal(s.between(lens, { x: 0, y: 1, z: 1.6 }, all), 0, "on this side of it one sees everything");
  assert.ok(s.tight({ x: 0, y: 1, z: 1.15 }, all), "a nose against the wall");
  assert.ok(!s.tight({ x: 0, y: 1, z: 2 }, all));
});
