// The fifth hunt: somebody drops holes everywhere. Fie fell into one and came out of the cupboard, Viggo hangs on a signpost,
// and out on the meadow a yellow hat pops up, now here and now there. Whoever runs after her never gets there. But every hole
// leads to where she is. She has lost her teddy, her lamp and one boot, and it is all the fault of a pocket with a hole in it.
import { Hunt, ALL, strokes } from "../hunt.js";
import { beat, clamp, damp, ease, flat, lerp, over, until, v3, want, yawTo, TILE } from "../kit.js";
import { sph, lathe, toy } from "./things.js";
import { item } from "../../game/items.js";
import { paintGeo as P } from "../../game/brush.js";
import { ride, travel } from "../fall.js";
import * as THREE from "three";

const F = { x: -13, z: 70 }, // the meadow with the holes
  WAY = [[4, 22], [5.2, 39], [2, 67]],
  FIRST = { x: 5.2, z: 49 },
  SECOND = { x: 6.2, z: 58 },
  SIGN = { x: 10.5, z: 66 },
  HOLES = [[-13, 70], [-7.6, 67.0], [-8.4, 73.8], [-13.8, 76.0], [-18.8, 72.6], [-17.8, 66.2], [-12.4, 63.6]],
  LAWN = { x: 17, z: 2 },
  LOST = ["ball", "slipper", "teacup", "sponge", "carrot", "comb", "duck", "shell", "letter"];

/** The other end of a mole. */
const nose = () => toy([P(sph(0.021, 0, 0, 0, 1, 2.6, 1), "#ff8fb0"), P(sph(0.03, 0, 0.052, 0, 1.15, 0.85, 1), "#ff5f8f"), P(sph(0.007, 0.011, 0.07, 0.014), "#7a2a4a"), P(sph(0.007, -0.011, 0.07, 0.014), "#7a2a4a")]);
const tart = () => {
  const l = [P(lathe([[0.001, 0], [0.12, 0], [0.155, 0.05], [0.166, 0.062], [0.15, 0.066], [0.138, 0.052], [0.001, 0.052]]), "#d9984a"), P(new THREE.CylinderGeometry(0.139, 0.139, 0.01, 30).translate(0, 0.053, 0), "#b3204a")];
  for (let i = 0; i < 15; i++) l.push(P(sph(0.017, Math.sin(i * 0.419) * 0.108, 0.06, Math.cos(i * 0.419) * 0.108, 1, 0.8, 1, 10), i % 3 ? "#e2305c" : "#6d3fd0"));
  return toy(l);
};
const boot = () => toy([P(lathe([[0.001, 0], [0.05, 0], [0.052, 0.03], [0.046, 0.12], [0.05, 0.128], [0.04, 0.128], [0.036, 0.06], [0.001, 0.05]]), "#e33b3b"), P(sph(0.052, 0, 0.028, 0.045, 1, 0.62, 1.25), "#e33b3b"), P(new THREE.BoxGeometry(0.1, 0.014, 0.17).translate(0, 0.004, 0.03), "#7d1f27")]);
const lamp = () => toy([P(new THREE.CylinderGeometry(0.045, 0.036, 0.05, 20).rotateX(Math.PI / 2), "#ffce3a"), P(sph(0.037, 0, 0, 0.02, 1, 1, 0.5), "#fff7d2"), P(new THREE.TorusGeometry(0.046, 0.009, 8, 22).translate(0, 0, 0.026), "#c48a1c")]);
const teddy = () =>
  toy([P(sph(0.062, 0, 0.062, 0, 1, 1.05, 0.9), "#a8703e"), P(sph(0.052, 0, 0.158, 0), "#a8703e"), P(sph(0.022, 0, 0.146, 0.042, 1.1, 0.85, 0.8), "#e6c497"), P(sph(0.008, 0, 0.152, 0.06), "#3a2418"), P(sph(0.008, 0.02, 0.168, 0.046), "#22283f"), P(sph(0.011, -0.02, 0.168, 0.044, 1, 1, 0.5), "#3f8fe0"),
    ...[-1, 1].flatMap((s) => [P(sph(0.02, s * 0.04, 0.2, 0), "#a8703e"), P(sph(0.022, s * 0.068, 0.085, 0.02, 0.8, 1.4, 0.8), "#a8703e"), P(sph(0.026, s * 0.036, 0.016, 0.035, 0.9, 0.8, 1.3), "#a8703e")]),
    P(new THREE.TorusGeometry(0.043, 0.013, 8, 20).rotateX(Math.PI / 2).translate(0, 0.114, 0), "#3f8fe0"), P(new THREE.BoxGeometry(0.024, 0.06, 0.012).rotateZ(0.2).translate(0.03, 0.088, 0.05), "#3f8fe0")]);
const needle = () => toy([P(new THREE.CylinderGeometry(0.0045, 0.002, 0.2, 8), "#e8edf6"), P(new THREE.TorusGeometry(0.009, 0.0028, 6, 14).scale(0.7, 1.4, 1).translate(0, 0.107, 0), "#e8edf6"), P(new THREE.TorusGeometry(0.05, 0.0035, 6, 20, 3.6).translate(0.045, 0.12, 0), "#ffce3a")]);

export class HuldaHunt extends Hunt {
  static id = "hulda";
  static name = "Hulda";
  static title = "Hende med hul i lommen";
  static icon = "hole";
  static colour = "#9a86e0";
  static body = { radius: 0.32, speed: 2.2 };
  static nest = 0.62;
  static visit = ["hul_21"];
  static power = { time: 30, line: "hul_19", icon: "hole", stays: true };
  seen = { x: -8, z: 66 };
  k = -1; // the hole she is in
  up = 0; // how far she has come out of it
  upTo = 0;
  fled = 0;
  wait = 0;
  toss = 0;
  lost = [];

