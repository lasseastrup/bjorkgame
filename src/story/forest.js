// Bøgeskoven: a squirrel without nuts, a bush that giggles, and the worst hider in the world.
import { Quest, freeSpot, Rustler, pickup } from "./quest.js";
import { item, toss } from "../game/items.js";
import { arrive, approach, use, reach, want, meet, beat, flat, yawTo, until, count, reward, over, pick, v3, TILE, ease, all, walk, atWord, TAU } from "./kit.js";
import { wander } from "../game/body.js";
import { PLACES } from "../world/map.js";

const GLADE = { x: -126, z: 26 };

export class Forest extends Quest {
  constructor(story) {
    super(story, "mos", "forest", PLACES.squirrel);
  }
  async load() {
    const g = this.game;
    this.squirrel = await g.bring("squirrel", { space: "none", radius: 0.2, speed: 2.6 });
    if (this.done) return;
    this.hills = await Promise.all(Array.from({ length: 6 }, () => g.bring("moshill", { space: "none", solid: false }).catch(() => null)));
    this.hills = this.hills.filter(Boolean);
    for (const h of this.hills) h.actor.shown = false;
  }
  setup() {
    const g = this.game,
      p = (this.home = { ...this.start, y: g.world.ground.heightAt(this.start.x, this.start.z) });
    const s = this.squirrel;
    s.place(p.x, p.z, 0.4, p.y + 0.52, "island");
    s.held = true;
    if (g.did("for_helped")) {
      s.held = false;
      s.place(p.x + 0.8, p.z, 1, null, "island");
      s.brain = wander(p, 5, { pause: [1, 4], speed: 2.6, hop: 0.3 });
    }
  }
  *run() {
    const g = this.game,
      s = this.squirrel;
    arrive(g, "forest", "for_title");
    if (!g.did("for_helped")) yield* this.nuts(s);
    yield* this.seek();
  }

