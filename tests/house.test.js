// The house over the pet shop: five rooms, stairs that lead up to it and on to the loft, and enough to do in every one of them.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import * as THREE from "three";
import { parseRoom } from "../src/render/room.js";
import { HouseRoom, ROOMS } from "../src/world/houseroom.js";
import { LINES } from "../src/content/lines.js";
import { ICONS } from "../src/ui/icons.js";
import { COOKIES, CUSHIONS, RUG } from "../src/story/living.js";
import { noteOf } from "../src/story/stairs.js";
import { hung } from "../src/story/loft.js";
import { MAIL } from "../src/content/mail.js";
import { W, H } from "../src/game/letters.js";

const at = (p) => new URL(`../${p}`, import.meta.url),
  read = (p) => readFileSync(at(p), "utf8"),
  file = readFileSync(at("public/models/room_house.mdl")),
  { meta } = parseRoom(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)).head,
  /** The house without walls and lamps: only what feet need to know. */
  house = Object.assign(Object.create(HouseRoom.prototype), { meta, origin: new THREE.Vector3(6000, 0, 0), local: new THREE.Vector3() }),
  spot = (name) => new THREE.Vector3(...meta.spots[name].slice(0, 3)).add(house.origin),
  code = readdirSync(at("src/story")).filter((f) => f.endsWith(".js")).map((f) => read(`src/story/${f}`)).join("\n");

test("a kitchen, a bathroom, a living room, Mormor's room and one's own", () => {
  assert.deepEqual([...ROOMS].sort(), ["bath", "kitchen", "landing", "living", "mine", "mormor"]);
  for (const [name, room] of [["cook", "kitchen"], ["fridge", "kitchen"], ["table", "kitchen"], ["bath", "bath"], ["toilet", "bath"], ["basin", "bath"], ["carpet", "living"], ["gramophone", "living"], ["rocker", "living"], ["bedM", "mormor"], ["trunk", "mormor"], ["bed", "mine"], ["slideTop", "mine"], ["telescope", "mine"], ["board", "mine"], ["ladder", "mine"], ["landing", "landing"]]) {
    assert.ok(meta.spots[name], `there is no "${name}"`);
    assert.equal(house.roomAt(spot(name)), room, name);
  }
});

test("one can walk all the way: from the shop to the living room, and on to the loft", () => {
  const { x, run, n, well } = meta.stairs,
    walk = (from, to, z, y) => {
      const way = [];
      for (let X = from; Math.abs(X - to) > 0.02; X += Math.sign(to - from) * 0.02) {
        const h = house.heightAt(house.origin.x + X, z, y);
        assert.ok(Math.abs(h - y) < 0.45, `a jump of ${(h - y).toFixed(2)} m at x = ${X.toFixed(2)}`);
        way.push((y = h));
      }
      return way;
    },
    z = spot("from").z;
  const up = walk(meta.spots.from[0], meta.spots.arrive[0], z, meta.spots.from[1]);
  assert.ok(up[0] < -0.9 && Math.abs(up.at(-1)) < 0.01, "from the shop up to the floor of the house");
  const on = walk(meta.spots.upFoot[0], meta.spots.upTop[0] + 0.1, z, 0);
  assert.ok(on[0] < 0.01 && Math.abs(on.at(-1) - meta.up) < 0.01, "from there up to the loft");
  const down = walk(meta.spots.upTop[0] + 0.1, x - 0.4, z, meta.up);
  assert.ok(Math.abs(down.at(-1)) < 0.01, "and down again, without falling through to the shop");
  assert.ok(well[0] < well[1] && x + run * n < meta.dx);
  // Fourteen steps, each with a tone higher than the last
  for (let k = 1; k <= n; k++) assert.ok(noteOf(k) > noteOf(k - 1));
});

test("the floor is lava, but everything can be reached with dry feet", () => {
  const box = (x, z, hx, hz) => ({ x, z, hx, hz }),
    { x: sx, run } = meta.stairs,
    dry = [box(0.36, -0.42, 0.98, 0.38), box(0.36, 0.74, 0.44, 0.27), box(RUG.x, RUG.z, RUG.hx, RUG.hz), box(-0.88, 1.06, 0.2, 0.2), box(1.62, 1.12, 0.2, 0.2), box(sx + run * 1.5, -2.15, run * 1.5, 0.35), ...CUSHIONS.map(([x, z]) => box(x, z, 0.18, 0.18))],
    gap = (a, b) => Math.hypot(Math.max(0, Math.abs(a.x - b.x) - a.hx - b.hx), Math.max(0, Math.abs(a.z - b.z) - a.hz - b.hz)),
    been = new Set([dry[0]]);
  for (let more = true; more; ) {
    more = false;
    for (const b of dry) if (!been.has(b) && [...been].some((a) => gap(a, b) < 0.8)) been.add(b), (more = true);
  }
  assert.equal(been.size, dry.length, "an island nobody can jump to");
  for (const [x, , z] of COOKIES) assert.ok(dry.some((b) => gap(b, box(x, z, 0, 0)) < 0.3), `the cookie at ${x}, ${z} lies in the lava`);
});

test("the board in one's own room has room for every letter that can come", () => {
  const all = MAIL.filter((q) => !q.parcel).length,
    [, , , bw, bh] = meta.board;
  assert.ok(all <= 16, "the picture with all the small letters is full");
  for (let n = 1; n <= all; n++) {
    const [cols, w, dx, dy] = hung(n),
      rows = Math.ceil(n / cols);
    assert.ok(((cols - 1) / 2) * dx + w < bw / 2 && ((rows - 1) / 2) * dy + (w * H) / W < bh / 2, `${n} letters hang over the edge`);
    assert.ok(w * 2 < dx * 1.12, `${n} letters cover each other`);
  }
});

test("everything one can do there has a picture, and all that is said can be heard", () => {
  const voice = JSON.parse(read("public/audio/voice/manifest.json")),
    own = ["house", "kitchen", "bathroom", "living", "loft"].map((f) => read(`src/story/${f}.js`)).join("\n");
  let n = 0;
  for (const [, icon] of own.matchAll(/icon: "(\w+)"/g)) n++, assert.ok(ICONS.includes(icon), `no picture "${icon}"`);
  assert.ok(n > 20);
  for (const id of Object.keys(LINES).filter((k) => k.startsWith("hus_"))) assert.ok(existsSync(at(`public/audio/voice/${voice[id].file}`)), id);
  for (const [, id] of code.matchAll(/"(hus_[a-z]+_\d)"/g)) assert.ok(LINES[id], `nobody has written ${id}`);
});
