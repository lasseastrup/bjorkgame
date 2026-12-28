// Buildings, landmarks and all the things lying about: loading, placing, moving parts,
// colliders and named spots.
//
//   const mill = await prop("windmill", engine);
//   mill.place(x, y, z, yaw, scale).add(scene);
//   mill.j.sails.rotation.z += dt; mill.dirty();     moving a joint by hand
//   mill.update(dt);                                 its own small life; free when nothing moves
//   mill.solids      world-space colliders: {x,z,r,y0,y1} or {x,z,hx,hz,yaw,y0,y1}, some with an id
//   mill.spot("door")  world-space THREE.Vector3 with .yaw (follows moving joints)
//   mill.lit = 0..1 | null    windows and lamps; null means "by themselves when it gets dark"
//   mill.lamp(i, colour, amount)   one numbered lamp (amount null: automatic)
//   mill.accent = "#e0736f"        tint of the parts made to be tinted
//   mill.hint = 0..1               a warm pulse that says "touch me"
//
// Many copies of the same thing in one draw call:
//   const fence = await props("fence", engine, [{ x, y, z, yaw, scale, tint }, ...]);
//   fence.add(scene); fence.solids; fence.set(i, { tint: "#e0736f" }); fence.spots("lamp");
import * as THREE from "three";
import { loadModel } from "../actors/rig.js";
import { propMaterials, LAMPS } from "../render/prop.js";
import { G, HILL_R, WORLD_SIZE } from "../render/globals.js";
import { clamp, smooth } from "../core/math.js";
import { PROPS } from "./proplife.js";
import { rawHeight, waterLevelAt } from "./map.js";

export { PROPS };
export { PROP_SHARED } from "../render/prop.js";

const HIDDEN_GROUPS = new Set(["base", "near", "far", "glass"]);
const v1 = new THREE.Vector3(),
  m1 = new THREE.Matrix4(),
  m2 = new THREE.Matrix4(),
  q1 = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0);

/** Size of the model in its own space, worked out once. */
function measure(data) {
  if (data.bounds) return data.bounds;
  const p = data.geometry.attributes.position.array,
    k = data.scale / 65535,
    box = new THREE.Box3();
  for (let i = 0; i < p.length; i += 4) box.expandByPoint(v1.set(data.lo[0] + p[i] * k, data.lo[1] + p[i + 1] * k, data.lo[2] + p[i + 2] * k));
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  return (data.bounds = { box, centre: sphere.center, radius: sphere.radius });
}

/** No grass through a blanket or a cave floor: circles [x, z, r] in the prop's own space (def.mow). */
function mow(matrix, scale, circles) {
  const tex = G.uSplatB.value,
    { data, width: n } = tex?.image ?? {};
  if (!data) return;
  const cell = WORLD_SIZE / n;
  for (const [x, z, r] of circles) {
    v1.set(x, 0, z).applyMatrix4(matrix);
    const R = r * scale + cell * 0.5,
      cx = (v1.x / WORLD_SIZE + 0.5) * n - 0.5,
      cz = (v1.z / WORLD_SIZE + 0.5) * n - 0.5,
      w = Math.ceil(R / cell);
    for (let j = Math.max(0, Math.round(cz) - w); j <= Math.min(n - 1, Math.round(cz) + w); j++)
      for (let i = Math.max(0, Math.round(cx) - w); i <= Math.min(n - 1, Math.round(cx) + w); i++) {
        const keep = smooth(R * 0.8, R + cell * 0.5, Math.hypot(i - cx, j - cz) * cell),
          k = (j * n + i) * 4;
        data[k] *= keep; // density
        data[k + 3] *= keep; // tall ones
      }
  }
  tex.needsUpdate = true;
}

