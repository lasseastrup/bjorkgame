// A cape that behaves like cloth: it hangs in folds, lifts when one runs, and flaps in the wind.
import * as THREE from "three";
import { sheetMaterial, printed, SHAPE } from "../render/sheet.js";
import { toyMaterial, paintGeo, mergeToys } from "./brush.js";
import { clamp, lerp, smooth } from "../core/math.js";
import { CAPES } from "../content/capes.js";

const COLS = 8, // points that are held together by threads …
  ROWS = 9,
  FINE = 2, // … and the smooth cloth that is drawn between them
  WIDE = (COLS - 1) * FINE + 1,
  LONG = (ROWS - 1) * FINE + 1,
  LENGTH = 0.43,
  CHEST = 0.53, // height of the chest joint in the model
  V = THREE.Vector3,
  M = new THREE.Matrix4(),
  p = new V(),
  q = new V(),
  o = new V(),
  // The brush on the back, seen from the chest: it holds the cape down along its handle
  STICK = { a: [-0.155, 0.375, -0.215], b: [0.14, 0.79, -0.255] };

const prints = {},
  mats = {};
function printOf(id) {
  const c = CAPES[id];
  return (prints[id] ??= printed(512, (d, S) => {
    d.fillStyle = c.cloth;
    d.fillRect(0, 0, S, S);
    c.pattern?.(d, S);
    // A golden edge at the sides and along the hem
    d.fillStyle = c.edge ?? c.lining;
    d.fillRect(0, 0, S * 0.035, S);
    d.fillRect(S * 0.965, 0, S * 0.035, S);
    d.fillRect(0, S * 0.955, S, S * 0.045);
    if (!c.sign) return;
    // The sign in the middle of the back, on a round patch
    d.save();
    d.translate(S / 2, S * 0.56);
    d.scale(0.84, 1);
    d.fillStyle = c.patch ?? c.lining;
    SHAPE.dot(d, 0, 0, S * 0.2);
    d.fill();
    d.fillStyle = c.ink ?? c.cloth;
    SHAPE[c.sign](d, 0, 0, S * (c.sign === "star" ? 0.165 : 0.13));
    d.fill();
    d.restore();
  }, { repeat: false }));
}
const matOf = (id) => (mats[id] ??= sheetMaterial({ print: printOf(id), back: CAPES[id].lining, through: 0, gloss: 0.16, trans: 0.75 }));

/** Where a point of the cape is when nobody moves: u -1 (right) .. 1 (left), v 0 (neck) .. 1 (hem). Seen from the chest. */
function hang(u, v, out) {
  const a = u * lerp(1.36, 1.26, v),
    r = lerp(0.108, 0.252, v ** 0.85) + 0.021 * Math.cos(u * 11) * smooth(0.1, 0.9, v);
  return out.set(Math.sin(a) * r * 1.06, 0.602 - LENGTH * v - CHEST - 0.012 * (1 - Math.abs(u)) * (1 - v), -Math.cos(a) * r - 0.008);
}

