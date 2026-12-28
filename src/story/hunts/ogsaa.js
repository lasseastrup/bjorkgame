// The sixth hunt: there are two Viggos at the table. Somebody can look like anybody at all, and always does, because it has never
// dared to look like itself. It can borrow a coat, a nose and a way of walking. What it cannot do is hide its own tail.
import { Hunt } from "../hunt.js";
import { beat, clamp, damp, ease, flat, lerp, over, pick, until, v3, want, wrapAngle, yawTo, TILE } from "../kit.js";
import { COLOURS } from "../../game/copies.js";
import { Film } from "../../render/film.js";
import { slices } from "../cake.js";

const FIRST = { x: 30, z: -42 },
  GAG = { x: 35, z: -57 },
  STAGE = { x: 29, z: -71 },
  GLASS = { x: 21, z: -87 },
  FLUFF = ["fluff_1", "fluff_2", "fluff_3"];

export class OgsaaHunt extends Hunt {
  static id = "ogsaa";
  static name = "Også";
  static title = "Den, der ligner alle";
  static icon = "hale";
  static colour = "#ff9ad2";
  static body = { radius: 0.3, speed: 3 };
  static visit = ["ogs_22"];
  static power = { time: 24, line: "ogs_21", icon: "hale" };
  seen = { x: 29, z: -62 };
  copies = [];

  /** Somebody who looks like `id`, out of the box. */
  copy(id) {
    const c = this.g.copies.take().as(id);
    this.copies.push(c);
    return c;
  }
  drop(...list) {
    this.copies = this.copies.filter((c) => !list.includes(c));
    this.g.copies.give(...list);
  }
  *stock() {
    const { g } = this;
    if (!this.tidy) {
      this.tidy = true;
      this.later(() => {
        this.hale?.off();
        this.m.bare = false;
        this.m.shy = 0;
        this.drop(...this.copies);
        this.film?.remove();
        this.film = null;
      });
    }
    this.hale ??= yield* g.copies.tail();
    yield* g.copies.fill({ low: 2, medium: 3 }[g.engine.tier] ?? 4);
  }
  /** The tail jumps out, or in under the coat. */
  wag(on, k = 1) {
    const h = this.hale,
      was = h.show > 0.5;
    h.show = on ? 1 : 0;
    h.tail.wag = on ? k : 0.2;
    h.tail.up = 1;
    if (on && !was && h.host) this.g.audio.sfx(FLUFF, { pos: h.host.pos, gain: 0.85, rate: 1.15 });
  }

  // --- At the table ---------------------------------------------------------------------------------------------------------------
  /** One, two, three, four … and one too many. */
  *brief(T) {
    const { g, hq, kids } = this,
      { A } = T,
      r = 1.6,
      at = (h, R = r) => {
        const a = (h / 16) * Math.PI * 2;
        return [Math.sin(a) * R, 0.1 - Math.cos(a) * R, Math.atan2(-Math.sin(a), Math.cos(a))];
      };
    yield* this.stock();
    const c = this.copy("viggo"),
      V = T.put("viggo", at(14.55)),
      [x, z, yaw] = at(15.4),
      q = hq.at(x, 0, z),
      h = this.hale.on(c.a),
      m = at(0.2, 1.66),
      M = hq.at(m[0], 0, m[1]);
    c.put(q.x, q.z, yaw, q.y, "hq");
    g.muffin.place(M.x, M.z, m[2], q.y, "hq");
    h.show = h.k.x = 0;
    const mid = () => hq.at(0, 0.5, 0.1);
    for (const a of [c.a, V.actor]) a.lookAt(mid), a.feel("happy");
    // Karla counts them, and the lens goes along
    A("karla").gesture("point");
    A("karla").feel("neutral");
    T.cut([0.75, 1.12, 0.95], [0.72, 0.62, -1.4], 40, 1.25);
    T.glide([0.62, 1.0, 0.5], [-0.62, 0.6, -1.3], 3.0, 36, 1.3);
    const count = g.sched.run(T.say("ogs_b_1", { mood: "neutral", far: true, gesture: "point" }));
    yield beat(g, 3.1);
    // Both of them do exactly the same
    c.a.lookAt(V.actor), V.actor.lookAt(c.a);
    c.a.feel("surprised"), V.actor.feel("surprised");
    c.a.gesture("gasp"), V.actor.gesture("gasp");
    yield* until(() => count.done, 5);
    // Nose to nose
    T.cut([0.0, 1.2, 0.05], [-0.62, 0.7, -1.35], 35, 1.2);
    V.actor.face((V.actor.yaw = 1.0));
    c.a.face((c.a.yaw = -0.7));
    yield* T.say("ogs_b_2", { mood: "scared", gesture: "point" });
    c.a.gesture("point");
    yield* g.say("ogs_b_3", { actor: c.a, mood: "joy" });
    // … but only one of them has got a tail
    const b = [x * 1.75, z * 1.9];
    T.cut([b[0] - 0.75, 0.95, b[1] - 0.12], [x + 0.02, 0.5, z], 42, 1.15);
    c.a.lookAt(mid);
    c.a.face((c.a.yaw = yaw));
    V.actor.face((V.actor.yaw = at(14.55)[2]));
    yield beat(g, 0.4);
    this.wag(true, 1);
    yield beat(g, 1.0);
    T.look(() => c.pos);
    V.actor.lookAt(() => c.pos);
    T.cut([-0.3, 1.32, 0.35], [0.22, 0.66, -1.42], 40, 1.3);
    yield* T.say("ogs_b_4", { mood: "surprised", gesture: "point" });
    // Out of the door with it
    T.cut([0.9, 1.75, 1.6], [-1.7, 0.4, -1.75], 50, 1.2);
    c.a.feel("scared");
    c.a.gesture("gasp");
    c.body.hop(3.4);
    yield beat(g, 0.45);
    c.a.stopGestures();
    for (const [X, Z] of [[-0.95, -2.35], [-2.2, -2.45], [-3.45, -2.62]]) {
      const w = hq.at(X, 0, Z);
      yield c.body.go(w.x, w.z, { speed: 4.6, near: 0.3, timeout: beat(g, 1.4), snap: true });
    }
    g.audio.sfx("door_creak", { gain: 0.8 });
    g.copies.cloud(c.pos, { size: 0.9 });
    h.off();
    this.drop(c);
    T.cheer(["selma", "fie", "anton", "malle"]);
    yield beat(g, 0.5);
    T.put("viggo", at(14.9));
    const n = at(16.0, 1.7),
      N = hq.at(n[0], 0, n[1]);
    g.muffin.place(N.x, N.z, n[2], q.y, "hq");
    T.look(mid);
  }

  *run() {
    const { g } = this;
    yield* this.stock();
    yield* this.out({
      big: [[16, -4], [24, -14], [32, -29], [46, -37], [56, -52], [54, -70]],
      twins: [[6, -2], [-5, 5], [-13, 10], [-4, 14], [4, 20]],
      noor: [[14, -14], [20, -24], [14, -40], [5, -56], [8, -74]],
    });
    g.mood.tune = { set: "play_mos", gains: null, fade: 1.5 };
    this.hint = "ogs_1";
    yield* this.shark();
    this.g.tell("ogs_1", { prio: 2, far: true });
    yield* this.chase([[20, -21], [26, -31], [FIRST.x, FIRST.z - 3]], FIRST, 5.4);
    yield* this.twins();
    yield* this.chase([[33, -49], [GAG.x, GAG.z - 2]], GAG, 5);
    yield* this.muffins();
    yield* this.chase([[33, -64], [STAGE.x, STAGE.z - 3]], STAGE, 5.6);
    yield* this.selmas();
    yield* this.glass();
    yield* this.who();
    g.story.powers.offer("ogsaa");
  }