/** What a single prop and a set of copies have in common: joints, meshes, light and visibility. */
class Base {
  constructor(data, engine, opts, def, instanced) {
    this.data = data;
    this.engine = engine;
    this.opts = opts;
    this.def = def;
    this.name = opts.name ?? data.name;
    this.meta = data.meta ?? {};
    this.t = Math.random() * 50;
    this.tick = 0;
    this.root = new THREE.Object3D();
    this.root.name = this.name;
    this.j = {};
    this.list = data.joints.map(([name, parent, pos]) => {
      const o = new THREE.Object3D();
      o.name = name;
      const p = parent ? data.joints.find((k) => k[0] === parent)[2] : [0, 0, 0];
      o.position.set(pos[0] - p[0], pos[1] - p[1], pos[2] - p[2]);
      o.userData.rest = o.position.clone();
      o.userData.bind = new THREE.Vector3(...pos);
      (parent ? this.j[parent] : this.root).add(o);
      this.j[name] = o;
      return o;
    });
    const b = measure(data);
    this.size = b.radius;
    this.mats = propMaterials(data, { ...def.material, ...opts, instanced });
    this.u = this.mats.u;
    this.group = new THREE.Group();
    this.group.name = this.name;
    this.group.matrixAutoUpdate = false;
    this.sphere = new THREE.Sphere(b.centre.clone(), b.radius);
    this.margin = opts.margin ?? def.margin ?? 1.08; // room for swinging parts
    const lod = engine?.q?.lod ?? 1;
    this.nearReach = (opts.nearReach ?? def.nearReach ?? 16 + 7.5 * b.radius) / lod;
    this.reach = (opts.reach ?? def.reach ?? 30 + 60 * b.radius) / lod;
  }
  build(geometry) {
    const { data, opts, def } = this,
      far = opts.farShadow ?? def.farShadow ?? this.size > 1.6,
      want = new Set(["base", "near", "far", "glass", ...(opts.groups ?? (typeof def.groups === "function" ? def.groups(opts) : def.groups) ?? [])]);
    this.meshes = {};
    for (const name of Object.keys(data.groups)) {
      if (!want.has(name)) continue;
      const list = (this.meshes[name] = []),
        g = geometry(name);
      if (!g) continue;
      const add = (mat, order, layer) => {
        const m = new THREE.Mesh(g, mat),
          self = this;
        // While the hill rides on the giant, its props are somewhere else than their colliders.
        Object.defineProperty(m, "frustumCulled", { get: () => !(G.uHillOn.value && self.onHill), set() {} });
        m.matrixAutoUpdate = false;
        m.renderOrder = order;
        if (layer !== undefined) {
          m.layers.set(layer);
          m.castShadow = true;
          m.customDepthMaterial = this.mats.depth;
        }
        this.group.add(m);
        list.push(m);
        return m;
      };
      if (name === "glass") {
        add((this.glassMat ??= this.mats.glass()), 62);
        continue;
      }
      add(this.mats.main, opts.order ?? 3);
      if (name === "near" || name === "far") continue;
      if (opts.shadow !== false && def.shadow !== false) {
        add(this.mats.main, 3, 2);
        if (far) add(this.mats.main, 3, 1);
        this.farCaster ||= far;
      }
    }
    if (this.meshes.far) this.meshes.far.forEach((m) => (m.visible = false));
  }
  setBones() {
    const a = this.u.uBones.value;
    this.list.forEach((o, i) => {
      const e = o.matrixWorld.elements,
        b = o.userData.bind,
        k = i * 12;
      for (let r = 0; r < 3; r++) {
        a[k + r * 4] = e[r];
        a[k + r * 4 + 1] = e[4 + r];
        a[k + r * 4 + 2] = e[8 + r];
        a[k + r * 4 + 3] = e[12 + r] - (e[r] * b.x + e[4 + r] * b.y + e[8 + r] * b.z);
      }
    });
    if (Number.isNaN(a[0])) a.fill(0);
  }
  /** Put it into the scene (or any other parent). */
  add(parent) {
    (parent ?? this.engine.scene).add(this.group);
    if (this.def.mow && !this.mown && !this.opts.inside && this.opts.mow !== false) {
      this.mown = true; // once, where it first stands
      mow(this.root.matrixWorld, this.root.scale.x, this.def.mow);
    }
    this.far();
    return this;
  }
  remove() {
    this.group.removeFromParent();
    this.far();
    return this;
  }
  /** The shadows in the distance are only drawn now and then: ask for new ones. */
  far() {
    if (this.farCaster && this.engine) this.engine.farDirty = true;
  }
  /**
   * A property that something follows softly, like a spring:
   *   p.drive("open", 0, { k: 40, c: 9 }, (v) => (p.j.door.rotation.y = v * 1.7));
   * then p.open = 1 opens it, p.openNow tells how far it is, p.openNow = 1 skips the way there.
   */
  drive(key, value, { k = 60, c = 12, min = 0, max = 1 } = {}, apply) {
    const d = { target: value, v: value, s: 0, k, c, apply, live: false };
    (this.drives ??= []).push(d);
    Object.defineProperty(this, key, { get: () => d.target, set: (x) => { x = clamp(+x, min, max); if (x !== d.target) (d.target = x), (d.live = true); }, configurable: true });
    Object.defineProperty(this, `${key}Now`, { get: () => d.v, set: (x) => { d.v = d.target = x; d.s = 0; d.live = false; apply(x, 0); this.dirty(); }, configurable: true });
    apply(value, 0);
    return d;
  }
  /** One step of everything that moves by itself. True when joints have moved. */
  live(dt) {
    let moved = false;
    for (const d of this.drives ?? []) {
      if (!d.live) continue;
      moved = true;
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 60) {
        const h = Math.min(left, 1 / 60);
        d.s += ((d.target - d.v) * d.k - d.s * d.c) * h;
        d.v += d.s * h;
      }
      if (Math.abs(d.target - d.v) < 1e-3 && Math.abs(d.s) < 1e-2) {
        d.v = d.target;
        d.s = 0;
        d.live = false;
      }
      d.apply(d.v, d.s);
    }
    return !!this.def.update?.(this, dt, this.t) || moved;
  }
  /** The highest part of the model over this place in the world, or null: somewhere for a bird to sit. */
  top(x, z) {
    if (!this.items) return this.topOf(x, z, this.root.matrixWorld);
    let best = null;
    for (const o of this.items) {
      if (o.hidden || Math.hypot(o.x - x, o.z - z) > this.size * (o.scale ?? 1) * 2) continue;
      const m = m2.compose(new THREE.Vector3(o.x, o.y, o.z), q1.setFromAxisAngle(UP, o.yaw ?? 0), new THREE.Vector3().setScalar(o.scale ?? 1)),
        y = this.topOf(x, z, m);
      if (y === null) continue;
      const along = ((x - o.x) * Math.cos(o.yaw ?? 0) - (z - o.z) * Math.sin(o.yaw ?? 0)) * (o.slope ?? 0); // pieces that lean with the ground
      if (best === null || y + along > best) best = y + along;
    }
    return best;
  }
  topOf(x, z, matrix) {
    const { geometry: g, lo, scale } = this.data,
      p = g.attributes.position.array,
      ix = g.index.array,
      k = scale / 65535;
    v1.set(x, 0, z).applyMatrix4(m1.copy(matrix).invert());
    const X = (v1.x - lo[0]) / k,
      Z = (v1.z - lo[2]) / k;
    let best = null;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 4,
        b = ix[i + 1] * 4,
        c = ix[i + 2] * 4;
      const d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
      if (!d) continue;
      const u = ((p[b + 2] - p[c + 2]) * (X - p[c]) + (p[c] - p[b]) * (Z - p[c + 2])) / d,
        v = ((p[c + 2] - p[a + 2]) * (X - p[c]) + (p[a] - p[c]) * (Z - p[c + 2])) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1];
      if (best === null || y > best) best = y;
    }
    return best === null ? null : v1.set(0, lo[1] + best * k, 0).applyMatrix4(matrix).y;
  }
  /** Colliders with this id on or off: a door that stands open is no wall. */
  bar(id, on) {
    (this.barred ??= {})[id] = on;
    for (const s of this.solids) if (s.id === id) s.off = !on;
    return this;
  }
  /** For good: frees the materials. The model itself stays in the cache. */
  dispose() {
    this.remove();
    this.mats.main.dispose();
    this.mats.depth.dispose();
    this.glassMat?.dispose();
  }
  set shown(v) {
    if (this.hidden === !v) return;
    this.hidden = !v;
    this.group.visible = v && !this.tooFar;
    this.far();
  }
  get shown() {
    return !this.hidden;
  }
  /** Leave out what nobody can see from here. */
  detail(distance) {
    this.distance = distance;
    const far = distance > this.reach;
    if (far !== !!this.tooFar) {
      this.tooFar = far;
      this.group.visible = !far && !this.hidden;
    }
    const near = distance < this.nearReach * (this.isNear ? 1.08 : 1);
    if (near !== this.isNear) {
      this.isNear = near;
      this.meshes.near?.forEach((m) => (m.visible = near));
      if (this.meshes.far) {
        this.meshes.far[0].visible = !near;
        this.meshes.base[0].visible = near;
      }
    }
  }
  set lit(v) {
    this.litNow = v;
    this.u.uLit.value.set(v === null || v === undefined ? 1 : 0, v ?? 0);
  }
  get lit() {
    return this.litNow ?? null;
  }
  set accent(c) {
    this.u.uAccent.value.set(c);
  }
  get accent() {
    return this.u.uAccent.value;
  }
  set hint(v) {
    this.u.uHint.value = v;
  }
  get hint() {
    return this.u.uHint.value;
  }
  /** One of the numbered lamps. amount: 0 off, 1 on, above 1 dazzling, null by itself at night. */
  lamp(i, colour, amount) {
    const l = this.u.uLamps.value[clamp(i, 0, LAMPS - 1)];
    if (colour) {
      const c = (this.lampColour ??= new THREE.Color()).set(colour);
      l.set(c.r * 2.4, c.g * 2.4, c.b * 2.4, l.w);
    }
    if (amount !== undefined) l.w = amount ?? -1;
    return this;
  }
}

