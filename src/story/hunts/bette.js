// The second hunt: small things that are far too big. A strawberry as high as a gate comes rolling down the hill, Viggo grows
// until his head is over the trees, and in the end it all comes from somebody who is no taller than a carrot.
import { Hunt, ALL } from "../hunt.js";
import { slices } from "../cake.js";
import { hold } from "../../game/items.js";
import { Spring } from "../../core/math.js";
import { beat, clamp, damp, ease, flat, lerp, over, until, v3, want, yawTo, TAU, TILE } from "../kit.js";
import { Road, Daisy, Berry, Ladybird, toadstool, acorn, bluebell, planks, crown, jam } from "./things.js";

const ROAD = [[17, -12], [19, -20], [22, -29], [27, -38], [33, -47], [34, -56], [28, -64], [24, -72], [28, -81], [37, -86]],
  DAISY = { x: 17.6, z: -9.7 },
  START = 8.5, // so far down the road the child stands when it comes
  PACE = 6.3, // metres a second; nobody can run faster than that
  SMALL = 0.26, // as high as a carrot
  HIGH = 5.4, // times as high as he was
  JAM = "#d8203a",
  // What lies in the way: how far down the road, how far to the side, and what it is
  THINGS = [[21, -1.0, "shroom"], [29, 1.3, "nut"], [37, 0.7, "shroom"], [46, -1.2, "nut"], [54, 0.0, "shroom"], [63, 1.4, "shroom"], [71, -0.8, "nut"], [80, 0.6, "shroom"]],
  // Where the others run: ahead of the child, and to the side
  LANES = [[1.2, -1.75], [1.0, 1.8], [2.2, -2.7], [2.4, 2.8], [0.1, -2.9], [0.2, 3.0], [3.3, -1.2], [3.4, 1.3], [-0.5, -3.7]];

export class BetteHunt extends Hunt {
  static id = "bette";
  static name = "Bette";
  static title = "Den største i sin familie";
  static icon = "crown";
  static colour = "#ff6f9c";
  static body = { radius: 0.26, speed: 2.4 };
  static nest = 0.55;
  static visit = ["bet_26"];
  static power = { time: 26, line: "bet_25", icon: "crown", size: 0.5, outside: true };
  seen = { x: 24, z: -42 };

  /** A ladybird comes in through the door. She has six shoes to wipe, and is as big as a dog. */
  *brief(T) {
    const { g, hq } = this,
      r = hq.room,
      bug = (this.bug = new Ladybird(g)),
      from = hq.at(-4.2, 0, -3.1),
      to = hq.at(-2.72, 0, -1.98);
    this.later(() => bug.remove());
    bug.place(from, 0.94);
    r.want.door = 1;
    g.audio.sfx("door_creak", { gain: 0.7 });
    T.look(() => bug.pos.clone().setY(bug.pos.y + 0.3));
    T.cut([-1.72, 0.86, -0.92], [-3.4, 0.5, -2.55], 46, 1.0);
    T.glide([-1.86, 0.6, -1.06], [-2.74, 0.33, -2.02], 4.2, 46, 1.0);
    yield beat(g, 0.5);
    bug.go(to.x, to.z, 0.85);
    for (let i = 0; i < 6; i++) g.audio.sfx(["step_wood_1", "step_wood_3", "step_wood_5"], { pos: bug.pos, gain: 0.35, rate: 1.7, delay: 0.3 + i * 0.16 });
    yield* T.say("bet_b_1", { mood: "scared", far: true });
    r.want.door = 0;
    T.close("selma", { yaw: 0.3, dist: 1.05 });
    yield* T.say("bet_b_2", { mood: "joy", gesture: "cheer" });
    T.close("karla", { yaw: 0.35, dist: 1.0 });
    yield* T.say("bet_b_3", { mood: "surprised", gesture: "think" });
    const n = hq.monsters.nogen;
    if (n?.actor.shown && n.space === "hq") {
      g.cam.close(n.actor, { yaw: 0.3, dist: 1.15, fov: 30 });
      n.actor.shy = 0.4;
      yield* g.say("bet_b_4", { actor: n.actor, mood: "scared", gesture: "no" });
      n.actor.shy = 0;
    }
  }
  *run() {
    const { g } = this;
    this.road = new Road(ROAD, (x, z) => g.world.ground.heightAt(x, z));
    this.things();
    yield* this.out({
      big: [[4.7, 1.8], [0.6, 7.6], [0.1, 11.6], [3, 20], [8, 31], [5, 43]],
      twins: [[6.9, -0.3], [-3, 6], [-9, 9], [-16, 14], [-26, 24]],
      noor: [[16, 0], [25, 3], [36, 0], [47, -1]],
    });
    yield* this.flower();
    yield* this.above();
    yield* this.chase();
    yield* this.crash();
    yield* this.grow();
    yield* this.search();
    yield* this.found();
    g.story.powers.offer("bette");
  }
  /** Everything that has become too big. It is there from the start, so that one can see it from the hill. */
  things() {
    const { g, road, bug } = this,
      ground = g.world.ground,
      s = this.hq.outside;
    this.daisy = new Daisy();
    this.put(this.daisy.root, v3(DAISY.x, ground.heightAt(DAISY.x, DAISY.z), DAISY.z));
    this.every((dt) => this.daisy.update(dt, g.player.pos, g.time));
    // The ladybird sits outside now, and flies home when the children come
    const x = s.x + 2.9,
      z = s.z + 1.3;
    if (bug) {
      bug.place({ x, z, y: ground.heightAt(x, z) }, -0.9);
      const off = this.every(() => {
        if (g.space.id !== "island" || bug.pos.distanceTo(g.player.pos) > 7) return;
        off();
        g.sched.run((function* () { yield 1.6; bug.go(x + 0.5, z + 0.7, 0.9); yield 1.4; bug.yaw = 1.9; bug.fly(); })());
      });
    }
    this.lumps = THINGS.map(([at, side, kind]) => {
      const q = road.at(at, side),
        m = kind === "nut" ? acorn() : toadstool(at % 2 ? "#e2382f" : "#e8713c");
      m.scale.setScalar(kind === "nut" ? 0.72 : 0.62);
      m.rotation.y = at;
      this.put(m, v3(q.x, q.y - 0.03, q.z));
      return { at, side, kind, m, up: new Spring(1, 150, 6), hit: 0, fly: null };
    });
    const e = road.at(road.L - 1);
    this.last = toadstool();
    this.last.scale.setScalar(1.15);
    this.put(this.last, v3(e.x, e.y - 0.05, e.z));
    this.last.up = new Spring(1, 120, 5);
    this.every((dt) => {
      for (const o of this.lumps) {
        const S = o.kind === "nut" ? 0.72 : 0.62,
          k = clamp(o.up.step(dt, 1), 0.1, 1.5);
        o.m.scale.set(S * (1.35 - 0.35 * k), S * k, S * (1.35 - 0.35 * k));
        if (!o.fly) continue;
        const q = o.m.position,
          f = o.fly;
        f.y -= 16 * dt;
        q.addScaledVector(f, dt);
        o.m.rotation.x += dt * 9 * o.fly.k;
        o.m.rotation.z += dt * 5;
        const y = ground.heightAt(q.x, q.z);
        if (q.y < y && f.y < 0) {
          q.y = y;
          f.y *= -0.45;
          f.x *= 0.6;
          f.z *= 0.6;
          f.k *= 0.5;
          if (f.y < 0.9) o.fly = null;
          g.audio.sfx("bounce_3", { pos: q, gain: 0.4 });
        }
      }
      const k = clamp(this.last.up.step(dt, 1), 0.15, 1.7);
      this.last.cap.scale.set(1.3 - 0.3 * k, k, 1.3 - 0.3 * k);
    });
  }

