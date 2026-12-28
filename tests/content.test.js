// Everything the story asks for must exist: lines, voices, sounds, music, pictures and figures.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { LINES, VOICES } from "../src/content/lines.js";
import { HATS, HAT_LIST, hatIcon } from "../src/content/hats.js";
import { NISSE_AT } from "../src/story/nisser.js";

const root = new URL("../", import.meta.url),
  at = (p) => new URL(p, root),
  json = (p) => JSON.parse(readFileSync(at(p), "utf8"));
const src = [];
(function walk(d) {
  for (const f of readdirSync(at(d))) statSync(at(`${d}/${f}`)).isDirectory() ? walk(`${d}/${f}`) : f.endsWith(".js") && src.push([`${d}/${f}`, readFileSync(at(`${d}/${f}`), "utf8")]);
})("src");
const voice = json("public/audio/voice/manifest.json"),
  sfx = json("public/audio/sfx/manifest.json"),
  music = json("public/audio/music/manifest.json");
/** Every quoted word in a call such as sfx("a") or sfx(["a", "b"]). In sfx("step_" + n) it is only a beginning. */
function* asked(fn) {
  const call = new RegExp(`\\b(?:${fn})\\(\\s*(\\[[^\\]]*\\]|"[^"]*"(?:\\s*\\+)?)`, "g");
  for (const [file, text] of src) for (const m of text.matchAll(call)) for (const q of m[1].matchAll(/"([^"]+)"/g)) yield [q[1], file, m[1].endsWith("+")];
}

test("every line has a voice, and every voice its file", () => {
  for (const [id, [who, text]] of Object.entries(LINES)) {
    assert.ok(VOICES[who], `${id}: nobody is called ${who}`);
    const v = voice[id];
    assert.ok(v, `${id} has not been recorded`);
    assert.ok(existsSync(at(`public/audio/voice/${v.file}`)), v.file);
    assert.ok(v.duration > 0.2 && v.duration < 16, `${id}: ${v.duration} s`);
    // One lit word for every written one
    assert.equal(v.words.length, text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length, `${id}: words`);
  }
});

test("the Danish lines are clean, and nobody says the hero's name", () => {
  for (const [id, [, text]] of Object.entries(LINES)) {
    assert.ok(!/\s{2,}|^\s|\s$|\s[.,!?]/.test(text), `${id}: "${text}"`);
    assert.match(text, /[.!?…"»]$/, `${id}: "${text}"`);
    assert.ok(!/bjørk/i.test(text), `${id}: the child may have another name`);
    assert.ok(text.length < 160, `${id} is too long for the box`);
  }
});

test("the story only says lines that exist", () => {
  let n = 0;
  for (const [id, file] of asked("say|tell|voice")) n++, assert.ok(LINES[id], `${file}: ${id}`);
  assert.ok(n > 200);
});

test("the game only plays sounds and music that exist", () => {
  let n = 0;
  for (const [id, file, start] of asked("sfx|loop")) n++, assert.ok(start ? Object.keys(sfx).some((k) => k.startsWith(id)) : sfx[id], `${file}: ${id}`);
  assert.ok(n > 150, `${n}`);
  for (const m of [sfx, music]) for (const s of Object.values(m)) assert.ok(existsSync(at(`public/audio/${m === sfx ? "sfx" : "music"}/${s.file}`)), s.file);
});

test("twenty-four nisser, and a hat for every third", () => {
  assert.equal(NISSE_AT.length, 24);
  for (const id of HAT_LIST) assert.match(hatIcon(id), /<path|<circle/, id);
  const at = HAT_LIST.map((id) => HATS[id].at).filter(Boolean);
  assert.deepEqual(at, [3, 6, 9, 12, 15, 18, 21, 24]);
  for (const id of HAT_LIST) {
    if (HATS[id].eyes) continue; // goggles are made to measure, see goggles.test.js
    let n = 0;
    for (const g of HATS[id].make()) {
      n += g.attributes.position.count;
      assert.ok(g.attributes.aCol && g.attributes.normal, `${id}: a part without paint`);
      assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite), `${id}: a broken point`);
    }
    assert.ok(n > 500 && n < 60000, `${id}: ${n} points`);
  }
});

test("everybody in the book has a portrait", () => {
  const book = src.find(([f]) => f.endsWith("ui/book.js"))[1],
    album = book.slice(book.indexOf("const ALBUM"), book.indexOf("];", book.indexOf("const ALBUM")));
  const who = [...album.matchAll(/^\s*\["(\w+)"/gm)].map((m) => m[1]);
  assert.equal(who.length, 16);
  for (const id of [...who, "georg", "nisse"]) assert.ok(existsSync(at(`public/img/${id}.webp`)), id);
  for (const id of who) assert.ok(LINES[`book_${id}`], `Mormor cannot read about ${id}`);
});

test("a name that belongs to the whole island is not used for something else", () => {
  // Two values of one name in a shader, and nothing that is made with it can be drawn. That is how the cellar once lost its walls.
  const globals = src.find(([f]) => f.endsWith("render/globals.js"))[1],
    names = new Set([...globals.slice(globals.indexOf("export const G = ")).matchAll(/^ {2}(u[A-Z]\w*):/gm)].map((m) => m[1]));
  assert.ok(names.size > 40, `only ${names.size} names found`);
  for (const [file, text] of src) {
    if (/render\/(globals|likeness)\.js$/.test(file)) continue; // a portrait has a light and a weather of its own
    for (const [, name, what] of text.matchAll(/\b(u[A-Z]\w*):\s*([\w.]*)/g)) if (names.has(name)) assert.equal(what, `G.${name}`, `${file}: ${name} already means something else`);
  }
});

test("both halves of every shader mean the same by `varying`", () => {
  // The common header reads what lies between the corners inside the triangle. A strict driver refuses a shader of which only one half does.
  let n = 0;
  for (const [file, text] of src)
    for (const m of text.matchAll(/vertexShader:([\s\S]{1,6000}?)fragmentShader:\s*([\s\S]{0,400})/g)) {
      const common = (code) => /^\s*(common|vert|main\.fragmentShader|GLSL_COMMON)\b/.test(code), // these all begin with it
        [, v, f] = m;
      if (!/^\s*[A-Za-z_"`(]/.test(v) || /^\s*[`"]void main\(\)\{ gl_FragColor = vec4\(1\.0\)/.test(f)) continue; // a shadow reads nothing
      if (/^\s*fragment\b/.test(f)) continue; // handed in from outside: see pass() and shader()
      n++;
      assert.equal(common(v), common(f), `${file}: ${v.trim().slice(0, 60)} … ${f.trim().slice(0, 60)}`);
    }
  assert.ok(n > 12, `only ${n} shaders found`);
  assert.match(src.find(([f]) => f.endsWith("prop.js"))[1], /const vert = GLSL_COMMON \+/);
  assert.match(src.find(([f]) => f.endsWith("post.js"))[1], /const common = fragment\.startsWith\(GLSL_COMMON\)/);
});