const turned = (s, x, y, z, c, k, scale, yaw) => {
  // One local collider to world space.
  const o = { ...s, x: x + (s.x * c + s.z * k) * scale, z: z + (-s.x * k + s.z * c) * scale, y0: y + (s.y0 ?? 0) * scale, y1: y + s.y1 * scale };
  if (s.r !== undefined) o.r = s.r * scale;
  else {
    o.hx = s.hx * scale;
    o.hz = s.hz * scale;
    o.yaw = (s.yaw ?? 0) + yaw;
  }
  return o;
};

export class Prop extends Base {
  constructor(data, engine, opts = {}, def = {}) {
    super(data, engine, opts, def, false);
    this.solids = [];
    this.build((name) => {
      const [start, count] = data.groups[name],
        g = new THREE.BufferGeometry();
      if (!count) return null;
      for (const k in data.geometry.attributes) g.setAttribute(k, data.geometry.attributes[k]);
      g.setIndex(data.geometry.index);
      g.setDrawRange(start, count);
      g.boundingSphere = this.sphere;
      return g;
    });
    def.setup?.(this, opts);
    this.dirty();
  }
  place(x, y, z, yaw = 0, scale = 1) {
    if (this.def.dry !== undefined && !this.opts.inside) y = Math.max(y, waterLevelAt(x, z) + this.def.dry); // stands in water, but not under it
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0);
    this.root.scale.setScalar(scale);
    // Flat things lie down on the slope (def.lay: how far to feel for it, in metres)
    const lay = (this.opts.inside ? 0 : (this.opts.lay ?? this.def.lay ?? 0)) * scale;
    if (lay && Math.abs(y - rawHeight(x, z)) < 0.6) {
      v1.set(rawHeight(x - lay, z) - rawHeight(x + lay, z), 2 * lay, rawHeight(x, z - lay) - rawHeight(x, z + lay)).normalize();
      if (v1.y > 0.8) this.root.quaternion.premultiply(q1.setFromUnitVectors(UP, v1));
    }
    const c = Math.cos(yaw),
      k = Math.sin(yaw);
    this.solids = (this.def.solids?.(this) ?? this.meta.solids ?? []).map((s) => turned(s, x, y, z, c, k, scale, yaw));
    for (const id in this.barred) this.bar(id, this.barred[id]);
    this.dirty();
    this.def.placed?.(this);
    this.far();
    return this;
  }
  /** Joints or the root were moved. Attach `root` to anything that moves and call this each frame. */
  dirty() {
    this.root.updateWorldMatrix(true, true);
    this.setBones();
    const e = this.root.matrixWorld.elements,
      b = this.data.bounds;
    this.sphere.center.copy(b.centre).applyMatrix4(this.root.matrixWorld);
    this.sphere.radius = b.radius * this.margin * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]));
    this.u.uAnchor.value.set(e[12], e[14], e[13]);
    this.onHill = e[12] * e[12] + e[14] * e[14] < HILL_R * HILL_R;
    return this;
  }
  /** A named place on the prop, in the world, as it is right now. */
  spot(name, out = new THREE.Vector3()) {
    const s = this.meta.spots?.[name];
    if (!s) return null;
    const o = s[4] ? this.j[s[4]] : this.root;
    out.set(s[0], s[1], s[2]);
    if (s[4]) out.sub(o.userData.bind);
    out.applyMatrix4(o.matrixWorld);
    const e = this.root.matrixWorld.elements;
    out.yaw = Math.atan2(e[8], e[0]) + (s[3] ?? 0);
    return out;
  }
  jointWorld(name, out = new THREE.Vector3()) {
    return out.setFromMatrixPosition(this.j[name].matrixWorld);
  }
  update(dt) {
    this.t += dt;
    if (this.tick-- <= 0) {
      this.tick = 4;
      this.detail(Math.max(0, this.engine.camera.position.distanceTo(this.sphere.center) - this.sphere.radius));
    }
    if (this.live(dt)) this.dirty();
  }
}