  // --- At the table ---------------------------------------------------------------------------------------------------------------
  /** Fie stands there, and then she does not. */
  *brief(T) {
    const { g, hq, kids } = this,
      { A } = T,
      H = g.holes,
      o = hq.room.origin,
      home = {},
      lie = (x, z, y = 0.035) => {
        const p = H.patch({ r: 0.001 });
        p.mesh.rotation.x = -Math.PI / 2;
        p.mesh.position.copy(hq.at(x, y, z));
        return p;
      },
      grow = function* (p, r, s = 0.4) {
        const a = p.r;
        g.audio.sfx(r > a ? "hole_open" : "hole_close", { pos: p.mesh.position, rate: 1.25 });
        yield* over(beat(g, s), (k) => (p.r = lerp(a, r, k)), r > a ? ease.outBack : ease.in);
      };
    this.later(() => H.clear());
    for (const id of ["fie", "anton", "viggo"]) home[id] = { x: kids[id].pos.x, z: kids[id].pos.z, yaw: A(id).yaw };
    const f = kids.fie,
      a = f.actor,
      x = f.pos.x - o.x,
      z = f.pos.z - o.z,
      one = lie(x, z);
    f.stop();
    f.held = true;
    f.solid = false;
    a.stopGestures();
    a.feel("happy");
    T.cut([x + 1.35, 1.5, z + 1.7], [x - 0.05, 0.38, z], 42, 1.2);
    a.yaw = yawTo(f.pos, hq.at(x + 1.35, 0, z + 1.7));
    a.gesture("wave");
    yield beat(g, 0.75);
    yield* grow(one, 0.43);
    a.stopGestures();
    a.lookAt(() => one.mesh.position);
    a.feel("surprised");
    yield beat(g, 0.45);
    a.gesture("whee");
    f.grounded = false;
    g.audio.sfx("hole_fall", { pos: f.pos });
    let v = 0;
    yield* until((dt) => ((v += 9 * dt), (f.pos.y -= v * dt), f.pos.y < o.y - 1.35), 1.2);
    T.look(() => one.mesh.position);
    for (const id of ["anton", "malle", "ib"]) A(id).feel("surprised");
    yield beat(g, 0.5);
    // … and out of the cupboard with the cakes on it, on her tummy
    const n = v3(-0.956, 0, 0.295),
      door = hq.at(3.8, 0.33, -1.2),
      two = H.patch({ r: 0.001 });
    two.mesh.position.copy(door);
    two.mesh.lookAt(v3().copy(door).add(n));
    T.cut([1.75, 0.92, 0.35], [3.3, 0.34, -1.0], 46, 1.2);
    yield* grow(two, 0.31, 0.3);
    a.lookAt(null);
    a.feel("joy");
    a.yaw = Math.atan2(n.x, n.z);
    a.tilt.x = 1.42;
    g.audio.sfx("hole_pop", { pos: door });
    yield* over(beat(g, 0.55), (k) => f.pos.copy(door).addScaledVector(n, lerp(-1.1, 0.42, k)).setY(lerp(door.y - 0.12, o.y + 0.12, k)), ease.out);
    g.audio.sfx("slide_loop", { pos: f.pos, gain: 0.4 })?.stop?.(0.3);
    yield* over(beat(g, 0.3), (k) => ((a.tilt.x = 1.42 * (1 - k)), f.pos.copy(door).addScaledVector(n, lerp(0.42, 0.95, k)).setY(lerp(o.y + 0.12, o.y, k))), ease.outBack);
    a.tilt.x = 0;
    f.grounded = true;
    a.stopGestures();
    T.close("fie", { yaw: -0.8, dist: 0.8 });
    g.sched.run(grow(two, 0.001, 0.3));
    yield* T.say("hul_b_1", { mood: "joy", gesture: "cheer" });
    // Anton looks down
    const b = T.put("anton", [x - 0.62, z + 0.2, yawTo({ x: x - 0.62, z: z + 0.2 }, { x, z })]);
    b.actor.stoop = 0.55;
    b.actor.lookAt(() => one.mesh.position);
    b.actor.feel("surprised");
    T.cut([x + 1.05, 0.5, z + 0.5], [x - 0.45, 0.42, z + 0.12], 42, 1.3);
    yield* T.say("hul_b_2", { mood: "surprised", gesture: null });
    b.actor.stoop = 0;
    // Viggo has a tart
    const V = A("viggo"),
      pie = tart(),
      sniff = nose(),
      three = H.patch({ r: 0.001 }),
      near = (dx, dy, dz) => v3(V.pos.x + Math.cos(V.yaw) * dx + Math.sin(V.yaw) * dz, V.pos.y + dy, V.pos.z - Math.sin(V.yaw) * dx + Math.cos(V.yaw) * dz),
      c = near(0, 0.46, 0.3);
    V.stopGestures();
    pie.position.copy(c);
    three.mesh.rotation.x = -Math.PI / 2;
    three.mesh.position.copy(c).y += 0.069;
    sniff.position.copy(c);
    sniff.visible = false;
    g.root.add(pie, sniff);
    V.hand("L", () => near(0.155, 0.485, 0.3)).hand("R", () => near(-0.155, 0.485, 0.3));
    V.lookAt(() => c);
    V.feel("happy");
    const eye = near(0.42, 1.12, 1.12),
      see = near(0, 0.58, 0.18);
    g.cam.cut(g.cam.back(eye.toArray(), see.toArray(), 1.35), see.toArray(), 38);
    try {
      yield beat(g, 0.45);
      yield* grow(three, 0.062, 0.3);
      V.feel("surprised");
      sniff.visible = true;
      g.audio.sfx("sniff", { pos: c, gain: 0.9 });
      yield* over(beat(g, 1.0), (k) => {
        sniff.position.y = c.y + 0.02 + 0.075 * Math.min(1, Math.sin(Math.min(1, k * 1.02) * Math.PI) * 1.8);
        sniff.rotation.set(Math.sin(k * 26) * 0.18, k * 2.4, Math.sin(k * 19) * 0.22);
      });
      sniff.visible = false;
      V.lookAt(() => g.engine.camera.position);
      yield* T.say("hul_b_3", { mood: "sad", gesture: null });
    } finally {
      V.hand("L", null).hand("R", null);
      V.lookAt(null);
      pie.removeFromParent();
      sniff.removeFromParent();
      three.remove();
    }
    // On the map there are holes too
    T.cut([-0.42, 1.12, -0.42], [0.0, 0.5, 0.36], 40, 1.2);
    const dots = [FIRST, SECOND, [-2, 58], [-12, 66], [-20, 74], [-8, 78], [26, 22], [-40, 48], [38, 60]].map((q) => {
      const p = H.patch({ r: 0.001 });
      p.mesh.rotation.x = -Math.PI / 2;
      p.mesh.position.copy(hq.room.map.where(q.x ?? q[0], q.z ?? q[1], 0.012));
      return p;
    });
    A("karla").lookAt(() => dots[3].mesh.position);
    g.sched.run((function* () { for (const [i, p] of dots.entries()) yield beat(g, 0.16), g.sched.run(grow(p, i % 3 ? 0.04 : 0.052, 0.2)); })());
    yield* T.say("hul_b_4", { mood: "surprised", gesture: "point" });
    A("karla").lookAt(null);
    const N = T.hole("nogen");
    N.lookAt(() => A("karla").pos);
    yield* g.say("hul_b_5", { actor: N, mood: "surprised", gesture: "no" });
    N.lookAt(null);
    for (const p of [one, ...dots]) g.sched.run(grow(p, 0.001, 0.3));
    for (const id in home) {
      const q = home[id],
        w = kids[id];
      w.held = false;
      w.actor.lookAt(null);
      w.actor.feel("happy");
      w.place(q.x, q.z, q.yaw, o.y, "hq");
      w.grounded = true;
    }
  }

  // --- Out there ---------------------------------------------------------------------------------------------------------------------
  *run() {
    const { g } = this,
      H = g.holes;
    H.onFall = (h) => this.fell(h);
    this.later(() => ((H.onFall = null), H.clear()));
    this.later(() => this.lost.splice(0).forEach((q) => q.mesh.removeFromParent()));
    yield* this.out({ big: [[14, -14], [21, -23], [30, -32], [40, -34]], twins: [[16, 0], [25, 3], [36, 1], [47, 2]], noor: [[2, 19], [8, 31], [10, 44], [6, 60], [12, 72]] });
    this.first = H.open(FIRST.x, FIRST.z, { r: 0.8, now: true, quiet: true, traps: false });
    this.second = H.open(SECOND.x, SECOND.z, { r: 0.8, now: true, quiet: true, traps: false, far: "#ffd98a" });
    yield* this.follow();
    yield* this.meadow();
    yield* this.face();
    yield* this.why();
    yield* this.fetch();
    yield* this.sew();
    yield* this.jump();
    g.story.powers.offer("hulda");
  }
  floor = (x, z) => this.g.world.ground.heightAt(x, z);
  get radius() {
    return 0.85;
  }

