// In the hall of Gråriget everything is forbidden, so there is a lot to do. The child does every prank itself: jumps on the
// button, pulls the paper, pushes off with the chair. Nobody is hurt, and the king would secretly like to join in.
import * as THREE from "three";
import { Strip } from "../game/strip.js";
import { PRANKS, SIGNS, TOTAL, PAINT, PAPER_WAY, CHAIR_WAY } from "../content/pranks.js";
import { strokes, QUIET } from "./care.js";
import { beat, want, over, yawTo, flat, v3, lerp, smooth, damp, ease, pick, TILE, TAU } from "./kit.js";

const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Pranks {
  constructor(captive) {
    this.c = captive;
    this.g = captive.g;
    this.R = captive.room;
    this.K = captive.king;
    this.guards = captive.guards;
    this.offs = [];
    this.done = {};
    this.live = this.busy = this.stamping = false;
    this.boil = this.n = this.t = 0;
    this.strip = new Strip(this.g.root, (x, y, z) => this.at(x, y, z), PAPER_WAY);
    this.g.prop({ near: () => this.g.space.id === "grey", update: (dt) => this.update(dt) });
  }
  at(x, y, z) {
    return this.c.at(x, y, z);
  }
  king(id, o = {}) {
    return this.g.say(id, { actor: this.K.actor, ...o });
  }
  sfx(id, o) {
    return this.g.audio.sfx(id, o);
  }
  /** What can still be done today. */
  get open() {
    return SIGNS.filter((id) => !this.done[id] && (!PRANKS[id].power || this.g.player.powers[PRANKS[id].power]));
  }

  // --- Free to run around, until three of them have been done -----------------------------------------------------
  *run() {
    const g = this.g;
    this.n = 0;
    this.done = {};
    this.live = this.stamping = true;
    this.idle = 9;
    const start = (id) => void (this.live && !this.busy && this.open.includes(id) && (this.task = g.sched.run(this.prank(id), id)));
    for (const id of SIGNS) {
      const { at, r, h, icon, label } = PRANKS[id];
      this.offs.push(g.act({ space: "grey", pos: this.at(...at), r, h, icon, label, when: () => this.live && !this.busy && this.open.includes(id), run: () => start(id) }));
    }
    this.offs.push(g.on("prut", () => start("prut"))); // whoever can do that, may do it anywhere
    this.guards.forEach((b) => this.watch(b));
    this.K.actor.lookAt(() => (this.t % 7 < 4.4 ? g.hero : null));
    g.goalLine = "rig_goal";
    this.aim();
    yield () => this.n >= TOTAL && !this.busy;
    this.close();
  }
  close() {
    const g = this.g;
    this.live = this.stamping = false;
    for (const off of this.offs.splice(0)) off();
    want(g, null);
    g.setGoal(null);
  }
  /** Let go of everything, wherever we were. */
  clear() {
    this.task?.cancel();
    this.close();
    this.boil = 0;
    this.strip.grow(0);
  }
  /** How many have been done, and what lies nearest. */
  aim() {
    const g = this.g,
      id = this.nearest();
    if (!this.live || !id || this.n >= TOTAL) return;
    this.near = id;
    const q = this.at(...PRANKS[id].at);
    g.setGoal({ icon: "graa", x: q.x, z: q.z, space: "grey", count: this.n, total: TOTAL });
    want(g, { pos: v3(q.x, g.player.pos.y, q.z), r: PRANKS[id].r * 0.85, press: "act", space: "grey" });
  }
  nearest() {
    const p = this.g.player.pos,
      far = (id) => flat(this.at(...PRANKS[id].at), p) - (id === this.near ? 0.4 : 0);
    return this.open.sort((a, b) => far(a) - far(b))[0];
  }
  /** A guard keeps an eye on the child. That is all it dares. */
  watch(b, home = true) {
    const s = this.R.spot(b === this.guards[0] ? "vagtL" : "vagtR");
    b.hover = 1.5;
    b.actor.alarm = b.actor.scan = b.actor.dizzy = 0;
    b.brain = () => !b.target && this.live && b.actor.facePoint(this.g.player.pos);
    if (home) b.go(s.x, s.z, { speed: 2.2, near: 0.2 });
  }
  update(dt) {
    const { g, R, K } = this,
      a = K.actor;
    this.t += dt;
    // Stamp, stamp, stamp: all of it must be forbidden before five
    if (this.stamping && a.shown) {
      if ((this.stampT = (this.stampT ?? 0) - dt) < 0) {
        this.stampT = 1.25 + Math.random() * 0.9;
        R.stamp();
        this.sfx(["grey_stamp_1", "grey_stamp_2"], { pos: K.pos, gain: 0.5, delay: 0.22, reach: 16 });
      }
      const s = R.j.stamp.position,
        q = (this.fist ||= v3(0, 0, 0)).set(R.origin.x + s.x, R.origin.y + s.y + 0.16, R.origin.z + s.z - 0.03);
      if (!this.holds) (this.holds = true), a.hand("R", () => q);
    } else if (this.holds) (this.holds = false), a.hand("R", null);
    if (this.boil > 0)
      for (const [i, id] of ["steamL", "steamR"].entries()) {
        if (Math.random() > dt * 34 * this.boil) continue;
        const q = R.spot(id);
        g.fx.add({ x: q.x, y: q.y, z: q.z, vx: (i ? 1 : -1) * 0.35 + (Math.random() - 0.5) * 0.5, vy: 1.5 + Math.random(), vz: 0.2 + Math.random() * 0.4, drag: 1.1, life: 0.9 + Math.random() * 0.5, size: 0.26, grow: 3, tile: TILE.puff, color: "#f4f7fa", a: 0.75, out: 0.6, rot: Math.random() * TAU, spin: 1 });
      }
    if (!this.live || this.busy) return;
    if ((this.look = (this.look ?? 0) - dt) < 0) (this.look = 0.6), this.nearest() !== this.near && this.aim();
    // What one could do twinkles
    for (const id of this.open) {
      if (Math.random() > dt * 2.6) continue;
      const q = this.at(...PRANKS[id].at);
      g.fx.add({ x: q.x + (Math.random() - 0.5) * 0.6, y: q.y + 0.05 + Math.random() * 0.55, z: q.z + (Math.random() - 0.5) * 0.4, vy: 0.22, life: 1, size: 0.13, tile: Math.random() < 0.3 ? TILE.star : TILE.spark, color: "#ffe27a", add: 1, twinkle: 7 });
    }
    if ((this.idle -= dt) < 0 && !g.talking && !g.cutscene) {
      this.idle = 15 + Math.random() * 8;
      g.tell("rig_stemp", { actor: a });
    }
  }

  // --- One of them, from the first giggle until he has said what he thinks about it --------------------------------
  *prank(id) {
    const g = this.g,
      p = g.player,
      m = g.muffin;
    this.busy = true;
    this.had = g.did(`rig_${id}`);
    g.hush();
    want(g, null);
    const free = p.lock();
    p.setBush(false);
    g.button = QUIET; // the buttons stay in the picture: they are what one does it with
    try {
      yield* this[id]();
      this.done[id] = true;
      this.n++;
      g.stats.pranks = (g.stats.pranks ?? 0) + 1;
      g.mark(`rig_${id}`);
      if (this.n < TOTAL) yield* g.scene(this.cross(id));
    } finally {
      this.task = null;
      this.c.track = null;
      this.loop?.stop?.(0.2);
      this.loop = null;
      g.button = null;
      g.brush.inHand = false;
      g.hero.stoop = 0;
      g.hero.hand("L", null).hand("R", null);
      g.hero.tilt.set(0, 0, 0);
      p.setBush(false);
      if (p.aloft) (p.aloft = false), p.place(p.pos.x, p.pos.z, p.yaw, this.R.origin.y);
      m.held = false;
      m.actor.tilt.set(0, 0, 0);
      m.actor.lookAt(null);
      m.mode = "follow";
      free();
      this.busy = false;
      this.stamping = this.live && this.n < TOTAL;
      this.idle = 8;
      if (this.live) this.K.actor.lookAt(() => (this.t % 7 < 4.4 ? g.hero : null));
      this.aim();
    }
  }
  /** Where the child stands, which way it looks, and where Muffin is: x, z, yaw. */
  stand([x, z, yaw], mate) {
    const g = this.g,
      m = g.muffin,
      q = this.at(x, 0, z),
      w = this.at(mate[0], 0, mate[1]);
    g.player.place(q.x, q.z, yaw, q.y);
    if (!m.on) return;
    m.mode = "scene";
    m.held = false;
    m.up = 0;
    m.from = null;
    m.actor.scaleNow = m.size;
    m.place(w.x, w.z, mate[2] ?? yawTo(w, q), w.y, "grey");
    m.actor.feel("happy");
  }
  /** Through the air in an arc. */
  *leap(to, { time = 0.45, height = 0.5, yaw = this.g.player.yaw } = {}) {
    const p = this.g.player,
      from = p.pos.clone(),
      y0 = p.yaw;
    p.aloft = true;
    this.sfx(["jump_1", "jump_2"], { pos: from });
    this.g.hero.hopStretch(1.2);
    yield* over(beat(this.g, time), (t) => {
      p.pos.lerpVectors(from, to, t);
      p.pos.y += Math.sin(Math.PI * t) * height;
      p.yaw = y0 + turn(y0, yaw) * smooth(0, 0.8, t);
    });
    this.g.hero.land(1);
  }
  *land(x, z, yaw) {
    const p = this.g.player,
      q = this.at(x, 0, z);
    yield* this.leap(q, { yaw, height: 0.35 });
    this.sfx("land_soft_1", { pos: q });
    p.aloft = false;
    p.place(q.x, q.z, yaw, q.y);
  }
  /** His own picture, behind the bench. */
  him() {
    this.c.shot([0.35, 2.45, -0.4], [0.05, 2.5, -3.7], 38, { blur: 0.4 });
  }

  // --- What he thinks about it ----------------------------------------------------------------------------------
  *cross(id) {
    const { g, R, K } = this,
      a = K.actor,
      i = SIGNS.indexOf(id),
      B = this.guards[1],
      A = B.actor;
    this.c.seat();
    a.lookAt(() => g.hero);
    this.c.shot([0.25, 2.25, 1.5], [0, 3.02, -3.7], 45);
    a.feel("angry");
    yield beat(g, 0.25);
    R.anger = this.n === 1 ? 0.4 : 0.72;
    this.sfx("grey_needle", { gain: 0.8 });
    a.gesture("stamp");
    if (this.n > 1) (this.boil = 0.35), this.sfx("grey_steam", { gain: 0.45, rate: 1.15 }).stop(1.6);
    if (this.n === 1) yield* this.king("rig_sur1", { mood: "angry" });
    else {
      // For a moment he forgets himself
      const s = g.sched.run(this.king("rig_sur2"));
      yield beat(g, 0.9);
      a.feel("joy");
      yield beat(g, 1.15);
      a.feel("angry");
      yield s;
    }
    // One more sign on the bench. If it hangs there already, he can point at it
    const j = R.j[`sign${i}`].position,
      s = this.at(j.x, 0, j.z);
    if (this.had) {
      this.c.shot([j.x * 0.4, 1.9, -0.2], [j.x * 0.75, 1.6, -2.7], 42, { blur: 0.3 });
      g.fx.burst(this.at(j.x, j.y, j.z + 0.1), 8, { y: 0, tile: TILE.star, color: "#ffe9a8", size: 0.1, speed: 1.2, life: 0.5, add: 1 });
      return void (yield* this.king("rig_skilt", { mood: "angry", gesture: "point" }));
    }
    B.brain = null;
    B.stop();
    B.held = true;
    B.pos.set(s.x, R.origin.y + j.y + 0.05, s.z + 0.72);
    A.yaw = Math.PI;
    A.yawGoal = null;
    A.alarm = 0.8;
    const off = j.x > 0.9 ? -1 : 1;
    this.c.shot([j.x + 1.5 * off, 1.75, -0.62], [j.x + 0.1 * off, 1.3, -2.45], 41, { blur: 0.3 });
    if (!this.c.brief) g.sched.run(g.say("rig_snu", { actor: A }));
    yield beat(g, 0.35);
    for (let k = 0; k < 3; k++) {
      this.sfx(["grey_hammer_1", "grey_hammer_2"][k % 2], { pos: s, gain: 0.9 });
      if (!k) R.sign(i);
      B.pos.z -= 0.18;
      g.cam.shake(0.06);
      g.fx.burst(this.at(j.x, j.y, j.z + 0.1), 5, { y: 0, tile: TILE.star, color: "#ffe9a8", size: 0.1, speed: 1.3, life: 0.4, add: 1 });
      yield beat(g, 0.3);
      B.pos.z += 0.18;
    }
    yield () => !g.talking || g.fast;
    B.held = false;
    this.watch(B);
  }

  // --- 1. The big red button --------------------------------------------------------------------------------------
  *knap() {
    const { g, R, K, c } = this,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      top = R.spot("knapTop"),
      leak = R.spot("leak"),
      dip = R.j.button;
    this.stand([3.5, 0.5, 2.6], [3.0, -0.55, 1.9]);
    c.shot([2.35, 1.5, 3.3], [3.9, 1.35, -0.5], 46, { blur: 0.3 });
    h.lookAt(() => top);
    m.actor.lookAt(() => top);
    K.actor.feel("scared");
    if (!this.had) g.sched.run(this.king("rig_knap", { mood: "scared" }));
    let on = false,
      last = null;
    c.track = () => on && (p.pos.y = top.y + dip.position.y - dip.userData.rest.y);
    // One jump for every press, each of them higher than the last
    const jump = function* (i) {
      on = false;
      h.lookAt(null);
      h.feel("joy");
      yield* this.leap(v3(top.x, top.y, top.z), { time: 0.42 + 0.07 * i, height: 0.42 + 0.22 * i, yaw: -0.45 });
      p.aloft = "still";
      on = true;
      R.press();
      this.sfx("grey_button", { pos: top, rate: 1 + i * 0.09 });
      g.cam.shake(0.1 + i * 0.08);
      g.fx.ring(top, "#ff8a7a", 0.8 + 0.3 * i, 0.02, 0.4);
      m.hop(2.2 + i);
      if (i === 0) (R.want.flow = 0.02), this.sfx("vacuum_choke", { pos: leak, gain: 0.7, delay: 0.15 });
      if (i === 1) {
        this.sfx("machine_horn", { pos: leak, gain: 0.35, rate: 1.4, delay: 0.1 });
        for (let k = 0; k < 9; k++) {
          g.cam.shake(0.07);
          g.fx.puff(v3(leak.x - 0.1, leak.y - 1 + k * 0.22, leak.z), { color: "#ffffff", n: 1, size: 0.25, speed: 0.6 });
          yield beat(g, 0.07);
        }
      }
    };
    yield* strokes(g, { n: 3, icon: "knap", label: "Tryk", gap: 0.95, nudge: 6, back: false, stroke: (i) => (last = g.sched.run(jump.call(this, i))) });
    yield last;
    // Now it can hold on no longer
    c.shot([0.5, 2.9, 8.7], [0.5, 1.5, -0.7], 44);
    R.want.flow = 1.3;
    this.sfx("grey_squirt", { pos: leak, gain: 1 });
    g.cam.shake(0.35);
    h.gesture("cheer");
    m.cheer();
    const at = [[3.4, 0, 1.3], [0.2, 2.45, -3.55], [1.3, 0, 0.1], [-1.4, 2.7, -4.65], [-0.4, 0, 1.9], [2.2, 1.9, -4.65], [-2.6, 0, 0.6], [-4.7, 0, 2.3], [-5.95, 2.0, -0.7], [0, 1.3, -2.5], [-3.5, 0, -1.4], [4.4, 1.9, -4.3]]; // prettier-ignore
    for (const [i, q] of at.entries()) {
      g.sched.run(this.blob(leak, q, i));
      yield beat(g, i < 2 ? 0.1 : 0.17);
    }
    h.gesture("cheer");
    yield beat(g, 1.2);
    R.want.flow = 1;
    on = false;
    yield* this.land(3.35, 0.35, -0.7);
  }
  /** A blob of colour through the air, and what it does where it lands. */
  *blob(from, [x, y, z], i) {
    const g = this.g,
      to = this.at(x, y, z),
      T = 0.7 + 0.12 * (i % 3),
      G = 11,
      c = new THREE.Color(PAINT[i % PAINT.length]),
      v = v3((to.x - from.x) / T, (to.y - from.y) / T + 0.5 * G * T, (to.z - from.z) / T),
      off = () => (Math.random() - 0.5) * 0.5;
    for (let k = 0; k < 13; k++) g.fx.add({ x: from.x, y: from.y, z: from.z, vx: v.x + off(), vy: v.y + off(), vz: v.z + off(), g: G, life: T, delay: k * 0.012, size: 0.3 - k * 0.014, tile: TILE.dot, r: c.r, gg: c.g, b: c.b, add: 0.15, stretch: 0.05, out: 0.02 });
    yield beat(g, T);
    this.R.splash(x, y, z, 1 + 0.11 * ((i * 7) % 5), 5);
    this.sfx(`paint_splash_${1 + (i % 4)}`, { pos: to, gain: 0.7, vary: 0.12 });
    if (y === 0) g.fx.splat(to, 0.9, c);
    g.fx.burst(to, 9, { y: 0.1, tile: TILE.dot, color: c, size: 0.13, speed: 2.4, g: 9, life: 0.6, add: 0.2 });
    if (i !== 1) return;
    // That one was for him
    const a = this.K.actor;
    this.stamping = false;
    a.feel("surprised");
    a.popHat(1.2);
    a.colour = 0.5;
    yield beat(g, 1.6);
    a.colour = 0;
  }

  // --- 2. Take a number ------------------------------------------------------------------------------------------------
  *nummer() {
    const { g, R, K, c, strip } = this,
      h = g.hero,
      m = g.muffin,
      slot = R.spot("slot"),
      push = this.at(-5.31, 0.62, 0.81),
      [A] = this.guards;
    this.stand([-5.42, 1.18, 2.79], [-4.5, 0.36, -0.35]);
    c.shot([-2.75, 1.5, 1.8], [-5.1, 0.78, 0.95], 42, { blur: 0.3 });
    h.lookAt(() => slot);
    m.actor.lookAt(() => slot);
    A.brain = null;
    A.stop();
    const a = this.at(-4.5, 0, 2.3);
    A.place(a.x, a.z, yawTo(a, slot), null, "grey");
    let goal = 0,
      press = 0;
    c.track = (dt) => {
      strip.grow(damp(strip.k, goal, 7, dt));
      press = damp(press, 0, 6, dt);
    };
    h.hand("R", () => push);
    yield* strokes(g, {
      n: 3, icon: "billet", label: "Træk", gap: 0.95, nudge: 6, back: false,
      stroke: (i) => {
        R.push();
        press = 1;
        this.sfx("grey_ticket", { pos: slot, rate: 1 + i * 0.08 });
        goal = [0.022, 0.05, 0.085][i];
        h.feel(["surprised", "happy", "joy"][i]);
        h.hopStretch(0.5);
        m.hop(2 + i);
        if (i === 1 && !this.had) g.sched.run(g.say("rig_num1", { actor: A.actor }));
      },
    }); // prettier-ignore
    yield () => !g.talking || g.fast;
    // … and it cannot stop
    const whirr = (this.loop = this.sfx("grey_printer", { loop: true, gain: 0.7, pos: slot }));
    h.hand("R", null);
    h.feel("joy");
    h.gesture("cheer");
    m.cheer();
    c.track = null;
    c.shot([-2.6, 1.9, 5.2], [-4.4, 0.4, 1.0], 44);
    const s = g.cam.shot,
      from = s.pos.clone(),
      gaze = s.look.clone(),
      him = this.at(0, 2.45, -3.7),
      to = c.lens([0.25, 2.4, 0.3], [0, 2.45, -3.7], 1.35),
      tip = strip.tip.clone(),
      k0 = strip.k;
    let words = null;
    K.actor.lookAt(() => tip);
    yield* over(beat(g, 4.6), (t) => {
      const k = lerp(k0, 1, t < 0.75 ? (t / 0.75) ** 1.35 * 0.82 : 0.82 + 0.18 * ((t - 0.75) / 0.25));
      strip.grow(k);
      tip.lerp(strip.tip, 0.2);
      whirr.setRate(1 + 0.5 * t);
      if (g.cam.shot === s) {
        // The lens runs along with the end of the paper until it has found him
        s.pos.lerpVectors(from, to, smooth(0.12, 0.78, t));
        s.look.lerpVectors(gaze, tip, smooth(0, 0.2, t)).lerp(him, smooth(0.5, 0.76, t));
      }
      if (words || k < 0.72) return;
      // From here on it goes round him
      this.stamping = false;
      K.actor.feel("surprised");
      words = g.sched.run(this.king("rig_num2", { mood: "scared" }));
    });
    whirr.stop(0.2);
    this.sfx("grey_ticket", { pos: slot, rate: 0.7 });
    yield words;
    yield beat(g, 0.25);
    this.sfx("paper_rip_3", { pos: K.pos, gain: 1 });
    strip.grow(0);
    K.actor.feel("angry");
    K.actor.gesture("cheer");
    K.actor.popHat(1);
    c.papers(this.at(0, 2.5, -3.6), 70, { speed: 3.6, up: 2, lift: 2.6, spread: 0.7, size: 0.18, life: 2.4 });
    for (let i = 0; i < 6; i++) c.papers(this.at(-4 + i * 0.75, 0.1, 1.5 - i * 0.4), 5, { speed: 1 });
    yield beat(g, 1);
    this.watch(A);
  }

  // --- 3. The fastest chair in the kingdom ---------------------------------------------------------------------------
  *stol() {
    const { g, R, K, c } = this,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      C = R.chair,
      o = R.origin,
      yaw0 = C.yaw,
      seat = () => v3(o.x + C.x, o.y + 0.61, o.z + C.z),
      ahead = (a) => v3(Math.sin(a), 0, Math.cos(a));
    this.stand([-1.75, 0.95, -2.3], [-2.9, -0.45]);
    c.shot([-1.6, 1.55, 4.6], [-2.4, 0.95, 0.35], 42);
    const s = g.cam.shot;
    h.feel("joy");
    yield* this.leap(seat(), { yaw: yaw0 });
    p.aloft = "still";
    h.gesture("sit", { hold: true });
    this.sfx("grey_squeak_1", { pos: p.pos });
    // Round and round between the ropes and the paper
    const way = new THREE.CatmullRomCurve3(CHAIR_WAY.map(([x, z]) => v3(x, 0, z)), true, "centripetal"),
      L = way.getLength(),
      roller = (this.loop = this.sfx("grey_chair", { loop: true, gain: 0, pos: p.pos }));
    let v = 0,
      goal = 0,
      gone = 0,
      whirl = 0,
      spun = 0,
      sink = 1,
      heading = yaw0,
      shove = false;
    c.track = (dt) => {
      v = damp(v, goal, goal > v ? 5 : 1.4, dt);
      gone += v * dt;
      const u = (gone / L) % 1,
        q = way.getPointAt(u),
        w = way.getTangentAt(u);
      heading += turn(heading, Math.atan2(w.x, w.z)) * Math.min(1, dt * 9 * smooth(0, 0.6, gone));
      spun += whirl * dt;
      sink = damp(sink, 0, 6, dt);
      Object.assign(C, { x: q.x, z: q.z, yaw: heading + spun, tilt: -0.02 * v });
      p.pos.copy(seat());
      p.pos.y -= sink * 0.03;
      p.yaw = C.yaw;
      h.tilt.set(-0.03 * v, 0, 0.05 * v * Math.sin(spun));
      roller.setGain(Math.min(0.8, v * 0.16));
      roller.setRate(0.75 + v * 0.13);
      if (shove) {
        // Muffin pushes with all he has
        const b = ahead(heading),
          r = lerp(0.62, 0.95, smooth(3, 5.5, v));
        m.pos.set(p.pos.x - b.x * r, o.y + (v > 4 ? 0.1 + 0.12 * Math.abs(Math.sin(g.time * 11)) : 0), p.pos.z - b.z * r);
        m.actor.yaw = heading;
        m.actor.tilt.x = 0.3 * Math.min(1, v);
      }
      const fast = v > 4;
      if (v > 2.5 && Math.random() < dt * 14) g.fx.add({ x: p.pos.x, y: o.y + 0.1, z: p.pos.z, vx: (Math.random() - 0.5) * 0.8, vy: 0.5, vz: (Math.random() - 0.5) * 0.8, life: 0.5, size: 0.14, tile: fast ? TILE.star : TILE.puff, color: fast ? pick(PAINT) : "#cfd3da", a: 0.7, add: fast ? 0.6 : 0 });
      if (g.cam.shot !== s) return;
      const e = 1 - Math.exp(-dt * 4.2);
      s.pos.lerp(this.at(C.x * 0.62, 1.55, C.z * 0.75 + 4.3 * (g.cam.portrait ? 1.5 : 1)), e);
      s.look.lerp(this.at(C.x, 0.98, C.z), Math.min(1, e * 2.2));
    };
    if (m.on) {
      m.held = true;
      const q = seat().addScaledVector(ahead(yaw0), -0.62).setY(o.y),
        a = m.pos.clone();
      yield* over(beat(g, 0.3), (t) => {
        m.pos.lerpVectors(a, q, t);
        m.pos.y += Math.sin(Math.PI * t) * 0.3;
        m.actor.yaw = yaw0;
      });
      shove = true;
    }
    K.actor.lookAt(() => h);
    yield* strokes(g, {
      n: 3, icon: "stol", label: "Skub", gap: 1, nudge: 5, back: false,
      stroke: (i) => {
        goal = [1.5, 3.1, 5.4][i];
        sink = 1;
        this.sfx(["grey_squeak_1", "grey_squeak_2"][i % 2], { pos: p.pos, gain: 0.8 });
        h.feel("joy");
        m.actor.hopStretch?.(1);
        if (i === 0) h.gesture("whee", { hold: true });
        if (i === 1 && !this.had) g.sched.run(this.king("rig_stol1", { mood: "angry" }));
        if (i === 2) whirl = 5.5;
      },
    }); // prettier-ignore
    yield beat(g, 1.5);
    // The wind of it pulls out every drawer
    R.boxes(1);
    this.sfx("rummage", { gain: 0.8 });
    c.papers(this.at(3.8, 2, -4), 20, { speed: 2.4 });
    yield beat(g, 1.6);
    goal = 0;
    whirl = 13;
    yield beat(g, 0.9);
    this.him();
    this.stamping = false;
    yield* this.king("rig_stol2", { mood: "surprised" });
    R.boxes(0);
    c.shot([C.x + 0.9, 1.35, C.z + 3.3], [C.x + 0.35, 0.8, C.z], 42, { blur: 0.3 });
    whirl = 1.5;
    h.gesture("sit", { hold: true });
    this.giddy(v3(p.pos.x, p.pos.y + 0.8, p.pos.z), 0.32);
    yield beat(g, 0.7);
    // Off again, a little giddy
    shove = false;
    c.track = null;
    roller.stop(0.2);
    m.held = false;
    m.actor.tilt.set(0, 0, 0);
    h.tilt.set(0, 0, 0);
    h.stopGestures();
    yield* this.land(C.x + 0.8, C.z + 0.4, 0.1);
    h.gesture("laugh");
    yield beat(g, 0.9);
  }
  /** Stars round somebody's head. */
  giddy(q, r) {
    for (let i = 0; i < 7; i++) this.g.fx.add({ x: q.x + Math.cos(i) * r, y: q.y, z: q.z + Math.sin(i) * r, vx: -Math.sin(i) * 0.6, vz: Math.cos(i) * 0.6, drag: 1.5, life: 1.3, size: 0.17, tile: TILE.star, color: "#ffe27a", add: 0.8, spin: 4 });
  }

  // --- 4. A bush in the flower pot -----------------------------------------------------------------------------------
  *busk() {
    const { g, R, K, c } = this,
      p = g.player,
      h = g.hero,
      [A] = this.guards,
      a = A.actor,
      pot = R.spot("busk"),
      foot = R.spot("buskFoot"),
      by = this.at(-1.15, 0, 1.75),
      over_ = this.at(-2.2, 0, 2.5);
    this.stand([-1.25, 2.6, yawTo(foot, pot)], [-3.05, 2.3]);
    c.shot([0.35, 1.7, 6.6], [-1.75, 0.95, 2.5], 40);
    A.brain = null;
    A.stop();
    yield beat(g, 0.15);
    yield* this.leap(v3(pot.x, pot.y - 0.08, pot.z), { time: 0.5, height: 0.7, yaw: 0.5 });
    p.aloft = "still";
    p.setBush(true);
    A.go(by.x, by.z, { speed: 3.4, near: 0.15, timeout: 4 });
    a.scan = 1;
    this.sfx("drone_scan", { pos: A.pos });
    yield () => !A.target || g.fast;
    a.yawGoal = yawTo(by, pot);
    g.fx.emote(a, TILE.what, { color: "#ffe066", y: 0.75 });
    if (!this.had) yield* g.say("rig_busk1", { actor: a });
    else yield beat(g, 0.4);
    a.scan = 0;
    this.him();
    K.actor.lookAt(() => pot);
    yield* this.king("rig_busk2", { mood: "proud", gesture: "point" });
    // Water for the bush. It tickles
    c.shot([-0.5, 1.8, 6.5], [-2.0, 1.5, 2.7], 44);
    A.hover = 1.72;
    A.go(over_.x, over_.z, { speed: 2.4, near: 0.06, timeout: 1.2, snap: false });
    yield beat(g, 0.75);
    a.yawGoal = 0;
    yield beat(g, 0.2);
    this.sfx("water_pour", { pos: pot, gain: 0.9 });
    const q = v3(0, 0, 0),
      some = (k) => (Math.random() - 0.5) * k;
    c.track = (dt) => {
      q.setFromMatrixPosition(a.j.nozzle.matrixWorld);
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 40) g.fx.add({ x: q.x + some(0.1), y: q.y - 0.05, z: q.z + some(0.1), vx: some(0.5), vy: -0.6, vz: some(0.5), g: 10, life: 0.42, size: 0.1, tile: TILE.drop, color: "#cfeeff", add: 0.2, stretch: 0.08 });
      g.brush.bushS.kick(Math.sin(g.time * 34) * dt * 60);
    };
    yield beat(g, 0.5);
    this.sfx("mos_giggle_1", { pos: pot, rate: 1.8, gain: 0.5 });
    yield beat(g, 0.9);
    c.track = null;
    // … and makes it flower
    const mid = v3(pot.x, p.pos.y + 0.6, pot.z),
      to = g.cam.shot.pos.clone().sub(mid).normalize(),
      x = v3(to.z, 0, -to.x).normalize(),
      flowers = [];
    for (let i = 0; i < 15; i++) {
      const r = 0.95 * Math.sqrt((i + 0.5) / 15),
        w = mid.clone().addScaledVector(x, 0.62 * r * Math.cos(i * 2.4)).addScaledVector(to, 0.66 * Math.sqrt(1 - r * r) + 0.05),
        o = { x: w.x, y: w.y + 0.5 * r * Math.sin(i * 2.4), z: w.z, life: 30, in: 0.01, out: 0.02, delay: i * 0.06 };
      flowers.push(g.fx.add({ ...o, size: 0.2, tile: TILE.splat, color: PAINT[i % PAINT.length], rot: i }), g.fx.add({ ...o, delay: o.delay + 0.05, size: 0.07, tile: TILE.dot, color: "#fff3b0" }));
    }
    this.sfx("stardust_5", { pos: pot });
    yield* strokes(g, { n: 1, icon: "talk", label: "BØH!", gap: 1, nudge: 7, back: false, stroke: () => p.setBush(false) });
    for (const f of flowers) Object.assign(f, { delay: 0, life: f.t + 0.9, out: 0.4, vx: (f.x - mid.x) * 5, vy: 2 + 3 * (f.y - mid.y), vz: (f.z - mid.z) * 5, g: 7, spin: some(12) });
    h.feel("joy");
    h.gesture("cheer");
    h.hopStretch(2);
    g.cam.shake(0.3);
    g.fx.burst(pot, 30, { y: 0.7, tile: TILE.leaf, colors: ["#6fae48", "#8fc65a", "#4f8a3c"], size: 0.2, add: 0, speed: 3.6, g: 5, spin: 8 });
    this.sfx("drone_confused", { pos: A.pos });
    a.dizzy = 1;
    const away = this.at(-0.5, 0, 1);
    A.go(away.x, away.z, { speed: 6, near: 0.3, timeout: 1.2 });
    g.fx.emote(a, TILE.bang, { color: "#ff6a4d", y: 0.8, size: 0.7 });
    yield* g.say("rig_boeh", { mood: "joy" });
    c.shot([0.3, 2.2, 1.0], [0, 2.15, -3.6], 40);
    yield* this.tumble();
    this.watch(A);
    c.shot([-0.9, 1.4, 5.6], [-1.8, 0.8, 2.7], 42);
    h.gesture("laugh");
    yield beat(g, 0.5);
    yield* this.land(-1.25, 2.75, 1.2);
  }
  /** He disappears behind his bench, and all that can be seen of him is two long legs. */
  *tumble() {
    const { g, K, c } = this,
      a = K.actor,
      b = this.R.spot("boss"),
      legs = (k) => {
        K.pos.set(b.x, b.y + 1.42 * k, b.z - 0.28 * k);
        a.tilt.x = -2.95 * k;
      };
    this.stamping = false;
    a.feel("scared");
    a.popHat(1.6);
    a.hang = 1; // the legs kick
    yield beat(g, 0.18);
    this.sfx("slide_loop", { pos: K.pos, rate: 1.5, gain: 0.5 }).stop(0.45);
    yield* over(beat(g, 0.5), legs, ease.in);
    this.sfx("rummage", { pos: K.pos, gain: 1 });
    this.sfx("land_hard", { pos: K.pos, gain: 0.7 });
    g.cam.shake(0.25);
    c.papers(this.at(0, 2.0, -3.4), 26, { speed: 2.6, up: 2.2, lift: 2.4 });
    yield* over(beat(g, 1.25), (t) => (a.tilt.z = 0.12 * Math.sin(t * 16) * (1 - t)));
    a.hang = 0;
    yield* over(beat(g, 0.4), (t) => legs(1 - t), ease.inOut);
    a.tilt.set(0, 0, 0);
    a.feel("angry");
    yield beat(g, 0.3);
  }

  // --- 5. A more cheerful portrait ------------------------------------------------------------------------------------
  *mal() {
    const { g, R, K, c } = this,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      face = R.spot("kingFace");
    this.stand([-4.45, -3.2, Math.PI], [-3.45, -2.75]);
    c.shot([-3.3, 1.6, 0.12], [-4.3, 1.72, -4.4], 50);
    const [A] = this.guards,
      far = this.at(-0.6, 0, 0.4);
    A.go(far.x, far.z, { speed: 5, near: 0.3 });
    h.lookAt(() => face);
    m.actor.lookAt(() => face);
    g.brush.inHand = true;
    let last = null;
    yield* strokes(g, {
      n: 3, icon: "brush", label: "Mal", gap: 0.85, nudge: 6, back: false,
      stroke: (i) => {
        last = g.sched.run(this.dab(i));
        if (i === 1) m.cheer();
      },
    }); // prettier-ignore
    yield last;
    yield beat(g, 0.5);
    c.shot([-3.75, 2.05, -1.4], [-4.45, 1.95, -4.6], 48);
    h.gesture("laugh");
    this.sfx("mos_giggle_3", { pos: p.pos, rate: 1.7, gain: 0.45 });
    yield beat(g, 1.2);
    this.him();
    this.stamping = false;
    K.actor.lookAt(() => face);
    yield* this.king("rig_mal1", { mood: "surprised", gesture: "gasp" });
    // He tries to see himself in it
    K.actor.feel("proud");
    const s = g.sched.run(this.king("rig_mal2"));
    yield beat(g, 2.2);
    K.actor.feel("angry");
    K.actor.gesture("stamp");
    yield s;
    this.watch(A);
  }
  *dab(i) {
    const { g, R } = this,
      p = g.player,
      h = g.hero,
      y0 = R.origin.y,
      at = this.at(-4.45, [2.0, 2.35, 1.3][i], -4.55),
      colors = [["#ff8fc4", "#ff5c86"], ["#4db4ff", "#ffe14a"], PAINT][i];
    p.aloft = true;
    h.gesture("brush", { speed: 1.5 });
    h.feel("joy");
    this.sfx(`brush_swing_${1 + i}`, { pos: p.pos });
    let did = false;
    yield* over(beat(g, 0.62), (t) => {
      p.pos.y = y0 + Math.sin(Math.PI * t) * [0.95, 1.1, 0.45][i];
      if (did || t < 0.4) return;
      did = true;
      this.sfx(`paint_splash_${1 + i}`, { pos: at, gain: 0.9 });
      g.fx.burst(at, 26, { y: 0, tile: [TILE.dot, TILE.drop], colors, size: 0.16, speed: 2.6, g: 8, life: 0.7, spread: 0.5, add: 0.2 });
      g.sched.run(over(beat(g, 0.7), (k) => (R.king[i] = k)));
    });
    h.land(0.7);
    p.aloft = false;
    p.place(p.pos.x, p.pos.z, Math.PI, y0);
  }

  // --- 6. … -----------------------------------------------------------------------------------------------------------
  *prut() {
    const { g, R, K, c } = this,
      p = g.player,
      h = g.hero,
      m = g.muffin;
    this.stand([0, 0.75, 0], [1.0, 1.1]);
    c.shot([0.25, 1.35, 5.2], [0, 1.25, -1.2], 42);
    h.feel("sly");
    const toot = (i) => {
      this.sfx([["prut_1", "prut_a"], ["prut_4", "prut_d"], ["prut_giant"]][i], { pos: p.pos, gain: [0.7, 0.9, 1][i] });
      g.fx.puff(v3(p.pos.x, R.origin.y, p.pos.z - 0.15), { color: "#ffb066", n: [8, 14, 22][i], size: [0.35, 0.45, 0.75][i], y: 0.3, speed: [1.2, 2.2, 5][i], up: 0.3, life: 1 + i * 0.4 });
      g.fx.ring(p.pos, "#ffb066", [0.8, 1.4, 4.5][i], 0.05, 0.4 + 0.25 * i);
      g.cam.shake([0.05, 0.16, 0.6][i]);
      h.hopStretch(0.8 + i * 0.5);
      h.gesture("gasp", { speed: 1.5 });
      h.feel(["surprised", "happy", "joy"][i]);
      m.hop(2.4 + i);
      g.stats.farts++;
    };
    yield* strokes(g, {
      n: 3, icon: "prut", label: "Prut", gap: 0.95, nudge: 6, back: false,
      stroke: (i) => {
        toot(i);
        if (i === 1) {
          K.actor.feel("surprised");
          for (const b of this.guards) g.fx.emote(b.actor, TILE.what, { color: "#ffe066", y: 0.75 });
          if (!this.had) g.sched.run(this.king("rig_prut1", { mood: "surprised" }));
        }
        if (i < 2) return;
        // Everything that is not nailed down
        c.papers(this.at(0, 2, -3), 60, { speed: 4, up: 2.4, lift: 3, spread: 1.6 });
        c.papers(this.at(2.9, 0.6, 2.4), 40, { speed: 4, up: 2, lift: 3, spread: 1.2 });
        K.actor.popHat(2);
        this.stamping = false;
        for (const [k, b] of this.guards.entries()) (b.actor.dizzy = 1), b.vel.set(k ? 4 : -4, 0, -3);
        R.boxes(0.6);
      },
    }); // prettier-ignore
    m.cheer();
    yield beat(g, 1.2);
    this.him();
    for (let i = 0; i < 12; i++) {
      const q = this.at(-1.4 + i * 0.25, 1.7 + Math.random() * 1.2, -2.5 + Math.random());
      g.fx.add({ x: q.x, y: q.y, z: q.z, vx: 0.2, life: 2.6, size: 0.7, tile: TILE.puff, color: "#ffc58a", a: 0.35, grow: 1.5, spin: 0.4 });
    }
    yield* this.king("rig_prut2", { mood: "scared", gesture: "hands" });
    R.boxes(0);
    this.guards.forEach((b) => this.watch(b));
  }
}
