// The cast list: which model, which kind of body, which face.
import { Color, Vector3 } from "three";
import { loadModel } from "./rig.js";
import { Humanoid, Hopper } from "./actor.js";
import { clamp, damp } from "../core/math.js";
import { MONSTERS } from "./monsters.js";
import { PEOPLE, hand, hands, pull } from "./people.js";
import { ANIMALS } from "./animals.js";

export const LOOK = {
  outfits: ["#8f76d6", "#e0736f", "#5fa862", "#4f97cf", "#f0b429"],
  hairs: ["#6a4632", "#2c2523", "#c9964a", "#e2cd9a", "#b4603a"],
  skins: ["#f7cfae", "#efb78b", "#c98d62", "#96613f", "#63412f"],
  shoes: ["#f7c325", "#e0483f", "#3f8fd6", "#56a84f", "#f08bbd"],
  styles: ["buns", "short", "long"],
};
/** Boots with lamps in them: they light up with every step. (Not a colour one could choose by accident.) */
export const BLINK = "#fffffe";
const LAMPS = ["#ff4d5e", "#ffb02e", "#ffe93b", "#5be36a", "#3fd6ff", "#7a7dff", "#ff6fd8"];
const irisFor = { "#6a4632": "#5a3820", "#2c2523": "#3a2416", "#c9964a": "#3f7f9c", "#e2cd9a": "#3b83b5", "#b4603a": "#3f8a5a" };

const lamp = new Color();

export class Hero extends Humanoid {
  constructor(data, look, opts = {}) {
    super(data, {
      ...opts,
      name: "hero",
      groups: [look.style, ...(look.specs ? ["specs"] : [])],
      colours: { outfit: look.outfit, hair: look.hair, skin: look.skin, accent: "#f6bd2a", shoes: look.shoes ?? LOOK.shoes[0] },
      face: { y: 0.838, scale: 0.2, eyeGap: 0.42, eyeW: 0.165, eyeH: 0.245, mouthY: -0.44, mouthW: 0.17, iris: irisFor[look.hair] ?? "#4a2f1c", browCol: look.hair, blush: "#ff6a5a", lashes: 0.8, front: 0.05, brow: 0.026, browL: 0.11, line: 0.02 },
      headHeight: 0.86,
    });
    this.look = look;
    this.puppet.u.uScalp.value = 1;
    this.jiggle("hood", { tip: [0, 0.02, -0.12], k: 260, c: 12, max: 0.5 });
    this.jiggle("hem", { tip: [0, -0.18, 0], k: 240, c: 11, max: 0.42 });
    this.comb(look.style);
  }
  /** Buns nod, plaits swing and long hair flies: whichever hair it is just now. */
  comb(style) {
    if (this.combed === style) return;
    this.combed = style;
    this.jiggles = this.jiggles.filter((q) => !q.hair);
    const hang = (k, o) => (this.jiggle(k, o), (this.jiggles.at(-1).hair = true));
    if (style === "buns") for (const [k, x] of [["hairL", 0.05], ["hairR", -0.05]]) hang(k, { tip: [x, 0.1, 0], k: 420, c: 13, max: 0.3 });
    if (style === "plaits") for (const [k, x] of [["hairL", 0.09], ["hairR", -0.09]]) hang(k, { tip: [x, -0.42, 0.05], k: 110, c: 7, max: 0.32 });
    if (style === "pony") hang("hairB", { tip: [0, 0.02, -0.16], k: 120, c: 6, max: 0.3 });
    if (style === "curls") hang("hairB", { tip: [0, 0.1, -0.12], k: 300, c: 10, max: 0.12 });
    if (style === "long") hang("hairB", { tip: [0, -0.24, -0.03], k: 90, c: 7, max: 0.7 });
  }
  setLook(look) {
    this.look = look;
    this.comb(look.style);
    const u = this.puppet.u;
    u.uOutfit.value.set(look.outfit);
    u.uHair.value.set(look.hair);
    u.uSkin.value.set(look.skin);
    for (const k of ["uShoes", "uShoesR"]) u[k].value.set(look.shoes ?? LOOK.shoes[0]);
    u.uBrowCol.value.set(look.hair).multiplyScalar(0.7);
    u.uIris.value.set(irisFor[look.hair] ?? "#4a2f1c");
    this.puppet.show(["base", look.style, ...(look.specs ? ["specs"] : [])], this.opts);
  }
  /** A step in boots with lamps in them: 1 the left one, -1 the right one, 0 both. Returns the colour. */
  flash(side = 0, power = 1) {
    if (this.look.shoes !== BLINK) return null;
    const f = (this.lamps ??= { 1: { k: 0, i: 0 }, "-1": { k: 0, i: 3 } });
    this.nth = ((this.nth ?? 0) + 1) % LAMPS.length;
    for (const s of side ? [side] : [1, -1]) (f[s].k = power), (f[s].i = (this.nth + (s > 0 ? 0 : 3 * !side)) % LAMPS.length);
    return LAMPS[this.nth];
  }
  /** A hand on something in the world, a back to stroke or a foamy head: `at` says where it is; null lets go. */
  hand(side, at) {
    return hand(this, side, at);
  }
  dress(dt) {
    const chest = this.j.chest,
      b = (this.bent = damp(this.bent ?? 0, this.stoop ?? 0, 8, dt)); // `stoop`: how far it bends down over something, in radians
    if (Math.abs(b) > 0.002) {
      this.j.spine.rotation.x += b * 0.62;
      chest.rotation.x += b * 0.38;
      this.j.head.rotation.x -= b * 0.62;
      if (this.hands) chest.updateWorldMatrix(true, false);
    }
    hands(this, dt);
    if (this.look.shoes === BLINK)
      for (const s of [1, -1]) {
        const l = (this.lamps ??= { 1: { k: 0, i: 0 }, "-1": { k: 0, i: 3 } })[s],
          k = (l.k = Math.max(0, l.k - dt * 2.3));
        lamp.set(LAMPS[l.i]);
        // White rubber in which the last colour can still be guessed, and light that dies away
        this.puppet.u[s > 0 ? "uShoes" : "uShoesR"].value.setRGB(...[lamp.r, lamp.g, lamp.b].map((c) => 0.62 + 0.3 * c + k * k * (c * 2.1 - 0.62 * (1 - c))));
      }
    // The coat skirt opens for the legs when running.
    const h = this.j.hem,
      a = Math.max(Math.abs(this.j.legL.rotation.x), Math.abs(this.j.legR.rotation.x));
    h.scale.z = 1 + 0.24 * a;
    h.scale.x = 1 + 0.05 * a;
    // The buns are put away under a big hat
    if (this.look.style === "buns") for (const k of ["hairL", "hairR"]) this.j[k].scale.setScalar(1 - 0.72 * (this.tuck ?? 0));
  }
}

