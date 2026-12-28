// What somebody dreams about can be seen: it floats over them in a soap bubble, with two small ones on the way up to it.
import * as THREE from "three";
import { makeBubble } from "./brush.js";
import { item } from "./items.js";
import { Spring } from "../core/math.js";
import { TILE } from "../render/fx.js";

const V = THREE.Vector3;

export class Dream {
  /**
   * `over()`: where the head of the sleeper is. `thing`: a name from items.js, a mesh, or several of them. `dots: false`: a bubble
   * that floats all by itself.
   */
  constructor(dreams, { over, thing, r = 0.27, up = 0.55, side = 0.22, toward = 0, space = null, turn = 0.7, fit = null, light = null, dots = true }) {
    const g = (this.g = dreams.g);
    Object.assign(this, { dreams, over, r, up, side, toward, turn, space: space ?? g.space.id, t: Math.random() * 9, k: new Spring(0, 90, 9), want: 1, gone: false, pos: new V() });
    this.root = new THREE.Group();
    this.bubble = makeBubble(67, light);
    this.inside = new THREE.Group();
    this.dots = dots ? [makeBubble(66), makeBubble(66)] : [];
    for (const n of [thing].flat()) if (n) this.inside.add(typeof n === "string" ? item(n) : n);
    // Large or small, it fills the bubble just as much
    const box = new THREE.Box3().setFromObject(this.inside),
      size = box.getSize(new V()),
      mid = box.getCenter(new V());
    this.fit = fit ?? 1.02 / Math.max(0.05, size.length() / 2) / 1.35;
    for (const c of this.inside.children) c.position.sub(mid);
    this.root.add(this.bubble, this.inside, ...this.dots);
    g.root.add(this.root);
    this.place();
  }
  place() {
    const p = this.over(),
      { up, side, toward, t, r } = this;
    this.head = p;
    this.pos.set(p.x + side + 0.03 * Math.sin(t * 0.9), p.y + up + 0.035 * Math.sin(t * 1.3), p.z + toward);
    void r;
  }
  /** Where one lands when one jumps on it. */
  get top() {
    return this.pos.y + this.r * this.size;
  }
  get size() {
    return Math.max(0, this.k.x);
  }
  update(dt) {
    const { g, k } = this;
    this.t += dt;
    k.step(dt, this.want);
    const s = this.size,
      here = this.space === g.space.id && s > 0.01;
    this.root.visible = here;
    if (this.want === 0 && k.x < 0.02) return void this.remove();
    if (!here) return;
    this.place();
    const { pos, r, t, head } = this,
      w = 1 + 0.03 * Math.sin(t * 2.6);
    this.bubble.position.copy(pos);
    this.bubble.scale.set(r * s * w, (r * s) / w, r * s * w);
    this.inside.position.copy(pos);
    this.inside.position.y += 0.02 * Math.sin(t * 2.1) * r * 3;
    this.inside.scale.setScalar(r * s * this.fit);
    this.inside.rotation.y = this.turn * t;
    this.inside.rotation.z = 0.12 * Math.sin(t * 1.2);
    this.dots.forEach((d, i) => {
      const f = i ? 0.52 : 0.2,
        q = r * (i ? 0.24 : 0.14) * s;
      d.position.lerpVectors(head, pos, f);
      d.position.x += 0.02 * Math.sin(t * 1.7 + i * 2);
      d.position.y += 0.02 * Math.cos(t * 1.4 + i * 3) - r * 0.35 * (i ? 0.7 : 0.4);
      d.scale.setScalar(q);
    });
    this.tick?.(dt);
  }
  /** It bursts: only a few drops and what was in there, for a moment. */
  pop({ sound = "bubble_pop_2", n = 12 } = {}) {
    if (this.gone) return;
    const g = this.g;
    g.fx.burst(this.pos, n, { y: 0, tile: TILE.dot, colors: ["#bfe8ff", "#e6d2ff", "#fff0c8"], size: 0.07, speed: 1.7, up: 0.4, spread: this.r * 0.7, life: 0.7 });
    g.fx.ring(this.pos, "#dfeaff", this.r * 2.4, 0);
    g.audio.sfx(sound, { pos: this.pos, gain: 0.8 });
    this.remove();
  }
  /** It gets smaller and is gone: whoever dreamt it has woken up by themselves. */
  fade() {
    this.want = 0;
    return this;
  }
  remove() {
    if (this.gone) return;
    this.gone = true;
    this.root.removeFromParent();
    this.dreams.list.delete(this);
    this.onEnd?.();
  }
}

export class Dreams {
  list = new Set();
  constructor(game) {
    this.g = game;
  }
  add(o) {
    const d = new Dream(this, o);
    this.list.add(d);
    return d;
  }
  /** Over the head of an actor. */
  of(actor, thing, o = {}) {
    const q = new V();
    return this.add({ over: () => q.set(actor.pos.x, actor.pos.y + (o.high ?? (actor.headHeight ?? 0.7) * (actor.scaleNow ?? 1)), actor.pos.z), thing, space: actor.body?.space, ...o });
  }
  clear() {
    for (const d of [...this.list]) d.remove();
  }
  present(dt) {
    for (const d of [...this.list]) d.update(dt);
  }
}
