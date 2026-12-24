// A tablet in the back of a car loses the net all the time.
import test from "node:test";
import assert from "node:assert/strict";
import { insist, shared } from "../src/core/load.js";

test("tries again, but not for ever, and not when the file does not exist", async () => {
  let n = 0;
  assert.equal(await insist(async () => (++n < 3 ? Promise.reject(new Error("net")) : "got it"), 4, 1), "got it");
  assert.equal(n, 3);
  n = 0;
  await assert.rejects(insist(async () => (n++, Promise.reject(new Error("net"))), 3, 1));
  assert.equal(n, 3);
  n = 0;
  await assert.rejects(insist(async () => (n++, Promise.reject(Object.assign(new Error("404"), { gone: true }))), 4, 1));
  assert.equal(n, 1);
});

test("two who want the same file share one download, and a failed one can be asked for again", async (t) => {
  let asked = 0,
    up = false;
  t.mock.method(globalThis, "fetch", async () => (asked++, up ? { ok: true, arrayBuffer: async () => 7 } : { ok: false, status: 404 }));
  const load = shared((x) => x * 6);
  await assert.rejects(load("a"));
  up = true;
  await new Promise((r) => setTimeout(r));
  const [a, b] = await Promise.all([load("a"), load("a")]);
  assert.deepEqual([a, b, asked], [42, 42, 2]);
});