/** Many copies of one prop, drawn at once. They share joints, so they move together. */
export class PropSet extends Base {
  constructor(data, engine, items, opts = {}, def = {}) {
    super(data, engine, opts, def, true);
    const n = (this.count = items.length);
    this.items = items.map((i) => (Array.isArray(i) ? { x: i[0], y: i[1], z: i[2], yaw: i[3], scale: i[4], tint: i[5] } : { ...i }));
    this.a = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 4), 4));
    this.build((name) => {
      const [start, count] = data.groups[name],
        g = new THREE.InstancedBufferGeometry();
      if (!count) return null;
      for (const k in data.geometry.attributes) g.setAttribute(k, data.geometry.attributes[k]);
      g.setIndex(data.geometry.index);
      g.setDrawRange(start, count);
      this.a.forEach((a, i) => g.setAttribute(`aI${i}`, a));
      g.instanceCount = n;
      g.boundingSphere = this.sphere;
      return g;
    });
    def.setup?.(this, opts);
    this.items.forEach((_, i) => this.write(i));
    this.dirty();
    this.enclose();
  }
  write(i) {
    const o = this.items[i],
      yaw = o.yaw ?? 0,
      c = (this.tintNow ??= new THREE.Color()).set(o.tint ?? "#ffffff");
    this.a[0].setXYZW(i, o.x, o.y, o.z, o.hidden ? 0 : (o.scale ?? 1));
    this.a[1].setXYZW(i, Math.cos(yaw), Math.sin(yaw), o.seed ?? (i * 0.618) % 1, o.lit ?? -1);
    this.a[2].setXYZW(i, c.r, c.g, c.b, o.slope ?? 0);
    this.a.forEach((a) => (a.needsUpdate = true));
  }
  enclose() {
    const box = new THREE.Box3(),
      b = this.data.bounds;
    let far = 0;
    for (const o of this.items) {
      box.expandByPoint(v1.set(o.x, o.y, o.z));
      far = Math.max(far, (b.centre.length() + b.radius) * (o.scale ?? 1));
    }
    if (!this.count) box.set(v1.set(0, 0, 0), v1);
    box.getBoundingSphere(this.sphere);
    this.sphere.radius += far * this.margin;
    this.onHill = this.items.some((o) => o.x * o.x + o.z * o.z < HILL_R * HILL_R);
    this.solidsNow = null;
  }
  /** Change one copy: any of x, y, z, yaw, scale, tint, lit, hidden. */
  set(i, change) {
    const o = Object.assign(this.items[i], change);
    this.write(i);
    if ("x" in change || "y" in change || "z" in change || "scale" in change || "yaw" in change || "hidden" in change) this.enclose(), this.far();
    return o;
  }
  get solids() {
    return (this.solidsNow ??= this.items.flatMap((o) => (o.hidden ? [] : (this.meta.solids ?? []).map((s) => turned(s, o.x, o.y, o.z, Math.cos(o.yaw ?? 0), Math.sin(o.yaw ?? 0), o.scale ?? 1, o.yaw ?? 0)))));
  }
  /** The same named place on copy i. */
  spot(name, i = 0, out = new THREE.Vector3()) {
    const s = this.meta.spots?.[name],
      o = this.items[i];
    if (!s || !o) return null;
    m1.makeRotationY(o.yaw ?? 0);
    out.set(s[0], s[1], s[2]).multiplyScalar(o.scale ?? 1).applyMatrix4(m1);
    out.x += o.x;
    out.y += o.y;
    out.z += o.z;
    out.yaw = (o.yaw ?? 0) + (s[3] ?? 0);
    return out;
  }
  spots(name) {
    return this.items.map((_, i) => this.spot(name, i));
  }
  dirty() {
    this.root.updateMatrixWorld(true);
    this.setBones();
    return this;
  }
  update(dt) {
    this.t += dt;
    if (this.tick-- <= 0) {
      this.tick = 4;
      const e = this.engine.camera.position;
      let d = 1e9;
      for (const o of this.items) d = Math.min(d, Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z));
      this.detail(d);
    }
    if (this.live(dt)) this.dirty();
  }
}

