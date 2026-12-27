// The living room over the shop: now and then its floor is lava, and the gramophone knows the tunes of all our friends.
import * as THREE from "three";
import { item, toss } from "../game/items.js";
import { toyMaterial, paintGeo as P, mergeToys } from "../game/brush.js";
import { strokes } from "./care.js";
import { beat, over, v3, clamp, smooth, TILE, TAU } from "./kit.js";

/** Cushions that are thrown on the floor: x, z, colour, yaw. Whoever stands on one has cold feet. */
export const CUSHIONS = [
  [-1.55, 0.15, "#e8574e", 0.4],
  [-1.72, -0.9, "#ffd23c", 1.1],
  [1.62, 0.1, "#58bccf", -0.3],
  [2.42, 0.95, "#7cc653", 0.6],
  [3.02, 1.62, "#b58be8", 0.2],
];
const HIGH = 0.13;
/** The carpet is a raft. */
export const RUG = { x: 0.36, z: 0.86, hx: 1.38, hz: 0.84 };
/** Where the cookies are: on the sofa's back, the low table, the pouf, the last cushion and the third step. */
export const COOKIES = [[0.36, 0.98, -0.72], [0.36, 0.46, 0.74], [-0.88, 0.42, 1.06], [3.02, 0.3, 1.62], [-0.98, 0.98, -2.15]]; // prettier-ignore
/** Which tune belongs to whom, and what light goes with it. */
const TUNES = [
  { id: "sol", set: "play_sol", colors: ["#ff8a3c", "#ffd23c"] },
  { id: "mos", set: "play_mos", colors: ["#7cc653", "#e6ff9a"] },
  { id: "boble", set: "play_boble", colors: ["#4fd8d2", "#c78bff"] },
  { id: "prut", set: "play_prut", colors: ["#ff9a3c", "#8be06a"] },
  { id: "fnug", set: "play_fnug", colors: ["#8fc8ff", "#ffffff"] },
];
const BEAT = 0.5;

function cushion(color) {
  const n = 16,
    g = new THREE.BoxGeometry(2, 2, 2, n, 2, n),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      fat = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - z ** 4))),
      pull = 1 - 0.1 * (1 - x * x) * z * z,
      pull2 = 1 - 0.1 * (1 - z * z) * x * x;
    p.setXYZ(i, x * 0.23 * pull2, p.getY(i) * (0.012 + 0.055 * fat) - 0.012 * Math.exp(-(x * x + z * z) * 14) * Math.sign(p.getY(i)), z * 0.23 * pull);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(mergeToys([P(g, color), P(new THREE.SphereGeometry(0.016, 12, 8).scale(1, 0.5, 1).translate(0, 0.056, 0), "#fff6e0")]), toyMaterial()),
    s = new THREE.Mesh(m.geometry, m.material);
  m.renderOrder = 30;
  s.layers.set(2);
  s.castShadow = true;
  m.add(s);
  return m;
}

