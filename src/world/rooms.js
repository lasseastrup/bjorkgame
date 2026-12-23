// The two places the child comes home to: the pet shop and the secret monster cellar.
//
//   const shop = await Room.load("shop", engine, base);  scene.add(shop.group);  shop.enter();
//   every frame:  shop.light(dt, hour, night);  shop.update(dt, time, hero.pos);
//   leaving:      shop.leave();
//
// Models, light and layout (spots, colliders, lamps) come from tools/rooms/*.py; the look from
// src/render/room.js. Here everything is put in place, moved and lit.
import * as THREE from "three";
import { G } from "../render/globals.js";
import { parseRoom, Joints, roomUniforms, roomMaterial } from "../render/room.js";
import { gateUniforms, makeBeams, makeBubbles, makeDust, makeHalos, makeView, makeVoid, makeWell } from "../render/roomair.js";
import * as CAVE from "../render/cellar.js";
import { clamp, damp, ease, lerp, smooth, Spring } from "../core/math.js";

const V3 = THREE.Vector3;
const C = (h, k = 1) => {
  const c = new THREE.Color(h);
  return new V3(c.r * k, c.g * k, c.b * k);
};
const cache = new Map();
const fetchRoom = (url) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`)))).then(parseRoom));
  return cache.get(url);
};
async function picture(url, srgb = false) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  t.flipY = false;
  return t;
}

/** Hands the four real point lights to whatever shines most on the story, without pops. */
class Lamps {
  constructor(origin) {
    this.origin = origin;
    this.list = [];
    this.slots = [0, 1, 2, 3].map(() => ({ lamp: null, gain: 0 }));
  }
  add(name, x, y, z, reach, colour, weight = 1) {
    const l = { name, pos: new V3(x, y, z), reach, col: C(colour), weight, power: 0, score: 0, slot: null, picked: false };
    this.list.push(l);
    return (this[name] = l);
  }
  update(dt, x, y, z) {
    for (const l of this.list) {
      const d = Math.hypot(l.pos.x - x, l.pos.y - y, l.pos.z - z);
      l.score = ((l.power * l.weight) / (1 + (d * d) / (l.reach * l.reach * 0.3))) * (l.slot ? 1.3 : 1);
      l.picked = false;
    }
    for (let k = 0; k < 4; k++) {
      let best = null;
      for (const l of this.list) if (!l.picked && l.score > 0.002 && (!best || l.score > best.score)) best = l;
      if (best) best.picked = true;
    }
    for (const s of this.slots) if (s.lamp && !s.lamp.picked && s.gain < 0.03) (s.lamp.slot = null), (s.lamp = null);
    for (const l of this.list)
      if (l.picked && !l.slot)
        for (const s of this.slots)
          if (!s.lamp) {
            s.lamp = l;
            l.slot = s;
            s.gain = 0;
            break;
          }
    for (let i = 0; i < 4; i++) {
      const s = this.slots[i],
        p = G.uPointPos.value[i],
        c = G.uPointCol.value[i];
      if (!s.lamp) {
        p.set(0, -999, 0, 1);
        c.setRGB(0, 0, 0);
        continue;
      }
      s.gain = damp(s.gain, s.lamp.picked ? 1 : 0, 6, dt);
      const l = s.lamp,
        k = l.power * s.gain;
      p.set(this.origin.x + l.pos.x, this.origin.y + l.pos.y, this.origin.z + l.pos.z, l.reach);
      c.setRGB(l.col.x * k, l.col.y * k, l.col.z * k);
    }
  }
}

export class Room {
  static async load(name, engine, base = import.meta.env?.BASE_URL ?? "/") {
    const T = { shop: ShopRoom, cellar: CellarRoom }[name];
    if (!T) throw new Error(`Unknown room: ${name}`);
    const [files, art] = await Promise.all([Promise.all(T.files.map((f) => fetchRoom(`${base}models/${f}.mdl`))), picture(`${base}tex/room_art.webp`).catch(() => null)]);
    const room = new T(engine, files, art ?? blank());
    room.base = base;
    return room;
  }
  constructor(engine, name, origin, files, art) {
    this.engine = engine;
    this.name = name;
    this.origin = origin;
    this.group = new THREE.Group();
    this.group.name = `room:${name}`;
    this.group.position.copy(origin);
    this.group.updateMatrixWorld(true);
    this.head = files[0].head;
    this.meta = this.head.meta;
    this.joints = new Joints(this.head.bones);
    this.j = this.joints.j;
    this.u = { ...roomUniforms(origin, this.joints, art), ...gateUniforms() };
    this.index = Object.fromEntries(this.head.groups.map((g, i) => [g, i]));
    this.chunks = {};
    this.mats = {};
    for (const f of files) for (const c of f.chunks) this.addChunk(c);
    this.lamps = new Lamps(origin);
    this.time = 0;
    this.focus = new V3();
    this.local = new V3();
    this.solids = this.meta.solids.map((s) => ({ ...s, x: s.x + origin.x, z: s.z + origin.z, y0: s.y0 + origin.y, y1: s.y1 + origin.y }));
    this.spots = {};
    for (const [k, [x, y, z, yaw]] of Object.entries(this.meta.spots)) {
      const p = new V3(x + origin.x, y + origin.y, z + origin.z);
      p.yaw = yaw;
      this.spots[k] = p;
    }
    this.saved = null;
  }
  /** Options for the materials of a chunk; rooms override this. */
  look() {
    return {};
  }
  addChunk(c) {
    const o = this.look(c.name) ?? {},
      set = (this.chunks[c.name] = { name: c.name, tris: c.tris, meshes: [], own: o.own ?? {} });
    const make = (range, mat, order, layer) => {
      if (!range[1]) return null;
      const g = new THREE.BufferGeometry();
      for (const k in c.geometry.attributes) g.setAttribute(k, c.geometry.attributes[k]);
      g.setIndex(c.geometry.index);
      g.setDrawRange(range[0], range[1]);
      g.boundingSphere = c.geometry.boundingSphere;
      const m = new THREE.Mesh(g, mat);
      m.name = c.name;
      m.renderOrder = order;
      m.matrixAutoUpdate = false;
      if (o.culled === false) m.frustumCulled = false;
      if (layer !== undefined) {
        m.layers.set(layer);
        m.castShadow = true;
        m.customDepthMaterial = mat;
      }
      this.group.add(m);
      m.updateMatrixWorld(true);
      set.meshes.push(m);
      return m;
    };
    const key = o.key ?? "";
    const mat = (kind, extra) => (this.mats[`${key}:${kind}`] ??= roomMaterial(this.u, { ...o, ...extra }));
    if (c.name[0] !== "_") {
      set.solid = make(c.solid, mat("solid", {}), o.order ?? 1);
      set.leaf = make(c.leaf, mat("leaf", { two: true }), (o.order ?? 1) + 0.1);
      set.glass = make(c.glass, mat("glass", { glass: true }), 61);
    }
    if (o.shadow !== false) set.cast = make(c.cast, mat("depth", { depth: true }), 0, 2);
  }
  /** A place in the room by name, in the world, with .yaw. The same object every time: copy it. */
  spot(name) {
    const s = this.spots[name];
    if (!s) throw new Error(`No spot "${name}" in ${this.name}`);
    return s;
  }
  heightAt() {
    return this.origin.y;
  }
  /** Sets one light group: colour as THREE.Vector3 (linear), strength, from where (room space), how directional. */
  lit(group, col, k, from, dir) {
    const i = this.index[group],
      g = this.head.gain[i] * k;
    this.u.uLit.value[i].set(col.x * g, col.y * g, col.z * g);
    if (from) this.u.uFrom.value[i].set(from.x, from.y, from.z, dir ?? 1);
  }
  /** Sky and ground colour for the characters, from light gathered beforehand all over the floor. */
  ambient(x, z, ka, kb) {
    const P = this.meta.probes,
      g = this.head.groups.length,
      L = this.u.uLit.value,
      gain = this.head.gain;
    const at = (list, v) => {
      let i = 0;
      while (i < list.length - 2 && list[i + 1] < v) i++;
      return i + clamp((v - list[i]) / (list[i + 1] - list[i]));
    };
    const fx = at(P.x, x),
      fz = at(P.z, z),
      ix = Math.min(P.x.length - 2, Math.floor(fx)),
      iz = Math.min(P.z.length - 2, Math.floor(fz)),
      n = P.x.length;
    let r = 0, gg = 0, b = 0, r2 = 0, g2 = 0, b2 = 0;
    for (let c = 0; c < 4; c++) {
      const wx = c & 1 ? fx - ix : 1 - fx + ix,
        wz = c & 2 ? fz - iz : 1 - fz + iz,
        i = (iz + (c >> 1)) * n + ix + (c & 1),
        w = wx * wz,
        up = P.up[i],
        dn = P.down[i];
      for (let q = 0; q < g; q++) {
        const l = L[q],
          a = (up[q] / gain[q]) * w,
          d = (dn[q] / gain[q]) * w;
        r += l.x * a;
        gg += l.y * a;
        b += l.z * a;
        r2 += l.x * d;
        g2 += l.y * d;
        b2 += l.z * d;
      }
    }
    G.uSkyCol.value.setRGB(r * ka, gg * ka, b * ka);
    G.uGroundCol.value.setRGB(r2 * kb, g2 * kb, b2 * kb);
  }
  /** Borrow the renderer's settings; leave() gives them back. */
  enter() {
    const e = this.engine,
      p = e.post;
    this.saved ??= { half: e.near.userData.half, fogY: G.uFog.value.y, fogZ: G.uFog.value.z, fogW: G.uFog.value.w, exposure: p.exposure, all: p.u.uAllColour.value, bloom: p.u.uBloom.value, vig: p.u.uVignette.value, sat: p.u.uSat.value, warm: p.u.uWarm.value };
    this.shadowArea(this.half);
    p.u.uAllColour.value = 1;
    return this;
  }
  leave() {
    const s = this.saved,
      p = this.engine.post;
    if (!s) return;
    this.saved = null;
    this.shadowArea(s.half);
    G.uFog.value.y = s.fogY;
    G.uFog.value.z = s.fogZ;
    G.uFog.value.w = s.fogW;
    p.exposure = s.exposure;
    p.u.uAllColour.value = s.all;
    p.u.uBloom.value = s.bloom;
    p.u.uVignette.value = s.vig;
    p.u.uSat.value = s.sat;
    p.u.uWarm.value = s.warm;
    for (let i = 0; i < 4; i++) G.uPointCol.value[i].setRGB(0, 0, 0);
  }
  shadowArea(half) {
    const n = this.engine.near,
      c = n.shadow.camera;
    n.userData.half = half;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.updateProjectionMatrix();
  }
}
const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([200, 190, 170, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

// ------------------------------------------------------------------------------------------------
// hour | sky through the window, strength | sun, strength | azimuth, height (degrees) | lamps | surroundings, below | day 0..1
const DAY = [
  [0, "#4a62b8", 0.3, "#a8c0ff", 0.5, 14, 34, 1, "#0a0e20", "#1a1420", 0.05],
  [4.8, "#55659f", 0.34, "#a8c0ff", 0.35, 24, 26, 1, "#0f1228", "#1f1826", 0.1],
  [5.6, "#c9a0b8", 0.6, "#ff9a62", 0.6, 30, 13, 0.75, "#241c34", "#3a2430", 0.4],
  [7, "#ecd8cc", 1.0, "#ffc07a", 2.4, 27, 17, 0.4, "#2f2c40", "#4a3038", 0.85],
  [9.5, "#cfe2f6", 1.25, "#ffe2ae", 3.1, 18, 25, 0.22, "#2c3446", "#43363c", 1],
  [13, "#cbe2f8", 1.35, "#fff0cf", 3.3, 2, 33, 0.2, "#2c3648", "#43383c", 1],
  [16.5, "#dadcE8", 1.15, "#ffd592", 3.1, -14, 25, 0.32, "#302f44", "#4a3438", 0.95],
  [18.8, "#efbca0", 0.9, "#ff9d50", 2.6, -26, 15, 0.75, "#2c2038", "#4a2a2e", 0.75],
  [20.3, "#a487c4", 0.5, "#ff7440", 0.8, -31, 10, 0.95, "#181530", "#2c1a28", 0.35],
  [21.4, "#5a6ab8", 0.34, "#a8c0ff", 0.3, -4, 36, 1, "#0c1024", "#1c1522", 0.1],
  [24, "#4a62b8", 0.3, "#a8c0ff", 0.5, 14, 34, 1, "#0a0e20", "#1a1420", 0.05],
].map((k) => [k[0], C(k[1]), k[2], C(k[3]), k[4], k[5], k[6], k[7], C(k[8]), C(k[9]), k[10]]);
const RUG = { x: -0.35, z: 0.75, r: 1.25 };
const RUG_MOVE = /* glsl */ `
  uniform vec4 uRug; uniform vec3 uBump, uBumpAt[3];
  float lump(vec2 l){
    float w = 0.5 + 0.5 * sin(l.x * 8.5 + 0.9 + 0.7 * sin(l.y * 2.1)), h = uRug.x * (0.13 * w * w + 0.03 * sin(l.y * 5.0 + l.x * 3.0) + 0.03) * smoothstep(1.35, 0.95, length(l));
    h += uRug.y * 0.055 * sin(length(l) * 9.0 - uRug.z) * smoothstep(0.1, 0.5, length(l)) + uRug.w * 0.05 * exp(-4.0 * dot(l, l));
    for (int i = 0; i < 3; i++) { float d = length(l - uBumpAt[i].xz) / 0.36, k = max(0.0, 1.0 - d * d); h += uBump[i] * 0.28 * k * k * (1.0 + 0.10 * sin(uTime * 5.0 + float(i) * 2.0)); }
    return h;
  }
  void move(inout vec3 p, inout vec3 n){
    vec2 l = p.xz - vec2(${RUG.x}, ${RUG.z}); float k = uRug.x, e = 0.02, h = lump(l), sx = 1.0 - 0.36 * k;
    vec2 g = vec2(lump(l + vec2(e, 0.0)) - h, lump(l + vec2(0.0, e)) - h) / e; float a = 0.22 * k, c = cos(a), s = sin(a);
    n = normalize(n - vec3(g.x / sx, 0.0, g.y)); vec2 q = vec2(l.x * sx, l.y); q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y); n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z);
    p = vec3(${RUG.x} + q.x + 1.56 * k, p.y + h, ${RUG.z} + q.y);
  }`;

export class ShopRoom extends Room {
  static files = ["room_shop"];
  constructor(engine, files, art) {
    super(engine, "shop", new V3(2000, 0, 0), files, art);
    this.half = 7.2;
    this.camera = { yaw: 0, pitch: 0.42, dist: 7.4, height: 0.9, fov: 40 };
    this.bounds = { minX: 1995.6, maxX: 2004.4, minZ: -3, maxZ: 13, maxY: 7 };
    this.lamp = null; // 0..1, or null: by the clock
    this.k = { sky: 2.6, sun: 1.5, lamps: 1.5, stove: 0.55, fill: 0.2 };
    this.day = { sky: new V3(), sun: new V3(), k: 1 };
    this.warm = new V3();
    const u = this.u,
      { origin } = this;
    // Openings
    const [door, z0] = [this.meta.door, this.meta.z0];
    u.uGate.value[0].set(-2.3, 0.1, 0.9, 2.46);
    u.uGateZ.value[0].set(-4.7, 5, 2, 0);
    u.uGateIn.value.set(-2.4, 0.2, 0, 2.48);
    u.uGateInZ.value = z0;
    u.uGateZ.value[1].set(z0, 1, 1, 0);
    this.gateDoor = [door[0], door[1], door[2]];
    u.uWin.value.set(-1.1, 1.62, 0, -4.7);
    u.uWinIn.value.set(0.95, 0.75, 0, 0);
    this.uView = { uDay: { value: new THREE.Vector4(0.6, 0.8, 1, 1) }, uSunC: { value: new V3() }, uSnow: { value: 0 } };
    this.uVoid = { uVoid: { value: new V3() }, uVoid2: { value: new V3() } };
    this.uWell = { uWell: { value: new THREE.Vector4(-0.35, 0.75, 0.5, 0) } };
    const [wx, wy, wz] = this.meta.spots.washIn;
    this.uTub = { uTub: { value: new THREE.Vector4(wx, wy + 0.12, wz, 1) }, uSpread: { value: new THREE.Vector2(0.42, 1.5) } };
    const F = this.meta.fairy;
    const fixed = [[...this.meta.pendant, 0, 0, 0.75], [...this.meta.reading, 0, 0, 0.62], [-3.86, 0.53, -2.52, 1, 0, 0.55], ...this.meta.flames.map((p) => [...p, 3, 0, 0.2])];
    this.candles = makeHalos(u, this.meta.xmasFlames.map((p) => [...p, 3, 0, 0.17]), 0.15);
    this.candles.visible = false;
    this.halos = makeHalos(u, [...F.map((f) => [...f, 0.13]), ...fixed], 0.13);
    this.view = makeView(u, this.uView);
    this.view.position.set(-0.6, 1.2, -5.4);
    this.well = makeWell(u, this.uWell);
    this.group.add(this.halos, this.candles, this.view, this.well, makeBeams(u), makeDust(u, engine.q.shafts ? 190 : 90, [-3.2, 2.6, 0.05, 2.4, -4.4, 2.4]), makeBubbles(u, this.uTub, 16), makeVoid(u, this.uVoid));
    this.group.updateMatrixWorld(true);
    this.beam = 0.05; // strength of the sunbeams
    // Lamps for people and animals
    const L = this.lamps;
    L.add("counter", 3.36, 1.85, -1.5, 4.4, "#ffb45e", 1.2);
    L.add("fire", -3.86, 0.6, -2.5, 3.0, "#ff7a30");
    L.add("reading", -4.5, 1.5, -1.8, 2.9, "#ffbf6e");
    L.add("window", -1.1, 1.7, -3.6, 4.4, "#cfe2f6", 0.8);
    L.add("right", 4.6, 1.8, -0.9, 2.8, "#ffb45e", 0.7);
    L.add("front", 0, 2.6, 2.4, 5.2, "#ffc98a", 0.6);
    L.add("hatch", -0.35, 0.5, 0.75, 3.0, "#ffffff", 2);
    L.add("wardrobe", -4.2, 1.5, 1.42, 2.2, "#ffd9a0", 1.4);
    L.add("tree", -0.9, 1.5, -3.5, 3.4, "#ffc27a", 0.9);
    // Everything that can be set from 0 to 1; the room moves there by itself.
    this.want = { door: 0, rug: 0, hatch: 0, wardrobe: 0, muffins: 1, christmas: 0, bumps: [0, 0, 0], drawers: new Float32Array(24), treasures: 0 };
    this.now = { door: new Spring(0, 60, 11), rug: new Spring(0, 90, 13), hatch: new Spring(0, 70, 12), wardrobe: new Spring(0, 60, 11), muffins: 1, bumps: [0, 1, 2].map(() => new Spring(0, 120, 11)), drawers: Array.from({ length: 24 }, () => new Spring(0, 140, 17)), treasures: Array.from({ length: 12 }, () => new Spring(0, 160, 11)) };
    this.rugWave = new Spring(0, 30, 3.2);
    this.bell = new Spring(0, 90, 2.4);
    this.swing = new Spring(0, 9, 0.35);
    this.cuckooT = -1;
    for (let i = 0; i < 12; i++) this.j[`treasure${i}`].scale.setScalar(0.0001);
    this.show("shaft", false);
    this.show("treasure", false);
  }
  look(name) {
    if (name === "rug") return { key: "rug", move: RUG_MOVE, shadow: false, own: (this.uRug ??= { uRug: { value: new THREE.Vector4() }, uBump: { value: new V3() }, uBumpAt: { value: [1, 2, 3].map((i) => new V3(this.meta.spots[`bump${i}`][0] - RUG.x, 0, this.meta.spots[`bump${i}`][2] - RUG.z)) } }) };
    return { shadow: ["_blind", "window", "door", "left", "front_low", "hatch"].includes(name) };
  }
  show(name, v) {
    const c = this.chunks[name];
    if (c && c.shown !== v) {
      c.shown = v;
      for (const m of c.meshes) m.visible = v;
    }
  }
  // --- Things the story can do (0..1; the room eases there by itself) ---
  door(v) {
    if (Math.abs(v - this.want.door) > 0.4) this.ring(2.2);
    this.want.door = v;
  }
  rug(v) {
    this.want.rug = v;
  }
  /** Something moves under the rug. */
  wobble(power = 1) {
    this.rugWave.kick(6 * power);
  }
  bump(i, amount) {
    this.want.bumps[clamp(i - 1, 0, 2)] = amount;
  }
  hatch(v) {
    this.want.hatch = v;
  }
  wardrobe(v) {
    this.want.wardrobe = v;
  }
  /** The 24 small drawers, 0..23 from the top left. */
  drawer(i, v) {
    this.want.drawers[i] = v;
  }
  /** How many treasures stand in the cabinet (0..12). */
  treasures(n) {
    this.want.treasures = n;
  }
  muffins(on) {
    this.want.muffins = +on;
  }
  christmas(on) {
    this.want.christmas = +on;
    this.december();
    this.uView.uSnow.value = +on;
  }
  /** Tree, wreath and hearts come from a file of their own, the first time they are wanted. */
  december() {
    const on = !!this.want.christmas;
    if (on && !this.chunks.xmas && !this.packing) this.packing = fetchRoom(`${this.base}models/room_shop_xmas.mdl`).then((f) => (f.chunks.forEach((c) => this.addChunk(c)), this.december()));
    this.show("xmas", on);
    this.candles.visible = on;
  }
  cuckoo() {
    this.cuckooT = 0;
  }
  ring(power = 1.6) {
    this.bell.kick(power * 6);
  }
  heightAt(x, z) {
    const dx = x - this.origin.x - RUG.x,
      dz = z - this.origin.z - RUG.z;
    return this.origin.y + (this.want.rug < 0.5 && dx * dx + dz * dz < RUG.r * RUG.r ? 0.025 : 0);
  }
  surfaceAt() {
    return "wood";
  }
  light(dt, hour, night) {
    let i = 0;
    while (i < DAY.length - 2 && DAY[i + 1][0] <= hour) i++;
    const a = DAY[i],
      b = DAY[i + 1],
      t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0])),
      mix = (n) => lerp(a[n], b[n], t),
      { sky, sun } = this.day,
      u = this.u,
      k = this.k;
    sky.copy(a[1]).lerp(b[1], t);
    sun.copy(a[3]).lerp(b[3], t);
    const skyK = mix(2),
      sunK = mix(4),
      az = (mix(5) * Math.PI) / 180,
      el = (mix(6) * Math.PI) / 180,
      day = mix(10),
      f = 0.62 + 0.2 * Math.sin(this.time * 7.3) + 0.12 * Math.sin(this.time * 13.7 + 1.3) + 0.08 * Math.sin(this.time * 23.1 + 4);
    const l = (this.lampNow = damp(this.lampNow ?? this.lamp ?? mix(7), this.lamp ?? mix(7), 5, dt)),
      open = clamp(this.now.door.x),
      xm = this.want.christmas;
    G.uSunDir.value.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    G.uSunCol.value.setRGB(sun.x * sunK, sun.y * sunK, sun.z * sunK);
    // Light groups
    const w = this.warm.copy(sky).multiplyScalar(0.72 * skyK).addScaledVector(LAMP, 0.55 * l + 0.12 * day);
    this.lit("sky", sky, skyK * k.sky, WINDOW, 1);
    this.lit("sun", sun, sunK * k.sun * (0.25 + 0.75 * smooth(8, 24, mix(6))), FLOOR, 0.35);
    this.lit("lamps", LAMP, l * k.lamps, COUNTER, 1);
    this.lit("stove", FIRE, (0.45 + 0.55 * l) * (0.55 + 0.6 * f) * k.stove, STOVE, 1);
    this.lit("fill", w, k.fill, ABOVE, 0.8);
    this.lit("door", sky, skyK * open * 1.6, DOORWAY, 1);
    this.lit("tree", TREE, xm * (0.5 + 0.6 * l), TREE_AT, 1);
    this.lit("hatch", this.hue(this.time * 0.05), clamp(this.now.hatch.x) * 1.4, HATCH, 1);
    this.lit("wardrobe", LAMP, clamp(this.now.wardrobe.x) * 1.5, WARDROBE, 1);
    // What people get: the same light, gathered where the hero stands
    this.ambient(this.local.x, this.local.z, 0.85, 0.75);
    G.uSkyCol.value.r += 0.05 * w.x;
    G.uSkyCol.value.g += 0.05 * w.y;
    G.uSkyCol.value.b += 0.05 * w.z;
    G.uCloudShade.value = 0;
    G.uFog.value.set(0.002, 0.0001, 0, 0.4);
    G.uFogCol.value.setRGB(w.x * 0.22, w.y * 0.22, w.z * 0.24);
    G.uFogSunCol.value.copy(G.uFogCol.value);
    G.uNight.value = night ?? 0;
    // Reflections, beams, the garden, the dark around us
    u.uEnvMid.value.copy(w).multiplyScalar(0.24);
    u.uEnvUp.value.copy(w).multiplyScalar(0.18);
    u.uEnvDown.value.set(0.09, 0.05, 0.026).multiplyScalar(0.4 + 0.6 * day + 0.4 * l);
    u.uWinCol.value.copy(sky).multiplyScalar(skyK * (0.35 + 0.9 * day));
    const [d0, d1, dh] = this.gateDoor,
      g = u.uGateCol.value;
    u.uGate.value[1].set(d0 + 0.1, d1 - 0.1, lerp(1.22, 0, smooth(0.1, 0.7, open)), lerp(2.02, dh, open));
    u.uGateZ.value[1].set(this.meta.z0, open > 0.4 ? 1 : 3, open > 0.4 ? 1 : 2, 0);
    g[0].set(sun.x * sunK, sun.y * sunK, sun.z * sunK, this.beam);
    g[1].set(sun.x * sunK, sun.y * sunK, sun.z * sunK, this.beam * lerp(0.6, 1, open));
    this.uView.uDay.value.set(sky.x * (0.25 + 0.95 * day), sky.y * (0.25 + 0.95 * day), sky.z * (0.25 + 0.95 * day), day);
    this.uView.uSunC.value.copy(sun).multiplyScalar(sunK * 0.45);
    this.uVoid.uVoid.value.copy(a[8]).lerp(b[8], t);
    this.uVoid.uVoid2.value.copy(a[9]).lerp(b[9], t);
    const glow = u.uGlows.value,
      gl = 0.25 + 0.75 * l;
    glow[0].copy(LAMP).multiplyScalar(3.4 * l + 0.05);
    glow[16].copy(LAMP).multiplyScalar(1.15 * l + 0.1);
    glow[1].copy(FIRE).multiplyScalar(1.1 + 1.7 * f);
    glow[3].copy(FLAME).multiplyScalar((1.6 + 1.2 * f) * (0.4 + 0.6 * l));
    for (let n = 0; n < 5; n++) glow[24 + n].copy(FAIRY[n]).multiplyScalar(3.2 * gl);
    // Lamps for people
    const L = this.lamps;
    L.counter.power = 1.1 * l;
    L.reading.power = 0.9 * l;
    L.right.power = 0.55 * l;
    L.front.power = 0.35 + 0.35 * l;
    L.fire.power = (0.55 + 0.45 * l) * (0.6 + 0.6 * f);
    L.window.power = 0.75 * skyK * day;
    L.window.col.copy(sky);
    L.hatch.power = 2.2 * clamp(this.now.hatch.x);
    L.hatch.col.copy(this.hue(this.time * 0.05));
    L.wardrobe.power = 1.2 * clamp(this.now.wardrobe.x);
    L.tree.power = xm * (0.4 + 0.5 * l);
    u.uX.value[0].set(-0.35, 0.35, 0.75, 3.4);
    u.uXCol.value[0].copy(L.hatch.col).multiplyScalar(2.4 * clamp(this.now.hatch.x));
    this.engine.focus.set(this.origin.x, 0, this.origin.z);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.4;
    p.u.uVignette.value = 0.34;
  }
  hue(t) {
    return HUE.set(0.55 + 0.45 * Math.cos(6.2832 * t), 0.5 + 0.4 * Math.cos(6.2832 * (t + 0.33)), 0.62 + 0.38 * Math.cos(6.2832 * (t + 0.67)));
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin),
      e = this.engine.camera.position,
      { want, now, j } = this;
    // Doll's house: the lid and the front wall are only there when we are inside
    this.show("roof", e.y - this.origin.y < 2.72);
    this.show("front", e.z - this.origin.z < 3.6);
    now.door.step(dt, want.door);
    now.rug.step(dt, want.rug);
    now.hatch.step(dt, want.hatch);
    now.wardrobe.step(dt, want.wardrobe);
    j.door.rotation.y = -1.72 * now.door.x;
    j.doorbell.rotation.x = this.bell.step(dt, 0) * 0.5;
    j.doorbell.rotation.z = this.bell.x * 0.35 * Math.sin(time * 21);
    j.hatch.rotation.x = -1.83 * Math.max(0, now.hatch.x);
    j.wardrobeL.rotation.y = -1.9 * Math.max(0, now.wardrobe.x);
    j.wardrobeR.rotation.y = 1.9 * Math.max(0, now.wardrobe.x);
    this.show("shaft", now.hatch.x > 0.004);
    this.uWell.uWell.value.w = smooth(0.05, 0.9, now.hatch.x) * 0.3;
    const r = this.uRug.uRug.value;
    r.set(now.rug.x, this.rugWave.step(dt, 0) * 0.6, time * 13, this.rugWave.x);
    now.bumps.forEach((s, i) => this.uRug.uBump.value.setComponent(i, Math.max(0, s.step(dt, want.bumps[i]))));
    let tv = false;
    for (let i = 0; i < 12; i++) {
      const s = now.treasures[i],
        x = s.step(dt, i < want.treasures ? 1 : 0),
        o = j[`treasure${i}`];
      o.scale.setScalar(Math.max(0.0001, x));
      if (x > 0.01) {
        tv = true;
        o.rotation.y = 0.5 * Math.sin(time * 0.6 + i);
      }
    }
    this.show("treasure", tv);
    for (let i = 0; i < 24; i++) j[`drawer${i}`].position.z = j[`drawer${i}`].userData.rest.z + 0.17 * now.drawers[i].step(dt, want.drawers[i]);
    now.muffins = damp(now.muffins, want.muffins, 18, dt);
    j.muffins.scale.setScalar(Math.max(0.0001, now.muffins));
    // The clock
    const h = this.hourNow ?? 10;
    j.hour.rotation.z = (-h / 12) * Math.PI * 2;
    j.minute.rotation.z = -(h % 1) * Math.PI * 2;
    j.pendulum.rotation.z = 0.24 * Math.sin(time * 5.2);
    let out = 0;
    if (this.cuckooT >= 0) {
      this.cuckooT += dt;
      const c = this.cuckooT;
      out = smooth(0, 0.18, c) * (1 - smooth(2.5, 2.7, c));
      if (c > 2.8) this.cuckooT = -1;
      out *= 0.82 + 0.18 * Math.sin(c * 9);
    }
    j.cuckooDoor.rotation.y = -2.1 * Math.min(1, out * 1.6);
    j.cuckoo.position.z = j.cuckoo.userData.rest.z + 0.1 * out;
    j.lamp.rotation.z = 0.018 * Math.sin(time * 0.9) + this.swing.step(dt, 0) * 0.1;
    j.lamp.rotation.x = 0.013 * Math.sin(time * 0.73 + 1);
    j.catcher.rotation.y = time * 0.25;
    const fa = time * 0.7;
    j.fish.rotation.y = -fa;
    j.fish.position.y = j.fish.userData.rest.y + 0.012 * Math.sin(time * 1.3);
    this.joints.dirty = true;
    this.lamps.update(dt, l.x, l.y + 0.7, l.z);
    this.joints.update();
  }
}
const HUE = new V3(),
  WINDOW = new V3(-1.1, 1.65, -5.2),
  DOORWAY = new V3(1.12, 1.3, -4.4),
  FLOOR = new V3(-0.6, 0.2, -0.6),
  ABOVE = new V3(0, 4.6, 0.8),
  COUNTER = new V3(2.6, 2.4, -1.4),
  STOVE = new V3(-3.86, 0.6, -2.5),
  HATCH = new V3(-0.35, -1, 0.75),
  WARDROBE = new V3(-4.4, 1.7, 1.42),
  TREE_AT = new V3(-1.0, 1.35, -3.7),
  TREE = C("#ffc070"),
  LAMP = C("#ffbd74"),
  FIRE = C("#ff7d34"),
  FLAME = C("#ffb050"),
  FAIRY = ["#ff5a4a", "#ffb53c", "#ffe9a8", "#5fc878", "#5aa8ff"].map((c) => C(c));

// ------------------------------------------------------------------------------------------------
// ------------------------------------------------------------------------------------------------
const HOMES = ["muffin", "prut", "sol", "horn", "mos", "boble", "fnug"];
const HOME_COL = [C("#ff9cc0"), C("#ffb060"), C("#ffd24a"), C("#a08cff"), C("#b8e070"), C("#5fe0e0"), C("#bfe2ff")];
const COLD = C("#4fc9c0"),
  VIOLET = C("#7f6fd0"),
  HEARTLIGHT = C("#ff5a24"),
  MOON = C("#a9bcff"),
  JAR = C("#ffb868"),
  DUSK = C("#8d8fe0"),
  LANTERNS = ["#ff9cc0", "#ffab58", "#ffdc5a", "#a98cff", "#a6e070", "#66e0dc", "#bfe4ff"].map((c) => C(c));
export class CellarRoom extends Room {
  static files = ["room_cellar"];
  constructor(engine, files, art) {
    super(engine, "cellar", new V3(3000, 0, 0), files, art);
    const { u, origin, meta } = this;
    this.half = 13;
    this.camera = { yaw: 0, pitch: 0.24, dist: 8.2, height: 1.2, fov: 48 };
    this.bounds = { minX: 2987.6, maxX: 3012.4, minZ: -11, maxZ: 17.5, maxY: 10 };
    this.k = { glow: 1, heart: 1, moon: 1, hall: 1, open: 1, stage: 1, homes: 1 };
    this.cosy = null; // 0..1, or null: rises with every friend who moves in
    this.res = Object.fromEntries(HOMES.map((h) => [h, 0]));
    this.want = { heart: 0.35, open: 0, party: 0, muffin: true, christmas: 0 };
    this.now = { cosy: 0, heart: 0.35, open: 0, party: 0 };
    this.beatT = 0;
    this.beat = 0; // 0..1, the pulse itself: for whoever wants to thump along
    this.warm = new V3();
    u.uGate.value[0].set(-1.5, 1.5, 3.85, 6.85);
    u.uGateZ.value[0].set(-14.4, 1, 1, 1);
    u.uGateZ.value[1].set(-99, 1, 1, 0);
    u.uWin.value.set(0, 5.35, 0, -14.4);
    u.uWinIn.value.set(1.5, 1.5, 1, 0);
    this.uVoid = { uVoid: { value: new V3() }, uVoid2: { value: new V3() } };
    this.uFlies = { uFlies: { value: new THREE.Vector4() } };
    this.uSnow = { uSnowAt: { value: new THREE.Vector4(0, 0, 0, 2.6) }, uSnowK: { value: new THREE.Vector2(4.2, 0) } };
    this.uWake = { uWakeAt: { value: new THREE.Vector4() }, uWakeCol: { value: new V3() } };
    this.uShake = { uShake: { value: new THREE.Vector4(0, 0, 99, 1) } };
    this.halos = makeHalos(u, meta.halos, 0.13);
    this.night = CAVE.makeNight(u, [0, 5.35, -15.9], 1.55);
    this.group.add(this.halos, this.night, CAVE.makeThreads(u, meta.threads), CAVE.makeFlies(u, this.uFlies), CAVE.makeWake(u, this.uWake), CAVE.makeFall(u, this.uShake), makeBeams(u, [16]), makeDust(u, engine.q.shafts ? 150 : 70, [-3.5, 3.5, 0.1, 6.5, -13, 4]), makeVoid(u, this.uVoid, 60));
    this.group.updateMatrixWorld(true);
    this.slide = new THREE.CatmullRomCurve3(meta.slide.map((p) => new V3(...p).add(origin)), false, "centripetal");
    const L = this.lamps;
    L.add("moon", 0, 4.6, -11.5, 7, "#a9bcff", 0.7);
    L.add("heart", 0, 1.2, -10.4, 5, "#ff6a30", 0.8);
    L.add("tower", 5.6, 2.6, 6.6, 6, "#ffd9a0", 0.9);
    L.add("stage", 0, 2.6, -5.6, 4.6, "#ffd2a0", 1);
  }
  look(name) {
    const own = (this.uCave ??= CAVE.cellarUniforms(blank())),
      base = { head: CAVE.HEAD, detail: CAVE.DUST, after: CAVE.SPARKLE, own, shadow: false };
    if (name === "shell" || name === "roof" || name === "balcony") return { ...base, key: "rock", detail: CAVE.ROCK + CAVE.DUST };
    if (name === "floor") return { ...base, key: "floor", detail: CAVE.FLOOR + CAVE.DUST };
    if (name === "heart") return { ...base, key: "heart", detail: CAVE.HEART, after: "" };
    if (name === "water") return { ...base, key: "water", detail: CAVE.WATER, after: "" };
    if (name === "sheets") return { ...base, key: "sheets", head: CAVE.HEAD + "varying float vFly;", detail: CAVE.LINEN, after: "", move: CAVE.FLY, culled: false };
    if (name === "tower") return { ...base, key: "tower", cut: true, own: { ...own, uFade: (this.uTower ??= { value: 1 }) } };
    return { ...base, key: "cave" };
  }
  show(name, v) {
    const c = this.chunks[name];
    if (c && c.shown !== v) {
      c.shown = v;
      for (const m of c.meshes) m.visible = v;
    }
  }
  /** How far a monster has moved in: 0 dust and sheets, 1 home. May be moved back and forth. */
  resident(id, t = 1) {
    this.res[id] = clamp(t);
    if (this.playing?.id === id) this.playing = null;
  }
  /** Plays the whole transformation by itself. */
  welcome(id, seconds = 6.5) {
    this.playing = { id, t: 0, seconds };
    this.res[id] = 0;
  }
  heartbeat(strength) {
    this.want.heart = strength;
  }
  /** The last muffin on the table. */
  muffin(on) {
    this.want.muffin = !!on;
    this.show("lastmuffin", !!on);
  }
  /** 0..1: the lid of the hill opens like a flower and the sky looks in. */
  open(k) {
    this.want.open = k;
  }
  /** 0..1: lanterns dance while the monsters sing. */
  party(k) {
    this.want.party = k;
  }
  shakeDust(power = 1) {
    this.uShake.uShake.value.set(this.local.x, this.local.z - 2.5, 0, power);
  }
  light(dt, hour, night) {
    const { u, now, k, want } = this,
      own = this.uCave,
      t = this.time,
      n = HOMES.reduce((a, h) => a + smooth(0.3, 0.8, this.res[h]), 0),
      c = (now.cosy = damp(now.cosy, this.cosy ?? n / 7, 2.5, dt)),
      open = (now.open = damp(now.open, want.open, 5, dt)),
      party = (now.party = damp(now.party, want.party, 3, dt)),
      flick = 0.86 + 0.09 * Math.sin(t * 8.3) + 0.05 * Math.sin(t * 17.1 + 2);
    // The heart: two soft thumps, then rest
    now.heart = damp(now.heart, want.heart, 2, dt);
    this.beatT = (this.beatT + dt / lerp(1.9, 1.15, clamp(now.heart))) % 1;
    const thump = (at, w) => Math.exp(-Math.pow((this.beatT - at) / w, 2)),
      beat = (this.beat = thump(0.1, 0.045) + 0.7 * thump(0.27, 0.06)),
      H = 0.35 + 0.65 * now.heart;
    own.uBeat.value.set(0.2 + 0.25 * H, 1.2 * H, this.beatT * 12, 0);
    // The key light is the moon, through the round window
    G.uSunDir.value.set(0.06, 0.42, -0.9).normalize();
    const mk = lerp(1.5, 1.1, c) * k.moon;
    G.uSunCol.value.setRGB(MOON.x * mk, MOON.y * mk, MOON.z * mk);
    const w = this.warm.copy(COLD).multiplyScalar(0.34).addScaledVector(VIOLET, 0.42).multiplyScalar(lerp(1, 0.55, c)).addScaledVector(JAR, 0.42 * c);
    this.lit("glow", w, k.glow * lerp(0.9, 1.15, c), CROWN, 0.5);
    this.lit("heart", HEARTLIGHT, k.heart * H * (0.55 + 0.75 * beat), HEART_AT, 1);
    this.lit("moon", MOON, k.moon * lerp(0.75, 0.5, c), MOON_AT, 1);
    this.lit("hall", JAR, k.hall * c * 1.1 * flick, CROWN, 0.6);
    this.lit("open", DUSK, k.open * open * 1.2, CROWN, 0.8);
    this.lit("stage", LANTERNS[1], k.stage * (0.10 * c + 0.8 * smooth(0, 7, n) + party * (0.5 + 0.3 * Math.sin(t * 4))), STAGE_AT, 1);
    this.lit("lamp", JAR, 1.1 * flick, LAMP_AT, 1);
    this.lit("tower", JAR, lerp(0.8, 1, c), TOWER_AT, 0.8);
    for (let i = 0; i < 7; i++) this.home(i, dt);
    this.ambient(this.local.x, this.local.z, 0.9, 0.7);
    G.uSkyCol.value.r += 0.03 + 0.03 * c;
    G.uSkyCol.value.g += 0.035 + 0.02 * c;
    G.uSkyCol.value.b += 0.06;
    G.uCloudShade.value = 0;
    G.uNight.value = lerp(0.6, 0.2, c);
    G.uFog.value.set(0.010, 0.02, 0, 0.55);
    G.uFogCol.value.setRGB(w.x * 0.20 + 0.004, w.y * 0.20 + 0.006, w.z * 0.24 + 0.012);
    G.uFogSunCol.value.setRGB(w.x * 0.24 + 0.03, w.y * 0.24 + 0.035, w.z * 0.28 + 0.07);
    u.uEnvMid.value.copy(w).multiplyScalar(0.5);
    u.uEnvUp.value.copy(w).multiplyScalar(0.35);
    u.uEnvDown.value.copy(w).multiplyScalar(0.22);
    u.uWinCol.value.copy(MOON).multiplyScalar(1.4);
    u.uGateCol.value[0].set(MOON.x, MOON.y, MOON.z, 0.05);
    own.uDull.value = lerp(0.55, 0, smooth(0.02, 0.7, c));
    this.uVoid.uVoid.value.set(0.006, 0.007, 0.016).multiplyScalar(1 + 5 * open);
    this.uVoid.uVoid2.value.set(0.010, 0.007, 0.014).multiplyScalar(1 + 5 * open);
    this.uFlies.uFlies.value.x = 0.08 + 0.92 * c;
    const g = u.uGlows.value,
      dance = (i) => 1 + party * 0.9 * Math.sin(t * 5.2 + i * 1.7);
    g[0].copy(JAR).multiplyScalar(0.05 + 2.9 * c * flick);
    g[1].copy(HEARTLIGHT).multiplyScalar(1 + beat);
    g[2].set(1.4, 1.1, 1.8);
    g[3].copy(FLAME).multiplyScalar((1.7 + 1.1 * flick) * smooth(0.02, 0.2, c));
    for (let i = 0; i < 7; i++) {
      const r = this.on[i];
      g[4 + i].copy(HOME_COL[i]).multiplyScalar(2.3 * r);
      g[16 + i].copy(LANTERNS[i]).multiplyScalar((0.05 + 1.35 * r) * dance(i));
    }
    g[11].copy(COLD).multiplyScalar(lerp(1.5, 1.0, c));
    g[12].copy(VIOLET).multiplyScalar(lerp(0.25, 0.9, c) * (1 + 0.2 * Math.sin(t * 0.8)));
    g[13].set(0.35, 1.5, 1.2).multiplyScalar(0.35 + 0.65 * c);
    g[14].copy(FIRE).multiplyScalar(2.2 * flick);
    g[15].copy(LAMP).multiplyScalar(2.6 * this.on[6]);
    g[23].copy(JAR).multiplyScalar(1.5 * flick);
    g[29].copy(JAR).multiplyScalar(2.6 * flick);
    for (let i = 0; i < 5; i++) g[24 + i].copy(FAIRY[i]).multiplyScalar(2.6 * smooth(0.05, 0.4, c) * (1 + party * Math.sin(t * 6 + i)));
    const L = this.lamps;
    L.moon.power = 0.9;
    L.heart.power = (0.5 + 0.6 * beat) * H;
    L.tower.power = 0.7;
    L.stage.power = 0.12 * c + 0.7 * smooth(0, 7, n) + 0.5 * party;
    this.engine.focus.set(this.origin.x, 0, this.origin.z - 3);
    const p = this.engine.post;
    p.exposure = lerp(1.22, 1.0, c);
    p.u.uBloom.value = 0.42;
    p.u.uVignette.value = 0.38;
  }
  on = [0, 0, 0, 0, 0, 0, 0];
  /** Everything about one home that only depends on how far it has come. */
  home(i, dt) {
    const id = HOMES[i],
      t = this.res[id],
      own = this.uCave,
      wob = t > 0.25 && t < 0.5 ? 0.55 + 0.45 * Math.sin(this.time * 37 + i) * Math.sin(this.time * 23) : 1,
      on = (this.on[i] = smooth(0.24, 0.56, t) * wob),
      H = this.meta.homes?.[id];
    this.lit(id, HOME_COL[i], on * this.k.homes, H ? this.homeAt(id) : CROWN, 0.9);
    own.uHomeCol.value[i].copy(HOME_COL[i]);
    if (H) own.uHome.value[i].set(H.x, H.z, smooth(0.16, 0.8, t) * 7.5, smooth(0.16, 0.3, t) * (1 - smooth(0.6, 0.8, t)));
    own.uSeg.value[i] = smooth(0.45, 0.95, t);
    own.uFlash.value[i] = t > 0.5 && t < 1 ? (t - 0.5) * 2 : 0;
  }
  homeAt(id) {
    return ((this.homePos ??= {})[id] ??= new V3(this.meta.homes[id].x, 2.2, this.meta.homes[id].z));
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin);
    if (this.playing) {
      const p = this.playing;
      p.t = Math.min(1, p.t + dt / p.seconds);
      this.res[p.id] = p.t;
      if (p.t >= 1) this.playing = null;
    }
    this.uShake.uShake.value.z += dt;
    // The lid
    const o = this.now.open;
    if (o !== this.opened) {
      this.opened = o;
      this.meta.lids.forEach((a, i) => {
        const j = this.j[`lid${i}`],
          q = clamp(o * 1.35 - 0.35 * ((i * 0.618) % 1)),
          e = ease.inOut(q);
        j.quaternion.setFromAxisAngle(AXIS.set(Math.cos(a), 0, Math.sin(a)), -1.95 * e);
        j.position.copy(j.userData.rest);
        j.position.x += Math.sin(a) * 2.2 * e;
        j.position.z -= Math.cos(a) * 2.2 * e;
        j.position.y += 0.6 * Math.sin(q * Math.PI);
      });
      this.show("roof", o < 0.995);
      this.joints.dirty = true;
    }
    this.lamps.update(dt, l.x, l.y + 0.8, l.z);
    this.joints.update();
  }
}
const AXIS = new V3(),
  CROWN = new V3(0, 7.5, 0),
  HEART_AT = new V3(0, 1, -11.5),
  MOON_AT = new V3(0, 5.4, -14),
  STAGE_AT = new V3(0, 3, -6),
  LAMP_AT = new V3(-5.9, 1.4, 3.9),
  TOWER_AT = new V3(6.2, 9, 5.2);