/** Copies that each need joints of their own (a signpost points somewhere else every time): the same interface as PropSet. */
export class PropList {
  constructor(list, items) {
    this.list = list;
    this.items = items.map((i) => (Array.isArray(i) ? { x: i[0], y: i[1], z: i[2], yaw: i[3], scale: i[4], tint: i[5] } : { ...i }));
    this.count = list.length;
    this.name = list[0]?.name;
    this.items.forEach((_, i) => this.write(i, this.items[i]));
  }
  write(i, change) {
    const p = this.list[i],
      o = this.items[i];
    if (change.tint !== undefined) p.accent = o.tint;
    if (change.lit !== undefined) p.lit = o.lit;
    if (change.hidden !== undefined) p.shown = !o.hidden;
    p.place(o.x, o.y, o.z, o.yaw ?? 0, o.scale ?? 1);
  }
  set(i, change) {
    Object.assign(this.items[i], change);
    this.write(i, change);
    return this.items[i];
  }
  get solids() {
    return this.list.flatMap((p, i) => (this.items[i].hidden ? [] : p.solids));
  }
  spot(name, i = 0, out) {
    return this.list[i]?.spot(name, out) ?? null;
  }
  spots(name) {
    return this.list.map((p) => p.spot(name));
  }
  set shown(v) {
    this.list.forEach((p, i) => (p.shown = v && !this.items[i].hidden));
  }
  get shown() {
    return this.list.some((p) => p.shown);
  }
  set lit(v) {
    this.list.forEach((p) => (p.lit = v));
  }
  add(parent) {
    this.list.forEach((p) => p.add(parent));
    return this;
  }
  remove() {
    this.list.forEach((p) => p.remove());
    return this;
  }
  dispose() {
    this.list.forEach((p) => p.dispose());
  }
  dirty() {
    this.list.forEach((p) => p.dirty());
    return this;
  }
  update(dt) {
    for (const p of this.list) p.update(dt);
  }
}

