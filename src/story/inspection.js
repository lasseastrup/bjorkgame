// Hr. Grå comes to inspect the pet shop. Under the rug somebody is having a very hard time
// keeping quiet.
import { want, beat, flat, yawTo, until, over, pick, v3, TILE, lerp, ease, all, race, atWord } from "./kit.js";

export class Inspection {
  constructor(story) {
    this.story = story;
    this.game = story.game;
  }
  *run() {
    const g = this.game,
      st = this.story,
      home = st.home,
      s = home.shop,
      p = g.player,
      cam = g.cam,
      M = home.mormor,
      m = M.actor,
      G2 = st.graa,
      a = G2.actor;
    st.locked = true;
    // The conch rings by itself
    g.audio.sfx("conch");
    g.hero.gesture("gasp");
    yield beat(g, 0.9);
    yield* g.say("ins_1");
    const rug = s.spot("hatch"),
      O = s.origin;
    const bumps = [1, 2, 3].map((i) => s.spots[`bump${i}`] ?? { x: rug.x + (i - 2) * 0.55, y: 0, z: rug.z + (i === 2 ? 0.35 : -0.15) });
    yield* g.enter("shop", { x: rug.x + 1.7, z: rug.z + 1.0, y: s.spot("doorIn").y }, { yaw: -2.3, before: () => { s.rug?.(1); s.hatch?.(0); } });
    M.at(s.spot("mormor"));
    m.knitting = 0;
    G2.space = "none";
    g.mood.tune = { set: "graa", gains: { graa: 0.5 } };
    const book = s.spot("doorIn");
    yield* g.scene(
      function* () {
        // The rug goes back, everybody looks innocent
        const near = v3(rug.x - 1.1, 0, rug.z + 0.5);
        M.place(near.x, near.z, yawTo(near, rug));
        cam.cut([rug.x + 1.2, 2.5, rug.z + 4.2], [rug.x, 0.4, rug.z], 42);
        yield beat(g, 0.3);
        g.audio.sfx("rug");
        m.gesture("throw", { speed: 0.8 });
        yield* over(beat(g, 0.7), (t) => s.rug?.(1 - t), ease.inOut);
        // Muffin has an idea: a muffin among the muffins
        const plate = s.spots.muffins;
        if (plate) {
          g.muffin.mode = "scene";
          g.muffin.held = true;
          g.muffin.actor.place(plate.x, plate.y, plate.z, Math.PI * 0.1);
          g.muffin.actor.scaleNow = 0.5;
          g.muffin.actor.feel("asleep");
          cam.cut([plate.x + 0.5, plate.y + 0.6, plate.z + 1.5], [plate.x, plate.y + 0.14, plate.z], 32);
          g.audio.sfx("muffin_chirp_4", { pos: plate });
          yield beat(g, 1.3);
        }
        // Enter Hr. Grå
        g.mood.tune = { set: "graa" };
        g.audio.sfx("knock");
        cam.cut([O.x + 0.9, 1.7, O.z + 1.4], [book.x, 1.1, book.z], 40);
        yield beat(g, 0.8);
        g.audio.sfx("door_creak");
        s.door?.(1);
        g.audio.sfx("bell");
        G2.place(book.x, book.z + 0.5, Math.PI, book.y, "shop");
        a.shown = true;
        a.colour = 0;
        a.feel("angry");
        G2.solid = false;
        const there = G2.go(rug.x + 0.5, rug.z + 1.9, { speed: 1.3, near: 0.2, timeout: g.fast ? 0.02 : 5 });
        // Straight at us, nose first; then we see him stride across the rug
        yield* until(() => G2.pos.z > O.z + 0.2, g.fast ? 0.02 : 3.2);
        cam.cut([rug.x - 1.35, 1.35, rug.z - 2.5], [rug.x + 0.45, 0.95, rug.z + 1.3], 48);
        yield there;
        s.door?.(0);
        a.facePoint(p.pos);
        a.yaw = a.yawGoal; // the lens looks him in the face at once
        p.yaw = yawTo(p.pos, G2.pos);
        m.facePoint(G2.pos);
        cam.close(a, { yaw: 0.35, dist: 1.05, height: -0.12, fov: 32 });
        yield* g.say("ins_2", { mood: "angry", gesture: "point" });
        cam.two(m, a, { side: 1, dist: 1.15, onto: 0.35 });
        yield* g.say("ins_3", { mood: "guilty", gesture: "shrug" });
        // The parrot has never been able to keep a secret
        const k = s.spots.kaptajn,
          kp = g.cast.kaptajn;
        if (k) cam.cut([k.x + 0.8, k.y + 0.2, k.z + 1.4], [k.x, k.y + 0.15, k.z], 32);
        kp?.feel?.("sly");
        g.audio.sfx("parrot_squawk_1", { pos: k });
        yield* g.say("ins_4", { mood: "joy" });
        cam.close(a, { yaw: -0.3, dist: 0.95, fov: 32 });
        a.gesture("gasp");
        yield* g.say("ins_5", { mood: "surprised" });
        cam.close(m, { yaw: 0.3, dist: 1.0 });
        yield* g.say("ins_6", { mood: "guilty", gesture: "talk2" });
        cam.close(a, { yaw: 0.35, dist: 1.0 });
        a.holding = "notes";
        a.writing = 1;
        yield* g.say("ins_7", { mood: "angry" });
        // And then the rug begins to live. He is looking at his notes; the others are not.
        cam.cut([rug.x + 1.0, 1.75, rug.z - 3.3], [rug.x + 0.05, 0.47, rug.z + 0.1], 50);
        g.sched.run(cam.move([rug.x + 0.75, 1.6, rug.z - 3.0], [rug.x + 0.05, 0.47, rug.z + 0.1], { time: 3, fov: 49 }));
        yield beat(g, 0.35);
        s.bump?.(1, 1);
        g.audio.sfx("mos_giggle_2", { pos: rug, gain: 0.6, rate: 1.4 });
        m.lookAt(rug);
        g.hero.lookAt(rug);
        yield beat(g, 0.7);
        s.bump?.(1, 0), s.bump?.(3, 1);
        yield beat(g, 0.7);
        m.lookAt(null), g.hero.lookAt(null);
        a.writing = 0;
        a.holding = "case";
        cam.two(m, g.hero, { side: -1, dist: 1.1, onto: 0.3 });
        yield* g.say("ins_8", { mood: "scared", gesture: "shh" });
      }.call(this),
    );
    yield* this.stamp(bumps, rug, G2);
    yield* g.scene(this.truth(rug, G2, M, bumps));
    g.mark("inspected");
    s.bump?.(1, 0), s.bump?.(2, 0), s.bump?.(3, 0);
    G2.space = "none";
    a.shown = false;
    M.at(s.spot("mormor"));
    m.knitting = 1;
    g.muffin.held = false;
    g.muffin.mode = "follow";
    g.muffin.beside();
    g.muffin.actor.feel("happy");
    g.mood.tune = null;
    st.locked = false;
  }
  /** Something is moving under the rug: stand on it, before he turns round. */
  *stamp(bumps, rug, G2) {
    const g = this.game,
      s = this.story.home.shop,
      p = g.player,
      a = G2.actor;
    g.mood.tune = { set: "graa", gains: { graa: 0.8 } };
    // He walks about, tapping on things with his pen
    const O = s.origin,
      tour = [[O.x + 2.6, 0.4], [O.x + 1.6, 1.6], [O.x - 2.0, 1.7], [O.x - 2.4, 0.2], [O.x + 0.6, 1.9]];
    let i = 0,
      wait = 0;
    G2.brain = (b, dt) => {
      if (b.target) return;
      if ((wait -= dt) > 0) return;
      wait = 1.2 + Math.random();
      const q = tour[i++ % tour.length];
      b.go(q[0], q[1], { speed: 1.1, near: 0.25, timeout: 4, snap: false });
      a.gesture("think");
    };
    const order = [0, 2, 1, 0, 2];
    let n = 0,
      up = 0,
      k = [0, 0, 0],
      gig = 0;
    g.goalLine = "ins_8";
    try {
      yield (dt) => {
        const c = order[n],
          b = bumps[c];
        up += dt;
        for (let j = 0; j < 3; j++) {
          const on = j === c ? Math.min(1, up * 2) * (0.75 + 0.25 * Math.sin(g.time * 7)) : 0;
          k[j] = lerp(k[j], on, Math.min(1, dt * 9));
          s.bump?.(j + 1, k[j]);
        }
        want(g, { pos: b, r: 0.25, space: "shop" });
        g.setGoal({ icon: "paw", x: b.x, z: b.z, space: "shop", count: n, total: order.length, say: "ins_8" });
        if ((gig -= dt) < 0) {
          gig = 1.7;
          g.audio.sfx(["mos_giggle_1", "mos_giggle_3", "mos_giggle_4"], { pos: b, gain: 0.8, rate: 1.3 });
          g.fx.emote({ pos: v3(b.x, 0.1, b.z), headHeight: 0.3 }, TILE.what, { color: "#fff0b0", y: 0.4 });
        }
        if (flat(p.pos, b) < 0.55) {
          n++;
          up = -0.35;
          g.audio.sfx("bubble_pop_2", { pos: b, rate: 0.7 });
          g.audio.sfx("land_soft_1", { pos: b });
          g.fx.puff(b, { color: "#f0d8b0", n: 7, size: 0.25 });
          g.hero.land(1);
          g.tell(`num_${n}`, { prio: 3 });
          a.gesture("no");
          if (n >= order.length) return true;
        }
        return false;
      };
    } finally {
      want(g, null);
      g.setGoal(null);
      G2.brain = null;
      G2.stop();
      for (let j = 1; j <= 3; j++) s.bump?.(j, 0);
    }
  }
  *truth(rug, G2, M, bumps) {
    const g = this.game,
      s = this.story.home.shop,
      p = g.player,
      a = G2.actor,
      m = M.actor,
      cam = g.cam;
    // The hero stands in the middle of the rug and smiles as well as anybody can
    p.place(rug.x, rug.z, 0, s.spot("doorIn").y);
    const at = v3(rug.x + 0.3, 0, rug.z + 1.75);
    G2.go(at.x, at.z, { speed: 1.4, near: 0.2, timeout: g.fast ? 0.02 : 4 });
    cam.cut([rug.x + 2.5, 1.5, rug.z + 2.7], [rug.x + 0.1, 0.8, rug.z + 0.7], 42);
    yield beat(g, 1.0);
    a.facePoint(p.pos);
    p.yaw = yawTo(p.pos, at);
    g.hero.feel("happy");
    M.place(rug.x - 1.5, rug.z + 0.5, yawTo({ x: rug.x - 1.5, z: rug.z + 0.5 }, at));
    cam.two(a, g.hero, { side: -1, dist: 1.0, onto: 0.5 });
    a.gesture("point");
    g.sched.run(g.say("ins_9", { mood: "angry" }));
    yield* atWord(g, 7);
    // … and then it comes. From below.
    g.mood.tune = { set: null };
    yield beat(g, 0.7);
    g.audio.sfx("prut_giant", { pos: rug });
    g.cam.shake(0.65);
    g.hero.feel("surprised");
    p.vel.y = 3.4;
    p.grounded = false;
    for (let i = 1; i <= 3; i++) s.bump?.(i, 1);
    s.wobble?.(2);
    g.fx.puff(rug, { color: "#ffb066", n: 26, size: 0.6, y: 0.1, speed: 2.4, up: 0.8 });
    yield beat(g, 0.45);
    for (let i = 1; i <= 3; i++) s.bump?.(i, 0);
    yield beat(g, 1.1);
    a.gesture("gasp");
    cam.close(a, { yaw: 0.3, dist: 0.95, height: -0.08 });
    yield* g.say("ins_10", { mood: "surprised" });
    // Who did it? The child decides.
    g.hero.feel("surprised");
    m.lookAt(g.hero);
    const from = [rug.x - 0.75, 0.78, rug.z + 0.1],
      to = [rug.x - 0.7, 0.76, rug.z + 0.1];
    cam.cut(cam.back([rug.x - 0.75, 1.15, rug.z + 3.05], from), from, 43);
    g.sched.run(cam.move(cam.back([rug.x - 0.7, 1.05, rug.z + 2.65], to, 1.9), to, { time: 6, fov: 40 }));
    p.yaw = -0.12;
    const k = yield* g.ui.choose([{ icon: "paw", img: "nulle", text: "Kaninen!" }, { icon: "heart", img: "mormor", text: "Mormor!" }, { icon: "hand", img: null, text: "Det var mig!" }]);
    if (k === 0) {
      const n = g.cast.nulle;
      if (n) {
        cam.close(n, { yaw: 0.35, dist: 1.5, height: 0.62, fov: 36 });
        n.feel?.("surprised");
      }
      m.gesture("point");
      yield* g.say("ins_a", { mood: "guilty" });
    } else if (k === 1) {
      cam.close(m, { yaw: 0.25, dist: 1.05 });
      m.gesture("shrug");
      yield* g.say("ins_b", { mood: "guilty" });
    } else {
      cam.two(m, g.hero, { side: 1, dist: 1.05, onto: 0.55 });
      g.hero.gesture("wave");
      g.hero.feel("joy");
      yield* g.say("ins_c", { mood: "sly" });
    }
    g.mark("fart_by", k + 1);
    g.mood.tune = { set: "graa" };
    cam.close(a, { yaw: -0.35, dist: 1.0 });
    g.fx.add({ x: a.pos.x + 0.3, y: a.pos.y + 1.2, z: a.pos.z + 0.4, vx: 0.2, vy: 0.1, sway: 0.4, life: 3, size: 0.4, tile: TILE.puff, color: "#cfe07a", a: 0.5, add: 0 });
    yield* g.say("ins_11", { mood: "angry", gesture: "no" });
    // On his way out he sees a child's drawing of a boy and a big lilac cat
    const d = s.spots.drawing;
    if (d) {
      const w = d.yaw ?? 0;
      cam.cut([d.x - 0.5, 1.5, d.z + 0.75], [rug.x + 1.5, 1.18, rug.z + 0.2], 42); // as the drawing sees him coming
      a.lookAt(d);
      yield G2.go(lerp(d.x, rug.x, 0.45), lerp(d.z, rug.z, 0.45), { speed: 1.4, near: 0.4, timeout: g.fast ? 0.02 : 4 });
      a.facePoint(d);
      a.feel("surprised");
      yield beat(g, 0.5);
      g.mood.tune = { set: "reunion", gains: { reunion: 0.55 } };
      cam.cut([d.x + Math.sin(w) * 1.5 + 0.2, d.y + 0.05, d.z + Math.cos(w) * 1.5], [d.x, d.y, d.z], 32);
      yield beat(g, 1.8);
      cam.close(a, { yaw: 0.4, dist: 0.95 });
    }
    a.feel("sad");
    yield* g.say("ins_12", { mood: "sad" });
    a.lookAt(null);
    yield beat(g, 0.3);
    a.feel("angry");
    g.mood.tune = { set: "graa", gains: { graa: 0.7 } };
    const out = s.spot("doorIn");
    cam.cut([rug.x + 1.6, 1.8, rug.z - 1.4], [out.x, 1.0, out.z], 44);
    yield G2.go(out.x, out.z - 0.2, { speed: 1.8, near: 0.3, timeout: g.fast ? 0.02 : 4 });
    a.facePoint(p.pos);
    yield* g.say("ins_13", { mood: "angry", gesture: "point" });
    s.door?.(1);
    g.audio.sfx("bell");
    yield beat(g, 0.4);
    G2.place(0, 0, 0, -50);
    a.shown = false;
    s.door?.(0);
    g.audio.sfx("door_creak");
    g.mood.tune = { set: null };
    yield beat(g, 0.9);
    cam.cut([rug.x + 0.8, 1.2, rug.z + 2.8], [rug.x - 0.3, 0.5, rug.z], 42);
    if (g.hasFriend("prut")) {
      g.audio.sfx("prut_b", { pos: rug, gain: 0.5 });
      yield* g.say("ins_14", { actor: null });
      g.hero.gesture("laugh");
      yield beat(g, 0.5);
    }
    // Everybody can breathe again
    p.place(rug.x + 0.15, rug.z + 0.25, 0.1, 0);
    m.facePoint({ x: p.pos.x + 0.3, z: p.pos.z + 1.6 });
    m.lookAt(g.hero);
    g.hero.lookAt(m);
    g.hero.feel("joy");
    if (cam.portrait) {
      // On an upright phone they stand close together
      M.place(rug.x - 0.62, rug.z + 0.3, 0.2);
      cam.cut([rug.x - 0.2, 1.1, rug.z + 2.75], [rug.x - 0.24, 0.74, rug.z + 0.25], 48);
    } else {
      cam.cut([rug.x + 0.1, 1.02, rug.z + 3.0], [rug.x - 0.5, 0.8, rug.z + 0.2], 40);
      g.sched.run(cam.move([rug.x + 0.02, 0.98, rug.z + 2.7], [rug.x - 0.5, 0.8, rug.z + 0.2], { time: 5, fov: 38 }));
    }
    m.gesture("laugh");
    g.muffin.actor.feel("joy");
    yield* g.say("ins_15", { mood: "joy" });
    g.hero.gesture("cheer");
    yield beat(g, 0.5);
    void bumps;
  }
}
export { until, all, race, pick };
