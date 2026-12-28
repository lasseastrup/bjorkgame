// What every actor keeps to itself must not hide what one kind of actor can do. (A field that was called the same as the
// wiggle() of a monster once stopped the hide-and-seek in the forest.)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as THREE from "three";
import { parseModel, Puppet } from "../src/actors/rig.js";
import { rng } from "../src/core/math.js";

const DIR = new URL("../src/actors/", import.meta.url),
  classes = {};
for (const f of readdirSync(DIR).filter((f) => f.endsWith(".js"))) {
  const parts = readFileSync(new URL(f, DIR), "utf8").split(/^(?=(?:export )?class \w+)/m);
  for (const s of parts) {
    const m = s.match(/^(?:export )?class (\w+)(?: extends ([\w.]+))?/);
    if (!m) continue;
    classes[m[1]] = {
      file: f,
      from: m[2],
      fields: new Set([...s.matchAll(/\bthis\.(\w+)\s*=(?!=)/g)].map((q) => q[1])),
      methods: new Set([...s.matchAll(/^ {2}\*?\s?(\w+)\([^\n]*\)\s*\{\s*$/gm)].map((q) => q[1]).filter((n) => n !== "constructor")),
    };
  }
}
const family = (n) => (n === "Actor" ? ["Actor"] : classes[n]?.from ? [n, ...family(classes[n].from)] : [n]);

test("no actor hides a method of its own kind behind a field", () => {
  const actors = Object.keys(classes).filter((n) => family(n).at(-1) === "Actor");
  assert.ok(actors.length > 25 && actors.includes("Hero"), `only ${actors.length} kinds of actors were found`);
  for (const n of actors) {
    const kin = family(n).map((k) => classes[k]),
      fields = new Set(kin.flatMap((k) => [...k.fields])),
      both = kin.flatMap((k) => [...k.methods]).filter((q) => fields.has(q));
    assert.deepEqual([...new Set(both)], [], `${n} (${classes[n].file}): the same name for a field and a method`);
  }
});

test("whoever is left out of the picture is really outside it, however they bend and stretch", () => {
  const random = rng(5),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    p = new THREE.Vector3();
  for (const id of ["hero", "mormor", "gab", "magne", "nogen", "holger", "hen"]) {
    const file = readFileSync(new URL(`../public/models/${id}.mdl`, import.meta.url)),
      data = parseModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)),
      one = new Puppet(data, { shells: 0 }),
      { position, aBone, aWeight } = data.geometry.attributes;
    for (let turn = 0; turn < 3; turn++) {
      one.root.position.set(random() * 9, random(), random() * 9);
      one.root.rotation.y = random() * 6;
      one.root.scale.setScalar(0.5 + random() * 3);
      for (const j of one.list.slice(1)) {
        j.rotation.set(random() * 3 - 1.5, random() * 3 - 1.5, random() * 3 - 1.5);
        j.scale.setScalar(0.8 + random() * 0.5);
      }
      one.update(0);
      for (let i = 0; i < position.count; i += 7) {
        v.set(position.getX(i), position.getY(i), position.getZ(i)).multiplyScalar(data.scale).add(w.set(...data.lo));
        p.set(0, 0, 0);
        for (let c = 0; c < 4; c++) {
          const joint = one.list[aBone.getComponent(i, c)];
          p.addScaledVector(w.copy(v).sub(joint.userData.bind).applyMatrix4(joint.matrixWorld), aWeight.getComponent(i, c));
        }
        assert.ok(one.ball.distanceToPoint(p) < 1e-3, `${id}: ${p.toArray().map((q) => q.toFixed(2))} is ${one.ball.distanceToPoint(p).toFixed(3)} m outside`);
      }
    }
  }
});