const url = (file, base) => `${base ?? import.meta.env?.BASE_URL ?? "/"}models/${file}.mdl`;

/**
 * Loads a prop (the model only once). opts: inside (rooms: always in colour), accent, lit, groups
 * (optional parts), shadow (false for none), farShadow, reach (metres it can be seen), pattern and
 * uniforms (see render/prop.js), and whatever the entry in PROPS understands.
 */
export async function prop(name, engine, opts = {}, base) {
  const def = PROPS[name] ?? {};
  if (def.late) Object.assign(def, await def.late()); // big ones bring a file of their own
  const [data, ...parts] = await Promise.all([def.file ?? name, ...(def.parts ?? [])].map((f) => loadModel(url(f, base))));
  return new (def.make ?? Prop)(data, engine, { name, parts, ...opts }, def);
}
/** The same for many copies in one draw call. items: [{x, y, z, yaw, scale, tint, lit}] or arrays in that order. */
export async function props(name, engine, items, opts = {}, base) {
  const def = PROPS[name] ?? {},
    data = await loadModel(url(def.file ?? name, base));
  if (def.single) return new PropList(items.map(() => new (def.make ?? Prop)(data, engine, { name, ...opts }, def)), items);
  return new PropSet(data, engine, items, { name, ...opts }, def);
}
/**
 * Lines up copies along a path: [[x, z], ...] every `step` metres, following the ground.
 * height(x, z) gives the ground; pieces are made along +x and lean with `slope`.
 *   const fence = await props("fence", engine, along([[0, 0], [12, 4]], 2, (x, z) => ground.heightAt(x, z)));
 */
