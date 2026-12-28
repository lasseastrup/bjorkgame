// The nine hunts, without a browser: every monster can do something nobody else can, and the headquarters
// calls nobody by a name that means something else at home.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HUNTS } from "../src/story/hunts/index.js";
import { Hunt } from "../src/story/hunt.js";
import { LINES } from "../src/content/lines.js";

const root = new URL("../", import.meta.url),
  text = (p) => readFileSync(new URL(p, root), "utf8"),
  own = (C) => Object.getOwnPropertyNames(C.prototype).filter((k) => k !== "constructor");

test("no two monsters have the same power, and all of them say something when they come", () => {
  assert.equal(HUNTS.length, 9);
  const once = (what, of) => assert.equal(new Set(HUNTS.map(of)).size, HUNTS.length, `every ${what} only once`);
  once("name", (H) => H.id);
  once("icon", (H) => H.power.icon);
  once("effect", (H) => H.effect);
  once("colour", (H) => H.colour);
  for (const H of HUNTS) {
    assert.equal(typeof H.effect, "function", H.id);
    assert.ok(H.power.time > 10 && H.power.time <= 45, `${H.id}: a power lasts until one has had fun with it, and not for ever`);
    for (const id of [H.power.line, ...H.visit, `book_${H.id}`]) assert.ok(LINES[id], `${H.id}: ${id}`);
    assert.ok(existsSync(new URL(`public/img/${H.id}.webp`, root)), `${H.id} has no portrait`);
    assert.ok(existsSync(new URL(`public/models/${H.id}.mdl`, root)), `${H.id} has no body`);
  }
});

test("every hunt begins at the table in one way", () => {
  for (const H of HUNTS) {
    assert.ok(own(H).includes("run"), H.id);
    assert.equal(own(H).filter((k) => k === "brief" || k === "opening").length, 1, `${H.id}: brief, or an opening of its own`);
  }
});

test("what the headquarters asks a hunt for is never something else in that hunt", () => {
  // (Once it asked for `meet`, and two hunts had had a `meet` of their own for a long time)
  const known = new Set([...own(Hunt), "brief", "opening", "constructor"]),
    asked = new Set(["src/story/hq.js", "src/story/hqscenes.js"].flatMap((p) => [...text(p).matchAll(/\bhunt\.(\w+)/g)].map((m) => m[1])));
  assert.ok(asked.has("opening") && asked.has("run"));
  for (const H of HUNTS)
    for (const k of own(H)) assert.ok(!asked.has(k) || known.has(k), `${H.id}.${k}() is also the name of something the headquarters looks for`);
});