export class Cape {
  /** `held()`: true while something on the back holds it down. `fine: false` for somebody who is only seen from afar. */
  constructor(g, actor, id, { held = null, floor = null } = {}) {
    Object.assign(this, { g, actor, id, held, floor, wind: new V(), speed: new V(), gust: 0, t: Math.random() * 9, fresh: true });
    const N = COLS * ROWS;
    this.at = new Float32Array(N * 3);
    this.was = new Float32Array(N * 3);
    this.links = [];
    const rest = Array.from({ length: N }, (_, k) => hang(((k % COLS) / (COLS - 1)) * 2 - 1, Math.floor(k / COLS) / (ROWS - 1), new V())),
      link = (a, b, k) => this.links.push([a * 3, b * 3, rest[a].distanceTo(rest[b]), k]);
    this.rest = rest;
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const k = j * COLS + i;
        if (i < COLS - 1) link(k, k + 1, 0.9);
        if (j < ROWS - 1) link(k, k + COLS, 1);
        if (i < COLS - 1 && j < ROWS - 1) link(k, k + COLS + 1, 0.35), link(k + 1, k + COLS, 0.35);
        if (i < COLS - 2) link(k, k + 2, 0.22); // stiff enough for folds
        if (j < ROWS - 2) link(k, k + COLS * 2, 0.16);
      }
    const n = WIDE * LONG,
      uv = new Float32Array(n * 2),
      idx = [];
    this.pos = new Float32Array(n * 3);
    for (let j = 0; j < LONG; j++)
      for (let i = 0; i < WIDE; i++) {
        const k = j * WIDE + i;
        uv.set([1 - i / (WIDE - 1), 1 - j / (LONG - 1)], k * 2);
        if (i < WIDE - 1 && j < LONG - 1) idx.push(k, k + 1, k + WIDE, k + 1, k + WIDE + 1, k + WIDE);
      }
    const geo = (this.geo = new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setIndex(idx);
    this.mat = matOf(id);
    this.mesh = new THREE.Mesh(geo, this.mat);
    const s = new THREE.Mesh(geo, this.mat);
    s.layers.set(2);
    s.castShadow = true;
    s.raycast = () => {};
    s.frustumCulled = this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
    this.mesh.add(s);
    // A golden star holds it together under the chin
    this.clasp = new THREE.Mesh(claspOf(CAPES[id].clasp ?? "#ffc52e"), (toy ??= toyMaterial()));
    this.clasp.renderOrder = 30;
    this.clasp.matrixAutoUpdate = false;
    g.root.add(this.mesh, this.clasp);
  }
  /** Hung up anew: everything as it is when nobody moves. */
  settle() {
    const m = this.actor.j.chest.matrixWorld;
    for (let k = 0; k < this.rest.length; k++) p.copy(this.rest[k]).applyMatrix4(m).toArray(this.at, k * 3);
    this.was.set(this.at);
    this.fresh = false;
  }
  update(dt) {
    const a = this.actor,
      on = (this.mesh.visible = this.clasp.visible = a.shown && !this.away);
    if (!on || !dt) return void (on || (this.fresh = true));
    const m = a.j.chest.matrixWorld;
    q.set(0, 0.07, -0.1).applyMatrix4(m);
    if (this.fresh || !this.last || q.distanceToSquared(this.last) > 0.7) this.settle(), this.speed.set(0, 0, 0);
    else this.speed.lerp(o.copy(q).sub(this.last).divideScalar(dt), 1 - Math.exp(-14 * dt));
    (this.last ??= new V()).copy(q);
    // Whatever is on the back holds the cape down, until the wind takes it
    const blown = Math.hypot(this.speed.x - this.wind.x, this.speed.z - this.wind.z) + Math.abs(this.speed.y) * 0.8;
    this.grip = this.held?.() ? clamp((this.grip ?? 1) + (blown > 1.6 ? -7 : 2.2) * dt) : 0;
    this.clasp.matrix.copy(m).multiply(FRONT);
    this.clasp.matrixWorldNeedsUpdate = true;
    const n = Math.min(6, Math.max(1, Math.ceil(dt / 0.012))),
      h = Math.min(dt / n, 0.016);
    M.copy(m).invert();
    this.ground = this.floor ? this.floor(q.x, q.z) : a.pos.y;
    for (let i = 0; i < n; i++) this.step(h, m, (i + 1) / n);
    this.sew();
  }
  step(h, m, part) {
    const { at, was } = this,
      S = Math.max(1, this.actor.scaleNow ?? 1);
    this.t += h;
    const t = this.t,
      gust = this.gust,
      // Close to a body the air goes along with it a little
      wx = this.wind.x + this.speed.x * 0.3,
      wy = this.wind.y + this.speed.y * 0.72,
      wz = this.wind.z + this.speed.z * 0.3,
      drag = Math.exp(-2.1 * h);
    // The neck follows the chest
    for (let i = 0; i < COLS; i++) {
      p.copy(this.rest[i]).applyMatrix4(m);
      for (let d = 0; d < 3; d++) {
        const k = i * 3 + d,
          v = d ? (d > 1 ? p.z : p.y) : p.x;
        was[k] = at[k];
        at[k] += (v - at[k]) * (part >= 1 ? 1 : 0.6);
      }
    }
    for (let j = 1; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const k = (j * COLS + i) * 3,
          vx = (at[k] - was[k]) / h,
          vy = (at[k + 1] - was[k + 1]) / h,
          vz = (at[k + 2] - was[k + 2]) / h,
          // Air that is pushed aside comes back in whirls
          s = Math.hypot(vx - wx, vz - wz) + gust * 3,
          f = Math.min(8, s) * (0.5 + 0.5 * (j / ROWS)) * 1.5,
          w = Math.sin(t * (13 + s * 1.1) - j * 1.05 + i * 0.75) + 0.6 * Math.sin(t * (21 + s) + i * 1.7 - j * 0.6);
        q.set(a_x(m), 0, a_z(m));
        const nx = wx + (vx - wx) * drag + q.z * w * f * h,
          ny = wy + (vy - wy) * drag - 8.6 * h,
          nz = wz + (vz - wz) * drag - q.x * w * f * h;
        was[k] = at[k];
        was[k + 1] = at[k + 1];
        was[k + 2] = at[k + 2];
        at[k] += nx * h;
        at[k + 1] += ny * h;
        at[k + 2] += nz * h;
      }
    for (let r = 0; r < 3; r++) {
      for (const [x, y, len, stiff] of this.links) {
        const dx = at[y] - at[x],
          dy = at[y + 1] - at[x + 1],
          dz = at[y + 2] - at[x + 2],
          d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6,
          top = x < COLS * 3,
          both = top && y < COLS * 3;
        if (both) continue;
        const k = ((d - len * S) / d) * stiff * (top ? 1 : 0.5);
        if (!top) (at[x] += dx * k), (at[x + 1] += dy * k), (at[x + 2] += dz * k);
        at[y] -= dx * k;
        at[y + 1] -= dy * k;
        at[y + 2] -= dz * k;
      }
      if (r) this.touch(m);
    }
  }
  /** The body, the brush on the back and the ground are in the way. */
  touch(m) {
    const { at } = this,
      grip = this.grip ?? 0,
      { a, b } = STICK;
    for (let k = COLS * 3; k < at.length; k += 3) {
      p.set(at[k], at[k + 1], at[k + 2]).applyMatrix4(M);
      p.y += CHEST;
      let hit = false;
      if (grip > 0) {
        const s = clamp((p.y - a[1]) / (b[1] - a[1])),
          x = lerp(a[0], b[0], s),
          z = lerp(a[2], b[2], s) + 0.028,
          near = Math.hypot(p.x - x, Math.max(0, a[1] - p.y) * 1.4);
        if (near < 0.062 && p.z < z) (p.z = lerp(p.z, lerp(z, p.z, smooth(0.03, 0.062, near)), grip * grip)), (hit = true);
      }
      const r = (p.y > 0.3 ? lerp(0.212, 0.112, clamp((p.y - 0.3) / 0.3)) : lerp(0.12, 0.2, clamp(p.y / 0.3))) + 0.01,
        d = Math.hypot(p.x, p.z * 1.04);
      if (d < r && p.y < 0.66) {
        const f = d > 1e-3 ? r / d : 1;
        p.x *= f;
        p.z = p.z * f - (d > 1e-3 ? 0 : r);
        hit = true;
      }
      // Never over the head, and never round to the front
      if (p.y > 0.585) (p.y = lerp(p.y, 0.585, 0.6)), (hit = true);
      if (p.z > -0.015 && p.y < 0.58) (p.z = lerp(p.z, -0.015, 0.5)), (hit = true);
      if (hit) {
        p.y -= CHEST;
        p.applyMatrix4(m);
        at[k] = p.x;
        at[k + 1] = p.y;
        at[k + 2] = p.z;
      }
      if (at[k + 1] < this.ground + 0.02) at[k + 1] = this.ground + 0.02;
    }
  }
  /** From the few points that are reckoned with to the smooth cloth that is seen. */
  sew() {
    const { at, pos } = this,
      get = (i, j, d) => {
        const x = clamp(i, 0, COLS - 1),
          y = clamp(j, 0, ROWS - 1),
          k = (y * COLS + x) * 3 + d;
        // Beyond the edge it goes on as it was going
        if (i < 0) return 2 * at[k] - at[(y * COLS + 1) * 3 + d];
        if (i >= COLS) return 2 * at[k] - at[(y * COLS + COLS - 2) * 3 + d];
        if (j < 0) return 2 * at[k] - at[(COLS + x) * 3 + d];
        if (j >= ROWS) return 2 * at[k] - at[((ROWS - 2) * COLS + x) * 3 + d];
        return at[k];
      },
      half = (a, b, c, e) => (9 * (b + c) - a - e) / 16;
    for (let d = 0; d < 3; d++) {
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < COLS; i++) {
          const k = (j * FINE * WIDE + i * FINE) * 3 + d;
          pos[k] = get(i, j, d);
          if (i < COLS - 1) pos[k + 3] = half(get(i - 1, j, d), get(i, j, d), get(i + 1, j, d), get(i + 2, j, d));
        }
      const row = (j, i) => (j < 0 ? 2 * pos[i * 3 + d] - pos[(2 * WIDE + i) * 3 + d] : j > LONG - 1 ? 2 * pos[((LONG - 1) * WIDE + i) * 3 + d] - pos[((LONG - 3) * WIDE + i) * 3 + d] : pos[(j * WIDE + i) * 3 + d]);
      for (let j = 1; j < LONG; j += 2) for (let i = 0; i < WIDE; i++) pos[(j * WIDE + i) * 3 + d] = half(row(j - 3, i), row(j - 1, i), row(j + 1, i), row(j + 3, i));
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.mat.uniforms.uDrawnT.value = this.drawn?.() ?? 0;
  }
  remove() {
    this.mesh.removeFromParent();
    this.clasp.removeFromParent();
    this.geo.dispose();
  }
}
const FRONT = new THREE.Matrix4().compose(new V(0, 0.062, 0.112), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.32, 0, 0)), new V(1, 1, 1));
const clasps = {};
let toy = null;
function claspOf(hex) {
  if (clasps[hex]) return clasps[hex];
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const w = (i / 10) * Math.PI * 2 + Math.PI / 2,
      r = i % 2 ? 0.0135 : 0.028;
    s[i ? "lineTo" : "moveTo"](Math.cos(w) * r, Math.sin(w) * r);
  }
  return (clasps[hex] = mergeToys([paintGeo(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 }), hex)]));
}
/** The direction somebody faces, on the ground. */
const a_x = (m) => m.elements[8],
  a_z = (m) => m.elements[10];