export function along(points, step, height, extra = {}) {
  const items = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i],
      [bx, bz] = points[i + 1],
      L = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.round(L / step)),
      k = L / n / step;
    for (let j = 0; j < n; j++) {
      const x = ax + ((bx - ax) * j) / n,
        z = az + ((bz - az) * j) / n,
        x2 = ax + ((bx - ax) * (j + 1)) / n,
        z2 = az + ((bz - az) * (j + 1)) / n,
        y = height(x, z);
      items.push({ x, y, z, yaw: Math.atan2(-(bz - az), bx - ax), scale: k, slope: (height(x2, z2) - y) / (step * k), ...extra });
    }
  }
  return items;
}
/**
 * A string of small things hung between points: flags ("bunting") or paper hearts ("heart_garland").
 *   (await garland("bunting", engine, [[x, y, z], [x, y, z], ...], { sag: 0.35 })).add(scene);
 */
export async function garland(name, engine, points, { sag = 0.35, step = 0.5, ...opts } = {}, base) {
  const items = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]].map((p) => (Array.isArray(p) ? p : [p.x, p.y, p.z])),
      flat = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1e-3,
      n = Math.max(1, Math.round(flat / step)),
      k = flat / n / step,
      yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]),
      y = (t) => a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t);
    for (let j = 0; j < n; j++) {
      const t = j / n;
      items.push({ x: a[0] + (b[0] - a[0]) * t, y: y(t), z: a[2] + (b[2] - a[2]) * t, yaw, scale: k, slope: (y((j + 1) / n) - y(t)) / (step * k) });
    }
  }
  return props(name, engine, items, opts, base);
}
/** The optional parts a model has. */
export const optionalGroups = (data) => Object.keys(data.groups).filter((g) => !HIDDEN_GROUPS.has(g));