  // --- A tail in the grass ----------------------------------------------------------------------------------------------------------
  /** Nothing of it can be seen but the tail. */
  fin(x, z) {
    const { body: b, m, hale } = this;
    m.bare = true;
    b.solid = false;
    b.held = b.hidden = false;
    b.place(x, z, m.yaw, null, "island");
    b.wasNear = undefined;
    m.shown = true;
    hale.on(m, { joint: "body", at: [0, 0.02, -0.02], size: 1.45 });
    hale.show = 1;
    hale.tail.up = 1;
    hale.tail.wag = 0.8;
  }
  /** The first anybody sees of it goes through the grass like the fin of a shark. */
  *shark() {
    const { g, body: b, hale } = this,
      c = { x: 17.5, z: -15.5 },
      at = this.from(c, yawTo(c, g.player.pos)),
      e = at(-1.05, 2.25),
      y = (q) => g.world.ground.heightAt(q.x, q.z);
    yield* g.scene(
      (function* () {
        this.fin(c.x, c.z);
        hale.show = hale.k.x = 0;
        g.cam.cut(g.cam.back([e.x, Math.max(y(e) + 0.5, y(c) + 0.9), e.z], [c.x, y(c) + 0.42, c.z], 1.2), [c.x, y(c) + 0.42, c.z], 38);
        const mine = g.cam.shot;
        g.audio.sfx("bush_rustle_1", { pos: b.pos, gain: 0.8 });
        yield beat(g, 0.55);
        hale.show = 1;
        g.audio.sfx(FLUFF, { pos: b.pos, gain: 0.9, rate: 1.15 });
        g.fx.burst(b.pos, 12, { y: 0.4, tile: TILE.leaf, colors: ["#7fbf4a", "#a5d65a"], size: 0.12, add: 0, up: 1.6, speed: 1.1, g: 5, life: 0.8 });
        yield beat(g, 0.9);
        g.audio.sfx("mos_giggle_2", { pos: b.pos, rate: 1.3, gain: 0.7 });
        b.go(21, -24, { speed: 4.6, near: 0.4, timeout: 3, snap: false });
        yield* over(beat(g, 1.25), (k) => g.cam.shot === mine && mine.look.lerp(v3(b.pos.x, b.pos.y + 0.5, b.pos.z), 0.2 * k));
      }).call(this),
    );
  }
  unfin() {
    const { body: b, m } = this;
    b.brain = null;
    b.stop();
    this.hale.off();
    m.shown = false;
    m.bare = false;
    b.space = "none";
  }
  /** It runs ahead, never too far, and waves when nobody comes. */
  *chase(way, end, near) {
    const { g, body: b, m, hale } = this,
      p = g.player;
    let i = 0,
      t = 0,
      turn = 0,
      rustle = 0;
    b.brain = (q, dt) => {
      t += dt;
      const d = b.dist(p.pos),
        [x, z] = way[Math.min(i, way.length - 1)];
      hale.tail.wag = damp(hale.tail.wag, d > 9 ? 1 : 0.45, 3, dt);
      if (b.dist({ x, z }) < 1.1 && i < way.length) i++;
      if (i >= way.length || d > 12.5) {
        if (b.target) b.stop();
        m.facePoint(p.pos);
        return;
      }
      const run = clamp(p.speed * 1.08 + (7.5 - d) * 0.9, 2.8, 9.2);
      if ((turn -= dt) < 0) {
        // Like a snake in the grass
        const w = yawTo(b.pos, { x, z }),
          s = Math.sin(t * 3.4) * 1.5;
        turn = 0.2;
        b.go(x * 0.5 + b.pos.x * 0.5 + Math.cos(w) * s, z * 0.5 + b.pos.z * 0.5 - Math.sin(w) * s, { speed: run, near: 0.2, timeout: 0.6, snap: false });
      }
      if ((rustle -= dt) < 0) {
        rustle = 0.34;
        g.audio.sfx(["bush_rustle_1", "bush_rustle_2", "bush_rustle_3"], { pos: b.pos, gain: 0.35, rate: 1.3 });
        g.fx.burst(b.pos, 3, { y: 0.25, tile: TILE.leaf, colors: ["#7fbf4a", "#a5d65a"], size: 0.1, add: 0, up: 1.2, speed: 0.8, g: 5, life: 0.7 });
      }
    };
    g.setGoal({ icon: "hale", ...end });
    want(g, { pos: end, r: near * 0.55, space: "island" });
    yield () => g.space.id === "island" && flat(p.pos, end) < near;
    want(g, null);
    g.setGoal(null);
    this.unfin();
  }
  /** A place seen by the child: `k` metres to the right of `c`, `d` metres towards the child. */
  from(c, w) {
    const s = Math.sin(w),
      o = Math.cos(w);
    return (k, d = 0) => ({ x: c.x + o * k + s * d, z: c.z - s * k + o * d });
  }
  /** Whoever came along stands at the sides and watches. */
  audience(c, w, but = [], r = 4.3, first = 1.18, step = 0.3) {
    const { hq, kids, team } = this,
      ids = team.ids.filter((id) => !but.includes(id));
    this.crew ??= [...team.list];
    team.leave();
    ids.forEach((id, i) => {
      const b = kids[id],
        side = i % 2 ? 1 : -1,
        a = w + side * (first + (i >> 1) * step),
        x = c.x + Math.sin(a) * r,
        z = c.z + Math.cos(a) * r;
      hq.stand(b);
      b.busy = true;
      b.solid = false;
      b.place(x, z, yawTo({ x, z }, c), null, "island");
      b.actor.lookAt(null);
      b.actor.feel("happy");
    });
    this.crowd = ids;
  }
  /** … and comes along again. */
  again() {
    const { team, kids } = this;
    for (const id of this.crowd ?? []) kids[id].actor.lookAt(null);
    for (const b of this.crew ?? []) b.busy = false;
    team.join(...(this.crew ?? []));
    team.trail = [];
    this.crew = this.crowd = null;
  }
  /** "Oh no. The tail." Every single time. */
  *oh(c, { away = true, yaw = 0.5 } = {}) {
    const { g, hale } = this,
      a = c.a,
      tip = () => v3().setFromMatrixPosition(hale.puppet.j.tail6.matrixWorld);
    // Muffin takes a step back: nobody must stand in front of that tail
    const M = g.muffin,
      s = this.from(c.pos, a.yaw)(-1.15, 0.8);
    if (M.on && away) {
      M.mode = "scene";
      M.place(s.x, s.z, yawTo(s, c.pos), null, "island");
      M.actor.lookAt(a);
    }
    this.wag(true, 0.12);
    a.stopGestures();
    a.feel("happy");
    a.lookAt(() => g.engine.camera.position);
    g.cam.close(a, { yaw, dist: away ? 1.0 : 1.2, fov: 34 });
    this.makeWay(away ? 0.8 : 1.2);
    yield beat(g, 0.55);
    a.lookAt(tip);
    a.feel("surprised");
    g.audio.sfx("ribbon_pull", { pos: c.pos, gain: 0.7, rate: 1.25 });
    yield beat(g, 0.75);
    a.lookAt(() => g.engine.camera.position);
    yield* g.say("ogs_8", { actor: a, mood: "scared", gesture: "shrug" });
    if (!away) return;
    M.actor.lookAt(null);
    M.mode = "follow";
    const { x, z } = c.pos;
    g.copies.cloud(c.pos);
    hale.off();
    this.drop(c);
    this.fin(x, z);
    this.hale.tail.wag = 1;
    g.audio.sfx(["mos_giggle_1", "mos_giggle_3"], { pos: { x, y: g.player.pos.y, z }, rate: 1.25, gain: 0.8 });
  }

