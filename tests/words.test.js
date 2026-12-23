// The words on a photograph: read aloud by a child who has just learned to read, so they have to be right.
import test from "node:test";
import assert from "node:assert/strict";
import { sentence, words } from "../src/ui/words.js";

const sparrows = (n) => ({ one: "en gråspurv", many: "gråspurve", n });

test("who is on the picture", () => {
  assert.equal(sentence(["mig"]), "Mig");
  assert.equal(sentence(["mig", "Mos", "Sol"]), "Mig, Mos og Sol");
  assert.equal(words([{ name: "Mos" }], true), "Mig og Mos");
  const gang = ["Mos", "Sol", "Boble", "Prut", "Fnug"].map((name) => ({ name, friend: true }));
  assert.equal(words(gang, true), "Mig og alle vennerne");
  assert.equal(words(gang, false), "Alle vennerne");
  assert.equal(words([sparrows(1)], true), "Mig og en gråspurv");
  assert.equal(words([sparrows(7)], true), "Mig og syv gråspurve");
  assert.equal(words([sparrows(7)], false), "Syv gråspurve");
  assert.equal(words([sparrows(30)], false), "Mange gråspurve");
  assert.equal(words([], true, "i Bøgeskoven"), "Mig i Bøgeskoven");
  assert.equal(words([], false, "på Solmarken"), "På Solmarken");
  assert.equal(words([], false), "");
});
test("no more words than there is room for, and the biggest come first", () => {
  const all = [{ name: "Skyggehorn" }, { name: "Boble" }, { name: "Mormor" }, { name: "Mos" }];
  assert.equal(words(all, true), "Mig, Skyggehorn og Boble");
  assert.ok(words(all, true).length <= 26);
  assert.equal(words([{ one: "en meget lang hængebugsgris fra Fyn", many: "", n: 1 }], true), "Mig og en meget lang hængebugsgris fra Fyn");
});