  *follow() {
    const { g } = this,
      p = g.player,
      go = (q, o) => (g.setGoal({ icon: "hole", x: q.x, z: q.z, ...o }), want(g, { pos: q, r: 1.4, space: "island" }));
    this.hint = "hul_1";
    g.mood.tune = { set: "sneeze_build", gains: null, fade: 1.5 };
    let told = false;
    for (const [x, z] of WAY.slice(0, 2)) {
      go({ x, z });
      yield () => {
        if (!told && p.pos.z > 12) (told = true), this.radio("hul_1");
        return g.space.id === "island" && !g.cutscene && p.grounded && (p.pos.z > z - 2 || flat(p.pos, F) < 16);
      };
    }
    want(g, null);
    g.setGoal(null);
    yield* this.mishaps();
    if (this.hang) {
      let help = false;
      const foot = v3(SIGN.x, this.floor(SIGN.x, SIGN.z), SIGN.z),
        off = g.act({ space: "island", pos: foot, r: 2.1, h: 1.6, prio: 3, icon: "hand", label: "Hjælp ham ned", when: () => !g.cutscene, run: () => (help = true) });
      this.later(off);
      g.setGoal({ icon: "hand", x: SIGN.x, z: SIGN.z });
      want(g, { pos: foot, press: "act", r: 1.8, space: "island" });
      this.hint = "hul_3";
      yield () => help || p.pos.z > SIGN.z + 12 || flat(p.pos, F) < 14;
      off();
      g.sched.run(this.unhook(help));
    }
    this.hint = "hul_1";
    for (const [x, z] of WAY.slice(2)) {
      go({ x, z });
      yield () => g.space.id === "island" && (flat(p.pos, { x, z }) < 4 || flat(p.pos, F) < 15);
    }
    want(g, null);
    g.setGoal(null);
    yield* until(() => (p.grounded || p.swimming) && !g.cutscene, 3);
  }
  has(id) {
    return this.mates.includes(id) && this.here(id, 14);
  }
  /** Selma sees a hole, and jumps. Viggo does not see one. (Alone, it is Muffin who does not.) */
  *mishaps() {
    const { g, kids, first, second } = this,
      H = g.holes,
      p = g.player,
      s = kids.selma,
      v = kids.viggo,
      a = v.actor,
      y = first.y,
      seen = (at, to, fov, k = 1.3) => {
        const q = g.cam.back(at, to, k);
        q[1] = Math.max(q[1], this.floor(q[0], q[2]) + 0.6);
        g.cam.cut(q, to, fov);
      };
    yield* g.scene(
      (function* () {
        p.place(first.x - 1.5, first.z - 4.9, 0.2);
        g.muffin.beside();
        g.hero.lookAt(() => first.pos);
        seen([first.x + 2.9, y + 1.75, first.z + 3.1], [first.x - 0.3, y + 0.35, first.z - 1.3], 48);
        if (!this.mates.length) {
          const m = g.muffin;
          m.place(first.x - 0.4, first.z - 2.6, 0.1, null, "island");
          m.busy = true;
          m.mode = "scene";
          yield beat(g, 0.5);
          yield m.go(first.x, first.z, { speed: 2.4, near: 0.3, timeout: 1.6 });
          g.hero.feel("surprised");
          g.hero.gesture("gasp");
          const fall = g.sched.run(H.drop(m, first, second, { hang: 0.35, wait: 0.7, up: 1.9 }));
          yield beat(g, 1.1);
          seen([second.x - 2.4, second.y + 0.9, second.z + 3.4], [second.x, second.y + 0.7, second.z], 46);
          yield* until(() => fall.done, 4);
          m.busy = false;
          m.mode = "follow";
          m.cheer();
          yield beat(g, 0.9);
          return;
        }
        for (const [b, x, z] of [[s, -0.35, -3.6], [v, 1.0, -4.4]]) {
          this.hq.stand(b);
          b.busy = true;
          b.solid = false;
          b.place(first.x + x, first.z + z, 0.05, null, "island");
          b.hidden = false;
          b.wasNear = undefined;
          b.actor.shown = true;
          b.actor.lookAt(null);
        }
        s.actor.feel("joy");
        g.sched.run(g.say("hul_2", { actor: s.actor, mood: "joy", gesture: "cheer" }));
        yield beat(g, 0.75);
        yield s.go(first.x, first.z - 0.75, { speed: 5.2, near: 0.2, timeout: 1.3 });
        s.hop(4.8);
        s.actor.gesture("whee");
        yield* over(beat(g, 0.22), (k) => s.pos.setZ(lerp(first.z - 0.75, first.z, k)));
        const fall = g.sched.run(H.drop(s, first, second, { hang: 0.12, wait: 0.8, up: 2.0, to: { x: second.x + 1.3, z: second.z - 0.5 } }));
        yield beat(g, 0.95);
        seen([second.x - 2.6, second.y + 0.75, second.z + 3.7], [second.x + 0.3, second.y + 0.95, second.z], 48);
        yield* until(() => fall.done, 4);
        s.actor.gesture("wave");
        yield beat(g, 0.55);
        // Somebody else is thinking of something else
        const q = { x: v.pos.x, z: v.pos.z };
        const vy = this.floor(q.x, q.z);
        seen([q.x + 1.25, vy + 1.0, q.z + 2.3], [q.x, vy + 0.42, q.z], 42);
        a.feel("neutral");
        a.gesture("think");
        yield beat(g, 0.55);
        const h = H.open(q.x, q.z, { r: 0.55, traps: false });
        yield beat(g, 0.45);
        a.stopGestures();
        a.lookAt(() => h.pos);
        a.feel("surprised");
        yield beat(g, 0.5);
        a.gesture("whee");
        b_fall(v);
        g.audio.sfx("hole_fall", { pos: h.pos });
        let w = 0;
        yield* until((dt) => ((w += 15 * dt), (v.pos.y -= w * dt), v.pos.y < h.y - 3), 1.5);
        H.close(h);
        yield beat(g, 0.25);
        // By his satchel
        this.hang = { t: 0, y: this.floor(SIGN.x, SIGN.z) + 1.18, yaw: yawTo(SIGN, SECOND) };
        v.place(SIGN.x, SIGN.z, this.hang.yaw, this.hang.y, "island");
        b_fall(v);
        a.stopGestures();
        a.feel("sad");
        a.lookAt(() => g.engine.camera.position);
        const L = [SIGN.x, this.hang.y + 0.62, SIGN.z],
          f = this.hang.yaw - 0.32;
        seen([SIGN.x + Math.sin(f) * 3.1, this.hang.y + 0.3, SIGN.z + Math.cos(f) * 3.1], L, 40, 1.4);
        yield beat(g, 0.45);
        yield* g.say("hul_3", { actor: a, mood: "sad" });
        yield beat(g, 0.3);
        a.lookAt(() => p.pos);
        s.busy = false;
        s.solid = true;
      }).call(this),
    );
    g.hero.lookAt(null);
  }
  /** Down he comes, and guess what is there. */
  *unhook(help) {
    const { g, kids } = this,
      H = g.holes,
      b = kids.viggo,
      a = b.actor,
      p = g.player;
    if (help) g.hero.gesture("give"), yield 0.25;
    this.hang = null;
    a.stopGestures();
    a.gesture("whee");
    g.audio.sfx("cloth_flap", { pos: b.pos, gain: 0.8 });
    const y = this.floor(SIGN.x + 0.55, SIGN.z + 0.35),
      q = help ? H.open(SIGN.x + 0.55, SIGN.z + 0.35, { r: 0.55, traps: false }) : null,
      { x: x0, y: y0, z: z0 } = b.pos;
    let v = 0;
    yield* until((dt) => {
      v += 12 * dt;
      b.pos.y -= v * dt;
      const k = clamp((y0 - b.pos.y) / 1.1);
      b.pos.x = lerp(x0, SIGN.x + 0.55, k);
      b.pos.z = lerp(z0, SIGN.z + 0.35, k);
      return b.pos.y < (q ? q.y - 3 : y);
    }, 2);
    a.tilt.set(0, 0, 0);
    if (q) {
      yield 0.5;
      const w = g.cam.yaw + Math.PI + 0.6,
        e = H.open(p.pos.x + Math.sin(w) * 2.6, p.pos.z + Math.cos(w) * 2.6, { r: 0.55, traps: false });
      H.close(q);
      yield 0.35;
      yield* H.pop(b, e, { to: { x: e.x + 0.95, z: e.z + 0.3 }, up: 1.4 });
      H.close(e);
      a.feel("neutral");
      a.gesture("shrug");
      g.fx.puff(b.pos, { n: 5, size: 0.3, color: "#e8dcc0", y: 0.4 });
      yield 0.9;
    }
    a.stopGestures();
    a.feel("happy");
    a.lookAt(null);
    b.held = b.busy = b.falling = false;
    b.solid = b.grounded = true;
  }