  // --- Two Viggos ---------------------------------------------------------------------------------------------------------------------
  *twins() {
    const { g, kids, hq } = this,
      p = g.player,
      V = kids.viggo,
      w = yawTo(FIRST, p.pos),
      side = Math.random() < 0.5 ? 1 : -1,
      at = this.from(FIRST, w),
      c = this.copy("viggo"),
      a = c.a,
      v = V.actor;
    yield* g.scene(
      (function* () {
        this.audience(FIRST, w, ["viggo"]);
        hq.stand(V);
        V.busy = true;
        V.solid = false;
        V.hidden = false;
        V.wasNear = undefined;
        v.shown = true;
        this.hale.on(a);
        this.hale.show = this.hale.k.x = 0;
        // Back to back, and none of them looks where they are going
        const step = (b, sg, k) => {
          const q = at(sg * k);
          b.pos.set(q.x, g.space.floor(q.x, q.z, 999), q.z);
        };
        for (const [b, sg] of [[V, side], [c.body, -side]]) {
          const q = at(sg * 2.7);
          b.place(q.x, q.z, w + sg * Math.PI * 0.5, null, "island");
          b.held = true;
        }
        a.shown = true;
        for (const q of [v, a]) q.feel("neutral"), q.lookAt(null), q.gesture("think");
        const y = V.pos.y,
          eye = (k, d, fov) => {
            const e = at(k, d);
            g.cam.cut(g.cam.back([e.x, y + 0.45 + d * 0.16, e.z], [FIRST.x, y + 0.52, FIRST.z], 1.4), [FIRST.x, y + 0.52, FIRST.z], fov);
          };
        eye(0.5, 4.2, 40);
        p.yaw = yawTo(p.pos, FIRST);
        g.hero.lookAt(() => v3(FIRST.x, y + 0.6, FIRST.z));
        yield* over(beat(g, 1.7), (k) => (step(V, side, lerp(2.7, 0.2, k)), step(c.body, -side, lerp(2.7, 0.2, k))), ease.linear);
        g.audio.sfx("bounce_2", { pos: V.pos, gain: 0.7 });
        for (const b of [V, c.body]) {
          b.held = false;
          b.actor.stopGestures();
          b.actor.feel("surprised");
          b.hop(4.2);
          b.actor.gesture("gasp");
          g.fx.emote(b.actor, TILE.bang, { color: "#ffd23c", y: 1.05 });
        }
        yield beat(g, 0.5);
        eye(0.3, 3.0, 36);
        v.face(w - side * 1.5), a.face(w + side * 1.5);
        v.lookAt(a), a.lookAt(v);
        const apart = g.cam.portrait ? 0.46 : 0.72, // an upright phone is narrow
          P = [at(side * apart), at(-side * apart)];
        V.go(P[0].x, P[0].z, { speed: 2, near: 0.1, face: w - side * 1.5, timeout: 0.8 });
        c.body.go(P[1].x, P[1].z, { speed: 2, near: 0.1, face: w + side * 1.5, timeout: 0.8 });
        yield beat(g, 0.75);
        // What one does the other does as well
        for (const [name, s] of [["wave", 1.15], ["shrug", 1.0]]) v.gesture(name), a.gesture(name), yield beat(g, s);
        v.face(w), a.face(w);
        v.lookAt(() => p.pos), a.lookAt(() => p.pos);
        yield* g.say("ogs_2", { actor: v, mood: "scared", gesture: "talk1" });
        a.gesture("talk1");
        yield* g.say("ogs_3", { actor: a, mood: "joy" });
        // For a moment there is something behind it
        this.wag(true, 1);
        g.hero.feel("surprised");
        yield beat(g, 0.75);
        this.wag(false);
        a.gesture("whistle");
        yield beat(g, 0.5);
      }).call(this),
    );
    // Who is who? It always turns its face to whoever looks, and the real one does not mind
    let t = 0,
      show = 0;
    const off = this.every((dt) => {
        if (g.cutscene) return;
        t += dt;
        const want = yawTo(c.pos, p.pos),
          d = wrapAngle(want - a.yaw);
        a.yaw += clamp(d, -2.5 * dt, 2.5 * dt);
        const back = Math.abs(wrapAngle(yawTo(c.pos, g.engine.camera.position) - a.yaw)) > 1.75;
        show -= dt;
        if (show < -(t > 14 ? 1.6 : 3.2)) show = 0.65;
        const on = back || show > 0;
        if (on !== this.hale.show > 0.5) this.wag(on, 0.9);
      }),
      got = yield* this.point([{ b: V }, { b: c.body, me: true }], function* (q) {
        // That was Viggo
        v.gesture("no");
        yield* g.say("ogs_2", { actor: v, mood: "sad", gesture: "no" });
      });
    void got;
    this.off.splice(this.off.indexOf(off), 1);
    off();
    yield* g.scene(
      (function* () {
        yield* this.oh(c);
        this.each((q) => (q.feel("joy"), q.gesture("laugh")), [...(this.crowd ?? []), "viggo"]);
        this.look("viggo", { yaw: -0.3, fov: 40 });
        yield beat(g, 1.1);
        V.busy = false;
        this.again();
      }).call(this),
    );
  }
  /** Walk up to somebody and say "You!". Until it is the right one. */
  *point(list, wrong) {
    const { g } = this,
      p = g.player;
    let hit = null;
    const off = list.map((q) => g.act({ space: "island", pos: () => q.b.pos, r: 1.35, prio: 3, h: 1.25, icon: "hand", label: "Dig!", when: () => !hit && !q.gone && !g.cutscene, run: () => (hit = q) }));
    this.list = list;
    try {
      for (;;) {
        const me = list.find((q) => q.me);
        want(g, { pos: me.b.pos, press: "act", r: 1.05, space: "island" });
        let t = 0;
        yield (dt) => ((t += dt), hit || (g.fast && t > 5 && flat(p.pos, me.b.pos) < 2 && (hit = me)));
        want(g, null);
        const q = hit;
        g.hero.gesture("point");
        p.yaw = yawTo(p.pos, q.b.pos);
        yield beat(g, 0.35);
        if (q.me) return q;
        yield* wrong.call(this, q);
        hit = null;
      }
    } finally {
      for (const f of off) f();
      want(g, null);
    }
  }