/** Where Muffin's hand is, seen from his own feet, when he hangs from somebody's boot by one arm. */
export const GRIP = [-0.27, 0.66, 0.08];
const grip = new Vector3(...GRIP);

export class Muffin extends Hopper {
  constructor(data, opts = {}) {
    super(data, {
      ...opts,
      name: "muffin",
      furDense: 0.95,
      furClump: 1.5,
      face: { y: 0.352, scale: 0.15, mouthY: 0, mouthW: 0.36, blushAmount: 0, front: 0, line: 0.05 },
      hop: { step: 0.8, height: 0.16, squash: 0.22, waddle: 0.12 },
      headHeight: 0.55,
    });
    this.glow = 1;
    this.jiggle("tip", { tip: [0, 0.1, 0], k: 130, c: 6, max: 0.5 });
    this.jiggle("ant1", { tip: [0, 0.08, 0], k: 110, c: 4.5, max: 0.8 }).jiggle("ant2", { tip: [0.03, 0.08, 0.01], k: 110, c: 4.5, max: 0.8 }).jiggle("ant3", { tip: [0.05, 0.05, 0.02], k: 120, c: 4.5, max: 0.8 });
  }
  dress(dt) {
    this.glowNow = damp(this.glowNow ?? 1, this.glow, 5, dt);
    const g = this.glowNow * (1 + 0.08 * Math.sin(this.t * 3.1));
    this.puppet.u.uGlow.value.setRGB(2.1 * g, 1.75 * g, 1.1 * g);
    // `cling`: one arm up, holding on for dear life. The other one waves
    const w = (this.clingNow = damp(this.clingNow ?? 0, this.cling ? 1 : 0, 16, dt)),
      { j } = this;
    if (w < 0.002 && j.armR.matrixAutoUpdate) return;
    j.body.rotation.x *= 1 - w;
    j.body.rotation.z *= 1 - w;
    j.armL.rotation.z += w * (0.5 + 0.45 * Math.sin(this.t * 9));
    pull(j.armR, j.handR, grip, w);
  }
}

/** Under the coat the trousers have the colour of the coat: a sleeve that reaches far pulls the coat along, and then one
 *  would see them through it. And the boots, which were made yellow, only remember where their pale edges are: the child
 *  chooses the rest. */
export function tuckedIn(data) {
  const { position, color, aMat } = data.geometry.attributes;
  if (data.tuckedIn) return data;
  data.tuckedIn = true;
  for (let i = 0; i < position.count; i++) {
    const kind = Math.round(aMat.getW(i) * 255);
    if (kind === 12 && position.getY(i) > 0.285) color.setXYZW(i, 1, 1, 1, 0.8), aMat.setW(i, 2 / 255);
    if (kind === 0) {
      const edge = clamp((color.getZ(i) - 0.145) / 0.624);
      color.setXYZ(i, edge, edge, edge);
      aMat.setW(i, 48 / 255);
    }
  }
  return data;
}
/** Somebody can make the hero invisible (game/powers.js): from the hood down to the boots, which stay. */
const VEIL = /* glsl */ `
  uniform float uUnseen; uniform vec3 uWet;
  float seen(vec3 p, int id){
    if (uUnseen < 0.004 || id == 48) return 1.0;
    float w = (texture2D(uNoise, p.xy * 1.6 + p.z * 1.3).r - 0.5) * 0.14 * step(uUnseen, 0.996);
    return p.y - mix(-0.06, 1.35, uUnseen) + w;
  }`;
function veiled(h) {
  h.puppet.u.uUnseen = { value: 0 };
  h.puppet.u.uWet = { value: new Color("#c9fff0").multiplyScalar(1.3) };
  return h;
}

export const CAST = {
  hero: { file: "hero", make: (d, o) => veiled(new Hero(tuckedIn(d), o.look ?? { style: "buns", outfit: LOOK.outfits[0], hair: LOOK.hairs[0], skin: LOOK.skins[1], shoes: LOOK.shoes[0] }, { seen: VEIL, ...o })) },
  muffin: { file: "muffin", make: (d, o) => new Muffin(d, o), fur: true },
  ...MONSTERS,
  ...PEOPLE,
  ...ANIMALS,
};
/** Loads (once) and builds a member of the cast. q = quality tier values. */
export async function cast(name, q, opts = {}, base = import.meta.env?.BASE_URL ?? "/") {
  const c = CAST[name];
  if (!c) throw new Error(`Unknown character: ${name}`);
  const data = await loadModel(`${base}models/${c.file}.mdl`);
  const a = c.make(data, { shells: c.fur ? (q?.fur ?? 16) : 0, ...opts });
  a.castName = name;
  return a;
}
