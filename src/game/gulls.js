// Ice cream by the sea. The cart gives everybody a real one, with guf and a flødebolle on top, and the gulls know it.
// They sit on its roof and look the other way. Behind your back they come closer, one step at a time, and stand
// quite still when you turn round. Eat fast, share, or become a bush: no gull has ever stolen from a bush.
import { Vector3 } from "three";
import { item, become } from "./items.js";
import { TILE } from "../render/fx.js";
import { clamp, damp, lerp, smooth, wrapAngle } from "../core/math.js";

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  rnd = (a, b) => a + Math.random() * (b - a);
const CART = { x: 170, z: 22, yaw: 1.1 },
  OUT = { x: Math.sin(CART.yaw), z: Math.cos(CART.yaw) };
/** Where a gull likes to sit: the roof of the cart (the first two), parasols, bathing huts, a barrel, a crate. */
const SEATS = [[170.24, 21.54], [169.76, 22.46], [184, 20], [181, 28], [163.6, 34], [195, 12], [196, 4.4], [163, -2]];
const LAUGH = ["gull_1", "gull_2", "gull_3"];

/** A bird on its way: o = { b: its body, a: its actor }, to = { x, y, z } or a function that says where that is just now. */
export function flyTo(g, o, to, { time = null, up = null, side = null, then = null } = {}) {
  const b = o.b,
    at = typeof to === "function" ? to : () => to,
    q = at(),
    d = flat(b.pos, q);
  b.stop();
  b.held = true;
  o.way = { from: b.pos.clone(), at, t: 0, time: time ?? Math.max(0.9, d / 7.5), up: up ?? 0.8 + d * 0.14, side: side ?? (Math.random() - 0.5) * Math.min(5, d * 0.35), then };
  o.a.lookAt(null);
  o.a.flap = 0;
  if (b.wasNear) g.audio.sfx(["wing_1", "wing_2", "wing_3"], { pos: b.pos, gain: 0.4, rate: 1.35, reach: 14 });
}
export function wing(o, dt) {
  const w = o.way,
    p = o.b.pos,
    a = o.a,
    q = w.at(),
    was = [p.x, p.z];
  w.t += dt;
  const k = clamp(w.t / w.time),
    s = lerp(k, smooth(0, 1, k), 0.8),
    l = flat(w.from, q) || 1,
    arc = Math.sin(Math.PI * k);
  p.set(lerp(w.from.x, q.x, s) + (-(q.z - w.from.z) / l) * w.side * arc, lerp(w.from.y, q.y, s) + arc * w.up, lerp(w.from.z, q.z, s) + ((q.x - w.from.x) / l) * w.side * arc);
  const vx = p.x - was[0],
    vz = p.z - was[1];
  if (Math.hypot(vx, vz) > 1e-4) a.yaw += wrapAngle(Math.atan2(vx, vz) - a.yaw) * (1 - Math.exp(-9 * dt));
  a.yawGoal = null;
  a.fly = k > 0.93 && !w.quick ? 0 : 1;
  a.glide = w.time > 1.6 && k > 0.35 && k < 0.8 ? 0.8 : 0;
  if (k < 1) return;
  o.way = null;
  a.fly = a.glide = 0;
  w.then?.();
}