  // --- Now here, now there -----------------------------------------------------------------------------------------------------------
  show(k) {
    const { body: b, m } = this,
      h = this.hs[k];
    this.k = k;
    this.up = 0;
    this.upTo = 1;
    this.since = 0;
    b.solid = false;
    b.held = true;
    b.hidden = false;
    b.place(h.x, h.z, yawTo(h, this.g.player.pos), h.y - 1.4, "island");
    b.held = true;
    b.wasNear = undefined;
    m.shown = true;
    this.g.audio.sfx("hole_pop", { pos: h.pos, gain: 0.6, rate: 1.2 });
    if (this.game) this.aim();
  }
  duck() {
    const { g, m } = this,
      h = this.hs[this.k];
    if (!h || this.upTo === 0) return;
    this.upTo = 0;
    this.wait = 1.0;
    this.fled++;
    m.stopGestures();
    m.feel("surprised");
    g.fx.emote(m, TILE.bang, { color: "#ffd84d", y: 0.75 });
    g.audio.sfx("hole_fall", { pos: h.pos, gain: 0.5, rate: 1.35 });
  }
  /** The hole that is furthest from the child, but never the one everybody looks at already. */
  furthest() {
    const p = this.g.player.pos;
    let best = 0,
      d = -1;
    this.hs.forEach((h, i) => {
      const q = flat(h, p) + Math.random() * 1.5;
      if (i !== this.k && q > d) (d = q), (best = i);
    });
    return best;
  }
  /** Where the arrow points: at her, until one knows how it is done. */
  aim() {
    const { g } = this,
      p = g.player,
      h = this.trick ? this.hs.filter((q, i) => i !== this.k).sort((a, b) => flat(a, p.pos) - flat(b, p.pos))[0] : this.hs[Math.max(0, this.k)];
    if (!h || (this.aimed === h && g.goal)) return;
    this.aimed = h;
    g.setGoal({ icon: this.trick ? "hop" : "hole", x: h.x, z: h.z });
    want(g, { pos: h, r: this.trick ? 0.2 : 2.4, space: "island" });
  }
  act(dt) {
    const { g, m, body: b } = this,
      p = g.player,
      hang = this.hang;
    if (hang) {
      const v = this.kids.viggo;
      hang.t += dt;
      const w = hang.yaw,
        sway = 0.12 * Math.sin(hang.t * 2.1);
      v.pos.set(SIGN.x + Math.sin(w) * 0.44 + Math.cos(w) * sway, hang.y, SIGN.z + Math.cos(w) * 0.44 - Math.sin(w) * sway);
      v.actor.yaw = w + 0.18 * Math.sin(hang.t * 1.3);
      v.actor.tilt.z = -sway * 1.3;
    }
    for (const o of this.afloat ?? []) {
      o.t += dt;
      o.q.position.set(o.at.x + 0.04 * Math.sin(o.t * 0.8), o.at.y + 0.07 * Math.sin(o.t * 1.3), o.at.z + 0.04 * Math.cos(o.t * 0.7));
      o.q.rotation.y += dt * 0.5;
      o.q.rotation.x = 0.35 * Math.sin(o.t * 0.9 + o.i);
      o.q.rotation.z = 0.35 * Math.cos(o.t * 0.7 + o.i);
    }
    // What she throws out of her holes
    for (const q of this.lost) {
      if (q.lies) continue;
      q.v.y -= 11 * dt;
      q.mesh.position.addScaledVector(q.v, dt);
      q.mesh.rotation.x += q.w * dt;
      q.mesh.rotation.z += q.w * 0.7 * dt;
      const y = this.floor(q.mesh.position.x, q.mesh.position.z) + 0.06;
      if (q.v.y < 0 && q.mesh.position.y < y) {
        q.mesh.position.y = y;
        if (q.v.y < -2.2) q.v.set(q.v.x * 0.5, -q.v.y * 0.35, q.v.z * 0.5), g.audio.sfx(["land_soft_1", "land_soft_2"], { pos: q.mesh.position, gain: 0.3, rate: 1.6 });
        else q.lies = true;
      }
    }
    if (!this.hs || this.k < 0 || this.free) return;
    const h = this.hs[this.k];
    this.up = damp(this.up, this.upTo, this.upTo ? 9 : 13, dt);
    b.pos.set(h.x, h.y - 1.5 + 1.12 * this.up + 0.02 * Math.sin(g.time * 6) * this.up, h.z);
    b.grounded = true;
    if (this.upTo) {
      this.since += dt;
      if ((this.toss -= dt) < 0 && this.up > 0.8 && this.lost.length < 14) this.fling();
      if (!this.game || g.cutscene) return;
      this.aim();
      const d = flat(p.pos, h);
      m.lookAt(d < 6 ? () => p.pos : null);
      if (d < 3.1 && !this.falls && !p.unseen) this.duck();
    } else if (this.wait > 0 && (this.wait -= dt) <= 0) this.show(this.furthest());
  }
  fling() {
    const { g, m, body: b } = this,
      kind = LOST[(this.lost.length * 5 + 2) % LOST.length],
      mesh = item(kind, 1.5),
      w = Math.random() * 6.28;
    this.toss = 0.9 + Math.random() * 0.9;
    m.gesture("fling");
    mesh.position.set(b.pos.x, b.pos.y + 0.75, b.pos.z);
    g.root.add(mesh);
    this.lost.push({ mesh, v: v3(Math.sin(w) * 1.9, 4.2 + Math.random(), Math.cos(w) * 1.9), w: 6 + Math.random() * 5 });
    g.audio.sfx("rummage", { pos: b.pos, gain: 0.7, vary: 0.15 });
  }

  *meadow() {
    const { g, m, kids } = this,
      H = g.holes,
      p = g.player;
    this.hint = null;
    this.hs = [];
    yield* g.scene(
      (function* () {
        const y = this.floor(F.x, F.z),
          eye = [F.x + 10.5, y + 4.6, F.z - 9.5],
          see = [F.x, y + 0.2, F.z + 0.5];
        for (const h of [this.first, this.second]) H.close(h, true);
        g.cam.cut(g.cam.back(eye, see, 1.35), see, 46);
        g.sched.run(g.cam.move(g.cam.back([F.x + 8.5, y + 3.6, F.z - 8], see, 1.35), see, { fov: 44, time: beat(g, 3.2) }));
        g.hero.lookAt(() => ({ x: F.x, y, z: F.z }));
        yield beat(g, 0.3);
        for (const [x, z] of HOLES) this.hs.push(H.open(x, z, { r: this.radius, far: "#9ad6ff" })), yield beat(g, 0.14);
        yield beat(g, 0.5);
        this.show(3);
        yield beat(g, 1.1);
        const h = this.hs[3],
          w = yawTo(h, p.pos) + 0.35,
          q = (d, a, up) => [h.x + Math.sin(w + a) * d, h.y + up, h.z + Math.cos(w + a) * d];
        g.cam.cut(g.cam.back(q(2.5, 0, 0.75), q(0, 0, 0.3), 1.3), q(0, 0, 0.3), 38);
        m.yaw = w - 0.2;
        m.feel("sad");
        m.gesture("rummage");
        yield* g.say("hul_5", { actor: m, mood: "sad" });
        g.hero.lookAt(null);
      }).call(this),
    );
    this.radio("hul_6");
    this.hint = "hul_6";
    this.game = true;
    this.aim();
    let t = 0;
    // Nobody can catch her by running. Then somebody shows how it is done
    yield (dt) => {
      if (g.space.id === "island" && !g.cutscene) t += dt;
      if (!this.trick && !this.falls && (this.fled >= 2 || t > 22) && this.upTo && this.since > 0.6) (this.trick = true), g.sched.run(this.shows());
      return this.met;
    };
    this.game = false;
    this.hint = null;
    want(g, null);
    g.setGoal(null);
  }
  /** Into any hole, and out of hers. */
  *shows() {
    const { g, kids } = this,
      H = g.holes,
      b = this.has("selma") ? kids.selma : this.has("karla") ? kids.noor : g.muffin,
      near = this.hs.filter((q, i) => i !== this.k).sort((a, c) => b.dist(a) - b.dist(c))[0],
      q = this.hs[this.k];
    this.aim();
    if (!b.on || !near) return;
    b.busy = true;
    if (b.actor.shown && b !== g.muffin) {
      this.tell("hul_2", { mood: "joy" });
      yield b.go(near.x, near.z, { speed: 6.8, near: 0.35, timeout: 2.4, snap: true });
      b.hop?.(5);
      yield 0.25;
    }
    b.busy = false;
    if (this.falls || this.met) return;
    yield* H.drop(b, near, q, { hang: 0.25, wait: 0.35, up: 1.7 });
    if (this.falls || this.met) return;
    if (this.hs[this.k] === q && this.upTo) this.duck();
    if (b !== g.muffin) b.actor.gesture("point"), b.actor.feel("joy");
  }
  /** The hero has stepped into one of them. */
  *fell(h) {
    const { g, m, body: b } = this,
      H = g.holes,
      p = g.player;
    if (!this.game) {
      if (h === this.big) return yield* this.down(h);
      const to = h === this.first ? this.second : h === this.second ? this.first : H.other(h);
      return yield* H.through(h, to, { slow: !this.once, yaw: to === this.second ? 0.3 : null }), void (this.once = true);
    }
    this.falls = true;
    yield* g.scene(
      (function* () {
        yield* H.sink(h, { slow: !this.once });
        this.once = true;
        if (this.k < 0 || !this.upTo || this.hs[this.k] === h) this.show(this.hs.findIndex((q, i) => q !== h && i !== this.k));
        const q = this.hs[this.k],
          w = g.cam.yaw + 0.4,
          to = { x: q.x + Math.sin(w) * 1.55, z: q.z + Math.cos(w) * 1.55 },
          her = { x: q.x - Math.sin(w) * 1.45, z: q.z - Math.cos(w) * 1.45 };
        this.free = true;
        this.upTo = 0;
        b.held = true;
        b.pos.set(q.x, q.y - 0.4, q.z);
        m.stopGestures();
        m.lookAt(null);
        this.home = q;
        const side = [Math.cos(w), -Math.sin(w)],
          sees = [q.x, q.y + 0.75, q.z],
          mine = (d, up) => [q.x + side[0] * d + Math.sin(w) * 0.9, q.y + up, q.z + side[1] * d + Math.cos(w) * 0.9];
        // Right under her
        g.sched.run((function* () {
          yield beat(g, 0.33);
          m.feel("surprised");
          m.gesture("cheer");
          m.slip = 1;
          yield* H.pop(b, q, { to: her, up: 2.1, yaw: w });
          b.held = true;
          b.grounded = true;
          m.stopGestures();
        })());
        g.setSpace("island");
        g.cam.cut(g.cam.back(mine(4.6, 1.35), sees, 1.35), sees, 46);
        yield* H.rise(q, { to, yaw: w + Math.PI, up: 1.5, cam: false });
        yield* until(() => b.grounded && b.pos.y < q.y + 0.6, 1);
        this.met = true;
      }).call(this),
    );
  }

