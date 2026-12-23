// Small warm lights out of doors: lanterns, fires, fireflies, moonstones and Muffin's lamp.
// Only the nearest few can shine at the same time, so they take turns by distance.
import * as THREE from "three";
import { G } from "../render/globals.js";
import { damp } from "../core/math.js";

const N = G.uPointPos.value.length;
const col = new THREE.Color();

export class Lights {
  constructor(game) {
    this.game = game;
    this.list = new Set();
    this.slots = Array.from({ length: N }, () => ({ l: null, k: 0 }));
    game.prop(this);
  }
  /** { pos, color, r, k } with k a number or a function giving the strength now. */
  add(o) {
    const l = { r: 7, k: 1, color: "#ffc070", y: 0, ...o };
    l.c = new THREE.Color(l.color);
    this.list.add(l);
    l.remove = () => this.list.delete(l);
    return l;
  }
  update(dt) {
    const g = this.game;
    if (g.space && !g.space.outside) return; // rooms have their own lamps
    const f = g.focus,
      want = [];
    for (const l of this.list) {
      const k = typeof l.k === "function" ? l.k() : l.k;
      if (k < 0.02) continue;
      const p = typeof l.pos === "function" ? l.pos() : l.pos,
        d = Math.hypot(p.x - f.x, p.z - f.z);
      if (d > 55 + l.r) continue;
      want.push({ l, p, k, s: d - l.r * 0.6 - k * 3 - (this.slots.some((q) => q.l === l) ? 2 : 0) });
    }
    want.sort((a, b) => a.s - b.s);
    const best = want.slice(0, N);
    for (const q of this.slots) if (q.l && !best.some((b) => b.l === q.l)) (q.k = damp(q.k, 0, 14, dt)) < 0.03 && (q.l = null);
    for (const b of best) if (!this.slots.some((q) => q.l === b.l)) {
      const free = this.slots.find((q) => !q.l);
      if (free) {
        free.l = b.l;
        free.k = 0;
      }
    }
    this.slots.forEach((q, i) => {
      const b = q.l && want.find((w) => w.l === q.l);
      if (b) {
        q.k = damp(q.k, b.k, 6, dt);
        G.uPointPos.value[i].set(b.p.x, b.p.y + q.l.y, b.p.z, q.l.r);
      }
      col.copy(q.l?.c ?? col.set(0)).multiplyScalar(q.l ? q.k : 0);
      G.uPointCol.value[i].copy(col);
    });
  }
}