export class Gulls {
  constructor(game, place) {
    this.game = game;
    this.place = place;
    this.list = [];
    this.ice = null; // { mesh, left: 3..0, owner: "hero" | gull }
    this.hunter = null;
    this.wait = 0; // seconds until somebody dares again
    this.awake = false; // no birds in a drawing
  }
  async load() {
    const g = this.game,
      top = (x, z) => this.place.birds.top(x, z);
    this.seats = SEATS.map(([x, z]) => ({ x, z, y: top(x, z) - 0.015 }));
    const at = this.place.spot("icecream_cart", "serve") ?? { x: CART.x + OUT.x * 1.15, y: this.floor(CART.x, CART.z), z: CART.z + OUT.z * 1.15 };
    g.act({ space: "island", prio: -0.2, pos: at, r: 1.8, icon: "ice", label: "Is!", h: 1.6, when: () => !this.ice, run: () => this.serve(at) });
    g.act({ space: "island", prio: -0.95, pos: () => g.player.pos, r: 1, icon: "ice", label: "Slik", h: 1.75, when: () => this.ice?.owner === "hero", run: () => this.lick() });
    g.act({ space: "island", prio: 0.5, pos: () => this.hunter?.b.pos, r: 1.8, icon: "heart", label: "Del", h: 0.8, when: () => this.ice?.owner === "hero" && this.hunter?.mode === "hunt" && !this.hunter.way, run: () => this.share(this.hunter) });
    this.list = await Promise.all(
      [0, 1, 2].map(async (i) => {
        const b = await g.bring(`gull${i}`, { model: "gull", actor: { size: 1.5 }, space: "island", solid: false, radius: 0.2, speed: 1.1, reach: 95 });
        const o = { b, a: b.actor, i, mode: "away", t: 0, next: 0, seat: null, way: null };
        b.held = true;
        b.hidden = true;
        b.actor.shown = false;
        b.brain = (_, dt) => this.think(o, dt);
        b.place(CART.x, CART.z, 0, -40, "island");
        return o;
      }),
    );
    g.prop({ update: (dt) => this.update(dt) });
  }
  floor(x, z) {
    const s = this.game.spaces.island;
    return Math.max(s.floor(x, z, 99), s.water(x, z));
  }
  cry(o, gain = 0.5) {
    o.a.cry?.();
    this.game.audio.sfx(LAUGH, { pos: o.b.pos, gain, reach: 26, vary: 0.08, delay: 0.25 });
  }
  /** Something Muffin only has to say once. */
  once(id) {
    const s = this.game.stats;
    if (s[id] > 0) return;
    s[id] = 1;
    this.game.tell(id, { prio: 1 });
  }