  // --- Face to face --------------------------------------------------------------------------------------------------------------------
  both({ a = 1.0, d = 4.1, ...o } = {}) {
    this.shot(a, d, { high: 1.45, to: 0.42, fov: 42, toward: 1.45, tall: 1.4, ...o });
  }
  wide({ a = 0.95, d = 5.4, ...o } = {}) {
    this.shot(a, d, { high: 2.2, to: 0.45, fov: 46, toward: 1.0, tall: 1.3, ...o });
  }
  her({ a = 0.42, d = 1.45, high = 0.62, to = 0.5, fov = 36, seconds = 0 } = {}) {
    this.shot(a, d, { high, to, fov, seconds, tall: 1.3 });
  }
  *face() {
    const { g, m, body: b } = this,
      p = g.player;
    yield* g.scene(
      (function* () {
        g.mood.tune = { set: "explore_pencil", gains: null, fade: 1.5 };
        this.clearing(m, 2.6);
        b.held = false;
        b.solid = false;
        b.place(b.pos.x, b.pos.z, this.mid.yaw, null, "island");
        p.yaw = this.mid.yaw + Math.PI;
        g.hero.lookAt(() => m);
        g.hero.feel("happy");
        this.her();
        m.feel("angry");
        m.gesture("specs");
        m.lookAt(() => p.pos);
        yield beat(g, 0.45);
        m.slip = 0;
        yield* g.say("hul_4", { actor: m, mood: "surprised" });
        // Then her nose finds out something
        m.sniff = 1;
        g.audio.sfx("sniff", { pos: b.pos });
        yield beat(g, 0.5);
        this.both();
        yield* this.cake({ eat: 4 });
        m.sniff = 0;
      }).call(this),
    );
  }

  *why() {
    const { g, m, body: b, kids } = this,
      H = g.holes,
      A = (id) => kids[id].actor,
      p = g.player;
    yield* g.scene(
      (function* () {
        this.her({ a: 0.35, d: 1.25, high: 0.55, to: 0.52, fov: 34 });
        m.feel("sad");
        yield beat(g, 0.3);
        yield* g.say("hul_7", { actor: m, mood: "sad", gesture: "shrug" });
        g.fx.burst(m.pos, 4, { y: 0.55, tile: TILE.drop, color: "#8fd0ff", size: 0.07, speed: 0.5, up: 0.8, g: 5, life: 0.7, add: 0 });
        // All the other holes shut, one after the other
        this.wide();
        g.sched.run((function* () { for (const h of [...this.hs]) if (h !== this.home) H.close(h), yield beat(g, 0.09); }).call(this));
        yield* this.everybody(m, { r: 2.15 });
        this.look("karla", { yaw: 0.35 });
        yield* this.say("hul_8", { mood: "happy", gesture: "talk1" });
        // She turns the pocket, and guess what falls out
        const turned = m.yaw + 1.12;
        m.face(turned);
        this.shot(1.02, 1.95, { high: 1.0, to: 0.26, fov: 45, tall: 1.3 });
        m.lookAt(() => g.engine.camera.position);
        const line = g.sched.run(g.say("hul_9", { actor: m, mood: "sad", gesture: "shrug" }));
        yield beat(g, 1.3);
        for (let i = 0; i < 3; i++) this.plop(i), yield beat(g, 0.42);
        yield* until(() => line.done, 6);
        // One of them rolls all the way to Bo
        const bo = kids.bo,
          at = { x: bo.pos.x, z: bo.pos.z, yaw: bo.actor.yaw };
        this.look("bo", { yaw: -0.25, fov: 44, down: 0.12 });
        m.face(this.mid.yaw);
        yield beat(g, 0.25);
        const hole = H.open(at.x, at.z, { r: 0.52, traps: false });
        A("bo").feel("surprised");
        yield beat(g, 0.5);
        yield* H.drop(bo, hole, hole, { hang: 0.2, wait: 0.5, to: at, up: 1.7 });
        bo.busy = true;
        bo.actor.yaw = at.yaw;
        H.close(hole);
        A("bo").gesture("shrug");
        yield beat(g, 0.45);
        // The one who looks at things properly is Viggo
        A("viggo").gesture("point");
        A("viggo").lookAt(() => m.pos);
        this.look("viggo", { yaw: -0.3 });
        yield* this.say("hul_10", { mood: "neutral", gesture: "point" });
        m.face((m.yaw = turned)); // so that the edge of her hole is not in front of it
        this.pocket();
        m.lookAt(null);
        m.gesture("rummage");
        yield beat(g, 1.3);
        m.face((m.yaw = this.mid.yaw));
        this.her();
        m.lookAt(() => p.pos);
        m.feel("surprised");
        yield* g.say("hul_11", { actor: m, mood: "surprised", gesture: "cheer" });
        for (const q of this.flats ?? []) H.close(q, true);
      }).call(this),
    );
  }
  /** Where the pocket is, in the world. */
  bag() {
    return v3().setFromMatrixPosition(this.m.j.pocket.matrixWorld);
  }
  pocket(seconds = 0) {
    const { g, m } = this,
      q = this.bag(),
      w = m.yaw + 0.25,
      k = g.cam.portrait ? 1.35 : 1;
    g.cam.cut([q.x + Math.sin(w) * 0.86 * k, q.y + 0.03, q.z + Math.cos(w) * 0.86 * k], [q.x, q.y + 0.03, q.z], 30, seconds);
    g.cam.film(0.86 * k, 0.4);
  }
  /** A hole, about as big as a biscuit: it falls, it rolls, it lies down, and then the grass has one as well. */
  plop(i) {
    const { g, m } = this,
      p = g.holes.patch({ r: 0.05 }),
      from = this.bag(),
      w = m.yaw + [0.45, -0.1, 0.75][i],
      far = [0.5, 0.78, 1.0][i],
      to = v3(from.x + Math.sin(w) * far, 0, from.z + Math.cos(w) * far);
    to.y = this.floor(to.x, to.z) + 0.05;
    g.audio.sfx("hole_open", { pos: from, gain: 0.6, rate: 1.8 + i * 0.15 });
    g.sched.run((function* () {
      p.flop = 1;
      yield* over(beat(g, 0.5), (k) => {
        p.mesh.position.set(lerp(from.x, to.x, k), lerp(from.y, to.y, k * k) + 0.12 * Math.sin(k * Math.PI), lerp(from.z, to.z, k));
        p.mesh.rotation.set(-Math.PI / 2 + (1 - k) * 2.4, w, 0);
        p.r = lerp(0.05, 0.12, k);
      });
      p.remove();
      const h = g.holes.open(to.x, to.z, { r: 0.2, traps: false, quiet: true });
      g.audio.sfx("hole_close", { pos: to, gain: 0.35, rate: 1.7 });
      (this.flats ??= []).push(h);
    }).call(this));
  }

