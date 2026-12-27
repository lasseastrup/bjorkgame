// What the game remembers must survive old versions, broken files and grown-ups with a text editor.
import test from "node:test";
import assert from "node:assert/strict";
import { Save, repair, fromOld, freshState, cleanName } from "../src/core/save.js";
import { BLINK } from "../src/actors/cast.js";

class Store {
  constructor(o = {}) {
    this.m = new Map(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  }
  getItem(k) {
    return this.m.get(k) ?? null;
  }
  setItem(k, v) {
    this.m.set(k, v);
  }
  removeItem(k) {
    this.m.delete(k);
  }
}
const KEY = "bjorkgame.pote-og-magi.v2",
  OLD = "bjorkgame.pote-og-magi.v1",
  SET = "bjorkgame.settings.v2";

test("a story is saved and found again", () => {
  const store = new Store(),
    a = new Save(store).load();
  assert.equal(a.exists, false);
  a.state.done.prologue = true;
  a.state.done.stones = 2;
  a.state.friends.mos = true;
  a.state.nisser.push(3, 7);
  a.state.hats.push("nisse");
  a.state.look.hat = "nisse";
  a.state.capes.push("helt");
  a.state.look.cape = "helt";
  a.state.look.shoes = BLINK;
  a.state.dabs.push([1, 2, 3]);
  a.state.where = { x: 4, z: -5, yaw: 1 };
  a.state.stats.farts = 12;
  a.state.stats.hands = 4; // only counted from the first time it happens
  a.write();
  const b = new Save(store).load();
  assert.equal(b.exists, true);
  for (const k of ["done", "friends", "nisser", "hats", "capes", "look", "dabs", "where", "name", "stats"]) assert.deepEqual(b.state[k], a.state[k], k);
});

test("somebody who only chose clothes has not begun yet", () => {
  const store = new Store(),
    a = new Save(store).load();
  a.state.look.style = "long";
  a.write();
  const b = new Save(store).load();
  assert.equal(b.exists, false);
  assert.equal(b.state.look.style, "long");
});

test("rubbish becomes something the game can trust", () => {
  for (const raw of [null, 7, "x", [], { look: 3, done: "no", nisser: {}, dabs: [[1, "a", 2], [1, 2], [1, 2, 3]], where: { x: "far" } }]) {
    const s = repair(raw);
    assert.deepEqual(Object.keys(s).sort(), Object.keys(freshState()).sort());
    assert.match(s.look.outfit, /^#[0-9a-f]{6}$/i);
    assert.ok(Array.isArray(s.nisser) && Array.isArray(s.hats) && Array.isArray(s.dabs));
  }
  const s = repair({ nisser: [1, 1, 99, -2, 5.5, 23], look: { outfit: "url(evil)", style: "mohawk" }, name: "<b>Ida</b>", friends: { mos: 1, dragon: 1 }, dabs: Array(900).fill([1, 2, 3]), stats: { jumps: "many", hands: 3, ice: null } });
  assert.deepEqual(s.nisser, [1, 23]);
  assert.equal(s.look.outfit, freshState().look.outfit);
  assert.equal(s.look.style, "buns");
  assert.equal(s.name, "bIdab");
  assert.deepEqual(s.friends, { mos: true });
  assert.equal(s.dabs.length, 400);
  assert.deepEqual(s.stats, { ...freshState().stats, hands: 3 });
});

test("everybody has boots: yellow ones, until somebody chooses", () => {
  const worn = (look) => repair({ look }).look.shoes;
  assert.equal(worn({ outfit: "#5fa862", hair: "#2c2523" }), "#f7c325"); // a game from before one could choose
  assert.equal(worn({ shoes: "#e0483f" }), "#e0483f");
  for (const bad of ["red", "url(evil)", 7, null, "#12"]) assert.equal(worn({ shoes: bad }), "#f7c325", String(bad));
});

test("names keep their Danish letters and lose everything else", () => {
  assert.equal(cleanName("  Æblegrød   Ågård "), "Æblegrød Ågård".slice(0, 14));
  assert.equal(cleanName('"><script>'), "script");
  assert.equal(cleanName("Anne-Sofie"), "Anne-Sofie");
});

test("the hero from the first version of the game comes along", () => {
  const store = new Store({ [OLD]: { hero: { name: "Bo", outfit: "#769B79", hair: "#302a29", skin: "#976249", style: "short" } } }),
    s = new Save(store).load();
  assert.equal(s.exists, false);
  assert.equal(s.state.name, "Bo");
  assert.deepEqual(s.state.look, { ...freshState().look, style: "short", outfit: "#5fa862", hair: "#2c2523", skin: "#96613f", hat: null });
  assert.equal(fromOld({}), null);
});

test("starting over forgets the story but not who one is", () => {
  const store = new Store(),
    a = new Save(store).load();
  a.state.name = "Ida";
  a.state.look.outfit = "#5fa862";
  a.state.look.shoes = "#3f8fd6";
  a.state.look.hat = "crown";
  a.state.done.prologue = true;
  a.write();
  a.reset();
  assert.equal(a.state.name, "Ida");
  assert.equal(a.state.look.outfit, "#5fa862");
  assert.equal(a.state.look.shoes, "#3f8fd6");
  assert.equal(a.state.look.hat, null);
  assert.deepEqual(a.state.done, {});
  assert.equal(new Save(store).load().exists, false);
});

test("settings only take values of the right kind, and a forbidden store is no disaster", () => {
  const s = new Save(new Store({ [SET]: { music: 0.2, voice: "loud", quality: "low", other: 1 } })).load();
  assert.deepEqual(s.settings, { music: 0.2, sfx: 1, voice: 1, text: true, look: 1, quality: "low" });
  const no = () => {
    throw new Error("forbidden");
  };
  const q = new Save({ getItem: no, setItem: no, removeItem: no }).load();
  q.write();
  q.writeSettings();
  q.reset();
  assert.equal(q.exists, false);
  const broken = new Save(new Store({ [KEY]: "{half a fi" })).load();
  assert.equal(broken.exists, false);
});
