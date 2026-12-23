// Solmarken: hens on the run, and the fastest lion cub in the world.
import { Quest, freeSpot } from "./quest.js";
import { approach, arrive, reach, want, beat, flat, yawTo, until, count, reward, pick, v3, TILE, clamp, damp, wrapAngle, meet } from "./kit.js";
import { wander } from "../game/body.js";
import { PLACES } from "../world/map.js";

const F = PLACES.field;

export class Meadow extends Quest {
  constructor(story) {
    super(story, "sol", "meadow", { x: 58, z: 96 });
  }
  async load() {
    const g = this.game;
    this.hens = await Promise.all([0, 1, 2, 3, 4].map((i) => g.bring(`hen${i}`, { model: "hen", actor: { rooster: i === 0, tint: i }, space: "none", radius: 0.2, speed: 1 })));
  }
  setup() {
    const g = this.game,
      d = this.story.place.spot("henhouse", "door") ?? { ...freeSpot(g, PLACES.farm.x + 9, PLACES.farm.z + 9, 1), yaw: 0 };
    this.door = v3(d.x, d.y, d.z);
    this.door.yaw = d.yaw ?? 0;
    const y = this.door.yaw,
      c = { x: d.x + Math.sin(y) * 9, z: d.z + Math.cos(y) * 9 };
    this.yard = { x: d.x + Math.sin(y) * 3, z: d.z + Math.cos(y) * 3 };
    const taken = [];
    const home = g.did("mea_helped");
    this.hens.forEach((h, i) => {
      const a = i * 1.257 + 0.4,
        q = home ? { x: this.yard.x + Math.cos(a) * 1.4, z: this.yard.z + Math.sin(a) * 1.4 } : freeSpot(g, c.x + Math.cos(a) * 6, c.z + Math.sin(a) * 6, 0.5, { max: 4, taken });
      taken.push(q);
      h.place(q.x, q.z, a, null, "island");
      h.brain = wander(home ? this.yard : q, home ? 2.6 : 1.6, { pause: [0.8, 3], speed: 0.9 });
    });
    this.perch = freeSpot(g, F.x - F.w * 0.3, F.z - 4, 0.8, { max: 8 });
    if (!this.done) this.show(this.perch.x, this.perch.z, yawTo(this.perch, this.start));
  }
  *run() {
    const g = this.game;
    arrive(g, "meadow", "mea_title");
    if (!g.did("mea_helped")) yield* this.chase();
    yield* this.tag();
  }
  // --- Hens -------------------------------------------------------------------------------------
  *chase() {
    const g = this.game,
      p = g.player,
      D = this.door;
    g.goalLine = "mea_1";
    if (!g.did("mea_met")) {
      yield* reach(g, () => this.hens[0].pos, 8, { icon: "hen" });
      this.busy = true;
      yield* g.scene(
        function* () {
          const h = [...this.hens].sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0];
          h.brain = null;
          h.stop();
          g.cam.close(h.actor, { yaw: 0.55, dist: 1.7, fov: 34 });
          g.audio.sfx(["hen_1", "hen_2"], { pos: h.pos });
          yield* g.say("mea_1");
          g.cam.cut([D.x + Math.sin(D.yaw + 0.5) * 11, D.y + 3.4, D.z + Math.cos(D.yaw + 0.5) * 11], [D.x + Math.sin(D.yaw) * 2, D.y + 0.5, D.z + Math.cos(D.yaw) * 2], 42);
          g.sched.run(g.cam.move([D.x + Math.sin(D.yaw + 0.3) * 6, D.y + 2.2, D.z + Math.cos(D.yaw + 0.3) * 6], [D.x, D.y + 0.6, D.z], { time: 3.6, fov: 40 }));
          yield* g.say("mea_2");
        }.call(this),
      );
      g.mark("mea_met");
      this.busy = false;
    }
    let inside = 0;
    const out = [...this.hens];
    for (const h of out) {
      h.cluck = Math.random() * 3;
      h.wild = 0;
      h.brain = (b, dt) => this.flee(b, dt);
    }
    try {
      yield (dt) => {
        void dt;
        for (const h of [...out]) {
          if (flat(h.pos, D) < 1.25) {
            // In you go
            out.splice(out.indexOf(h), 1);
            inside++;
            h.brain = null;
            h.held = false;
            h.go(D.x - Math.sin(D.yaw) * 0.6, D.z - Math.cos(D.yaw) * 0.6, { speed: 2.4, near: 0.2, timeout: 0.7, snap: false });
            g.sched.run(
              (function* () {
                yield beat(g, 0.55);
                h.actor.shown = false;
                h.hidden = true;
              })(),
            );
            g.audio.sfx(["hen_1", "hen_2", "hen_3"], { pos: h.pos });
            g.fx.burst(h.pos, 9, { y: 0.3, tile: TILE.feather, colors: ["#ffffff", "#e8b070"], add: 0, size: 0.16, g: 1, drag: 2, sway: 0.6, life: 1.8 });
            count(g, inside, 5, "hen");
          }
        }
        if (!out.length) return true;
        const h = out.sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0];
        const k = Math.max(0.1, flat(h.pos, D)),
          bx = h.pos.x + ((h.pos.x - D.x) / k) * 1.7,
          bz = h.pos.z + ((h.pos.z - D.z) / k) * 1.7;
        want(g, { pos: { x: bx, y: h.pos.y, z: bz }, r: 0.4, push: h.pos, space: "island" });
        g.crumbs.set(null);
        if (g.goal?.count !== inside || !g.goal) g.setGoal({ icon: "hen", x: D.x, z: D.z, count: inside, total: 5, say: "mea_1" });
        return false;
      };
    } finally {
      want(g, null);
    }
    this.busy = true;
    g.muffin.cheer();
    g.hero.gesture("cheer");
    yield* g.say("mea_3");
    g.mark("mea_helped");
    yield* reward(g, D, 1, 26);
    this.hens.forEach((h, i) =>
      g.sched.run(
        (function* () {
          yield beat(g, 9 + i * 2);
          h.hidden = false;
          h.wasNear = undefined;
          h.brain = wander(this.yard, 2.6, { pause: [0.8, 3], speed: 0.9 });
        }).call(this),
      ),
    );
    this.busy = false;
  }
  /** A hen runs from whoever comes too close, and is quite glad to find the door. */
  flee(h, dt) {
    const g = this.game,
      p = g.player,
      m = g.muffin,
      D = this.door;
    h.cluck -= dt;
    const threat = [
      [p.pos, p.bush ? 0 : 4.2, 1],
      [m.pos, 2.1, 0.6],
    ];
    let fx = 0,
      fz = 0,
      f = 0;
    for (const [q, r, w] of threat) {
      const d = flat(h.pos, q);
      if (d < r) {
        const k = ((r - d) / r) * w;
        fx += ((h.pos.x - q.x) / Math.max(0.2, d)) * k;
        fz += ((h.pos.z - q.z) / Math.max(0.2, d)) * k;
        f += k;
      }
    }
    const dd = flat(h.pos, D);
    h.wild = damp(h.wild, f > 0 ? 1 : 0, f > 0 ? 8 : 0.9, dt);
    if (h.wild < 0.15) {
      h.calm ??= wander({ x: h.pos.x, z: h.pos.z }, 1.4, { pause: [0.8, 3], speed: 0.9 });
      h.calm(h, dt);
      return;
    }
    h.calm = null;
    // Panic bends towards the henhouse, more and more the closer it is
    const pull = clamp(1.25 - dd / 16, 0.15, 1) * (dd < 4 ? 2.4 : 1);
    fx = fx * 2.2 + ((D.x - h.pos.x) / dd) * pull;
    fz = fz * 2.2 + ((D.z - h.pos.z) / dd) * pull;
    const l = Math.hypot(fx, fz) || 1,
      w = Math.sin(g.time * 7 + h.pos.x) * 0.35;
    const s = 1.4 + 2.7 * h.wild;
    h.go(h.pos.x + (fx / l + (fz / l) * w) * 1.6, h.pos.z + (fz / l - (fx / l) * w) * 1.6, { speed: s, near: 0.1, timeout: 0.6, snap: false });
    h.actor.flap = h.wild;
    if (h.cluck < 0 && f > 0) {
      h.cluck = 0.6 + Math.random() * 1.4;
      g.audio.sfx(["hen_1", "hen_2", "hen_3"], { pos: h.pos, vary: 0.12 });
      if (Math.random() < 0.6) h.hop(3.4);
      g.fx.burst(h.pos, 3, { y: 0.3, tile: TILE.feather, colors: ["#ffffff", "#e8b070"], add: 0, size: 0.14, g: 1, drag: 2, sway: 0.6, life: 1.6, speed: 1.4 });
    }
  }

  // --- Tag ------------------------------------------------------------------------------------------
  *tag() {
    const g = this.game,
      p = g.player,
      b = this.monster,
      a = b.actor;
    g.goalLine = "sol_2";
    b.brain = (q) => {
      if (Math.random() < 0.04) q.hop(4);
    };
    yield* reach(g, () => b.pos, 9, { icon: "star", goal: { say: "mea_title" } });
    this.busy = true;
    b.brain = null;
    yield* g.scene(
      function* () {
        yield* approach(g, a, {
          d: 1.5,
          speak: (function* () {
            for (let i = 0; i < 3 && !g.fast; i++) {
              b.hop(5);
              yield 0.42;
            }
          })(),
        });
        yield* g.say("sol_1", { mood: "joy", gesture: "cheer" });
        yield* g.say("sol_2");
      }.call(this),
    );
    g.mood.tune = { set: "play_sol" };
    const rib = g.fx.ribbon({ points: 46, width: 0.7, life: 0.7, rainbow: false, color: "#ffd23c" });
    this.rib = rib;
    try {
      for (let r = 0; r < 3; r++) {
        g.setGoal({ icon: "hand", x: b.pos.x, z: b.pos.z, count: r, total: 3, say: "sol_2" });
        g.crumbs.set(null);
        if (!(yield* this.run1(r, b, rib))) {
          yield* this.tag();
          return;
        }
        yield* this.caught(r, b);
      }
    } finally {
      g.mood.tune = null;
      rib.remove?.();
      a.flare = 0;
      want(g, null);
    }
    yield* this.finish({
      before: function* () {
        yield* g.say("sol_6", { mood: "joy" });
        yield* g.say("bob_8", { mood: "joy" });
      },
      view: [[F.x + 8, 40, F.z + 62], [F.x - 14, 5, F.z - 18], 52],
      after: function* () {
        yield* g.say("sol_7", { mood: "joy", gesture: "cheer" });
      },
    });
    this.goHome();
    this.busy = false;
    yield* this.story.lessons.power("super");
  }
  /** One round: run, tease, run out of breath. */
  *run1(r, b, rib) {
    const g = this.game,
      p = g.player,
      a = b.actor;
    const T = [
      { v: 4.9, run: 5.5, rest: 1.7 },
      { v: 5.3, run: 5.0, rest: 1.6 },
      { v: 6.6, run: 3.4, rest: 1.9 },
    ][r];
    let t = 0,
      rest = 0,
      dir = yawTo(p.pos, b.pos),
      tease = 1.5,
      total = 0,
      zig = 0;
    b.brain = null;
    a.feel("joy");
    g.audio.sfx(["sol_dash_1", "sol_dash_2"], { pos: b.pos });
    const ok = yield* until((dt) => {
      total += dt;
      const d = flat(b.pos, p.pos);
      want(g, { pos: b.pos, r: 0.2, space: "island", chase: true });
      if (d < 1.3 && Math.abs(p.pos.y - b.pos.y) < 1.7) return true;
      const slack = clamp((total - 25) / 50) * 1.6; // he gets kinder with time
      if (rest > 0) {
        // Panting, tongue out
        rest -= dt;
        b.stop();
        a.facePoint(p.pos);
        a.flare = damp(a.flare ?? 0, 0, 4, dt);
        if (rest <= 0) {
          t = 0;
          g.audio.sfx(["sol_dash_1", "sol_dash_2"], { pos: b.pos });
          b.hop(4);
          dir = yawTo(p.pos, b.pos);
        }
        return false;
      }
      if (d > 11) {
        // Too far ahead to be fun: wait and tease
        b.stop();
        a.facePoint(p.pos);
        if ((tease -= dt) < 0) {
          tease = 3.2;
          b.hop(5.4);
          g.tell(pick(["sol_t1", "sol_t2", "sol_t3"]));
          a.gesture?.("wave");
        }
        return flat(p.pos, F) > 70;
      }
      t += dt;
      zig += dt;
      // Choose the way that leads away from the child and stays among the sunflowers
      let best = dir,
        bs = -1e9;
      for (let i = -5; i <= 5; i++) {
        const w = dir + i * 0.34,
          x = b.pos.x + Math.sin(w) * 5,
          z = b.pos.z + Math.cos(w) * 5;
        const ex = (x - F.x) / (F.w * 0.52),
          ez = (z - F.z) / (F.d * 0.55),
          edge = Math.max(0, Math.hypot(ex, ez) - 0.86);
        const s = Math.hypot(x - p.pos.x, z - p.pos.z) - edge * 26 - Math.abs(i) * 0.32 - (g.space.water(x, z) > g.world.ground.heightAt(x, z) ? 20 : 0);
        if (s > bs) {
          bs = s;
          best = w;
        }
      }
      dir += clamp(wrapAngle(best - dir), -3.4 * dt, 3.4 * dt) + (r > 0 ? Math.sin(zig * 5) * dt * 1.6 : 0);
      const v = T.v - slack;
      b.go(b.pos.x + Math.sin(dir) * 2, b.pos.z + Math.cos(dir) * 2, { speed: v, near: 0.1, timeout: 0.5, snap: false });
      a.flare = damp(a.flare ?? 0, 1, 4, dt);
      if (r > 0) rib.push(b.pos.x, b.pos.y + 0.45, b.pos.z, r === 2 ? 1 : 0.6);
      if (Math.random() < dt * 14) g.fx.add({ x: b.pos.x, y: b.pos.y + 0.3, z: b.pos.z, vy: 0.5, life: 0.7, size: 0.14, tile: r === 2 ? TILE.star : TILE.spark, color: "#ffd23c", add: 1, spin: 5 });
      if (b.grounded && Math.random() < dt * 2.4) b.hop(3.6);
      if (d < 2.4 && Math.random() < dt * 0.5) g.tell("sol_t4");
      if (t > T.run - slack) {
        rest = T.rest + slack;
        g.fx.emote(a, TILE.drop, { color: "#bfe8ff", y: 1 });
      }
      return flat(p.pos, F) > 70;
    });
    void ok;
    b.stop();
    want(g, null);
    if (flat(p.pos, F) > 70 && flat(b.pos, p.pos) > 1.4) {
      // The child went somewhere else: he runs back and waits.
      this.busy = false;
      b.place(this.perch.x, this.perch.z, 0, null, "island");
      return false;
    }
    return true;
  }
  *caught(r, b) {
    const g = this.game,
      p = g.player,
      a = b.actor;
    g.audio.sfx("capture", { gain: 0.6 });
    g.fx.burst(b.pos, 40, { y: 0.6, tile: [TILE.star, TILE.spark], colors: ["#ffd23c", "#ffb020", "#fff2a8"], size: 0.26, speed: 5 });
    g.fx.ring(b.pos, "#ffe27a", 2.4, 0.2, 0.7);
    g.cam.shake(0.25);
    g.setGoal({ icon: "hand", x: b.pos.x, z: b.pos.z, count: r + 1, total: 3 });
    g.tell(`num_${r + 1}`, { prio: 3 });
    yield* g.scene(
      function* () {
        meet(g, a);
        g.cam.two(g.hero, a, { side: r % 2 ? 1 : -1, dist: 1.15 });
        // Round and round together
        g.hero.gesture("hug");
        a.gesture?.("hug");
        g.muffin.cheer();
        yield beat(g, 0.5);
        if (r === 0) yield* g.say("sol_3", { mood: "joy" });
        else if (r === 1) yield* g.say("sol_4", { mood: "joy", gesture: "cheer" });
        else {
          a.feel("sleepy");
          yield* g.say("sol_5", { mood: "happy" });
        }
      }.call(this),
    );
    if (r < 2) {
      // A head start
      const w = p.yaw;
      b.go(b.pos.x + Math.sin(w) * 7, b.pos.z + Math.cos(w) * 7, { speed: 9, near: 0.4, timeout: 1.1, snap: false });
      g.audio.sfx("sol_dash_2", { pos: b.pos });
      yield beat(g, 0.9);
    }
  }
}