  // --- A flower that looks back ------------------------------------------------------------------------------------------------
  *flower() {
    const { g, daisy: D } = this,
      p = g.player;
    this.hint = "bet_1";
    g.mood.tune = { set: "play_mos", gains: null, fade: 1.5 };
    this.radio("bet_1");
    g.setGoal({ icon: "eye", ...DAISY });
    want(g, { pos: DAISY, r: 2.2, space: "island" });
    yield () => g.space.id === "island" && flat(p.pos, DAISY) < 2.7;
    want(g, null);
    g.setGoal(null);
    yield* g.scene((function* () {
      const w = yawTo(p.pos, DAISY),
        q = { x: DAISY.x - Math.sin(w) * 1.45, z: DAISY.z - Math.cos(w) * 1.45 };
      p.walkTo(q.x, q.z, { speed: 1.4, near: 0.12, face: w });
      g.hero.lookAt(() => D.head.getWorldPosition(v3()));
      // The others stand on the far side of the child, or they would be in the way
      this.team.list.forEach((b, i) => {
        const r = 1.0 + 0.62 * i,
          x = q.x + Math.cos(w) * r - Math.sin(w) * 0.25 * (1 + (i % 2)),
          z = q.z - Math.sin(w) * r - Math.cos(w) * 0.25 * (1 + (i % 2));
        b.go(x, z, { speed: 3.4, near: 0.15, face: yawTo({ x, z }, DAISY), timeout: 1.2, snap: true });
        b.actor.lookAt(() => D.head.getWorldPosition(v3()));
      });
      const m = { x: q.x + Math.cos(w) * 0.55 - Math.sin(w) * 0.75, z: q.z - Math.sin(w) * 0.55 - Math.cos(w) * 0.75 };
      g.muffin.stay(m.x, m.z, DAISY);
      // From the side: it is much taller than anybody
      const side = (a, d, h, to, fov) => {
        const c = { x: DAISY.x - Math.sin(w) * 0.7, z: DAISY.z - Math.cos(w) * 0.7 },
          y = p.pos.y;
        g.cam.cut(g.cam.back([c.x + Math.sin(w + a) * d, y + h, c.z + Math.cos(w + a) * d], [c.x, y + to, c.z], 1.3), [c.x, y + to, c.z], fov);
      };
      side(-2.35, 3.5, 0.8, 1.05, 44);
      yield beat(g, 0.9);
      if (this.here("viggo")) yield* this.say("bet_2", { mood: "scared" });
      else g.hero.feel("surprised"), yield beat(g, 0.7);
      // It bends down and smells at the child
      side(-1.98, 2.35, 0.95, 0.95, 40);
      D.leanTo = 1;
      yield beat(g, 0.75);
      for (let i = 0; i < 2; i++) {
        g.audio.sfx("sniff", { pos: p.pos, rate: 0.85 + i * 0.12 });
        g.hero.feel(i ? "joy" : "surprised");
        yield beat(g, 0.5);
      }
      // … and sneezes
      D.leanTo = 0.25;
      g.audio.sfx("sneeze_up_1", { pos: p.pos, rate: 1.7, gain: 0.7 });
      yield beat(g, 0.65);
      D.leanTo = 1.1;
      g.audio.sfx("fnug_sniff", { pos: p.pos, rate: 0.8 });
      const h = D.head.localToWorld(v3(0, 0, 0.32));
      for (let i = 0; i < 46; i++) {
        // Straight into the child's face
        const k = 1.2 + Math.random() * 2.6,
          s = (Math.random() - 0.5) * 1.5;
        g.fx.add({ x: h.x, y: h.y, z: h.z, vx: -Math.sin(w) * k + Math.cos(w) * s, vy: (Math.random() - 0.4) * 1.3, vz: -Math.cos(w) * k - Math.sin(w) * s, drag: 2.2, g: 0.5, life: 1.1 + Math.random() * 0.9, size: 0.1 + Math.random() * 0.22, grow: 1.6, tile: i % 4 ? TILE.puff : TILE.spark, color: ["#ffd23c", "#ffe88a", "#fff3c0"][i % 3], add: 0, a: 0.9, out: 0.7, rot: Math.random() * 6 });
      }
      g.hero.gesture("gasp");
      g.hero.squash?.kick?.(-2);
      g.muffin.startle();
      yield beat(g, 0.45);
      D.leanTo = 0.15;
      g.hero.feel("joy");
      g.hero.gesture("laugh");
      for (const b of this.team.list) b.actor.feel("joy"), b.actor.gesture("laugh");
      yield beat(g, 1.3);
      g.hero.lookAt(null);
    }).call(this));
  }

