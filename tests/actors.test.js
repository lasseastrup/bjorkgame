// What every actor keeps to itself must not hide what one kind of actor can do. (A field that was called the same as the
// wiggle() of a monster once stopped the hide-and-seek in the forest.)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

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
