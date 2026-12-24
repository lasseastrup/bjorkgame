// Nullermænd. What is brushed out of a cat is not gone: it opens its eyes and moves in under the furniture.
// They are shy. Only somebody who stands quite still, or hides in the bush, gets to see them, and then they come closer
// and closer. Each of them has found something down there and is very proud of it: a button, a coin, a bit of red wool.
import { damp } from "../core/math.js";
import { TILE } from "../render/fx.js";

/** Under what, and where they come out: seen from the middle of the shop. */
const HOMES = [
  { in: [-1.75, -4.0], out: [-1.55, -3.05] }, // the window seat
  { in: [2.55, -1.7], out: [2.35, -0.65] }, // the counter
  { in: [-1.42, 3.2], out: [-0.7, 2.55] }, // the toy box
  { in: [-4.62, 1.4], out: [-3.6, 1.1] }, // the wardrobe
  { in: [-3.95, -1.25], out: [-2.55, -1.35] }, // Mormor's chair
];
const SMALL = 0.35;

class Nuller {
  constructor(fluff, b, i) {
    Object.assign(this, { fluff, b, g: fluff.g, home: HOMES[i % HOMES.length], alive: false, state: "in", t: 2 + 3 * Math.random(), size: 1 });
    this.hide();
  }
  get actor() {
    return this.b.actor;
  }
  at([x, z]) {
    const o = this.fluff.shop.origin;
    return { x: o.x + x, z: o.z + z };
  }
  hide() {
    const b = this.b;
    b.stop();
    b.hidden = true;
    b.actor.shown = false;
  }
  /** On stage: it stays where it is put, until live(). */
  show(pos) {
    const b = this.b;
    this.alive = false;
    b.brain = null;
    b.stop();
    b.held = true;
    b.hidden = false;
    b.actor.shown = true;
    b.pos.copy(pos);
  }
  /** Off it goes, home under the furniture. */
  live(there = false) {
    const b = this.b,
      a = b.actor;
    this.alive = true;
    b.held = false;
    a.awake = 1;
    a.scaleNow = this.size;
    a.lookAt(null);
    a.feel("happy");
    b.brain = (_, dt) => this.think(dt);
    if (there) {
      const q = this.at(this.home.in);
      b.place(q.x, q.z, 0, this.fluff.shop.origin.y, "shop"); // under it, not on top of it
      this.to("in", 1 + 6 * Math.random());
      this.hide();
    } else {
      b.grounded = true;
      b.hop(3.2);
      this.run();
    }
  }
  to(state, t = 0) {
    this.state = state;
    this.t = t;
  }
  squeak(n, gain = 0.5) {
    this.g.audio.sfx(`fluff_${n}`, { pos: this.b.pos, gain, vary: 0.12 });
  }
  run() {
    const q = this.at(this.home.in);
    this.b.go(q.x, q.z, { speed: 4.2, near: 0.12, timeout: 4, snap: false });
    this.b.actor.lookAt(null);
    this.to("run");
  }
  think(dt) {
    const g = this.g,
      { b, home } = this,
      a = b.actor,
      p = g.player,
      d = b.dist(p.pos),
      calm = (p.stillT > 1.4 || p.bush || p.locked > 0) && !g.cutscene;
    this.t -= dt;
    // Small while it squeezes in under something
    const under = this.state === "in" || (this.state === "run" && b.dist(this.at(home.in)) < 0.7);
    a.scaleNow = damp(a.scaleNow, this.size * (under ? SMALL : 1), 9, dt);
    if (this.state === "in") {
      if (this.t > 0) return;
      if (!calm || d < 1.1 || g.space.id !== "shop") return this.to("in", 0.6 + Math.random());
      b.hidden = false;
      a.shown = true;
      a.scaleNow = SMALL;
      const o = this.at(home.out),
        q = this.at(home.in);
      b.go(q.x + (o.x - q.x) * 0.62, q.z + (o.z - q.z) * 0.62, { speed: 0.8, near: 0.08, timeout: 3, snap: false });
      a.feel("happy");
      a.lookAt(() => p.pos);
      this.squeak(2, 0.35);
      return this.to("peek", 1.8 + Math.random());
    }
    if (this.state === "run") {
      if (b.target) return;
      this.hide();
      return this.to("in", 4 + 6 * Math.random());
    }
    // Somebody moved!
    if (!calm && d < 3.4 && (p.speed > 0.6 || !p.grounded)) {
      a.feel("scared");
      this.squeak(1);
      g.fx.puff(b.pos, { color: "#cfc8dc", n: 4, size: 0.1, y: 0.05, speed: 0.6 });
      b.hop(2.2);
      return this.run();
    }
    if (this.t > 0 || b.target) return;
    if (this.state === "peek") {
      const o = this.at(home.out);
      b.go(o.x, o.z, { speed: 1.1, near: 0.1, timeout: 3, snap: false });
      return this.to("out", 2 + 2 * Math.random());
    }
    // … closer, and a little closer
    if (calm && d > 0.72 && d < 5) {
      const k = Math.min(0.75, d - 0.62) / d;
      b.go(b.pos.x + (p.pos.x - b.pos.x) * k + (Math.random() - 0.5) * 0.4, b.pos.z + (p.pos.z - b.pos.z) * k + (Math.random() - 0.5) * 0.4, { speed: 1.2, near: 0.08, timeout: 2, snap: false });
      if (Math.random() < 0.35) a.play("roll");
      return this.to("out", 0.9 + 1.4 * Math.random());
    }
    if (d < 0.9) {
      a.facePoint(p.pos);
      a.lookAt(() => ({ x: p.pos.x, y: p.pos.y + 0.8, z: p.pos.z }));
      if (!this.met) {
        this.met = true;
        a.feel("love");
        g.fx.emote(a, TILE.heart, { color: "#ff8fb0", y: 0.26, size: 0.16, life: 1.4 });
        g.stardust?.(b.pos, 0.12, 6);
      }
      a.gesture(Math.random() < 0.5 ? "wave" : "hop");
      this.squeak(3, 0.4);
      return this.to("out", 2.4 + 2 * Math.random());
    }
    if (d > 6) return this.run();
    this.to("out", 1 + Math.random());
  }
}

export class Fluff {
  constructor(pets) {
    this.pets = pets;
    this.g = pets.g;
    this.list = [];
    this.n = this.turn = 0;
  }
  get shop() {
    return this.pets.home.shop;
  }
  /** As many as the cat has been brushed, and one that is still in her coat. */
  async load() {
    const n = Math.min(HOMES.length, this.g.state.cared.frumis ?? 0);
    await Promise.all(Array.from({ length: n + 1 }, () => this.make()));
    this.list.slice(0, n).forEach((f) => f.live(true));
  }
  async make() {
    const i = this.n++,
      b = await this.g.bring(`nullermand${i}`, { model: "nullermand", space: "shop", radius: 0.08, speed: 1.2, solid: false, reach: 16, actor: { found: i % 3 } });
    const f = new Nuller(this, b, i);
    this.list.push(f);
    return f;
  }
  /** The one that is brushed out now. When all the furniture is taken, somebody has crept back into the cat's basket. */
  next() {
    const f = this.list.find((q) => !q.alive) ?? this.list[this.turn++ % this.list.length];
    if (this.n <= HOMES.length) this.make().catch(() => {});
    return f;
  }
}