  // --- A strawberry -------------------------------------------------------------------------------------------------------------
  /** On the way down somebody shouts, a long way up behind them. */
  *above() {
    const { g, road, m, body: b } = this,
      p = g.player,
      q = road.at(START);
    this.hint = "bet_1";
    this.daisy.leanTo = 0;
    g.setGoal({ icon: "strawberry", x: q.x, z: q.z });
    want(g, { pos: q, r: 1.8, space: "island" });
    yield () => g.space.id === "island" && (flat(p.pos, q) < 2.6 || (p.pos.z < q.z - 1 && flat(p.pos, q) < 12));
    want(g, null);
    g.setGoal(null);
    const B = (this.berry = new Berry(26));
    this.put(B.root);
    this.sb = -5;
    B.place(road.at(this.sb));
    // Nobody can see who it is; the voice comes from beside the strawberry
    const v = road.at(-4);
    b.solid = false;
    b.place(v.x, v.z, v.yaw, null, "island");
    b.hidden = true;
    m.shown = false;
    m.scaleNow = SMALL;
    this.rumble = g.audio.sfx("rumble_loop", { loop: true, gain: 0.05, pos: B.root.position, reach: 60 });
    this.later(() => this.rumble?.stop(0.4));
    yield* g.scene((function* () {
      g.mood.tune = { set: "sneeze_build", gains: null, fade: 0.6 };
      p.place(q.x, q.z, q.yaw);
      g.muffin.beside();
      this.lanes(START, 0, true);
      const from = road.at(START + 4.4, 2.5),
        to = road.at(START - 4.5, -0.6);
      g.cam.cut(g.cam.back([from.x, from.y + 1.75, from.z], [to.x, to.y + 0.9, to.z], 1.25), [to.x, to.y + 0.9, to.z], 46);
      g.cam.shake(0.12);
      yield beat(g, 0.55);
      for (const a of [g.hero, ...this.mates.map((id) => this.kids[id].actor)]) (a.yaw = a.face ? a.yaw : 0), a.lookAt(() => B.root.position), a.face?.(q.yaw + Math.PI - 0.2), a.feel("surprised");
      p.yaw = q.yaw + Math.PI - 0.25;
      let t = 0;
      g.sched.run(function* () {
        yield (dt) => {
          t += Math.min(dt, 0.05);
          this.roll(this.sb + (this.sb < 0.6 ? 0.6 + t * 0.7 : 0.35) * Math.min(dt, 0.05), 0, dt);
          return t > 4.6 || g.fast;
        };
      }.call(this));
      yield* g.say("bet_3", { actor: m, reach: 90 });
      // Up there it comes over the edge
      const low = road.at(this.sb + 5.2, -1.2);
      g.cam.cut([low.x, low.y + 0.55, low.z], B.root.position, 56);
      const mine = g.cam.shot,
        off = this.every(() => (g.cam.shot === mine ? mine.look.copy(B.root.position) : off()));
      g.cam.shake(0.3);
      yield beat(g, 0.85);
      g.cam.close(g.hero, { yaw: 0.25, dist: 1.25, fov: 38 });
      g.hero.feel("scared");
      g.hero.gesture("gasp");
      g.fx.emote(g.hero, TILE.bang, { color: "#ffd84d", y: 1.1 });
      yield beat(g, 0.8);
    }).call(this));
  }
  /** The strawberry moves to `s` metres down the road. */
  roll(s, side, dt) {
    const { g, road, berry: B } = this,
      d = s - this.sb;
    this.sb = s;
    this.hop ??= { y: 0, v: 0, t: 0.5 };
    const h = this.hop;
    dt = Math.min(dt, 0.05);
    h.t -= dt;
    h.v -= 19 * dt;
    h.y += h.v * dt;
    if (h.y <= 0) {
      if (h.v < -2.2) {
        B.squash.kick(h.v * 0.55);
        g.audio.sfx("land_soft_2", { pos: B.root.position, gain: 1, rate: 0.6, reach: 50 });
        g.cam.shake(0.2);
        g.fx.dust(B.root.position.clone().setY(road.at(s, side).y), 9, "grass", 2.2);
      }
      h.y = h.v = 0;
      if (h.t < 0 && d > 0.02) (h.t = 0.7 + Math.random() * 0.8), (h.v = 2.6 + Math.random() * 2);
    }
    B.step(dt);
    B.roll(d);
    B.place(road.at(s, side), h.y);
    if (Math.random() < dt * 9) g.fx.burst(B.root.position, 1, { y: -1, tile: TILE.leaf, color: "#79c24a", size: 0.16, speed: 2.4, add: 0, g: 5 });
  }
  /** Those who come along run with the child: each in a lane of their own. */
  lanes(s, side, now = false) {
    const { g, road, kids } = this;
    this.mates.forEach((id, i) => {
      const b = kids[id],
        [ahead, x] = LANES[i],
        tight = g.cam.portrait ? 0.78 : 1,
        d = x * tight - side * (1 - Math.max(0, ahead) * 0.1), // never between the lens and the child
        q = road.at(s + ahead * (now ? 0.35 : 1), x * tight + Math.sign(d || 1) * Math.max(0, 1.0 + 0.2 * Math.max(0, ahead) - Math.abs(d)));
      if (!b.busy) {
        this.team.leave(b);
        this.hq.stand(b);
        b.busy = true;
        b.solid = false;
        this.later(() => ((b.busy = false), b.actor.lookAt(null)));
      }
      if (now || b.dist(q) > 9 || b.space !== "island") return void (b.place(q.x, q.z, q.yaw, null, "island"), (b.wasNear = undefined), (b.hidden = false), (b.actor.shown = true));
      b.target = { x: q.x + q.dx * 1.2, z: q.z + q.dz * 1.2, speed: clamp(PACE + (b.dist(q) - 0.2) * 1.5, 3, 10), near: 0.05, face: null, done: false, t: 0, timeout: 9, snap: false };
      b.i = i;
    });
  }
  /** Run! The child runs by itself; the stick goes from side to side, and one can hop over what lies in the way. */
  *chase() {
    const { g, road, berry: B, kids } = this,
      p = g.player,
      cam = g.cam,
      tight = cam.portrait,
      far = tight ? 7.8 : 5.7;
    let s = START,
      side = 0,
      soft = 0,
      sideB = 0,
      t = 0,
      whee = 0;
    this.hint = "bet_4";
    p.setBush(false);
    g.mood.tune = { set: "play_sol", gains: null, fade: 0.4 };
    this.radio("bet_4", { prio: 3 });
    g.hero.lookAt(null);
    this.sb = Math.max(this.sb, START - 7.5);
    const m = g.muffin,
      free = () => {
        p.auto = null;
        m.mode = "follow";
      };
    this.later(free);
    m.mode = "scene";
    const eye = (q) => {
      const a = road.at(s + far, soft * 0.45),
        b = road.at(s + far * 0.5, soft * 0.45),
        c = road.at(s - 1.6, soft * 0.6);
      q.pos.set(a.x, Math.max(a.y + 1.25, b.y + 0.75), a.z);
      q.look.set(c.x, c.y + (tight ? 1.0 : 0.85), c.z);
    };
    const first = { pos: v3(), look: v3() };
    eye(first);
    cam.cut(first.pos, first.look, tight ? 48 : 54);
    const mine = cam.shot;
    g.ui.hint?.("jump");
    yield (dt) => {
      dt = Math.min(dt, 0.05);
      if (g.space.id !== "island") return false;
      t += dt;
      // How far has the child come?
      const a = road.at(s);
      s += (p.pos.x - a.x) * a.dx + (p.pos.z - a.z) * a.dz;
      const now = (p.pos.x - a.x) * -a.dz + (p.pos.z - a.z) * a.dx;
      side = clamp(side - g.input.move.x * 4.2 * dt, -2.2, 2.2); // the lens looks back: right in the picture is their left
      soft = damp(soft, side, 3, dt);
      const q = road.at(s + 2.6, side);
      if (p.auto) Object.assign(p.auto, { x: q.x, z: q.z, t: 0 });
      else p.walkTo(q.x, q.z, { speed: PACE, near: 0.05 });
      p.superT = 0;
      if (t > 3.5) g.ui.hint?.(null);
      // Now it is right behind them, and now a little further away
      const gap = 4.1 + 0.9 * Math.sin(t * 1.15) + 3.4 * Math.max(0, 1 - t / 2);
      sideB = damp(sideB, now * 0.8, 1.3, dt);
      this.roll(this.sb + clamp(PACE + (s - gap - this.sb) * 1.5, 2, 9.5) * dt, sideB, dt);
      this.lanes(s, side);
      const w = road.at(s + 1.6, side + (side > 0 ? -1.05 : 1.05));
      m.target = { x: w.x, z: w.z, speed: PACE * 1.12, near: 0.1, face: null, done: false, t: 0, timeout: 9, snap: false };
      if (m.dist(w) > 6) m.place(w.x, w.z, w.yaw, null, "island");
      if ((whee -= dt) < 0) {
        whee = 1.3;
        const id = this.mates[(Math.random() * this.mates.length) | 0];
        if (id) kids[id].actor.gesture(id === "selma" || id === "karla" ? "whee" : "gasp"), kids[id].actor.feel(id === "selma" ? "joy" : "scared"), id !== "karla" && kids[id].hop(3.6);
        g.hero.feel(Math.random() < 0.5 ? "scared" : "joy");
      }
      for (const o of this.lumps) this.meet(o, s, now);
      if (cam.shot === mine) {
        eye(mine);
        cam.film(far, 0.35);
      }
      return s > road.L - 9;
    };
    g.ui.hint?.(null);
  }
  /** Toadstools throw whoever runs into them up in the air. Acorns get a kick. And then comes the strawberry. */
  meet(o, s, side) {
    const { g, road } = this,
      p = g.player,
      nut = o.kind === "nut",
      up = p.pos.y - road.at(s, side).y;
    if (o.hit === 0 && Math.abs(s - o.at) < 0.55 && Math.abs(side - o.side) < 0.85 && up < 1.15) {
      o.hit = 1;
      if (nut) {
        const q = road.at(o.at);
        o.fly = v3(q.dx * 9 + (Math.random() - 0.5) * 5, 4.5, q.dz * 9 + (Math.random() - 0.5) * 5);
        o.fly.k = 1;
        g.audio.sfx("knock", { pos: p.pos, rate: 0.8 });
        p.bounce(5, { sound: "ball_bounce" });
      } else {
        o.up.kick(-9);
        p.bounce(9.2, { sound: "bounce_2" });
        g.fx.burst(o.m.position, 14, { y: 0.9, tile: [TILE.spark, TILE.star], colors: ["#ffffff", "#ffd23c"], size: 0.2, speed: 2.4 });
        g.hero.feel("joy");
        g.hero.gesture("whee");
      }
    }
    if (o.hit < 2 && this.sb > o.at - 0.6) {
      o.hit = 2;
      if (nut && !o.fly) {
        const q = road.at(o.at);
        o.fly = v3(-q.dz * Math.sign(o.side || 1) * 6 + q.dx * 5, 7, q.dx * Math.sign(o.side || 1) * 6 + q.dz * 5);
        o.fly.k = 1;
        g.audio.sfx("knock", { pos: o.m.position, rate: 0.6 });
      } else if (!nut) {
        o.up.kick(-16);
        g.audio.sfx(["squish_1", "squish_2"], { pos: o.m.position, gain: 0.9, rate: 0.8 });
        this.hop.v = 4.6;
        this.hop.y = Math.max(this.hop.y, 0.05);
      }
    }
  }

