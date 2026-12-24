// The child's photographs, also where the browser refuses to store anything (as here, in Node).
import test from "node:test";
import assert from "node:assert/strict";
import { Album, ROOM } from "../src/core/album.js";

test("the newest first, and what hangs on the wall is never thrown out", async (t) => {
  let now = 1000;
  t.mock.method(Date, "now", () => ++now);
  const a = new Album();
  await a.ready;
  const first = await a.add(new Blob(["one"]), 1.5);
  await a.hang(first.when);
  for (let i = 0; i < ROOM + 3; i++) await a.add(new Blob([`${i}`]), 1.5);
  assert.equal(a.list.length, ROOM);
  assert.ok(a.list.every((p, i) => !i || p.when < a.list[i - 1].when));
  assert.ok(a.list.includes(first), "the hung picture is still there");
  assert.equal(await a.list[0].blob.text(), `${ROOM + 2}`);
  assert.equal(a.wall(2)[0].when, Math.max(first.hung, a.list[0].when) === first.hung ? first.when : a.list[0].when);
  await a.remove(first.when);
  assert.equal(a.list.length, ROOM - 1);
});
