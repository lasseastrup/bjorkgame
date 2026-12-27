// Fruit. Shake the tree, and one falls out of it with its colours on. Then it can be eaten, a bite for every press.
// Plums are plums: they make themselves heard a little later. A cherry stone can be spat a long way, and where the core
// of an apple lands, a very small tree comes up.
import { G } from "../render/globals.js";
import { item, become } from "../game/items.js";
import { clamp, damp, lerp, flat, v3, TAU, TILE } from "./kit.js";

const BITE = ["bite_1", "bite_2", "bite_3"],
  BERRY = ["squish_1", "squish_2"];
/** next: what is left after each bite (null: nothing). rest: what becomes of the last bit. */
const KINDS = {
  apple: { label: "Æble", size: 1.5, r: 0.115, next: ["apple2", "apple1", "apple0"], sfx: BITE, crumb: ["#fff3cf", "#e8473d"], rest: "core" },
  pear: { label: "Pære", size: 1.45, r: 0.12, next: ["pear2", "pear1", "pear0"], sfx: BITE, crumb: ["#fffbe6", "#f0d24a"], rest: "core" },
  plum: { label: "Blomme", size: 1.6, r: 0.1, next: ["plum2", "plum1", "plum0"], sfx: BERRY, crumb: ["#f7b445", "#8a5cc4"], rest: "prut" },
  cherry: { label: "Kirsebær", size: 1.75, r: 0.075, next: ["cherry1", "cherry0"], sfx: BERRY, crumb: ["#d2172f", "#ff6a7a"], rest: "spit" },
  strawberry: { label: "Jordbær", size: 1.55, r: 0.1, next: ["strawberry1", null], sfx: BERRY, crumb: ["#ee3f46", "#ffb9b4"] },
  raspberry: { label: "Hindbær", size: 1.7, r: 0.09, next: [null], sfx: BERRY, crumb: ["#e8325f", "#f4668d"] },
};
export const FRUIT = Object.keys(KINDS);
const LEAF = ["#5f9c42", "#74ad4a", "#8fbf55", "#4f8a3c"];