  // --- Jam --------------------------------------------------------------------------------------------------------------------------
  /** The last toadstool is the largest. The strawberry hits it, goes up, and comes down again. */
  *crash() {
    const { g, road, berry: B, kids, team } = this,
      p = g.player,
      E = road.L - 1,
      C = (this.C = road.at(road.L + 4.2, 0)),
      cam = g.cam;
    g.mood.tune = { set: "sneeze_build", gains: null, fade: 0.4 };
    this.hint = null;
    // Selma and Viggo have come down another way, if they were not here already
    const two = ["selma", "viggo"],
      with_ = [...new Set([...this.mates, ...two])];
    yield* g.scene((function* () {
      const spot = (i) => {
        const a = [2.2, -2.3, 1.25, -1.3, 2.9, -3.0, 0.75, -0.8, 3.6][i],
          b = [0.4, 0.7, 1.7, 1.9, 1.9, 2.2, 2.7, 2.9, 0.9][i];
        return road.at(road.L + 2.9 + b, a);
      };
      team.leave();
      const me = road.at(road.L + 3.0, 0.1);
      p.auto = null;
      p.place(me.x, me.z, me.yaw + Math.PI);
      g.hero.stopGestures();
      with_.forEach((id, i) => {
        const b = kids[id],
          q = spot(i);
        this.hq.stand(b);
        b.stop();
        b.busy = true;
        b.solid = false;
        b.hidden = false;
        b.place(q.x, q.z, q.yaw + Math.PI, null, "island");
        b.wasNear = undefined;
        b.actor.shown = true;
        b.actor.feel("scared");
        this.later(() => ((b.busy = false), b.actor.lookAt(null)));
      });
      const muffin = road.at(road.L + 3.4, -0.85);
      g.muffin.mode = "scene";
      g.muffin.place(muffin.x, muffin.z, muffin.yaw + Math.PI, null, "island");
      const all = [g.hero, g.muffin.actor, ...with_.map((id) => kids[id].actor)];
      for (const a of all) a.lookAt(() => B.root.position), a.gesture("gasp");
      g.fx.puff(p.pos, { n: 6, size: 0.4, color: "#dfe6b0", y: 0.1 });
      // Down it comes
      this.sb = E - 10;
      const a = road.at(road.L + 7.6, 1.2),
        b = road.at(E - 1);
      cam.cut(cam.back([a.x, a.y + 1.5, a.z], [b.x, b.y + 1.1, b.z], 1.3), [b.x, b.y + 1.1, b.z], 46);
      yield (dt) => {
        dt = Math.min(dt, 0.05);
        this.roll(Math.min(E - 1.0, this.sb + 11.5 * dt), 0, dt);
        return this.sb >= E - 1.01;
      };
      this.rumble?.stop(0.2);
      this.rumble = null;
      this.last.up.kick(-26);
      g.audio.sfx("squish_1", { rate: 0.7 });
      cam.shake(0.5);
      yield beat(g, 0.12);
      g.audio.sfx("bounce_2", { rate: 0.62, gain: 1 });
      g.audio.sfx("jump_1", { rate: 0.6, gain: 0.8 });
      const s = B.root.position.clone(),
        top = C.y + 15,
        fly = (k) => {
          B.root.position.set(lerp(s.x, C.x, k), lerp(s.y, C.y + B.R, k) + Math.sin(Math.PI * k) * (top - C.y - 2), lerp(s.z, C.z, k));
          B.spin.rotation.x = B.a + k * 13;
          B.root.scale.setScalar(1);
        };
      let k = 0;
      yield (dt) => (fly((k = Math.min(0.3, k + Math.min(dt, 0.05) / 1.6))), k >= 0.3);
      // From up there: how small they all are
      const o = B.root.position,
        eye = (q) => {
          q.pos.set(o.x + 1.3, o.y + 5.4, o.z + 1.5);
          q.look.set(lerp(o.x, C.x, 0.3), lerp(o.y, C.y, 0.3), lerp(o.z, C.z, 0.3));
        },
        q0 = { pos: v3(), look: v3() };
      eye(q0);
      cam.cut(q0.pos, q0.look, 52);
      const mine = cam.shot;
      yield (dt) => (fly((k = Math.min(0.66, k + Math.min(dt, 0.05) / 5.4))), cam.shot === mine && eye(mine), k >= 0.66);
      // Aside, all of them!
      const w = road.at(road.L + 10.4, -1.0);
      cam.cut(cam.back([w.x, w.y + 0.7, w.z], [C.x, C.y + 1.2, C.z], 1.3), [C.x, C.y + 1.2, C.z], 48);
      const out = [p, g.muffin, ...with_.map((id) => kids[id])];
      out.forEach((q, i) => {
        const a = Math.atan2(q.pos.x - C.x, q.pos.z - C.z),
          x = C.x + Math.sin(a) * (2.7 + (i % 3) * 0.35),
          z = C.z + Math.cos(a) * (2.7 + (i % 3) * 0.35);
        if (q === p) p.walkTo(x, z, { speed: 5, near: 0.2, face: a + Math.PI });
        else q.go(x, z, { speed: 5.5, near: 0.15, face: a + Math.PI, timeout: 0.8, snap: false }), q.hop(4);
      });
      yield (dt) => (fly((k = Math.min(1, k + Math.min(dt, 0.05) / 1.9))), k >= 1);
      this.splat(C);
      g.mood.tune = { set: "play_fnug", gains: null, fade: 1 };
      yield beat(g, 1.25);
      for (const a of all) a.lookAt(null);
      p.auto = null;
      // Nobody is hurt. Quite the opposite
      const S = kids.selma.actor,
        V = kids.viggo.actor;
      this.later(hold(g, jam(0.034), { joint: "head", at: [0.12, 0.06, 0.17], rot: [1.1, 0, 0], actor: S }));
      this.later(hold(g, crown(0.3), { joint: "head", at: [0, 0.4, -0.02], rot: [-0.1, 0, 0.12], actor: V }));
      cam.close(S, { yaw: 0.3, dist: cam.portrait ? 0.5 : 0.62, fov: 34 });
      S.lookAt(() => g.engine.camera.position);
      S.gesture("lick");
      yield* g.say("bet_5", { actor: S, mood: "joy" });
      S.lookAt(null);
      cam.close(V, { yaw: -0.25, dist: cam.portrait ? 0.6 : 0.85, height: 0.3, down: 0.32, fov: 40 });
      V.lookAt(() => V.pos);
      g.audio.sfx("squish_2", { pos: V.pos, gain: 0.6 });
      g.fx.burst(V.pos, 8, { y: 0.16, tile: TILE.drop, color: JAM, size: 0.09, add: 0, speed: 0.7, g: 6 });
      yield* g.say("bet_6", { actor: V, mood: "sad", gesture: "shrug" });
      V.lookAt(null);
    }).call(this));
  }
  splat(C) {
    const { g, berry: B } = this,
      ground = g.world.ground;
    B.root.removeFromParent();
    g.audio.sfx("splash_big", { gain: 1, rate: 0.8 });
    g.audio.sfx("squish_1", { gain: 1, rate: 0.55 });
    g.audio.sfx("paint_splash_2", { gain: 0.9, rate: 0.8 });
    g.cam.shake(0.9);
    g.engine.post.lens.splash(0.62, "#c3142c");
    const at = v3(C.x, C.y, C.z);
    g.fx.burst(at, 130, { y: 0.7, tile: [TILE.splat, TILE.drop, TILE.drop], colors: [JAM, "#ff4a5e", "#b3122a"], size: 0.42, speed: 6.5, up: 1.4, add: 0, g: 9, life: 1.5 });
    g.fx.burst(at, 26, { y: 0.8, tile: TILE.leaf, color: "#79c24a", size: 0.3, speed: 5, up: 1.6, add: 0, g: 6, life: 1.8 });
    g.fx.ring(at, "#ffd0d8", 5, 0.2, 0.7);
    // It lies about everywhere afterwards
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4,
        r = 0.4 + Math.sqrt(i / 30) * 3.8,
        j = jam(0.07 + Math.random() * 0.16),
        x = C.x + Math.sin(a) * r,
        z = C.z + Math.cos(a) * r;
      j.rotation.y = a * 3;
      this.put(j, v3(x, ground.heightAt(x, z) + 0.03, z));
      if (i < 8) g.fx.splat(v3(x, ground.heightAt(x, z) + 0.05, z), 1.6, JAM);
    }
    this.dent = { x: C.x, y: C.y, z: C.z, r: 4.2 };
    g.dents.add(this.dent);
    this.later(() => g.dents.delete(this.dent));
  }

  // --- Viggo ------------------------------------------------------------------------------------------------------------------------
  *grow() {
    const { g, m, body: b, kids, C } = this,
      p = g.player,
      V = kids.viggo,
      v = V.actor,
      cam = g.cam;
    yield* g.scene((function* () {
      const all = [g.hero, g.muffin.actor, ...Object.values(kids).filter((q) => q !== V && q.space === "island" && q.dist(C) < 9).map((q) => q.actor)],
        w = yawTo(C, V.pos),
        back = { x: C.x + Math.sin(w) * 3.4, z: C.z + Math.cos(w) * 3.4 };
      // Somebody shouts, and nobody can see who it is
      b.place(back.x + Math.sin(w) * 0.55, back.z + Math.cos(w) * 0.55, w + Math.PI, null, "island");
      b.hidden = true;
      m.shown = false;
      V.solid = false;
      V.place(back.x, back.z, w + Math.PI);
      // The others beside each other, half round him, and none of them between him and the lens
      const S_ = Math.sin(w),
        C_ = Math.cos(w),
        put = (q, a, r) => q.place(back.x + Math.sin(w + Math.PI + a) * r, back.z + Math.cos(w + Math.PI + a) * r, w - a * 0.4 + 0.2, null, "island"),
        rest = Object.values(kids).filter((q) => q !== V && q.busy);
      put(p, 0.95, 2.0);
      put(g.muffin, 1.32, 2.2);
      rest.forEach((q, i) => (q.stop(), put(q, 1.68 + (i % 4) * 0.36, 1.9 + (i >> 2) * 0.9)));
      const wide = [back.x - S_ * 4.4 - C_ * 1.3, C.y + 1.2, back.z - C_ * 4.4 + S_ * 1.3],
        aim = [back.x + C_ * 0.75, C.y + 0.62, back.z - S_ * 0.75];
      cam.cut(cam.back(wide, aim, 1.25), aim, 40);
      all.concat(v).forEach((a, i) => {
        const q = v3();
        let t = i;
        a.feel("surprised");
        a.lookAt(() => ((t += 0.016), q.set(a.pos.x + Math.sin(a.yaw + Math.sin(t * 1.7 + i) * 1.1) * 3, a.pos.y + 0.6 + Math.sin(t * 1.1 + i * 2) * 1.6, a.pos.z + Math.cos(a.yaw + Math.sin(t * 1.7 + i) * 1.1) * 3)));
      });
      yield* g.say("bet_9", { actor: m });
      g.hero.gesture("shrug");
      yield beat(g, 0.4);
      // He takes one step back
      const heel = [back.x + Math.sin(w + 1.25) * 1.25, C.y + 0.2, back.z + Math.cos(w + 1.25) * 1.25];
      cam.cut(cam.back(heel, [back.x + Math.sin(w) * 0.3, C.y + 0.16, back.z + Math.cos(w) * 0.3], 1.2), [back.x + Math.sin(w) * 0.3, C.y + 0.16, back.z + Math.cos(w) * 0.3], 34);
      yield beat(g, 0.5);
      const go = V.go(back.x + Math.sin(w) * 0.5, back.z + Math.cos(w) * 0.5, { speed: 1.1, near: 0.08, face: w + Math.PI, timeout: 1, snap: false });
      V.turn = 0;
      yield* until(go, 0.9);
      V.turn = 9;
      v.yaw = w + Math.PI;
      g.audio.sfx("knock", { pos: V.pos, rate: 1.9, gain: 0.6 });
      g.fx.burst(b.pos, 14, { y: 0.1, tile: [TILE.star, TILE.spark], colors: ["#ffd23c", "#ff6f9c"], size: 0.1, speed: 1.2 });
      yield* g.say("bet_11", { actor: m });
      // … and grows, and grows, and grows
      const S = [1, 1.9, 3.3, HIGH],
        f = w + Math.PI - 0.6,
        far = cam.portrait ? 11.5 : 8.6;
      for (const a of all) a.lookAt(() => v3(v.pos.x, v.pos.y + 0.8 * v.scaleNow, v.pos.z));
      v.lookAt(null);
      cam.cut([V.pos.x + Math.sin(f) * far, C.y + 0.75, V.pos.z + Math.cos(f) * far], [V.pos.x, C.y + 0.7, V.pos.z], 40);
      const mine = cam.shot;
      g.mood.tune = { set: "sneeze_build", gains: null, fade: 0.2 };
      g.audio.sfx("stardust_1", { gain: 1 });
      const broken = planks();
      broken.scale.setScalar(1.5);
      broken.visible = false;
      this.put(broken, v3(V.pos.x + Math.sin(f - 0.35) * 2.2, C.y + 0.02, V.pos.z + Math.cos(f - 0.35) * 2.2));
      for (let i = 1; i < 4; i++) {
        g.audio.sfx(`sneeze_up_${i}`, { gain: 0.5, rate: 1.25 });
        g.audio.sfx("giant_rise", { gain: 0.35 + i * 0.15, rate: 1.7 - i * 0.2 });
        g.fx.puff(V.pos, { n: 10 + i * 4, size: 0.5 * S[i], color: "#ffd9e6", y: 0.3 });
        g.fx.burst(V.pos, 24, { y: S[i] * 0.4, spread: S[i] * 0.4, tile: [TILE.star, TILE.spark], colors: ["#ff6f9c", "#ffd23c"], size: 0.2 + 0.1 * i, speed: 2 + i });
        g.cam.shake(0.18 * i);
        v.feel(i < 3 ? "surprised" : "scared");
        if (i < 3) v.gesture("gasp");
        yield* over(beat(g, 0.62), (k) => {
          v.scaleNow = lerp(S[i - 1], S[i], k);
          const y = C.y + 0.7 + (v.scaleNow - 1) * 0.42;
          if (cam.shot === mine) mine.look.set(V.pos.x, y, V.pos.z), (mine.fov = 40 + v.scaleNow * 1.6);
        }, ease.outBack);
        yield beat(g, 0.18);
      }
      broken.visible = true;
      g.audio.sfx("giant_step", { gain: 0.9 });
      g.audio.sfx("grey_hammer_1", { gain: 0.5, rate: 0.6 });
      g.cam.shake(0.5);
      for (const a of all) a.feel("surprised"), a.gesture("gasp"), a.body?.hop?.(3.5);
      V.r = 1.1;
      this.big = V;
      this.later(() => {
        v.scaleNow = 1;
        V.r = 0.24;
        this.big = null;
      });
      v.lookAt(() => p.pos);
      const up = [V.pos.x + Math.sin(f + 0.2) * (far * 0.55), C.y + 2.5, V.pos.z + Math.cos(f + 0.2) * (far * 0.55)];
      yield beat(g, 0.5);
      cam.cut(up, [V.pos.x, C.y + HIGH * 0.72, V.pos.z], 44);
      yield* g.say("bet_7", { actor: v, mood: "scared", gesture: "hands" });
      for (const a of all) a.lookAt(null);
      p.yaw = yawTo(p.pos, V.pos) + Math.PI;
    }).call(this));
    this.radio("bet_8", { prio: 3 });
  }

  // --- Who shouted? ---------------------------------------------------------------------------------------------------------------
  /** Three things that are too big. She is under the one that is looked at last, whichever that is. */
  *search() {
    const { g, C, kids } = this,
      p = g.player,
      ground = g.world.ground,
      w = yawTo(C, this.big.pos),
      at = (a, r) => {
        const x = C.x + Math.sin(w + a) * r,
          z = C.z + Math.cos(w + a) * r;
        return v3(x, ground.heightAt(x, z), z);
      };
    this.hint = "bet_8";
    g.mood.tune = { set: "play_mos", gains: null, fade: 1.5 };
    g.muffin.mode = "follow";
    // The others look as well, everywhere but in the right place
    for (const id in kids) {
      const b = kids[id];
      if (b.space !== "island" || b === this.big || !b.busy) continue;
      b.actor.lookAt(null);
      let t = Math.random() * 2;
      b.brain = (q, dt) => {
        if (g.cutscene || (t -= dt) > 0) return;
        t = 2.5 + Math.random() * 2.5;
        const s = at(Math.random() * TAU, 2 + Math.random() * 3.5);
        if (s.distanceTo(this.big.pos) > 2.4) b.go(s.x, s.z, { speed: 1.9, near: 0.3, timeout: 4, snap: false });
        b.actor.gesture(["think", "shrug", "point"][(Math.random() * 3) | 0]);
      };
      this.later(() => (b.brain = null));
    }
    const V = this.big;
    let step = 0;
    this.every((dt) => {
      // He dares not move his feet
      if (V !== this.big || g.cutscene || (step -= dt) > 0) return;
      step = 4 + Math.random() * 3;
      V.actor.gesture(["shrug", "hands", "think"][(Math.random() * 3) | 0]);
      V.actor.lookAt(() => p.pos);
    });
    const nut = acorn(),
      bell = bluebell();
    nut.scale.setScalar(1.05);
    const spots = [
      { m: nut, pos: at(2.05, 6.0), icon: "nut" },
      { m: bell, pos: at(-2.1, 6.2), icon: "bell" },
      { m: this.last, pos: this.last.position.clone(), icon: "mushroom" },
    ];
    for (const s of spots.slice(0, 2)) {
      this.put(s.m, s.pos);
      s.m.rotation.y = Math.atan2(C.x - s.pos.x, C.z - s.pos.z) - Math.PI / 2;
    }
    this.spots = spots;
    let looked = 0,
      last = null;
    this.every(() => {
      bell.bell.rotation.x = Math.sin(g.time * 1.3) * 0.05;
      bell.bell.rotation.z = Math.sin(g.time * 1.7) * 0.07;
    });
    for (const s of spots)
      s.off = this.later(
        g.act({
          space: "island",
          pos: s.pos,
          r: 2.7,
          prio: 1,
          icon: "eye",
          label: "Kig",
          when: () => !s.seen && !g.cutscene,
          run: () => ((s.seen = true), (last = s)),
        }),
      );
    while (looked < 3) {
      const near = spots.filter((s) => !s.seen).sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0];
      g.setGoal({ icon: "eye", x: near.pos.x, z: near.pos.z, count: looked, total: 3 });
      want(g, { pos: near.pos, press: "act", r: 2.3, space: "island" });
      last = null;
      let t = 0;
      yield (dt) => {
        t += dt;
        return last || (t > 1 && spots.filter((s) => !s.seen).sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0] !== near);
      };
      if (!last) continue;
      looked++;
      want(g, null);
      g.setGoal(null);
      if (looked === 3) break;
      yield* this.look2(last, looked);
      if (looked === 1) this.g.tell("bet_10", { prio: 2, actor: this.m });
    }
    this.place3 = last;
  }
  /** Down on the knees. The lens comes along, right down between the blades of grass. */
  *kneel(s, { d = 0.62, h = 0.13, a = 0.5 } = {}) {
    const { g } = this,
      p = g.player,
      w = yawTo(s.pos, p.pos),
      r = s.m === this.last ? 0.95 : 1.05,
      q = { x: s.pos.x + Math.sin(w) * (r + 0.55), z: s.pos.z + Math.cos(w) * (r + 0.55) },
      c = (this.spotted = v3(s.pos.x + Math.sin(w) * r, 0, s.pos.z + Math.cos(w) * r));
    c.y = g.world.ground.heightAt(c.x, c.z);
    c.yaw = w;
    const dent = { x: c.x, y: c.y, z: c.z, r: 1.7 };
    g.dents.add(dent);
    this.later(() => g.dents.delete(dent));
    g.brush.away = true;
    this.later(() => (g.brush.away = false));
    const walk = p.walkTo(q.x, q.z, { speed: 3, near: 0.1, face: w + Math.PI });
    yield* until(() => walk.done, 1.2);
    p.auto = null;
    p.place(q.x, q.z, w + Math.PI);
    g.muffin.beside();
    g.hero.lookAt(() => c);
    g.hero.gesture("kneel", { hold: true });
    this.kneels = true;
    const eye = [c.x + Math.sin(w + a) * d, c.y + h, c.z + Math.cos(w + a) * d];
    g.cam.cut(eye, [c.x, c.y + 0.1, c.z], 40);
    g.cam.film(d, 0.7);
    return { c, w };
  }
  /** Somebody else sits there. */
  *look2(s, n) {
    const { g, hq } = this,
      nogen = hq.monsters.nogen;
    yield* g.scene((function* () {
      const { c, w } = yield* this.kneel(s, n === 1 ? { a: 0.9, d: 0.75 } : { a: 0.75, d: 1.7, h: 0.4 });
      if (s.icon === "bell") g.audio.sfx("bell", { pos: c, rate: 1.7, gain: 0.5 }), g.audio.sfx("bell", { pos: c, rate: 2.1, gain: 0.35, delay: 0.25 });
      if (n === 1 || !nogen) {
        // A ladybird of the ordinary size. She has heard about her big sister
        const bug = new Ladybird(g, 0.17),
          x = Math.sin(w + 1.57),
          z = Math.cos(w + 1.57);
        this.later(() => bug.remove());
        bug.place({ x: c.x + x * 0.55, y: c.y + 0.02, z: c.z + z * 0.55 }, w - 1.57);
        bug.go(c.x + x * 0.02, c.z + z * 0.02, 0.32);
        for (let i = 0; i < 7; i++) g.audio.sfx("clock_tick", { pos: c, gain: 0.18, rate: 2.2, delay: 0.1 + i * 0.13 });
        yield beat(g, 1.75);
        bug.to = null;
        bug.yaw = w + 0.75;
        g.hero.feel("surprised");
        yield beat(g, 0.75);
        bug.fly(1.6);
        g.hero.feel("joy");
        yield beat(g, 1.0);
      } else {
        // Two eyes, and then all of somebody who has done it before
        const a = nogen.actor;
        this.later(() => nogen.space === "island" && hq.away(nogen));
        nogen.solid = false;
        nogen.hidden = false;
        nogen.brain = null;
        nogen.held = false;
        nogen.place(c.x - Math.sin(w) * 0.25, c.z - Math.cos(w) * 0.25, w + 0.3, null, "island");
        nogen.wasNear = undefined;
        a.shown = true;
        a.scaleNow = 1;
        a.vanish(true, true);
        a.eyes = 1;
        a.lookAt(() => g.engine.camera.position);
        g.audio.sfx("mos_giggle_2", { pos: c, rate: 1.45 });
        yield beat(g, 1.1);
        a.vanish(false);
        g.audio.sfx("stardust_4", { gain: 0.6 });
        yield beat(g, 0.4);
        yield* g.say("bet_b_4", { actor: a, mood: "scared", gesture: "no" });
        a.vanish(true);
        yield beat(g, 0.55);
        hq.away(nogen);
        a.vanish(false, true);
      }
      this.rise();
    }).call(this));
  }
  rise() {
    const { g } = this;
    g.hero.release("kneel");
    g.hero.lookAt(null);
    g.brush.away = false;
    this.kneels = false;
  }

  // --- Bette ------------------------------------------------------------------------------------------------------------------------
  /** For the big picture everybody stands round the child, who holds her up. */
  middle(who) {
    return this.fixed ? (this.mid = this.fixed) : super.middle(who);
  }
  tuck() {
    if (!this.fixed) return super.tuck();
    const m = this.g.muffin,
      c = this.fixed,
      a = c.yaw + 1.12;
    if (m.mode !== "scene") this.later(() => ((m.mode = "follow"), m.actor.lookAt(null)));
    m.mode = "scene";
    m.place(c.x + Math.sin(a) * 1.1, c.z + Math.cos(a) * 1.1, c.yaw + 0.1, null, "island");
    m.actor.lookAt(() => this.m.pos);
  }
  *found() {
    const { g, m, body: b, kids, place3: s } = this,
      p = g.player,
      cam = g.cam,
      A = (id) => kids[id].actor,
      V = this.big,
      v = V.actor;
    yield* g.scene((function* () {
      const { c, w } = yield* this.kneel(s, { a: 0.62, d: 0.5, h: 0.12 });
      b.solid = false;
      b.place(c.x, c.z, w + 0.25, null, "island");
      b.hidden = false;
      b.wasNear = undefined;
      m.shown = true;
      m.scaleNow = SMALL;
      m.cross = 1;
      m.lookAt(() => g.engine.camera.position);
      g.mood.tune = { set: "reunion", gains: null, fade: 2 };
      g.fx.burst(b.pos, 10, { y: 0.1, tile: [TILE.star, TILE.spark], colors: ["#ffd23c", "#ff6f9c"], size: 0.05, speed: 0.4 });
      yield* g.say("bet_12", { actor: m, mood: "angry", gesture: "stamp" });
      // Up she goes: on two flat hands she is as high as everybody else
      const f = p.yaw,
        ox = p.pos.x,
        oz = p.pos.z,
        floor = p.pos.y;
      let up = 0;
      const palm = () => v3(p.pos.x + Math.sin(p.yaw) * 0.355, p.pos.y + lerp(0.12, 0.62, up), p.pos.z + Math.cos(p.yaw) * 0.355),
        side = (k) => palm().add(v3(Math.cos(p.yaw) * 0.05 * k, -0.02, -Math.sin(p.yaw) * 0.05 * k));
      g.hero.hand("L", () => side(1)).hand("R", () => side(-1));
      this.later(() => g.hero.hand("L", null).hand("R", null));
      cam.cut([ox + Math.sin(f + 0.85) * 2.1, floor + 0.55, oz + Math.cos(f + 0.85) * 2.1], [ox + Math.sin(f) * 0.25, floor + 0.36, oz + Math.cos(f) * 0.25], 34);
      yield beat(g, 0.5);
      b.held = true;
      const from = m.pos.clone();
      g.audio.sfx("jump_2", { pos: m.pos, rate: 1.9, gain: 0.5 });
      yield* over(beat(g, 0.4), (k) => m.pos.lerpVectors(from, palm(), k).setY(lerp(from.y, palm().y, k) + Math.sin(Math.PI * k) * 0.16));
      const ride = this.every(() => {
        if (this.free || this.gone) return;
        m.pos.copy(palm());
        if (this.turn !== undefined) m.yaw = this.turn;
      });
      m.yaw = this.turn = f + Math.PI;
      g.hero.release("kneel");
      g.audio.sfx("stardust_3", { gain: 0.6 });
      g.hero.feel("love");
      g.hero.lookAt(() => m.pos.clone().setY(m.pos.y + 0.06));
      yield* over(beat(g, 0.9), (k) => (up = k), ease.inOut);
      // Over to where there is room for everybody
      const open = yawTo(s.pos, p.pos),
        x = s.pos.x + Math.sin(open) * 3.6,
        z = s.pos.z + Math.cos(open) * 3.6;
      p.place(x, z, open);
      this.mid = this.fixed = { x, y: p.pos.y, z, yaw: open };
      this.turn = open;
      for (const id in kids) if (kids[id] !== V) kids[id].brain = null;
      const back = open + 2.3;
      V.stop();
      V.place(x + Math.sin(back) * 5.6, z + Math.cos(back) * 5.6, back + Math.PI, null, "island");
      v.lookAt(() => m.pos);
      const wide = (o) => this.shot(0.3, 5.9, { high: 1.0, to: 1.95, fov: 56, tall: 1.4, ...o }),
        hand = (a = 0.42, d = 1.15) => this.shot(a, d, { high: 0.86, to: 0.66, fov: 30, toward: 0.32, tall: 1.05 });
      g.dents.add((this.dent2 = { x, y: p.pos.y, z, r: 2.4 }));
      this.later(() => g.dents.delete(this.dent2));
      wide();
      const ids = ALL.filter((id) => id !== "viggo");
      yield* this.everybody(m, { r: 1.35, ids });
      A("karla").lookAt(() => m.pos);
      this.look("karla");
      yield* g.say("bet_13", { mood: "love", gesture: "hands" });
      hand();
      m.lookAt(() => g.engine.camera.position);
      yield* g.say("bet_14", { actor: m, mood: "proud", gesture: "command" });
      yield beat(g, 0.3);
      this.shot(0.3, 0.92, { high: 0.78, to: 0.68, fov: 28, toward: 0.32, tall: 1.05 });
      m.cross = 0.35;
      yield* g.say("bet_15", { actor: m, mood: "sad", gesture: "shrug" });
      // From up there
      const head = () => v3(v.pos.x, v.pos.y + 0.78 * v.scaleNow, v.pos.z),
        // The side away from the thing she was under
        lens = v3(Math.sin(back) * 2.9 + Math.sin(back - 1.57) * 2.6, 1.7, Math.cos(back) * 2.9 + Math.cos(back - 1.57) * 2.6).add(head());
      cam.cut(lens, [lerp(x, V.pos.x, 0.16), p.pos.y + 1.0, lerp(z, V.pos.z, 0.16)], cam.portrait ? 58 : 50);
      yield* g.say("bet_16", { actor: v, mood: "happy" });
      this.look("selma");
      A("selma").lookAt(head);
      yield* g.say("bet_17", { mood: "angry", gesture: "hands" });
      A("selma").feel("joy");
      this.look("karla");
      yield* g.say("bet_18", { mood: "love", gesture: "point" });
      hand(0.5, 1.0);
      m.cross = 0;
      yield* g.say("bet_19", { actor: m, mood: "proud", gesture: "crown" });
      yield* this.feast(V, wide);
      ride();
    }).call(this));
  }
  /** Viggo has a cake in his rucksack. It has grown as well. */
  *feast(V, wide) {
    const { g, m, body: b, fixed: c, kids } = this,
      cam = g.cam,
      v = V.actor,
      p = g.player;
    cam.cut([V.pos.x + Math.sin(c.yaw) * 4.4, c.y + 3.1, V.pos.z + Math.cos(c.yaw) * 4.4], [V.pos.x, c.y + HIGH * 0.7, V.pos.z], 46);
    v.lookAt(() => p.pos);
    yield* g.say("bet_20", { actor: v, mood: "happy", gesture: "point" });
    // Boom
    const cake = slices(8),
      K = 5.4,
      a = c.yaw + 0.25,
      x = c.x + Math.sin(a) * 3.1,
      z = c.z + Math.cos(a) * 3.1,
      y = g.world.ground.heightAt(x, z);
    cake.scale.set(K, K * 1.55, K);
    this.put(cake, v3(x, y + 9, z));
    const look = (w, d, h, to, fov, toward = 1.6) => {
      const k = cam.portrait ? 1.35 : 1,
        lx = c.x + Math.sin(a) * toward,
        lz = c.z + Math.cos(a) * toward;
      cam.cut([lx + Math.sin(a + w) * d * k, c.y + h, lz + Math.cos(a + w) * d * k], [lx, c.y + to, lz], fov);
    };
    look(1.15, 6.4, 1.7, 0.8, 46);
    for (const id of this.ring) kids[id].actor.lookAt(() => cake.position);
    g.hero.lookAt(() => cake.position);
    yield* over(beat(g, 0.62), (k) => (cake.position.y = lerp(y + 9, y, k)), ease.in);
    g.audio.sfx("giant_step", { gain: 1 });
    g.audio.sfx("land_hard", { gain: 0.8, rate: 0.7 });
    cam.shake(0.7);
    g.fx.dust(cake.position, 26, "grass", 3.4);
    g.fx.burst(cake.position, 40, { y: 0.7, spread: 0.9, tile: TILE.crumb, colors: ["#ff9cc2", "#f2c27a", "#fff3da"], size: 0.14, speed: 3, add: 0, g: 7 });
    for (const id of this.ring) kids[id].actor.feel("surprised"), id !== "karla" && kids[id].hop(4.4);
    g.muffin.hop(4);
    p.actor.squash?.kick?.(-2);
    const sq = new Spring(0.72, 130, 7),
      wob = this.every((dt) => {
        const k = sq.step(Math.min(dt, 0.05), 1);
        cake.scale.set(K * (1.5 - k * 0.5), K * 1.55 * k, K * (1.5 - k * 0.5));
      });
    yield beat(g, 0.9);
    // She stands in front of it, and is not half as high as the icing
    this.turn = undefined;
    const edge = v3(c.x + Math.sin(a) * (3.1 - 0.21 * K - 0.32), 0, c.z + Math.cos(a) * (3.1 - 0.21 * K - 0.32));
    edge.y = g.world.ground.heightAt(edge.x, edge.z);
    const d3 = { x: edge.x, y: edge.y, z: edge.z, r: 1.6 };
    g.dents.add(d3);
    this.later(() => g.dents.delete(d3));
    yield* this.fly3(edge);
    m.yaw = a + 1.7;
    m.lookAt(() => cake.position.clone().setY(y + 0.7));
    const e = [edge.x + Math.sin(a + 2.05) * 1.25, edge.y + 0.24, edge.z + Math.cos(a + 2.05) * 1.25];
    cam.cut(e, [edge.x + Math.sin(a) * 0.14, edge.y + 0.3, edge.z + Math.cos(a) * 0.14], cam.portrait ? 44 : 38);
    m.feel("love");
    yield* g.say("bet_21", { actor: m, mood: "love", gesture: "cheer" });
    // Round and round it, faster than one can see
    look(0.95, 5.6, 1.5, 0.45, 42, 2.1);
    this.cheer(this.ring);
    let t = 0,
      n = 0;
    const R = 0.21 * K + 0.12,
      T = 3.1;
    b.held = true;
    yield (dt) => {
      dt = Math.min(dt, 0.05);
      t += g.fast ? 9 : dt;
      const w = a + Math.PI + t * 7.5,
        r = R * (1 - 0.55 * clamp((t - T * 0.6) / (T * 0.4)));
      m.pos.set(x + Math.sin(w) * r, y + 0.02 + Math.abs(Math.sin(t * 22)) * 0.05, z + Math.cos(w) * r);
      m.yaw = w + Math.PI / 2;
      while (n < 24 && t > (n / 24) * T) {
        const s = cake.children[((n / 3) | 0) % 8];
        s.bite(1 + (n % 3));
        if (n % 2 === 0) g.audio.sfx(`bite_${1 + (n % 3)}`, { pos: m.pos, rate: 1.25, vary: 0.1 });
        g.fx.burst(m.pos, 9, { y: 0.25, spread: 0.2, tile: TILE.crumb, colors: ["#ff9cc2", "#f2c27a", "#fff3da"], size: 0.11, speed: 2.2, add: 0, g: 7 });
        n++;
      }
      return t >= T;
    };
    wob();
    cake.removeFromParent();
    // … and there she sits
    m.full = 1;
    this.later(() => (m.full = 0));
    m.pos.copy(edge);
    m.yaw = a + Math.PI + 0.45;
    b.held = false;
    b.place(edge.x, edge.z, a + Math.PI + 0.45);
    m.lookAt(() => g.engine.camera.position);
    m.feel("asleep");
    cam.cut([edge.x + Math.sin(a + 2.6) * 0.75, edge.y + 0.16, edge.z + Math.cos(a + 2.6) * 0.75], [edge.x, edge.y + 0.09, edge.z], cam.portrait ? 40 : 32);
    yield beat(g, 0.75);
    m.feel("surprised");
    m.squash?.kick?.(2.5);
    g.audio.sfx("burp", { pos: m.pos, rate: 1.75 });
    g.fx.puff(m.pos, { n: 4, size: 0.1, color: "#fff1f6", y: 0.1 });
    yield beat(g, 0.5);
    m.feel("joy");
    yield beat(g, 0.5);
    // Now he may be small again
    m.gesture("command");
    m.yaw = yawTo(edge, V.pos);
    wide({ high: 1.0, to: 1.6 });
    g.audio.sfx("stardust_6", { gain: 0.8 });
    yield beat(g, 0.45);
    const S = v.scaleNow;
    g.fx.burst(V.pos, 50, { y: 2.2, spread: 1.4, tile: [TILE.star, TILE.spark], colors: ["#ff6f9c", "#ffd23c"], size: 0.35, speed: 2.4 });
    g.audio.sfx("bubble_shoot", { gain: 0.9, rate: 0.6 });
    const from = V.pos.clone(),
      to = this.places(1.35).find((q) => q.id === "viggo");
    yield* over(beat(g, 0.7), (k) => {
      v.scaleNow = lerp(S, 1, k);
      V.pos.x = lerp(from.x, to.x, k * k);
      V.pos.z = lerp(from.z, to.z, k * k);
    }, ease.inOut);
    V.r = 0.24;
    this.big = null;
    v.yaw = yawTo(V.pos, c);
    v.feel("joy");
    V.hop(3.5);
    g.fx.puff(V.pos, { n: 12, size: 0.5, color: "#ffd9e6", y: 0.4 });
    yield beat(g, 0.5);
    // Back on the hands: from there one can see everything
    m.full = 0.35;
    yield* this.fly3(null);
    this.turn = c.yaw;
    this.ring.push("viggo");
    for (const id of this.ring) kids[id].actor.lookAt(() => m.pos);
    g.hero.lookAt(() => m.pos.clone().setY(m.pos.y + 0.06));
    this.shot(0.3, 3.6, { high: 1.05, to: 0.62, fov: 44, tall: 1.4 });
    yield* this.friend();
    this.shot(0.42, 1.1, { high: 0.82, to: 0.68, fov: 30, toward: 0.32, tall: 1.05 });
    m.lookAt(() => g.engine.camera.position);
    yield* g.say("bet_22", { actor: m, mood: "proud", gesture: "command" });
    this.turn = undefined;
    this.gone = true;
    g.hero.hand("L", null).hand("R", null);
    b.held = false;
    g.sched.run(this.home());
    this.shot(0.3, 4.2, { high: 0.9, to: 1.5, fov: 52, tall: 1.4 });
    this.each((q) => (q.lookAt(() => m.pos), q.gesture("wave")));
    g.hero.lookAt(() => m.pos);
    g.hero.gesture("wave");
    yield beat(g, 2.6);
  }
  /** One long jump: to a place on the ground, or (null) back into the child's hands. */
  *fly3(to) {
    const { g, m, body: b, fixed: c } = this,
      p = g.player,
      from = m.pos.clone(),
      end = to ?? v3(c.x + Math.sin(p.yaw) * 0.36, c.y + 0.62, c.z + Math.cos(p.yaw) * 0.36);
    b.held = true;
    this.free = true;
    g.audio.sfx("jump_2", { pos: m.pos, rate: 1.9, gain: 0.6 });
    yield* over(beat(g, 0.55), (k) => m.pos.set(lerp(from.x, end.x, k), lerp(from.y, end.y, k) + Math.sin(Math.PI * k) * 0.7, lerp(from.z, end.z, k)));
    this.free = !!to;
  }

  // --- What she can do ------------------------------------------------------------------------------------------------------------
  /** As big as a house: the drones run away, everybody else is thrown into the air by every step, and the trees come up to the chin. */
  static effect(g) {
    const p = g.player,
      goals = [1.9, 3.1, 4.7],
      size = new Spring(1, 95, 8.5);
    let t = 0,
      n = 0;
    const off = g.on("step", (surface) => {
      if (p.size < 2) return;
      g.audio.sfx("giant_step", { pos: p.pos, gain: 0.42, rate: 1.25, vary: 0.08 });
      g.cam.shake(0.1);
      g.fx.dust(p.pos, 7, surface, p.size * 0.6);
      this.jolt(g, 9, 2.6);
    });
    const land = g.on("land", () => {
      if (p.size < 2) return;
      g.audio.sfx("giant_step", { pos: p.pos, gain: 0.95, rate: 0.9 });
      g.cam.shake(0.45);
      g.fx.ring(p.pos, "#fff6e4", 5, 0.2, 0.6);
      g.fx.dust(p.pos, 20, "grass", 3);
      this.jolt(g, 16, 4.8);
    });
    const stop = () => {
      off();
      land();
      const from = p.size;
      if (!g.space.outside || g.fast) return void (p.size = 1);
      g.audio.sfx("bubble_shoot", { pos: p.pos, gain: 0.7, rate: 0.6 });
      g.fx.burst(p.pos, 40, { y: 2, spread: 1, tile: [TILE.star, TILE.spark], colors: ["#ff6f9c", "#ffd23c"], size: 0.3, speed: 2.4 });
      g.sched.run((function* () {
        try {
          let k = 0;
          yield (dt) => {
            k = Math.min(1, k + dt / 0.7);
            p.size = lerp(from, 1, 1 - (1 - k) ** 3);
            return k >= 1 || !g.space.outside;
          };
        } finally {
          p.size = 1;
        }
      })());
    };
    stop.step = (dt) => {
      t += dt;
      // Grow! Grow! More!
      if (n < 3 && t > [0.1, 0.95, 1.75][n]) {
        size.target = goals[n++];
        g.audio.sfx(`sneeze_up_${n}`, { gain: 0.45, rate: 1.35 });
        g.audio.sfx("giant_rise", { gain: 0.3 + n * 0.12, rate: 1.9 - n * 0.2 });
        g.fx.puff(p.pos, { n: 8 + n * 4, size: 0.4 * goals[n - 1], color: "#ffd9e6", y: 0.3 });
        g.fx.burst(p.pos, 20, { y: goals[n - 1] * 0.4, spread: goals[n - 1] * 0.3, tile: [TILE.star, TILE.spark], colors: ["#ff6f9c", "#ffd23c"], size: 0.15 + 0.08 * n, speed: 2 + n });
        g.cam.shake(0.12 * n);
        g.hero.feel("joy");
        if (n === 3) g.hero.gesture("cheer");
      }
      p.size = Math.max(1, size.step(Math.min(dt, 0.05)));
    };
    return stop;
  }
  /** The ground shakes: whoever stands on it is in the air for a moment. */
  static jolt(g, r, v) {
    const p = g.player;
    for (const b of g.bodies) {
      if (b.space !== g.space.id || !b.grounded || b.held || b.hover || !b.actor.shown || b === g.muffin) continue;
      const d = b.dist(p.pos);
      if (d < r && d > 0.5) b.hop(v * (1 - (0.6 * d) / r));
    }
  }
  static *home(T, a) {
    const g = T.g;
    g.cam.focusOn(3, 0);
    T.A("karla").gesture("think");
    yield* T.say("bet_23", { mood: "surprised", far: true });
    a.gesture("command");
    yield* g.say("bet_24", { actor: a, mood: "angry" });
  }
}