  // --- Two Muffins ----------------------------------------------------------------------------------------------------------------------
  /** Even Muffin has got a double. But there is one thing one cannot do like the others: stand on one's own head. */
  *muffins() {
    const { g, m: me, body: b } = this,
      p = g.player,
      M = g.muffin;
    if (!M.on) return;
    let N = this.twin;
    if (!N) {
      g.bring("muffin2", { model: "muffin", actor: { shadow: g.engine.q.shadows }, space: "none", solid: false }).then((q) => (N = this.twin = q));
      yield () => N;
      N.actor.shown = false;
      this.later(() => N.remove());
    }
    const n = N.actor,
      o = M.actor;
    yield* g.scene(
      (function* () {
        const w = p.yaw,
          at = this.from(p.pos, w),
          y = p.pos.y;
        M.mode = "scene";
        this.audience(p.pos, w + Math.PI, [], 3.0);
        n.scaleNow = M.size ?? 0.8;
        n.glow = 1;
        const apart = g.cam.portrait ? 0.62 : 0.85,
          L = at(apart, 0.35),
          R = at(-apart, 0.35);
        M.place(L.x, L.z, w, null, "island");
        this.hale.on(n, { joint: "body", at: [0, -0.05, -0.16], size: 0.85 });
        this.hale.show = this.hale.k.x = 0;
        const eye = at(0.1, 3.6),
          far = at(-3.2, -0.5);
        N.place(far.x, far.z, w + 1.5, null, "island");
        N.wasNear = undefined;
        n.shown = true;
        g.cam.cut(g.cam.back([eye.x, y + 0.75, eye.z], [p.pos.x, y + 0.42, p.pos.z], 1.3), [p.pos.x, y + 0.42, p.pos.z], 42);
        g.hero.lookAt(o);
        o.lookAt(() => p.pos);
        o.gesture("wave");
        yield N.go(R.x, R.z, { speed: 4.2, near: 0.12, face: w, timeout: beat(g, 1.6) });
        // To the right a muffin. To the left a muffin
        g.hero.lookAt(n);
        g.hero.feel("surprised");
        yield beat(g, 0.5);
        g.hero.lookAt(o);
        yield beat(g, 0.4);
        g.hero.lookAt(n);
        o.lookAt(n), n.lookAt(o);
        o.feel("surprised");
        g.fx.emote(o, TILE.what, { color: "#ffd23c", y: 0.85 });
        g.audio.sfx("muffin_chirp_3", { pos: M.pos });
        yield beat(g, 0.55);
        yield* g.say("ogs_6", { actor: n, mood: "joy" });
        M.actor.face(w - 1.5), n.face(w + 1.5);
        o.feel("angry");
        for (let i = 0; i < 3; i++) {
          M.hop(3.4 + i * 0.6), N.hop(3.4 + i * 0.6);
          g.audio.sfx("muffin_chirp_1", { pos: M.pos, rate: 1 + i * 0.08 });
          yield beat(g, 0.5);
        }
        // Hop: on top of it
        const s = M.pos.clone(),
          top = () => N.pos.y + 0.98 * n.scaleNow;
        M.held = true;
        o.gesture("jump");
        g.audio.sfx(["jump_1", "jump_2"], { pos: M.pos, rate: 1.3 });
        yield* over(beat(g, 0.5), (k) => M.pos.set(lerp(s.x, N.pos.x, k), lerp(s.y, top(), k) + Math.sin(k * Math.PI) * 0.7, lerp(s.z, N.pos.z, k)));
        o.feel("joy");
        n.feel("surprised");
        n.squash?.kick(-3);
        n.lookAt(null);
        g.audio.sfx("squish_1", { pos: N.pos });
        yield beat(g, 0.55);
        this.wag(true, 1);
        o.lookAt(() => N.pos);
        yield beat(g, 0.8);
        g.copies.cloud(N.pos, { size: 0.9, y: 0.35 });
        this.hale.off();
        n.shown = false;
        N.space = "none";
        this.fin(N.pos.x, N.pos.z);
        b.go(N.pos.x - Math.sin(w) * 6, N.pos.z - Math.cos(w) * 6, { speed: 5, timeout: 2, snap: false });
        // … and nobody is under it any more
        const h = M.pos.y,
          f = g.space.floor(M.pos.x, M.pos.z, M.pos.y);
        yield* over(beat(g, 0.26), (k) => (M.pos.y = lerp(h, f, k * k)));
        M.held = false;
        o.squash?.kick(-5);
        o.feel("surprised");
        g.audio.sfx("land_soft_1", { pos: M.pos });
        g.fx.dust(M.pos, 6, "grass");
        g.hero.lookAt(o);
        g.hero.feel("joy");
        g.hero.gesture("laugh");
        this.each((q) => (q.feel("joy"), q.gesture("laugh")), this.crowd ?? []);
        yield beat(g, 1.2);
        this.again();
        g.hero.lookAt(null);
        o.lookAt(null);
        M.mode = "follow";
      }).call(this),
    );
    void me;
  }