  // --- The ice cream ---------------------------------------------------------------------------------------
  *serve(at) {
    const g = this.game,
      h = g.hero;
    g.audio.sfx("bell", { pos: at, rate: 1.6 });
    this.place.at.icecream_cart?.ring?.();
    const mesh = item("ice3", 1.35);
    g.root.add(mesh);
    this.ice = { mesh, left: 3, owner: "hero", t: 0, x: 0 };
    this.wait = rnd(3, 4.5);
    h.feel("joy");
    g.fx.burst(h.pos, 14, { y: 1, tile: TILE.dot, colors: ["#4f97cf", "#ffc832", "#5fbf6a", "#e8483f", "#b478e0"], size: 0.06, add: 0.2, up: 1.6, g: 5 });
    if (this.awake && !(g.stats.stolen > 0) && !g.fast) return yield* g.scene(this.robbery(), { frame: true });
    this.once("ice_1");
    g.muffin.hop?.(5);
    yield 0.5;
  }
  *lick() {
    const g = this.game,
      c = this.ice,
      h = g.hero;
    h.gesture("lick");
    yield 0.22;
    if (this.ice !== c || c.owner !== "hero") return;
    if (c.left > 0) {
      g.audio.sfx(["lick_1", "lick_2"], { pos: h.pos, gain: 0.9, vary: 0.08 });
      become(c.mesh, `ice${--c.left}`);
      c.x = 1;
      g.fx.burst(c.mesh.position, 4, { tile: TILE.drop, colors: ["#f48bb0", "#fbeec4", "#fff4f7"], size: 0.05, add: 0, up: 0.6, v: 0.5, g: 5 });
      // Somebody small would like a taste
      if (c.left === 1 && g.muffin?.on && flat(g.muffin.pos, g.player.pos) < 5) {
        g.muffin.hop?.(5);
        g.audio.sfx("muffin_munch", { pos: g.muffin.pos, gain: 0.8, delay: 0.3 });
        g.fx.hearts(g.muffin.pos, 3, 0.7);
      }
      yield 0.45;
      return;
    }
    g.audio.sfx("cone", { pos: h.pos, gain: 0.9 });
    g.fx.burst(c.mesh.position, 14, { tile: TILE.crumb, colors: ["#e0a75c", "#b97b38"], size: 0.07, add: 0, up: 1, v: 0.8, g: 6 });
    this.gone();
    g.stats.ice = (g.stats.ice ?? 0) + 1;
    h.feel("joy");
    h.gesture("cheer");
    g.fx.hearts(h.pos, 7, 1);
    g.muffin?.cheer?.();
    // Nothing left for the birds
    for (const o of this.list) if (o.mode !== "away" && flat(o.b.pos, h.pos) < 24) o.a.feel?.("sad"), (o.sulk = 2.6);
    yield 0.6;
  }
  gone() {
    const c = this.ice;
    if (!c) return;
    this.game.root.remove(c.mesh);
    this.ice = null;
    this.game.hero.release("ice");
  }
  /** Where a bird holds things. */
  beak(o, out) {
    const e = o.a.j.head.matrixWorld.elements;
    return out.set(e[12] + e[8] * 0.2, e[13] + e[9] * 0.2 - 0.03, e[14] + e[10] * 0.2);
  }
  update(dt) {
    const g = this.game,
      p = g.player,
      c = this.ice,
      out = g.space.outside;
    const alive = g.world.ground.restoredAt(CART.x, CART.z) > 0.5;
    this.awake = alive && this.list.length > 0;
    if (!c) return void (this.hunter && this.hunter.mode === "hunt" && this.home(this.hunter));
    c.t += dt;
    c.x = damp(c.x, 0, 7, dt);
    const h = g.hero;
    if (c.owner === "hero") {
      if (!out || p.ride || (g.cutscene && !c.scene)) return this.gone();
      if (!p.bush && !h.busy) h.gesture("ice", { hold: true });
      const e = h.j.handR.matrixWorld.elements;
      c.mesh.position.set(e[12], e[13] + 0.1, e[14]);
      c.mesh.visible = h.shown && !p.bush;
      c.mesh.rotation.set(Math.sin(c.t * 2.3) * 0.05 + c.x * 0.3, h.yaw, Math.cos(c.t * 1.9) * 0.05);
    } else if (c.owner.a) {
      this.beak(c.owner, c.mesh.position);
      c.mesh.visible = c.owner.a.shown;
      c.mesh.rotation.set(1.15 + Math.sin(c.t * 9) * 0.1, c.owner.b.yaw, 0);
      if (!out) this.gone();
    }
    c.mesh.scale.setScalar(1.35 * (1 + c.x * 0.16));
    // Who dares?
    if (c?.owner !== "hero" || c.scene || g.cutscene || !this.awake || this.hunter || p.bush || !(g.stats.stolen > 0) || flat(p.pos, CART) > 48) return;
    if ((this.wait -= dt) > 0) return;
    const o = this.list.filter((q) => q.mode === "sit" && !q.way).sort((a, b) => flat(a.b.pos, p.pos) - flat(b.b.pos, p.pos))[0];
    if (!o) return;
    this.hunter = o;
    o.mode = "hunt";
    this.behind(o);
    this.once("ice_3");
  }

