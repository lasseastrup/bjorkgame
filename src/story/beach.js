// Stranden: five lost ducklings, and somebody floating far out who forgets what he was saying.
import { Quest, freeSpot } from "./quest.js";
import { arrive, reach, want, beat, flat, yawTo, until, count, reward, over, pick, v3, TILE, ease, lerp, clamp, all, TAU } from "./kit.js";
import { makeBubble } from "../game/brush.js";
import { wander } from "../game/body.js";
import { PLACES } from "../world/map.js";

export class Beach extends Quest {
  constructor(story) {
    super(story, "boble", "beach", { x: 166, z: 22 });
  }
  async load() {
    const g = this.game;
    this.mother = await g.bring("duck", { space: "none", radius: 0.25, speed: 1.4, swims: true });
    this.chicks = await Promise.all([0, 1, 2, 3, 4].map((i) => g.bring(`chick${i}`, { model: "duck", actor: { chick: true }, space: "none", radius: 0.12, speed: 3, swims: true })));
  }
  /** The first dry step from the sea at a given z. */
  shore(z, lift = 0.12) {
    const gr = this.game.world.ground;
    for (let x = 262; x > 140; x -= 0.5) if (gr.heightAt(x, z) > lift && Math.abs(x - PLACES.bubbleIsle.x) > 12) return { x, y: gr.heightAt(x, z), z };
    return { x: 180, y: 1, z };
  }
  setup() {
    const g = this.game,
      s = this.shore(27);
    this.nest = v3(s.x - 1, 0, s.z);
    this.nest.y = g.spaces.island.floor(this.nest.x, this.nest.z, 99);
    this.mother.place(this.nest.x, this.nest.z, -1.4, null, "island");
    const t = PLACES.toes,
      j = PLACES.jetty,
      sh = this.shore(-14),
      sh2 = this.shore(40);
    // Five places worth a visit
    this.lost = [
      { x: sh2.x - 5, z: 42 },
      { x: t.x - 2.5, z: t.z - 3, clue: "clue_toes" },
      { x: j.x - 3, z: j.z + 5 },
      { x: sh.x - 6, z: -13 },
      { x: 164, z: -30 },
    ].map((q) => ({ ...freeSpot(g, q.x, q.z, 0.5, { max: 5 }), clue: q.clue }));
    const home = g.did("bea_helped");
    this.chicks.forEach((c, i) => {
      const q = home ? { x: this.nest.x + Math.cos(i * 1.26) * 1.4, z: this.nest.z + Math.sin(i * 1.26) * 1.4 } : this.lost[i];
      c.place(q.x, q.z, i, null, "island");
      if (home) c.brain = wander(this.nest, 2.2, { pause: [1, 4], speed: 1 });
    });
    if (home) this.mother.brain = wander(this.nest, 1.6, { pause: [3, 8], speed: 0.8 });
    this.bubbles();
    if (!this.done) {
      const i = PLACES.bubbleIsle;
      const b = this.show(i.x, i.z, -1.6);
      b.actor.offset.y = 0.5;
    }
  }
  *run() {
    const g = this.game;
    arrive(g, "beach", "bea_title");
    if (!g.did("bea_helped")) yield* this.ducks();
    yield* this.hops();
  }
  // --- A tail of ducklings ---------------------------------------------------------------------
  *ducks() {
    const g = this.game,
      p = g.player,
      m = this.mother,
      n = this.nest;
    g.goalLine = "bea_2";
    m.actor.feel?.("cry");
    if (!g.did("bea_met")) {
      yield* reach(g, n, 7, { icon: "duck" });
      this.busy = true;
      yield* g.scene(
        function* () {
          p.yaw = yawTo(p.pos, m.pos);
          m.actor.facePoint(p.pos);
          g.cam.two(g.hero, m.actor, { side: -1, dist: 1.3, onto: 0.75 });
          g.audio.sfx(["duck_1", "duck_2", "duck_3"], { pos: m.pos });
          yield* g.say("bea_1", { mood: "sad" });
          yield* g.say("bea_2");
        }.call(this),
      );
      g.mark("bea_met");
      this.busy = false;
    }
    const tail = [],
      path = [];
    let peep = 0;
    const lead = {
      update: (dt) => {
        const q = path[0];
        if (!q || flat(q, p.pos) > 0.22) path.unshift({ x: p.pos.x, z: p.pos.z });
        if (path.length > 60) path.pop();
        tail.forEach((c, i) => {
          const t = path[Math.min(path.length - 1, (i + 1) * 3 + 1)];
          if (!t) return;
          const d = flat(c.pos, t);
          if (d > 14) c.place(t.x, t.z);
          if (d > 0.35) c.go(t.x, t.z, { speed: clamp(1.2 + d * 3.4, 1.2, 9), near: 0.1, timeout: 2, snap: false });
          if (p.pos.y - c.pos.y > 0.7 && Math.random() < dt * 2) c.hop(4);
        });
        if ((peep -= dt) < 0 && tail.length) {
          peep = 0.7 + Math.random() * 1.6;
          const c = pick(tail);
          g.audio.sfx(["duck_2", "duck_3"], { pos: c.pos, rate: 1.9, gain: 0.45 });
          if (Math.random() < 0.3) c.hop(3);
        }
      },
    };
    g.props.add(lead);
    this.chicks.forEach((c, i) => {
      c.brain = null;
      c.lost = true;
      const w = wander(this.lost[i], 0.8, { pause: [0.5, 2], speed: 0.8, hop: 0.4 });
      c.brain = w;
    });
    try {
      yield () => {
        const left = this.chicks.filter((c) => c.lost);
        for (const c of left)
          if (flat(c.pos, p.pos) < 2) {
            c.lost = false;
            c.brain = null;
            tail.push(c);
            c.hop(5);
            g.audio.sfx("duck_3", { pos: c.pos, rate: 1.8 });
            g.fx.hearts(c.pos, 3, 0.3);
            const at = this.lost[this.chicks.indexOf(c)];
            count(g, tail.length, 5, "duck");
            if (at.clue && !g.did(at.clue)) {
              g.mark(at.clue);
              g.tell(at.clue, { prio: 1, keep: 20 });
            }
          }
        const next = this.chicks.filter((c) => c.lost).sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0];
        if (!next) return true;
        if (g.want?.pos !== next.pos) {
          want(g, { pos: next.pos, r: 1.4, space: "island" });
          g.setGoal({ icon: "duck", x: next.pos.x, z: next.pos.z, count: tail.length, total: 5, say: "bea_2" });
        }
        return false;
      };
      g.tell("bea_3", { prio: 2 });
      g.goalLine = "bea_3";
      yield* reach(g, n, 3.6, { icon: "duck", goal: { count: 5, total: 5 } });
      this.busy = true;
      g.props.delete(lead);
      yield* g.scene(
        function* () {
          const a = yawTo(p.pos, n) + 0.8;
          g.cam.cut([n.x - Math.sin(a) * 4, n.y + 1.7, n.z - Math.cos(a) * 4], [n.x, n.y + 0.2, n.z], 38);
          m.actor.feel?.("joy");
          m.actor.gesture?.("cheer");
          g.audio.sfx("duck_1", { pos: m.pos });
          this.chicks.forEach((c, i) => c.go(n.x + Math.cos(i * 1.257) * 0.8, n.z + Math.sin(i * 1.257) * 0.8, { speed: 4, near: 0.15 }));
          yield beat(g, 1.2);
          // Round and round mother
          g.sched.run(over(beat(g, 4), (t) => this.chicks.forEach((c, i) => {
            const w = i * 1.257 + t * 9;
            c.go(n.x + Math.cos(w) * 0.85, n.z + Math.sin(w) * 0.85, { speed: 3, near: 0.05, snap: false });
          })));
          g.fx.hearts(n, 8, 0.5);
          g.hero.gesture("cheer");
          yield* g.say("bea_4");
        }.call(this),
      );
    } finally {
      g.props.delete(lead);
      want(g, null);
    }
    g.mark("bea_helped");
    this.chicks.forEach((c) => (c.brain = wander(n, 2.2, { pause: [1, 4], speed: 1 })));
    m.brain = wander(n, 1.6, { pause: [3, 8], speed: 0.8 });
    yield* reward(g, m.pos, 1, 26);
    this.busy = false;
  }

  // --- From bubble to bubble ------------------------------------------------------------------------
  /** A row of bubbles you can stand on for exactly one bounce. They stay for ever once met. */
  bubbles() {
    const g = this.game,
      i = PLACES.bubbleIsle,
      j = this.story.place.spot("jetty", "end") ?? { x: 211, y: 1.2, z: 9 };
    this.pier = v3(j.x, j.y ?? 1.2, j.z);
    const n = 7,
      list = (this.row = []),
      dx = i.x - i.r * 0.6 - j.x,
      dz = i.z - j.z;
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 0.7),
        side = Math.sin(k * 2.1) * 1.5,
        l = Math.hypot(dx, dz);
      const m = makeBubble(65);
      const b = { mesh: m, x: j.x + dx * t + (-dz / l) * side, z: j.z + dz * t + (dx / l) * side, y: 0.75 + 0.35 * Math.sin(k * 1.7), r: 1.18, k: 0, goal: g.did("bob_met") ? 1 : 0, s: 0, v: 0, n: k, ph: k * 1.3 };
      m.visible = false;
      g.world.scene.add(m);
      list.push(b);
    }
    this.last = -1;
    this.prop = g.prop({
      near: (q) => q.x > 130,
      update: (dt) => this.moveBubbles(dt),
    });
  }
  moveBubbles(dt) {
    const g = this.game,
      p = g.player,
      t = g.time;
    for (const b of this.row) {
      b.k = lerp(b.k, b.goal, Math.min(1, dt * 3));
      b.v += (-b.s * 160 - b.v * 7) * dt;
      b.s += b.v * dt;
      b.cy = b.y + Math.sin(t * 1.1 + b.ph) * 0.16;
      const m = b.mesh;
      m.visible = b.k > 0.02;
      const r = b.r * b.k;
      m.position.set(b.x, b.cy - b.s * 0.5, b.z);
      m.scale.set(r * (1 + b.s * 0.35), r * (1 - b.s * 0.45), r * (1 + b.s * 0.35));
      if (b.k < 0.9 || g.space.id !== "island" || p.ride || p.rail) continue;
      const d = Math.hypot(p.pos.x - b.x, p.pos.z - b.z),
        top = b.cy + b.r * 0.82;
      // A little helping hand towards the middle
      if (!p.grounded && !p.swimming && d < 2.4 && p.vel.y < 2 && p.pos.y > top - 0.4) {
        p.pos.x += (b.x - p.pos.x) * dt * 1.9;
        p.pos.z += (b.z - p.pos.z) * dt * 1.9;
      }
      if (d < b.r + 0.2 && p.vel.y <= 0.5 && p.pos.y < top + 0.1 && p.pos.y > b.cy - 0.7) {
        p.pos.y = top;
        p.bounce(9.4, { sound: pick(["bounce_1", "bounce_2", "bounce_3"]) });
        b.v = 9;
        g.audio.sfx(`stardust_${b.n}`, { gain: 0.6 });
        g.fx.burst(v3(b.x, top, b.z), 9, { y: 0, tile: TILE.drop, color: "#bff3ff", size: 0.12, speed: 2.4, add: 0.4 });
        this.last = b.n;
        this.best = Math.max(this.best ?? 0, b.n);
      }
    }
  }
  *hops() {
    const g = this.game,
      p = g.player,
      isle = PLACES.bubbleIsle,
      b = this.monster,
      a = b.actor;
    g.goalLine = "bob_3";
    if (!g.did("bob_met")) {
      yield* reach(g, this.pier, 5, { icon: "bubble" });
      this.busy = true;
      yield* g.scene(
        function* () {
          p.yaw = yawTo(p.pos, b.pos);
          a.facePoint(p.pos);
          g.cam.cut([b.pos.x - 7, 3.2, b.pos.z - 3.5], [b.pos.x, b.pos.y + 1.3, b.pos.z], 36);
          yield* g.say("bob_1", { mood: "neutral", gesture: "think", reach: 200 });
          for (const q of this.row) {
            q.goal = 1;
            g.audio.sfx(["boble_blub_1", "boble_blub_2", "boble_blub_3"], { gain: 0.6, delay: q.n * 0.12, rate: 0.9 + q.n * 0.05 });
          }
          g.cam.cut([this.pier.x - 7, 5.4, this.pier.z - 5], [this.pier.x + 14, 0.8, this.pier.z + 5], 46);
          g.sched.run(g.cam.move([this.pier.x - 4, 5.6, this.pier.z - 5], [this.pier.x + 24, 0.8, this.pier.z + 9], { time: 4, fov: 46 }));
          yield* g.say("bob_2", { mood: "happy", gesture: "wave", reach: 200 });
          yield* g.say("bob_3");
        }.call(this),
      );
      g.mark("bob_met");
      this.busy = false;
    } else for (const q of this.row) q.goal = 1;
    g.mood.tune = { set: "play_boble" };
    g.setGoal({ icon: "bubble", x: isle.x, z: isle.z, say: "bob_3" });
    let wet = 0,
      falls = 0,
      lifted = false;
    this.best = 0;
    this.last = 0;
    try {
      yield (dt) => {
        const at = p.pos,
          onIsle = flat(at, isle) < isle.r - 0.5 && p.grounded && at.y > 0.2;
        if (onIsle) return true;
        const next = (flat(at, isle) > isle.r + 2 && this.row.find((q) => q.n === this.last + 1)) || { x: isle.x, z: isle.z };
        want(g, { pos: { x: next.x, y: at.y, z: next.z }, r: 0.2, hop: true, space: "island", pier: this.pier });
        g.crumbs.set(null);
        // In the water: Boble sends a lift
        const out = at.x > this.pier.x - 4 && at.x < isle.x + 12 && Math.abs(at.z - 15) < 26;
        if (p.swimming && out && !p.rail) {
          wet += dt;
          if (wet > 1.1 && !lifted) {
            lifted = true;
            falls++;
            if (falls === 1) g.tell("bob_4", { prio: 1 });
            else if (falls % 3 === 0) g.tell("bob_5", { prio: 1 });
            this.lift(() => (lifted = false));
          }
        } else if (!p.rail) wet = 0;
        if (p.grounded && !p.swimming && at.x < this.pier.x + 1) this.last = 0;
        return false;
      };
    } finally {
      want(g, null);
      g.mood.tune = null;
    }
    this.busy = true;
    g.setGoal(null);
    yield* g.scene(
      function* () {
        b.stop();
        a.facePoint(p.pos);
        p.yaw = yawTo(p.pos, b.pos);
        g.cam.two(g.hero, a, { side: 1, dist: 1.25 });
        a.feel("surprised");
        yield* g.say("bob_6", { mood: "love", gesture: "wave" });
      }.call(this),
    );
    yield* this.finish({
      before: function* () {
        yield* g.say("bob_7", { mood: "sad" });
        yield* g.say("bob_8", { mood: "joy" });
      },
      view: [[isle.x + 26, 34, isle.z + 34], [188, 1, 6], 52],
      reach: 190,
      speed: 34,
      after: function* () {
        yield* g.say("bob_9", { mood: "joy" });
        yield* g.say("bob_10", { mood: "happy" });
      },
    });
    this.goHome();
    this.busy = false;
    yield* this.story.lessons.power("glide");
  }
  /** Up from the sea in a bubble, back to the last one you stood on. */
  lift(done) {
    const g = this.game,
      p = g.player,
      to = this.row.find((q) => q.n === Math.max(1, this.last)) ?? this.row[0],
      from = p.pos.clone(),
      m = makeBubble(65),
      free = p.lock();
    p.swimming = false;
    g.onSwim(false);
    p.noControl = 0;
    g.root.add(m);
    g.audio.sfx("bubble_wobble", { pos: from });
    p.rail = { curve: { getLength: () => 1, getPointAt: () => from, getTangentAt: () => v3(0, 0, 1) }, speed: 0, t: 0 };
    let t = 0;
    const T = g.fast ? 0.05 : 1.9;
    g.sched.run(
      (function* () {
        yield (dt) => {
          t = Math.min(1, t + dt / T);
          const k = ease.sine(t);
          p.pos.set(lerp(from.x, to.x, k), lerp(from.y, to.cy + to.r + 1.2, ease.out(Math.min(1, t * 1.3))), lerp(from.z, to.z, k));
          p.yaw = yawTo(p.pos, PLACES.bubbleIsle);
          p.vel.set(0, 0, 0);
          m.position.set(p.pos.x, p.pos.y + 0.5, p.pos.z);
          m.scale.setScalar(1.0 * Math.min(1, t * 5));
          return t >= 1;
        };
        p.rail = null;
        p.grounded = false;
        p.airTime = 0.2;
        free();
        g.root.remove(m);
        g.audio.sfx(["bubble_pop_1", "bubble_pop_2"], { pos: p.pos });
        done();
      })(),
    );
  }
}
export { all, TAU };