  // --- Five Selmas --------------------------------------------------------------------------------------------------------------------------
  /** They run round each other like the cups of a conjurer, and under one of them there is a tail. */
  *selmas() {
    const { g, kids, hq } = this,
      p = g.player,
      S = kids.selma,
      n = g.cam.portrait ? 1 : ({ low: 1, medium: 2 }[g.engine.tier] ?? 3);
    yield* g.copies.fill(n + 1);
    const w = yawTo(STAGE, p.pos),
      at = this.from(STAGE, w),
      c = this.copy("selma"),
      real = { b: S },
      me = { b: c.body, c, me: true },
      echoes = Array.from({ length: n }, () => this.copy("selma")).map((e) => ({ b: e.body, c: e })),
      others = [me, ...echoes].sort(() => Math.random() - 0.5),
      half = others.length >> 1,
      row = (this.row = [...others.slice(0, half), real, ...others.slice(half)]),
      gap = g.cam.portrait ? 0.8 : 1.04,
      slot = (this.slot = (i) => at((i - (row.length - 1) / 2) * gap, Math.abs(i - (row.length - 1) / 2) * 0.28)),
      wide = (seconds = 0) => {
        const e = at(0.5, 5.0),
          y = p.pos.y;
        g.cam.cut(g.cam.back([e.x, y + 1.4, e.z], [STAGE.x, y + 0.45, STAGE.z], 1.3), [STAGE.x, y + 0.45, STAGE.z], 40, seconds);
      };
    yield* g.scene(
      (function* () {
        this.audience(STAGE, w, ["selma"], 5.2);
        hq.stand(S);
        S.busy = true;
        S.solid = S.hidden = false;
        S.wasNear = undefined;
        const o = at(0);
        S.place(o.x, o.z, w, null, "island");
        S.actor.shown = true;
        S.actor.feel("happy");
        S.actor.lookAt(() => p.pos);
        S.actor.gesture("wave");
        p.yaw = w + Math.PI;
        wide();
        this.hale.on(c.a);
        this.hale.show = this.hale.k.x = 0;
        yield beat(g, 0.7);
        // Like a chain of paper dolls
        const line = row.map((q, i) => ({ q, i })).filter(({ q }) => q !== real);
        line.sort((a, b) => Math.abs(a.i - half) - Math.abs(b.i - half));
        for (const { q, i } of line) {
          const to = slot(i);
          q.c.put(o.x, o.z, w, null, "island");
          q.b.held = true;
          q.c.a.feel("happy");
          q.c.a.lookAt(() => p.pos);
          g.sched.run(over(beat(g, 0.32), (k) => this.stand(q.b, lerp(o.x, to.x, k), lerp(o.z, to.z, k)), ease.out));
          g.copies.cloud(to, { size: 0.7 });
          S.actor.lookAt(q.c.a);
          S.actor.feel("surprised");
          yield beat(g, 0.36);
        }
        S.actor.gesture("gasp");
        yield beat(g, 0.6);
        const near = row[half - 1] ?? row[half + 1];
        S.actor.lookAt(near.c.a);
        S.actor.gesture("point");
        yield* g.say("ogs_4", { actor: S.actor, mood: "angry" });
        c.a.gesture("cheer");
        yield* g.say("ogs_5", { actor: c.a, mood: "joy" });
        for (const q of echoes) q.c.a.gesture(pick(["cheer", "wave", "point"])), q.c.a.feel("joy");
        yield beat(g, 0.8);
        // Look closely now
        this.wag(true, 1);
        yield beat(g, 1.0);
        this.wag(false);
        yield beat(g, 0.35);
        yield* this.shuffle(4);
      }).call(this),
    );
    let t = 0,
      show = 0;
    const off = this.every((dt) => {
      if (g.cutscene || this.found) return;
      t += dt;
      show -= dt;
      // Whoever only stands and looks gets some help
      if (t > 4.5 && show < -(t > 16 ? 1.3 : 2.8)) show = 0.6;
      const on = show > 0 || row.length < 2;
      if (on !== this.hale.show > 0.5) this.wag(on, 0.9);
    });
    this.found = false;
    yield* this.point(row, function* (q) {
      const k = row.indexOf(q);
      t = show = 0;
      q.gone = true;
      if (q === real) {
        S.actor.gesture("laugh");
        S.actor.feel("joy");
        yield* g.say("ogs_4", { actor: S.actor, mood: "joy", gesture: "talk1" });
        const e = at(3.4, 2.6);
        S.go(e.x, e.z, { speed: 4, near: 0.2, face: yawTo(e, STAGE), timeout: 2 });
        S.actor.lookAt(null);
      } else yield* this.pop(q);
      row.splice(k, 1);
      if (row.length > 1)
        yield* g.scene(
          (function* () {
            wide(beat(g, 0.6));
            for (let i = 0; i < row.length; i++) g.sched.run(this.shift(row[i], slot(i)));
            yield beat(g, 0.55);
            yield* this.shuffle(2);
          }).call(this),
        );
    });
    this.found = true;
    off();
    this.off.splice(this.off.indexOf(off), 1);
    yield* g.scene(
      (function* () {
        wide();
        for (const q of [...row]) if (q.c && !q.me) yield* this.pop(q, 0.12);
        c.body.held = false;
        yield* this.oh(c);
        S.busy = false;
        this.each((a) => (a.feel("joy"), a.gesture("cheer")), [...(this.crowd ?? []), "selma"]);
        this.film = new Film(g, { ...GLASS, yaw: yawTo(GLASS, STAGE) });
        g.copies.cloud({ x: GLASS.x, y: this.film.group.position.y, z: GLASS.z }, { size: 2.2, sound: false });
        // It has left something standing out there
        const y = p.pos.y,
          e = this.from(STAGE, yawTo(STAGE, GLASS))(-1.2, 3);
        g.cam.cut(g.cam.back([e.x, y + 1.6, e.z], [GLASS.x, y + 1.2, GLASS.z], 1.1), [GLASS.x, y + 1.2, GLASS.z], 34);
        g.audio.sfx("stardust_3", { gain: 0.8 });
        yield beat(g, 1.7);
        this.again();
      }).call(this),
    );
  }
  stand(b, x, z) {
    b.pos.set(x, this.g.space.floor(x, z, 999), z);
  }
  /** Over to another place, on foot. */
  *shift(q, to) {
    const { g } = this,
      a = { x: q.b.pos.x, z: q.b.pos.z };
    q.b.held = true;
    yield* over(beat(g, 0.45), (k) => this.stand(q.b, lerp(a.x, to.x, k), lerp(a.z, to.z, k)), ease.inOut);
  }
  /** Two of them change places, in half a circle round each other. */
  *swap(i, j, s) {
    const { g, row, slot } = this,
      A = row[i],
      B = row[j],
      a = slot(i),
      b = slot(j),
      w = yawTo(STAGE, g.player.pos),
      f = { x: Math.sin(w), z: Math.cos(w) },
      back = [A, B].map((q) => q.b.actor.yaw),
      wide = 0.55 + 0.16 * Math.abs(i - j);
    for (const q of [A, B]) q.b.held = true, q.b.actor.stopGestures();
    row[i] = B;
    row[j] = A;
    g.audio.sfx(["brush_swing_1", "brush_swing_2", "brush_swing_3"], { pos: a, gain: 0.55, rate: 1.25 });
    yield* over(
      beat(g, s),
      (k) => {
        const u = Math.PI * k,
          m = (1 - Math.cos(u)) / 2;
        for (const [q, from, to, sg] of [[A, a, b, 1], [B, b, a, -1]]) {
          const off = Math.sin(u) * wide * sg,
            x = lerp(from.x, to.x, m) + f.x * off,
            z = lerp(from.z, to.z, m) + f.z * off;
          if (k > 0.02 && k < 0.92) q.b.actor.yaw = Math.atan2(x - q.b.pos.x, z - q.b.pos.z);
          this.stand(q.b, x, z);
        }
      },
      ease.linear,
    );
    [A, B].forEach((q, n) => q.b.actor.face(back[n]));
  }
  *shuffle(n) {
    const { g, row } = this;
    let last = "",
      s = 0.74;
    for (let k = 0; k < n && row.length > 1; k++) {
      const me = row.findIndex((q) => q.me);
      let i, j, key;
      do {
        i = k % 2 ? Math.floor(Math.random() * row.length) : me;
        j = Math.floor(Math.random() * row.length);
        key = [i, j].sort().join();
      } while (i === j || (key === last && row.length > 2));
      last = key;
      // It flutters when it runs, for those who look closely
      const seen = k === 2 && (i === me || j === me);
      if (seen) this.wag(true, 1);
      yield* this.swap(i, j, s + 0.1 * Math.abs(i - j));
      if (seen) this.wag(false);
      s *= 0.93;
    }
    yield beat(g, 0.25);
  }
  /** An echo: it swells, and then there are only bubbles left. */
  *pop(q, s = 0.24) {
    const { g } = this,
      a = q.c.a,
      k0 = a.scaleNow;
    a.feel("surprised");
    a.gesture("gasp");
    yield* over(beat(g, s), (k) => (a.scaleNow = k0 * (1 + 0.32 * k)));
    g.fx.burst(q.b.pos, 22, { y: 0.55, tile: TILE.bubble, colors: COLOURS, size: 0.2, speed: 1.7, up: 1.1, g: -0.5, life: 1.3, spread: 0.3 });
    g.fx.confetti(q.b.pos, 24, 0.8, 1);
    g.audio.sfx(["echo_pop_1", "echo_pop_2", "echo_pop_3"], { pos: q.b.pos, gain: 0.9 });
    this.drop(q.c);
  }

