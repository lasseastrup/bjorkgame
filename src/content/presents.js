// What can be in a parcel. Mormor, the nisser and Muffin have wrapped them up.
import { HATS, makeHat, hatIcon } from "./hats.js";
import { CAPES, capeIcon } from "./capes.js";
import { item, foldedCape } from "../game/items.js";
import { BLINK } from "../actors/cast.js";

/** `kind` decides how it is tried, `line` is what somebody says about it, `make` what lies in the tissue paper. */
export const PRESENTS = {
  helt: { kind: "cape", wrap: "blue", from: "Fra Mormor", line: "gave_kappe" },
  blink: { kind: "boots", wrap: "purple", from: "Fra nisserne", line: "gave_sko", name: "Blinkesko" },
  strik: { kind: "hat", wrap: "red", from: "Fra Mormor", line: "jul_7" },
  gevir: { kind: "hat", wrap: "green", from: "Fra nisserne", line: "jul_6" },
  hjerte: { kind: "cake", wrap: "pink", from: "Fra Muffin", line: "gave_hjerte", name: "Kagehjerte", icon: "hjertekage" },
  // … and with the post
  nat: { kind: "cape", wrap: "purple", from: "Fra en, der bor i mørket", line: "gave_nat" },
  lyn: { kind: "cape", wrap: "yellow", from: "Fra Sol", line: "gave_lyn" },
  pote: { kind: "cape", wrap: "orange", from: "Fra dyrene i butikken", line: "gave_pote" },
  regnbue: { kind: "cape", wrap: "blue", from: "Fra Georg", line: "gave_regnbue" },
  bamse: { kind: "teddy", wrap: "orange", from: "Fra Mormor", line: "gave_bamse", name: "Muffin-bamse", icon: "bamse" },
};
export const nameOf = (id) => PRESENTS[id].name ?? (HATS[id] ?? CAPES[id]).name;
export const picture = (id) => {
  const { kind, icon } = PRESENTS[id];
  return kind === "hat" ? { svg: hatIcon(id) } : kind === "cape" ? { svg: capeIcon(id) } : { ic: icon ?? "blinkesko" };
};
/** The thing as it lies in the box, with its best side up. */
export function inBox(id) {
  const { kind } = PRESENTS[id];
  if (kind === "hat") {
    const m = makeHat(id);
    m.scale.setScalar(id === "gevir" ? 0.47 : 0.5);
    m.rotation.set(-0.45, 0, 0);
    m.position.set(0, 0.045, 0.02);
    return m;
  }
  if (kind === "cape") return foldedCape(id);
  if (kind === "boots") {
    const m = item("blinkesko", 0.95);
    m.rotation.set(-0.85, 0.25, 0);
    m.position.set(0, 0.03, 0.05);
    return m;
  }
  const m = item(kind === "cake" ? "hjerte2" : "bamse", kind === "cake" ? 1.25 : 0.92);
  m.rotation.set(kind === "cake" ? -1.15 : -1.2, 0, 0.12);
  m.position.set(0, kind === "cake" ? 0.05 : 0.055, kind === "cake" ? 0 : 0.12);
  return m;
}
/** From now on it is the child's own. */
export function own(story, id) {
  const g = story.game,
    s = g.state,
    { kind } = PRESENTS[id];
  if (kind === "hat") {
    if (!s.hats.includes(id)) s.hats.push(id);
    s.look.hat = id;
    story.wearHat(id);
  } else if (kind === "cape") {
    if (!s.capes.includes(id)) s.capes.push(id);
    s.look.cape = id;
    story.wearCape(id);
  } else if (kind === "boots") {
    s.done.blink = true;
    s.look.shoes = BLINK;
    g.hero.setLook(s.look);
  } else s.done[id] = true;
  g.keep();
}