  /** Down in her hole lies everything that has fallen out of the pocket. */
  *fetch() {
    const { g, m, body: b, kids, home: h } = this,
      p = g.player,
      hero = g.hero,
      things = [boot(), lamp(), teddy()],
      w = this.mid.yaw,
      eye = (s, d, up) => [h.x + Math.sin(w + s) * d, h.y + up, h.z + Math.cos(w + s) * d];
    this.afloat = things.map((q, i) => {
      const a = w + 1.0 + i * 2.1;
      q.scale.setScalar(1.7);
      q.rotation.set(0.4 * i, i * 1.7, 0.6 - i * 0.5);
      this.put(q);
      return { q, i, t: i * 2, at: v3(h.x + Math.sin(a) * 0.33, h.y - 0.42 - [0.06, 0.16, 0][i], h.z + Math.cos(a) * 0.33) };
    });
    yield* g.scene(
      (function* () {
        const s = kids.selma,
          at = { x: h.x + Math.sin(w + 1.62) * 1.12, z: h.z + Math.cos(w + 1.62) * 1.12 };
        this.hq.stand(s);
        s.busy = true;
        s.solid = false;
        s.place(at.x, at.z, yawTo(at, h), null, "island");
        s.actor.stoop = 0.6;
        s.actor.lookAt(() => ({ x: h.x, y: h.y - 1, z: h.z }));
        const c = eye(2.3, 1.5, 1.55),
          to = [h.x + Math.sin(w + 1.62) * 0.35, h.y - 0.12, h.z + Math.cos(w + 1.62) * 0.35];
        g.cam.cut(g.cam.back(c, to, 1.25), to, 46);
        yield* this.say("hul_12", { mood: "joy", gesture: "point" });
        s.actor.stoop = 0;
        s.actor.lookAt(() => m.pos);
        const [o] = this.places(2.15).filter((k) => k.id === "selma");
        s.place(o.x, o.z, yawTo(o, m.pos), null, "island");
        // Everybody wants to see
        p.place(h.x + Math.sin(w) * 1.3, h.z + Math.cos(w) * 1.3, w + Math.PI);
        hero.stoop = 0.5;
        hero.lookAt(() => ({ x: h.x, y: h.y - 0.8, z: h.z }));
        m.lookAt(() => ({ x: h.x, y: h.y - 0.6, z: h.z }));
      }).call(this),
    );
    const free = p.lock();
    p.aloft = "still";
    this.both({ a: 0.8, d: 2.75, high: 2.25, to: 0.05, fov: 45 });
    try {
      const joint = [() => v3(m.pos.x, m.pos.y + 0.1, m.pos.z), () => v3(m.pos.x, m.pos.y + 0.72, m.pos.z), () => v3(m.pos.x + Math.sin(m.yaw) * 0.25, m.pos.y + 0.36, m.pos.z + Math.cos(m.yaw) * 0.25)],
        key = ["welly", "lamp", "bamse"];
      yield* strokes(g, {
        n: 3,
        icon: "hand",
        label: "Træk op",
        gap: 1.25,
        back: false,
        stroke: (i) => {
          const q = things[i];
          hero.stopGestures();
          hero.gesture("pick");
          g.audio.sfx(["swing_1", "swing_2"], { pos: h.pos, gain: 0.7 });
          g.sched.run((function* () {
            yield beat(g, 0.3);
            this.afloat = this.afloat.filter((o) => o.q !== q);
            const from = q.position.clone(),
              spin = q.rotation.clone();
            g.audio.sfx("hole_pop", { pos: h.pos, rate: 0.95 + 0.1 * i });
            yield* over(beat(g, 0.72), (k) => {
              const to = joint[i]();
              q.position.set(lerp(from.x, to.x, k * k), lerp(from.y, to.y, k) + 1.55 * Math.sin(k * Math.PI), lerp(from.z, to.z, k * k));
              q.rotation.set(spin.x + k * 9, spin.y + k * 5, spin.z);
              q.scale.setScalar(lerp(1.7, 1.05, k));
            });
            q.visible = false;
            m.has[key[i]] = 1;
            m.squash?.kick?.(1.6);
            m.feel("joy");
            m.gesture(i === 2 ? "hug" : "cheer");
            g.audio.sfx(["cloth_flap", "lantern", "fluff_1"][i], { pos: b.pos, gain: 0.9 });
            g.fx.burst(b.pos, 10, { y: 0.4, tile: TILE.star, colors: ["#ffd84d", "#fff3c4", "#c9b6ff"], size: 0.14, speed: 1.6, up: 1.6, life: 0.6, add: true });
          }).call(this));
        },
      });
      yield beat(g, 1.15);
    } finally {
      p.aloft = false;
      hero.stoop = 0;
      hero.lookAt(() => m);
      free();
    }
    yield* g.scene(
      (function* () {
        this.her({ a: 0.3, d: 1.4, high: 0.45, to: 0.42, fov: 36 });
        m.feel("love");
        m.gesture("hug", { hold: true });
        g.fx.hearts(b.pos, 7, 0.7);
        yield* g.say("hul_13", { actor: m, mood: "love" });
        this.each((a) => (a.feel("love"), a.gesture("cheer")));
        yield beat(g, 0.5);
      }).call(this),
    );
  }