  // --- Five nuts ---------------------------------------------------------------------------
  *nuts(s) {
    const g = this.game,
      p = g.player,
      h = this.home;
    g.goalLine = "for_2";
    s.actor.feel("cry");
    if (!g.did("for_met")) {
      yield* reach(g, h, 7, { icon: "nut" });
      this.busy = true;
      yield* g.scene(
        function* () {
          g.audio.sfx("squirrel", { pos: s.pos });
          yield* approach(g, s.actor, { speak: g.say("for_1", { mood: "sad" }), close: { dist: 1.25 }, two: { height: 0.15 } });
          yield* g.say("for_2");
        }.call(this),
      );
      g.mark("for_met");
      this.busy = false;
    }
    const total = 5;
    let have = g.tally("for_nuts");
    // Seven bushes: five with a nut, one with a surprise, one that is somebody
    const at = [[4, -7], [-7, -5], [9, 4], [-3, 9], [-11, 4], [6, 11], [-9, -11]],
      spots = [];
    for (const [dx, dz] of at) spots.push(freeSpot(g, h.x + dx, h.z + dz, 1.2, { taken: [h, ...spots], gap: 3.4, max: 9 }));
    const bushes = spots.map((q, i) => new Rustler(g, q, { size: 1 + (i % 3) * 0.12, seed: i + 1 }));
    this.bushes = bushes;
    const loot = ["nut", "nut", "giggle", "nut", "nut", "owl", "nut"];
    let nutsOut = 0;
    const lying = [];
    bushes.forEach((b, i) => {
      b.loot = loot[i];
      if (b.loot === "nut" && i < 0) b.loot = null;
      b.onHit = () => {
        const what = b.loot;
        b.loot = null;
        if (what === "nut") {
          nutsOut++;
          const m = item("nut", 1.5),
            a = yawTo(b.pos, p.pos) + (Math.random() - 0.5) * 0.7,
            q = v3(b.pos.x + Math.sin(a) * 1.7, 0, b.pos.z + Math.cos(a) * 1.7);
          q.y = g.space.floor(q.x, q.z, b.pos.y + 1);
          g.sched.run(
            (function* () {
              g.audio.sfx("bounce_1", { pos: b.pos, gain: 0.5 });
              yield* toss(g, m, b.pos.clone().add(v3(0, 0.8, 0)), q.clone().add(v3(0, 0.3, 0)), { time: 0.55, height: 1.2, keep: true });
              g.audio.sfx("apple", { pos: q });
              const it = pickup(g, m, q, () => {
                lying.splice(lying.indexOf(it), 1);
                have++;
                g.state.done.for_nuts = have;
                count(g, have, total, "nut");
                g.fx.burst(q, 10, { tile: TILE.star, size: 0.18 });
                g.hero.gesture("cheer", { speed: 1.4 });
              });
              lying.push(it);
            })(),
          );
        } else if (what === "giggle") g.sched.run(this.runaway(b));
        else if (what === "owl") {
          g.audio.sfx("owl", { pos: b.pos });
          g.audio.sfx("wing_1", { pos: b.pos, delay: 0.1 });
          for (let k = 0; k < 14; k++) g.fx.add({ x: b.pos.x, y: b.pos.y + 0.8, z: b.pos.z, vx: (Math.random() - 0.5) * 2, vy: 1.5 + Math.random(), vz: (Math.random() - 0.5) * 2, drag: 1.6, g: 0.5, sway: 0.8, life: 2.4, size: 0.16, tile: TILE.feather, color: pick(["#ffffff", "#e8d2b0", "#c9a878"]), spin: 2 });
          g.muffin.startle();
        }
      };
    });
    // Nuts found on an earlier day are not hidden again
    let skip = have;
    for (const b of bushes) if (skip > 0 && b.loot === "nut") (b.loot = null), (b.goal = 1), skip--;
    try {
      let shown = null;
      yield () => {
        if (have >= total) return true;
        const near = lying[0] ?? bushes.filter((b) => b.loot === "nut").sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0];
        if (near && near !== shown) {
          shown = near;
          g.setGoal({ x: near.pos.x, z: near.pos.z, icon: "nut", count: have, total });
          want(g, near.onHit ? { pos: near.pos, press: "act", r: 1.9, space: "island", swat: true } : { pos: near.pos, r: 0.5, space: "island" });
        }
        return false;
      };
    } finally {
      want(g, null);
    }
    g.muffin.cheer();
    yield* use(g, { pos: h, icon: "nut", label: "Giv", r: 2.0, h: 1.2 });
    this.busy = true;
    yield* g.scene(
      function* () {
        const a = s.actor;
        p.yaw = yawTo(p.pos, s.pos);
        a.facePoint(p.pos);
        g.cam.two(g.hero, a, { side: -1, dist: 1.15, onto: 0.7 });
        g.hero.gesture("give");
        for (let i = 0; i < 5; i++) {
          g.sched.run(toss(g, item("nut", 1.1), p.pos.clone().add(v3(0, 0.6, 0)), s.pos.clone().add(v3((i - 2) * 0.09, 0.25, 0)), { time: 0.4, height: 0.5 }));
          g.audio.sfx("apple", { pos: s.pos, delay: 0.4, rate: 1 + i * 0.1 });
          yield beat(g, 0.2);
        }
        yield beat(g, 0.4);
        a.feel("joy");
        a.gesture?.("cheer");
        s.held = false;
        s.hop(5);
        g.audio.sfx("squirrel", { pos: s.pos });
        yield* all(g.say("for_4"), (function* () {
          for (let i = 0; i < 4; i++) {
            yield beat(g, 0.7);
            s.hop(4);
          }
        })());
      }.call(this),
    );
    g.mark("for_helped");
    yield* reward(g, s.pos, 1, 26);
    s.brain = wander(h, 5, { pause: [1, 4], speed: 2.6, hop: 0.3 });
    this.busy = false;
  }
  /** That bush had feet. */
  *runaway(b) {
    const g = this.game;
    b.goal = 0.6;
    g.audio.sfx(["mos_giggle_1", "mos_giggle_2"], { pos: b.pos });
    yield beat(g, 0.7);
    const a = b.pos.clone(),
      to = v3(GLADE.x + 6, 0, GLADE.z + 1);
    g.tell("for_3", { prio: 2 });
    let k = 0,
      n = 0;
    yield (dt) => {
      k = Math.min(1, k + dt * 0.24);
      n += dt;
      b.pos.set(a.x + (to.x - a.x) * k, 0, a.z + (to.z - a.z) * k);
      b.pos.y = g.spaces.island.floor(b.pos.x, b.pos.z, 99);
      b.hopY = Math.abs(Math.sin(n * 11)) * 0.32;
      if (Math.random() < dt * 9) g.fx.dust(b.pos, 1, "grass", 0.7);
      return k >= 1 || g.fast;
    };
    b.hopY = 0;
    b.k = 0.01;
    b.remove();
  }

  // --- Hide and seek --------------------------------------------------------------------------
  *seek() {
    const g = this.game,
      p = g.player,
      c = v3(GLADE.x, 0, GLADE.z);
    c.y = g.spaces.island.floor(c.x, c.z, 99);
    const b = this.show(c.x, c.z, yawTo(c, this.start)),
      m = b.actor;
    m.hide = 1;
    g.goalLine = "mos_2";
    yield* reach(g, c, 9, { icon: "eye", goal: { say: "mos_2" } });
    this.busy = true;
    for (const q of this.bushes ?? []) q.goal = 1;
    yield* g.scene(
      function* () {
        g.cam.cut([c.x + Math.sin(yawTo(c, p.pos) + 0.35) * 4.2, c.y + 1.5, c.z + Math.cos(yawTo(c, p.pos) + 0.35) * 4.2], [c.x, c.y + 0.7, c.z], 38);
        g.audio.sfx("mos_giggle_3", { pos: c });
        giggle(g, m);
        yield beat(g, 1.1);
        m.hide = 0;
        m.facePoint(p.pos);
        g.audio.sfx("bubble_pop_1", { pos: c });
        g.fx.burst(c, 24, { y: 0.4, tile: TILE.leaf, colors: ["#6fae48", "#a8d060"], add: 0, size: 0.18, spin: 8 });
        g.muffin.startle();
        yield beat(g, 0.8);
        yield* g.say("mos_1", { mood: "joy", gesture: "wave" });
      }.call(this),
    );
    g.mood.tune = { set: "play_mos" };
    try {
      const rounds = [4, 5, 6];
      for (let r = 0; r < 3; r++) {
        const done = yield* this.round(r, rounds[r], c, b);
        if (!done) return;
      }
      yield* g.scene(
        function* () {
          meet(g, m);
          g.cam.two(g.hero, m, { side: 1, dist: 1.15 });
          m.gesture("laugh");
          yield* g.say("mos_8", { mood: "happy" });
        }.call(this),
      );
    } finally {
      g.mood.tune = null;
      this.clear();
    }
    yield* this.finish({
      before: function* () {
        yield* g.say("mos_9", { mood: "love" });
        yield* g.say("bob_8", { mood: "joy" });
      },
      view: [[GLADE.x + 62, 47, GLADE.z + 34], [GLADE.x - 6, 12, GLADE.z], 50],
      after: function* () {
        yield* g.say("mos_10", { mood: "love" });
        m.gesture("point");
        yield beat(g, 0.4);
        yield* this.sprout(c, m);
      }.bind(this),
    });
    g.mark("mushrooms");
    this.goHome();
    this.story.lessons.learn("mush");
    this.busy = false;
  }
  /** Pop, pop, pop: bouncy mushrooms all over the glade. And Muffin shows what they are for. */
  *sprout(c, m) {
    const g = this.game,
      cam = g.cam,
      f = g.muffin,
      all = this.story.place.mushrooms(true) ?? [],
      three = [...all].sort((a, b) => flat(a.pos, c) - flat(b.pos, c)).slice(0, 3);
    if (three.length < 3) return void (yield* g.say("mos_11", { mood: "joy" }));
    for (const s of three) s.wait = 1e9; // these wait for the lens
    const pop = (s, turn, d = cam.portrait ? 3.3 : 2.7, up = 0.85) => {
      // Low beside the mushroom, and far behind it the friends in the glade
      const w = yawTo(c, s.pos),
        at = v3(s.pos.x, s.pos.y + 0.8 * s.size, s.pos.z);
      cam.cut(cam.best([turn, -turn, turn * 2, -turn * 2, turn * 3, -turn * 3].map((t, i) => [[s.pos.x + Math.sin(w + t) * d, s.pos.y + 0.85, s.pos.z + Math.cos(w + t) * d], i * 0.3]), [at], []), at.lerp(c, 0.06).setY(s.pos.y + up + (cam.portrait ? 0.2 : 0)), 40);
      cam.film(d, 0.2);
      s.wait = beat(g, 0.3);
      g.sched.run(
        (function* () {
          yield beat(g, 0.32);
          cam.shake(0.22);
          g.fx.burst(s.pos, 16, { y: 0.2, tile: TILE.leaf, colors: ["#6fae48", "#a8d060"], add: 0, size: 0.16, spin: 8, speed: 3 });
          g.fx.burst(s.pos, 10, { y: 0.9 * s.size, tile: [TILE.star, TILE.dot], size: 0.16, speed: 3 });
        })(),
      );
    };
    const told = g.sched.run(g.say("mos_11", { mood: "joy" }));
    pop(three[0], 0.35);
    yield* atWord(g, 3);
    pop(three[1], -0.35);
    yield* atWord(g, 5);
    pop(three[2], 0.35, cam.portrait ? 5 : 4.6, 1.25);
    yield beat(g, 0.5);
    // Prøv at hoppe på dem!
    const s = three[2],
      eye = yawTo(s.pos, cam.shot.pos),
      [r, u] = cam.portrait ? [1.4, 0.32] : [1.7, 1.15], // where she takes off and lands: on this side of it
      [from, to] = [u, cam.portrait ? -0.12 : -u].map((t) => v3(s.pos.x + Math.sin(eye + t) * r, 0, s.pos.z + Math.cos(eye + t) * r));
    for (const q of [from, to]) q.y = g.spaces.island.floor(q.x, q.z, 99);
    f.place(from.x, from.z, yawTo(from, s.pos));
    f.held = true;
    f.mode = "show"; // time off from following
    f.actor.feel("joy");
    yield* atWord(g, 8);
    const top = () => v3(s.pos.x, s.crown - 0.04, s.pos.z),
      hop = (a, b, high, time, turns = 0) =>
        over(beat(g, time), (t) => {
          const p = a(),
            q = b();
          f.pos.lerpVectors(p, q, t);
          f.pos.y += high * 4 * t * (1 - t);
          f.actor.yaw = yawTo(from, s.pos) + turns * t * TAU;
        });
    const boing = (n) => {
      s.press(1.3);
      f.actor.hopStretch(1.4);
      g.audio.sfx(`bounce_${n}`, { pos: s.pos });
      g.fx.burst(top(), 14, { y: 0, tile: [TILE.star, TILE.dot], size: 0.16, speed: 3 });
    };
    try {
      g.audio.sfx("muffin_chirp_2", { pos: f.pos });
      yield* hop(() => from, top, 0.55, 0.42);
      boing(1);
      g.hero.gesture("laugh");
      yield* hop(top, top, cam.portrait ? 1.8 : 1.3, cam.portrait ? 1.1 : 0.95, 1);
      boing(2);
      yield* hop(top, () => to, 0.8, 0.72, -1);
      f.actor.land?.(0.8);
      g.fx.puff(f.pos, { color: "#d9e8b0", n: 8, size: 0.3 });
      f.actor.gesture?.("bounce");
      yield beat(g, 0.5);
      yield told;
    } finally {
      f.held = false;
      f.mode = "follow";
      f.beside();
    }
    cam.two(g.hero, m, { side: 1, dist: 1.1 });
    m.gesture("laugh");
    g.hero.feel("joy");
  }
  clear() {
    for (const h of this.hills ?? []) {
      h.space = "none";
      h.actor.shown = false;
      h.wasNear = undefined;
    }
    for (const f of this.acts ?? []) f();
    for (const s of this.swat ?? []) this.game.swats.delete(s);
    this.acts = [];
    this.swat = [];
  }
  *round(r, n, c, b) {
    const g = this.game,
      p = g.player,
      m = b.actor,
      last = r === 2;
    this.clear();
    // Eyes shut while he hides
    const free = p.lock();
    g.ui.hint(null);
    yield* g.fade(1, 0.35, "#fff6e6");
    m.hide = 1;
    const a0 = yawTo(c, p.pos) + Math.PI,
      spots = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.283 + (Math.random() - 0.5) * 0.5,
        d = 6.5 + (i % 2) * 3.8 + r;
      spots.push(freeSpot(g, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, 0.8, { taken: spots, gap: 3.2, max: 4 }));
    }
    const order = spots.map((s, i) => i).sort((x, y) => flat(spots[y], p.pos) - flat(spots[x], p.pos)),
      real = last ? -1 : order[1 + ((Math.random() * (n - 2)) | 0)];
    const mounds = [];
    let k = 0;
    spots.forEach((s, i) => {
      if (i === real) {
        b.place(s.x, s.z, Math.random() * 6, null, "island");
        mounds.push({ pos: b.pos, real: true, actor: m });
        return;
      }
      const h = this.hills[k++];
      if (!h) return;
      h.place(s.x, s.z, Math.random() * 6, null, "island");
      h.actor.shown = true;
      h.wasNear = undefined;
      mounds.push({ pos: h.pos, real: false, actor: h.actor, body: h });
    });
    if (g.fast) yield 0.02;
    else {
      yield* g.say("num_1");
      yield* g.say("num_2");
      yield* g.say("num_3");
    }
    yield* g.fade(0, 0.35);
    free();
    if (r === 0) g.tell("mos_2", { prio: 2 });
    let found = false,
      wrong = 0,
      t = 1.2,
      busy = false,
      hintT = 0;
    const look = (q) => {
      if (busy || found || q.gone) return;
      p.yaw = yawTo(p.pos, q.pos);
      if (q.real) {
        found = true;
        return;
      }
      q.gone = true;
      wrong++;
      q.actor.wiggle?.();
      g.audio.sfx("leaves_1", { pos: q.pos });
      g.fx.burst(q.pos, 14, { y: 0.4, tile: TILE.leaf, colors: ["#6fae48", "#a8d060"], add: 0, size: 0.16, spin: 8 });
      g.fx.emote(q.actor, TILE.what, { color: "#d8f0b0", y: 1 });
      g.tell(wrong % 2 ? "mos_wrong_1" : "mos_wrong_2", { prio: 1 });
      if (wrong % 2 === 0) g.audio.sfx("frog_1", { pos: q.pos, delay: 0.3 });
    };
    this.acts = mounds.map((q) => g.act({ space: "island", pos: q.pos, r: 1.9, icon: "look", label: "Kig", h: 1.2, when: () => !q.gone && !busy, run: () => look(q) }));
    this.swat = mounds.map((q) => {
      const s = { pos: q.pos, r: 0.9, space: "island", hit: () => look(q) };
      g.swats.add(s);
      return s;
    });
    // In the last round he is not in any of them: he tiptoes along right behind you.
    let sneak = null;
    if (last) {
      b.place(p.pos.x - Math.sin(p.yaw) * 3.4, p.pos.z - Math.cos(p.yaw) * 3.4, p.yaw, null, "island");
      sneak = { pos: b.pos, real: true, actor: m };
      this.acts.push(g.act({ space: "island", pos: b.pos, r: 1.7, icon: "look", label: "Kig", h: 1.2, prio: 0.5, when: () => !busy && facing(p, b.pos), run: () => look(sneak) }));
    }
    const target = last ? null : mounds.find((q) => q.real);
    yield* until((dt) => {
      t -= dt;
      hintT += dt;
      const src = last ? sneak : target;
      if (last) {
        // Statues: he only moves when you look the other way.
        const seen = facing(p, b.pos) || inView(g, b.pos);
        const d = flat(b.pos, p.pos);
        if (!seen && d > 2.3 && !b.target) b.go(p.pos.x - Math.sin(p.yaw) * 2, p.pos.z - Math.cos(p.yaw) * 2, { speed: 3.4, near: 0.4, timeout: 1.2, snap: false });
        if (seen) b.stop();
        m.hide = 1;
        const next = mounds.filter((q) => !q.gone).sort((x, y) => flat(x.pos, p.pos) - flat(y.pos, p.pos))[0];
        if (next && g.want?.pos !== next.pos) {
          want(g, { pos: next.pos, press: "act", r: 1.7, space: "island" });
          g.setGoal({ icon: "eye", x: next.pos.x, z: next.pos.z, silentCrumbs: true, say: "mos_2" });
          g.crumbs.set(null);
        }
        if (wrong >= 2) return true;
      } else if (g.want?.pos !== target.pos) {
        want(g, { pos: target.pos, press: "act", r: 1.7, space: "island" });
        g.setGoal({ icon: "eye", x: c.x, z: c.z, count: r, total: 3, say: "mos_2" });
        g.crumbs.set(null);
      }
      if (t < 0) {
        t = Math.max(1.5, 2.7 + Math.random() * 1.6 + r * 0.5 - hintT * 0.03);
        giggle(g, m);
        g.audio.sfx(["mos_giggle_1", "mos_giggle_2", "mos_giggle_3", "mos_giggle_4"], { pos: src.pos, gain: 1.25, reach: 34 });
        g.fx.notes(v3(src.pos.x, src.pos.y, src.pos.z), 0.9, hintT > 14 ? 3 : 1, "#b9e07a");
        if (hintT > 22 && !last) g.fx.ring(src.pos, "#d8ff9a", 1.6, 0.2, 0.8);
      }
      return found || flat(c, p.pos) > 48;
    });
    want(g, null);
    if (flat(c, p.pos) > 48 && !found) {
      this.busy = false;
      this.clear();
      yield* this.seek();
      return false;
    }
    busy = true;
    // Found!
    yield* g.scene(
      function* () {
        if (last && !found) {
          yield* until(() => !g.talking, 3);
          b.stop();
          const y = p.yaw;
          b.place(p.pos.x - Math.sin(y) * 1.15, p.pos.z - Math.cos(y) * 1.15, y, null, "island");
          m.hide = 0;
          m.gesture("think");
          m.feel("sly");
          g.cam.cut([p.pos.x + Math.sin(y + 0.5) * 3.4, p.pos.y + 1.15, p.pos.z + Math.cos(y + 0.5) * 3.4], [p.pos.x, p.pos.y + 0.75, p.pos.z], 40);
          g.hero.gesture("shrug");
          g.muffin.beside();
          yield* g.say("mos_5");
          g.audio.sfx("mos_giggle_2", { pos: b.pos });
          giggle(g, m);
          yield beat(g, 0.9);
          g.muffin.startle();
          yield* g.say("mos_6", { mood: "surprised" });
          g.hero.gesture("gasp");
          p.yaw = y + Math.PI;
          yield beat(g, 0.7);
          m.feel("surprised");
          g.cam.two(g.hero, m, { side: 1, dist: 1.1 });
          yield* g.say("mos_7", { mood: "scared" });
          g.hero.gesture("laugh");
          yield beat(g, 0.7);
          return;
        }
        g.cam.two(g.hero, m, { side: 1, dist: 1.2 });
        m.hide = 0;
        m.facePoint(p.pos);
        m.hopStretch?.(1.4);
        g.audio.sfx("bubble_pop_2", { pos: m.pos });
        g.fx.burst(m.pos, 26, { y: 0.5, tile: [TILE.leaf, TILE.star], colors: ["#6fae48", "#a8d060", "#ffe27a"], add: 0.2, size: 0.2, spin: 8 });
        g.hero.gesture("point");
        g.muffin.cheer();
        yield beat(g, 0.4);
        if (last) yield* g.say("mos_7", { mood: "scared" });
        else yield* g.say(r === 0 ? "mos_3" : "mos_4", { mood: "joy", gesture: "laugh" });
      }.call(this),
    );
    return true;
  }
}
const facing = (p, q) => {
  const d = flat(p.pos, q);
  if (d < 0.1) return true;
  return ((q.x - p.pos.x) * Math.sin(p.yaw) + (q.z - p.pos.z) * Math.cos(p.yaw)) / d > 0.55;
};
function inView(g, q) {
  const c = g.engine.camera,
    v = v3(q.x, q.y + 0.4, q.z).project(c);
  return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
}
export { over, ease, walk };
/** Mos shakes with laughter for a moment. */
function giggle(g, m, seconds = 1.4) {
  m.giggle = 1;
  g.sched.run(
    (function* () {
      yield seconds;
      m.giggle = 0;
    })(),
  );
}
