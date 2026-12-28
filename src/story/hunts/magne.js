// The fourth hunt: every spoon on the hill has flown out of the window, and Karla after them, backwards and laughing. At the
// end of the way stands Magne with half a kitchen on him. He does not take it. It just comes. Everybody walks round him, so
// that they do not lose their belts. But a magnet has two sides, and nobody has ever asked him to turn round.
import { Hunt, Walk, ALL, LITTLE, strokes } from "../hunt.js";
import { beat, clamp, damp, ease, flat, lerp, over, until, v3, want, yawTo, TILE } from "../kit.js";
import { Iron, hat, klonk, place } from "./kitchen.js";
import { Road } from "./things.js";
import { Spring } from "../../core/math.js";
import * as THREE from "three";

const MEET = { x: 78, z: 28 },
  IN = Math.atan2(-13, -13), // the way everybody comes from, seen from him
  WAY = [[20, -4], [29, -1], [47, -1], [65, 15], [73.5, 23.5]],
  KARLA = -1.25, // where she sticks: at his right side, so that both of them can be seen
  // What he is made of, as it was sculpted: things stick a little outside the fluff
  BODY = { joint: "body", at: [0, 0.3, 0], c: [0, 0.372, -0.01], r: [0.334, 0.308, 0.294] },
  CHEST = { joint: "chest", at: [0, 0.54, 0], c: [0, 0.59, -0.006], r: [0.284, 0.218, 0.25] },
  HEAD = { joint: "head", at: [0, 0.69, 0.01], c: [0, 0.792, 0.008], r: [0.252, 0.196, 0.224] },
  ARM = (s) => ({ joint: s > 0 ? "armL" : "armR", at: [s * 0.262, 0.635, 0], c: [s * 0.33, 0.54, 0.03], r: [0.105, 0.135, 0.105] }),
  // Half a kitchen: what, where, round him from the front to his left, up, turned, how big
  LOAD = [
    ["pan", BODY, 0.62, -0.05, 0.5, 1], ["lid", BODY, 1.25, 0.2, 0, 1], ["spoon", BODY, -0.35, 0.5, 0.7, 1], ["teaspoon", BODY, -0.1, 0.25, -0.5, 1], ["key", BODY, 0.18, 0.56, 0.3, 1],
    ["redpot", BODY, 1.75, -0.2, 0, 0.9], ["whisk", CHEST, 0.42, 0.18, -0.6, 1], ["teaspoon", CHEST, -0.42, 0.1, 0.9, 1], ["ladle", CHEST, -0.85, 0.05, 0.25, 1],
    ["horseshoe", CHEST, 0.02, -0.1, 3.1, 1], ["colander", HEAD, 1.15, 0.35, 0, 0.92], ["spoon", HEAD, -0.95, 0.3, 0.4, 1], ["teaspoon", HEAD, -0.55, 0.75, 1.2, 1], ["bell", HEAD, 0.4, 0.92, 0, 0.9],
    ["fork", ARM(1), 1.2, 0.1, 0.3, 1], ["tray", ARM(1), 0.3, -0.2, 0.4, 0.8], ["spoon", ARM(-1), -0.6, 0.0, -0.4, 1], ["wooden", BODY, 0.95, 0.62, 1.1, 1],
  ],
  FREE = [["teaspoon", BODY, 0.4, 0.75, 0.2, 1], ["fork", BODY, -0.55, 0.05, 0.9, 1], ["kettle", BODY, 2.05, 0.32, 0, 0.9], ["covered", BODY, 1.5, 0.62, 0, 0.8], ["spoon", CHEST, 0.75, 0.3, 2.0, 1], ["lid", CHEST, 1.35, 0.1, 0, 0.8], ["teaspoon", BODY, 0.75, -0.55, 1.4, 1], ["key", CHEST, -0.2, 0.4, 1.7, 1]],
  // Hanging from his nose by its teeth
  NOSE = { joint: "head", p: v3(0.045, 0.035, 0.285), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, 2.15)) },
  SKY = ["teaspoon", "spoon", "fork", "lid", "teaspoon", "pan", "whisk", "spoon", "ladle", "pot", "teaspoon", "kettle", "fork", "colander"],
  slot = ([kind, ball, a, e, roll, size]) => ({ kind, size, slot: place(ball, a, e, roll) });

export class MagneHunt extends Hunt {
  static id = "magne";
  static name = "Magne";
  static title = "Den, alting hænger fast i";
  static icon = "magnet";
  static colour = "#ff7a5c";
  static body = { radius: 0.46, speed: 1.6 };
  static nest = 0.54;
  static visit = ["mag_20"];
  static power = { time: 20, line: "mag_19", icon: "magnet" };
  seen = { x: 72, z: 22 };
  next = 0.4;
  raining = false;
  hung = 0; // how far Karla has been pulled off him, in metres

