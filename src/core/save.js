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
    look: { style: "buns", outfit: "#8f76d6", hair: "#6a4632", skin: "#efb78b", shoes: "#f7c325", hat: null, cape: null },
    done: {}, // story beats that have been seen
    friends: {}, // id → true
    cared: {}, // pet → times
    nisser: [],
    hats: [],
    capes: [],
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
  for (const k of ["outfit", "hair", "skin", "shoes"]) if (HEX.test(l[k] ?? "")) s.look[k] = l[k];
  if (["buns", "short", "long"].includes(l.style)) s.look.style = l.style;
  for (const k of ["hat", "cape"]) if (typeof l[k] === "string") s.look[k] = l[k];
  const flags = (o) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([, v]) => v).map(([k, v]) => [k, typeof v === "number" ? v : true]));
  s.done = flags(raw.done);
  s.friends = Object.fromEntries(FRIENDS.filter((f) => raw.friends?.[f]).map((f) => [f, true]));
  s.cared = flags(raw.cared);
  s.nisser = Array.isArray(raw.nisser) ? [...new Set(raw.nisser.filter((n) => Number.isInteger(n) && n >= 0 && n < 24))] : [];
  for (const k of ["hats", "capes"]) s[k] = Array.isArray(raw[k]) ? [...new Set(raw[k].filter((h) => typeof h === "string"))] : [];
  s.dabs = Array.isArray(raw.dabs) ? raw.dabs.filter((d) => Array.isArray(d) && d.length === 3 && d.every(Number.isFinite)).slice(-400) : [];
  s.seconds = Number.isFinite(raw.seconds) ? raw.seconds : 0;
  for (const [k, v] of Object.entries(raw.stats && typeof raw.stats === "object" ? raw.stats : {})) if (Number.isFinite(v)) s.stats[k] = v; // also what is only counted once it happens: hands on the stone, ice creams
  if (raw.where && [raw.where.x, raw.where.z].every(Number.isFinite)) s.where = { x: raw.where.x, z: raw.where.z, yaw: +raw.where.yaw || 0 };
  s.at = Number.isFinite(raw.at) ? raw.at : 0;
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

/** Some frames and private windows do not even allow one to ask. */
function drawer() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
export class Save {
  constructor(store = drawer()) {
    this.store = store;
    this.state = freshState();
    this.exists = false;
    this.settings = { music: 0.8, sfx: 1, voice: 1, text: true, look: 1, quality: "auto" };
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
      this.exists = !!this.state.done.prologue; // there is a story to go on with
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
