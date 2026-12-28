// Holes somebody has dropped. Whoever steps on one falls in, and comes out of another: children, a muffin, and the hero.
import * as THREE from "three";
import { G, HOLES } from "../render/globals.js";
import { DEEP, Patch, Pit } from "../render/holes.js";
import { ease, lerp, smooth, TAU } from "../core/math.js";
import { over, until } from "../core/co.js";
import { TILE } from "../render/fx.js";

// What comes to light at the edge: earth and what grows on it
const SOIL = { grass: ["#6a452c", "#5f9a34"], sand: ["#dcb878", null], snow: ["#e6edf7", null], stone: ["#8d8a92", null], water: ["#2c4d86", null] };

export class Holes {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.flat = new Set();
    this.onFall = null; // (hole) => a story of its own when the hero falls in; otherwise out of another hole
    g.prop({ update: (dt) => this.update(dt) });
  }
  /** A hole in the ground of the island. `far`: the colour of the daylight at the other end. */
  open(x, z, { r = 0.85, far = "#8fd0ff", glow = "#a58bff", quiet = false, traps = true, now = false, y: floor = null } = {}) {
    const g = this.g;
    if (!g.space.outside) return this.thin(x, z, { r, far, quiet, now, y: floor });
    const gr = g.world.ground,
      y = gr.heightAt(x, z),
      [earth, tuft] = SOIL[gr.surfaceAt(x, z)] ?? SOIL.grass,
      seed = ((this.seed = (this.seed ?? 0) + 1) % 90) + 1;
    if (this.list.length >= HOLES) this.shut(this.list[0]);
    const h = { space: "island", x, y, z, r, traps, k: now ? 1 : 0, want: 1, pos: new THREE.Vector3(x, y, z), headHeight: 0, pit: new Pit(g.root, { x, y, z, r, floor: (a, b) => gr.heightAt(a, b), far, glow, earth, tuft, seed }) };
    h.pit.size(h.k);
    this.list.push(h);
    if (!quiet) {
      g.audio.sfx("hole_open", { pos: h.pos, rate: 1.25 - r * 0.3 });
      g.fx.burst(h.pos, 9, { y: 0.1, tile: TILE.crumb, colors: [earth, "#4a2c18"], size: 0.12, speed: 1.6, up: 2.6, g: -8, life: 0.7, spread: r * 0.8 });
    }
    return h;
  }
  /** Indoors there is no earth to dig in: there a hole lies on the floor like a rug. */
  thin(x, z, { r, far, quiet, now, y }) {
    const g = this.g,
      patch = this.patch({ r: 0.001, far }),
      h = { space: g.space.id, x, y: y ?? g.space.floor(x, z, g.player.pos.y + 0.2) + 0.03, z, r, traps: false, k: now ? 1 : 0, want: 1, flat: true, headHeight: 0 };
    h.pos = new THREE.Vector3(x, h.y, z);
    patch.mesh.position.copy(h.pos);
    patch.mesh.rotation.x = -Math.PI / 2;
    h.pit = { size: (k) => (patch.r = r * k), remove: () => patch.remove() };
    h.pit.size(h.k);
    this.list.push(h);
    if (!quiet) g.audio.sfx("hole_open", { pos: h.pos });
    return h;
  }
  /** Closes like an eye, and there is only grass left. */
  close(h, quiet = false) {
    if (!h || h.want === 0) return;
    h.want = 0;
    if (!quiet) this.g.audio.sfx("hole_close", { pos: h.pos });
  }
  shut(h) {
    h.pit.remove();
    this.list = this.list.filter((q) => q !== h);
  }
  clear() {
    this.onFall = null;
    this.busy = false;
    for (const h of [...this.list]) this.shut(h);
    for (const p of this.flat) p.remove();
    this.flat.clear();
  }
  /** A thin one that can lie on a floor, sit on a wall and be thrown. */
  patch(o) {
    const p = new Patch(this.g.root, o),
      off = p.remove.bind(p);
    p.remove = () => (this.flat.delete(p), off());
    this.flat.add(p);
    return p;
  }
  /** Room for a hole of this size near the hero, straight ahead if there is any: { x, z }, or null. */
  room(r, d = r + 1.45) {
    const g = this.g,
      p = g.player,
      s = g.space,
      q = new THREE.Vector3();
    for (const far of [d, d * 0.8, d * 1.3])
      for (let i = 0; i < 15; i++) {
        const a = p.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42,
          x = p.pos.x + Math.sin(a) * far,
          z = p.pos.z + Math.cos(a) * far,
          y = s.floor(x, z, p.pos.y + 0.4);
        if (Math.abs(y - p.pos.y) > (s.outside ? 0.9 : 0.12) || (s.outside && s.water(x, z) > y - 0.05)) continue;
        s.solids.push(q.set(x, y + 0.05, z), r * 1.1, 1);
        if (Math.hypot(q.x - x, q.z - z) > 0.01) continue;
        if ([...g.bodies].some((b) => b.space === s.id && b.actor.shown && !b.hidden && Math.hypot(b.pos.x - x, b.pos.z - z) < r + 0.2 && b !== g.muffin)) continue;
        return { x, z };
      }
    return null;
  }
  /** The hole nearest to a point. */
  near(p, r = 1e9, but = null) {
    let best = null;
    for (const h of this.list) {
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (h !== but && h.want && d < r) (r = d), (best = h);
    }
    return best;
  }
  other(h) {
    const l = this.list.filter((q) => q !== h && q.want && q.k > 0.6);
    return l[(Math.random() * l.length) | 0] ?? h;
  }
  update(dt) {
    const U = G.uHoles.value,
      g = this.g;
    let n = 0;
    for (const h of [...this.list]) {
      h.k = h.want ? Math.min(1, h.k + dt * 3.4) : Math.max(0, h.k - dt * 3.8);
      if (!h.want && h.k === 0) {
        this.shut(h);
        continue;
      }
      const k = h.want ? ease.outBack(h.k) : smooth(0, 1, h.k);
      h.pit.size(k);
      if (!h.flat && n < HOLES) U[n++].set(h.x, h.y, h.z, h.r * Math.max(0.001, k));
    }
    G.uHoleN.value = n;
    for (let i = n; i < HOLES; i++) U[i].y = -999;
    for (const h of this.list) {
      if (h.k < 0.9 || !h.want || h.space !== g.space.id) continue;
      const p = g.player;
      if (p.free && !p.ride && !p.aloft && !g.cutscene && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < h.r * 0.74 && Math.abs(p.pos.y - h.y) < 0.35 && !this.busy && !g.story?.locked) {
        this.busy = true;
        g.sched.run(this.hero(h));
      }
      if (!h.traps || g.cutscene) continue;
      for (const b of g.bodies) if (this.catches(b, h)) g.sched.run(this.drop(b, h));
    }
  }
  catches(b, h) {
    return b.space === "island" && b.on !== false && !b.hidden && !b.held && !b.busy && !b.falling && !b.hover && b.grounded && b.actor.shown && (b.kid || b === this.g.muffin) && (b.spared ?? 0) < this.g.time && Math.hypot(b.pos.x - h.x, b.pos.z - h.z) < h.r * 0.72 && Math.abs(b.pos.y - h.y) < 0.5;
  }
  /** Somebody else falls in, and is spat out where nobody expects it. */
  *drop(b, h, out = null, { hang = 0.14, wait = 0.55, to = null, up = 1.25 } = {}) {
    const g = this.g,
      a = b.actor,
      was = b.busy;
    b.falling = b.held = b.busy = true;
    b.stop();
    a.feel?.("surprised");
    a.gesture?.("gasp");
    const x = b.pos.x,
      z = b.pos.z;
    try {
      yield* over(hang, (k) => b.pos.set(lerp(x, h.x, k), Math.max(b.pos.y, h.y), lerp(z, h.z, k)));
      g.audio.sfx("hole_fall", { pos: h.pos, gain: 0.7, vary: 0.12 });
      let v = 0;
      b.grounded = false;
      yield* until((dt) => ((v += 17 * dt), (b.pos.y -= v * dt), b.pos.y < h.y - DEEP), 1.5);
      b.hidden = true;
      a.shown = false;
      yield wait;
      yield* this.pop(b, out ?? this.other(h), { to, up });
    } finally {
      b.hidden = b.falling = b.held = false;
      b.busy = was;
      b.spared = g.time + 7;
      b.wasNear = undefined;
      b.grounded = true;
      a.feel?.("happy");
    }
  }
  /** Up like a cork, and down beside the hole. */
  *pop(b, h, { to = null, up = 1.25, yaw = null } = {}) {
    const g = this.g,
      a = b.actor,
      ang = Math.random() * TAU,
      w = to ?? { x: h.x + Math.sin(ang) * (h.r + 0.6), z: h.z + Math.cos(ang) * (h.r + 0.6) },
      T = 0.42 + up * 0.32,
      floor = g.spaces.island.floor(w.x, w.z, h.y + 1);
    b.place(h.x, h.z, yaw ?? Math.atan2(w.x - h.x, w.z - h.z), h.y - 1.1, "island");
    b.hidden = false;
    a.shown = true;
    b.grounded = false;
    b.wasNear = undefined;
    g.audio.sfx("hole_pop", { pos: h.pos, vary: 0.1 });
    g.fx.burst(h.pos, 8, { y: 0.2, tile: TILE.crumb, color: "#6b4426", size: 0.1, speed: 1.4, up: 3.4, g: -9, life: 0.7, spread: h.r * 0.5 });
    a.gesture?.("whee");
    yield* over(T, (k) => arc(b.pos, h, w, floor, up, k));
    b.pos.set(w.x, floor, w.z);
    a.land?.(1);
    b.grounded = true;
    g.fx.puff(b.pos, { n: 4, size: 0.3, color: "#fff6e4", y: 0.1 });
  }

  // --- The hero ----------------------------------------------------------------------------------------------------------------
  *hero(h) {
    try {
      const own = this.onFall?.(h);
      if (own) yield* own;
      else if (this.other(h) !== h) yield* this.through(h, this.other(h));
    } finally {
      this.busy = false;
    }
  }
  /** Down the one and up of the other. `mid`: what happens in between, with the picture closed. */
  *through(h, out, { mid = null, to = null, yaw = null, slow = false } = {}) {
    const g = this.g;
    yield* g.scene((function* () {
      yield* this.sink(h, { slow });
      if (mid) yield* mid();
      const o = typeof out === "function" ? out() : out;
      yield* this.rise(o, { to, yaw });
    }).call(this));
  }
  /** The hero falls: a moment in the air first, when the slowest of all thoughts arrives. */
  *sink(h, { slow = false, cam = true } = {}) {
    const g = this.g,
      p = g.player,
      a = g.hero,
      beat = (s) => (g.fast ? 0.01 : s),
      x = p.pos.x,
      z = p.pos.z,
      y0 = Math.max(p.pos.y, h.y),
      yaw = g.cam.yaw;
    p.aloft = true;
    a.feel("surprised");
    a.gesture("gasp");
    if (cam) {
      const S = g.cam.portrait ? 1.25 : 1,
        at = [h.x, h.y + 0.15, h.z],
        from = (w) => [h.x + Math.sin(yaw + w) * 2.3 * S, h.y + 2.7 * S, h.z + Math.cos(yaw + w) * 2.3 * S],
        sides = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.7, -2.7].map((w) => [from(w), Math.abs(w) * 0.06]); // indoors somebody may be in the way
      g.cam.cut(g.cam.best(sides, [new THREE.Vector3(...at)], [a]), at, 50, 0.35);
    }
    yield* over(beat(slow ? 0.75 : 0.26), (k) => p.pos.set(lerp(x, h.x, ease.out(k)), y0 + 0.16 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5), lerp(z, h.z, ease.out(k))));
    g.audio.sfx("hole_fall", { pos: h.pos });
    let v = 0,
      shut = false;
    a.stopGestures();
    a.gesture("whee");
    yield* until((dt) => {
      v += 15 * dt;
      p.pos.y -= v * dt;
      p.yaw += dt * 3;
      if (!shut && p.pos.y < h.y - 0.7) (shut = true), g.sched.run(g.iris(false, 0.34, { pos: new THREE.Vector3(h.x, h.y - 2, h.z), headHeight: 0 }));
      return p.pos.y < h.y - DEEP - 0.4;
    }, 1.4);
    g.engine.post.u.uIris.value.set(0.5, 0.5, 0, 1);
    yield 0.05;
  }
  /** And out again like a cork. */
  *rise(h, { to = null, yaw = null, up = 1.5, cam = true } = {}) {
    const g = this.g,
      p = g.player,
      a = g.hero,
      ang = yaw ?? g.cam.yaw + Math.PI + 0.5,
      w = to ?? { x: h.x + Math.sin(ang) * (h.r + 0.75), z: h.z + Math.cos(ang) * (h.r + 0.75) },
      floor = g.spaces.island.floor(w.x, w.z, h.y + 1),
      T = g.fast ? 0.02 : 0.42 + up * 0.36;
    if (g.space.id !== "island") g.setSpace("island");
    p.aloft = true;
    p.place(h.x, h.z, ang, h.y - 1.3);
    g.cam.behind(ang); // when the scene is over
    if (cam) {
      const S = g.cam.portrait ? 1.3 : 1,
        c = Math.atan2(w.x - h.x, w.z - h.z) - 0.75,
        q = [h.x + Math.sin(c) * 4.1 * S, 0, h.z + Math.cos(c) * 4.1 * S];
      q[1] = Math.max(h.y + 1.1, g.world.ground.heightAt(q[0], q[2]) + 0.5);
      g.cam.cut(q, [lerp(h.x, w.x, 0.5), h.y + 0.75, lerp(h.z, w.z, 0.5)], 48);
    }
    g.cam.snap();
    yield 0.05;
    g.sched.run(g.iris(true, 0.4, { pos: h.pos, headHeight: 0.4 }));
    yield g.fast ? 0.01 : 0.28;
    g.audio.sfx("hole_pop", { pos: h.pos });
    g.fx.burst(h.pos, 12, { y: 0.2, tile: TILE.crumb, color: "#6b4426", size: 0.12, speed: 1.6, up: 4, g: -9, life: 0.8, spread: h.r * 0.5 });
    a.stopGestures();
    a.gesture("whee");
    a.feel("joy");
    yield* over(T, (k) => arc(p.pos, h, w, floor, up, k));
    p.aloft = false;
    p.place(w.x, w.z, ang);
    a.land(1.1);
    g.audio.sfx("land_soft_1", { pos: p.pos });
    g.fx.puff(p.pos, { n: 6, size: 0.34, color: "#fff6e4", y: 0.1 });
    if (this.g.muffin.on && this.g.muffin.mode === "follow") this.g.muffin.beside();
    yield g.fast ? 0.01 : 0.45;
  }
}

/** Straight up out of the hole first, and only then to the side. */
function arc(p, h, w, floor, up, k) {
  const s = smooth(0.3, 1, k),
    peak = h.y + up;
  p.x = lerp(h.x, w.x, s);
  p.z = lerp(h.z, w.z, s);
  const u = 0.52;
  p.y = k < u ? lerp(h.y - 1.1, peak, 1 - (1 - k / u) ** 2) : lerp(peak, floor, ((k - u) / (1 - u)) ** 2);
}
