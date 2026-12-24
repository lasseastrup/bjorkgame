// The governor that keeps the picture smooth, tried on machines that do not exist.
import test from "node:test";
import assert from "node:assert/strict";
import { Pace } from "../src/core/pace.js";

const PX = [0.62, 1.25, 2.4, 4.2],
  THINGS = [0.35, 0.6, 1, 1.6];
/** A machine: ms for a million pixels, ms for the leaves, ms for thinking, and the rhythm of its screen. */
const machine = ({ px = 0, leaves = 0, think = 0, hz = 60, cap = 0 }) => (p) => {
  const cost = PX[p.tier] * p.scale ** 2 * px + THINGS[p.tier] * leaves + think,
    beat = 1000 / (cap || hz);
  return Math.max(1, Math.ceil(cost / beat - 0.02)) * beat;
};
const play = (p, m, seconds) => {
  let changes = 0,
    late = 0; // how much of the last half is spent in frames that are too slow
  for (let t = 0; t < seconds * 1000; ) {
    const ms = m(p);
    t += ms;
    if (t > seconds * 500 && ms > 18) late += ms / (seconds * 500);
    if (p.frame(ms + (Math.random() - 0.5))) changes++;
  }
  return { changes, late };
};

test("a good machine is left alone", () => {
  const p = new Pace(2),
    r = play(p, machine({ px: 3, leaves: 3 }), 300);
  assert.deepEqual([p.tier, p.scale, r.changes], [2, 1, 0]);
});

test("a tired one gets a smaller picture, and then fewer leaves, until it is smooth", () => {
  let p = new Pace(2);
  let r = play(p, machine({ px: 8, leaves: 2 }), 60);
  assert.ok(r.late < 0.04 && p.tier === 2 && p.scale < 1, `${p.tier} ${p.scale} ${r.late}`);
  p = new Pace(2);
  r = play(p, machine({ px: 16, leaves: 4 }), 90);
  assert.ok(r.late < 0.04 && p.tier < 2, `${p.tier} ${p.scale} ${r.late}`);
});

test("when the leaves are to blame, there are fewer leaves, and the picture stays sharp", () => {
  const p = new Pace(2),
    r = play(p, machine({ px: 1, leaves: 18 }), 60);
  assert.deepEqual([p.tier, p.scale], [1, 1]);
  assert.ok(r.late < 0.04);
});

test("a battery saver does not make the island ugly", () => {
  const p = new Pace(1);
  const r = play(p, machine({ px: 4, leaves: 4, cap: 30 }), 8);
  assert.deepEqual([p.tier, p.scale], [1, 1]);
  assert.ok(r.changes <= 3);
  assert.equal(play(p, machine({ px: 4, leaves: 4, cap: 30 }), 300).changes, 0);
  // The cable is back
  play(p, machine({ px: 4, leaves: 4 }), 60);
  assert.deepEqual([p.tier, p.scale, p.capped], [1, 1, 0]);
});

test("it does not swing back and forth", () => {
  const p = new Pace(2);
  play(p, machine({ px: 8, leaves: 2 }), 60);
  const r = play(p, machine({ px: 8, leaves: 2 }), 900);
  assert.ok(r.changes < 16 && r.late < 0.02, `${r.changes} ${r.late}`);
});

test("a fast screen with room to spare gets the works, once", () => {
  const p = new Pace(2);
  play(p, machine({ px: 1, leaves: 1, hz: 120 }), 120);
  assert.equal(p.tier, 3);
  const q = new Pace(1, { top: 2 });
  play(q, machine({ px: 1, leaves: 1, hz: 120 }), 300);
  assert.equal(q.tier, 2);
});