export class Living {
  constructor(house) {
    this.house = house;
    this.g = house.g;
    this.stage = house.stage;
    this.on = false;
    this.record = 0;
    house.add("carpet", { r: 0.9, icon: "lava", label: "Gulvet er lava!", run: () => this.start() });
    house.add("gramophone", { r: 0.8, icon: "grammofon", label: "Spil en plade", run: () => this.stage.play(this.dance()) });
  }
  sfx(id, o) {
    return this.g.audio.sfx(id, o);
  }
  // --- The floor is lava -------------------------------------------------------------------------------------------------------
  *start() {
    const { g, house, stage: s } = this,
      room = house.room,
      o = room.origin,
      m = g.muffin;
    if (this.on) return;
    this.on = true;
    this.t = this.out = this.burns = 0;
    this.pop = null;
    this.toys = [];
    this.loop = this.sfx("lava_loop", { loop: true, gain: 0 });
    yield* s.play(
      function* () {
        const h = g.hero;
        s.frame({ hero: [0.36, 1.45, 0], muffin: [1.25, 1.55, -0.6], cam: [0.5, 1.75, 5.1], look: [0.5, 0.52, 0.1], fov: 46, blur: 0, tall: { cam: [0.5, 2.6, 7.6], look: [0.5, 0.75, 0.1], fov: 44 } });
        m.actor.lookAt(() => h.pos);
        yield* g.say("hus_la_1", { actor: m.actor, mood: "joy", gesture: "cheer" });
        room.want.lava = 1;
        this.sfx("lava_tss", { gain: 0.8 });
        this.loop.setGain?.(0.55);
        // Cushions are thrown, and up we go
        CUSHIONS.forEach(([x, z, color, yaw], i) => {
          const q = cushion(color),
            solid = { x: o.x + x, z: o.z + z, r: 0.2, y0: o.y, y1: o.y + HIGH };
          q.rotation.y = yaw;
          g.root.add(q);
          this.toys.push({ mesh: q, solid });
          g.sched.run(
            function* () {
              yield beat(g, 0.09 * i);
              yield* toss(g, q, s.at(0.36 + (i - 2) * 0.25, 0.75, -0.4), s.at(x, HIGH / 2, z), { time: 0.5, height: 0.9, spin: 6, keep: true });
              q.rotation.set(0, yaw, 0);
              g.spaces.house.solids.add(solid);
              g.audio.sfx(["fluff_1", "fluff_2", "fluff_3"][i % 3], { pos: q.position, gain: 0.7 });
              g.fx.puff(q.position, { color: "#ffb27a", n: 4, size: 0.2, speed: 0.6, up: 0.4 });
            }.call(this),
          );
        });
        const jump = m.pos.clone(),
          arm = s.at(1.27, 0.62, -0.42);
        m.held = true;
        g.sched.run(over(beat(g, 0.5), (k) => (m.pos.lerpVectors(jump, arm, k), (m.pos.y += Math.sin(Math.PI * k) * 0.6), (m.actor.yaw = 0.2))));
        yield* s.leap([0.36, 0.78, 0, 0.34], { time: 0.45, height: 0.45 });
        COOKIES.forEach(([x, y, z], i) => {
          const q = item("cookie", 2.1);
          g.root.add(q);
          q.position.copy(s.at(x, y, z));
          this.toys.push({ mesh: q, cookie: true, y: o.y + y, x, z, i });
          g.fx.burst(q.position, 6, { y: 0, tile: TILE.spark, color: "#ffe9a0", size: 0.12, speed: 0.8, life: 0.6, add: 1 });
        });
        this.sfx("stardust_6", { gain: 0.6 });
        h.feel("joy");
        yield beat(g, 0.55);
        s.moved = false; // she stays where she is: up here
        s.off.push(() => (g.player.aloft = false));
      }.call(this),
    );
    if (!this.on) return;
    m.mode = "scene";
    m.held = true;
    m.place(o.x + 1.27, o.z - 0.42, 0.2, o.y + 0.62, "house");
    this.found = 0;
    this.count();
    if (!house.asleep) g.tell("hus_la_2", { actor: house.mormor.actor });
  }
  count() {
    this.g.ui.goal?.({ icon: "cookie", count: this.found, total: COOKIES.length, text: "Find småkagerne" });
  }
  /** Every step of the world, as long as the child can walk. */
  step(dt) {
    if (!this.on) return;
    const { g, house } = this,
      room = house.room,
      o = room.origin,
      p = g.player,
      x = p.pos.x - o.x,
      y = p.pos.y - o.y,
      z = p.pos.z - o.z,
      here = x > -2.5 && x < 3.5 && y < 2.4 && y > -0.3;
    this.t += dt;
    // Whoever leaves, or forgets it, gets the floor back
    this.out = here ? 0 : this.out + dt;
    if (this.out > 4 || this.t > 150) return void this.finish(false);
    if (this.pop) {
      const away = this.pop;
      this.pop = null;
      p.bounce(5.4, { sound: "lava_tss" });
      p.vel.x += away.x;
      p.vel.z += away.z;
      this.smoke = 0.9;
    }
    const dry = Math.abs(x - RUG.x) < RUG.hx && Math.abs(z - RUG.z) < RUG.hz;
    if (here && !dry && p.grounded && y < 0.06 && y > -0.05 && room.stepAt(p.pos) < 0) this.burn();
    if ((this.smoke = Math.max(0, (this.smoke ?? 0) - dt)) > 0 && Math.random() < dt * 30) g.fx.puff(v3(p.pos.x, p.pos.y + 0.3, p.pos.z), { color: Math.random() < 0.4 ? "#ff9a4a" : "#d8ccc4", n: 1, size: 0.2, speed: 0.3, up: 0.3 });
    for (const q of this.toys) {
      if (!q.cookie || q.gone) continue;
      const k = this.t * 2.2 + q.i;
      q.mesh.position.y = q.y + 0.035 * Math.sin(k);
      q.mesh.rotation.set(1.15, k * 0.9, 0);
      if (Math.hypot(x - q.x, z - q.z) < 0.42 && p.pos.y + 0.6 > q.mesh.position.y - 0.45 && p.pos.y < q.mesh.position.y + 0.25) this.take(q);
    }
  }
  /** Ouch! Harmless, but nobody stays down there. */
  burn() {
    const { g } = this,
      p = g.player;
    this.pop = v3(0, 0, 0);
    this.burns++;
    g.hero.feel("surprised");
    g.fx.burst(p.pos, 14, { y: 0.05, tile: TILE.spark, colors: ["#ffd23c", "#ff7a2c"], size: 0.12, speed: 2.2, g: 5, life: 0.6, add: 1 });
    if (this.burns === 1) g.tell("hus_la_3", { actor: g.muffin.actor });
    else if (this.burns === 3) g.tell("hus_la_4");
  }
  take(q) {
    const { g } = this;
    q.gone = true;
    q.mesh.visible = false;
    this.found++;
    this.count();
    this.sfx("muffin_munch", { pos: q.mesh.position, rate: 1.15 });
    this.sfx(`stardust_${this.found + 2}`, { gain: 0.8 });
    g.fx.burst(q.mesh.position, 14, { y: 0, tile: TILE.crumb, colors: ["#d99a50", "#5c3420"], size: 0.07, speed: 1.3, g: 6, add: 0 });
    g.fx.burst(q.mesh.position, 6, { y: 0, tile: TILE.star, color: "#ffe27a", size: 0.14, speed: 1.4, life: 0.8, add: 1 });
    g.muffin.actor.gesture?.("cheer");
    if (this.found === COOKIES.length) this.finish(true);
  }
  finish(won) {
    if (!this.on) return;
    const { g, house } = this,
      m = g.muffin;
    this.on = false;
    house.room.want.lava = 0;
    this.loop?.stop(1.2);
    this.sfx("lava_tss", { gain: 0.6, rate: 0.7 });
    g.ui.goal?.(g.goal);
    m.held = false;
    m.mode = "follow";
    for (const q of this.toys) {
      if (q.cookie) q.mesh.removeFromParent();
      else {
        g.spaces.house.solids.remove(q.solid);
        const from = q.mesh.position.clone();
        g.sched.run(toss(g, q.mesh, from, this.stage.at(0.36, 0.6, -0.4), { time: 0.5, height: 0.8, spin: 7, keep: false }));
      }
    }
    this.toys = [];
    if (g.space.id !== "house") return;
    if (!won) return void m.beside?.();
    g.stats.lava = (g.stats.lava ?? 0) + 1;
    g.audio.sting("sting_quest", { duck: 0.5 });
    g.hero.feel("joy");
    g.hero.gesture("cheer");
    g.fx.confetti(g.player.pos, 40, 1.4, 1.2);
    g.sched.run(
      function* () {
        yield* g.say("hus_la_5", { actor: m.actor, mood: "joy" });
        if (!house.asleep && g.space.id === "house") yield* g.say("hus_la_6", { actor: house.mormor.actor });
      }.call(this),
    );
  }

