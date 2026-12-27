// The post: whoever writes to the blue house has a voice, a drawing and a sticker, and nothing comes twice.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { CARD, MAIL, nextPiece, pieceOf } from "../src/content/mail.js";
import { DRAWINGS, FACE } from "../src/content/drawings.js";
import { LINES } from "../src/content/lines.js";
import { PRESENTS } from "../src/content/presents.js";
import { Sheet } from "../src/game/letters.js";
import { WRAP } from "../src/game/parcel.js";
import { Reading } from "../src/story/post.js";
import { FRIENDS, freshState, repair } from "../src/core/save.js";

const game = () => ({
  state: freshState(),
  did(k) {
    return !!this.state.done[k];
  },
  get friendCount() {
    return FRIENDS.filter((id) => this.state.friends[id]).length;
  },
});
/** Everything that comes, read as soon as it is there. */
function read(g, on = () => {}) {
  const got = [];
  for (let q; (q = nextPiece(g)) && got.length < 50; on(got)) g.state.done[`mail_${q.id}`] = (got.push(q.id), true);
  return got;
}

test("every letter has a writer, a voice, a drawing and something that happens", () => {
  for (const q of [...MAIL, CARD]) {
    if (q.parcel) {
      assert.ok(WRAP[q.parcel] && PRESENTS[q.id] && LINES[`gave_${q.id}`], q.id);
      continue;
    }
    assert.ok(LINES[`brev_${q.id}`], q.id);
    assert.ok(FACE[q.face], `${q.id}: a sticker`);
    assert.ok(q === CARD || typeof DRAWINGS[q.draw]?.draw === "function", `${q.id}: a drawing`);
    assert.equal(typeof Reading.prototype[q.does], "function", `${q.id}: ${q.does}`);
    for (const c of [q.paper, q.ink, q.lining]) assert.match(c, /^#[0-9a-f]{6}$/, q.id);
    for (const [id] of q.then ?? []) assert.ok(LINES[id], id);
  }
  assert.equal(new Set(MAIL.map((q) => q.id)).size, MAIL.length);
});

test("the post comes in its order, and nothing comes twice", () => {
  const g = game();
  assert.deepEqual(read(g), ["mos", "nat", "maager", "nisser", "muffin"], "nobody has made friends yet");
  for (const id of FRIENDS) g.state.friends[id] = true;
  g.state.done.bush_told = true;
  const more = read(g);
  for (const id of ["sol", "boble", "prut", "fnug", "horn", "graa", "snuser", "pote", "lyn"]) assert.ok(more.includes(id), id);
  g.state.done.finale = g.state.done.epilogue = true;
  assert.deepEqual(read(g), ["georg", "holger", "regnbue"]);
  assert.equal(nextPiece(g), null);
  assert.deepEqual(new Set(Object.keys(g.state.done).filter((k) => k.startsWith("mail_"))).size, MAIL.length);
});

test("nobody writes that colours are forbidden when he paints dots himself", () => {
  const g = game();
  for (const id of FRIENDS) g.state.friends[id] = true;
  Object.assign(g.state.done, { bush_told: true, finale: true, epilogue: true });
  const got = read(g);
  assert.ok(!got.includes("graa") && !got.includes("snuser") && got.includes("georg"));
});

test("a letter in the hand is still there tomorrow", () => {
  for (const q of [...MAIL, CARD]) {
    const s = freshState();
    Object.assign(s.done, { post_box: q.n, post_hand: q.n });
    const t = repair(JSON.parse(JSON.stringify(s)));
    assert.equal(pieceOf(t.done.post_box), q);
    assert.equal(pieceOf(t.done.post_hand), q);
  }
  assert.equal(pieceOf(0), null);
});

test("a cape that somebody already has is not sent once more", () => {
  const g = game();
  g.state.capes.push("nat");
  assert.ok(!read(g).includes("nat"));
});

test("a sheet of paper can be folded without tearing", () => {
  const s = new Sheet(new THREE.Texture());
  for (const k of [1, 0.7, 0.3, 0]) {
    s.pose(k, 0.01, 2);
    const p = s.geo.attributes.position.array;
    assert.ok(p.every(Number.isFinite) && s.geo.attributes.normal.array.every(Number.isFinite), `fold ${k}`);
    const y = p.filter((_, i) => i % 3 === 1);
    assert.ok(Math.max(...y) - Math.min(...y) > s.h * 0.49, `fold ${k}`);
  }
});
