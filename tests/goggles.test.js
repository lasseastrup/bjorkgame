// "Briller på!" Everybody who jumps into the new year gets goggles that fit their own head.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { parseModel } from "../src/actors/rig.js";
import { CAST } from "../src/actors/cast.js";
import { tailor } from "../src/content/goggles.js";

// The dragon has writing on its tag, and there is no canvas here
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ width: 10 }), set: () => true }) }) };

const model = (file) => {
  const b = readFileSync(new URL(`../public/models/${file}.mdl`, import.meta.url));
  return parseModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
for (const [who, eyes] of Object.entries({ hero: 2, muffin: 1, mos: 2, sol: 2, boble: 2, prut: 2, fnug: 2, horn: 2, graa: 2, nisse: 2, nulle: 2, boelle: 2, frumis: 2 }))
  test(`goggles for ${who}`, () => {
    const p = CAST[who].make(model(CAST[who].file ?? who), {}).puppet,
      g = tailor(p, "#ff8a2a"),
      at = g.geometry.attributes.position,
      box = new THREE.Box3().setFromBufferAttribute(at);
    assert.equal(g.lenses.length, eyes);
    assert.ok(at.array.every(Number.isFinite), "a broken point");
    assert.ok(at.count < 6000, `${at.count} points`);
    // The strap goes all the way round, about as wide as the head, and nothing sticks out
    const wide = box.max.x - box.min.x,
      deep = box.max.z - box.min.z;
    assert.ok(Math.abs(box.max.x + box.min.x) < wide * 0.15, "crooked");
    assert.ok(deep > wide * 0.45 && deep < wide * 2.2, `${wide.toFixed(2)} wide, ${deep.toFixed(2)} deep`);
    // Every eye looks out through its own lens
    for (const l of g.lenses) assert.ok(l[3] > 0 && l[6] > 0);
  });