  // --- The birds ---------------------------------------------------------------------------------------------
  fly(o, to, how) {
    flyTo(this.game, o, to, how);
  }
  free(o) {
    const p = this.game.player.pos,
      l = this.seats.filter((s) => s !== o.seat && !this.list.some((q) => q !== o && q.seat === s));
    // Mostly on the roof of the cart: that is where it happens
    return l.sort((a, b) => this.like(a, p) - this.like(b, p))[0];
  }
  like(s) {
    return this.seats.indexOf(s) * 0.7 + Math.random() * 4;
  }
  sit(o, s) {
    o.seat = s;
    o.mode = "sit";
    o.way = null;
    o.b.held = true;
    o.b.pos.set(s.x, s.y, s.z);
    o.a.fresh = true;
    o.a.fly = o.a.glide = 0;
    o.next = rnd(3, 11);
  }
  home(o) {
    if (this.hunter === o) this.hunter = null;
    const s = this.free(o);
    o.mode = "sit";
    o.seat = s;
    this.fly(o, s, { then: () => this.sit(o, s) });
    this.wait = Math.max(this.wait, 3);
  }
  /** Down on the sand behind the child's back, where the camera sees it and the child does not. */
  behind(o) {
    const p = this.game.player,
      a = p.yaw + Math.PI + (Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.75),
      x = p.pos.x + Math.sin(a) * 4.4,
      z = p.pos.z + Math.cos(a) * 4.4;
    o.seat = null;
    o.phase = "sneak";
    o.t = 0;
    this.fly(o, { x, y: this.floor(x, z), z }, { up: 1.6, then: () => ((o.b.held = false), (o.b.grounded = true)) });
  }
  think(o, dt) {
    const g = this.game,
      p = g.player,
      c = this.ice,
      b = o.b,
      a = o.a;
    if (o.mode === "away") {
      if (!this.awake || g.cutscene) return;
      // The first time they are simply there; later they come in from the sea
      const s = this.free(o);
      b.hidden = false;
      b.wasNear = null; // look again whether it can be seen
      if (flat(p.pos, CART) > 40 || g.time < 6) return this.sit(o, s);
      b.pos.set(s.x + rnd(24, 34), s.y + rnd(9, 15), s.z + rnd(-16, 16));
      a.fresh = true;
      o.mode = "sit";
      o.seat = s;
      return this.fly(o, s, { then: () => this.sit(o, s) });
    }
    if (o.sulk > 0 && (o.sulk -= dt) <= 0) a.feel?.("neutral");
    if (o.way) return wing(o, dt);
    if (!this.awake) {
      // The colours are gone, and so are the birds
      if (this.hunter === o) this.hunter = null;
      return this.fly(o, { x: b.pos.x + rnd(40, 60), y: b.pos.y + 22, z: b.pos.z + rnd(-30, 30) }, { then: () => ((o.mode = "away"), (b.hidden = true), (a.shown = false)) });
    }
    if (o.mode === "sit") return this.idle(o, dt);
    if (o.mode === "hunt") return this.sneak(o, dt);
  }
  idle(o, dt) {
    const g = this.game,
      p = g.player,
      c = this.ice,
      a = o.a,
      d = flat(o.b.pos, p.pos),
      see = c && c.owner !== o && c.mesh.visible && d < 26;
    if (o.see !== see) a.lookAt((o.see = see) ? () => c.mesh.position : null);
    if (see) a.face(Math.atan2(p.pos.x - o.b.pos.x, p.pos.z - o.b.pos.z));
    if (d < 1.7 && p.speed > 2.4 && Math.abs(p.pos.y - o.b.pos.y) < 1.1 && !g.cutscene) {
      this.cry(o);
      return this.home(o);
    }
    if ((o.next -= dt) > 0) return;
    o.next = rnd(5, 15);
    const r = Math.random();
    if (r < 0.5) this.cry(o, 0.42);
    else if (r < 0.72 && !see && !g.cutscene) this.home(o);
    else if (!see) a.face(a.yaw + rnd(-1.5, 1.5));
  }
  /** Closer, closer, stop! */
  sneak(o, dt) {
    const g = this.game,
      p = g.player,
      c = this.ice,
      b = o.b,
      a = o.a;
    if (!c || c.owner !== "hero" || g.cutscene) return this.home(o);
    o.t += dt;
    const d = flat(b.pos, p.pos),
      seen = Math.abs(wrapAngle(Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z) - p.yaw)) < 1.2;
    if (p.bush) {
      // Where did it go? There is only a bush here
      if (o.phase !== "lost") {
        o.phase = "lost";
        o.lost = 0;
        o.turn = 0;
        b.stop();
        a.flap = 0;
        g.fx.emote(a, TILE.what, { color: "#ffffff", y: 0.75 });
        g.audio.sfx("gull_1", { pos: b.pos, rate: 1.25, gain: 0.35 });
        this.once("ice_5");
      }
      o.lost += dt;
      if ((o.turn -= dt) < 0) {
        o.turn = rnd(0.5, 0.9);
        const w = b.yaw + rnd(-1.7, 1.7);
        a.lookAt({ x: b.pos.x + Math.sin(w) * 4, y: b.pos.y + rnd(0.2, 1.2), z: b.pos.z + Math.cos(w) * 4 });
        if (d > 1.5 && Math.random() < 0.6) b.go(lerp(b.pos.x, p.pos.x, 0.4) + rnd(-0.8, 0.8), lerp(b.pos.z, p.pos.z, 0.4) + rnd(-0.8, 0.8), { speed: 1.1, snap: false, timeout: 1.5 });
      }
      if (o.lost > 6) {
        this.wait = 7;
        this.home(o);
      }
      return;
    }
    if (o.phase === "lost") o.phase = "sneak";
    if (d > 10) return this.behind(o); // it can also fly
    if (seen) {
      // Me? I am only standing here
      a.flap = b.grounded ? 0 : 1;
      if (o.phase !== "still") {
        o.phase = "still";
        o.hum = 0.5;
        b.stop();
        const w = b.yaw + (Math.random() < 0.5 ? 1.2 : -1.2);
        a.lookAt({ x: b.pos.x + Math.sin(w) * 5, y: b.pos.y + 3.2, z: b.pos.z + Math.cos(w) * 5 });
        if (g.canBush && o.t > 3) this.once("ice_4");
      }
      if ((o.hum -= dt) < 0) {
        o.hum = 0.65;
        g.fx.add({ x: b.pos.x, y: b.pos.y + 0.5, z: b.pos.z, vx: rnd(-0.25, 0.25), vy: 0.7, sway: 0.5, life: 1.3, size: 0.17, tile: Math.random() < 0.5 ? TILE.note : TILE.note2, color: "#ffffff", add: 0.3 });
      }
      if (d < 1.9 && p.speed > 2.4) {
        // Shoo!
        this.cry(o);
        g.fx.burst(b.pos, 5, { tile: TILE.feather, color: "#ffffff", size: 0.12, add: 0.1, y: 0.3, up: 1.2, v: 1, life: 1.6, g: 0.7 });
        this.behind(o);
      }
      return;
    }
    if (o.phase !== "sneak") {
      o.phase = "sneak";
      o.step = 0;
    }
    if (o.gaze !== c) a.lookAt(() => (this.ice === c ? c.mesh.position : p.pos));
    if ((o.step = (o.step ?? 0) - dt) < 0) {
      o.step = 0.75;
      b.go(p.pos.x, p.pos.z, { speed: clamp(p.speed + 0.9, 1.4, 3.6), near: 0.5, snap: false, timeout: 1.5 });
      b.hop(3.6); // with a flutter, so that everybody but one sees it
      g.audio.sfx(["wing_1", "wing_2"], { pos: b.pos, gain: 0.2, rate: 1.9, reach: 10 });
    }
    a.flap = b.grounded ? 0 : 1;
    if (d < 1.35 || o.t > 14) {
      // Now!
      this.fly(o, () => c.mesh.position, { time: clamp(d * 0.28, 0.4, 1.1), up: 0.5 + d * 0.1, then: () => this.take(o) });
      o.way.quick = true;
    }
  }
  /** Somewhere the child can see it: in front of the camera, not too far away. */
  stage() {
    const g = this.game,
      p = g.player.pos,
      e = g.engine.camera.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1,
      fx = -e[8] / l,
      fz = -e[10] / l;
    let best = null,
      bs = 1e9;
    for (const s of this.seats) {
      const d = flat(s, p),
        k = ((s.x - p.x) * fx + (s.z - p.z) * fz) / (d || 1);
      if (d < 3 || d > 20 || k < 0.72 || this.list.some((q) => q.seat === s && q !== this.hunter)) continue;
      if (d - k * 6 < bs) (bs = d - k * 6), (best = s);
    }
    if (best) return best;
    const x = p.x + fx * 5.5,
      z = p.z + fz * 5.5;
    return { x, y: this.floor(x, z), z };
  }
  take(o) {
    const g = this.game,
      p = g.player,
      c = this.ice;
    if (!c || c.owner !== "hero") return this.home(o);
    if (p.bush) return void ((o.phase = "sneak"), (o.b.held = false)); // a mouthful of leaves
    c.owner = o;
    o.mode = "feast";
    this.hunter = null;
    g.stats.stolen = (g.stats.stolen ?? 0) + 1;
    g.audio.sfx("gull_2", { pos: o.b.pos, gain: 0.8 });
    g.fx.burst(c.mesh.position, 6, { tile: TILE.feather, color: "#ffffff", size: 0.12, add: 0.1, up: 1.2, v: 1.2, life: 1.6, g: 0.7 });
    const h = g.hero;
    h.release("ice");
    h.gesture("gasp");
    h.feel("surprised");
    h.lookAt(() => o.b.pos);
    const s = this.stage();
    this.fly(o, s, { time: Math.max(1.2, flat(s, p.pos) / 6), up: 2, then: () => g.sched.run(this.feast(o, s)) });
    g.sched.run(
      (function* () {
        yield 2.4;
        h.gesture("laugh");
        h.feel("joy");
        yield 2;
        h.lookAt(null);
      })(),
    );
  }
  *feast(o, s) {
    const g = this.game,
      a = o.a,
      c = this.ice;
    o.seat = this.seats.includes(s) ? s : null;
    if (c?.owner !== o) return this.home(o);
    while (c === this.ice && c.left >= 0) {
      yield 0.5;
      g.audio.sfx(c.left ? ["lick_1", "lick_2"] : "cone", { pos: o.b.pos, gain: 0.7, rate: 1.15, reach: 18 });
      g.fx.burst(c.mesh.position, 7, { tile: TILE.crumb, colors: ["#f48bb0", "#fbeec4", "#e0a75c"], size: 0.07, add: 0, up: 1, v: 0.9, g: 6 });
      c.x = 1;
      if (--c.left >= 0) become(c.mesh, `ice${c.left}`);
    }
    if (this.ice === c) this.gone();
    yield 0.3;
    // And then it laughs. They always do
    a.feel?.("joy");
    for (let i = 0; i < 3; i++) {
      if (i !== 1) a.cry?.();
      g.audio.sfx("gull_2", { pos: o.b.pos, gain: 0.7, rate: 1.1 - i * 0.07, reach: 26 });
      yield 0.5;
    }
    yield 1.2;
    a.feel?.("neutral");
    if (o.mode === "feast") this.home(o);
  }
  /** Give it away, and see what a gull does for a friend. */
  *share(o) {
    const g = this.game,
      p = g.player,
      h = g.hero,
      c = this.ice,
      free = p.lock();
    o.mode = "fed";
    this.hunter = null;
    o.b.stop();
    try {
      const to = Math.atan2(o.b.pos.x - p.pos.x, o.b.pos.z - p.pos.z);
      p.yaw = to;
      o.a.face(to + Math.PI);
      o.a.lookAt(() => c.mesh.position);
      h.release("ice");
      h.gesture("give");
      h.feel("happy");
      yield 0.55;
      c.owner = o;
      g.fx.emote(o.a, TILE.bang, { color: "#ffd23c", y: 0.7 });
      while (c === this.ice && c.left >= 0) {
        yield 0.42;
        g.audio.sfx(c.left ? ["lick_1", "lick_2"] : "cone", { pos: o.b.pos, gain: 0.8, rate: 1.15 });
        g.fx.burst(c.mesh.position, 6, { tile: TILE.crumb, colors: ["#f48bb0", "#fbeec4", "#e0a75c"], size: 0.07, add: 0, up: 1, v: 0.9, g: 6 });
        c.x = 1;
        if (--c.left >= 0) become(c.mesh, `ice${c.left}`);
      }
      this.gone();
      g.stats.shared = (g.stats.shared ?? 0) + 1;
      o.a.feel?.("love");
      g.fx.hearts(o.b.pos, 6, 0.6);
      h.feel("love");
      yield 0.7;
    } finally {
      free();
      if (this.ice === c) this.gone();
    }
    // Out over the sea, and back with something that shines
    this.cry(o, 0.7);
    yield 0.4;
    const from = o.b.pos.clone();
    let there = false;
    this.fly(o, { x: from.x + 16, y: from.y + 6, z: from.z + rnd(-8, 8) }, { up: 2, then: () => (there = true) });
    yield () => there;
    const shell = item("shell", 1.3);
    g.root.add(shell);
    o.gift = shell;
    const carry = g.prop({ update: () => this.beak(o, shell.position).setY(shell.position.y - 0.1) });
    there = false;
    const spot = () => {
      const q = p.pos,
        w = p.yaw + 0.5;
      return { x: q.x + Math.sin(w) * 1.3, y: Math.max(this.floor(q.x + Math.sin(w) * 1.3, q.z + Math.cos(w) * 1.3), q.y - 1), z: q.z + Math.cos(w) * 1.3 };
    };
    this.fly(o, spot, { up: 1.5, then: () => (there = true) });
    yield () => there;
    g.props.delete(carry);
    g.audio.sfx("conch", { pos: o.b.pos, gain: 0.25, rate: 1.9 });
    yield 0.35;
    g.root.remove(shell);
    if (g.space.outside) {
      g.audio.sfx("heart_pop", { pos: o.b.pos });
      g.fx.confetti(o.b.pos, 16, 0.4, 1.4);
      g.stardust(o.b.pos, 1, 22);
    }
    yield 1.1;
    this.cry(o, 0.6);
    yield 0.7;
    o.a.feel?.("neutral");
    this.wait = 8;
    this.home(o);
  }

  // --- The first time ------------------------------------------------------------------------------------------
  /** Look, everybody: an ice cream! */
  *robbery() {
    const g = this.game,
      p = g.player,
      h = g.hero,
      cam = g.cam,
      c = this.ice,
      y = this.floor(CART.x + OUT.x * 1.3, CART.z + OUT.z * 1.3),
      side = { x: OUT.z, z: -OUT.x },
      at = (out, s, up) => [CART.x + OUT.x * out + side.x * s, y + up, CART.z + OUT.z * out + side.z * s];
    const o = this.list[0],
      roof = this.seats[0];
    c.scene = true;
    for (const q of this.list) if (q !== o && q.seat === roof) this.sit(q, this.free(q));
    o.see = null;
    this.sit(o, roof);
    o.b.hidden = false;
    o.b.wasNear = null;
    o.mode = "feast";
    o.a.yaw = CART.yaw - 0.9;
    const m = g.muffin;
    let done = false;
    try {
      p.place(...((q) => [q[0], q[2]])(at(1.35, 0.1, 0)), CART.yaw);
      m.place?.(...((q) => [q[0], q[2]])(at(1.75, -0.85, 0)), CART.yaw);
      m.mode = "scene";
      const lens = at(4.4, 0.5, 1.5);
      h.lookAt({ x: lens[0], y: lens[1], z: lens[2] });
      cam.cut(at(4.7, 0.75, 1.5), at(0.9, -0.12, 1.3), 41, 0);
      g.sched.run(cam.move(at(4.2, 0.65, 1.5), at(0.9, -0.12, 1.36), { time: 3.6, fov: 40 }));
      h.gesture("cheer");
      m.hop?.(5);
      const told = g.sched.run(g.say("ice_1"));
      yield 1.0;
      // Up on the roof somebody has noticed
      o.a.lookAt(() => c.mesh.position);
      o.a.face(CART.yaw);
      yield 0.9;
      h.gesture("ice", { hold: true });
      yield told;
      this.fly(o, () => c.mesh.position, { time: 0.62, up: 0.55, then: () => (done = true) });
      o.way.quick = true;
      yield () => done || c !== this.ice;
      if (c !== this.ice) return;
      c.owner = o;
      g.stats.stolen = (g.stats.stolen ?? 0) + 1;
      g.audio.sfx("gull_2", { pos: o.b.pos, gain: 0.8 });
      g.fx.burst(c.mesh.position, 9, { tile: TILE.feather, color: "#ffffff", size: 0.13, add: 0.1, up: 1.2, v: 1.3, life: 1.6, g: 0.7 });
      cam.shake(0.15);
      h.release("ice");
      h.gesture("gasp");
      h.feel("surprised");
      h.lookAt(() => o.b.pos);
      done = false;
      this.fly(o, roof, { time: 1.5, up: 1.5, then: () => (done = true) });
      yield 0.75;
      const gasp = g.sched.run(g.say("ice_2"));
      yield () => done;
      // Up there it tastes even better
      const r = at(0, 0, roof.y - y);
      o.a.yaw = CART.yaw - 1.15;
      cam.cut([r[0] + OUT.x * 1.75 + side.x * 0.75, roof.y + 0.42, r[2] + OUT.z * 1.75 + side.z * 0.75], [roof.x, roof.y + 0.26, roof.z], 33, 0);
      g.sched.run(cam.move([r[0] + OUT.x * 1.45 + side.x * 0.6, roof.y + 0.4, r[2] + OUT.z * 1.45 + side.z * 0.6], [roof.x, roof.y + 0.28, roof.z], { time: 4, fov: 31 }));
      yield* this.gobble(o);
      yield gasp;
      cam.cut(at(3.9, 0.8, 1.75), at(1.0, -0.25, 1.02), 38, 0);
      h.feel("joy");
      h.gesture("laugh");
      m.cheer?.();
      yield 1.5;
    } finally {
      c.scene = false;
      if (this.ice === c) this.gone();
      g.stats.stolen = Math.max(1, g.stats.stolen ?? 0);
      h.lookAt(null);
      h.release("ice");
      m.mode = "follow";
      this.sit(o, roof);
      this.wait = 6;
      cam.release(0.9);
    }
  }
  *gobble(o) {
    const g = this.game,
      c = this.ice;
    while (c === this.ice && c.left >= 0) {
      yield 0.44;
      g.audio.sfx(c.left ? ["lick_1", "lick_2"] : "cone", { pos: o.b.pos, gain: 0.8, rate: 1.15 });
      g.fx.burst(c.mesh.position, 7, { tile: TILE.crumb, colors: ["#f48bb0", "#fbeec4", "#e0a75c"], size: 0.05, add: 0, up: 1, v: 0.7, g: 6 });
      c.x = 1;
      if (--c.left >= 0) become(c.mesh, `ice${c.left}`);
    }
    if (this.ice === c) this.gone();
    yield 0.25;
    o.a.face(CART.yaw + 0.2);
    o.a.feel?.("joy");
    for (let i = 0; i < 3; i++) {
      if (i !== 1) o.a.cry?.();
      g.audio.sfx("gull_2", { pos: o.b.pos, gain: 0.75, rate: 1.1 - i * 0.07 });
      yield 0.5;
    }
  }
}
