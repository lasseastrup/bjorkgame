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
import { insist, shared } from "../core/load.js";
import { Mirror } from "../render/mirror.js";
import { foam } from "../game/foam.js";
import { item } from "../game/items.js";
import { Stuff } from "./stuff.js";

const V3 = THREE.Vector3,
  VIEW = new THREE.Frustum(),
  PV = new THREE.Matrix4();
const C = (h, k = 1) => {
  const c = new THREE.Color(h);
  return new V3(c.r * k, c.g * k, c.b * k);
};
const fetchRoom = shared((data) => parseRoom(data));
async function picture(url, srgb = false) {
  const t = await insist(() => new THREE.TextureLoader().loadAsync(url));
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
  static async load(name, engine, base = import.meta.env?.BASE_URL ?? "/", T = { shop: ShopRoom, cellar: CellarRoom }[name]) {
    if (!T) throw new Error(`Unknown room: ${name}`);
    const [files, art] = await Promise.all([Promise.all(T.files.map((f) => fetchRoom(`${base}models/${f}.mdl`))), picture(`${base}tex/${T.art ?? "room_art"}.webp`).catch(() => null)]);
    const room = new T(engine, files, art ?? blank());
    room.base = base;
    await room.ready?.();
    room.survey();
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
    this.list = [];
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
      set = (this.chunks[c.name] = { name: c.name, tris: c.tris, meshes: [], own: o.own ?? {}, shown: true, near: true, balls: o.culled === false ? null : c.balls });
    this.list.push(set);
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
  /** Shows or hides one piece of the room. */
  show(name, v) {
    const c = this.chunks[name];
    if (c && c.shown !== v) {
      c.shown = v;
      for (const m of c.meshes) m.visible = v && (c.near || m === c.cast);
    }
  }
  /** Leaves out what the lens does not see. three.js knows one ball around each piece, and a piece that runs along the
   *  walls has one as big as the room; here every piece is many small ones. Call it when the camera is in place. */
  cull(cam = this.engine.camera) {
    const { x, y, z } = this.origin;
    cam.updateMatrixWorld();
    const P = VIEW.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes;
    for (const c of this.list) {
      const b = c.balls;
      let hit = !b || !!c.loose;
      for (let i = 0; !hit && i < b.length; i++) {
        const q = b[i];
        hit = true;
        for (let k = 0; hit && k < 4; k++) hit = P[k].normal.x * (q[0] + x) + P[k].normal.y * (q[1] + y) + P[k].normal.z * (q[2] + z) + P[k].constant > -q[3]; // the four sides are enough
      }
      if (hit === c.near) continue;
      c.near = hit;
      for (const m of c.meshes) if (m !== c.cast) m.visible = hit && c.shown;
    }
  }
  /** For a looking glass: the room with all its walls, as that eye sees it; and afterwards as it was. */
  whole(cam, on) {
    for (const c of this.list) if (on ? !c.shown && this.walls?.includes(c.name) : c.lent) (c.lent = on), this.show(c.name, on);
    this.cull(cam);
  }
  /** Is this piece of the room to be seen from here (in room space)? */
  there(name) {
    return this.chunks[name].shown;
  }
  /** Finds out where the room is full of things (see stuff.js). */
  survey() {
    this.stuff = new Stuff(
      this.list.filter((c) => !/^(floor|_|shaft|rug|hatch|sheets|water)/.test(c.name)).map((c) => {
        const parts = [c.solid, c.leaf, c.glass].filter(Boolean).map((m) => m.geometry),
          { attributes, index } = parts[0];
        return { name: c.name, position: attributes.position.array, index: index.array, ranges: parts.map((g) => [g.drawRange.start, g.drawRange.count]) };
      }),
      this.half > 9 ? 0.16 : 0.12,
    );
  }
  /** What a lens at `pos` (in the world) would have in front of it on the way to a face: 0 = nothing, 1 = the view is blocked;
   *  and 2 more if it would stand inside something. */
  inTheWay(pos, at) {
    const o = this.origin,
      a = { x: pos[0] - o.x, y: pos[1] - o.y, z: pos[2] - o.z },
      b = { x: at.x - o.x, y: at.y - o.y, z: at.z - o.z },
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      sx = ((b.z - a.z) / l) * 0.16,
      sz = (-(b.x - a.x) / l) * 0.16,
      there = (name) => this.there(name, a);
    let k = 0;
    for (const [s, u] of [[0, 0], [1, 0], [-1, 0], [0, 0.16], [0, -0.12]]) k += this.stuff.between(a, { x: b.x + sx * s, y: b.y + u, z: b.z + sz * s }, there) * 0.2;
    return k + (this.stuff.tight(a, there) ? 2 : 0);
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
  ambient(x, z, ka, kb, y = 0) {
    const P = this.meta.probes,
      g = this.head.groups.length,
      storey = P.y ? P.y.findLastIndex((h, i) => !i || y > h - 1.3) * P.x.length * P.z.length : 0,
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
        i = storey + (iz + (c >> 1)) * n + ix + (c & 1),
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
    p.steady.free = 0.4; // in here everything is always in colour, the walls too
    if (this.mirror) e.mirrors.add(this.mirror);
    return this;
  }
  leave() {
    const s = this.saved,
      p = this.engine.post;
    if (!s) return;
    this.saved = null;
    this.engine.mirrors.delete(this.mirror);
    this.shadowArea(s.half);
    G.uFog.value.y = s.fogY;
    G.uFog.value.z = s.fogZ;
    G.uFog.value.w = s.fogW;
    p.exposure = s.exposure;
    p.u.uAllColour.value = s.all;
    p.steady.free = 1;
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
export const DAY = [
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
    const x1 = this.meta.x1; // the wall to the right
    this.half = 8.3;
    this.mid = (x1 - 5) / 2;
    this.camera = { yaw: 0, pitch: 0.42, dist: 7.4, height: 0.9, fov: 40, stage: true };
    this.bounds = { minX: 1995.6, maxX: 1999.4 + x1, minZ: -3, maxZ: 13, maxY: 7 };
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
    this.walls = ["front", "roof"]; // not there for the lens, but in the looking glass they are
    this.mirror = new Mirror(this, { at: [-4.358, 1.04, 1.71], w: 0.43, h: 1.58, door: this.j.wardrobeL });
    this.bath = foam("bath", 1, true); // the tub is always full
    this.bath.position.set(wx, wy, wz);
    this.duck = item("duck", 0.95);
    this.duckAt = new V3(wx - 0.27, wy + 0.1, wz + 0.15);
    this.group.add(this.bath, this.duck);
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
    L.add("right", x1 - 0.4, 1.8, -0.9, 2.8, "#ffb45e", 0.7);
    L.add("front", 0, 2.6, 2.4, 5.2, "#ffc98a", 0.6);
    L.add("front2", x1 - 1.6, 2.5, 1.6, 4.4, "#ffc98a", 0.55);
    L.add("stairs", 6.5, 3.3, -3.2, 3.4, "#ffdca6", 1);
    L.add("hatch", -0.35, 0.5, 0.75, 3.0, "#ffffff", 2);
    L.add("wardrobe", -4.2, 1.5, 1.42, 2.2, "#ffd9a0", 1.4);
    L.add("tree", -0.9, 1.5, -3.5, 3.4, "#ffc27a", 0.9);
    // Everything that can be set from 0 to 1; the room moves there by itself.
    this.want = { door: 0, rug: 0, hatch: 0, wardrobe: 0, muffins: 1, christmas: 0, bumps: [0, 0, 0], drawers: new Float32Array(24), treasures: 0 };
    this.now = { door: new Spring(0, 60, 11), rug: new Spring(0, 90, 13), hatch: new Spring(0, 70, 12), wardrobe: new Spring(0, 60, 11), muffins: 1, bumps: [0, 1, 2].map(() => new Spring(0, 120, 11)), drawers: Array.from({ length: 24 }, () => new Spring(0, 140, 17)), treasures: Array.from({ length: 12 }, () => new Spring(0, 160, 11)) };
    this.steps = Array.from({ length: this.meta.stairs.n }, () => new Spring(0, 420, 24));
    this.rugWave = new Spring(0, 30, 3.2);
    this.bell = new Spring(0, 90, 2.4);
    this.swing = new Spring(0, 9, 0.35);
    this.cuckooT = -1;
    for (let i = 0; i < 12; i++) this.j[`treasure${i}`].scale.setScalar(0.0001);
    this.show("shaft", false);
    this.show("treasure", false);
  }
  there(name, { y, z }) {
    return name === "roof" ? y < 2.72 : name === "front" ? z < 3.6 : super.there(name);
  }
  look(name) {
    if (name === "rug") return { key: "rug", move: RUG_MOVE, shadow: false, own: (this.uRug ??= { uRug: { value: new THREE.Vector4() }, uBump: { value: new V3() }, uBumpAt: { value: [1, 2, 3].map((i) => new V3(this.meta.spots[`bump${i}`][0] - RUG.x, 0, this.meta.spots[`bump${i}`][2] - RUG.z)) } }) };
    return { shadow: ["_blind", "window", "door", "left", "front_low", "hatch"].includes(name) };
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
    const X = x - this.origin.x,
      Z = z - this.origin.z,
      dx = X - RUG.x,
      dz = Z - RUG.z;
    return this.origin.y + (Z < -2.2 && X > 4.7 ? this.climb(X, Z) : this.want.rug < 0.5 && dx * dx + dz * dz < RUG.r * RUG.r ? 0.025 : 0);
  }
  /** How high the stairs are here. A foot finds the next step a little before it is there: no jolts. */
  climb(X, Z) {
    const { n, x, run, rise, z1, post, low } = this.meta.stairs,
      up = (d) => smooth(-0.1, 0, d);
    let h = 0;
    for (const [x0, xr, zf] of low) h += Z <= z1 ? up(X - x0) : up((1 - Math.hypot(X < post ? (post - X) / (post - x0) : (X - post) / (xr - post), (Z - z1) / (zf - z1))) * 0.45);
    if (Z <= z1) for (let k = 2; k < n; k++) h += up(X - x - k * run);
    return h * rise;
  }
  /** The step somebody stands on, 0 at the bottom; -1: not on the stairs. */
  stepAt(p) {
    const X = p.x - this.origin.x,
      Z = p.z - this.origin.z;
    if (Z > -2.2 || X < 4.7) return -1;
    const k = Math.round(this.climb(X, Z) / this.meta.stairs.rise) - 1;
    return p.y - this.origin.y > (k + 1.6) * this.meta.stairs.rise ? -1 : k;
  }
  /** Stairs are walked, not run. */
  paceAt(x, z) {
    return this.heightAt(x, z) > 0.1 + this.origin.y ? 0.62 : 1;
  }
  /** A step gives way a little under a foot, like the key of a piano. */
  press(k) {
    this.steps[k]?.kick(-9);
  }
  surfaceAt() {
    return "wood";
  }
  light(dt, hour, night) {
    this.cull();
    this.hourNow = hour;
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
    this.lit("stairs", UPSTAIRS, 2.0 + 0.6 * l, STAIRS, 1); // somebody has left the light on up there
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
    glow[12].set(1.1, 0.85, 1.9);
    glow[13].set(0.35, 1.7, 1.35);
    // Lamps for people
    const L = this.lamps;
    L.counter.power = 1.1 * l;
    L.reading.power = 0.9 * l;
    L.right.power = 0.55 * l;
    L.front.power = L.front2.power = 0.35 + 0.35 * l;
    L.stairs.power = 1.3 + 0.4 * l;
    L.fire.power = (0.55 + 0.45 * l) * (0.6 + 0.6 * f);
    L.window.power = 0.75 * skyK * day;
    L.window.col.copy(sky);
    L.hatch.power = 2.2 * clamp(this.now.hatch.x);
    L.hatch.col.copy(this.hue(this.time * 0.05));
    L.wardrobe.power = 1.2 * clamp(this.now.wardrobe.x);
    L.tree.power = xm * (0.4 + 0.5 * l);
    u.uX.value[0].set(-0.35, 0.35, 0.75, 3.4);
    u.uXCol.value[0].copy(L.hatch.col).multiplyScalar(2.4 * clamp(this.now.hatch.x));
    this.engine.focus.set(this.origin.x + this.mid, 0, this.origin.z);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.4;
    p.u.uVignette.value = 0.34;
  }
  hue(t) {
    // The colours of the monsters' world, one after the other
    const q = (((t % 1) + 1) % 1) * SECRET.length,
      i = Math.floor(q);
    return HUE.copy(SECRET[i]).lerp(SECRET[(i + 1) % SECRET.length], smooth(0, 1, q - i));
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin),
      e = this.engine.camera.position,
      { want, now, j } = this;
    // Doll's house: the lid and the front wall are only there when we are inside
    const lens = { x: e.x - this.origin.x, y: e.y - this.origin.y, z: e.z - this.origin.z };
    for (const n of ["roof", "front"]) this.show(n, this.there(n, lens));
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
    this.steps.forEach((s, i) => (j[`step${i}`].position.y = j[`step${i}`].userData.rest.y + clamp(s.step(dt, 0), -1, 0.3) * 0.03));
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
    const wob = this.bath.material.uniforms.uWob.value;
    this.duck.position.copy(this.duckAt).y += 0.004 * Math.sin(time * 1.3) + 0.03 * wob * Math.abs(Math.sin(time * 9));
    this.duck.rotation.set(0.05 * Math.sin(time * 1.1) + 0.25 * wob * Math.sin(time * 11), 0.35 + 0.16 * Math.sin(time * 0.37), 0.05 * Math.sin(time * 0.9) + 0.3 * wob * Math.sin(time * 8));
    this.joints.dirty = true;
    this.lamps.update(dt, l.x, l.y + 0.7, l.z);
    this.joints.update();
  }
}
const HUE = new V3(),
  SECRET = ["#ffc26a", "#ff8fb4", "#a68cff", "#5fd6da"].map((c) => C(c)),
  WINDOW = new V3(-1.1, 1.65, -5.2),
  DOORWAY = new V3(1.12, 1.3, -4.4),
  FLOOR = new V3(-0.6, 0.2, -0.6),
  ABOVE = new V3(0, 4.6, 0.8),
  COUNTER = new V3(2.6, 2.4, -1.4),
  STOVE = new V3(-3.86, 0.6, -2.5),
  HATCH = new V3(-0.35, -1, 0.75),
  WARDROBE = new V3(-4.4, 1.7, 1.42),
  STAIRS = new V3(6.5, 3.9, -3.3),
  UPSTAIRS = C("#ffdca8"),
  TREE_AT = new V3(-1.0, 1.35, -3.7),
  TREE = C("#ffc070");
export const LAMP = C("#ffbd74"),
  FIRE = C("#ff7d34"),
  FLAME = C("#ffb050"),
  FAIRY = ["#ff5a4a", "#ffb53c", "#ffe9a8", "#5fc878", "#5aa8ff"].map((c) => C(c));

// ------------------------------------------------------------------------------------------------
const HOMES = ["muffin", "prut", "sol", "horn", "mos", "boble", "fnug"];
const HOME_COL = [C("#ff9cc0"), C("#ffb060"), C("#ffd24a"), C("#a08cff"), C("#b8e070"), C("#5fe0e0"), C("#bfe2ff")];
const COLD = C("#4fc9c0"),
  VIOLET = C("#7f6fd0"),
  HEARTLIGHT = C("#ff5a24"),
  MOON = C("#a9bcff"),
  JAR = C("#ffb868"),
  DUSK = C("#8d8fe0"),
  LAMPS = ["#ffc4b6", "#ffb468", "#ffce62", "#a99cff", "#ffd884", "#7fe6de", "#cfe6ff"].map((c) => C(c)), // the light of each home
  LANTERNS = ["#ff9cc0", "#ffab58", "#ffdc5a", "#a98cff", "#a6e070", "#66e0dc", "#bfe4ff"].map((c) => C(c));
export class CellarRoom extends Room {
  static files = ["room_cellar"];
  constructor(engine, files, art) {
    super(engine, "cellar", new V3(3000, 0, 0), files, art);
    const { u, origin, meta } = this,
      own = this.uCave;
    this.half = 16;
    this.camera = { yaw: 0, pitch: 0.24, dist: 8.2, height: 1.2, fov: 48, round: true };
    this.bounds = { minX: 2987.6, maxX: 3012.4, minZ: -11, maxZ: 17.5, maxY: 10 };
    this.k = { glow: 1, heart: 1, moon: 1, hall: 1, open: 1, stage: 1, homes: 1 };
    this.cosy = null; // 0..1, null = 1: how cosy it may be; how cosy it is also depends on how many live here
    this.res = Object.fromEntries(HOMES.map((h) => [h, 0]));
    this.res.muffin = 1; // the first one has always lived here
    this.want = { heart: 0.35, open: 0, party: 0, muffin: true, christmas: 0 };
    this.now = { cosy: 0.2, heart: 0.35, open: 0, party: 0, tree: 0, ride: 0 };
    this.on = new Float32Array(7);
    this.seen = new Float32Array(7).fill(-1);
    this.beatT = 0;
    this.beat = 0; // 0..1, the pulse itself: for whoever wants to thump along
    this.warm = new V3();
    u.uGate.value[0].set(-1.5, 1.5, 3.85, 6.85);
    u.uGateZ.value[0].set(-14.4, 1, 1, 1);
    u.uGateZ.value[1].set(-99, 1, 1, 0);
    u.uWin.value.set(0, 5.35, 0, -14.4);
    u.uWinIn.value.set(1.5, 1.5, 1, 0);
    u.uLens.value.set(1.4, 4.2);
    this.uSky = { uOpen: { value: 0 } };
    this.uFlies = { uFlies: { value: new THREE.Vector4() } };
    const S = meta.snow;
    this.uSnow = { uSnowAt: { value: new THREE.Vector4(S[0], 0.1, S[1], 2.7) }, uSnowK: { value: new THREE.Vector2(4.4, 0) } };
    this.uWakeU = { uWakeAt: { value: new THREE.Vector4() }, uWakeCol: { value: new V3() } };
    this.uShake = { uShake: { value: new THREE.Vector4(0, 0, 99, 1) } };
    this.halos = makeHalos(u, meta.halos, 0.13);
    this.candles = makeHalos(u, meta.xmasHalos, 0.15);
    this.candles.visible = false;
    this.wake = CAVE.makeWake(u, this.uWakeU);
    this.fall = CAVE.makeFall(u, this.uShake);
    this.snow = CAVE.makeSnow(u, this.uSnow);
    this.wake.visible = this.fall.visible = this.snow.visible = false;
    this.group.add(this.halos, this.candles, CAVE.makeNight(u, [0, 5.35, -15.9], 1.55), CAVE.makeThreads(u, meta.threads), CAVE.makeFlies(u, this.uFlies), this.wake, this.fall, this.snow, makeBeams(u, [16]), makeDust(u, engine.q.shafts ? 150 : 70, [-3.5, 3.5, 0.1, 6.5, -13, 4]), CAVE.makeDome(u, this.uSky), CAVE.makeShaft(u, this.uSky, [6.45, 9.08], 9.2), makeBlind(5.35, -14.5, 1.5));
    this.group.updateMatrixWorld(true);
    this.slide = new THREE.CatmullRomCurve3(meta.slide.map((p) => new V3(...p).add(origin)), false, "centripetal");
    // Seven homes: where their waves start, what pops up, what swings
    this.homes = HOMES.map((id, i) => {
      const H = meta.homes[id],
        c = Math.cos(H.yaw),
        n = Math.sin(H.yaw);
      own.uHome.value[i].set(H.x, H.z, 0, 0);
      own.uHomeCol.value[i].copy(HOME_COL[i]);
      for (const [k, x, y, z, r] of H.sheets) own.uSheetAt.value[k].set(x, y, z, r);
      return { id, i, sheets: H.sheets.map((q) => q[0]), pops: H.pops.filter((q) => q[1] >= 0).map(([name, at]) => ({ o: this.j[name], at })), centre: new V3(H.x, 2.2, H.z), x: new V3(c, 0, -n), z: new V3(n, 0, c), lamp: null };
    });
    const L = this.lamps,
      lamp = (i, x, y, z, reach, weight = 1) => {
        const h = this.homes[i],
          p = h.centre;
        h.lamp = L.add(`home${i}`, p.x + h.x.x * x + h.z.x * z, y + (i === 3 ? 2.55 : 0), p.z + h.x.z * x + h.z.z * z, reach, "#ffffff", weight);
        h.lamp.col.copy(LAMPS[i]);
      };
    L.add("moon", 0, 4.6, -11.5, 7, "#a9bcff", 0.7);
    L.add("heart", 0, 1.2, -10.4, 5, "#ff6a30", 0.8);
    L.add("tower", 5.6, 2.6, 7.6, 6, "#ffd9a0", 0.9);
    L.add("stage", 0, 2.6, -5.6, 4.6, "#ffd2a0", 1);
    L.add("lamp", -4.1, 1.9, 4.7, 5, "#ffc67a", 1);
    L.add("wheel", 0, 4.6, 1.2, 7.5, "#ffcf96", 0.8);
    L.add("ride", 9, 3, 5, 3.6, "#ffd9a0", 1.6);
    lamp(0, 0.4, 2.3, 0.9, 5);
    lamp(1, 0.9, 2.2, 0.6, 5);
    lamp(2, 0.2, 2.9, 0.6, 6);
    lamp(3, 1.7, 3.3, 2.2, 7);
    lamp(4, 0.4, 2.2, 0.9, 5);
    lamp(5, -0.6, 1.6, 0.9, 5);
    lamp(6, 0.6, 2.4, 1.0, 5.5);
    this.muffin(true);
  }
  there(name, { x, z }) {
    return name === "front" ? z < 2 || x * x + z * z < 150 : super.there(name);
  }
  /** Loads what only this room needs. */
  async ready() {
    const t = await picture(`${this.base}tex/mosaic.webp`).catch(() => null);
    if (t) this.uCave.uMosaic.value = t;
  }
  look(name) {
    const own = (this.uCave ??= CAVE.cellarUniforms(blank())),
      base = { head: CAVE.HEAD, after: CAVE.SPARKLE, own, shadow: false };
    if (name === "floor") return { ...base, key: "floor", detail: CAVE.FLOOR + CAVE.DUST };
    if (name === "heart") return { ...base, key: "heart", detail: CAVE.HEART, after: "" };
    if (name === "water") return { ...base, key: "water", head: CAVE.HEAD + CAVE.SWELL, detail: CAVE.WATER, after: "" };
    if (name === "sheets") return { ...base, key: "sheets", head: CAVE.HEAD + "varying vec2 vFly;", detail: CAVE.LINEN, after: "", move: CAVE.FLY, culled: false };
    return { ...base, key: "cave", detail: CAVE.MELT + CAVE.ROCK + CAVE.DUST, shadow: name === "horn" };
  }
  enter() {
    this.camera.yaw = 0;
    this.camera.height = 1.2;
    return super.enter();
  }
  /** How far a monster has moved in: 0 dust and sheets, 1 home. May be moved back and forth. */
  resident(id, t = 1) {
    if (this.playing?.id === id) this.playing = null;
    this.res[id] = clamp(+t);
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
  christmas(on) {
    this.want.christmas = +on;
    this.december();
  }
  december() {
    const on = !!this.want.christmas;
    if (on && !this.chunks.xmas && !this.packing) this.packing = fetchRoom(`${this.base}models/room_cellar_xmas.mdl`).then((f) => (f.chunks.forEach((c) => this.addChunk(c)), this.december()));
    this.show("xmas", on);
    this.candles.visible = on;
  }
  light(dt, hour, night) {
    this.chunks.roof.loose = this.now.open > 0;
    this.cull();
    const { u, now, k, want } = this,
      own = this.uCave,
      t = this.time;
    if (this.playing) {
      const p = this.playing;
      p.t = Math.min(1, p.t + dt / p.seconds);
      this.res[p.id] = p.t;
      if (p.t >= 1) this.playing = null;
    }
    let n = 0;
    for (const h of HOMES) n += smooth(0.3, 0.9, this.res[h]);
    const c = (now.cosy = damp(now.cosy, (this.cosy ?? 1) * lerp(0.22, 1, clamp((n - 1) / 6)), 2.5, dt)),
      open = (now.open = Math.abs(now.open - want.open) < 0.002 ? want.open : damp(now.open, want.open, 5, dt)),
      party = (now.party = damp(now.party, want.party, 3, dt)),
      full = smooth(4, 7, n),
      flick = 0.86 + 0.09 * Math.sin(t * 8.3) + 0.05 * Math.sin(t * 17.1 + 2);
    // The heart: two soft thumps, then rest
    now.heart = damp(now.heart, want.heart, 2, dt);
    this.beatT = (this.beatT + dt / lerp(1.9, 1.15, clamp(now.heart))) % 1;
    const thump = (at, w) => Math.exp(-(((this.beatT - at) / w) ** 2)),
      beat = (this.beat = thump(0.1, 0.045) + 0.7 * thump(0.27, 0.06)),
      H = 0.35 + 0.65 * now.heart;
    own.uPulse.value.set(0.2 + 0.25 * H, 1.2 * H, this.beatT * 12, 0);
    // The key light is the moon, through the round window
    G.uSunDir.value.set(0.06, 0.42, -0.9).normalize();
    const mk = lerp(1.6, 1.2, c) * k.moon;
    G.uSunCol.value.setRGB(MOON.x * mk, MOON.y * mk, MOON.z * mk);
    const w = this.warm.copy(COLD).multiplyScalar(lerp(0.34, 0.2, c)).addScaledVector(VIOLET, lerp(0.42, 0.4, c)).addScaledVector(JAR, 0.14 * c);
    this.lit("glow", w, k.glow * lerp(5.2, 3.0, smooth(0.15, 0.9, c)), CROWN, 0.5);
    this.lit("heart", HEARTLIGHT, k.heart * H * (0.55 + 0.75 * beat), HEART_AT, 1);
    this.lit("moon", MOON, k.moon * lerp(0.7, 0.5, c), MOON_AT, 1);
    this.lit("hall", JAR, k.hall * (0.05 + 2.6 * c) * flick, CROWN, 0.6);
    this.lit("open", DUSK, k.open * open * 1.2, CROWN, 0.8);
    this.lit("stage", LANTERNS[1], k.stage * (0.1 * c + 0.7 * full + party * (0.5 + 0.3 * Math.sin(t * 4))), STAGE_AT, 1);
    this.lit("lamp", JAR, 2.6 * flick, LAMP_AT, 1);
    this.lit("tower", JAR, lerp(1.7, 2.0, c), TOWER_AT, 0.8);
    for (let i = 0; i < 7; i++) this.home(i);
    this.lit("fnugwarm", LAMP, 1.7 * this.on[6] * k.homes * flick, this.homes[6].centre, 0.9);
    this.ambient(this.local.x, this.local.z, 0.9, 0.7);
    G.uSkyCol.value.r += 0.03 + 0.03 * c;
    G.uSkyCol.value.g += 0.035 + 0.02 * c;
    G.uSkyCol.value.b += 0.06;
    G.uCloudShade.value = 0;
    G.uNight.value = lerp(0.6, 0.2, c);
    G.uFog.value.set(0.01, 0.02, 0, 0.55);
    G.uFogCol.value.setRGB(w.x * 0.24 + 0.004, w.y * 0.24 + 0.006, w.z * 0.28 + 0.012);
    G.uFogSunCol.value.setRGB(w.x * 0.24 + 0.03, w.y * 0.24 + 0.035, w.z * 0.28 + 0.07);
    u.uEnvMid.value.copy(w).multiplyScalar(0.5);
    u.uEnvUp.value.copy(w).multiplyScalar(0.35);
    u.uEnvDown.value.copy(w).multiplyScalar(0.22);
    u.uWinCol.value.copy(MOON).multiplyScalar(1.4);
    u.uGateCol.value[0].set(MOON.x, MOON.y, MOON.z, 0.02);
    u.uGateSoft.value = 0.5;
    own.uDull.value = lerp(0.55, 0, smooth(0.02, 0.7, c));
    this.uSky.uOpen.value = open;
    this.uFlies.uFlies.value.x = 0.08 + 0.92 * c;
    const g = u.uGlows.value,
      dance = (i) => 1 + party * 0.9 * Math.sin(t * 5.2 + i * 1.7);
    g[0].copy(JAR).multiplyScalar(0.05 + 2.9 * c * flick);
    g[1].copy(HEARTLIGHT).multiplyScalar((0.25 + beat) * H);
    // Doll's house: what stands along the front wall is only there while the lens is inside
    const e = this.engine.camera.position,
      inside = this.there("front", { x: e.x - this.origin.x, z: e.z - this.origin.z });
    this.show("front", inside);
    g[2].copy(g[0]).multiplyScalar(inside ? 1 : 0);
    g[3].copy(FLAME).multiplyScalar((1.7 + 1.1 * flick) * smooth(0.02, 0.2, c));
    for (let i = 0; i < 7; i++) {
      const r = this.on[i];
      g[4 + i].copy(LAMPS[i]).multiplyScalar(2.3 * r);
      g[16 + i].copy(LANTERNS[i]).multiplyScalar((0.05 + 1.35 * r) * dance(i));
    }
    g[11].copy(COLD).multiplyScalar(lerp(1.5, 1, c));
    g[12].copy(VIOLET).multiplyScalar(lerp(0.25, 0.9, c) * (1 + 0.2 * Math.sin(t * 0.8)));
    g[13].set(0.35, 1.5, 1.2).multiplyScalar(0.35 + 0.65 * c);
    g[14].copy(FIRE).multiplyScalar(2.2 * flick * this.on[1]);
    g[15].copy(LAMP).multiplyScalar(2.6 * this.on[6] * flick);
    g[23].copy(JAR).multiplyScalar(1.5 * flick);
    g[29].copy(JAR).multiplyScalar(2.6 * flick);
    g[31].copy(FAIRY[2]).multiplyScalar(2.6 * this.on[3]);
    g[30].copy(g[0]).multiplyScalar(clamp(1 - 2 * open));
    for (let i = 0; i < 5; i++) g[24 + i].copy(FAIRY[i]).multiplyScalar(2.6 * smooth(0.24, 0.6, c) * (1 + party * Math.sin(t * 6 + i)));
    const L = this.lamps;
    L.moon.power = 0.9;
    L.heart.power = (0.5 + 0.6 * beat) * H;
    L.tower.power = 0.7;
    L.stage.power = 0.12 * c + 0.6 * full + 0.5 * party;
    L.lamp.power = 0.85 * flick;
    L.wheel.power = 0.9 * c * flick;
    for (const h of this.homes) h.lamp.power = 0.9 * this.on[h.i];
    // December: the big tree has a light of its own
    now.tree = damp(now.tree, want.christmas, 3, dt);
    const T = this.meta.tree;
    u.uX.value[0].set(T[0], T[1], T[2] + 0.9, 6);
    u.uXCol.value[0].copy(JAR).multiplyScalar(1.6 * now.tree * flick);
    this.engine.focus.set(this.origin.x, 0, this.origin.z - 3);
    const p = this.engine.post;
    p.exposure = lerp(1.22, 1.0, c);
    p.u.uBloom.value = 0.42;
    p.u.uVignette.value = 0.38;
  }
  /** Everything about one home that only depends on how far it has come. */
  home(i) {
    const h = this.homes[i],
      t = this.res[h.id],
      own = this.uCave,
      wob = t > 0.25 && t < 0.5 ? 0.55 + 0.45 * Math.sin(this.time * 37 + i) * Math.sin(this.time * 23) : 1,
      on = (this.on[i] = smooth(0.24, 0.56, t) * wob);
    this.lit(h.id, LAMPS[i], POWER[i] * on * this.k.homes, h.centre, 0.9);
    const w = own.uHome.value[i];
    w.z = smooth(0.16, 0.8, t) * 7.5;
    w.w = smooth(0.16, 0.3, t) * (1 - smooth(0.6, 0.8, t));
    own.uSeg.value[i] = smooth(0.45, 0.95, t);
    own.uFlash.value[i] = t > 0.5 && t < 1 ? (t - 0.5) * 2 : 0;
    if (t > 0 && t < 1) {
      this.uWakeU.uWakeAt.value.set(w.x, w.y, t, i === 3 ? 3.55 : 1); // the last number: 1 + height of the floor
      this.uWakeU.uWakeCol.value.copy(HOME_COL[i]);
      this.waking = true;
    }
    if (t === this.seen[i]) return;
    this.seen[i] = t;
    h.sheets.forEach((k, j) => (own.uFly.value[k] = clamp((t - 0.02 - 0.06 * j) / 0.44)));
    for (const { o, at } of h.pops) {
      const q = clamp((t - at) / 0.15);
      o.scale.setScalar(q <= 0 ? 0.0001 : ease.outBack(q));
    }
    this.joints.dirty = true;
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin),
      { j, uCave: own } = this,
      cam = this.engine.camera;
    this.uShake.uShake.value.z += dt;
    this.fall.visible = this.uShake.uShake.value.z < 5;
    this.wake.visible = !!this.waking;
    this.waking = false;
    this.snow.visible = this.on[6] > 0.02;
    this.uSnow.uSnowK.value.y = this.on[6];
    // Sheets that have all flown away need not be drawn
    let old = false;
    for (const h of HOMES) if (this.res[h] < 0.75) old = true;
    this.show("sheets", old);
    // What stands between the lens and the hero melts, but only while the camera is following
    cam.getWorldDirection(DIR);
    TO.copy(this.focus).sub(cam.position);
    TO.y += 0.6;
    own.uSee.value.set(this.focus.x, this.focus.y + 0.7, this.focus.z, 1.5 * smooth(0.93, 0.985, DIR.dot(TO.normalize())));
    // The picture turns a little towards the home the hero is near, as if the cave were a fan. By the open front it turns
    // the other way: into the cave, and not into the dark beside it.
    this.camera.yaw = -0.42 * clamp(Math.atan2(l.x, -l.z), -1.7, 1.7) * smooth(3.5, 8, Math.hypot(l.x, l.z)) * smooth(7, 2.5, l.z) + clamp(l.x * 0.075, -0.55, 0.55) * smooth(3.5, 8, l.z);
    this.camera.height = 1.2 + 0.85 * smooth(4, 9, l.z); // more cave, less floor in front
    // The lid
    const o = this.now.open;
    if (o !== this.opened) {
      this.opened = o;
      this.meta.lids.forEach((a, i) => {
        const b = j[`lid${i}`],
          q = clamp(o * 1.35 - 0.35 * ((i * 0.618) % 1)),
          e = ease.inOut(q);
        b.quaternion.setFromAxisAngle(AXIS.set(Math.cos(a), 0, Math.sin(a)), -1.95 * e);
        b.position.copy(b.userData.rest);
        b.position.x += Math.sin(a) * 2.2 * e;
        b.position.z -= Math.cos(a) * 2.2 * e;
        b.position.y += 0.6 * Math.sin(q * Math.PI);
      });
      this.show("roof", o < 0.995);
      j.wheel.position.y = j.wheel.userData.rest.y + 7 * ease.inOut(clamp(o * 1.6));
      j.wheel.scale.setScalar(o > 0.9 ? 0.0001 : 1);
    }
    // Down the slide a warm light keeps the child company
    const T = this.meta.tower,
      ride = (this.now.ride = damp(this.now.ride, l.y > 0.3 && Math.hypot(l.x - T[0], l.z - T[1]) < 4.2 ? 1 : 0, 5, dt)),
      R = this.lamps.ride,
      x = 2.6 - l.x,
      z = 2.1 - l.z,
      far = 1.1 / (Math.hypot(x, z) + 0.01);
    R.pos.set(l.x + x * far, l.y + 1.25, l.z + z * far);
    R.power = 1.1 * ride;
    this.u.uX.value[1].set(R.pos.x, R.pos.y, R.pos.z, 3.4);
    this.u.uXCol.value[1].copy(R.col).multiplyScalar(1.5 * ride);
    this.idle(time);
    this.lamps.update(dt, l.x, l.y + 0.8, l.z);
    this.joints.dirty = true;
    this.joints.update();
  }
  /** Small movements that make the homes live. */
  idle(t) {
    const { j, homes: h, on, now } = this,
      p = now.party;
    if (on[2] > 0) {
      j.sol_hammock.quaternion.setFromAxisAngle(h[2].x, 0.13 * Math.sin(t * 1.25) * on[2]);
      j.sol_sun.quaternion.setFromAxisAngle(h[2].z, 0.10 * Math.sin(t * 0.5));
      j.sol_sun.scale.setScalar(1 + 0.02 * Math.sin(t * 2.1) + 0.05 * p * Math.sin(t * 5.2));
    }
    if (on[1] > 0) j.prut_gramophone.quaternion.setFromAxisAngle(h[1].z, 0.02 * Math.sin(t * 9) * on[1]);
    j.horn_moon.quaternion.setFromAxisAngle(UP, 0.12 * Math.sin(t * 0.6));
    if (on[5] > 0) {
      j.boble_clam.quaternion.setFromAxisAngle(AXIS.copy(h[5].x).multiplyScalar(Math.cos(0.663)).addScaledVector(h[5].z, -Math.sin(0.663)), 0.09 * Math.sin(t * 0.8));
      j.boble_duck.position.y = j.boble_duck.userData.rest.y + 0.018 * Math.sin(t * 1.7);
      j.boble_duck.quaternion.setFromAxisAngle(UP, 0.5 * Math.sin(t * 0.23));
      j.boble_duck2.position.y = j.boble_duck2.userData.rest.y + 0.014 * Math.sin(t * 2.0 + 1);
      j.boble_duck2.quaternion.setFromAxisAngle(UP, 0.7 * Math.sin(t * 0.19 + 2));
    }
    for (let i = 0; i < 7; i++) j[LANTERN[i]].quaternion.setFromAxisAngle(AXIS.set(0.4, 0, 1).normalize(), (0.05 + 0.16 * p) * Math.sin(t * (1.1 + 0.07 * i + 1.6 * p) + i * 1.3));
    j.wheel.quaternion.setFromAxisAngle(UP, 0.05 * Math.sin(t * 0.21));
  }
  /** How high the floor is here; y (current height) decides between the balcony and what lies under it. */
  heightAt(X, Z, Y = 0) {
    const x = X - this.origin.x,
      z = Z - this.origin.z,
      M = this.meta,
      top = Y - this.origin.y + 0.62;
    let h = 0;
    const d = this.streamDistance(x, z),
      pool = Math.hypot(x - M.pool[0], z - M.pool[1]);
    if (pool < M.pool[2]) h = 0.1; // paddling
    else h -= 0.34 * smooth(0.66, 0.28, d);
    const S = M.stage;
    if (Math.hypot(x - S[0], z - S[1]) < S[2] + 0.04) h = Math.max(h, S[3]);
    for (const k of MOUNDS) {
      const m = M[k.id];
      h = Math.max(h, k.h * smooth(m[2], m[2] - 0.8, Math.hypot(x - m[0], z - m[1])));
    }
    const B = M.bridge,
      bx = Math.abs(x - B[0]) / B[2];
    if (bx < 1.02 && Math.abs(z - B[1]) < B[3] + 0.05) h = Math.max(h, 0.05 + B[4] * (1 - Math.min(1, bx * bx)));
    if (top > 0.4 && z < -5.2 && x < -1.5 && x > -4) {
      // the stairs: height runs evenly from step to step
      let best = 0.72,
        y = 0;
      const T = M.stairs;
      for (let i = 0; i < T.length - 1; i++) {
        const a = T[i],
          b = T[i + 1],
          ux = b[0] - a[0],
          uz = b[1] - a[1],
          q = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)),
          e = Math.hypot(x - a[0] - ux * q, z - a[1] - uz * q);
        if (e < best) (best = e), (y = lerp(a[2], b[2], q));
      }
      if (best < 0.7 && y < top) h = Math.max(h, y);
    }
    if (top > 2.4 && inside(M.balcony, x, z)) h = Math.max(h, 2.56);
    if (top > 7 && Math.hypot(x - M.landing[0], z - M.landing[1]) < M.landing[2]) h = M.landing[3]; // where the slide begins
    return h + this.origin.y;
  }
  streamDistance(x, z) {
    const P = this.meta.stream;
    let best = 99;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i],
        b = P[i + 1],
        ux = b[0] - a[0],
        uz = b[1] - a[1],
        q = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1));
      best = Math.min(best, Math.hypot(x - a[0] - ux * q, z - a[1] - uz * q));
    }
    return best;
  }
  surfaceAt(X, Z, Y = 0) {
    const x = X - this.origin.x,
      z = Z - this.origin.z,
      M = this.meta,
      B = M.bridge;
    if (Math.abs(x - B[0]) < B[2] && Math.abs(z - B[1]) < B[3] + 0.05 && Y > this.origin.y - 0.1) return "wood";
    if (Math.hypot(x - M.stage[0], z - M.stage[1]) < M.stage[2]) return "wood";
    if (Math.hypot(x - M.pool[0], z - M.pool[1]) < M.pool[2] || this.streamDistance(x, z) < 0.5) return "water";
    for (const k of MOUNDS) if (Math.hypot(x - M[k.id][0], z - M[k.id][1]) < M[k.id][2] - 0.3) return k.kind;
    return "stone";
  }
}
const inside = (P, x, z) => {
  let c = false;
  for (let i = 0, k = P.length - 1; i < P.length; k = i++) if (P[i][1] > z !== P[k][1] > z && x < ((P[k][0] - P[i][0]) * (z - P[i][1])) / (P[k][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};
/** A wall with a round hole that only the shadow map sees: the moon comes in through the skylight and nowhere else. */
function makeBlind(y, z, r) {
  const s = new THREE.Shape([new THREE.Vector2(-40, -20), new THREE.Vector2(40, -20), new THREE.Vector2(40, 45), new THREE.Vector2(-40, 45)]);
  s.holes.push(new THREE.Path().absarc(0, y, r, 0, Math.PI * 2, true));
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }),
    m = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), mat);
  m.position.z = z;
  m.layers.set(2);
  m.castShadow = true;
  m.frustumCulled = false;
  m.customDepthMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "void main(){ gl_FragColor = vec4(1.0); }" });
  return m;
}
const POWER = [2.0, 2.2, 2.1, 2.2, 2.6, 2.1, 1.6], // how strong the lamps of each home are
  AXIS = new V3(),
  DIR = new V3(),
  TO = new V3(),
  UP = new V3(0, 1, 0),
  LANTERN = [0, 1, 2, 3, 4, 5, 6].map((i) => `lantern${i}`),
  MOUNDS = [
    { id: "sand", kind: "sand", h: 0.16 },
    { id: "snow", kind: "snow", h: 0.18 },
    { id: "moss", kind: "grass", h: 0.1 },
  ],
  CROWN = new V3(0, 7.5, 0),
  HEART_AT = new V3(0, 1, -11.5),
  MOON_AT = new V3(0, 5.4, -14),
  STAGE_AT = new V3(0, 3, -6),
  LAMP_AT = new V3(-4.3, 1.4, 4.2),
  TOWER_AT = new V3(7.2, 9, 5.8);
