// The words on the white frame of a photograph: who is on it, the way a child would write it. "Mig og Mos",
// "Mig og syv gråspurve". Little by little the album becomes a book about the animals of the island.
import { Vector3 } from "three";
import { VOICES } from "../content/lines.js";

/** One of them, and more than one. */
const THING = {
  sheep: ["et får", "får"],
  lamb: ["et lam", "lam"],
  hen: ["en høne", "høns"],
  rooster: ["en hane", "haner"],
  duck: ["en and", "ænder"],
  duckling: ["en ælling", "ællinger"],
  gull: ["en måge", "måger"],
  frog: ["en frø", "frøer"],
  hedgehog: ["et pindsvin", "pindsvin"],
  squirrel: ["et egern", "egern"],
  crab: ["en krabbe", "krabber"],
  snuser: ["en støvsuger", "støvsugere"],
  nisse: ["en nisse", "nisser"],
};
const FRIENDS = ["muffin", "mos", "sol", "boble", "prut", "fnug", "horn"];
const NAME = { nulle: "Nulle", boelle: "Bølle", frumis: "Fru Mis", pip: "Pip", pop: "Pop" };
const BIRD = [["en gråspurv", "gråspurve"], ["en solsort", "solsorte"], ["en musvit", "musvitter"], ["en bogfinke", "bogfinker"], ["en rødhals", "rødhalse"], ["en sanglærke", "sanglærker"], ["en nattergal", "nattergale"], ["en dompap", "dompapper"], ["en sandløber", "sandløbere"], ["en snespurv", "snespurve"], ["en svale", "svaler"]];
const SIGHT = { lighthouse: "fyrtårnet", windmill: "møllen", snowman: "snemanden", christmas_tree: "juletræet", scarecrow: "fugleskræmslet", sandcastle: "sandslottet", toes: "Holgers tæer", swing: "gyngen", seesaw: "vippen", rowboat: "båden", icecream_cart: "isvognen", bell: "klokken", well: "brønden", farm: "bondegården" };
const NUMBER = ["nul", "en", "to", "tre", "fire", "fem", "seks", "syv", "otte", "ni", "ti", "elleve", "tolv"];
const AT = { hill: "på Holgers Høj", forest: "i Bøgeskoven", meadow: "på Solmarken", beach: "på Stranden", bog: "i Mosen", mountain: "på Himmelbjerget", dark: "i Mørkeskoven" };
const INSIDE = { cellar: "i kælderen", grey: "i Gråriget", house: "i huset" };

/** "a", "a og b", "a, b og c", with a big first letter. */
export function sentence(list) {
  const s = list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} og ${list.at(-1)}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** [{ name } | { one, many, n }], biggest first, and whether the child is there → the words. */
export function words(seen, me, where, longest = 26) {
  if (seen.filter((q) => q.friend).length > 4) return me ? "Mig og alle vennerne" : "Alle vennerne";
  const said = seen.map((q) => q.name ?? (q.n > 1 ? `${NUMBER[q.n] ?? "mange"} ${q.many}` : q.one));
  for (let n = Math.min(3, said.length); n > 0; n--) {
    const s = sentence([...(me ? ["mig"] : []), ...said.slice(0, n)]);
    if (s.length <= longest || n === 1) return s;
  }
  return me ? `Mig ${where ?? ""}`.trim() : sentence([where ?? ""]).trim();
}

const v = new Vector3(),
  a = new Vector3();
/** Look through the camera: who can be seen, how big? aspect: the part of the screen that becomes the picture. */
export function whoIsOnIt(g, aspect) {
  const cam = g.engine.camera,
    wide = Math.min(1, aspect / cam.aspect),
    high = Math.min(1, cam.aspect / aspect),
    out = g.space.outside,
    sp = g.space;
  const size = (p, y, h) => {
    v.set(p.x, (p.y ?? 0) + y, p.z);
    const d = v.distanceTo(a.setFromMatrixPosition(cam.matrixWorld));
    const to = v.clone();
    v.project(cam);
    if (v.z > 1 || Math.abs(v.x) > wide * 0.96 || Math.abs(v.y) > high * 0.96) return 0;
    // Is there a house or a hill in between?
    if (out)
      for (let i = 1; i < 10; i++) {
        const k = i / 10,
          x = a.x + (to.x - a.x) * k,
          z = a.z + (to.z - a.z) * k,
          Y = a.y + (to.y - a.y) * k;
        if (sp.ground.heightAt(x, z) > Y + 0.1 || sp.solids?.wall?.(x, Y, z, 0)) return 0;
      }
    return (h * cam.projectionMatrix.elements[5]) / d / 2 / high;
  };
  const seen = new Map(),
    add = (key, s, o) => {
      const q = seen.get(key);
      if (q) q.n++, (q.s = Math.max(q.s, s));
      else seen.set(key, { ...o, n: 1, s });
    };
  for (const b of g.bodies) {
    if (b.hidden || b.on === false || b.space !== g.space.id || b.actor.shown === false) continue;
    const h = b.actor.headHeight ?? 0.8,
      s = size(b.pos, h * 0.6, h + 0.3);
    if (s < 0.055) continue;
    const key = b === g.muffin ? "muffin" : (b.model ?? ""),
      who = key === "graa" && b.actor.colour > 0.5 ? "Georg" : (NAME[key] ?? VOICES[key]?.name);
    if (THING[key]) add(key, s, { one: THING[key][0], many: THING[key][1] });
    else if (who) add(key, s, { name: who, friend: FRIENDS.includes(key) });
  }
  for (const b of out ? (g.story.place.birds?.shown ?? []) : []) {
    const s = size(b.pos, b.size * 0.5, b.size);
    if (s > 0.022) add(`bird${b.kind}`, s * 2.2, { one: BIRD[b.kind][0], many: BIRD[b.kind][1] }); // small, but that is why the picture was taken
  }
  const list = [...seen.values()].sort((p, q) => q.s - p.s);
  if (!list.length && out)
    for (const id in SIGHT) {
      const p = g.story.place.at[id];
      if (!p?.root) continue;
      const s = size(p.root.position, p.size * 0.7, p.size * 1.4);
      if (s > 0.16) list.push({ name: SIGHT[id], s });
    }
  const h = g.hero.headHeight ?? 1,
    me = size(g.player.pos, h * 0.6, h) > 0.03;
  if (me && g.story.place.gulls?.ice?.owner === "hero") list.push({ name: "en is", s: 99 });
  return words(list.sort((p, q) => q.s - p.s), me, out ? AT[g.region] : (INSIDE[g.space.id] ?? "i butikken"));
}