  // --- At the table --------------------------------------------------------------------------------------------------------
  /** The spoons begin to shiver, and then they leave. So does Bo's belt. So does Karla, nearly. */
  *brief(T) {
    const { g, hq, kids } = this,
      A = T.A,
      iron = new Iron(g),
      out = hq.at(2.98, 1.92, -3.8), // the round window over the stove
      spoons = [],
      big = v3(1.6, 1.6, 1.6),
      before = {};
    this.later(() => iron.remove());
    for (const id of ["karla", "selma", "viggo", "bo"]) before[id] = { x: kids[id].pos.x, z: kids[id].pos.z, yaw: A(id).yaw };
    for (let i = 0; i < 6; i++) {
      // On the edge of the table, in front of Selma and the twins
      const a = Math.PI - [1.75, 2.1, 2.45, 2.85, 4.15, 5.35][i] * (Math.PI / 8),
        q = hq.room.map.where(Math.sin(a) * 224, Math.cos(a) * 224, 0.012).clone(),
        o = iron.pull(i % 3 === 2 ? "fork" : "spoon", q, () => q, { wait: 99, scale: big.x });
      o.q0.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, a + 0.4, "YXZ"));
      o.mesh.visible = true;
      o.mesh.matrix.compose(q, o.q0, big);
      o.mesh.matrixWorldNeedsUpdate = true;
      spoons.push([o, q]);
    }
    const loop = g.audio.sfx("magnet_loop", { loop: true, gain: 0.01 }),
      hum = (k) => loop?.setGain?.(k);
    this.later(() => loop?.stop?.(0.3));
    T.cut([-0.15, 1.18, 0.75], [0.98, 0.6, -0.3], 40, 1.1);
    T.look(() => spoons[2][0].mesh.getWorldPosition(v3()));
    // They shiver
    hum(0.8);
    for (let i = 0; i < 7; i++) g.audio.sfx(["ting_1", "ting_2"], { gain: 0.16 + 0.03 * i, delay: i * 0.13, vary: 0.2, limit: 4 });
    yield* over(beat(g, 1.5), (k) => {
      for (const [o, q] of spoons) {
        const s = k * k;
        o.mesh.matrix.compose(v3(q.x + Math.sin(g.time * 90 + q.x * 40) * 0.006 * s, q.y + Math.abs(Math.sin(g.time * 47 + q.z * 30)) * 0.04 * s, q.z), o.q0, big);
        o.mesh.matrixWorldNeedsUpdate = true;
      }
    });
    // … and off they go, one after the other, through the round window
    T.glide([-0.95, 1.36, 1.15], [1.5, 1.15, -1.7], 1.0, 52, 1.1);
    spoons.forEach(([o, q], i) => {
      o.t = -i * 0.16;
      o.T = 1.2;
      o.high = 0.35;
      o.from = q.clone();
      o.to = () => out;
      o.land = (z) => (this.ping(out), iron.drop(z));
      g.audio.sfx(["wing_1", "wing_2", "wing_3"], { pos: q, gain: 0.35, rate: 1.7, delay: i * 0.16 });
    });
    for (const id in kids) if (id !== "karla") A(id).feel("surprised");
    A("ib").gesture("gasp");
    A("malle").gesture("cower");
    yield beat(g, 1.75);
    A("ib").lookAt(() => out);
    T.close("ib", { yaw: 0.3, dist: 1.05 });
    yield* T.say("mag_b_1", { mood: "surprised", gesture: "point" });
    // His belt
    const bo = A("bo"),
      w = (bo.yaw = 1.2), // away from the table, so that one can see what is about to happen
      hip = (x, y, z) => v3(bo.pos.x + Math.cos(w) * x + Math.sin(w) * z, bo.pos.y + y * bo.size, bo.pos.z - Math.sin(w) * x + Math.cos(w) * z),
      belt = iron.pull("belt", hip(0, 0.44, 0.24), () => out, { T: 1.1, high: 0.35, scale: 1.3, spin: 5, land: (z) => (this.ping(out), iron.drop(z)) });
    belt.t = -0.1;
    T.cut([2.85, 0.92, 1.2], [1.56, 0.6, 0.55], 40, 1.2);
    bo.feel("surprised");
    g.audio.sfx("cloth_flap", { pos: bo.pos, gain: 0.8, rate: 1.5 });
    yield beat(g, 0.4);
    bo.hand("L", () => hip(0.1, 0.44, 0.15)).hand("R", () => hip(-0.1, 0.44, 0.15));
    yield* T.say("mag_b_2", { mood: "scared", gesture: null });
    // Karla
    const k = kids.karla,
      door = Math.atan2(-1.66, -2.56),
      from = { x: k.pos.x, z: k.pos.z },
      a0 = k.actor.yaw,
      ground = k.pos.y;
    k.stop();
    k.held = true;
    hum(1.3);
    T.cut([-0.5, 2.05, 1.95], [-2.0, 0.48, -0.3], 44, 1.1); // over the pompom on Noor's hat
    k.actor.feel("surprised");
    k.actor.gesture("whee", { hold: true });
    const at = v3(from.x, ground, from.z),
      pal = (id, side) => {
        // They hang on to the chair, one on each side, and their shoes slide over the floor
        const b = kids[id],
          c = b.actor;
        b.stop();
        b.held = true;
        b.solid = false;
        c.stopGestures();
        c.feel(id === "selma" ? "angry" : "scared");
        for (const [h, s] of [["L", 1], ["R", -1]]) c.hand(h, () => this.near(k.actor, side * 0.24, 0.5, 0.1 + s * 0.08 * side));
        return () => {
          const q = this.near(k.actor, side * 0.62, 0, 0.34);
          b.pos.set(q.x, ground, q.z);
          c.yaw = yawTo(q, k.pos);
          c.tilt.x = damp(c.tilt.x, -0.34, 6, 1 / 60);
        };
      };
    let hang = null;
    const roll = g.sched.run(over(beat(g, 3.6), (u) => {
      // First quickly, and then only a little at a time
      const s = 0.62 * Math.min(1, u * 5) + (hang ? 0.16 * (u + 0.05 * Math.sin(u * 40)) : 0);
      at.set(from.x + Math.sin(door) * s, ground, from.z + Math.cos(door) * s);
      k.pos.copy(at);
      k.actor.yaw = lerp(a0, door + Math.PI, clamp(u * 6));
      hang?.forEach((f) => f());
    }, ease.linear));
    g.audio.sfx("step_wood_1", { pos: at, gain: 0.5, rate: 0.7 });
    hang = [pal("selma", 1), pal("viggo", -1)];
    g.audio.sfx(["land_soft_1", "land_soft_2"], { pos: at, gain: 0.5 });
    yield* T.say("mag_b_3", { mood: "surprised", gesture: null });
    yield* until(() => roll.done, 1.2);
    hum(0);
    bo.hand("L", null).hand("R", null);
    for (const id in before) {
      const b = kids[id],
        q = before[id];
      b.held = false;
      b.actor.tilt.x = 0;
      b.actor.stopGestures();
      b.actor.hand("L", null).hand("R", null);
      b.actor.feel("happy");
      b.place(q.x, q.z, q.yaw, ground, "hq");
      b.actor.yaw = q.yaw;
    }
  }
  ping(q) {
    const g = this.g;
    g.audio.sfx(["ting_1", "ting_2"], { pos: q, gain: 0.35, vary: 0.15, limit: 3 });
    g.fx.burst(q, 5, { y: 0, tile: TILE.spark, color: "#fff3c4", size: 0.1, speed: 0.9, spread: 0.04, life: 0.35 });
  }
  /** A point beside somebody: x to their left, y up, z in front, all in their own size. */
  near(a, x, y, z) {
    const s = Math.sin(a.yaw),
      c = Math.cos(a.yaw);
    return v3(a.pos.x + c * x + s * z, a.pos.y + y, a.pos.z - s * x + c * z);
  }

  // --- The hunt --------------------------------------------------------------------------------------------------------------
  *run() {
    const { g } = this;
    this.iron = new Iron(g);
    this.later(() => this.gone || this.iron.remove());
    this.stand();
    yield* this.out({ twins: [[14, -14], [21, -23], [30, -32], [40, -34]], noor: [[16, 0], [25, 3], [36, 1], [47, 2], [58, 10]] });
    yield* this.follow();
    yield* this.meet();
    yield* this.pull();
    yield* this.why();
    yield* this.turn();
    yield* this.feast();
    g.story.powers.offer("magne");
  }
  /** Magne stands where he has been standing for a long time, with everything on him. */
  stand() {
    const { g, m, body: b, iron } = this;
    b.solid = true;
    b.hidden = false;
    b.held = false;
    b.place(MEET.x, MEET.z, IN, null, "island");
    b.wasNear = undefined;
    b.hum = 1;
    m.shown = true;
    m.scaleNow = 1;
    m.sorry = 1;
    m.feel("sad");
    for (const q of LOAD.map(slot)) iron.stick(q.kind, m, q.slot, q.size);
    this.left = FREE.map(slot);
    this.loop = g.audio.sfx("magnet_loop", { loop: true, pos: b.pos, gain: 1, reach: 30 });
    this.later(() => this.loop?.stop?.(0.4));
    this.later(() => ((m.sorry = 0), (m.hum = 0)));
  }
  /** Karla does not get to walk with anybody: her chair is of iron. */
  split(routes) {
    super.split({ ...routes, big: null });
    const { g, kids, team } = this,
      k = kids.karla;
    team.leave(k);
    k.held = true;
    k.solid = false;
    k.actor.stopGestures();
    k.actor.feel("joy");
    k.actor.gesture("whee", { hold: true });
    const at = this.hq.outside,
      s = Math.sin(at.yaw),
      c = Math.cos(at.yaw),
      P = (x, z) => [at.x + c * x + s * z, at.z - s * x + c * z];
    // Backwards out of the picture, and the little ones after her
    this.ride = { road: new Road([[k.pos.x, k.pos.z], P(0.6, 1.4), P(3.2, 2.6), P(8, 1.2), P(13, -4)], this.floor), s: 0, v: 0.6, max: 6, end: () => ((this.ride = null), (k.hidden = true), (k.actor.shown = false)) };
    g.audio.sfx("magnet_loop", { pos: k.pos, gain: 0.8 });
    if (this.choice !== 2) this.groups.push(new Walk(this, LITTLE.map((id) => kids[id]), [[16, -5], [24, -2], [34, 1], [47, 2], [58, 11], [66, 18]], { lines: [["grp_f_1"], ["grp_a_1"], ["grp_m_1"]], speed: 2.9, once: true }));
    this.raining = true;
  }
  floor = (x, z) => this.g.world.ground.heightAt(x, z);

  *follow() {
    const { g } = this,
      p = g.player;
    this.hint = "mag_1";
    g.mood.tune = { set: "play_mos", gains: null, fade: 1.5 };
    let passed = false,
      potted = false;
    for (let k = 0; k < WAY.length; k++) {
      const q = { x: WAY[k][0], z: WAY[k][1] },
        last = k === WAY.length - 1;
      g.setGoal({ icon: "magnet", ...q });
      want(g, { pos: q, r: 1.6, space: "island" });
      yield () => {
        if (g.space.id !== "island") return false;
        if (!passed && flat(p.pos, { x: 36, z: -1 }) < 9) (passed = true), this.pass();
        if (passed && !potted && p.pos.x > 48) (potted = true), this.pot();
        return flat(p.pos, q) < (last ? 3.4 : 6.5) || flat(p.pos, MEET) < 9;
      };
      if (!passed && k >= 2) (passed = true), this.pass();
    }
    want(g, null);
    g.setGoal(null);
    // Down on the ground, and not in the middle of a jump
    yield* until(() => p.grounded || p.swimming, 1.5);
  }
  /** She comes from behind, backwards, waves, and is gone. */
  pass() {
    const { g, kids } = this,
      k = kids.karla,
      p = g.player;
    this.hq.stand(k);
    k.held = true;
    k.solid = false;
    k.busy = true;
    k.hidden = false;
    // From behind the child, past on the open side, and on along the way
    const near = WAY.findIndex(([x, z]) => x > p.pos.x + 7),
      on = near < 0 ? [] : WAY.slice(near),
      [nx, nz] = on[0] ?? [MEET.x, MEET.z],
      w = Math.atan2(nx - p.pos.x, nz - p.pos.z),
      s = Math.sin(w),
      c = Math.cos(w),
      P = (d, side) => [p.pos.x + s * d + c * side, p.pos.z + c * d - s * side],
      road = new Road([P(-9, 2.6), P(-2, 2.3), P(5, 1.7), ...on.map(([x, z]) => [x + 1.2, z - 1.2]), [MEET.x - 1.6, MEET.z - 0.4]], this.floor);
    const q = road.at(0);
    k.place(q.x, q.z, q.yaw + Math.PI, null, "island");
    k.wasNear = undefined;
    k.actor.shown = true;
    k.actor.feel("joy");
    k.actor.gesture("whee", { hold: true });
    k.actor.lookAt(() => p.pos);
    this.ride = { road, s: 0, v: 8, max: 9.5, past: true, end: () => ((this.ride = null), this.cling()) };
    g.tell("mag_1", { prio: 2, far: true });
  }
  /** A pot with its lid on. Low, slow, and very dignified. */
  pot() {
    const { g, iron, m } = this,
      p = g.player,
      l = this.left.findIndex((o) => o.kind === "covered"),
      to = l < 0 ? null : this.left.splice(l, 1)[0],
      ALONE = 0.62,
      gone = v3(),
      size = to?.size ?? 0.8,
      // It keeps the child company for a while, a little ahead and to the left, and then it goes on alone
      way = (k, goal, out) => {
        if (k < ALONE) {
          const w = yawTo(p.pos, MEET),
            s = Math.sin(w),
            c = Math.cos(w),
            u = clamp(k * 3),
            d = lerp(-4, 1.1, ease.inOut(u)),
            side = lerp(2.6, 1.3, u);
          return gone.copy(out.set(p.pos.x + s * d + c * side, p.pos.y + 1.0 + Math.sin(k * 16) * 0.12, p.pos.z + c * d - s * side));
        }
        const u = (k - ALONE) / (1 - ALONE);
        o.scale = lerp(1.7, size, u);
        return out.lerpVectors(gone, goal, u * u).setY(lerp(gone.y, goal.y, u * u) + Math.sin(u * u * Math.PI) * 0.9);
      },
      o = iron.pull("covered", way(0, null, v3()), to ? { actor: m, slot: to.slot } : () => m.pos.clone().setY(m.pos.y + 0.6), { T: 4.6, spin: 0.5, scale: 1.7, way });
    for (const s of [0.5, 1.1, 1.7]) g.audio.sfx(["ting_1", "klonk_2"], { gain: 0.3, delay: s, vary: 0.1 });
    g.sched.run((function* () {
      yield 1.0;
      if (this.hint !== "mag_1") return;
      const v = this.here("viggo");
      if (v) this.kids.viggo.actor.gesture("point"), this.tell("mag_2", { mood: "surprised" });
      else this.radio("mag_2");
    }).call(this));
  }
  /** Klonk: she sticks to him, and the wheels hang in the air. */
  cling(sound = true) {
    const { g, m, kids } = this,
      k = kids.karla;
    this.stuck = true;
    this.hung = 0;
    k.held = true;
    k.solid = false;
    if (!sound) return;
    klonk(g, "redpot", k.pos, 1);
    m.gesture("clank");
    m.squash?.kick?.(4);
    this.rattle();
  }
  rattle(k = 1) {
    for (const o of this.iron.stuck) (o.shake = k * (0.6 + Math.random() * 0.4)), (o.t = Math.random());
  }
  act(dt) {
    const { g, m, iron, kids } = this,
      k = kids.karla,
      p = g.player;
    if (!iron) return;
    // On wheels, along a road that only magnets know
    const r = this.ride;
    if (r) {
      if (r.past) r.max = clamp((p.speed ?? 0) + 3.4, 8, 15); // whoever runs, she is a little faster
      r.v = r.v > r.max ? damp(r.v, r.max, 3, dt) : Math.min(r.max, r.v + dt * 7);
      r.s += r.v * dt * (r.slow ? g.flow.now : 1);
      const q = r.road.at(r.s),
        up = r.jump ? Math.max(0, Math.sin(clamp(r.s / r.jump) * Math.PI)) * 0.9 : 0;
      k.pos.set(q.x, damp(k.pos.y, q.y + up, 18, dt), q.z);
      k.actor.yaw = r.front ? q.yaw : q.yaw + Math.PI;
      if ((r.puff = (r.puff ?? 0) - dt) < 0) (r.puff = 0.09), g.fx.dust?.(k.pos, 2, "grass", 0.5), g.audio.sfx("step_grass_1", { pos: k.pos, gain: 0.22, rate: 1.5, vary: 0.3, limit: 2 });
      if (r.s >= r.road.L) r.end();
    }
    if (this.stuck) {
      // Her back against his side, a hand's breadth over the ground
      const w = m.yaw + KARLA,
        d = 0.66 + this.hung;
      const lift = 0.1 * clamp(1 - this.hung * 4);
      k.pos.set(m.pos.x + Math.sin(w) * d, 0, m.pos.z + Math.cos(w) * d);
      k.pos.y = lerp(this.floor(k.pos.x, k.pos.z), m.pos.y + 0.02, clamp(1 - this.hung * 2)) + lift;
      k.actor.yaw = w;
      k.actor.tilt.x = damp(k.actor.tilt.x, -0.14 * clamp(1 - this.hung * 3), 9, dt);
      if (lift > 0.05) (k.actor.wheels.L += dt * 1.3), (k.actor.wheels.R -= dt * 0.9);
    }
    // Overhead: they show the way
    if (this.raining && g.space.id === "island" && (this.next -= dt) <= 0) {
      this.next = 0.5 + Math.random() * 1.0;
      const w = yawTo(p.pos, MEET),
        s = Math.sin(w),
        c = Math.cos(w),
        far = flat(p.pos, MEET),
        side = (this.count % 2 ? 1 : -1) * (0.9 + Math.random() * 2),
        kind = SKY[(this.count = (this.count ?? -1) + 1) % SKY.length],
        from = v3(p.pos.x - s * 7 + c * side, p.pos.y + 1.6 + Math.random() * 1.1, p.pos.z - c * 7 - s * side),
        T = 1.6 + Math.min(far, 34) / 17;
      if (this.left.length && far < 30 && Math.random() < 0.5) {
        const q = this.left.shift();
        iron.pull(q.kind, from, { actor: m, slot: q.slot }, { T, high: 0.8, scale: q.size, sound: 0.7, land: () => m.gesture("clank") });
      } else {
        const l = Math.min(far, 34),
          x = p.pos.x + s * l + c * side * 0.4,
          z = p.pos.z + c * l - s * side * 0.4,
          to = v3(x, this.floor(x, z) + 1.6, z);
        iron.pull(kind, from, () => to, { T, high: 0.8, scale: 1.45, sound: 0 });
      }
      g.audio.sfx(["wing_1", "wing_2", "wing_3"], { pos: from, gain: 0.3, rate: 1.6, vary: 0.2 });
    }
    m.hum = damp(m.hum, this.calm ? 0 : 1, 4, dt);
  }

  // --- A lot of saucepans, and somebody inside them --------------------------------------------------------------------------------
  *meet() {
    const { g, m, body: b, kids, iron } = this,
      p = g.player,
      k = kids.karla.actor;
    this.hint = null;
    yield* g.scene(
      (function* () {
        this.raining = false;
        this.ride = null;
        if (!this.stuck) {
          this.hq.stand(kids.karla);
          kids.karla.place(MEET.x, MEET.z, 0, null, "island");
          this.cling(false);
        }
        Object.assign(kids.karla, { hidden: false, busy: true, wasNear: undefined });
        k.shown = true;
        k.feel("joy");
        k.lookAt(() => p.pos);
        const s = Math.sin(IN),
          c = Math.cos(IN),
          at = (d, side, up) => v3(b.pos.x + s * d + c * side, b.pos.y + up, b.pos.z + c * d - s * side);
        const me = at(3.1, 0.35, 0);
        p.place(me.x, me.z, IN + Math.PI);
        g.muffin.beside();
        g.hero.lookAt(() => m);
        g.hero.feel("surprised");
        m.lookAt(null);
        m.feel("sad");
        m.gesture("sigh");
        g.mood.tune = { set: "explore_pencil", gains: null, fade: 1.5 };
        // First one sees only pots
        const eye = at(4.9, 1.25, 1.45).toArray(),
          see = at(0, -0.2, 0.62).toArray();
        g.cam.cut(g.cam.back(eye, see, 1.35), see, 44);
        const go = at(3.0, 0.9, 1.3).toArray();
        g.sched.run(g.cam.move(g.cam.back(go, see, 1.4), see, { fov: 38, time: beat(g, 2.6), easing: ease.inOut }));
        yield beat(g, 1.1);
        iron.pull("fork", at(5.2, 1.6, 2.1), { actor: m, slot: NOSE }, { T: beat(g, 1.15), high: 0.7, land: () => (m.gesture("clank"), m.squash?.kick?.(2)) });
        yield beat(g, 1.35);
        const face = at(1.55, 0.62, 0.95).toArray(),
          nose = at(0, 0.03, 0.8).toArray();
        g.cam.cut(g.cam.back(face, nose, 1.25), nose, 36);
        yield beat(g, 0.35);
        yield* g.say("mag_3", { actor: m, mood: "sad" });
        yield beat(g, 0.2);
        // … and somebody else
        const w = IN + KARLA,
          q = v3(b.pos.x + Math.sin(w) * 0.66, b.pos.y + 0.72, b.pos.z + Math.cos(w) * 0.66),
          from = v3(b.pos.x + Math.sin(IN - 0.95) * 2.5, b.pos.y + 1.05, b.pos.z + Math.cos(IN - 0.95) * 2.5);
        g.cam.cut(g.cam.back(from.toArray(), q.toArray(), 1.3), q.toArray(), 38);
        k.gesture("wave", { hold: true });
        yield* g.say("mag_4", { actor: k, mood: "joy" });
        k.stopGestures();
      }).call(this),
    );
  }
  /** Everybody in one long line, and the child in front. */
  *pull() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      h = g.hero,
      k = kids.karla.actor,
      A = (id) => kids[id].actor,
      w = IN + KARLA,
      s = Math.sin(w),
      c = Math.cos(w),
      order = ["selma", "viggo", "ib", "bo", "noor", "fie", "anton", "malle"],
      at = (d, side = 0) => ({ x: b.pos.x + s * d + c * side, z: b.pos.z + c * d - s * side }),
      N = 8,
      heave = new Spring(0, 90, 9),
      free = p.lock();
    const seat = (i) => 1.5 + (i < 0 ? 0 : 0.56 + i * 0.5); // metres from him
    for (const q of this.groups.splice(0)) q.end();
    this.team.leave();
    this.middle(m);
    try {
      yield* g.scene(
        (function* () {
          // They all come running and take hold of each other
          const run = order.map((id, i) => {
            const o = kids[id],
              q = at(seat(i));
            this.hq.stand(o);
            Object.assign(o, { busy: true, solid: false, hidden: false });
            if (o.space !== "island" || !o.actor.shown || o.dist(q) > 14) {
              const f = at(seat(i) + 7 + i * 0.4, -4 - (i % 3));
              o.place(f.x, f.z, w + Math.PI, null, "island");
              o.wasNear = undefined;
              o.actor.shown = true;
            }
            o.actor.feel("happy");
            return o.go(q.x, q.z, { speed: 4.8 + (i % 3) * 0.5, near: 0.12, face: w + Math.PI, timeout: beat(g, 3.4), snap: true });
          });
          const q = at(seat(-1));
          p.walkTo(q.x, q.z, { speed: 3, near: 0.1, face: w + Math.PI });
          const m0 = g.muffin;
          m0.mode = "scene";
          // Muffin counts, at his other side, where there is room in the picture
          m0.place(b.pos.x + Math.sin(IN + 1.05) * 1.3, b.pos.z + Math.cos(IN + 1.05) * 1.3, IN + 0.1, null, "island");
          m0.actor.lookAt(() => k.pos);
          this.side(3.3, 6.4, 1.5);
          yield* until(() => run[0](), 2);
          A("selma").gesture("point");
          yield* g.say("mag_5", { mood: "angry", far: true });
          yield* until(() => run.every((x) => x()), 2.4);
          p.auto = null;
          p.place(q.x, q.z, w + Math.PI);
        }).call(this),
      );
      // Hands: she reaches out to the child, and everybody else holds on to whoever is in front
      const line = order.map((id) => kids[id]),
        mid = (d) => v3(b.pos.x + s * d, b.pos.y + 0.56, b.pos.z + c * d);
      const grip = (sg) => () => {
        const q = mid((this.hung + 0.66 + 0.36 + (this.lead ?? seat(-1))) / 2 + 0.02);
        return q.set(q.x + c * 0.08 * sg, (k.pos.y + p.pos.y) / 2 + 0.6, q.z - s * 0.08 * sg);
      };
      k.stopGestures();
      k.hand("L", grip(1)).hand("R", grip(-1));
      h.hand("R", grip(1)).hand("L", grip(-1));
      h.lookAt(() => k);
      k.lookAt(() => h);
      line.forEach((o, i) => {
        const front = i ? line[i - 1].actor : h;
        o.held = true;
        o.actor.stopGestures();
        for (const [hand, sg] of [["L", 1], ["R", -1]]) o.actor.hand(hand, () => this.near(front, sg * 0.13, 0.4 * (front.size ?? 1), -0.1));
        o.actor.lookAt(() => k.pos);
      });
      this.pulling = (dt) => {
        heave.step(dt, 0);
        const x = Math.max(0, heave.x),
          far = (this.won ?? 0) + x * 0.1;
        this.hung = far;
        this.lead = seat(-1) + far;
        const put = (a, d, i) => {
          const lean = 0.16 + 0.36 * x * (1 - i * 0.03);
          a.tilt.x = damp(a.tilt.x, -lean, 14, dt);
          return at(d + far + 0.1 * x, (i % 2 ? 0.05 : -0.05) * (i > 0));
        };
        const q = put(h, seat(-1), 0);
        p.pos.x = q.x;
        p.pos.z = q.z;
        line.forEach((o, i) => {
          const z = put(o.actor, seat(i) + 0.03 * i * x, i + 1);
          o.pos.set(z.x, this.floor(z.x, z.z), z.z);
          o.actor.yaw = w + Math.PI;
        });
      };
      const old = this.act;
      this.act = (dt) => (old.call(this, dt), this.pulling?.(dt));
      this.side(3.1, 6.2, 1.35);
      g.mood.tune = { set: "play_prut", gains: null, fade: 0.8 };
      g.tell("mag_6", { prio: 2, far: true });
      g.setGoal({ icon: "magnet", x: b.pos.x, z: b.pos.z, count: 0, total: N });
      yield* strokes(g, {
        n: N,
        icon: "hand",
        label: "Træk!",
        gap: 0.52,
        nudge: 5,
        stroke: (i) => {
          heave.kick(9 + i * 0.7);
          this.won = 0.24 * ((i + 1) / N) ** 1.4;
          g.setGoal({ icon: "magnet", x: b.pos.x, z: b.pos.z, count: i + 1, total: N });
          g.audio.sfx(["step_grass_1", "step_grass_2", "step_grass_3"], { pos: p.pos, gain: 0.8, rate: 0.8 });
          g.audio.sfx("door_creak", { pos: b.pos, gain: 0.35, rate: 1.4 + i * 0.09, vary: 0.05 });
          this.rattle(0.7);
          m.squash?.kick?.(-1.6);
          g.fx.dust?.(p.pos, 4, "grass", 0.7);
          if (i === 2) g.tell("mag_6", { prio: 1, far: true });
          if (i === 4) this.tell("mag_7", { mood: "surprised", far: true });
          if (i === N - 3) this.side(1.7, 3.9, 1.05, 0.5);
        },
      });
      // Plop
      yield* g.scene(
        (function* () {
          g.setGoal(null);
          this.pulling = null;
          this.stuck = false;
          this.side(2.6, 5.4, 1.25);
          g.audio.sfx("bubble_pop_1", { pos: k.pos, gain: 1, rate: 0.7 });
          g.audio.sfx("jump_2", { pos: k.pos, gain: 0.5 });
          k.hand("L", null).hand("R", null);
          h.hand("L", null).hand("R", null);
          const s0 = this.hung + 0.66,
            all = [null, ...line];
          this.rattle();
          g.sched.run(over(beat(g, 0.5), (u) => {
            const q = at(lerp(s0, s0 + 0.95, u));
            k.pos.set(q.x, this.floor(q.x, q.z) + Math.sin(u * Math.PI) * 0.12, q.z);
            k.tilt.x = 0.2 * Math.sin(u * Math.PI);
          }, ease.outCubic));
          // They tumble like a row of dominoes
          all.forEach((o, i) => {
            const a = o?.actor ?? h,
              d0 = seat(i - 1) + this.hung,
              d1 = d0 + 0.85 + i * 0.09;
            a.hand("L", null).hand("R", null);
            g.sched.run((function* () {
              yield i * 0.05;
              a.feel("surprised");
              a.gesture("sit", { hold: true, speed: 2.2 });
              yield* over(beat(g, 0.45), (u) => {
                const q = at(lerp(d0, d1, u), (i % 2 ? 1 : -1) * 0.12 * u),
                  y = this.floor(q.x, q.z) + Math.sin(u * Math.PI) * 0.3;
                a.tilt.x = -0.5 * Math.sin(u * Math.PI * 0.8);
                if (o) o.pos.set(q.x, y, q.z);
                else (p.pos.x = q.x), (p.pos.z = q.z);
              }, ease.linear);
              a.tilt.x = 0;
              if (o) o.held = false;
              g.audio.sfx(["land_soft_1", "land_soft_2"], { pos: a.pos, gain: 0.45, vary: 0.2, limit: 4 });
              g.fx.dust?.(a.pos, 6, "grass", 0.9);
              a.feel("joy");
            }).call(this));
          });
          k.feel("joy");
          k.gesture("cheer");
          yield beat(g, 1.55);
          // Hmmmmm …
          k.stopGestures();
          k.feel("surprised");
          h.lookAt(() => k);
          g.audio.sfx("door_creak", { pos: k.pos, gain: 0.4, rate: 1.8 });
          const s1 = s0 + 0.95;
          yield* over(beat(g, 0.75), (u) => {
            const q = at(lerp(s1, 0.66, u));
            k.pos.set(q.x, this.floor(q.x, q.z), q.z);
          }, ease.inCubic);
          this.cling();
          g.cam.shake?.(0.25);
          for (const o of line) o.actor.feel("surprised");
          h.feel("surprised");
          k.gesture("shrug");
          yield beat(g, 0.9);
          m.feel("sad");
          m.gesture("sigh");
        }).call(this),
      );
      this.act = old;
      for (const o of line) o.actor.stopGestures();
      h.stopGestures();
    } finally {
      this.pulling = null;
      delete this.act;
      this.won = 0;
      for (const id of order) {
        const o = kids[id];
        o.held = false;
        o.actor.tilt.x = 0;
        o.actor.hand("L", null).hand("R", null);
      }
      k.hand("L", null).hand("R", null);
      h.hand("L", null).hand("R", null);
      h.tilt.x = 0;
      h.lookAt(null);
      free();
    }
  }
  /** The whole line from the side: `d` metres from him is the middle of it, `far` metres away. */
  side(d, far, high, seconds = 0) {
    const { g } = this,
      b = this.body,
      w = IN + KARLA,
      up = g.cam.portrait,
      D = up ? Math.min(d, 1.9) : d,
      // On an upright picture one stands more at the end of the line and looks along it
      a = up ? IN - 0.35 : IN - 0.12,
      q = [b.pos.x + Math.sin(w) * D, b.pos.y + 0.55, b.pos.z + Math.cos(w) * D],
      k = far * (up ? 1.0 : 1),
      pos = [q[0] + Math.sin(a) * k, b.pos.y + high, q[2] + Math.cos(a) * k];
    pos[1] = Math.max(pos[1], this.floor(pos[0], pos[2]) + 0.35);
    if (seconds) g.sched.run(g.cam.move(pos, q, { fov: 42, time: beat(g, seconds) }));
    else g.cam.cut(pos, q, 42);
    g.cam.film(k, 0.25);
  }
  /** One side of the ring stays open: that is where Karla is going to fly. */
  places(r, ids = ALL) {
    const c = this.mid,
      order = ["selma", "viggo", "fie", "noor", "ib", "bo", "anton", "malle"].filter((id) => ids.includes(id)),
      a0 = this.open ? 0.95 : 0.8,
      gap = Math.min(0.55, (this.open ? 2.95 : 3.6) / Math.max(1, order.length - 1)),
      l = order.map((id, i) => {
        const a = c.yaw - a0 - i * gap,
          R = r + (LITTLE.includes(id) ? -0.2 : 0);
        return { id, a, side: i < order.length / 2 ? 1 : -1, x: c.x + Math.sin(a) * R, z: c.z + Math.cos(a) * R };
      });
    // She has her own place, unless she sticks to him
    if (ids.includes("karla") && !this.stuck) l.push({ id: "karla", a: c.yaw + 1.35, side: -1, x: c.x + Math.sin(c.yaw + 1.35) * (r + 0.1), z: c.z + Math.cos(c.yaw + 1.35) * (r + 0.1) });
    return l;
  }
  *why() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      A = (id) => kids[id].actor;
    yield* g.scene(
      (function* () {
        const me = v3(b.pos.x + Math.sin(IN) * 1.75, 0, b.pos.z + Math.cos(IN) * 1.75);
        p.place(me.x, me.z, IN + Math.PI);
        g.hero.feel("neutral");
        g.hero.lookAt(() => m);
        m.lookAt(() => p.pos);
        m.sorry = 1;
        this.open = true;
        g.mood.tune = { set: "solo_mos", gains: null, fade: 2 };
        const near = (o) => this.shot(0.42, 1.95, { high: 0.85, to: 0.76, fov: 36, tall: 1.35, ...o });
        this.middle(m);
        near();
        for (const id of ALL) if (id !== "karla") A(id).tilt.x = 0;
        const run = g.sched.run(this.everybody(m, { r: 2.45, ids: ALL.filter((id) => id !== "karla") }));
        yield* g.say("mag_8", { actor: m, mood: "sad", gesture: "fiddle" });
        yield* until(() => run.done, 1);
        this.shot(-0.42, 1.7, { high: 0.72, to: 0.78, fov: 34, tall: 1.4 });
        yield beat(g, 0.3);
        yield* g.say("mag_9", { actor: m, mood: "sad" });
        yield beat(g, 0.5);
        this.look("viggo");
        yield* g.say("mag_10", { mood: "neutral", gesture: "point" });
        // Red in front, and blue behind
        const back = IN + Math.PI + 0.75,
          eye = v3(b.pos.x + Math.sin(back) * 1.95, b.pos.y + 1.2, b.pos.z + Math.cos(back) * 1.95).toArray(), // inside the ring
          mid = v3(b.pos.x, b.pos.y + 0.74, b.pos.z).toArray();
        g.cam.cut(g.cam.back(eye, mid, 1.06), mid, 42);
        g.audio.sfx("magnet_loop", { pos: b.pos, gain: 0.7, rate: 1.3 });
        yield beat(g, 1.5);
        this.look("noor", { yaw: 0.35 });
        yield* g.say("mag_11", { mood: "sly", gesture: "shh" });
        m.feel("surprised");
        m.sorry = 0.3;
        near();
        yield beat(g, 0.8);
      }).call(this),
    );
  }
  // --- The other side ------------------------------------------------------------------------------------------------------------
  *turn() {
    const { g, m, body: b, kids, iron } = this,
      p = g.player,
      h = g.hero,
      k = kids.karla,
      n = 4,
      free = p.lock(),
      A = (id) => kids[id].actor;
    let yaw = IN,
      goal = IN;
    m.lookAt(null);
    m.stopGestures();
    b.held = true;
    g.brush.away = true;
    // The child pushes at his left side: round he goes
    const me = () => {
        const a = m.yaw + 1.4,
          x = b.pos.x + Math.sin(a) * 0.86,
          z = b.pos.z + Math.cos(a) * 0.86;
        return { x, z, yaw: a + Math.PI };
      },
      q0 = me();
    p.place(q0.x, q0.z, q0.yaw);
    // Muffin watches from the open side, and not in front of the picture
    const mf = { x: b.pos.x + Math.sin(IN + 1.3) * 2.3, z: b.pos.z + Math.cos(IN + 1.3) * 2.3 };
    g.muffin.mode = "scene";
    g.muffin.place(mf.x, mf.z, yawTo(mf, b.pos), null, "island");
    const palm = (sg) => () => {
      const a = m.yaw + 1.4 + sg * 0.3;
      return v3(b.pos.x + Math.sin(a) * 0.42, b.pos.y + 0.52, b.pos.z + Math.cos(a) * 0.42);
    };
    h.hand("L", palm(-1)).hand("R", palm(1));
    h.lookAt(() => m);
    this.turning = (dt) => {
      yaw = damp(yaw, goal, 5, dt);
      m.yaw = yaw;
      const q = me();
      p.pos.x = q.x;
      p.pos.z = q.z;
      p.yaw = q.yaw;
      h.tilt.x = damp(h.tilt.x, 0.28 * clamp(Math.abs(goal - yaw) * 2), 9, dt);
    };
    const base = Object.getPrototypeOf(this).act;
    this.act = (dt) => (base.call(this, dt), this.turning?.(dt));
    this.shot(0.5, 3.5, { high: 1.35, to: 0.72, fov: 40, tall: 1.3 });
    g.mood.tune = { set: "sneeze_build", gains: null, fade: 1 };
    try {
      yield* strokes(g, {
        n,
        icon: "turn",
        label: "Drej ham",
        gap: 0.62,
        back: false,
        stroke: (i) => {
          goal = IN - (Math.PI / n) * (i + 1) * (i === n - 1 ? 0.985 : 0.96);
          g.audio.sfx(["step_grass_1", "step_grass_2", "step_grass_3", "step_grass_4"], { pos: b.pos, gain: 1, rate: 0.6 });
          g.audio.sfx("door_creak", { pos: b.pos, gain: 0.4, rate: 0.8 + i * 0.12 });
          g.audio.sfx("giant_groan", { pos: b.pos, gain: 0.12 + i * 0.06, rate: 1.6 });
          this.rattle(0.5 + i * 0.25);
          m.squash?.kick?.(-2);
          g.cam.shake?.(0.06 + 0.06 * i);
          if (i === 1) A("selma").feel("surprised");
          if (i === 2) this.each((a) => a.feel("surprised"));
        },
      });
      yield* g.scene(
        (function* () {
          // The very last bit. It hums, everything shivers …
          const c = this.mid;
          this.shot(0.28, 3.1, { high: 0.95, to: 0.7, fov: 40, tall: 1.3 });
          yield* over(beat(g, 0.8), () => this.rattle(1));
          this.turning = null;
          m.yaw = IN - Math.PI;
          h.hand("L", null).hand("R", null);
          h.tilt.x = 0;
          // … and off it goes
          const w = m.yaw + KARLA,
            s = Math.sin(w),
            cw = Math.cos(w),
            P = (d, side) => [c.x + s * d + cw * side, c.z + cw * d - s * side];
          this.stuck = false;
          this.calm = true;
          this.loop?.stop?.(0.2);
          g.audio.sfx("magnet_push", { pos: b.pos, gain: 1.1 });
          g.cam.shake?.(0.7);
          m.gesture("gasp");
          m.feel("surprised");
          m.sorry = 0;
          m.squash?.kick?.(-7);
          for (let i = 0; i < 3; i++) g.fx.ring(b.pos, i ? "#bcd6ff" : "#ffffff", 1.6 + i * 1.3, 0.12 + i * 0.25, 0.6 + i * 0.12);
          g.fx.dust?.(b.pos, 26, "grass", 2.2);
          iron.push(b.pos, { yaw: IN, wide: 1.35, speed: 8.5, lift: 6.5 });
          k.actor.tilt.x = 0;
          k.actor.gesture("whee", { hold: true });
          k.actor.feel("joy");
          this.ride = {
            front: true,
            slow: true,
            jump: 7,
            road: new Road([P(0.66, 0), P(4, 0), P(12, 0.6), P(20, -1.5), P(24, -7), P(20, -13), P(11, -12), [c.x + Math.sin(c.yaw + 1.35) * 2.6, c.z + Math.cos(c.yaw + 1.35) * 2.6]], this.floor),
            s: 0,
            v: 9.5,
            max: 10.5,
            end: () => {
              this.ride = null;
              k.held = false;
              k.actor.stopGestures();
            },
          };
          // For a moment everything hangs in the air
          this.each((a, id, o) => {
            a.gesture("cower");
            a.feel("surprised");
            const away = yawTo(b.pos, o.pos);
            o.vel.x = Math.sin(away) * 1.6;
            o.vel.z = Math.cos(away) * 1.6;
          }, this.ring, 0);
          h.gesture("gasp");
          const lens = (a, d, high) => v3(b.pos.x + Math.sin(IN + a) * d, b.pos.y + high, b.pos.z + Math.cos(IN + a) * d).toArray(),
            see = v3(b.pos.x + Math.sin(IN) * 0.8, b.pos.y + 1.1, b.pos.z + Math.cos(IN) * 0.8).toArray();
          g.cam.cut(g.cam.back(lens(-0.3, 4.5, 0.7), see, 1.15), see, 56);
          if (!g.fast) {
            // … and the picture walks round it
            yield 0.16;
            g.flow.go({ seconds: 0.08, to: 0.05, sound: false });
            g.sched.run(g.cam.move(g.cam.back(lens(0.65, 4.2, 1.25), see, 1.15), see, { fov: 56, time: 1.9, easing: ease.inOut }));
            yield 1.9;
            g.flow.go({ seconds: 0.35, to: 1, sound: false });
          }
          yield beat(g, 0.6);
          g.audio.sfx("clatter", { pos: v3(c.x + Math.sin(IN) * 7, b.pos.y, c.z + Math.cos(IN) * 7), gain: 0.9, reach: 40 });
          // Karla, over the meadow. The picture rolls backwards in front of her
          if (this.ride) {
            const road = this.ride.road,
              eye = () => {
                const q = road.at((this.ride?.s ?? road.L) + (g.cam.portrait ? 3.8 : 2.75), 0.85);
                return [q.x, Math.max(q.y, k.pos.y) + 0.8, q.z];
              },
              look = () => [k.pos.x, k.pos.y + 0.6, k.pos.z];
            g.cam.cut(eye(), look(), 48);
            const mine = g.cam.shot;
            this.every(() => {
              if (g.cam.shot === mine) mine.pos.set(...eye()), mine.look.set(...look());
            });
            g.audio.sfx("grey_whoosh", { pos: k.pos, gain: 0.3 });
          }
          yield beat(g, 2.1);
          this.hats();
          // He looks at his hands. There is nothing on them
          g.mood.tune = { set: "reunion", gains: null, fade: 1.2 };
          this.shot(Math.PI + 0.42, 1.75, { high: 0.85, to: 0.76, fov: 36, tall: 1.35 });
          m.stopGestures();
          m.lookAt(() => this.near(m, 0, 0.45, 0.6));
          yield* g.say("mag_12", { actor: m, mood: "joy" });
          m.gesture("cheer");
          this.shot(0.75, 4.9, { high: 1.6, to: 0.6, fov: 46, tall: 1.25 });
          this.cheer(this.ring);
          h.gesture("cheer");
          m.lookAt(() => k.pos);
          yield* until(() => !this.ride, 4);
        }).call(this),
      );
    } finally {
      this.turning = null;
      delete this.act;
      h.hand("L", null).hand("R", null);
      h.tilt.x = 0;
      h.lookAt(null);
      b.held = false;
      g.brush.away = false;
      if (g.flow.now < 1) g.flow.go({ seconds: 0.2, sound: false });
      free();
    }
  }
  /** What goes up comes down, and two of them had bad luck. */
  hats() {
    const { g, iron, kids } = this;
    [["viggo", "pot"], ["bo", "colander"]].forEach(([id, kind], i) => {
      const a = kids[id].actor,
        { slot, size } = hat(kind);
      iron.pull(kind, v3(a.pos.x + 0.3, a.pos.y + 6, a.pos.z - 0.2), { actor: a, slot }, { T: 0.75 + i * 0.35, high: 0, scale: size, streak: false, land: () => ((this.worn ??= []).push(id), a.squash?.kick?.(4), a.feel("surprised")) });
    });
  }
  *feast() {
    const { g, m, body: b, kids, iron } = this,
      p = g.player,
      A = (id) => kids[id].actor,
      k = kids.karla;
    yield* g.scene(
      (function* () {
        this.ride = null;
        this.hq.stand(k);
        k.held = false;
        k.busy = true;
        const at = { x: this.mid.x + Math.sin(this.mid.yaw + 1.35) * 2.5, z: this.mid.z + Math.cos(this.mid.yaw + 1.35) * 2.5 };
        k.place(at.x, at.z, yawTo(at, b.pos), null, "island");
        k.actor.lookAt(() => m.pos);
        this.look("karla", { yaw: 0.35 });
        yield* g.say("mag_13", { mood: "joy", gesture: "cheer" });
        // He wants to say hello, and turns round
        p.place(b.pos.x + Math.sin(IN) * 1.55, b.pos.z + Math.cos(IN) * 1.55, IN + Math.PI);
        g.hero.lookAt(() => m);
        this.middle(m);
        const both = (o) => this.shot(1.05, 2.75, { high: 0.95, to: 0.66, fov: 40, toward: 0.72, tall: 1.45, ...o }),
          wide = (o) => this.shot(0.8, 5.0, { high: 1.75, to: 0.65, fov: 44, toward: 0.2, tall: 1.3, ...o });
        wide();
        const y0 = m.yaw;
        yield* over(beat(g, 0.9), (u) => (m.yaw = lerp(y0, IN - Math.PI * 2, u)), ease.inOut);
        m.yaw = IN;
        m.lookAt(() => p.pos);
        this.calm = false;
        // Klonk. Klonk
        const worn = iron.list.filter((o) => o.state === "stuck" && o.to.actor !== m),
          spots = [["pot", BODY, 0.75, 0.05, 0, 1], ["colander", BODY, -0.8, 0.12, 0, 1]].map(slot);
        worn.forEach((o, i) => {
          o.mesh.matrix.decompose(o.from, o.q0, v3());
          Object.assign(o, { state: "fly", t: -i * 0.28, T: 0.5, high: 0.5, size: 1.05, to: { actor: m, slot: spots[i % 2].slot }, sound: 1, streak: true, land: () => m.gesture("clank") });
        });
        for (const id of ["viggo", "bo"]) A(id).gesture("gasp");
        yield beat(g, 1.05);
        m.feel("sad");
        m.gesture("shrug");
        both();
        yield beat(g, 0.7);
        yield* this.cake({
          lines: function* () {
            m.feel("love");
            yield* g.say("mag_14", { actor: m, mood: "love" });
          },
        });
        wide();
        yield* this.friend();
        both();
        m.gesture("point");
        yield* g.say("mag_15", { actor: m, mood: "proud" });
        // Home, and all the spoons after him like the tail of a comet
        this.gone = g.sched.run(this.home()).onEnd(() => iron.remove());
        wide({ high: 1.15, to: 1.5, fov: 52 });
        iron.rise(() => v3(m.pos.x, m.pos.y - 0.2, m.pos.z), { gap: 0.13, T: 1.9, high: 1.6, land: (o) => (this.ping(m.pos), iron.drop(o)) });
        this.each((a) => (a.lookAt(() => m.pos), a.gesture("wave")), ALL);
        g.hero.lookAt(() => m.pos);
        g.hero.gesture("wave");
        yield beat(g, 3.1);
        g.hero.lookAt(null);
      }).call(this),
    );
  }

  // --- With the whistle ----------------------------------------------------------------------------------------------------------------
  /** Everything one could need comes flying, and a few things nobody asked for. Drones are made of tin. */
  static effect(g) {
    const p = g.player,
      h = g.hero,
      story = g.story,
      iron = new Iron(g),
      loop = g.audio.sfx("magnet_loop", { loop: true, gain: 0.9 }),
      TRUNK = { joint: "chest", at: [0, 0.475, 0], c: [0, 0.43, 0], r: [0.165, 0.17, 0.14] },
      HIP = { joint: "hips", at: [0, 0.345, 0], c: [0, 0.33, 0], r: [0.17, 0.14, 0.15] },
      wear = [["redpot", hat("redpot").slot, hat("redpot").size], ["pan", place(TRUNK, Math.PI, 0.1, 0.4), 1.2], ["lid", place(TRUNK, 0.12, 0.05), 1.15], ["ladle", place(TRUNK, 1.4, 0.1, 0.2), 1.1], ["spoon", place(HIP, -0.85, 0.1, -0.5), 1.25], ["kettle", place(HIP, 2.0, 0.1, 0), 0.85], ["fork", place(TRUNK, -1.2, 0.3, 0.3), 1.2], ["whisk", place(HIP, -2.0, 0.1, 0.3), 1.1], ["teaspoon", place(HIP, 0.9, 0.2, 0.5), 1.3], ["key", place(HIP, 0.2, 0.0, 0.4), 1.2]],
      out = g.space.outside,
      caught = new Map(),
      asked = new Set();
    let t = 0,
      n = 0,
      fruit = 0;
    h.gesture("whee");
    const stop = () => {
      loop?.stop?.(0.3);
      g.audio.sfx("magnet_push", { pos: p.pos, gain: 0.8, rate: 1.15 });
      g.fx.ring(p.pos, "#bcd6ff", 1.5, 0.15, 0.6);
      iron.push(p.pos, { speed: 6, lift: 6, gap: 0.01 });
      if (iron.list.length) g.audio.sfx("clatter", { pos: p.pos, gain: 0.7, delay: 0.75 });
      for (const [d, was] of caught) let_go(g, d, p.pos, was);
      g.sched.run((function* () {
        yield 4.5;
        for (const o of [...iron.list]) {
          g.fx.burst(o.from, 4, { y: 0.05, tile: TILE.spark, color: "#fff3c4", size: 0.1, speed: 0.6, life: 0.4 });
          iron.drop(o);
          yield 0.07;
        }
        iron.remove();
      })());
    };
    stop.step = (dt, o) => {
      t += dt;
      const left = o.T - o.t;
      if (n < wear.length && t > 0.25 + n * 0.42) {
        const [kind, slot, size] = wear[n++],
          a = Math.random() * 6.28,
          r = out ? 8 + Math.random() * 5 : 1.9;
        iron.pull(kind, v3(p.pos.x + Math.sin(a) * r, p.pos.y + (out ? 2.5 + Math.random() * 3 : 1.7), p.pos.z + Math.cos(a) * r), { actor: h, slot }, { T: out ? 1.0 + Math.random() * 0.4 : 0.7, high: out ? 1.6 : 0.3, scale: size, sound: 0.9, land: () => h.squash?.kick?.(2.5) });
      }
      if (!out || left < 1.5) return;
      // An apple for whoever stands near an apple tree
      if (fruit < 5 && t > 1.6 + fruit * 1.7) {
        const F = story.fruit,
          near = F?.from.filter((q) => flat(q, p.pos) < 17) ?? [];
        fruit++;
        if (near.length) {
          const f = near[(Math.random() * near.length) | 0];
          F.drop(f, f.hang[(Math.random() * f.hang.length) | 0], p.pos, 1.0, p.yaw);
        }
      }
      for (const d of story.drones?.list ?? []) {
        if (d.friend || d.space !== g.space.id) continue;
        let q = caught.get(d);
        if (!q) {
          if (d.dist(p.pos) > 13 || caught.size > 2) continue;
          caught.set(d, (q = { t: 0, from: d.pos.clone(), a: [1.3, -1.3, Math.PI][caught.size], held: d.held }));
          d.dark = true;
          d.stop();
          d.set("confused");
          d.held = true;
          d.beep("drone_scan");
          g.fx.emote(d.actor, TILE.bang, { color: "#ff8f5e", y: 0.75 });
        }
        q.t += dt;
        d.calmFor = 2;
        // One on each side, like two fat brothers, and the third on the back
        const k = clamp(q.t / 1.1),
          e = 0.3 * k + 0.7 * k * k * k,
          a = h.yaw + q.a,
          to = v3(p.pos.x + Math.sin(a) * 0.68, p.pos.y + 0.12, p.pos.z + Math.cos(a) * 0.68);
        d.pos.lerpVectors(q.from, to, e);
        d.actor.yaw = a;
        if (k < 1) d.pos.y += Math.sin(t * 30) * 0.06;
        else if (!q.hit) (q.hit = true), klonk(g, "redpot", d.pos, 1), g.cam.shake?.(0.15), d.beep();
      }
      // Whoever stands near loses a teaspoon. Everybody has a teaspoon
      for (const b of g.bodies) {
        const a = b.actor;
        if (asked.has(b) || b === g.muffin || !a?.gesture || !a.feel || !a.shown || b.space !== g.space.id || b.held || b.dist(p.pos) > 4) continue;
        asked.add(b);
        a.feel("surprised");
        a.gesture("gasp");
        g.fx.emote(a, TILE.bang, { color: "#ffd84d", y: (a.headHeight ?? 0.8) + 0.35 });
        const o = iron.pull("teaspoon", v3(b.pos.x, b.pos.y + 0.45, b.pos.z), { actor: h, slot: place(HIP, Math.random() * 6.28, 0.1, Math.random()) }, { T: 0.6, high: 0.3 });
        void o;
        break;
      }
    };
    return stop;
  }
  /** Nobody can find the teaspoons. */
  static *home(T, a) {
    const g = T.g,
      iron = new Iron(g);
    for (const [ball, x, y, r] of [[HEAD, 0.62, 0.62, 0.4], [HEAD, -0.6, 0.6, -0.5], [CHEST, 0.45, 0.1, 0.9], [CHEST, -0.5, 0.05, -0.8], [BODY, -0.1, 0.3, 0.3], [BODY, 0.55, 0.1, 1.1]]) iron.stick("teaspoon", a, place(ball, x, y, r, 0.012), 1.9);
    try {
      yield* T.say("mag_16", { mood: "surprised", gesture: "shrug" });
      // Ask Nogen, and Nogen answers
      const n = T.hole("nogen");
      n.lookAt(() => T.A("viggo").pos);
      yield* g.say("mag_17", { actor: n, mood: "happy", gesture: "no" });
      n.lookAt(null);
      T.hole("magne", 1.45);
      a.lookAt(() => T.A("viggo").pos);
      a.sorry = 0.6;
      a.gesture("fiddle");
      yield* g.say("mag_18", { actor: a, mood: "sly" });
      yield beat(g, 0.6);
      a.sorry = 0;
      a.lookAt(null);
    } finally {
      iron.remove();
    }
  }
}
/** A drone that has been a hat for a while wants to go home. */
function let_go(g, d, from, was) {
  const w = Math.atan2(d.pos.x - from.x, d.pos.z - from.z);
  d.held = was.held ?? false;
  d.dark = false;
  d.set("patrol");
  d.calmFor = 5;
  d.fright = 4;
  d.beep("drone_scan");
  d.go(from.x + Math.sin(w) * 16, from.z + Math.cos(w) * 16, { speed: 8.5, near: 1, timeout: 3, snap: false });
}

