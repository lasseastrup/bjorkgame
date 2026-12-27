// Whatever Mormor says that can be answered has three answers, and there is something to say to each of them.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ANSWERS, ASKS, SPOKEN, answersTo } from "../src/content/answers.js";
import { LINES } from "../src/content/lines.js";
import { ICONS } from "../src/ui/icons.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"),
  talk = read("src/story/talk.js"),
  actor = read("src/actors/actor.js"),
  rig = read("src/actors/rig.js"),
  people = read("src/actors/people.js");
const set = (code, name) => new Set([...new RegExp(`const ${name} = new Set\\(\\[([^\\]]*)`).exec(code)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]));
const moods = new Set([...rig.slice(rig.indexOf("MOODS = {")).matchAll(/^ {2}(\w+): /gm)].map((m) => m[1]).concat("guilty")),
  moves = (name) => new RegExp(`^ +${name}: \\{`, "m").test(actor) || new RegExp(`^ +${name}: \\{`, "m").test(people);

test("three answers to everything, and never a wrong one", () => {
  for (const [id, list] of Object.entries(ANSWERS)) {
    assert.equal(LINES[id]?.[0], "mormor", `${id} is something Mormor says`);
    assert.equal(list.length, 3, id);
    assert.equal(new Set(list.map(([icon]) => icon)).size, 3, `${id}: three different pictures`);
    for (const a of answersTo(id)) {
      assert.equal(LINES[a.say][0], "hero");
      assert.ok(LINES[a.say][1].length <= 38, `${a.say} is too long for a button`);
      assert.ok(LINES[a.reply][1].length > 0);
      assert.ok(moods.has(a.mood) && (!a.rm || moods.has(a.rm)), `${a.say}: ${a.mood}, ${a.rm}`);
      for (const move of [a.act, a.ra]) assert.ok(!move || moves(move), `${a.say}: nobody can do "${move}"`);
      if (a.does) assert.match(talk, new RegExp(`^  \\*${a.does}\\(`, "m"), `${a.say}: ${a.does}`);
    }
  }
  assert.ok(Object.keys(ANSWERS).length > 50);
  for (const id of Object.keys(ASKS)) assert.ok(ANSWERS[id], `${id} wants an answer`);
});

test("every answer has a picture, for those who cannot read yet", () => {
  const who = set(talk, "PORTRAIT");
  for (const [id, list] of Object.entries(ANSWERS)) for (const [icon] of list) assert.ok(who.has(icon) ? existsSync(new URL(`../public/img/${icon}.webp`, import.meta.url)) : ICONS.includes(icon), `${id}: ${icon}`);
});

test("what the child says is a voice of its own, and all of it is in the script", () => {
  for (const [id, line] of Object.entries(SPOKEN)) assert.equal(LINES[id], line, id);
  const said = Object.keys(LINES).filter((id) => LINES[id][0] === "hero");
  assert.equal(Object.keys(SPOKEN).filter((id) => LINES[id][0] === "hero").length, Object.keys(ANSWERS).length * 3);
  // Otherwise the child is silent, because the child is whoever plays. But out of a bush one must say BØH, and at home one says what one thinks
  assert.deepEqual(said.filter((id) => !SPOKEN[id] && !id.startsWith("hus_")), ["rig_boeh"]);
});