  // --- In the looking glass ---------------------------------------------------------------------------------------------------------------
  /** Where somebody is in the looking glass, and how they are turned there. */
  mirrored(q) {
    const w = this.glassYaw,
      nx = Math.sin(w),
      nz = Math.cos(w),
      d = (q.x - GLASS.x) * nx + (q.z - GLASS.z) * nz;
    return { x: q.x - 2 * d * nx, z: q.z - 2 * d * nz, d };
  }
  /** Everything the child does, at the same moment. */
  reflect() {
    const { g, twin2: c } = this,
      p = g.player,
      h = g.hero,
      a = c.a,
      q = this.mirrored(p.pos),
      y = g.space.floor(q.x, q.z, 999),
      up = Math.max(0, p.pos.y - g.space.floor(p.pos.x, p.pos.z, p.pos.y + 0.1));
    c.body.held = true;
    c.body.grounded = p.grounded;
    c.pos.set(q.x, y + (p.grounded ? 0 : up), q.z);
    const w = this.glassYaw,
      s = Math.sin(p.yaw),
      o = Math.cos(p.yaw),
      d = s * Math.sin(w) + o * Math.cos(w);
    a.yawGoal = null;
    a.yaw = Math.atan2(s - 2 * d * Math.sin(w), o - 2 * d * Math.cos(w));
    a.phase = h.phase + Math.PI;
    for (const m of h.active)
      if (!m.out && this.mimic !== m && m.t < 0.4) (this.mimic = m), a.gesture(m.name, { speed: m.speed, hold: m.hold });
  }
  act(dt) {
    if (this.mirror) this.reflect(dt);
  }
  *glass() {
    const { g, hale } = this,
      p = g.player,
      h = g.hero,
      M = g.muffin,
      w = (this.glassYaw = yawTo(GLASS, STAGE)),
      at = this.from(GLASS, w),
      out = at(0, 5.4),
      mid = () => v3(GLASS.x, this.film.group.position.y, GLASS.z);
    // Nobody walks through it as long as there is something in it
    const wall = [-1.3, -0.9, -0.45, 0, 0.45, 0.9, 1.3].map((k) => ({ ...at(k), r: 0.26, y0: -99, y1: 99 }));
    for (const q of wall) g.space.solids?.add?.(q);
    const open = this.later(() => wall.splice(0).forEach((q) => g.spaces.island.solids.remove(q)));
    const far = at(0, -5);
    yield* this.chase([[at(1.6, 1).x, at(1.6, 1).z], [far.x, far.z]], out, 1.6);
    const c = (this.twin2 = this.copy("hero")),
      a = c.a;
    c.put(at(0, -5.4).x, at(0, -5.4).z, w, null, "island");
    hale.on(a);
    hale.show = hale.k.x = 0;
    this.mirror = true;
    g.brush.away = true;
    this.later(() => ((this.mirror = false), (g.brush.away = false)));
    const over_ = (k, d, up, look = 0.72) => {
      const e = at(k, d),
        y = p.pos.y;
      g.cam.cut(g.cam.back([e.x, y + up, e.z], [GLASS.x, y + look, GLASS.z], 1.2), [GLASS.x, y + look, GLASS.z], 42);
    };
    yield* g.scene(
      (function* () {
        this.audience(GLASS, w, [], 5.0, 0.78, 0.22);
        const s = at(0, 1.55);
        p.place(s.x, s.z, w + Math.PI);
        M.mode = "scene";
        const mu = at(-1.15, 1.75);
        M.place(mu.x, mu.z, w + Math.PI + 0.3, null, "island");
        M.actor.lookAt(mid);
        over_(1.2, 4.0, 1.25);
        g.mood.tune = { set: "explore_pencil", gains: null, fade: 1.5 };
        yield beat(g, 0.7);
        // It waves when one waves
        h.feel("happy");
        a.feel("happy");
        h.gesture("wave");
        yield beat(g, 1.7);
        h.gesture("think");
        yield beat(g, 1.1);
        // … but is that my tail?
        this.wag(true, 0.8);
        yield beat(g, 0.8);
        h.feel("surprised");
        const y0 = p.yaw;
        g.audio.sfx("cloth_flap", { pos: p.pos, gain: 0.4 });
        yield* over(beat(g, 0.55), (k) => (p.yaw = y0 + Math.PI * 0.82 * k), ease.inOut);
        yield beat(g, 0.75);
        yield* over(beat(g, 0.5), (k) => (p.yaw = y0 + Math.PI * 0.82 * (1 - k)), ease.inOut);
        yield beat(g, 0.35);
      }).call(this),
    );
    // Touch it
    let done = false;
    const off = g.act({ space: "island", pos: mid, r: 1.75, prio: 3, h: 1.0, icon: "hand", label: "Prik", when: () => !done && !g.cutscene, run: () => (done = true) });
    this.later(off);
    g.setGoal({ icon: "hand", ...at(0, 0.9) });
    want(g, { pos: at(0, 1.0), press: "act", r: 0.45, space: "island" });
    yield () => done;
    want(g, null);
    g.setGoal(null);
    off();
    yield* g.scene(
      (function* () {
        const s = at(clamp((p.pos.x - GLASS.x) * Math.cos(w) - (p.pos.z - GLASS.z) * Math.sin(w), -0.7, 0.7), 0.62),
          tip = v3(s.x - Math.sin(w) * 0.6, p.pos.y + 0.66, s.z - Math.cos(w) * 0.6);
        p.place(s.x, s.z, w + Math.PI);
        const e = at(3.0, 0.9),
          y = p.pos.y;
        g.cam.cut(g.cam.back([e.x, y + 0.95, e.z], [GLASS.x, y + 0.62, GLASS.z], 1.35), [GLASS.x, y + 0.62, GLASS.z], 40);
        h.hand("R", () => tip);
        a.hand("L", () => tip);
        yield beat(g, 0.4);
        this.film.touch(tip);
        g.audio.sfx("bubble_wobble", { pos: tip, gain: 0.9 });
        yield beat(g, 0.75);
        this.film.burst(tip);
        g.audio.sfx("film_burst", { pos: tip });
        g.fx.burst(tip, 46, { y: 0, tile: [TILE.drop, TILE.bubble], colors: [...COLOURS, "#ffffff"], size: 0.11, speed: 2.4, up: 0.8, g: 5, life: 0.9, spread: 1.2 });
        h.hand("R", null);
        a.hand("L", null);
        open();
        this.off.splice(this.off.indexOf(open), 1);
        h.feel("surprised");
        a.feel("surprised");
        h.gesture("gasp");
        yield beat(g, 0.9);
        this.mirror = false;
        this.film.fold();
        g.audio.sfx("whisk_2", { pos: tip, gain: 0.5, rate: 0.8 });
        a.feel("joy");
        a.lookAt(() => p.pos);
        h.lookAt(a);
        g.cam.two(h, a, { side: 1, dist: 0.95, fov: 36, onto: 0.62 });
        yield* g.say("ogs_7", { actor: a, mood: "joy", gesture: "cheer" });
      }).call(this),
    );
    yield* this.lure(c, at);
  }
  /** We catch monsters with cake. But it only goes where the child goes, on the other side. */
  *lure(c, at) {
    const { g } = this,
      p = g.player,
      M = g.muffin,
      a = c.a,
      sg = Math.random() < 0.5 ? 1 : -1,
      cake = slices(8);
    let spot = at(sg * 2.5, -2.3),
      hopping = null;
    cake.scale.setScalar(0.5);
    g.root.add(cake);
    this.later(() => cake.removeFromParent());
    const top = () => (M.on ? v3(M.pos.x, M.pos.y + 0.86 * (M.size ?? 0.8), M.pos.z) : v3(spot.x, g.space.floor(spot.x, spot.z, 999), spot.z)),
      ride = this.every(() => cake.position.copy(top()));
    M.mode = "scene";
    M.actor.feel("joy");
    this.mirror = true;
    a.lookAt(null);
    g.hero.lookAt(null);
    if (M.on) M.go(spot.x, spot.z, { speed: 4.4, near: 0.15, face: this.glassYaw, timeout: 4 });
    M.actor.lookAt(() => c.pos);
    g.setGoal({ icon: "cake", ...spot });
    const aim = () => {
      const q = this.mirrored(spot);
      want(g, { pos: { x: q.x, z: q.z }, r: 0.35, space: "island" });
      return q;
    };
    let q = aim(),
      t = 0,
      blink = 0;
    yield (dt) => {
      if (g.cutscene || g.space.id !== "island") return false;
      t += dt;
      // Whoever takes the direct way to the cake finds that Muffin has understood the trick first
      if (!hopping && flat(p.pos, spot) < 1.15) {
        spot = this.mirrored(spot);
        q = aim();
        g.setGoal({ icon: "cake", ...spot });
        hopping = g.sched.run(this.leap(spot)).onEnd(() => (hopping = null));
      }
      // The place where one has to stand glows
      if (t > 7 && (blink -= dt) < 0) (blink = 1.3), g.fx.ring({ x: q.x, y: g.space.floor(q.x, q.z, 999) + 0.05, z: q.z }, "#ffd23c", 1.5, 0.1, 1.1);
      return !hopping && flat(c.pos, spot) < 0.95;
    };
    want(g, null);
    g.setGoal(null);
    this.mirror = false;
    yield* g.scene(
      (function* () {
        const w = yawTo(c.pos, spot);
        c.body.held = false;
        a.face(w);
        a.lookAt(() => cake.position);
        a.feel("love");
        this.wag(true, 1);
        g.cam.close(a, { yaw: 1.12, dist: 1.25, fov: 38 });
        this.makeWay(1.2);
        g.audio.sfx("sniff", { pos: c.pos });
        yield beat(g, 0.7);
        // The child waves, and it forgets to wave
        a.gesture("hands");
        g.audio.sfx(FLUFF, { pos: c.pos, gain: 0.7, rate: 1.3 });
        yield beat(g, 1.1);
        g.hero.lookAt(a);
        g.hero.feel("joy");
        g.hero.gesture("laugh");
        this.each((k) => (k.feel("joy"), k.gesture("laugh")), this.crowd ?? []);
        yield beat(g, 0.5);
        yield* this.oh(c, { away: false, yaw: 1.12 });
        // It tries everybody it knows
        const e = a.yaw + 1.12,
          k = g.cam.portrait ? 3.3 : 2.5;
        g.cam.cut([c.pos.x + Math.sin(e) * k, c.pos.y + 0.8, c.pos.z + Math.cos(e) * k], [c.pos.x, c.pos.y + 0.5, c.pos.z], 38);
        a.gesture("cower", { hold: true });
        a.lookAt(null);
        yield* this.flicker(c);
        const { x, z } = c.pos;
        g.copies.cloud(c.pos, { size: 1.5 });
        this.hale.off();
        this.drop(c);
        this.twin2 = null;
        const { m, body: b } = this;
        m.bare = false;
        b.held = b.hidden = b.solid = false;
        const w2 = yawTo({ x, z }, p.pos),
          f = w2 + (Math.sin(yawTo({ x, z }, spot) - w2) > 0 ? -0.45 : 0.45),
          q = g.cam.portrait ? 2.7 : 2.05;
        b.place(x, z, w2, null, "island");
        b.wasNear = undefined;
        g.cam.cut([x + Math.sin(f) * q, b.pos.y + 0.72, z + Math.cos(f) * q], [x, b.pos.y + 0.38, z], 36);
        m.shown = true;
        m.shy = 1;
        m.feel("scared");
        m.lookAt(null);
        yield beat(g, 1.3);
        // An eye above the tail
        m.lookAt(() => p.pos);
        g.audio.sfx("boble_blub_2", { pos: b.pos, gain: 0.5, rate: 1.4 });
        yield beat(g, 1.0);
        ride();
        this.off.splice(this.off.indexOf(ride), 1);
        cake.removeFromParent();
        g.brush.away = false;
      }).call(this),
    );
  }
  /** Muffin and the cake, in one long hop. */
  *leap(to) {
    const { g } = this,
      M = g.muffin,
      s = M.pos.clone(),
      y = g.space.floor(to.x, to.z, 999);
    if (!M.on) return;
    M.stop();
    M.held = true;
    g.audio.sfx(["jump_1", "jump_2"], { pos: M.pos, rate: 1.3 });
    try {
      yield* over(beat(g, 0.8), (k) => M.pos.set(lerp(s.x, to.x, k), lerp(s.y, y, k) + Math.sin(k * Math.PI) * 1.5, lerp(s.z, to.z, k)), ease.linear);
    } finally {
      M.held = false;
    }
    M.actor.land?.(0.8);
  }
  /** One after the other, faster and faster. */
  *flicker(c) {
    const { g } = this,
      list = ["viggo", "selma", "noor", "anton", "ib", "malle", "hero", "fie", "bo", "viggo", "selma", "hero"];
    for (let i = 0; i < list.length; i++) {
      c.as(list[i], { plain: true });
      const color = COLOURS[i % COLOURS.length];
      g.fx.puff(c.pos, { color, n: 5, size: 0.36, y: 0.5, speed: 1.2, life: 0.45 });
      if (i % 2 === 0) g.audio.sfx(["shift_1", "shift_2", "shift_3"], { pos: c.pos, gain: 0.6, rate: 1 + i * 0.06 });
      yield beat(g, 0.27 - i * 0.014);
    }
  }

