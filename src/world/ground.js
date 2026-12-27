// Runtime view of the baked island: heights, normals, surface types and the colour mask.
import * as THREE from "three";
import { unzlibSync } from "three/addons/libs/fflate.module.js";
import { SIZE, HALF, REGIONS, REGION_IDS, waterLevelAt } from "./map.js";
import { gorgeWater } from "./gorge.js";
import { clamp, lerp, smooth, noise2 } from "../core/math.js";
import { G } from "../render/globals.js";

const YARD = [0, -1]; // the middle of the garden round the shop

export class Ground {
  constructor(buffer) {
    const raw = unzlibSync(new Uint8Array(buffer));
    const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)));
    const sec = (k) => {
      const [o, l] = head.sections[k];
      return raw.slice(4 + n + o, 4 + n + o + l);
    };
    const res = (this.res = head.res),
      N = res * res;
    this.cell = SIZE / res;
    const q = new Int16Array(sec("height").buffer);
    const h = (this.h = new Float32Array(N));
    for (let j = 0, k = 0; j < res; j++) {
      let v = 0;
      for (let i = 0; i < res; i++, k++) {
        v = ((v + q[k] + 32768) & 65535) - 32768;
        h[k] = v / 250;
      }
    }
    const weave = (a) => {
      const m = a.length / 4,
        o = new Uint8Array(a.length);
      for (let i = 0; i < m; i++) {
        o[i * 4] = a[i];
        o[i * 4 + 1] = a[m + i];
        o[i * 4 + 2] = a[2 * m + i];
        o[i * 4 + 3] = a[3 * m + i];
      }
      return o;
    };
    this.A = weave(sec("A"));
    this.B = weave(sec("B"));
    this.colour = weave(sec("colour"));
    this.cres = head.cres;
    this.region = new Uint8Array(this.cres * this.cres);
    for (let i = 0; i < this.region.length; i++) this.region[i] = Math.round(this.colour[i * 4 + 3] / 30);
    this.shareSea();
    this.restore = new Uint8Array(this.cres * this.cres);
    this.waves = [];
    this.dabs = [];
    this.base = null; // the colour mask without the child's own strokes
    this.owned = new Float32Array(REGION_IDS.length);
    this.yard = this.yardTo = 0; // how far the colours reach round the shop: a ring for every friend
  }

  /** The middle of the island has no coast: far out, every bit of sea belongs to the nearest shore. */
  shareSea() {
    const c = this.cres,
      rs = REGION_IDS.map((id) => REGIONS[id]);
    for (let k = 0; k < this.region.length; k++) {
      if (this.region[k] !== 0) continue;
      const x = ((k % c) + 0.5) / c * SIZE - HALF,
        z = (((k / c) | 0) + 0.5) / c * SIZE - HALF;
      if (Math.hypot(x, z) < 90) continue;
      let best = 1e9;
      for (let i = 1; i < rs.length; i++) {
        const d = Math.hypot(rs[i].x - x, rs[i].z - z) - rs[i].r;
        if (d < best) (best = d), (this.region[k] = i);
      }
    }
  }
  heightAt(x, z) {
    const r = this.res,
      fx = clamp((x + HALF) / this.cell - 0.5, 0, r - 1.001),
      fz = clamp((z + HALF) / this.cell - 0.5, 0, r - 1.001),
      i = fx | 0,
      j = fz | 0,
      u = fx - i,
      v = fz - j,
      k = j * r + i,
      h = this.h;
    const a = h[k] + (h[k + 1] - h[k]) * u,
      b = h[k + r] + (h[k + r + 1] - h[k + r]) * u;
    return a + (b - a) * v;
  }
  normalAt(x, z, out = new THREE.Vector3(), e = 0.6) {
    out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e));
    return out.normalize();
  }
  slopeAt(x, z) {
    const e = 0.7;
    return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
  }
  splat(x, z, map, channel) {
    const r = this.res,
      i = clamp(((x + HALF) / this.cell) | 0, 0, r - 1),
      j = clamp(((z + HALF) / this.cell) | 0, 0, r - 1);
    return this[map][(j * r + i) * 4 + channel] / 255;
  }
  path = (x, z) => this.splat(x, z, "A", 0);
  sand = (x, z) => this.splat(x, z, "A", 1);
  rock = (x, z) => this.splat(x, z, "A", 2);
  snow = (x, z) => Math.max(this.splat(x, z, "A", 3), this.winterAt(x, z));
  /** The snow that falls on the hill on Christmas Eve. */
  winterAt(x, z) {
    const w = G.uWinter.value;
    return w.w && w.w * smooth(w.z, w.z - 9, Math.hypot(x - w.x, z - w.y));
  }
  grass = (x, z) => this.splat(x, z, "B", 0);
  litter = (x, z) => this.splat(x, z, "B", 1);
  mud = (x, z) => this.splat(x, z, "B", 2);
  tall = (x, z) => this.splat(x, z, "B", 3);
  waterAt = (x, z) => Math.max(waterLevelAt(x, z), gorgeWater(x, z));
  regionOf(x, z) {
    const c = this.cres,
      i = clamp((((x + HALF) / SIZE) * c) | 0, 0, c - 1),
      j = clamp((((z + HALF) / SIZE) * c) | 0, 0, c - 1);
    return REGION_IDS[this.region[j * c + i]];
  }
  /** How much of a puddle there is here, 0 .. 1, when the ground is this wet: the very ones that terrain.js draws. */
  puddleAt(x, z, wet = G.uRain.value.y) {
    if (wet < 0.05 || this.path(x, z) < 0.3 || this.slopeAt(x, z) > 0.4) return 0;
    const t = G.uNoise.value.image,
      n = t.width,
      u = (x * 0.105 + 0.37) * n - 0.5,
      v = (z * 0.105 + 0.37) * n - 0.5,
      i = Math.floor(u),
      j = Math.floor(v),
      at = (a, b) => t.data[(((((j + b) % n) + n) % n) * n + ((((i + a) % n) + n) % n)) * 4] / 255,
      top = lerp(at(0, 0), at(1, 0), u - i),
      deep = lerp(top, lerp(at(0, 1), at(1, 1), u - i), v - j) - lerp(0.8, 0.585, wet);
    return smooth(0, 0.022, deep) * smooth(0.36, 0.56, this.path(x, z)) * (1 - this.snow(x, z));
  }
  /** What the feet hear and the dust shows. */
  surfaceAt(x, z) {
    const w = this.waterAt(x, z);
    if (this.heightAt(x, z) < w - 0.05) return "water";
    if (this.snow(x, z) > 0.45) return "snow";
    if (this.sand(x, z) > 0.5) return "sand";
    if (this.rock(x, z) > 0.55) return "stone";
    return "grass";
  }

  // --- The colour mask --------------------------------------------------------------
  createTextures() {
    const { res, cres } = this,
      tex = (data, size, format, type, filter = THREE.LinearFilter) => {
        const t = new THREE.DataTexture(data, size, size, format, type);
        t.minFilter = t.magFilter = filter;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        t.needsUpdate = true;
        return t;
      };
    const half = new Uint16Array(res * res),
      nrm = new Uint8Array(res * res * 2);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(this.h[i]);
    for (let j = 0; j < res; j++)
      for (let i = 0; i < res; i++) {
        const k = j * res + i,
          dx = this.h[j * res + Math.max(0, i - 1)] - this.h[j * res + Math.min(res - 1, i + 1)],
          dz = this.h[Math.max(0, j - 1) * res + i] - this.h[Math.min(res - 1, j + 1) * res + i],
          l = 1 / Math.hypot(dx, dz, 2 * this.cell);
        nrm[k * 2] = 127.5 + dx * l * 127.5;
        nrm[k * 2 + 1] = 127.5 + dz * l * 127.5;
      }
    G.uHeightTex.value = tex(half, res, THREE.RedFormat, THREE.HalfFloatType);
    G.uNormalTex.value = tex(nrm, res, THREE.RGFormat, THREE.UnsignedByteType);
    G.uSplatA.value = tex(this.A, res, THREE.RGBAFormat, THREE.UnsignedByteType);
    G.uSplatB.value = tex(this.B, res, THREE.RGBAFormat, THREE.UnsignedByteType);
    G.uWorldCol.value = tex(this.colour, cres, THREE.RGBAFormat, THREE.UnsignedByteType);
    G.uRestore.value = this.restoreTex = tex(this.restore, cres, THREE.RedFormat, THREE.UnsignedByteType);
  }
  /** Colour amount (0 drawing .. 1 painted) under a point. */
  restoredAt(x, z) {
    const c = this.cres,
      i = clamp((((x + HALF) / SIZE) * c) | 0, 0, c - 1),
      j = clamp((((z + HALF) / SIZE) * c) | 0, 0, c - 1);
    return this.restore[j * c + i] / 255;
  }
  setRegion(id, amount) {
    this.owned[REGION_IDS.indexOf(id)] = amount;
    this.rebuild();
  }
  rebuild() {
    this.dirty = false;
    for (let i = 0; i < this.restore.length; i++) this.restore[i] = 255 * this.owned[this.region[i]];
    this.soften();
    this.stampYard();
    this.base = this.restore.slice();
    for (const d of this.dabs) this.stamp(d);
    if (this.restoreTex) this.restoreTex.needsUpdate = true;
  }
  stampYard() {
    const r = this.yard;
    if (r > 0)
      this.cells(YARD[0], YARD[1], r + 5, (k, x, z) => {
        const v = 255 * smooth(r + 1.8, r - 1.8, Math.hypot(x - YARD[0], z - YARD[1]) + 2.4 * noise2(x / 6, z / 6));
        if (v > this.restore[k]) this.restore[k] = v;
        if (this.base && v > this.base[k]) this.base[k] = v;
      });
  }
  /** Let the garden bloom out to a new radius, or (without a speed) have it like that at once. */
  growYard(to, speed = 0) {
    this.yardTo = to;
    this.yardSpeed = speed;
    if (!speed) {
      this.yard = to;
      this.rebuild();
    }
  }
  // Strokes of the child's own brush. [x, z, radius]
  dab(x, z, r = 2.6, max = 400) {
    // A stroke on top of an old one only makes it a little bigger.
    const old = this.dabs.find((d) => Math.hypot(d[0] - x, d[1] - z) < r * 0.45);
    if (old) {
      old[2] = Math.min(old[2] + 0.35, r * 1.7);
      this.stamp(old);
      this.restoreTex.needsUpdate = true;
      return old;
    }
    const d = [x, z, r];
    this.dabs.push(d);
    this.stamp(d);
    while (this.dabs.length > max) this.erase(this.dabs[0]);
    this.restoreTex.needsUpdate = true;
    return d;
  }
  /** Take a stroke away again (drones do that), or shrink it to a new radius. */
  erase(d, radius = 0) {
    const r = d[2];
    if (radius > 0.3) d[2] = radius;
    else {
      const i = this.dabs.indexOf(d);
      if (i >= 0) this.dabs.splice(i, 1);
    }
    if (!this.base) return;
    this.cells(d[0], d[1], r + 3, (k) => (this.restore[k] = this.base[k]));
    for (const o of this.dabs) if (Math.hypot(o[0] - d[0], o[1] - d[1]) < o[2] + r + 6) this.stamp(o, d, r + 3);
    this.restoreTex.needsUpdate = true;
  }
  cells(x, z, r, fn) {
    const c = this.cres,
      cs = SIZE / c;
    for (let j = Math.max(0, ((z - r + HALF) / cs) | 0); j <= Math.min(c - 1, ((z + r + HALF) / cs) | 0); j++)
      for (let i = Math.max(0, ((x - r + HALF) / cs) | 0); i <= Math.min(c - 1, ((x + r + HALF) / cs) | 0); i++) fn(j * c + i, -HALF + (i + 0.5) * cs, -HALF + (j + 0.5) * cs);
  }
  stamp([x, z, r]) {
    this.cells(x, z, r + 2.5, (k, cx, cz) => {
      const d = Math.hypot(cx - x, cz - z) + 0.7 * noise2(cx / 1.7, cz / 1.7),
        v = 255 * smooth(r + 0.9, r - 0.9, d);
      if (v > this.restore[k]) this.restore[k] = v;
    });
  }
  soften() {
    // Two box blurs so region borders look like wet paint meeting dry paper.
    const c = this.cres,
      a = this.restore,
      b = (this.scratch ||= new Uint8Array(a.length));
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < c; j++)
        for (let i = 0; i < c; i++) {
          const k = j * c + i;
          b[k] = (a[k - (i > 0 ? 1 : 0)] + a[k] * 2 + a[k + (i < c - 1 ? 1 : 0)]) >> 2;
        }
      for (let j = 0; j < c; j++)
        for (let i = 0; i < c; i++) {
          const k = j * c + i;
          a[k] = (b[k - (j > 0 ? c : 0)] + b[k] * 2 + b[k + (j < c - 1 ? c : 0)]) >> 2;
        }
    }
  }
  /** A wave of paint (or, with `to` = 0, of nothing) rolling out from a point. */
  startWave(x, z, { regions, radius = 120, speed = 26, to = 1, from = 0, onDone } = {}) {
    if (!to && !regions) this.yard = this.yardTo = 0;
    const w = { x, z, r: from, fresh: true, max: radius, speed, to, regions: regions && regions.map((r) => REGION_IDS.indexOf(r)), onDone };
    this.waves.push(w);
    return w;
  }
  step(dt) {
    if (this.yard < this.yardTo) {
      this.yard = Math.min(this.yardTo, this.yard + this.yardSpeed * dt);
      this.stampYard();
      if (this.restoreTex) this.restoreTex.needsUpdate = true;
      G.uWave.value.set(YARD[0], YARD[1], this.yard, smooth(this.yardTo, this.yardTo - 3, this.yard));
    }
    if (!this.waves.length) return;
    const c = this.cres,
      cs = SIZE / c;
    for (const w of this.waves) {
      const before = w.r;
      w.r = Math.min(w.max, w.r + w.speed * dt * (0.35 + 0.65 * smooth(0, 25, w.r)));
      const r1 = w.r + 8,
        i0 = Math.max(0, ((w.x - r1 + HALF) / cs) | 0),
        i1 = Math.min(c - 1, ((w.x + r1 + HALF) / cs) | 0),
        j0 = Math.max(0, ((w.z - r1 + HALF) / cs) | 0),
        j1 = Math.min(c - 1, ((w.z + r1 + HALF) / cs) | 0);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const k = j * c + i;
          if (w.regions && !w.regions.includes(this.region[k])) continue;
          const x = -HALF + (i + 0.5) * cs,
            z = -HALF + (j + 0.5) * cs,
            d = Math.hypot(x - w.x, z - w.z) + 5 * noise2(x / 9, z / 9);
          if (d < before - 14 && !w.fresh) continue;
          const v = smooth(3.5, -3.5, d - w.r),
            now = this.restore[k] / 255,
            next = w.to > 0.5 ? Math.max(now, v) : Math.min(now, 1 - v);
          this.restore[k] = 255 * next;
        }
      w.fresh = false;
      G.uWave.value.set(w.x, w.z, w.r, 1 - smooth(w.max * 0.75, w.max, w.r));
      if (w.r >= w.max) {
        w.done = true;
        G.uWave.value.w = 0;
        const ids = w.regions ?? REGION_IDS.map((_, i) => i);
        for (const id of ids) this.owned[id] = w.to;
        // Strokes inside a region that has its colours back are part of it now.
        this.dabs = this.dabs.filter((d) => !this.owned[REGION_IDS.indexOf(this.regionOf(d[0], d[1]))]);
        this.dirty = true;
        w.onDone?.();
      }
    }
    this.waves = this.waves.filter((w) => !w.done);
    if (this.dirty && !this.waves.length) this.rebuild(); // not while another one is still on its way
    if (this.restoreTex) this.restoreTex.needsUpdate = true;
  }
}