  // --- The gramophone ------------------------------------------------------------------------------------------------------------
  *dance() {
    const { g, stage: s, house } = this,
      room = s.room,
      h = g.hero,
      m = g.muffin,
      p = g.player,
      M = house.asleep ? null : house.mormor,
      T = TUNES[this.record++ % TUNES.length],
      F = house.home.lives?.[T.id]?.b,
      horn = room.spot("horn"),
      o = room.origin,
      spotM = [3.0, 0.92],
      spotF = [1.72, 1.6],
      own = house.tune;
    // The needle first
    s.frame({ hero: [3.26, 0.26, -2.75], muffin: [2.72, 0.62, 2.6], cam: [2.02, 1.3, 0.98], look: [3.08, 0.86, -0.28], fov: 46, blur: 0.2, tall: { cam: [2.0, 1.5, 1.35], look: [3.06, 0.86, -0.25], fov: 48 } });
    h.lookAt(() => room.spot("gramophone"));
    h.gesture("give");
    yield beat(g, 0.45);
    this.sfx("gram_on", { pos: horn });
    const crackle = this.sfx("gram_loop", { pos: horn, loop: true, gain: 0.5 });
    s.off.push(() => crackle.stop(0.6));
    room.want.record = 1;
    s.off.push(() => (room.want.record = 0));
    yield beat(g, 0.9);
    g.mood.tune = { set: T.set, house: true, fade: 0.4 };
    s.off.push(() => (g.mood.tune = own ?? null));
    for (let i = 0; i < 5; i++) g.sched.run(function* () { yield beat(g, 0.12 * i); g.fx.notes(v3(horn.x - 0.1, horn.y + 0.05, horn.z + 0.1), 0, 1, T.colors[i % 2]); }.call(this)); // prettier-ignore
    if (M) {
      M.actor.knitting = 0;
      s.off.push(() => house.settle());
      yield* g.say("hus_da_1", { actor: M.actor, gesture: "hands" });
    }

    // On the floor: what the child does, they all do
    room.disco = T.colors;
    s.off.push(() => (room.disco = null));
    if (M) M.place(o.x + spotM[0], o.z + spotM[1], -0.2, o.y, "house");
    if (F) {
      house.visit(F, spotF[0], spotF[1], 0.15, 0, 0.55);
      s.off.push(() => house.home.settle(T.id));
    }
    s.frame({ hero: [2.42, 1.42, 0], muffin: [2.02, 0.62, 0, 0, true], cam: [2.36, 1.12, 4.55], look: [2.36, 0.66, 0.9], fov: 40, blur: 0.15, tall: { cam: [2.36, 1.3, 5.5], look: [2.36, 0.72, 0.9], fov: 42 } });
    const crowd = [{ a: h, set: (v) => (p.yaw = v), base: 0 }, ...(m.on ? [{ a: m.actor, body: m, base: 0 }] : []), ...(M ? [{ a: M.actor, body: M, base: -0.15 }] : []), ...(F ? [{ a: F.actor, body: F, base: 0.15 }] : [])],
      home = crowd.map((q) => (q.body ? q.body.pos : p.pos).clone());
    let t = 0,
      n = 0,
      move = null;
    for (const q of crowd) q.a.feel?.("joy"), q.a.lookAt?.(null);
    s.each((dt) => {
      t += dt;
      const b = Math.floor(t / BEAT);
      if (b !== n) {
        n = b;
        g.fx.notes(v3(horn.x - 0.15, horn.y + 0.1, horn.z + 0.2), 0, 1, T.colors[n % 2]);
        crowd.forEach((q, i) => {
          if (!move) q.a.hopStretch?.(0.5 + 0.2 * ((n + i) % 2));
        });
      }
      crowd.forEach((q, i) => {
        const k = move ? clamp((t - move.t - 0.09 * i) / move.time) : 0,
          at = q.body ? q.body.pos : p.pos,
          sway = 0.3 * Math.sin((t / BEAT) * Math.PI + i * 0.4);
        let yaw = q.base + sway,
          y = Math.abs(Math.sin((t / BEAT) * Math.PI)) * 0.035,
          x = 0;
        if (move && k > 0 && k < 1) {
          const e = smooth(0, 1, k),
            up = Math.sin(Math.PI * k);
          if (move.spin) yaw = q.base + move.spin * TAU * e;
          y = up * (move.jump ?? 0);
          x = up * (move.side ?? 0) * (i % 2 ? -1 : 1);
        }
        at.set(home[i].x + x, home[i].y + y, home[i].z);
        if (q.body) q.a.yaw = yaw;
        else p.yaw = yaw;
      });
    });
    const MOVES = [
      { name: "whee", jump: 0.28, time: 0.6 },
      { spin: 1, jump: 0.2, time: 0.7 },
      { name: "stamp", side: 0.14, time: 0.55 },
      { name: "wave", jump: 0.08, time: 0.6 },
      { spin: -1, jump: 0.3, time: 0.7 },
      { name: "bow", time: 0.8 },
      { name: "shake", side: 0.1, time: 0.6 },
      { name: "cheer", spin: 2, jump: 0.6, time: 1.0 },
    ];
    yield* strokes(g, {
      n: MOVES.length,
      icon: "music",
      label: "Dans!",
      gap: 0.62,
      back: false,
      nudge: 3.5,
      stroke: (i) => {
        move = { ...MOVES[i], t };
        crowd.forEach((q, k) => {
          g.sched.run(function* () { yield beat(g, 0.09 * k); if (MOVES[i].name) q.a.gesture?.(MOVES[i].name); q.a.hopStretch?.(1); }.call(this)); // prettier-ignore
        });
        this.sfx(["jump_1", "jump_2"], { gain: 0.5 });
        this.sfx(`stardust_${1 + i}`, { gain: 0.55 });
        g.fx.burst(p.pos, 10, { y: 0.5, tile: i % 2 ? TILE.star : TILE.note, colors: T.colors, size: 0.16, speed: 1.6, life: 0.9, add: 0.4 });
        for (const q of crowd) g.fx.dust(q.body ? q.body.pos : p.pos, 3, "wood", 0.5);
      },
    });
    yield beat(g, 1.05);
    move = null;
    // The last note, and everybody bows
    g.fx.confetti(v3(p.pos.x, p.pos.y, p.pos.z), 46, 1.5, 1.4);
    this.sfx("sleigh_bells", { gain: 0.3 });
    g.mood.tune = own ?? { set: null, house: true };
    crackle.stop(0.5);
    for (const q of crowd) q.a.gesture?.("bow");
    if (M) yield* g.say("hus_da_2", { actor: M.actor, mood: "joy" });
    else yield beat(g, 1.2);
    g.stats.dances = (g.stats.dances ?? 0) + 1;
  }
}
