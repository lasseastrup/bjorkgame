// Presents: paper, ribbon, box and lid are made on the spot, so here they are opened without a picture, piece by piece.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Parcel, WRAP } from "../src/game/parcel.js";
import { PRESENTS, inBox, nameOf, own, picture } from "../src/content/presents.js";
import { GIFTS, ORDER } from "../src/story/christmas.js";
import { LINES } from "../src/content/lines.js";
import { freshState, repair } from "../src/core/save.js";

// A canvas that patiently lets itself be painted on
const brush = new Proxy({}, { get: (o, k) => o[k] ?? (() => brush), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { createElement: () => ({ getContext: () => brush }) };

const game = () => ({ root: new THREE.Group(), props: new Set() });
/** A small clock for coroutines: numbers are seconds, functions are asked every frame. */
function play(co, each = () => {}) {
  for (let n = 0, r = co.next(); !r.done && n < 4000; r = co.next()) {
    let left = typeof r.value === "number" ? r.value : 0;
    do each(1 / 60), (left -= 1 / 60);
    while (typeof r.value === "function" ? !r.value(1 / 60) : left > 0);
  }
}
const seen = (o) => {
  const list = [];
  o.traverseVisible((m) => m.isMesh && m.layers.mask === 1 && list.push(m));
  return list;
};
const whole = (m, what) => {
  for (const k of ["position", "normal"]) assert.ok(m.geometry.attributes[k].array.every(Number.isFinite), `${what}: ${k}`);
};

test("a present can be opened: bow, four strips of paper, and the lid", () => {
  for (const wrap in WRAP) {
    const g = game(),
      p = new Parcel(g, { wrap, size: 1.2 }).at(3, 10, -2, 0.7);
    p.floor = () => 10;
    const step = (dt) => p.update(dt);
    assert.equal(seen(p.root).length, 2, "nobody has touched it: paper and ribbon");
    for (const m of seen(p.root)) whole(m, `${wrap}, wrapped`);
    play(p.untie(), step);
    for (let i = 0; i < 4; i++) {
      const s = p.rip(i, 0.5);
      for (let t = 0; t < 0.6; t += 1 / 60) step(1 / 60);
      assert.ok(s.tip.toArray().every(Number.isFinite), "the hand knows where the strip is");
    }
    for (let t = 0; t < 1.5; t += 1 / 60) step(1 / 60);
    for (const s of p.strips) {
      whole(s.mesh, `${wrap}, torn off`);
      const y = s.pos.filter((_, i) => i % 3 === 1);
      assert.ok(Math.min(...y) > -0.02 && Math.max(...y) < 0.3, `the paper lies on the ground: ${Math.min(...y).toFixed(2)} to ${Math.max(...y).toFixed(2)}`);
    }
    p.nest(true);
    for (const m of seen(p.root)) whole(m, `${wrap}, box`);
    play(p.peek(), step);
    p.stand();
    assert.equal(seen(p.root).length, 1, "an opened box is one drawing");
    p.remove();
    assert.equal(g.root.children.length + g.props.size, 0, "nothing is left behind");
  }
});

test("whatever is in a present has a name, a picture and a voice, and fits into the box", () => {
  for (const [id, q] of Object.entries(PRESENTS)) {
    assert.ok(WRAP[q.wrap], `${id}: paper`);
    assert.ok(LINES[q.line], `${id}: ${q.line}`);
    assert.ok(nameOf(id).length > 3 && (picture(id).svg || picture(id).ic), id);
    const m = inBox(id);
    m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m, true),
      s = b.getSize(new THREE.Vector3());
    assert.ok(s.x < 0.4 && s.z < 0.42 && b.max.y < 0.34, `${id} is ${s.toArray().map((v) => v.toFixed(2))}`);
  }
});

test("what is unwrapped is one's own, also tomorrow", () => {
  const s = freshState(),
    g = { state: s, hero: { setLook() {} }, keep() {} },
    story = { game: g, wearHat() {}, wearCape() {} };
  for (const id in PRESENTS) own(story, id), own(story, id);
  const t = repair(JSON.parse(JSON.stringify(s)));
  assert.deepEqual([t.hats, t.capes, t.look, t.done], [["strik", "gevir"], ["helt", "nat", "lyn", "pote", "regnbue"], s.look, { blink: true, hjerte: true, bamse: true }]);
});

test("there is room for all of them under the tree, and the big one calls last", () => {
  assert.deepEqual([...ORDER].sort(), GIFTS.map((_, i) => i));
  assert.equal(GIFTS[ORDER.at(-1)].id, undefined);
  GIFTS.forEach((a, i) => {
    assert.ok(a.id ? PRESENTS[a.id] : WRAP[a.wrap], `present ${i}`);
    assert.ok(Math.hypot(a.x + 5.9, a.z - 5.3) > 0.3 + 0.28 * a.scale, `present ${i} stands in the trunk`);
    for (const b of GIFTS.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.25 * (a.scale + b.scale), `present ${i} and its neighbour`);
  });
});