  // --- Only itself ------------------------------------------------------------------------------------------------------------------------------
  both({ a = 0.95, d = 2.75, ...o } = {}) {
    // On an upright phone rather over the child's shoulder than from the side
    const up = this.g.cam.portrait;
    this.shot(up ? a * 0.46 : a, up ? 2.4 : d, { high: up ? 1.1 : 0.95, to: 0.45, fov: 40, toward: up ? 0.92 : 0.72, tall: 1.4, ...o });
  }
  wide({ a = 0.95, d = 4.5, ...o } = {}) {
    this.shot(a, this.g.cam.portrait ? d * 0.78 : d, { high: 1.6, to: 0.5, fov: 46, toward: 0.8, tall: 1.3, ...o });
  }
  it({ a = 0.42, d = 1.75, high = 0.62, to = 0.46, fov = 38, seconds = 0 } = {}) {
    this.shot(a, d, { high, to, fov, seconds, tall: 1.35 });
  }
  *who() {
    const { g, m, body: b, kids } = this,
      A = (id) => kids[id].actor,
      p = g.player;
    this.crew = this.crowd = null;
    yield* g.scene(
      (function* () {
        g.mood.tune = { set: "explore_pencil", gains: null, fade: 1.5 };
        // The hero stands in front of it, not on top of it
        const w = yawTo(b.pos, p.pos),
          d = 1.55;
        p.place(b.pos.x + Math.sin(w) * d, b.pos.z + Math.cos(w) * d, w + Math.PI);
        m.face((m.yaw = w));
        g.hero.lookAt(() => m);
        this.clearing(m, 2.6);
        this.wide();
        this.makeWay(0.9);
        yield* this.everybody(m, { r: 2.2 });
        this.look("karla", { yaw: 0.35 });
        yield* this.say("ogs_9", { mood: "happy", gesture: "talk1" });
        this.it({ a: 0.3 });
        m.feel("sad");
        yield* g.say("ogs_10", { actor: m, mood: "sad" });
        this.look("viggo", { yaw: -0.3 });
        A("viggo").lookAt(() => m.pos);
        yield* this.say("ogs_11", { mood: "love", gesture: "talk2" });
      }).call(this),
    );
    yield* this.dare();
    yield* this.shine();
  }
  /** It always does what the others do. So the child shows how one steps out from behind one's tail. */
  *dare() {
    const { g, m, body: b } = this,
      p = g.player,
      h = g.hero,
      cards = [
        { icon: "hand", text: "Vink", mine: "wave", its: "wave" },
        { icon: "hop", text: "Hop", mine: "cheer", its: "cheer", up: true },
        { icon: "laugh", text: "Grin", mine: "laugh", its: "laugh" },
        { icon: "heart", text: "Kram", mine: "hug", its: "hug" },
      ],
      free = p.lock();
    try {
      for (let k = 2; k >= 0; k--) {
        this.both({ a: 0.95 - 0.12 * (2 - k) });
        h.lookAt(() => m);
        const list = cards.slice(0, 3),
          i = yield* g.ui.choose(list.map(({ icon, text }) => ({ icon, text }))),
          q = list[i];
        cards.splice(i, 1);
        yield* g.scene(
          (function* () {
            this.both({ a: 0.95 - 0.12 * (2 - k), d: 2.6 });
            h.feel("joy");
            h.gesture(q.mine);
            if (q.up) p.bounce?.(4.6);
            yield beat(g, 0.75);
            // A little later, a little smaller
            m.gesture(q.its);
            if (q.up) b.hop(3.2);
            m.shy = k / 3;
            m.feel(["happy", "neutral", "surprised"][k]);
            g.audio.sfx(FLUFF, { pos: b.pos, gain: 0.7, rate: 1.1 });
            g.audio.sfx(`stardust_${3 + (2 - k) * 2}`, { pos: b.pos, gain: 0.6 });
            g.fx.burst(b.pos, 10, { y: 0.5, tile: TILE.spark, colors: COLOURS, size: 0.1, speed: 1.1, up: 0.8, life: 0.8 });
            yield beat(g, 1.35);
          }).call(this),
        );
      }
    } finally {
      free();
    }
  }
  /** White as the inside of a shell, and all the colours there are in the tail. */
  *shine() {
    const { g, m, body: b, kids } = this,
      A = (id) => kids[id].actor,
      p = g.player;
    yield* g.scene(
      (function* () {
        m.stopGestures();
        m.shy = 0;
        m.feel("happy");
        m.lookAt(() => p.pos);
        g.mood.tune = { set: "reunion", gains: null, fade: 1.0 };
        this.it({ a: 1.15, d: 2.1, high: 0.4, to: 0.52, fov: 42 });
        const mine = g.cam.shot,
          { mid: c } = this;
        let u = 0;
        const glide = this.every((dt) => {
          if (g.cam.shot !== mine) return;
          u = Math.min(1, u + dt / 4.5);
          const w = c.yaw + 1.15 - 0.62 * ease.inOut(u),
            d = 2.1 * (g.cam.portrait ? 1.35 : 1);
          mine.pos.set(c.x + Math.sin(w) * d, c.y + 0.4 + 0.25 * u, c.z + Math.cos(w) * d);
        });
        g.audio.sfx("color_wave", { gain: 0.7 });
        for (let i = 0; i < 4; i++) g.sched.run((function* () { yield beat(g, i * 0.5); g.fx.burst(b.pos, 14, { y: 0.6, tile: [TILE.spark, TILE.star], colors: COLOURS, size: 0.13, speed: 1.4, up: 1.4, life: 1.1, spread: 0.4 }); })());
        this.each((a) => (a.feel("surprised"), a.gesture("gasp")));
        yield beat(g, 1.2);
        yield* g.say("ogs_12", { far: true, mood: "joy" });
        glide();
        this.off.splice(this.off.indexOf(glide), 1);
        this.look("selma", { yaw: -0.3 });
        yield* this.say("ogs_13", { mood: "joy", gesture: "point" });
        this.it({ a: 0.35, d: 1.45, fov: 36 });
        m.feel("surprised");
        yield* g.say("ogs_14", { actor: m, mood: "surprised", gesture: "gasp" });
        // Two who are always taken for each other
        g.cam.two(A("bo"), A("ib"), { side: 1, dist: 0.95, fov: 34, open: 0.5 });
        A("ib").lookAt(A("bo"));
        yield* this.say("ogs_15", { mood: "neutral", gesture: "shrug" });
        A("ib").feel("joy");
        A("ib").gesture("laugh");
        yield beat(g, 0.5);
        this.both();
        m.feel("happy");
        yield* g.say("ogs_16", { actor: m, mood: "sad", gesture: "hands" });
        this.look("viggo", { yaw: -0.3 });
        yield* this.say("ogs_17", { mood: "love", gesture: "nod" });
        this.both();
        yield* this.cake();
        this.wide();
        yield* this.friend();
        this.both();
        m.gesture("point");
        yield* g.say("ogs_18", { actor: m, mood: "joy" });
        this.gone = g.sched.run(this.home());
        this.wide({ high: 1.15, to: 1.4, fov: 52 });
        this.each((a) => (a.lookAt(() => m.pos), a.gesture("wave")), Object.keys(kids));
        g.hero.lookAt(() => m.pos);
        g.hero.gesture("wave");
        yield beat(g, 3.0);
        g.hero.lookAt(null);
      }).call(this),
    );
  }

