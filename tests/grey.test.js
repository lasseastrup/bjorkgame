// The kingdom of Hr. Grå: whoever is carried off must hang on, find enough to do there, and always get home again.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { PRANKS, SIGNS, TOTAL, PAPER_WAY, CHAIR_WAY } from "../src/content/pranks.js";
import { LINES } from "../src/content/lines.js";
import { Swing } from "../src/game/swing.js";
import { ICONS } from "../src/ui/icons.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("there is enough to do for everybody, also without a single friend", () => {
  assert.ok(SIGNS.filter((id) => !PRANKS[id].power).length > TOTAL, "one can choose");
  const code = read("src/story/pranks.js"),
    prints = read("tools/rooms/greyart.py"),
    room = read("tools/rooms/grey.py");
  for (const [id, p] of Object.entries(PRANKS)) {
    assert.ok(ICONS.includes(p.icon), `${id}: no picture "${p.icon}"`);
    assert.match(code, new RegExp(`^  \\*${id}\\(`, "m"), `nobody has written what happens at "${id}"`);
    assert.ok(new RegExp(`king\\("rig_${id.slice(0, 3)}`).test(code), `he says nothing about "${id}"`);
    assert.ok(prints.includes(`no_${id}`) && room.includes("no_"), `no sign forbids "${id}"`);
    const [x, , z] = p.at;
    assert.ok(Math.abs(x) < 6.5 && z > -4.8 && z < 4.8, `${id} is in the hall`);
  }
});

test("every word that is said there can also be heard", () => {
  const voice = JSON.parse(read("public/audio/voice/manifest.json")),
    said = [...read("src/story/captive.js").concat(read("src/story/pranks.js")).matchAll(/"(rig_\w+)"/g)].map((m) => m[1]).filter((id) => !SIGNS.includes(id.slice(4)) || LINES[id]);
  for (const id of said) if (id !== "rig_told") assert.ok(LINES[id] && voice[id] && existsSync(new URL(`../public/audio/voice/${voice[id].file}`, import.meta.url)), id);
  assert.ok(new Set(said).size > 30);
  for (const n of [1, 2, 3]) assert.ok(LINES[`rig_igen${n}`], "he has three ways to be surprised that it is that child again");
});

test("somebody who hangs swings, but not over the top, and comes to rest", () => {
  const s = new Swing([0, 0.67, -0.145], { drag: 0.016 }),
    p = new THREE.Vector3(0, 10, 0),
    dt = 1 / 30;
  let far = 0;
  for (let t = 0; t < 12; t += dt) {
    // Off with a jerk, sharp turns, and a dead stop after eight seconds
    if (t < 8) p.x += 14 * dt * Math.min(1, t * 4), (p.z += Math.sin(t * 5) * 6 * dt), (p.y += Math.sin(t * 9) * 2 * dt);
    s.step(dt, p, 1.1);
    for (const v of [...s.pos.toArray(), s.turn.x, s.turn.z]) assert.ok(Number.isFinite(v));
    assert.ok(s.pos.distanceTo(p) < 0.7, "nobody is lost on the way");
    assert.ok(s.pos.y < p.y - 0.2, "feet down");
    far = Math.max(far, Math.hypot(s.x, s.z));
  }
  assert.ok(far > 0.2, `it does swing: ${far}`);
  assert.ok(Math.hypot(s.x, s.z) < 0.02 && Math.hypot(s.vx, s.vz) < 0.1, "and hangs still in the end");
  // A new picture somewhere else is not a journey: no jerk
  s.reset().step(dt, p, 0);
  s.step(dt, new THREE.Vector3(500, 40, 0), 0);
  assert.ok(Math.hypot(s.x, s.z) < 0.02);
});

test("the paper finds him and goes three times round", () => {
  const his = [0, -3.72],
    round = PAPER_WAY.slice(-26);
  for (const q of PAPER_WAY) assert.ok(q.length === 6 && q.every(Number.isFinite));
  let turn = 0;
  for (let i = 1; i < round.length; i++) {
    const a = Math.atan2(round[i - 1][2] - his[1], round[i - 1][0]),
      b = Math.atan2(round[i][2] - his[1], round[i][0]);
    turn += Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
    const r = Math.hypot(round[i][0], round[i][2] - his[1]);
    assert.ok(r > 0.3 && r < 0.45, "round his coat, not through it");
  }
  assert.ok(turn > 6 * Math.PI);
});

test("the chair does not run into anything", () => {
  const way = new THREE.CatmullRomCurve3(CHAIR_WAY.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal"),
    things = [[4.02, -0.55, 0.45], [3.05, -2.05, 0.1], [-3.05, -2.05, 0.1], [-3.62, 2.55, 0.08], [-4.55, 2.1, 0.08], [-2.2, 2.95, 0.55], [-5.34, 0.79, 0.35]]; // prettier-ignore
  for (const q of way.getSpacedPoints(120)) {
    for (const [x, z, r] of things) assert.ok(Math.hypot(q.x - x, q.z - z) > r + 0.33, `(${q.x.toFixed(2)}, ${q.z.toFixed(2)}) is too close to (${x}, ${z})`);
    assert.ok(q.z > -1.87 + 0.3, "not up the stairs");
  }
});