export class Fruit {
  constructor(story) {
    const g = (this.game = story.game);
    this.story = story;
    this.from = []; // trees, bushes and beds: { kind, tree, x, y, z, r, hang: [Vector3] }
    this.lying = []; // what has fallen down
    this.sprouts = [];
    this.held = null;
    this.spot = v3();
    this.find();
    // One button for all of it: it shows what hangs here, then what lies here, then what is in the hand
    g.act({ space: "island", r: 99, prio: -0.45, h: 1.35, icon: "apple", label: "", pos: () => this.reach(), when: () => !this.held && this.quiet(), run: () => this.shake(this.near) });
    this.tree = g.actions.at(-1);
    g.act({ space: "island", r: 1.9, prio: 0.35, h: 0.75, icon: "apple", label: "Spis", pos: () => this.ripe()?.mesh.position, when: () => !this.held && this.quiet(), run: () => this.take(this.ripe()) });
    this.ground = g.actions.at(-1);
    g.act({ space: "island", r: 1, prio: -0.95, h: 1.75, icon: "apple", label: "Spis", pos: () => g.player.pos, when: () => this.held?.ready && !this.held.busy, run: () => this.bite() });
    this.hand = g.actions.at(-1);
    g.prop({ update: (dt) => this.update(dt) });
  }
  /** Where on the island something hangs that can be eaten. */
  find() {
    const W = this.game.world;
    for (const k of W.kinds) {
      const kind = k.name.replace(/\d$/, ""),
        hang = k.lods.fruits;
      if (!KINDS[kind] || !hang?.length) continue;
      const tree = kind !== "raspberry";
      for (const [x, y, z, s, c, n] of W.items[k.name]) this.from.push({ kind, tree, x, y, z, r: tree ? 4.1 : 1.8 * s, hang: hang.map((q) => v3(x + (c * q[0] + n * q[2]) * s, y + q[1] * s, z + (c * q[2] - n * q[0]) * s)) });
    }
    for (const [name, p] of Object.entries(this.story.place.at)) {
      if (!name.startsWith("strawberry_bed") || !p) continue;
      const q = p.root.position,
        hang = Object.keys(p.meta.spots ?? {}).filter((s) => s.startsWith("ripe")).map((s) => p.spot(s)).map((s) => v3(s.x, s.y, s.z));
      if (hang.length) this.from.push({ kind: "strawberry", bed: true, x: q.x, y: q.y, z: q.z, r: 2.1, hang });
    }
  }
  /** Not in the middle of a game, a lesson or a story. */
  quiet() {
    const g = this.game;
    return !g.player.ride && !this.story.active?.busy && !this.story.locked && !this.story.place.gulls?.ice;
  }
  reach() {
    const p = this.game.player.pos;
    let best = null,
      bd = 1e9;
    for (const f of this.from) {
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < f.r && d < bd && Math.abs(f.y - p.y) < 2) (bd = d), (best = f);
    }
    this.near = best;
    if (!best) return null;
    if (this.tree.icon !== best.kind) (this.tree.icon = best.kind), (this.tree.label = KINDS[best.kind].label);
    return this.spot.set(best.x, p.y, best.z);
  }
  ripe() {
    const p = this.game.player.pos;
    let best = null,
      bd = 1.9;
    for (const f of this.lying) {
      const d = f.taken || !f.down ? 9 : flat(f.mesh.position, p);
      if (d < bd) (bd = d), (best = f);
    }
    if (best && this.ground.icon !== best.kind) this.ground.icon = best.kind;
    return best;
  }

  // --- Down it comes -------------------------------------------------------------------------------------
  *shake(f) {
    if (!f) return;
    const g = this.game,
      p = g.player,
      h = g.hero,
      free = p.lock();
    // Up to the trunk first, so that there is something to hold on to
    if (f.tree && !f.bed && Math.hypot(f.x - p.pos.x, f.z - p.pos.z) > 1.15) {
      const w = p.walkTo(f.x, f.z, { speed: 4.2, near: 1.05 });
      yield () => w.done || w.t > 0.85;
      p.auto = null;
    }
    const a = Math.atan2(f.x - p.pos.x, f.z - p.pos.z);
    p.yaw = a;
    h.gesture(f.bed ? "pick" : "shake");
    if (f.tree) g.audio.sfx("tree_shake", { pos: p.pos, gain: 0.9 });
    else g.audio.sfx(["bush_rustle_1", "bush_rustle_2", "bush_rustle_3"], { pos: p.pos, gain: 0.8 });
    if (!f.bed) this.wobble = { t: 0, x: f.x, z: f.z, k: f.tree ? 1 : 0.7 };
    yield 0.32;
    // The one that hangs lowest on this side
    const side = v3(p.pos.x + Math.sin(a) * 0.7, p.pos.y + 1.6, p.pos.z + Math.cos(a) * 0.7),
      l = f.hang.map((q) => [Math.hypot(q.x - side.x, q.z - side.z) + Math.abs(q.y - side.y) * 0.45 + Math.random() * 0.5, q]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
    this.drop(f, l[0], p.pos, 1.05, a);
    if (f.tree) {
      const q = l[0];
      g.fx.burst(q, 9, { y: 0, spread: 1.2, tile: TILE.leaf, colors: LEAF, size: 0.15, speed: 0.7, up: 0.3, lift: 0.1, g: 1.1, drag: 1.4, life: 2.4, add: 0, sway: 0.9, out: 0.6 });
    }
    // Every now and then there is one for somebody small as well. He looks up at the wrong moment
    const m = g.muffin;
    if (f.tree && m?.on && flat(m.pos, p.pos) < 7 && !this.lying.some((q) => q.gift) && (!(g.stats.fr_bonk > 0) || Math.random() < 0.3)) g.sched.run(this.bonk(f, l[1] ?? l[0]));
    yield 0.35;
    free();
  }
  /** Lets go of one: a little arc, a bounce or two, and then it lies there. */
  drop(f, from, near, reach, yaw, { gift = false } = {}) {
    const g = this.game,
      K = KINDS[f.kind],
      mesh = item(f.kind, K.size),
      s = (Math.random() < 0.5 ? -1 : 1) * (1.15 + Math.random() * 0.45);
    // To one side of whoever stands there, where it can be seen from behind as well, and not in the box of boards
    let x = near.x + Math.sin(yaw + s) * reach,
      z = near.z + Math.cos(yaw + s) * reach;
    if (f.bed) (x = near.x + Math.sin(yaw + 1.5 * Math.sign(s)) * 0.7), (z = near.z + Math.cos(yaw + 1.5 * Math.sign(s)) * 0.7);
    mesh.position.copy(from);
    mesh.rotation.set(0, Math.random() * TAU, 0);
    g.root.add(mesh);
    const y = g.space.floor(x, z, near.y + 1) + K.r,
      up = from.y < y + 1.2 ? 3.6 : 0.4, // out of a bed or a bush it has to hop
      G9 = 13,
      T = (up + Math.sqrt(up * up + 2 * G9 * Math.max(0, from.y - y))) / G9;
    const o = { kind: f.kind, mesh, r: K.r, t: 0, bounces: 0, down: false, gift, v: v3((x - from.x) / T, up, (z - from.z) / T), spin: v3(Math.random() * 6 - 3, 0, Math.random() * 6 - 3) };
    this.lying.push(o);
    while (this.lying.length > 7) this.away(this.lying.find((q) => !q.taken) ?? this.lying[0]);
    if (f.tree) g.audio.sfx("apple", { pos: v3(x, y, z), gain: 0.9, delay: Math.max(0, T - 0.4) });
    else g.audio.sfx("bounce_1", { pos: from, gain: 0.35, rate: 1.5 });
    return o;
  }
  *bonk(f, from) {
    const g = this.game,
      m = g.muffin;
    yield 0.35;
    const o = this.drop(f, from, m.pos, 0, 0, { gift: true });
    const top = v3(m.pos.x, m.pos.y + 0.62, m.pos.z),
      fall = Math.sqrt((2 * Math.max(0.2, from.y - top.y)) / 13);
    o.v.set((top.x - from.x) / fall, 0, (top.z - from.z) / fall);
    m.actor.lookAt?.(() => o.mesh.position);
    yield fall;
    // … bonk
    o.v.set((Math.random() - 0.5) * 1.4, 2.6, (Math.random() - 0.5) * 1.4);
    g.audio.sfx("bounce_1", { pos: m.pos, gain: 0.6, rate: 0.9 });
    m.startle?.();
    g.fx.burst(top, 8, { y: 0, tile: TILE.star, size: 0.14, speed: 1.6 });
    m.actor.lookAt?.(null);
    yield () => o.down;
    yield 0.5;
    if (!this.lying.includes(o)) return;
    m.hop?.(3);
    yield 0.35;
    this.away(o);
    g.audio.sfx("muffin_munch", { pos: m.pos, gain: 0.8 });
    g.fx.burst(m.pos, 7, { y: 0.3, tile: TILE.crumb, colors: KINDS[o.kind].crumb, size: 0.06, add: 0, up: 1, speed: 0.8, g: 6 });
    g.fx.hearts(m.pos, 3, 0.7);
    this.once("fr_bonk");
  }
  away(o) {
    const i = this.lying.indexOf(o);
    if (i >= 0) this.lying.splice(i, 1);
    this.game.root.remove(o.mesh);
  }

  // --- Eating it -----------------------------------------------------------------------------------------
  *take(o) {
    if (!o || o.taken) return;
    const g = this.game,
      p = g.player,
      h = g.hero,
      q = o.mesh.position,
      free = p.lock();
    o.taken = true;
    if (flat(q, p.pos) > 0.15) p.yaw = Math.atan2(q.x - p.pos.x, q.z - p.pos.z);
    h.gesture("pick");
    yield 0.3;
    this.lying.splice(this.lying.indexOf(o), 1);
    g.audio.sfx("leaves_1", { pos: p.pos, gain: 0.35, rate: 1.4 });
    this.held = { kind: o.kind, mesh: o.mesh, n: 0, x: 0, t: 0, from: q.clone(), way: 0, busy: false };
    yield 0.34;
    if (this.held) this.held.ready = true;
    free();
    if (this.held) yield* this.bite();
  }
  *bite() {
    const g = this.game,
      c = this.held,
      h = g.hero;
    if (!c || c.busy) return;
    const K = KINDS[c.kind],
      next = K.next[c.n];
    c.busy = true;
    h.gesture("lick");
    yield 0.24;
    if (this.held !== c) return;
    c.n++;
    c.x = 1;
    this.chew = 0.75;
    g.audio.sfx(K.sfx, { pos: h.pos, gain: 0.95, vary: 0.06 });
    g.fx.burst(c.mesh.position, 7, { y: 0, spread: 0.06, tile: TILE.crumb, colors: K.crumb, size: 0.05, add: 0, up: 0.8, speed: 0.8, g: 6 });
    if (next) become(c.mesh, next);
    else c.mesh.visible = false;
    yield 0.4;
    c.busy = false;
    if (this.held !== c || c.n < K.next.length) return;
    // All gone
    c.busy = true;
    c.ready = false;
    h.feel("joy");
    g.fx.hearts(h.pos, 5, 1);
    g.stardust(h.pos, 0.1, 5);
    g.stats.fruit = (g.stats.fruit ?? 0) + 1;
    const first = !(g.stats[`ate_${c.kind}`] > 0);
    g.stats[`ate_${c.kind}`] = (g.stats[`ate_${c.kind}`] ?? 0) + 1;
    yield 0.35;
    if (this.held === c) yield* this.rest(c, K.rest);
    this.gone();
    if (first && FRUIT.every((k) => g.stats[`ate_${k}`] > 0)) yield* this.salad();
  }
  *rest(c, what) {
    const g = this.game,
      h = g.hero,
      p = g.player,
      a = p.yaw,
      from = c.mesh.position.clone();
    if (what === "spit") {
      // Breathe in … and as far as it will go
      h.gesture("spit");
      yield 0.42;
      const n = Math.round(lerp(2, 9, Math.random() ** 1.4)),
        best = g.stats.spit ?? 0,
        to = v3(from.x + Math.sin(a) * n * 0.62, 0, from.z + Math.cos(a) * n * 0.62);
      to.y = g.space.floor(to.x, to.z, p.pos.y + 2) + 0.03;
      g.audio.sfx("spit", { pos: h.pos });
      this.release(c);
      g.root.add(c.mesh);
      from.copy(this.mouth());
      let t = 0;
      const T = 0.42 + n * 0.035;
      yield (dt) => {
        t = Math.min(1, t + dt / T);
        c.mesh.position.lerpVectors(from, to, t);
        c.mesh.position.y += Math.sin(Math.PI * t) * (0.35 + n * 0.06);
        c.mesh.rotation.x += dt * 14;
        return t >= 1;
      };
      g.fx.dust(to, 5, "grass", 0.5);
      g.root.remove(c.mesh);
      g.stats.spit = Math.max(best, n);
      g.ui.toast({ ic: "cherry", text: `${n} skridt!`, sub: best && n > best ? "Ny rekord!" : "Så langt fløj stenen" });
      if (n > best) g.audio.sfx("ui_star", { gain: 0.6 }), h.gesture("cheer");
      return;
    }
    if (!what) return void h.gesture("cheer", { speed: 1.3 });
    // Over the shoulder
    h.gesture("throw", { speed: 1.2 });
    yield 0.2;
    this.release(c);
    g.root.add(c.mesh);
    const s = a + Math.PI + (Math.random() - 0.5) * 0.9,
      to = v3(from.x + Math.sin(s) * 1.9, 0, from.z + Math.cos(s) * 1.9);
    to.y = g.space.floor(to.x, to.z, p.pos.y + 1.5) + 0.05;
    let t = 0;
    g.audio.sfx("brush_swing_1", { pos: h.pos, gain: 0.35, rate: 1.4 });
    yield (dt) => {
      t = Math.min(1, t + dt / 0.6);
      c.mesh.position.lerpVectors(from, to, t);
      c.mesh.position.y += Math.sin(Math.PI * t) * 0.9;
      c.mesh.rotation.x -= dt * 9;
      c.mesh.rotation.z += dt * 5;
      return t >= 1;
    };
    g.root.remove(c.mesh);
    g.fx.dust(to, 5, "grass", 0.6);
    g.audio.sfx("land_soft_1", { pos: to, gain: 0.35, rate: 1.5 });
    if (what === "core") g.sched.run(this.sprout(to));
    else g.sched.run(this.prut());
  }
  /** Where the core fell. (It is not a tree yet. But it has decided to be one.) */
  *sprout(at) {
    const g = this.game;
    if (g.space.surface?.(at.x, at.z, at.y) === "water" || g.world.ground.waterAt(at.x, at.z) > at.y) return;
    yield 0.9;
    const m = item("sprout", 0.01),
      s = { m, t: 0, x: at.x, z: at.z };
    m.position.set(at.x, at.y - 0.05, at.z);
    m.rotation.y = Math.random() * TAU;
    g.root.add(m);
    this.sprouts.push(s);
    if (this.sprouts.length > 8) g.root.remove(this.sprouts.shift().m);
    g.audio.sfx("bubble_pop_1", { pos: at, gain: 0.45, rate: 1.3 });
    g.fx.burst(at, 9, { y: 0.15, tile: [TILE.leaf, TILE.spark], colors: LEAF, size: 0.1, speed: 1.1, add: 0.2 });
    if (g.muffin?.on && flat(g.muffin.pos, at) < 9) this.once("fr_sprout");
  }
  /** Plums … */
  *prut() {
    const g = this.game,
      n = g.stats.ate_plum ?? 1;
    if (n > 1 && Math.random() < 0.45) return;
    yield 1.5;
    if (!g.space.outside || g.cutscene || g.player.bush) return;
    const h = g.hero,
      a = g.player.yaw + Math.PI;
    g.audio.sfx(["prut_1", "prut_2", "prut_3"], { pos: h.pos, gain: 0.75 });
    h.hopStretch(0.6);
    g.fx.puff(v3(h.pos.x + Math.sin(a) * 0.32, h.pos.y + 0.25, h.pos.z + Math.cos(a) * 0.32), { color: "#c9a6ff", n: 8, size: 0.32 });
    h.feel("surprised");
    g.stats.farts = (g.stats.farts ?? 0) + 1;
    yield 0.6;
    h.feel("joy");
    h.gesture("laugh");
    if (g.muffin?.on) g.muffin.actor.gesture?.("laugh");
  }
  /** Every kind there is on the island, all in one stomach. */
  *salad() {
    const g = this.game;
    yield 0.8;
    yield () => !g.talking && !g.cutscene;
    if (g.muffin?.on) yield* g.say("fr_all", { actor: g.muffin.actor, mood: "joy" });
    if (g.state.hats.includes("jordbaer")) return;
    g.state.hats.push("jordbaer");
    g.state.look.hat = "jordbaer";
    this.story.wearHat("jordbaer");
    g.save.write();
    g.audio.sfx("ui_star");
    g.hero.gesture("cheer");
    g.fx.burst(g.hero.pos, 22, { y: 1.1, tile: [TILE.star, TILE.leaf], colors: ["#ee3f46", "#7cc653", "#ffe08a"], size: 0.18, speed: 2.2, add: 0.3 });
    g.ui.toast({ ic: "strawberry", text: "Jordbærhat", sub: "Du har smagt al frugten!", seconds: 5 });
  }
  release(c) {
    if (this.held === c) this.held = null;
    this.game.hero.release("ice");
  }
  gone() {
    const c = this.held;
    if (!c) return;
    this.game.root.remove(c.mesh);
    this.release(c);
  }
  mouth() {
    const h = this.game.hero,
      e = h.j.head.matrixWorld.elements;
    return v3(e[12] + Math.sin(h.yaw) * 0.32, e[13] + 0.06, e[14] + Math.cos(h.yaw) * 0.32);
  }
  /** Something Muffin only has to say once. */
  once(id) {
    const s = this.game.stats;
    if (s[id] > 0) return;
    s[id] = 1;
    this.game.tell(id, { prio: 1, actor: this.game.muffin?.actor });
  }

  update(dt) {
    const g = this.game,
      p = g.player,
      h = g.hero;
    // The tree that is being shaken
    const w = this.wobble,
      u = G.uShake.value;
    if (w) {
      w.t += dt;
      const k = clamp(w.t / 0.12) * clamp((0.95 - w.t) / 0.5);
      u.set(w.x, w.z, k * w.k, 0);
      if (w.t > 0.95) (this.wobble = null), u.set(0, 0, 0, 0);
    }
    for (const o of [...this.lying]) this.fall(o, dt);
    for (const s of this.sprouts) {
      s.t += dt;
      const k = clamp(s.t / 0.7),
        b = 1 - Math.exp(-6 * k) * Math.cos(k * 9);
      s.m.scale.setScalar(Math.max(0.01, b * 1.5));
      s.m.rotation.z = Math.sin(s.t * 1.7) * 0.06;
    }
    // Chewing
    if (this.chew > 0) {
      this.chew -= dt;
      h.puppet.talk = this.chew > 0 ? 0.42 * Math.max(0, Math.sin((0.75 - this.chew) * 17)) : 0;
    }
    const c = this.held;
    if (!c) return void this.hint();
    if (!g.space.outside || p.ride || (g.cutscene && !c.scene)) return this.gone();
    c.t += dt;
    c.x = damp(c.x, 0, 7, dt);
    if (this.hand.icon !== c.kind) this.hand.icon = c.kind;
    if (c.ready && !p.bush && !h.busy) h.gesture("ice", { hold: true });
    c.way = Math.min(1, c.way + dt / 0.22);
    const e = h.j.handR.matrixWorld.elements,
      K = KINDS[c.kind];
    c.mesh.position.set(lerp(c.from.x, e[12], c.way), lerp(c.from.y, e[13] + 0.07, c.way), lerp(c.from.z, e[14], c.way));
    if (c.n < K.next.length || K.next.at(-1)) c.mesh.visible = h.shown && !p.bush;
    c.mesh.rotation.set(Math.sin(c.t * 2.3) * 0.05 + c.x * 0.3, h.yaw + Math.PI, Math.cos(c.t * 1.9) * 0.05);
    c.mesh.scale.setScalar(K.size * (1 + c.x * 0.16));
  }
  fall(o, dt) {
    const g = this.game,
      q = o.mesh.position;
    o.t += dt;
    if (!o.down) {
      o.v.y -= 13 * dt;
      q.addScaledVector(o.v, dt);
      o.mesh.rotation.x += o.spin.x * dt;
      o.mesh.rotation.z += o.spin.z * dt;
      const y = g.spaces.island.floor(q.x, q.z, q.y + 0.6) + o.r;
      if (q.y > y || o.v.y > 0) return;
      q.y = y;
      if (++o.bounces > 2 || Math.abs(o.v.y) < 1.2) return void ((o.down = true), (o.roll = v3(o.v.x * 0.5, 0, o.v.z * 0.5)), this.landed(o));
      if (o.bounces === 1) g.fx.dust(v3(q.x, y - o.r, q.z), 4, "grass", 0.6);
      o.v.set(o.v.x * 0.45, -o.v.y * 0.34, o.v.z * 0.45);
      return;
    }
    // Half a roll, and then it lies still and looks tempting
    const l = Math.hypot(o.roll.x, o.roll.z);
    if (l > 0.03) {
      q.x += o.roll.x * dt;
      q.z += o.roll.z * dt;
      q.y = g.spaces.island.floor(q.x, q.z, q.y + 0.6) + o.r;
      o.mesh.rotation.x += (l / o.r) * dt;
      o.roll.multiplyScalar(Math.exp(-3.2 * dt));
    }
    if (!o.taken) o.mesh.scale.setScalar(KINDS[o.kind].size * (1 + 0.05 * Math.max(0, Math.sin(o.t * 5)) * smoothIn(o.t - 1)));
    if (o.t > 90 || (o.t > 12 && flat(q, g.player.pos) > 30)) this.away(o);
  }
  landed(o) {
    if (o.gift) return;
    this.once(`fr_${o.kind}`);
  }
  /** The first time there is something to eat close by. */
  hint() {
    const g = this.game;
    if (this.told || g.cutscene || !g.space.outside || !this.near || !g.did("rug")) return;
    if (g.stats.fr_see > 0) return void (this.told = true);
    if (g.talking || !g.muffin?.on || g.near !== this.tree) return;
    this.told = true;
    this.once("fr_see");
  }
}
const smoothIn = (x) => clamp(x) ** 2;