  // --- With the whistle ----------------------------------------------------------------------------------------------------------------------------
  /** One of you, two of you, and nobody knows who is who. Least of all Hr. Grå's drones. */
  static effect(g, a, powers) {
    const p = g.player,
      h = g.hero,
      n = { low: 2, medium: 3 }[g.engine.tier] ?? 5,
      list = [];
    let on = true,
      all = false,
      idle = 0,
      turn = 0,
      seen = null,
      up = false;
    const slot = (i) => {
        const a = g.cam.yaw + Math.PI + (i - (n - 1) / 2) * (4.4 / n),
          r = 1.15 + (i % 2) * 0.55;
        return { x: p.pos.x + Math.sin(a) * r, z: p.pos.z + Math.cos(a) * r };
      },
      pop = (c, quiet) => {
        const i = list.indexOf(c);
        if (i < 0) return;
        list.splice(i, 1);
        g.fx.burst(c.pos, 16, { y: 0.55, tile: TILE.bubble, colors: COLOURS, size: 0.18, speed: 1.6, up: 1, g: -0.5, life: 1.1, spread: 0.3 });
        g.fx.confetti(c.pos, 22, 0.8, 1);
        if (!quiet) g.audio.sfx(["echo_pop_1", "echo_pop_2", "echo_pop_3"], { pos: c.pos, gain: 0.9 });
        g.copies.give(c);
      };
    const task = g.sched.run(
      (function* () {
        yield* g.copies.fill(n);
        for (let i = 0; i < n && on; i++) {
          const c = g.copies.take().as("hero"),
            q = slot(i);
          c.i = i;
          c.put(q.x, q.z, p.yaw);
          c.body.solid = true;
          c.body.swims = true;
          c.a.feel("joy");
          c.a.gesture("wave");
          list.push(c);
          g.copies.cloud(c.pos, { size: 0.75 });
          yield beat(g, 0.16);
        }
        all = true;
      })(),
    );
    g.decoys = { list, pop };
    const stop = () => {
      on = false;
      task.cancel();
      g.decoys = null;
      // The drones need a moment to think it over, and that is enough to be gone
      for (const d of g.story.drones?.list ?? []) if (d.prey || d.state === "confused") (d.prey = null), d.state === "chase" && d.puzzle(2.2), (d.calmFor = Math.max(d.calmFor, 7));
      for (const c of [...list]) pop(c, list.length % 2 === 0);
    };
    stop.step = (dt) => {
      if (all && !list.length) return powers.stop(); // they have all been caught
      idle = p.speed > 0.4 || !p.grounded ? 0 : idle + dt;
      const jump = p.vel.y > 3 && !up;
      up = p.vel.y > 3;
      turn += dt;
      const mine = h.active.find((q) => !q.out);
      list.forEach((c, k) => {
        const b = c.body,
          q = slot(c.i),
          d = b.dist(q),
          lag = 0.07 + c.i * 0.075;
        if (b.space !== g.space.id || d > 13) {
          b.place(q.x, q.z, p.yaw, g.space.outside ? null : p.pos.y, g.space.id);
          b.wasNear = undefined;
          g.copies.cloud(b.pos, { size: 0.5, sound: false });
        }
        if (d > (idle ? 0.7 : 0.25)) b.go(q.x, q.z, { speed: Math.max(2.2, Math.min(12, p.speed * 1.04 + d * 1.5)), near: 0.2, timeout: 0.5, snap: false });
        if (jump) g.sched.run((function* () { yield lag; if (on) b.hop(Math.min(9, p.vel.y > 3 ? p.vel.y : 7.6)); })());
        if (mine && mine !== seen) g.sched.run((function* () { yield lag; if (on) c.a.gesture(mine.name, { speed: mine.speed }); })());
        // Standing still is not what it does best
        if (idle > 1.4 && !b.target) {
          c.a.face(yawTo(b.pos, p.pos));
          if ((idle + k * 0.35) % 2.8 < dt) (Math.random() < 0.5 && b.hop(4.4)), c.a.gesture(pick(["cheer", "wave", "laugh", "whee"]));
        }
      });
      seen = mine ?? seen;
    };
    return stop;
  }

  // --- When it has moved in -------------------------------------------------------------------------------------------------------------------------
  /** "Who lives here?" For a moment that is Viggo. */
  static *home(T, a) {
    const { g } = T,
      hq = g.story.hq,
      b = hq.monsters.ogsaa,
      V = T.A("viggo");
    yield* g.copies.fill(1);
    const c = g.copies.take().as("viggo");
    try {
      c.put(b.pos.x, b.pos.z, a.yaw, b.pos.y, "hq");
      c.body.held = true;
      c.a.scaleNow = 0.62;
      a.shown = false;
      T.face("karla", a).lookAt(() => a.pos);
      T.close("karla", { yaw: 0.4 });
      yield* T.say("ogs_19", { mood: "happy", gesture: "talk1" });
      T.hole("ogsaa", 1.5);
      c.a.feel("joy");
      c.a.gesture("wave");
      yield beat(g, 1.1);
      T.face("viggo", a).lookAt(() => a.pos);
      T.close("viggo", { yaw: -0.4, dist: 1.05 });
      V.feel("surprised");
      V.gesture("no");
      yield beat(g, 1.2);
      T.hole("ogsaa", 1.45);
      g.copies.cloud(c.pos, { size: 0.7 });
    } finally {
      g.copies.give(c);
      a.shown = true;
    }
    a.stopGestures();
    a.feel("joy");
    yield* g.say("ogs_20", { actor: a, mood: "proud", gesture: "cheer" });
    yield beat(g, 0.4);
  }
}