  /** Three stitches, and the holes stay where they belong. */
  *sew() {
    const { g, m, kids, home: h } = this,
      H = g.holes,
      v = kids.viggo,
      a = v.actor,
      p = g.player,
      pin = needle();
    yield* g.scene(
      (function* () {
        H.close(h);
        const w = m.yaw + 0.75,
          at = { x: m.pos.x + Math.sin(w) * 0.92, z: m.pos.z + Math.cos(w) * 0.92 };
        m.stopGestures();
        this.look("viggo", { yaw: -0.3 });
        yield* this.say("hul_14", { mood: "happy", gesture: "talk2" });
        this.hq.stand(v);
        v.busy = true;
        v.solid = false;
        v.place(at.x, at.z, yawTo(at, m.pos), null, "island");
        a.stoop = 0.35;
        a.lookAt(() => this.bag());
        m.lookAt(() => a.pos);
      }).call(this),
    );
    this.pocket();
    const free = p.lock(),
      place = (k, i) => {
        // In at the one side of the hole, out at the other
        const q = this.bag(),
          s = Math.sin(m.yaw),
          c = Math.cos(m.yaw),
          x = lerp(-0.05, 0.05, k),
          up = 0.025 - i * 0.025 + 0.05 * Math.sin(k * Math.PI);
        pin.position.set(q.x + c * x + s * (0.07 + 0.05 * Math.sin(k * Math.PI)), q.y + up, q.z - s * x + c * (0.07 + 0.05 * Math.sin(k * Math.PI)));
        pin.rotation.set(0, m.yaw, 1.2 - k * 2.4, "YXZ");
      };
    p.aloft = "still";
    this.put(pin);
    pin.scale.setScalar(0.75);
    place(0, 0);
    try {
      yield* strokes(g, {
        n: 3,
        icon: "needle",
        label: "Sy",
        gap: 0.75,
        back: false,
        stroke: (i) => {
          g.audio.sfx("grey_needle", { pos: m.pos, gain: 0.9, rate: 1 + i * 0.08 });
          g.sched.run((function* () {
            yield* over(beat(g, 0.42), (k) => place(k, i), ease.inOut);
            m.has.sewn = i + 1;
            g.audio.sfx("ribbon_pull", { pos: m.pos, gain: 0.5, rate: 1.4 });
            g.fx.burst(this.bag(), 5, { y: 0, tile: TILE.spark, color: "#fff3c4", size: 0.06, speed: 0.6, life: 0.4 });
            if (i < 2) yield* over(beat(g, 0.2), (k) => place(1 - k, i + 1));
          }).call(this));
        },
      });
      yield beat(g, 0.9);
    } finally {
      pin.removeFromParent();
      a.stoop = 0;
      p.aloft = false;
      free();
    }
    yield* g.scene(
      (function* () {
        this.shot(-0.45, 2.0, { high: 0.75, to: 0.5, fov: 38, tall: 1.3 });
        m.lookAt(() => a.pos);
        yield* g.say("hul_15", { actor: m, mood: "sly", gesture: "point" });
        const [q] = this.places(2.15).filter((o) => o.id === "viggo");
        a.lookAt(() => m.pos);
        v.place(q.x, q.z, yawTo(q, m.pos), null, "island");
        p.place(m.pos.x + Math.sin(this.mid.yaw) * 1.75, m.pos.z + Math.cos(this.mid.yaw) * 1.75, this.mid.yaw + Math.PI);
        this.wide({ toward: 0.5, d: 5 });
        m.lookAt(() => p.pos);
        yield* this.friend();
      }).call(this),
    );
  }

  // --- Home the short way -------------------------------------------------------------------------------------------------------------
  *jump() {
    const { g, m, kids, body: b } = this,
      H = g.holes,
      p = g.player,
      w = this.mid.yaw + 0.15,
      at = { x: b.pos.x + Math.sin(w) * 4.6, z: b.pos.z + Math.cos(w) * 4.6 };
    yield* g.scene(
      (function* () {
        // The very big one
        this.her({ a: 0.6, d: 2.1, high: 0.8, to: 0.45, fov: 42 });
        m.lookAt(null);
        m.gesture("rummage");
        g.audio.sfx("rummage", { pos: b.pos });
        yield beat(g, 0.7);
        yield* this.throwing(b, at, 1.55);
        this.wide({ toward: 2.7, d: 6.2, high: 3.0, to: 0.25 });
        yield beat(g, 0.25);
        m.lookAt(() => p.pos);
        yield* g.say("hul_20", { actor: m, mood: "sly", gesture: "point" });
        this.each((a, id, q) => id !== "karla" && q.hop(4));
      }).call(this),
    );
    this.big = this.thrown;
    g.setGoal({ icon: "hop", x: this.big.x, z: this.big.z });
    want(g, { pos: this.big, r: 0.3, space: "island" });
    this.hint = "hul_20";
    yield () => this.landed;
    this.hint = null;
  }
  /** Like a pancake through the air. It grows on the way. */
  *throwing(b, to, r, far = "#ffe0b0") {
    const { g } = this;
    this.thrown = yield* fling(g, b, to, { r, far });
  }
  /** Everybody after the child, all the way home. */
  *down(h) {
    const { g, kids, body: b, m } = this,
      H = g.holes,
      p = g.player;
    want(g, null);
    g.setGoal(null);
    yield* g.scene(
      (function* () {
        // The child first
        [...ALL, "hulda"].forEach((id, i) => {
          const q = kids[id] ?? b,
            a = q.actor,
            s = q.pos.clone();
          q.busy = q.held = true;
          a.feel("joy");
          a.gesture("whee");
          g.sched.run((function* () {
            yield beat(g, 0.6 + i * 0.08);
            yield* over(beat(g, 0.62), (k) => q.pos.set(lerp(s.x, h.x, k), lerp(s.y, h.y - 0.6, k * k) + 1.3 * Math.sin(k * Math.PI), lerp(s.z, h.z, k)));
            q.pos.y = h.y - 3;
          })());
        });
        yield* H.sink(h, { slow: true });
        yield beat(g, 0.3);
        for (const q of this.lost.splice(0)) q.mesh.removeFromParent();
        yield* ride(g, { seconds: 6.4, mates: [...ALL.map((id) => kids[id]), b], far: "#ffe0b0", crumbs: 16 });
        H.clear();
        g.setSpace("island");
        g.mood.snapLight = true;
        const up = H.open(LAWN.x, LAWN.z, { r: 1.15, now: true, quiet: true, traps: false }),
          w = 0.15;
        // Like popcorn
        const pops = [...ALL, "hulda"].map((id, i) => {
          const q = kids[id] ?? b,
            a = w - 0.75 - ((i + 1) * 4.6) / (ALL.length + 2),
            R = 2.6 + (i % 2) * 0.45;
          q.place(up.x, up.z, 0, up.y - 5, "island");
          q.held = true;
          q.actor.shown = true;
          q.hidden = false;
          return g.sched.run((function* () {
            yield beat(g, 1.0 + i * 0.2);
            yield* H.pop(q, up, { to: { x: up.x + Math.sin(a) * R, z: up.z + Math.cos(a) * R }, up: 1.7 + Math.random() * 0.8 });
            q.held = false;
            q.busy = true;
            q.actor.stopGestures();
            q.actor.gesture("cheer");
            q.actor.face(a + Math.PI);
          })());
        });
        g.mood.tune = null;
        yield* H.rise(up, { to: { x: up.x + Math.sin(w) * 2.4, z: up.z + Math.cos(w) * 2.4 }, yaw: w, up: 1.8 });
        g.cam.cut(g.cam.back([up.x + Math.sin(w - 0.2) * 7.2, up.y + 2.6, up.z + Math.cos(w - 0.2) * 7.2], [up.x, up.y + 0.8, up.z], 1.25), [up.x, up.y + 0.8, up.z], 48);
        yield* until(() => pops.every((q) => q.done), 4);
        p.yaw = w + Math.PI;
        this.each((a) => a.gesture("cheer"), ALL);
        yield beat(g, 0.5);
        // She has one foot in it already
        this.middle(m);
        m.lookAt(() => p.pos);
        m.face((m.yaw = this.mid.yaw));
        this.her({ a: -0.4, d: 1.5 });
        yield* g.say("hul_16", { actor: m, mood: "joy", gesture: "wave" });
        g.sched.run((function* () {
          b.held = true;
          const s = b.pos.clone();
          m.gesture("wave", { hold: true });
          yield* over(beat(g, 0.55), (k) => b.pos.set(lerp(s.x, up.x, k), lerp(s.y, up.y + 0.1, k) + 0.9 * Math.sin(k * Math.PI), lerp(s.z, up.z, k)));
          g.audio.sfx("hole_fall", { pos: up.pos });
          yield* over(beat(g, 0.5), (k) => (b.pos.y = up.y + 0.1 - 3.4 * k * k));
          H.close(up);
          b.held = false;
          this.hq.away(b);
        }).call(this));
        this.shot(1.0, 4.6, { high: 1.8, to: 0.4, fov: 46, toward: 1.2, tall: 1.3 });
        yield beat(g, 1.7);
        g.hero.lookAt(null);
        g.cam.behind(p.yaw);
        for (const id of ALL) kids[id].busy = false;
      }).call(this),
    );
    this.over = this.landed = true;
  }

