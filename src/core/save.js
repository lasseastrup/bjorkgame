// What the game remembers, kept on this device only.
const KEY = "bjorkgame.pote-og-magi.v2",
  OLD = "bjorkgame.pote-og-magi.v1",
  SET = "bjorkgame.settings.v2";

export const FRIENDS = ["muffin", "mos", "sol", "boble", "prut", "fnug", "horn"];
const HEX = /^#[0-9a-f]{6}$/i;

export function freshState() {
  return {
    version: 2,
    name: "Bjørk",
    look: { style: "buns", outfit: "#8f76d6", hair: "#6a4632", skin: "#efb78b", hat: null },
    chapter: "intro", // intro → island → gate → dark → machine → after
    done: {}, // story beats that have been seen
    friends: {}, // id → true
    helped: {}, // region → true, the animal there has been helped
    cared: {}, // pet → times
    nisser: [],
    hats: [],
    toys: {},
    dabs: [],
    seconds: 0,
    stats: { jumps: 0, farts: 0, painted: 0, pets: 0, bush: 0 },
    where: null,
    at: 0,
  };
}
/** Bring anything that was saved (or half saved) into a shape the game can trust. */
export function repair(raw) {
  const s = freshState();
  if (!raw || typeof raw !== "object") return s;
  if (typeof raw.name === "string") s.name = cleanName(raw.name) || s.name;
  const l = raw.look ?? {};
  for (const k of ["outfit", "hair", "skin"]) if (HEX.test(l[k] ?? "")) s.look[k] = l[k];
  if (["buns", "short", "long"].includes(l.style)) s.look.style = l.style;
  if (typeof l.hat === "string") s.look.hat = l.hat;
  if (["intro", "island", "gate", "dark", "machine", "after"].includes(raw.chapter)) s.chapter = raw.chapter;
  const flags = (o) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([, v]) => v).map(([k, v]) => [k, typeof v === "number" ? v : true]));
  s.done = flags(raw.done);
  s.friends = Object.fromEntries(FRIENDS.filter((f) => raw.friends?.[f]).map((f) => [f, true]));
  s.helped = flags(raw.helped);
  s.cared = flags(raw.cared);
  s.toys = flags(raw.toys);
  s.nisser = Array.isArray(raw.nisser) ? [...new Set(raw.nisser.filter((n) => Number.isInteger(n) && n >= 0 && n < 24))] : [];
  s.hats = Array.isArray(raw.hats) ? [...new Set(raw.hats.filter((h) => typeof h === "string"))] : [];
  s.dabs = Array.isArray(raw.dabs) ? raw.dabs.filter((d) => Array.isArray(d) && d.length === 3 && d.every(Number.isFinite)).slice(-400) : [];
  s.seconds = Number.isFinite(raw.seconds) ? raw.seconds : 0;
  for (const k in s.stats) if (Number.isFinite(raw.stats?.[k])) s.stats[k] = raw.stats[k];
  if (raw.where && [raw.where.x, raw.where.z].every(Number.isFinite)) s.where = { x: raw.where.x, z: raw.where.z, yaw: +raw.where.yaw || 0 };
  s.at = Number.isFinite(raw.at) ? raw.at : 0;
  // Chapters can never be ahead of the friends they need.
  const five = ["mos", "sol", "boble", "prut", "fnug"].every((f) => s.friends[f]);
  if (["dark", "machine", "after"].includes(s.chapter) && !five) s.chapter = s.friends.muffin ? "island" : "intro";
  if (["machine", "after"].includes(s.chapter) && !s.friends.horn) s.chapter = "gate";
  if (s.chapter !== "intro" && !s.friends.muffin) s.chapter = "intro";
  return s;
}
export function cleanName(n) {
  return n.normalize("NFC").replace(/[^\p{L}\p{N} '\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
}
/** The first version of the game only knew what the hero looked like. */
export function fromOld(raw) {
  const h = raw?.hero;
  if (!h || typeof h !== "object") return null;
  const map = {
    "#9b83cb": "#8f76d6", "#d58e8c": "#e0736f", "#769b79": "#5fa862", "#779fb9": "#4f97cf", "#e2b960": "#f0b429",
    "#654538": "#6a4632", "#302a29": "#2c2523", "#c1985b": "#c9964a", "#d3c4a0": "#e2cd9a", "#b66e4c": "#b4603a",
    "#f3c9ac": "#f7cfae", "#e9b18a": "#efb78b", "#c58b65": "#c98d62", "#976249": "#96613f", "#634134": "#63412f",
  };
  const m = (c) => map[String(c).toLowerCase()] ?? c;
  return repair({ name: h.name, look: { outfit: m(h.outfit), hair: m(h.hair), skin: m(h.skin), style: h.style } });
}

export class Save {
  constructor(store = globalThis.localStorage) {
    this.store = store;
    this.state = freshState();
    this.exists = false;
    this.settings = { music: 0.8, sfx: 1, voice: 1, text: true, look: 1, calm: false, quality: "auto" };
  }
  read(key) {
    try {
      return JSON.parse(this.store.getItem(key));
    } catch {
      return null;
    }
  }
  load() {
    const raw = this.read(KEY);
    if (raw) {
      this.state = repair(raw);
      this.exists = this.state.chapter !== "intro" || !!this.state.done.start;
    } else {
      const old = fromOld(this.read(OLD));
      if (old) this.state = old;
    }
    const s = this.read(SET);
    if (s && typeof s === "object") for (const k in this.settings) if (typeof s[k] === typeof this.settings[k]) this.settings[k] = s[k];
    return this;
  }
  write() {
    if (this.off) return;
    this.state.at = Date.now();
    try {
      this.store.setItem(KEY, JSON.stringify(this.state));
      this.exists = true;
    } catch {
      // Private windows may refuse; the game goes on without remembering.
    }
  }
  writeSettings() {
    try {
      this.store.setItem(SET, JSON.stringify(this.settings));
    } catch {
      // See above.
    }
  }
  reset() {
    const keep = { name: this.state.name, look: { ...this.state.look, hat: null } };
    this.state = { ...freshState(), ...keep };
    this.exists = false;
    try {
      this.store.removeItem(KEY);
    } catch {
      // See above.
    }
  }
}