  // --- With the whistle -----------------------------------------------------------------------------------------------------------------
  /** A hole to anywhere one has been. She throws it, one jumps in. */
  static effect(g, a, powers) {
    const st = g.story,
      H = g.holes,
      p = g.player,
      b = st.hq.monsters.hulda,
      places = PLACES.filter((o) => (!o.when || g.did(o.when)) && !(o.id === "hjem" && g.space.id === "shop")),
      was = H.onFall;
    let to = null,
      hole = null,
      gone = false,
      busy = null,
      trip = false,
      sign = null,
      t = 0;
    a.lookAt(() => p.pos);
    a.has.welly = a.has.lamp = 1;
    a.has.sewn = 3;
    g.ui.powers(places.map((o) => ({ id: o.id, img: `sted_${o.id}`, text: o.name })), (id) => (to = places.find((o) => o.id === id)));
    const leave = () => {
      if (gone) return;
      gone = true;
      H.onFall = was;
      busy?.cancel();
      a.lookAt(null);
      if (b.space === "none" || (b.space === "hq" && g.space.id === "hq")) return;
      // Behind the child's back she just goes
      if (g.cutscene) return void g.sched.run((function* () { yield 1.4; st.hq.away(b); })());
      g.fx.puff(b.pos, { n: 10, size: 0.45, color: "#9a86e0", y: 0.4 });
      st.hq.away(b);
    };
    const stop = () => {
      if (!trip && hole) H.close(hole); // nobody is on the way through it, so it must not stay behind
      if (sign && g.goal === sign) g.setGoal(null), g.cutscene || st.resume(); // back to whatever one was on the way to
      if (!to) g.ui.powers(null);
      leave();
    };
    stop.step = (dt, o) => {
      t += dt;
      if (to && !busy) {
        o.t = 0;
        const r = g.space.outside ? 0.85 : 0.5,
          q = H.room(r, g.space.outside ? 2.3 : 1.15) ?? { x: p.pos.x + Math.sin(p.yaw) * 1.2, z: p.pos.z + Math.cos(p.yaw) * 1.2 };
        busy = g.sched.run((function* () {
          a.gesture("rummage");
          g.audio.sfx("rummage", { pos: b.pos });
          yield 0.45;
          hole = yield* fling(g, b, q, { r, far: to.far });
          g.setGoal((sign = { icon: "hop", x: hole.x, z: hole.z, space: g.space.id }));
          a.gesture("point");
          if (!g.did("pw_hop") || Math.random() < 0.4) g.tell("hul_20", { prio: 2, actor: a, mood: "sly" });
          g.mark("pw_hop");
        })());
        H.onFall = (h) => (h === hole ? go(h) : null);
      }
    };
    function* go(h) {
      trip = true;
      g.setGoal(null);
      const T = to;
      yield* travel(g, h, T, { seconds: 3.6, keep: false, before: () => powers.on?.id === "hulda" && powers.stop() });
      st.resume();
    }
    if (g.fast) to = places[0];
    return stop;
  }

  // --- When she has moved in --------------------------------------------------------------------------------------------------------------
  /** Is she at home? Yes. And there. And there. */
  static *home(T, a) {
    const { g } = T,
      hq = g.story.hq,
      b = hq.monsters.hulda,
      H = g.holes;
    a.has.welly = a.has.lamp = a.has.bamse = 1;
    a.has.sewn = 3;
    T.close("karla", { yaw: 0.3 });
    T.A("karla").lookAt(() => a.pos);
    yield* T.say("hul_17", { mood: "happy", gesture: "talk1" });
    const back = { p: b.pos.clone(), yaw: a.yaw, held: b.held },
      wide = g.cam.portrait ? 0.42 : 1,
      spots = [[-1.2 * wide, 2.95, 0.45], [1.15 * wide, 2.85, -0.4], [0.05, 3.4, 0]],
      list = [];
    b.held = true;
    try {
      const line = g.sched.run((function* () { yield beat(g, 0.35); yield* g.say("hul_18", { actor: a, mood: "joy" }); })());
      T.cut([0.1, 1.02, 4.72], [0, 0.3, 2.5], 54, 1);
      for (const [x, z, yaw] of spots) {
        const q = H.patch({ r: 0.001 });
        list.push(q);
        q.mesh.rotation.x = -Math.PI / 2;
        q.mesh.position.copy(hq.at(x, 0.035, z));
        b.pos.copy(hq.at(x, -1.2, z));
        a.yaw = yaw;
        g.audio.sfx("hole_open", { pos: b.pos, rate: 1.3 });
        yield* over(beat(g, 0.18), (k) => (q.r = 0.4 * k), ease.out);
        g.audio.sfx("hole_pop", { pos: b.pos, gain: 0.7, rate: 1.15 });
        a.gesture("cheer");
        yield* over(beat(g, 0.22), (k) => (b.pos.y = hq.room.origin.y - 1.2 + 1.02 * k), ease.outBack);
        yield beat(g, 0.55);
        yield* over(beat(g, 0.18), (k) => (b.pos.y = hq.room.origin.y - 0.18 - 1.0 * k), ease.in);
        g.sched.run((function* () { yield* over(beat(g, 0.2), (k) => (q.r = 0.4 * (1 - k) + 0.001)); q.remove(); })());
      }
      yield* until(() => line.done, 4);
    } finally {
      for (const q of list) q.remove();
      b.pos.copy(back.p);
      a.yaw = back.yaw;
      b.held = back.held;
    }
    T.hole("hulda", 1.4);
    a.stopGestures();
    a.feel("joy");
    a.gesture("wave");
    yield beat(g, 1.2);
  }
}

/** From now on nobody but the story moves this one. */
function b_fall(b) {
  b.held = b.falling = true;
  b.grounded = false;
  b.wasNear = undefined;
}
/** Out of the pocket and through the air, spinning. When it lands it is a hole. Returns it. */
function* fling(g, b, to, { r = 0.85, far = "#8fd0ff" } = {}) {
  const a = b.actor,
    H = g.holes,
    out = g.space.outside,
    y = out ? g.world.ground.heightAt(to.x, to.z) : g.space.floor(to.x, to.z, g.player.pos.y + 0.2) + 0.035,
    s = v3(b.pos.x, b.pos.y + 0.55, b.pos.z),
    w = yawTo(b.pos, to),
    disc = H.patch({ r: 0.16, far });
  s.x += Math.sin(w) * 0.3;
  s.z += Math.cos(w) * 0.3;
  a.yaw = w;
  a.stopGestures();
  a.gesture("fling");
  disc.flop = 1;
  g.audio.sfx("cloth_flap", { pos: s, gain: 0.9, rate: 0.9 });
  try {
    yield* over(beat(g, 0.72), (k) => {
      disc.mesh.position.set(lerp(s.x, to.x, k), lerp(s.y, y + 0.06, k) + 1.15 * Math.sin(k * Math.PI), lerp(s.z, to.z, k));
      disc.mesh.rotation.set(-Math.PI / 2 + 0.5 * Math.sin(k * Math.PI), w, k * 14, "YXZ");
      disc.r = lerp(0.16, r * 0.95, k);
    });
  } finally {
    disc.remove(); // also when somebody interrupts her
  }
  g.cam.shake?.(0.15);
  return H.open(to.x, to.z, { r, far, traps: false, now: true, y });
}

/** Where a hole can lead to. One can only go where one has been. */
export const PLACES = [
  { id: "hjem", name: "Hjem", x: 0, z: 4.7, yaw: Math.PI, far: "#ffe0b0" },
  { id: "hq", name: "Hovedkvarteret", x: LAWN.x, z: LAWN.z, yaw: Math.PI, far: "#ffc4de" },
  { id: "forest", name: "Skoven", when: "seen_forest", x: -121, z: 26, yaw: -1.6, far: "#a8e08a" },
  { id: "meadow", name: "Engen", when: "seen_meadow", x: 60, z: 112, yaw: 0, far: "#fff08a" },
  { id: "beach", name: "Stranden", when: "seen_beach", x: 188, z: 26, yaw: 1.2, far: "#9fe6ff" },
  { id: "bog", name: "Mosen", when: "seen_bog", x: 96, z: -76, yaw: 2.4, far: "#8fe0c0" },
  { id: "mountain", name: "Bjerget", when: "seen_mountain", x: -92, z: -104, yaw: 3.0, far: "#dfeaff" },
  { id: "dark", name: "Den mørke skov", when: "seen_dark", x: 10, z: -160, yaw: 3.1, far: "#b6a0ff" },
];
