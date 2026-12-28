// The seventh hunt: it rains indoors. Under the ceiling sits a cloud no larger than a cushion, in red rubber boots, and it
// cries, for it has lost its mother. She lives over the mountain. So they blow it home: down through the gorge, over the
// tallest spruce and across the field, and when it dares, all of them blow at once, and it goes up where the large clouds are.
import { Hunt, ALL, hold, strokes, wrapAngle as wrap } from "../hunt.js";
import { beat, clamp, damp, ease, flat, lerp, over, smooth, until, v3, want, yawTo, TAU, THREE, TILE } from "../kit.js";
import { Spring } from "../../core/math.js";
import { Bed, Paraply, Road, sph, toy } from "./things.js";
import { PEAK, OVERHEAD } from "../skymor.js";
import { Gusts } from "../../render/gust.js";
import { Rainbow } from "../../render/rain.js";
import { paintGeo as P } from "../../game/brush.js";
import { SEVEN } from "../../game/weather.js";
import { G } from "../../render/globals.js";

const TREE = { x: -38.94, z: -50.96, h: 10.1 }, // the spruce at the end of the gorge
  FIELD = { x: -4, z: -70 }, // where everybody blows
  AWAY = v3(84, 0, 42).normalize(), // from there to here
  NEST = { x: -66, y: 54, z: -108, yaw: 1.02 }, // where he finds her
  FACE = Math.atan2(0.6, 0.8), // she sits on the field with the mountain behind her
  MORNING = 10.4,
  LAWN = { x: 17, z: 2 }, // in front of the muffin
  WAY = [[9.2, -6.9], [5, -8.8], [-4, -10.2], [-13, -11.4], [-22.4, -20.4], [-31, -29], [-36.2, -36.6], [-37.3, -43], [-37.9, -47.2]],
  OVER = [[TREE.x, TREE.z], [-28, -56.5], [-15, -64.6], [FIELD.x, FIELD.z]],
  DROPS = ["#9fd8ff", "#c9ecff", "#7cbcf2"],
  FLOWERS = ["#ff6f91", "#ffd23c", "#ffffff", "#8f7bea", "#ff9a3c", "#5cb8f2", "#ff8fd0"],
  LEAVES = ["#2f6b4a", "#4f8f58", "#3b7d50"];
/** Everybody has an umbrella of their own. */
const BROLLY = { karla: ["#e2382f", "#fff6e6"], selma: ["#ffd23c", "#ffffff"], viggo: ["#3f7fd8", "#dff0ff"], ib: ["#4fae4a", "#f3ffd8"], bo: ["#ff8a2e", "#fff0d0"], noor: ["#8a5fd0", "#f0e4ff"], fie: ["#ff7fb8", "#fff0f7"], anton: ["#22b3ae", "#ffe14a"], malle: ["#f2b81f", "#6b4bb8"], hero: ["#ff4d4d", "#ff9a2e", "#ffe14a", "#5fd35f", "#43c5ff", "#5b7cff", "#b06bff", "#ff8fd0"] };
/** Who sits where in her lap: x, z, the way they look, and how high above it. */
const SEATS = { tot: [0.62, 3.2, 0, 0.32], hero: [-0.62, 3.3, 0], viggo: [0.0, 2.15, 0], karla: [-1.95, 3.15, 0.15], selma: [1.85, 3.3, -0.15], ib: [-1.2, 2.1, 0.1], bo: [-2.4, 2.1, 0.2], noor: [1.25, 2.15, -0.1], anton: [2.5, 2.1, -0.2], fie: [-3.1, 2.95, 0.35], malle: [3.0, 3.0, -0.35], muffin: [-1.25, 3.75, 0.1] };
const PUST = ["pust_1", "pust_2", "pust_3"],
  PLIP = ["plip_1", "plip_2", "plip_3", "plip_4"],
  GIGGLE = ["mos_giggle_1", "mos_giggle_2", "mos_giggle_3", "mos_giggle_4"];

export class TotHunt extends Hunt {
  static id = "tot";
  static name = "Tot";
  static title = "Den lille sky, der græder";
  static icon = "pust";
  static colour = "#8fb4e8";
  static body = { radius: 0.3, speed: 2.2, hover: 0.1 };
  static nest = 0.8;
  static visit = ["tot_18"];
  static power = { time: 45, line: "tot_16", icon: "cloud", stays: true };
  seen = { x: 8, z: -8 };
  mode = "";
  q = { s: 0, v: 0, x: 0, w: 0, y: 0 }; // where the wind has taken him: along the way, to the side of it, and up
  n = 0; // how often he has been blown at
  cool = 0;
  still = 0;
  dripped = 0;
  floor = (x, z) => this.g.world.ground.heightAt(x, z);
  eyes = () => (this._eyes ??= v3()).copy(this.g.player.pos).setY(this.g.player.pos.y + 0.7); // of the child

  // --- Rain -------------------------------------------------------------------------------------------------------------------------
  /** What falls out of him. `floor(x, z)`: where it lands. */
  drip(dt, k = this.m.s.rain, floor = this.floor) {
    const { g, m } = this,
      s = m.scaleNow ?? 1;
    if (k < 0.05 || !m.shown) return;
    this.dripped += dt * 30 * k * (g.engine.tier === "low" ? 0.5 : 1);
    while (this.dripped > 1) {
      this.dripped--;
      const a = Math.random() * TAU,
        r = 0.27 * s * Math.sqrt(Math.random()),
        x = m.pos.x + Math.cos(a) * r,
        z = m.pos.z + Math.sin(a) * r,
        y = m.pos.y + 0.1 * s,
        f = floor(x, z),
        fall = Math.max(0.05, y - f),
        t = (Math.sqrt(1 + 2 * 9 * fall) - 1) / 9;
      g.fx.add({ x, y, z, vx: 0, vy: -1, vz: 0, g: 9, life: Math.min(2.2, t + 0.02), size: 0.045 + 0.03 * Math.random(), stretch: 0.05, tile: TILE.drop, color: DROPS[(Math.random() * 3) | 0], add: 0.1, out: 0.02, in: 0.04 });
      if (Math.random() < 0.4 && t < 1.5) g.fx.add({ x, y: f + 0.025, z, delay: t, life: 0.42, size: 0.07, grow: 3.4, tile: TILE.ring, color: "#e4f6ff", a: 0.75, flat: UP, out: 0.34 });
    }
  }
  /** One large drop, on something that says "plip". */
  *plop(at, from) {
    const { g } = this;
    yield* over(beat(g, 0.36), (k) => {
      this.bead ??= this.put(toy([P(sph(0.034, 0, 0, 0, 0.8, 1.25, 0.8), "#8fd3ff"), P(sph(0.011, 0.012, 0.014, 0.022), "#ffffff")]));
      this.bead.visible = k < 1;
      this.bead.position.set(at.x, lerp(from, at.y, k * k), at.z);
    });
    g.audio.sfx(PLIP, { pos: at, gain: 0.9, vary: 0.08 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      g.fx.add({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * 0.7, vy: 1.1 + 0.6 * Math.random(), vz: Math.sin(a) * 0.7, g: 7, life: 0.5, size: 0.05, tile: TILE.drop, color: DROPS[i % 3], out: 0.2 });
    }
  }

  // --- At the table --------------------------------------------------------------------------------------------------------------------
  *brief(T) {
    const { g, hq, body: b, m } = this,
      { A } = T,
      o = hq.room.origin,
      tall = g.cam.portrait,
      a = A("anton"),
      table = (x, z) => o.y + (Math.hypot(x - o.x, z - o.z - 0.1) < 1.14 ? 0.49 : 0),
      at = v3(-0.3, 2.18, 0.42),
      go = at.clone();
    // He is there before anybody has seen him
    b.stop();
    b.brain = null;
    b.held = true;
    b.solid = false;
    b.hidden = false;
    b.place(o.x + at.x, o.z + at.z, 0.35, o.y + at.y, "hq");
    b.wasNear = undefined;
    m.shown = true;
    m.glad = m.s.glad = 0;
    m.high = 1;
    m.rain = 0;
    m.feel("cry");
    const hang = this.every((dt) => {
      if (b.space !== "hq") return;
      at.lerp(go, 1 - Math.exp(-2.6 * dt));
      b.pos.set(o.x + at.x, o.y + at.y + 0.03 * Math.sin(g.time * 1.4), o.z + at.z);
      this.drip(dt, m.s.rain, table);
    });
    // Plip. Plip. Plip
    const hat = () => v3(a.pos.x, a.pos.y + (a.headHeight ?? 0.9) * (a.scaleNow ?? 1) * 1.2, a.pos.z);
    a.stopGestures();
    a.feel("neutral");
    T.close("anton", { yaw: 0.35, dist: 1.0 });
    yield beat(g, 0.35);
    yield* this.plop(hat(), o.y + 2.4);
    a.feel("surprised");
    yield beat(g, 0.32);
    yield* this.plop(hat(), o.y + 2.4);
    a.lookAt(() => b.pos);
    a.gesture("gasp");
    yield beat(g, 0.2);
    g.sched.run(this.plop(hat(), o.y + 2.4));
    yield* T.say("tot_b_1", { mood: "surprised", gesture: null });
    // Up there
    m.rain = 1;
    m.gesture("sob", { hold: true });
    g.audio.sfx("sniff", { pos: b.pos, gain: 0.7, rate: 1.3 });
    T.look(() => b.pos);
    g.hero.lookAt(() => b.pos);
    T.cut([0.55, 1.12, 2.35], [-0.3, 2.42, 0.42], 40, 1.15);
    T.glide([0.3, 1.5, 1.95], [-0.3, 2.44, 0.42], 4.2, 36, 1.15);
    this.wetsound = g.audio.sfx("rain_roof_loop", { loop: true, pos: b.pos, gain: 0.35, reach: 9 });
    this.later(() => this.wetsound?.stop(0.4));
    yield* T.say("tot_b_2", { mood: "sad", gesture: "point" });
    // Something round, and warm, and it shines
    m.stopGestures();
    m.feel("surprised");
    m.lookAt(() => hq.at(0, 3.0, 0));
    m.rain = 0.25;
    yield beat(g, 0.45);
    go.set(0.02, 2.56, 0.86);
    m.face(Math.PI);
    T.cut([1.62, 2.55, 1.12], [0.02, 2.86, 0.6], 38, 1.1);
    yield beat(g, 0.7);
    go.z = 0.74;
    m.gesture("hug", { hold: true });
    m.feel("love");
    yield* g.say("tot_b_3", { actor: m, mood: "love" });
    yield beat(g, 0.3);
    T.close("viggo", { yaw: 0.3, dist: 1.0 });
    A("viggo").lookAt(() => b.pos);
    yield* T.say("tot_b_4", { mood: "neutral", gesture: "no" });
    // Oh
    m.stopGestures();
    m.lookAt(null);
    m.face(0.2);
    m.feel("sad");
    go.set(0.1, 2.3, 1.0);
    T.cut([0.55, 2.05, 2.4], [0.08, 2.52, 1.0], 36, 1.1);
    yield beat(g, 0.75);
    m.rain = 1;
    m.feel("cry");
    m.gesture("sob", { hold: true });
    yield beat(g, 0.6);
    // Over the mountain on the map
    const tot = hq.room.map.where(PEAK.x, PEAK.z, 0.0),
      tuft = this.put(toy([sph(0.045, 0, 0, 0), sph(0.034, 0.045, -0.006, 0.006), sph(0.036, -0.044, -0.004, 0.0), sph(0.03, 0.015, 0.03, -0.004), sph(0.026, -0.03, 0.022, 0.012)].map((q) => P(q, "#ffffff"))), tot);
    tuft.scale.setScalar(0.001);
    A("karla").lookAt(() => tuft.position);
    A("karla").feel("sad");
    T.close("karla", { yaw: -0.3, dist: tall ? 1.05 : 1.1 });
    const line = g.sched.run(T.say("tot_b_5", { mood: "surprised", gesture: "point" }));
    yield beat(g, 1.9);
    if (!line.done) {
      T.cut([0.35, 1.32, 0.55], [tuft.position.x - o.x, 0.6, tuft.position.z - o.z], 40, 1.15);
      g.audio.sfx("stardust_5", { pos: tuft.position, gain: 0.5 });
      go.set(-0.05, 2.35, -0.55);
      m.rain = 0.6;
      const y = tuft.position.y;
      yield* over(beat(g, 0.6), (k) => (tuft.scale.setScalar(Math.max(0.001, k)), (tuft.position.y = y + 0.16 + 0.05 * k)), ease.outBack);
    }
    yield* until(() => line.done, 5);
    yield beat(g, 0.3);
    A("anton").lookAt(null);
    void hang;
  }

  // --- Out there --------------------------------------------------------------------------------------------------------------------------
  /** Everything that is needed, and that nobody shall wait for. */
  stock() {
    const { g } = this;
    this.gusts = new Gusts(g);
    this.bed = new Bed(g, g.engine.tier === "low" ? 28 : 64);
    this.para = {};
    for (const id in BROLLY) {
      const q = (this.para[id] = new Paraply(g, BROLLY[id], { r: id === "hero" ? 0.6 : 0.54 }));
      q.root.visible = false;
    }
    this.later(() => {
      for (const id in this.para) this.para[id].remove();
      this.gusts.clear();
      g.props.delete(this.gusts);
      this.bed.remove();
      this.wetsound?.stop(0.3);
      const b = this.body;
      if (b.space !== "hq") b.held = b.always = false;
    });
    g.sched.run(function* () {
      this.big = yield* this.fetch();
    }.call(this));
  }
  /** She lies over the mountain, with her back to us. */
  *fetch() {
    const { M } = this;
    yield* M.fetch();
    this.later(() => M.release());
    M.at(PEAK, -2.12, 1.7);
    return M.body;
  }
  brolly(id, on = true, quiet = false) {
    const q = this.para[id],
      a = id === "hero" ? this.g.hero : this.kids[id].actor;
    if (on) {
      q.root.visible = true;
      q.hold(a, id === "karla" ? { up: 0.55, ahead: 0.2 } : {}).open(true, quiet);
    } else if (q.who) {
      q.open(false, true);
      this.g.sched.run((function* () { yield 0.35; q.hold(null); q.root.visible = false; })());
    }
    return q;
  }
  /** His mother, and all she can do. */
  get M() {
    return this.g.story.skymor;
  }
  *run() {
    const { g } = this;
    this.stock();
    g.mood.hour = 10.2; // one fine morning, all the way; and no other rain than his
    this.later(() => (g.mood.hour = null));
    yield* this.out({ big: [[0, -15], [-7, -19], [3, -23], [9, -19]], twins: [[16, 0], [25, 3], [36, 1], [47, 2]], noor: [[-19, -49], [-10, -57], [2, -60], [-14, -52]] });
    yield* this.wet();
    yield* this.down();
    yield* this.tree();
    yield* this.field();
    yield* this.brave();
    yield* this.up();
    yield* this.mother();
    yield* this.land();
    yield* this.lap();
    yield* this.ride();
    yield* this.fall();
    g.story.powers.offer("tot");
  }

  // --- It rains on Selma ---------------------------------------------------------------------------------------------------------------------
  *wet() {
    const { g, kids, m, body: b, team } = this,
      p = g.player,
      at = this.hq.outside,
      s = Math.sin(at.yaw),
      c = Math.cos(at.yaw),
      wide = g.cam.portrait ? 0.74 : 1,
      spot = (x, z) => ({ x: at.x + c * x * wide + s * z, z: at.z - s * x * wide + c * z }),
      mates = this.mates,
      who = mates.length ? "selma" : "hero",
      free = p.lock();
    yield* until(() => p.grounded && !g.cutscene, 2);
    try {
      team.leave();
      yield* g.scene(
        (function* () {
          const row = { selma: [0.28, 3.5], viggo: [1.3, 3.3], karla: [-0.3, 2.2], ib: [-1.3, 2.3], bo: [-2.0, 2.9], noor: [2.2, 2.3], fie: [0.9, 2.2], anton: [2.35, 3.4], malle: [-1.75, 3.7] },
            h0 = mates.length ? spot(-0.85, 3.55) : spot(0.1, 3.5);
          p.place(h0.x, h0.z, at.yaw);
          g.muffin.beside();
          for (const id of mates) {
            const q = spot(...row[id]);
            kids[id].place(q.x, q.z, at.yaw, null, "island");
            kids[id].actor.stopGestures();
            kids[id].actor.lookAt(null);
            kids[id].actor.feel("happy");
          }
          g.hero.stopGestures();
          const head = () => (who === "hero" ? g.hero : kids.selma.actor).pos,
            from = spot(0.1, 0.4),
            y0 = this.floor(at.x, at.z),
            to = v3(head().x, head().y + 1.62, head().z);
          // Through the door after them, high up
          m.stopGestures();
          m.lookAt(null);
          m.feel("cry");
          m.gesture("sob", { hold: true });
          m.rain = 1;
          m.high = 1;
          b.held = true;
          b.solid = false;
          b.hidden = false;
          b.place(from.x, from.z, at.yaw, y0 + 2.35, "island");
          b.wasNear = undefined;
          m.shown = true;
          const e = spot(0.85, 7.3),
            l = spot(0.1, 3.2);
          g.cam.cut(g.cam.back([e.x, y0 + 0.92, e.z], [l.x, y0 + 1.12, l.z], 1.3), [l.x, y0 + 1.12, l.z], 46);
          const rain = this.every((dt) => this.drip(dt));
          g.sched.run(over(beat(g, 1.5), (k) => b.pos.set(lerp(from.x, to.x, k), lerp(y0 + 2.35, to.y, k), lerp(from.z, to.z, k)), ease.inOut));
          for (const id of mates) kids[id].actor.lookAt(() => b.pos);
          g.hero.lookAt(() => b.pos);
          yield beat(g, 1.5);
          const one = who === "hero" ? g.hero : kids.selma.actor;
          one.feel("surprised");
          one.gesture("gasp");
          g.audio.sfx(PLIP, { pos: head(), gain: 0.8 });
          if (who === "selma") {
            yield beat(g, 0.35);
            yield* g.say("tot_2", { actor: one, mood: "surprised", gesture: "hands" });
          } else yield beat(g, 0.9);
          this.brolly(who === "hero" ? "hero" : "selma");
          one.feel("happy");
          yield beat(g, 0.5);
          m.stopGestures();
          m.lookAt(() => head());
          m.face(at.yaw + 0.2);
          g.cam.close(m, { yaw: 0.25, dist: g.cam.portrait ? 0.62 : 0.8, fov: 36, height: -0.18 });
          m.feel("sad");
          yield* g.say("tot_3", { actor: m, mood: "sad", gesture: "hands" });
          g.cam.cut(g.cam.back([e.x, y0 + 0.92, e.z], [l.x, y0 + 1.12, l.z], 1.3), [l.x, y0 + 1.12, l.z], 46);
          for (const id of mates) if (id !== "selma") this.brolly(id), yield beat(g, mates.length > 2 ? 0.13 : 0.3);
          yield beat(g, 0.55);
          // Over there, on top of all that
          const y = this.floor(10, -20) + 2.4;
          g.cam.cut([10, y, -20], [PEAK.x, PEAK.y - 24, PEAK.z], g.cam.portrait ? 56 : 46);
          g.sched.run(g.cam.move([8.4, y + 1.2, -21.6], [PEAK.x, PEAK.y - 8, PEAK.z], { time: beat(g, 5), fov: g.cam.portrait ? 44 : 34 }));
          this.radio("tot_1");
          yield beat(g, 1.0);
          yield* until(() => !g.talking, 5.2);
          rain();
          this.off.splice(this.off.indexOf(rain), 1);
          if (who === "hero") this.brolly("hero", false, true);
          g.hero.lookAt(null);
        }).call(this),
      );
      for (const id of mates) kids[id].actor.lookAt(null);
      if (this.choice === 2) team.join(...["karla", "noor", "selma", "viggo", "ib", "bo", "fie", "anton", "malle"].map((id) => kids[id]));
      else team.join(...mates.map((id) => kids[id]));
      team.trail = [];
    } finally {
      free();
    }
  }

  // --- Blow! -------------------------------------------------------------------------------------------------------------------------------------
  /** A breath, and he sails off. */
  blow() {
    const { g, body: b, m, q, kids } = this,
      p = g.player;
    if (this.cool > 0) return;
    this.cool = 0.5;
    this.still = 0;
    g.ui.hint(null);
    p.yaw = yawTo(p.pos, b.pos);
    this.puff(g.hero);
    // Whoever stands near helps
    for (const id of this.mates) if (kids[id].dist(b.pos) < 5.5 && kids[id].actor.speed < 1.2 && Math.random() < 0.7) g.sched.run((function* () { yield 0.1 + Math.random() * 0.2; this.puff(kids[id].actor, { n: 2, quiet: true }); }).call(this));
    g.sched.run(
      (function* () {
        yield g.fast ? 0.01 : 0.2;
        if (this.mode !== "drift") return;
        const t = this.road.at(q.s, q.x),
          d = flat(p.pos, b.pos) || 1,
          x = (b.pos.x - p.pos.x) / d,
          z = (b.pos.z - p.pos.z) / d,
          along = x * t.dx + z * t.dz,
          side = -x * t.dz + z * t.dx;
        q.v = Math.min(9.5, q.v + 6.2 + 1.4 * along);
        q.w += clamp(side, -0.8, 0.8) * 2.6;
        q.up = 1;
        m.gust(x, z, 1);
        m.stopGestures();
        m.gesture(this.n % 3 === 1 ? "kick" : "fly");
        m.feel("joy");
        this.merry = 1.6;
        g.audio.sfx(GIGGLE, { pos: b.pos, gain: 0.75, rate: 1.42, vary: 0.1 });
        this.n++;
        this.blew?.(this.n);
      }).call(this),
    );
  }
  /** Somebody blows at him: the bow, the round mouth, and the wind. */
  puff(a, { n = 4, quiet = false, to = this.body.pos, up = 0.3 } = {}) {
    const { g } = this,
      was = a.mood;
    a.gesture("blow", { speed: 1.25 });
    a.feel("blow");
    g.sched.run(
      (function* () {
        yield g.fast ? 0.01 : 0.19;
        const h = (a.headHeight ?? 0.9) * (a.scaleNow ?? 1),
          w = Math.atan2(to.x - a.pos.x, to.z - a.pos.z),
          e = v3(a.pos.x + Math.sin(w) * 0.3 * h, a.pos.y + h * 0.7, a.pos.z + Math.cos(w) * 0.3 * h);
        if (!quiet) g.audio.sfx(PUST, { pos: a.pos, gain: 0.95, vary: 0.05 });
        this.gusts.blow(e, v3(to.x, to.y + up, to.z), { n, w: 0.03 + 0.004 * n });
        for (let i = 0; i < 3 * n; i++) {
          const k = Math.random();
          g.fx.add({ x: lerp(e.x, to.x, k * 0.4), y: lerp(e.y, to.y + up, k * 0.4), z: lerp(e.z, to.z, k * 0.4), vx: (to.x - e.x) * 1.7 + (Math.random() - 0.5), vy: (to.y + up - e.y) * 1.7 + (Math.random() - 0.4), vz: (to.z - e.z) * 1.7 + (Math.random() - 0.5), drag: 1.2, life: 0.55 + 0.4 * Math.random(), size: 0.05 + 0.05 * Math.random(), tile: TILE.dot, color: "#ffffff", a: 0.65 });
        }
        yield 0.55;
        a.feel(was === "blow" || !was ? "joy" : was);
      }).call(this),
    );
  }
  /** Right below him: that is where one has to stand. */
  get under() {
    const { body: b } = this;
    return (this._under ??= v3()).set(b.pos.x, this.floor(b.pos.x, b.pos.z), b.pos.z);
  }
  act(dt) {
    const { g, m, body: b, q } = this,
      p = g.player;
    this.cool = Math.max(0, this.cool - dt);
    if (this.lens) {
      if (g.cam.shot === this.lens.shot) this.lens.fn(this.lens.shot, dt);
      else if (this.lens.shot) this.lens = null;
    }
    if (this.seats && !this.steered) this.carry(dt);
    if (this.mode === "hang") {
      // Still in the air, or on the way to where he is wanted
      this.spot.lerp(this.air, 1 - Math.exp(-(this.quick ?? 2.4) * dt));
      b.pos.set(this.spot.x, this.spot.y + 0.04 * Math.sin(g.time * 1.5), this.spot.z);
      this.drip(dt);
    }
    if (this.mode !== "drift") return;
    const r = this.road,
      drag = 0.86;
    this.still += dt;
    q.v = damp(q.v, 0, drag, dt);
    q.s = Math.min(r.L, q.s + q.v * dt);
    q.w += (-q.x * 1.5 - q.w * 1.3) * dt;
    q.x += q.w * dt;
    q.up = damp(q.up ?? 0, 0, 1.4, dt);
    const t = r.at(q.s, q.x),
      to = t.y + 1.02 + 0.75 * q.up + 0.35 * smooth(2, 8, q.v),
      y = q.y > to ? Math.max(to, q.y - Math.min(2.7, 0.5 + (q.y - to) * 1.7) * dt) : damp(q.y, to, 4, dt);
    q.y = Math.max(y, t.y + 0.5);
    b.pos.set(t.x, q.y, t.z);
    b.held = true;
    // He looks at whoever blows, and is taken by the wind back to front
    const d = flat(p.pos, b.pos);
    if (d < 13) m.face(yawTo(b.pos, p.pos));
    m.tilt.x = damp(m.tilt.x, -0.05 * q.v, 5, dt);
    m.lookAt(d < 9 ? () => p.pos : null);
    m.rain = this.merry > 0 ? 0.55 : 1;
    if ((this.merry = (this.merry ?? 0) - dt) < 0 && this.merry > -9) {
      this.merry = -10;
      m.feel(this.n > 5 ? "neutral" : "sad");
    }
    if (this.still > 5.5 && !m.playing?.("sob") && !g.talking) (this.still = 1.5), m.gesture(Math.random() < 0.5 ? "sniff" : "peep");
    this.drip(dt);
    // Where he has been, something grows
    this.sown = (this.sown ?? 0) + q.v * dt;
    if (this.sown > 0.62) {
      this.sown = 0;
      const a = Math.random() * TAU,
        s = 0.15 + Math.random() * 0.75,
        x = t.x + Math.cos(a) * s,
        z = t.z + Math.sin(a) * s;
      g.sched.run((function* () { yield 0.5; this.bed.grow(x, this.floor(x, z), z, FLOWERS[(Math.random() * FLOWERS.length) | 0], 0.9 + 0.6 * Math.random()); }).call(this));
      if (g.world.ground.restoredAt(x, z) < 0.6) g.world.ground.dab(x, z, 1.5);
    }
    // The way ahead; or the way back to him, if somebody has run too far
    const lost = d > 11;
    if (lost !== this.lost || !g.goal) {
      this.lost = lost;
      if (!lost) g.setGoal({ icon: "pust", x: this.aim.x, z: this.aim.z });
    }
    if (lost) g.setGoal({ icon: "pust", x: b.pos.x, z: b.pos.z });
    (this.back ??= v3()).set(t.x - t.dx * 1.5, t.y, t.z - t.dz * 1.5);
  }
  /** On the wind along a way, until its end. */
  *sail(way, aim, { v = 0, y = null, from = 0, end = 0.4 } = {}) {
    const { g, body: b, m, q } = this;
    this.road = new Road(way, this.floor);
    this.aim = aim;
    Object.assign(q, { s: from, v, x: 0, w: 0, y: y ?? b.pos.y, up: 0 });
    this.back = v3().copy(b.pos);
    this.mode = "drift";
    this.lost = null;
    m.high = 1;
    const off = this.later(g.act({ space: "island", pos: () => this.under, r: 3.4, h: 2.1, prio: 5, icon: "pust", label: "Pust!", when: () => this.mode === "drift", run: () => this.blow() }));
    want(g, { pos: this.back, press: "act", r: 1.4, space: "island" });
    yield () => {
      if (g.want && g.want.pos !== this.back && g.space.id === "island" && !this.kept) want(g, { pos: this.back, press: "act", r: 1.4, space: "island" });
      else if (g.want) g.want.pos = this.back;
      return q.s >= this.road.L - end && !g.cutscene;
    };
    this.mode = "";
    off();
    want(g, null);
    g.setGoal(null);
    m.tilt.x = 0;
  }
  *down() {
    const { g } = this,
      p = g.player;
    this.hint = "tot_1";
    g.mood.tune = { set: "play_fnug", gains: null, fade: 1.5 };
    this.wetsound ??= g.audio.sfx("rain_loop", { loop: true, pos: this.body.pos, gain: 0.3, reach: 11 });
    this.blew = (n) => {
      if (n === 1) g.sched.run((function* () { yield 0.9; this.tell("tot_4", { actor: this.m, mood: "joy" }); }).call(this));
    };
    if (!g.fast) g.sched.run((function* () { yield 1.4; if (!this.n) g.ui.hint("act"); }).call(this));
    this.body.pos.set(WAY[0][0], this.floor(...WAY[0]) + 1.3, WAY[0][1]);
    yield* this.sail(WAY, TREE);
    this.blew = null;
    void p;
  }

  // --- The tallest spruce -----------------------------------------------------------------------------------------------------------------------------
  *tree() {
    const { g, body: b, m } = this,
      p = g.player,
      y0 = this.floor(TREE.x, TREE.z),
      dir = v3(WAY.at(-1)[0] - TREE.x, 0, WAY.at(-1)[1] - TREE.z).normalize(),
      side = v3(dir.z, 0, -dir.x),
      at = (y, out) => v3(TREE.x + dir.x * out, y0 + y, TREE.z + dir.z * out),
      free = p.lock(),
      tall = g.cam.portrait;
    const needles = (n, y) => g.fx.burst(at(y, 0.7), n, { y: 0, tile: TILE.leaf, colors: LEAVES, size: 0.12, speed: 1.7, up: 0.6, g: 2.4, drag: 1.4, life: 1.5, spread: 0.6, spin: 5 });
    this.every((dt) => this.mode === "tree" && this.drip(dt, m.s.rain * 0.7));
    try {
      yield* g.scene(
        (function* () {
          const e = v3(TREE.x, y0, TREE.z).addScaledVector(dir, 4.6).addScaledVector(side, 3.6),
            l = at(2.6, 0.7);
          g.cam.cut(g.cam.back([e.x, y0 + 1.5, e.z], l.toArray(), 1.4), l.toArray(), 48);
          const h = v3(TREE.x, 0, TREE.z).addScaledVector(dir, 3.3).addScaledVector(side, -0.4);
          p.place(h.x, h.z, yawTo(h, TREE));
          g.muffin.beside();
          this.aside(h, dir, side);
          this.mode = "tree";
          m.lookAt(null);
          const s = b.pos.clone(),
            t = at(3.0, 1.12);
          m.gesture("fly", { hold: true });
          m.face(yawTo(TREE, p.pos));
          yield* over(beat(g, 0.55), (k) => b.pos.lerpVectors(s, t, k), ease.in);
          m.stopGestures();
          m.feel("surprised");
          m.gesture("kick");
          m.squash.kick(-4);
          g.audio.sfx(["bush_rustle_1", "bush_rustle_2"], { pos: b.pos });
          needles(24, 3);
          this.each((a) => (a.feel("surprised"), a.gesture("gasp")), this.mates);
          g.hero.feel("surprised");
          this.radio("tot_5");
          yield beat(g, 0.9);
          m.feel("sad");
          m.gesture("kick");
          yield beat(g, 0.9);
        }).call(this),
      );
      // From below, higher and higher
      const eye = v3(TREE.x, y0, TREE.z).addScaledVector(dir, tall ? 7.0 : 5.6).addScaledVector(side, tall ? 1.4 : 2.7);
      g.cam.cut([eye.x, y0 + 0.75, eye.z], [TREE.x, b.pos.y + 0.2, TREE.z], tall ? 60 : 54, 0.8);
      this.follow((q) => q.look.lerp(v3(TREE.x + dir.x * 0.5, lerp(y0 + 1.2, b.pos.y, 0.78), TREE.z + dir.z * 0.5), 0.09));
      const high = [5.5, 8.0, TREE.h + 0.12],
        out = [0.86, 0.5, 0.0];
      let rise = null;
      yield* strokes(g, {
        n: 3,
        icon: "pust",
        label: "Pust!",
        gap: 0.75,
        nudge: 7,
        back: false,
        stroke: (i) => {
          this.puff(g.hero, { n: 5, up: 0.1 });
          for (const id of this.mates.slice(0, 3)) g.sched.run((function* () { yield 0.08 + Math.random() * 0.15; this.puff(this.kids[id].actor, { n: 2, quiet: true }); }).call(this));
          rise = g.sched.run(
            (function* () {
              yield beat(g, 0.26);
              const s = b.pos.clone(),
                t = at(high[i], out[i]);
              m.gust(-dir.x, -dir.z, 0.8);
              m.feel("joy");
              m.gesture(i === 1 ? "kick" : "cheer");
              g.audio.sfx(GIGGLE, { pos: b.pos, gain: 0.8, rate: 1.42, vary: 0.1 });
              g.audio.sfx(["bush_rustle_1", "bush_rustle_2", "bush_rustle_3"], { pos: b.pos, gain: 0.8 });
              let y = 0;
              yield* over(beat(g, 1.0), (k) => {
                b.pos.lerpVectors(s, t, k);
                b.pos.x += side.x * 0.3 * Math.sin(k * Math.PI);
                b.pos.z += side.z * 0.3 * Math.sin(k * Math.PI);
                if (k > y) (y += 0.22), needles(7, b.pos.y - y0);
              }, i === 2 ? ease.outBack : ease.out);
            }).call(this),
          );
        },
      });
      yield* until(() => rise.done, 2.5);
      // On the top of the tree, as a star is
      yield* g.scene(
        (function* () {
          const c = at(TREE.h, 0),
            e = c.clone().addScaledVector(AWAY, tall ? 2.5 : 1.9).add(v3(-0.3, 0, 0.6));
          m.stopGestures();
          m.high = 1;
          m.face((m.yaw = yawTo(c, e) + 0.35));
          m.gesture("hug", { hold: true });
          m.feel("love");
          g.cam.cut([e.x, c.y + 0.12, e.z], [c.x, c.y + 0.56, c.z], 50);
          g.cam.film(2.2, 0.3);
          g.audio.sfx("stardust_5", { pos: b.pos, gain: 0.5 });
          yield beat(g, 0.7);
          yield* g.say("tot_b_3", { actor: m, mood: "love" });
          yield beat(g, 0.75);
          m.stopGestures();
          m.feel("sad");
          m.lookAt(() => p.pos);
          this.each((a) => a.gesture("wave"), this.mates);
          g.hero.gesture("wave");
          yield beat(g, 0.9);
        }).call(this),
      );
      const c = at(TREE.h, 0),
        e = c.clone().addScaledVector(side, 2.2).addScaledVector(dir, -2.4);
      g.cam.cut([e.x, c.y + 1.9, e.z], [c.x + dir.x * 0.8, c.y - 0.7, c.z + dir.z * 0.8], 58);
      yield* strokes(g, { n: 1, icon: "pust", label: "Pust!", back: false, nudge: 6, stroke: () => this.puff(g.hero, { n: 6, up: 0 }) });
      yield beat(g, 0.32);
      m.gust(-dir.x, -dir.z, 1.4);
      m.feel("joy");
      m.gesture("fly", { hold: true });
      g.audio.sfx(GIGGLE, { pos: b.pos, gain: 0.9, rate: 1.42 });
      needles(12, TREE.h - 0.3);
    } finally {
      free();
      this.lens = null;
      this.mode = "";
    }
    g.cam.release?.(1.0);
    g.cam.behind(yawTo(TREE, { x: OVER[1][0], z: OVER[1][1] }));
  }
  /** The team stands on both sides, out of the picture's way. */
  aside(h, dir, side) {
    this.team.leave();
    this.mates.forEach((id, i) => {
      const k = i % 2 ? 1 : -1,
        r = 0.9 + (i >> 1) * 0.62,
        x = h.x + side.x * k * r + dir.x * (0.35 + (i >> 1) * 0.25),
        z = h.z + side.z * k * r + dir.z * (0.35 + (i >> 1) * 0.25),
        b = this.kids[id];
      b.place(x, z, yawTo({ x, z }, TREE), null, "island");
      b.actor.lookAt(() => this.body.pos);
      b.busy = true;
    });
  }
  /** The lens goes on moving for as long as nobody cuts to something else. */
  follow(fn) {
    this.lens = { shot: this.g.cam.shot, fn };
  }

  // --- Over the field ----------------------------------------------------------------------------------------------------------------------------------
  *field() {
    const { g, body: b, kids, team } = this;
    for (const id of this.mates) (kids[id].busy = false), kids[id].actor.lookAt(null);
    team.join(...this.mates.map((id) => kids[id]));
    team.trail = [];
    this.m.stopGestures();
    yield* this.sail(OVER, FIELD, { v: 7.5, y: b.pos.y, from: 0.2, end: 1.2 });
  }

  // --- "I dare not" ------------------------------------------------------------------------------------------------------------------------------------
  /** From now on he hangs in the air, and goes to where `air` is. */
  hang(x, y, z, quick = 2.4) {
    (this.air ??= v3()).set(x, y, z);
    this.quick = quick;
    if (this.mode !== "hang") (this.spot ??= v3()).copy(this.body.pos);
    this.mode = "hang";
  }
  *brave() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      free = p.lock(),
      tall = g.cam.portrait,
      y0 = this.floor(FIELD.x, FIELD.z);
    try {
      yield () => this.big; // on a slow line she may still be on her way
      yield* g.scene(
        (function* () {
          p.place(FIELD.x, FIELD.z + 2.35, Math.PI);
          b.held = b.always = true;
          b.hidden = false;
          this.hang(FIELD.x, y0 + 1.25, FIELD.z, 3);
          m.stopGestures();
          m.tilt.x = 0;
          m.high = 1;
          m.rain = 0.5;
          m.feel("sad");
          m.face(0);
          m.lookAt(null);
          this.mid = { x: FIELD.x, y: y0, z: FIELD.z, yaw: 0 };
          this.shot(1.05, 6.4, { high: 1.5, to: 1.0, fov: 46, tall: 1.3 });
          g.hero.lookAt(() => b.pos);
          yield* this.everybody({ pos: v3(FIELD.x, y0, FIELD.z) }, { r: 2.6 });
          for (const id of ALL) kids[id].actor.lookAt(() => b.pos);
          this.stand = Object.fromEntries(ALL.map((id) => [id, [kids[id].pos.x, kids[id].pos.z, kids[id].actor.yaw]]));
          // All the way up there
          m.face(Math.PI + Math.atan2(AWAY.x, AWAY.z));
          m.lookAt(() => PEAK);
          g.cam.cut([FIELD.x + AWAY.x * 2.9, y0 + 0.75, FIELD.z + AWAY.z * 2.9], [PEAK.x, PEAK.y - 13, PEAK.z], 48);
          this.makeWay(0.75);
          yield beat(g, 1.5);
          m.gesture("gasp");
          m.feel("scared");
          yield beat(g, 0.8);
          m.rain = 1;
          m.lookAt(this.eyes);
          m.face((m.yaw = 0.25));
          g.cam.close(m, { yaw: 0.2, dist: tall ? 0.7 : 0.85, fov: 38, height: -0.15 });
          yield* g.say("tot_6", { actor: m, mood: "scared", gesture: "no" });
          this.again();
          const v = kids.viggo.actor;
          m.face((m.yaw = yawTo(b.pos, v.pos)));
          m.lookAt(() => v.pos);
          this.look("viggo", { yaw: 0.3, dist: tall ? 0.58 : 0.78 });
          this.makeWay(0.6);
          yield* this.say("tot_7", { mood: "scared", gesture: "hands" });
          v.feel("happy");
          v.gesture("cheer");
          yield beat(g, 0.5);
          this.again();
          g.cam.close(m, { yaw: -0.2, dist: tall ? 0.7 : 0.85, fov: 38, height: -0.15 });
          m.feel("surprised");
          yield beat(g, 0.5);
          m.rain = 0.25;
          yield* g.say("tot_8", { actor: m, mood: "proud", gesture: "cheer" });
          yield beat(g, 0.3);
        }).call(this),
      );
    } finally {
      free();
    }
  }
  /** Everybody back in the ring, where they stood before somebody stepped out of the picture. */
  again() {
    for (const id in this.stand) this.kids[id].place(...this.stand[id], null, "island");
  }

  // --- All of them at once --------------------------------------------------------------------------------------------------------------------------------
  *up() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      free = p.lock(),
      y0 = this.floor(FIELD.x, FIELD.z),
      high = [2.9, 7.4, 21];
    try {
      this.again();
      this.hang(FIELD.x, y0 + 1.3, FIELD.z);
      m.lookAt(null);
      m.face(FACE);
      this.shot(1.05, 6.4, { high: 0.9, to: 1.5, fov: 50, tall: 1.25 });
      this.makeWay(0.7);
      yield* strokes(g, { n: 3, icon: "pust", label: "Pust!", gap: 1.5, nudge: 7, back: false, stroke: (i) => g.sched.run(this.breath(i, y0 + high[i])) });
      yield beat(g, 1.0);
      this.each((a) => (a.feel("joy"), a.gesture("wave")), ALL);
      g.hero.feel("joy");
      g.hero.gesture("wave");
      yield beat(g, 1.5);
    } finally {
      for (const id of ALL) kids[id].actor.lookAt(null);
      free();
    }
  }
  *breath(i, y) {
    const { g, m, body: b, kids } = this,
      y0 = this.floor(FIELD.x, FIELD.z);
    if (i === 1) {
      // From behind their backs: he goes up between them and the mountain
      this.again();
      const e = [FIELD.x + AWAY.x * 5.4, y0 + 0.5, FIELD.z + AWAY.z * 5.4];
      g.cam.cut(e, [e[0] - AWAY.x * 8, e[1] + 4.5, e[2] - AWAY.z * 8], 62);
    } else if (i === 2) {
      // From above: a wreath of children, and he in the middle of it
      this.again();
      const at = (s) => {
        s.pos.set(b.pos.x + AWAY.x * 0.22, b.pos.y + 4.0, b.pos.z + AWAY.z * 0.22);
        s.look.set(b.pos.x, b.pos.y, b.pos.z);
      };
      m.face((m.yaw = Math.atan2(AWAY.x, AWAY.z)));
      m.tilt.x = -0.95; // on his back, as in a bath
      g.cam.cut([0, 0, 0], [0, 1, 0], 38);
      at(g.cam.shot);
      this.follow(at);
      m.lookAt(() => g.cam.shot?.pos ?? PEAK);
    }
    for (const id of ALL) g.sched.run((function* (a) { yield Math.random() * 0.12; a.gesture("blow", { speed: 1.1 }); a.feel("blow"); })(kids[id].actor));
    g.hero.gesture("blow", { speed: 1.1 });
    g.hero.feel("blow");
    yield g.fast ? 0.01 : 0.2;
    g.audio.sfx("pust_alle", { pos: b.pos, gain: 1 });
    const mouth = (a) => v3(a.pos.x + Math.sin(a.yaw) * 0.25, a.pos.y + 0.62 * (a.scaleNow ?? 1), a.pos.z + Math.cos(a.yaw) * 0.25),
      to = v3(b.pos.x, b.pos.y + (i ? 0.4 : 0), b.pos.z);
    this.gusts.blow(mouth(g.hero), to, { n: 4, wide: 0.3, spin: 0.35, w: 0.045, past: 1.2 });
    for (const id of ["selma", "viggo", "ib", "bo", "noor", "malle", "karla"]) this.gusts.blow(mouth(kids[id].actor), to, { n: 3, wide: 0.24, spin: 0.35, w: 0.04, past: 1.2 });
    m.stopGestures();
    m.gesture(i === 1 ? "cheer" : "fly", { hold: i !== 1 });
    m.feel("joy");
    m.gust(0, 0, 1);
    m.squash.kick(4);
    m.rain = 0.12;
    g.audio.sfx(GIGGLE, { pos: b.pos, gain: 0.9, rate: 1.42, vary: 0.1 });
    this.hang(FIELD.x, y, FIELD.z, [2.2, 1.7, 0.95][i]);
    yield 0.6;
    for (const id of ALL) kids[id].actor.feel("joy");
    g.hero.feel("joy");
  }

  // --- Over the mountain ---------------------------------------------------------------------------------------------------------------------------------
  /** A place on her, seen from her: x to her left, y up, z forward. */
  on(x, y, z, out = v3()) {
    return this.M.on(x, y, z, out);
  }
  /** A picture seen from her: from .. to. */
  lensOn(a, b, fov, k = 1.3) {
    const e = this.on(...a),
      l = this.on(...b);
    this.g.cam.cut(this.g.cam.back(e.toArray(), l.toArray(), k), l.toArray(), fov);
  }
  *mother() {
    const { g, m, body: b, big } = this,
      p = g.player,
      free = p.lock(),
      a = big.actor,
      D = v3(Math.sin(NEST.yaw), 0, Math.cos(NEST.yaw)),
      at = (d, y, s = 0) => v3(NEST.x + D.x * d + D.z * s, NEST.y + y, NEST.z + D.z * d - D.x * s);
    try {
      yield* g.scene(
        (function* () {
          this.lens = null;
          m.tilt.x = 0;
          g.mood.hour = 9.2; // the sun straight in her face
          g.mood.snapLight = true;
          g.mood.tune = { set: "night", gains: null, fade: 1.2 };
          this.M.at(NEST, NEST.yaw + Math.PI);
          a.stopGestures();
          a.lie = a.s.lie = 1;
          a.shine = a.s.shine = 0.45;
          const s = at(14.5, 0.9, 0.7);
          b.pos.copy(s);
          this.spot.copy(s);
          this.hang(...at(11.3, 1.7, 0.7).toArray(), 0.8);
          m.stopGestures();
          m.rain = 0.35;
          m.feel("neutral");
          m.face((m.yaw = NEST.yaw + Math.PI));
          m.lookAt(null);
          // So many clouds, and all of them so large
          g.cam.cut(g.cam.back(at(16.6, 2.3, 1.3).toArray(), at(0, 3.0).toArray(), 1.1), at(0, 3.0).toArray(), 50);
          this.wind = g.audio.sfx("glide_loop", { loop: true, gain: 0.35, rate: 0.7 });
          yield beat(g, 1.6);
          m.gesture("peep");
          yield beat(g, 1.5);
          // Is anybody there?
          const c = this.air.clone();
          g.cam.cut(g.cam.back([c.x - D.x * 1.75 + D.z * 0.35, c.y + 0.1, c.z - D.z * 1.75 - D.x * 0.35], [c.x, c.y + 0.3, c.z], 1.2), [c.x, c.y + 0.3, c.z], 40);
          m.feel("scared");
          yield beat(g, 0.55);
          yield* g.say("tot_9", { actor: m, mood: "scared", gesture: "cheer" });
          m.stopGestures();
          yield beat(g, 0.35);
          // The cloud nobody gave a thought
          g.cam.cut(g.cam.back(at(16.2, 2.0, 2.6).toArray(), at(0, 3.7).toArray(), 1.3), at(0, 3.7).toArray(), 50);
          a.sag.kick(-0.9);
          g.audio.sfx("skypuf", { gain: 0.9, rate: 0.72 });
          m.feel("surprised");
          m.gesture("gasp");
          yield beat(g, 0.5);
          g.mood.tune = { set: "reunion", gains: null, fade: 0.8 };
          a.feel("sad");
          yield* over(beat(g, 2.5), (k) => (a.yaw = NEST.yaw + Math.PI * (1 - k)), ease.inOut);
          a.yaw = NEST.yaw;
          a.lookAt(() => b.pos);
          yield beat(g, 0.35);
          // She has looked for him everywhere
          this.lensOn([0.9, 5.0, 11.4], [0, 4.6, 0.8], 46, 1.35);
          a.feel("surprised");
          a.gesture("gasp");
          yield beat(g, 1.1);
          a.feel("love");
          a.gesture("open", { hold: true });
          yield* g.say("tot_10", { actor: a, mood: "love" });
          // And he is there already
          this.lensOn([4.4, 4.1, 14.0], [0, 3.6, 2.0], 48, 1.4);
          m.feel("joy");
          m.gesture("fly", { hold: true });
          g.audio.sfx(GIGGLE, { gain: 0.8, rate: 1.42 });
          this.hang(...this.on(0, 2.75, 3.75).toArray(), 2.6);
          yield beat(g, 0.75);
          a.stopGestures();
          a.gesture("hug", { hold: true });
          yield beat(g, 0.75);
          // Nothing grey is left of him
          m.stopGestures();
          m.face((m.yaw = NEST.yaw));
          m.lookAt(null);
          m.feel("love");
          this.hang(...this.on(0, 2.5, 3.3).toArray(), 3);
          this.lensOn([1.5, 3.9, 9.2], [0, 3.95, 2.0], 44, 1.2);
          m.gesture("hug", { hold: true });
          m.rain = 0;
          yield beat(g, 1.25);
          this.lensOn([0.75, 2.75, 5.3], [0, 2.84, 3.2], 40, 1.05);
          yield beat(g, 0.35);
          m.glad = 1;
          m.shine = 0.7;
          a.shine = 0.4;
          g.audio.sfx("color_wave", { gain: 0.7 });
          g.fx.hearts(b.pos, 7, 0.6);
          for (let i = 0; i < 26; i++) {
            const w = Math.random() * TAU;
            g.fx.add({ x: b.pos.x + Math.cos(w) * 0.4, y: b.pos.y + 0.3 + 0.5 * Math.random(), z: b.pos.z + Math.sin(w) * 0.4, vx: Math.cos(w) * 0.5, vy: 0.3 + 0.7 * Math.random(), vz: Math.sin(w) * 0.5, drag: 0.8, life: 1.4 + Math.random(), size: 0.1 + 0.1 * Math.random(), tile: i % 3 ? TILE.spark : TILE.star, color: SEVEN[i % 7], delay: Math.random() * 0.9, add: 0.6 });
          }
          yield beat(g, 1.9);
          // Rain and sun in one lap
          a.stopGestures();
          a.gesture("open", { hold: true });
          a.feel("joy");
          this.lensOn([-2.5, 5.6, 20.5], [0, 5.0, 0], 52, 1.45);
          this.M.arch(1.5);
          m.feel("joy");
          m.stopGestures();
          m.gesture("cheer");
          yield beat(g, 3.1);
        }).call(this),
      );
    } finally {
      this.wind?.stop(1.2);
      free();
    }
  }
  /** A rainbow from the one hand to the other. It goes where she goes. */

  // --- Down to the children -----------------------------------------------------------------------------------------------------------------------------------
  /** Where they stand and look: in front of the place where she comes down. */
  crowd() {
    const { g, kids } = this,
      p = g.player,
      F = v3(Math.sin(FACE), 0, Math.cos(FACE)),
      wide = g.cam.portrait ? 0.62 : 1,
      at = (x, d) => ({ x: FIELD.x + F.x * d + F.z * x * wide, z: FIELD.z + F.z * d - F.x * x * wide }),
      row = { karla: [-0.95, 7.7], selma: [0.9, 7.5], viggo: [1.75, 7.9], ib: [-1.95, 7.3], bo: [-2.75, 7.8], noor: [2.65, 7.4], fie: [-1.5, 8.5], anton: [0.5, 8.55], malle: [2.2, 8.75] };
    for (const id in row) {
      const q = at(...row[id]),
        b = kids[id];
      b.busy = true;
      b.stop();
      b.held = false;
      this.show(b);
      b.place(q.x, q.z, FACE + Math.PI, null, "island");
      b.actor.stopGestures();
      b.actor.lookAt(() => this.big.pos);
    }
    const h = at(0, 7.9);
    p.place(h.x, h.z, FACE + Math.PI);
    g.hero.stopGestures();
    g.hero.lookAt(() => this.big.pos);
    if (g.muffin.on) {
      const q = at(-0.35, 7.15);
      if (g.muffin.mode !== "scene") this.later(() => ((g.muffin.mode = "follow"), (g.muffin.held = false), g.muffin.actor.lookAt(null)));
      g.muffin.mode = "scene";
      g.muffin.place(q.x, q.z, FACE + Math.PI, null, "island");
      g.muffin.actor.lookAt(() => this.big.pos);
    }
    return at;
  }
  show(b) {
    b.hidden = false;
    b.solid = false;
    b.space = "island";
    b.wasNear = undefined;
    b.actor.shown = true;
  }
  *land() {
    const { g, m, body: b, big, kids } = this,
      p = g.player,
      free = p.lock(),
      a = big.actor,
      y0 = this.floor(FIELD.x, FIELD.z);
    try {
      yield* g.scene(
        (function* () {
          const at = this.crowd(),
            e = at(1.6, 14.2),
            l = at(0, 1);
          this.mode = "";
          m.stopGestures();
          m.lookAt(() => p.pos);
          m.glad = m.s.glad = 1;
          m.shine = m.s.shine = 0.5;
          m.rain = m.s.rain = 0;
          m.feel("joy");
          this.M.at({ x: FIELD.x, y: y0 + 26, z: FIELD.z }, FACE);
          a.lie = 0;
          a.stopGestures();
          a.lookAt(() => p.pos);
          a.feel("joy");
          this.M.arch(0.01);
          this.sitDown({ tot: SEATS.tot });
          const eye = y0 + 1.15;
          g.cam.cut(g.cam.back([e.x, eye, e.z], [l.x, y0 + 6.6, l.z], 1.25), [l.x, y0 + 6.6, l.z], 56);
          const shot = g.cam.shot;
          this.steered = true;
          g.sched.run((function* () { yield beat(g, 1.0); this.each((q) => (q.feel("joy"), q.gesture("point")), ["selma", "ib", "noor", "malle"], 0.18); g.hero.gesture("wave"); }).call(this));
          let t = 0;
          yield (dt) => {
            const k = ease.outCubic((t = Math.min(1, t + dt / beat(g, 3.8))));
            big.pos.y = lerp(y0 + 26, y0, k);
            if (g.cam.shot === shot) shot.look.y = lerp(y0 + 6.6, y0 + 3.9, smooth(0.2, 1, k));
            this.carry(dt);
            return t >= 1;
          };
          this.steered = false;
          this.settle();
          for (const id of ALL) kids[id].actor.feel("surprised"), kids[id].actor.gesture("gasp");
          g.hero.feel("surprised");
          g.hero.gesture("gasp");
          yield beat(g, 1.3);
          a.gesture("wave");
          m.gesture("wave");
          this.each((q) => (q.feel("joy"), q.gesture("wave")), ALL, 0.08);
          g.hero.feel("joy");
          g.hero.gesture("wave");
          yield beat(g, 1.4);
        }).call(this),
      );
    } finally {
      this.steered = false;
      free();
    }
  }
  /** Something as large as a house sits down, and it weighs nothing. */
  settle() {
    const { g, big } = this,
      a = big.actor;
    a.lie = 1;
    a.sag.kick(-1.5);
    g.audio.sfx("skypuf", { pos: big.pos, gain: 1, reach: 60 });
    for (let i = 0; i < 40; i++) {
      const w = (i / 40) * TAU,
        q = this.on(Math.cos(w) * 7.6, 0.4, Math.sin(w) * 4.4),
        d = v3(Math.cos(w), 0, Math.sin(w)).applyEuler(E.set(0, a.yaw, 0, "YXZ"));
      g.fx.add({ x: q.x, y: q.y, z: q.z, vx: d.x * 2.6, vy: 0.5 + 0.5 * Math.random(), vz: d.z * 2.6, drag: 1.3, life: 1.5 + 0.7 * Math.random(), size: 0.9 + 0.7 * Math.random(), grow: 1.5, tile: TILE.puff, color: "#ffffff", a: 0.55, add: 0, out: 1 });
    }
    this.gusts.blow(this.on(-3, 0.8, 4.6), this.on(-4.5, 1.0, 9), { n: 3, w: 0.05 });
    this.gusts.blow(this.on(3, 0.8, 4.6), this.on(4.5, 1.0, 9), { n: 3, w: 0.05 });
  }

  // --- In her lap -----------------------------------------------------------------------------------------------------------------------------------------------
  /** They sit in her lap, and go where she goes. `list`: { id: [x, z, yaw] }. */
  sitDown(list, { hop = 0 } = {}) {
    const { g } = this,
      who = (id) => (id === "hero" ? g.hero : id === "muffin" ? g.muffin.actor : id === "tot" ? this.m : this.kids[id].actor);
    this.seats ??= {};
    let i = 0;
    for (const id in list) {
      const a = who(id),
        [x, z, yaw = 0, up = 0] = list[id];
      if (id === "muffin" && !g.muffin.on) continue;
      const s = (this.seats[id] = { id, a, x, z, yaw, up, h: 0, v: 0, k: hop ? 0 : 1, wait: hop ? i++ * 0.07 : 0, T: hop || 1, from: a.pos.clone(), arc: 2.1 + Math.random() * 0.7, dip: new Spring(0, 130, 9) });
      if (id === "hero") g.player.aloft = hop ? true : "still";
      else if (id === "muffin") (g.muffin.mode = "scene"), (g.muffin.held = true);
      else {
        const b = id === "tot" ? this.body : this.kids[id];
        b.held = true;
        if (!hop) this.show(b);
      }
      if (!hop) this.pose(s);
    }
    this.off.includes(this.standUp) || this.later((this.standUp = () => this.rise()));
  }
  /** Nobody sits there any more. */
  rise() {
    if (!this.seats) return;
    for (const id in this.seats) this.leave(id);
    this.seats = null;
  }
  leave(id) {
    const { g } = this;
    if (id === "hero") g.player.aloft = false;
    else if (id === "muffin") g.muffin.held = false;
    else if (id !== "tot") this.kids[id].held = false;
    this.seats[id].a.tilt.set(0, 0, 0);
    delete this.seats[id];
  }
  pose(s) {
    if (s.id === "tot" || s.id === "muffin" || s.id === "karla") return;
    s.a.gesture("sit", { hold: true });
  }
  /** She is soft: the deeper somebody lands, the higher they come up again. */
  plump(s, force = 1) {
    const { g } = this;
    s.dip.kick(-1.9 * force);
    s.a.squash?.kick(-2.6 * force);
    this.big.actor.sag.kick(-0.16 * force);
    if (s.id === "hero" || Math.random() < 0.2) g.audio.sfx(["bounce_1", "bounce_2", "bounce_3"], { pos: s.a.pos, gain: s.id === "hero" ? 0.7 : 0.35, rate: 0.85, vary: 0.12 });
    if (Math.random() < 0.5) g.fx.puff(s.a.pos, { n: 3, size: 0.35, color: "#ffffff", y: 0.1 });
  }
  /** Everybody up in the air. */
  bounce(v) {
    for (const s of Object.values(this.seats)) {
      if (s.id === "tot" && v < 6) continue;
      s.next = v * (0.88 + 0.24 * Math.random()) * (s.id === "karla" ? 0.82 : 1);
      s.wait = Math.random() * 0.16;
    }
  }
  carry(dt) {
    const { g } = this,
      yaw = this.big.actor.yaw;
    for (const s of Object.values(this.seats)) {
      const lap = 2.07 + 0.42 * smooth(1.2, 3, Math.abs(s.x)) + 0.36 * smooth(2.9, 2.1, s.z) + s.up,
        d = s.dip.step(dt, 0);
      if (s.k < 1) {
        if ((s.wait -= dt) > 0) continue;
        if (!s.k) s.a.stopGestures(), s.a.gesture("cheer"), s.a.squash?.kick(3);
        s.k = Math.min(1, s.k + dt / s.T);
        const q = this.on(s.x, lap, s.z, TMP);
        s.a.pos.set(lerp(s.from.x, q.x, s.k), lerp(s.from.y, q.y, s.k) + s.arc * 4 * s.k * (1 - s.k), lerp(s.from.z, q.z, s.k));
        this.turn(s, s.a.yaw + wrap(yaw + s.yaw - s.a.yaw) * Math.min(1, s.k * 1.6 * (dt / s.T) * 4), true);
        if (s.k >= 1) this.plump(s, 1.2), this.pose(s);
        continue;
      }
      if (s.next && (s.wait -= dt) <= 0) {
        s.v = s.next;
        s.next = 0;
        s.h = 0.001;
        s.a.stopGestures();
        if (s.id !== "karla" && s.id !== "muffin" && s.id !== "tot") s.a.gesture(Math.random() < 0.6 ? "whee" : "cheer", { hold: true });
        else s.a.gesture("cheer");
        s.a.feel("joy");
        s.a.squash?.kick(3);
      }
      if (s.h > 0) {
        s.v -= 13 * dt;
        s.h += s.v * dt;
        if (s.h <= 0) {
          const f = Math.min(1.8, -s.v / 4);
          s.h = 0;
          this.plump(s, f);
          s.v = 0;
          if (f > 0.75) s.next = f * 1.5; // and once more, by itself
          else s.a.stopGestures(), this.pose(s);
        }
      }
      this.on(s.x, lap + s.h + d * 0.1, s.z, s.a.pos);
      this.turn(s, yaw + s.yaw, s.h > 0.05);
    }
    if (this.seats.hero) g.player.pos.copy(g.hero.pos);
  }
  turn(s, yaw, air) {
    const { g } = this;
    s.a.yaw = yaw;
    s.a.yawGoal = null;
    s.a.tilt.set(this.big.actor.tilt.x * 0.7, 0, this.big.actor.tilt.z * 0.7);
    if (s.id === "hero") (g.player.yaw = yaw), (g.player.aloft = air ? true : "still");
    else if (s.id === "muffin") g.muffin.grounded = !air;
    else if (s.id !== "tot") this.kids[s.id].grounded = !air;
  }
  /** Everybody cheers where they are. */
  cheer(ids) {
    if (!this.seats) return super.cheer(ids);
    for (const s of Object.values(this.seats)) s.a.feel("joy");
    this.bounce(4.4);
  }
  *lap() {
    const { g, m, big, kids } = this,
      p = g.player,
      free = p.lock(),
      a = big.actor,
      y0 = this.floor(FIELD.x, FIELD.z);
    try {
      this.crowd();
      this.M.at({ x: FIELD.x, y: y0, z: FIELD.z }, FACE);
      a.lie = 1;
      a.gesture("open", { hold: true });
      a.lookAt(() => p.pos);
      this.M.arch(0.01);
      this.sitDown({ tot: SEATS.tot });
      // Up into her lap
      this.lensOn([-7.0, 3.6, 12.6], [-0.2, 2.7, 4.0], 48, 1.35);
      yield* strokes(g, {
        n: 1, icon: "hop", label: "Hop!", back: false, nudge: 6,
        stroke: () => {
          for (const id of ALL) kids[id].actor.lookAt(null), kids[id].actor.feel("joy");
          g.hero.lookAt(null);
          g.hero.feel("joy");
          g.audio.sfx(["jump_1", "jump_2"], { pos: p.pos });
          const { tot, ...rest } = SEATS;
          void tot;
          this.sitDown(rest, { hop: 0.85 });
        },
      });
      yield* until(() => Object.values(this.seats).every((s) => s.k >= 1), 4);
      a.stopGestures();
      a.lookAt(null);
      yield beat(g, 0.4);
      // The best thing of all to jump on
      const up = [4.6, 5.4, 6.4, 7.6, 9.4];
      this.lensOn([-3.2, 4.4, 13.2], [0, 3.7, 2.2], 46, 1.4);
      yield* strokes(g, {
        n: 5, icon: "hop", label: "Hop!", back: false, nudge: 5, gap: 0.8,
        stroke: (i) => {
          this.bounce(up[i]);
          a.feel("joy");
          a.gesture(i % 2 ? "nod" : "talk2");
          g.audio.sfx(["jump_1", "jump_2"], { pos: p.pos, rate: 1 + 0.06 * i });
          g.audio.sfx(GIGGLE, { pos: big.pos, gain: 0.6, rate: 1.1 + 0.08 * i });
          if (i === 3) this.lensOn([6.2, 6.2, 11.0], [0, 4.6, 2.2], 52, 1.4);
          if (i === 4) this.lensOn([0.6, 1.7, 13.6], [0, 6.0, 1.2], 58, 1.35);
        },
      });
      yield beat(g, 1.75);
      yield* until(() => Object.values(this.seats).every((s) => s.h <= 0 && !s.next), 4);
      yield* g.scene(
        (function* () {
          // Two who belong together, and one who would like to be in two places
          const t = this.seats.tot;
          t.yaw = 0.5;
          m.lookAt(() => this.on(-0.6, 5.6, 2.2));
          this.lensOn([2.5, 3.7, 8.0], [0.35, 3.75, 1.6], 44, 1.25);
          a.lookAt(() => m.pos);
          a.feel("happy");
          yield beat(g, 0.5);
          yield* g.say("tot_11", { actor: m, mood: "love", gesture: "point" });
          this.lensOn([-1.6, 3.5, 10.4], [0, 4.7, 0.8], 44, 1.3);
          a.feel("surprised");
          yield beat(g, 0.45);
          a.feel("love");
          yield* g.say("tot_12", { actor: a, mood: "love", gesture: "nod" });
          t.yaw = -0.9;
          m.lookAt(null);
          this.lensOn([0.25, 3.3, 6.5], [0, 2.8, 2.8], 42, 1.3);
          m.feel("joy");
          this.seats.hero.yaw = 1.25;
          t.yaw = -1.45;
          t.up = 0.02;
          yield* this.cake();
          this.seats.hero.yaw = 0;
          t.yaw = 0;
          t.up = SEATS.tot[3];
          g.hero.stopGestures();
          this.lensOn([-2.0, 4.6, 15.2], [0, 4.4, 1.2], 50, 1.45);
          a.feel("joy");
          a.gesture("open");
          yield* this.friend();
          yield beat(g, 0.6);
        }).call(this),
      );
    } finally {
      free();
    }
  }

  // --- Home by cloud ----------------------------------------------------------------------------------------------------------------------------------------------
  *ride() {
    const { g, m, big } = this,
      p = g.player,
      free = p.lock(),
      a = big.actor,
      y0 = this.floor(FIELD.x, FIELD.z),
      yL = this.floor(LAWN.x, LAWN.z);
    try {
      yield* g.scene(
        (function* () {
          this.sitDown(SEATS);
          a.stopGestures();
          a.lookAt(null);
          a.feel("happy");
          a.lie = 0.5;
          this.M.bowOn = false;
          m.lookAt(null);
          for (const s of Object.values(this.seats)) (s.h = s.v = s.next = 0), s.a.lookAt(null), s.a.feel("joy");
          g.mood.tune = { set: "flight", gains: null, fade: 1.0 };
          g.mood.hour = 17.3;
          this.wind = g.audio.sfx("glide_loop", { loop: true, gain: 0.5, rate: 0.85 });
          // Over the wood, out along the coast, and home in the evening sun
          const curve = (q) => new THREE.CatmullRomCurve3(q.map((o) => v3(...o)), false, "centripetal"),
            out = curve([[FIELD.x, y0 + 0.2, FIELD.z], [-6, y0 + 5, -70], [-6, y0 + 13, -65], [6, 30, -53], [30, 42, -34], [52, 46, 0], [46, 47, 42]]), // straight up first: there stands a beech
            home = curve([[-6, yL + 25, -54], [3.5, yL + 16, -27], [OVERHEAD.x, yL + OVERHEAD.up, OVERHEAD.z]]),
            FAR = 12.6,
            T = FAR + 5.0,
            CUTS = [4.4, 8.6, FAR],
            A = v3(),
            B = v3();
          let t = 0,
            shot = -1,
            yaw = FACE,
            bank = 0;
          this.steered = true;
          g.audio.sfx("skypuf", { pos: big.pos, gain: 0.8, rate: 1.2 });
          a.sag.kick(0.8);
          yield (dt) => {
            t = Math.min(T, t + dt * (g.fast ? 9 : 1));
            const far = t < FAR,
              u = far ? ease.in(t / FAR) * 0.55 + (t / FAR) * 0.45 : ease.out((t - FAR) / (T - FAR)),
              way = far ? out : home;
            way.getPointAt(clamp(u), A);
            way.getTangentAt(clamp(u + 0.02, 0, 0.999), B);
            big.pos.copy(A);
            if (!far && shot < 3) yaw = Math.atan2(B.x, B.z);
            const turn = clamp(wrap(Math.atan2(B.x, B.z) - yaw), -0.7, 0.7);
            yaw += turn * (1 - Math.exp(-1.5 * dt));
            bank = damp(bank, clamp(-turn * 0.32, -0.16, 0.16), 2, dt);
            a.yaw = yaw;
            a.yawGoal = null;
            a.tilt.set(0.05 * Math.sin(g.time * 0.9) - 0.04, 0, bank);
            this.carry(dt);
            const n = CUTS.filter((c) => t >= c).length;
            if (n !== shot && (shot = n) >= 0) {
              g.cam.cut([0, 0, 0], [0, 0, 1], [52, 64, 50, 56][n]);
              this.film = g.cam.shot;
              if (n === 1) for (const s of Object.values(this.seats)) if (s.z > 2.6 && s.id !== "karla") s.a.gesture("whee", { hold: true });
              if (n === 2) this.bounce(3.4), g.audio.sfx(GIGGLE, { pos: big.pos, gain: 0.6, rate: 1.2 });
              if (n === 3) this.each((q) => q.gesture("wave"), ALL, 0.1);
            }
            const s = this.film;
            if (g.cam.shot !== s) return t >= T;
            const k = g.cam.portrait ? 1.35 : 1;
            if (n === 0) this.on(lerp(-7.5, -5.0, t / 4.4) * k, 5.2, 13.5 * k, s.pos), this.on(0, 3.6, 1.2, s.look);
            else if (n === 1) this.on(-0.6, 3.7, 1.98, s.pos), this.on(0.1, 2.4, 6.0, s.look); // as one sees it oneself
            else if (n === 2) this.on(8.0 * k, 8.0, 9.0 * k, s.pos), this.on(0.2, 2.3, 1.8, s.look);
            else s.pos.set(LAWN.x + 5.5, yL + 1.5, LAWN.z + 14.5), s.look.lerp(this.on(0, 0.6, 0, TMP), s.look.z === 1 ? 1 : 1 - Math.exp(-5 * dt));
            return t >= T;
          };
          this.steered = false;
          a.tilt.set(0, 0, 0);
        }).call(this),
      );
    } finally {
      this.steered = false;
      this.film = null;
      this.wind?.stop(0.8);
      free();
    }
  }

  // --- By umbrella ---------------------------------------------------------------------------------------------------------------------------------------------------
  *fall() {
    const { g, m, body: b, big, kids, hq } = this,
      p = g.player,
      free = p.lock(),
      a = big.actor,
      y0 = this.floor(LAWN.x, LAWN.z),
      ids = ["hero", ...ALL, ...(g.muffin.on ? ["muffin"] : [])],
      tall = g.cam.portrait;
    try {
      this.M.at({ x: OVERHEAD.x, y: y0 + OVERHEAD.up, z: OVERHEAD.z }, OVERHEAD.yaw);
      a.lookAt(null);
      this.sitDown(SEATS);
      for (const s of Object.values(this.seats)) s.h = s.v = s.next = 0;
      this.lensOn([-5.2, 5.4, 10.5], [0.4, 2.0, 2.6], 50, 1.35);
      yield* strokes(g, {
        n: 1, icon: "hop", label: "Hop!", back: false, nudge: 6,
        stroke: () => {
          g.audio.sfx(["jump_1", "jump_2"], { pos: p.pos });
          for (const id of ids) if (id !== "muffin") this.brolly(id, true, id !== "hero" && Math.random() < 0.6);
        },
      });
      yield* g.scene(
        (function* () {
          // One after the other over the edge, and down there is home
          const land = {},
            c = v3(LAWN.x, y0, LAWN.z);
          ids.forEach((id, i) => {
            const w = (i / ids.length) * TAU + 0.4,
              r = id === "muffin" ? 1.5 : 2.3 + (i % 3) * 0.55,
              s = this.seats[id];
            land[id] = { a: s.a, from: null, edge: this.on(s.x * 1.1, 2.6, 6.0 + 0.4 * (i % 3)), x: c.x + Math.sin(w) * r, z: c.z + Math.cos(w) * r, t: -0.09 * i, T: 5.2 + (i % 4) * 0.22, w: i * 1.7 };
          });
          this.steered = true;
          const down = (dt) => {
            if (g.fast) dt *= 9;
            let all = true;
            for (const id of ids) {
              const q = land[id];
              if (q.done) continue;
              all = false;
              if ((q.t += dt) < 0) continue;
              if (!q.from) {
                q.from = q.a.pos.clone();
                this.leave(id);
                if (id === "hero") p.aloft = true;
                else if (id === "muffin") g.muffin.held = true;
                else kids[id].held = true;
                q.a.stopGestures();
                q.a.feel("joy");
                q.y = this.floor(q.x, q.z);
              }
              // First a hop out over the edge, and from there down through the air
              const k = Math.min(1, q.t / q.T),
                e = Math.min(1, q.t / 0.7),
                f = clamp((q.t - 0.7) / (q.T - 0.7)),
                sway = Math.sin(q.t * 1.9 + q.w) * (1 - k) * e,
                o = q.edge;
              if (e < 1) q.a.pos.set(lerp(q.from.x, o.x, e), lerp(q.from.y, o.y, e) + 4 * e * (1 - e) * 0.9, lerp(q.from.z, o.z, e));
              else q.a.pos.set(lerp(o.x, q.x, f) + sway * 0.5, lerp(o.y, q.y, 0.2 * f * f + 0.8 * f), lerp(o.z, q.z, f) + Math.sin(q.t * 1.6 + q.w) * f * (1 - f) * 1.4);
              q.a.yaw += dt * 0.5 * (q.w % 2 > 1 ? 1 : -1) * (1 - k);
              q.a.tilt.set(0, 0, sway * 0.16);
              if (k >= 1) {
                q.done = true;
                q.a.tilt.set(0, 0, 0);
                q.a.squash?.kick(-3);
                g.audio.sfx(["land_soft_1", "land_soft_2"], { pos: q.a.pos, gain: 0.6, vary: 0.1 });
                g.fx.puff(q.a.pos, { n: 4, size: 0.3, color: "#ffffff", y: 0.05 });
                if (id === "hero") p.place(q.x, q.z, q.a.yaw), (p.aloft = false);
                else if (id === "muffin") (g.muffin.held = false), g.muffin.place(q.x, q.z, q.a.yaw, null, "island");
                else (kids[id].held = false), kids[id].place(q.x, q.z, q.a.yaw, null, "island");
              }
            }
            if (this.seats) this.carry(dt);
            return all;
          };
          // Umbrellas from above, like sweets thrown on a lawn
          const e = this.on(0.3, 6.4, 3.0),
            l = this.on(0.1, -4.0, 9.0);
          g.cam.cut(e.toArray(), l.toArray(), 58);
          let t = 0;
          yield (dt) => (down(dt), (t += dt) > 2.7);
          const f = v3(c.x + 3.8, y0 + 0.85, c.z + 10.6);
          g.cam.cut(g.cam.back(f.toArray(), [c.x, y0 + 4.4, c.z], 1.2), [c.x, y0 + 4.4, c.z], 58);
          const shot = g.cam.shot;
          yield (dt) => {
            t += dt;
            if (g.cam.shot === shot) shot.look.y = lerp(y0 + 4.4, y0 + 1.7, smooth(2.6, 5.6, t));
            return down(dt);
          };
          this.steered = false;
          // He has boots on. Of course he comes along
          this.leave("tot");
          this.seats = null;
          for (const id of ids) if (id !== "muffin") this.brolly(id, false);
          p.place(c.x, c.z + 1.5, Math.PI);
          this.hang(c.x, y0 + 0.75, c.z, 3.4);
          this.spot.set(c.x + 0.2, y0 + 1.7, c.z - 0.3);
          m.face((m.yaw = 0));
          m.lookAt(this.eyes);
          m.feel("joy");
          g.hero.lookAt(() => b.pos);
          for (const id of ALL) {
            const q = kids[id];
            q.actor.face(yawTo(q.pos, c));
            q.actor.lookAt(() => b.pos);
          }
          yield beat(g, 0.75);
          this.mid = { x: c.x, y: y0, z: c.z, yaw: 0 };
          g.cam.close(m, { yaw: 0.2, dist: tall ? 0.66 : 0.8, fov: 38, height: -0.1 });
          this.makeWay(0.7);
          yield beat(g, 0.4);
          yield* g.say("tot_13", { actor: m, mood: "proud", gesture: "cheer" });
          // And up there somebody waves
          const u = v3(c.x + 2.6, y0 + 0.7, c.z + 7.4),
            v = [lerp(big.pos.x, c.x, 0.4), y0 + 6.8, lerp(big.pos.z, c.z, 0.4)];
          g.cam.cut(g.cam.back(u.toArray(), v, 1.2), v, 62);
          g.sched.run(over(beat(g, 0.8), (k) => (a.tilt.x = 0.26 * k), ease.inOut)); // she leans out over the edge
          a.lookAt(() => p.pos);
          a.gesture("wave");
          a.feel("love");
          for (const id of ALL) kids[id].actor.lookAt(() => big.pos);
          g.hero.lookAt(() => big.pos);
          m.lookAt(() => big.pos);
          this.each((q) => q.gesture("wave"), ALL, 0.08);
          g.hero.gesture("wave");
          m.gesture("wave");
          this.M.leave();
          yield beat(g, 3.0);
        }).call(this),
      );
      for (const id of ALL) kids[id].actor.lookAt(null), (kids[id].busy = false);
      g.hero.lookAt(null);
      g.muffin.mode = "follow";
      g.muffin.actor.lookAt(null);
      g.mood.hour = null;
      g.mood.tune = null;
      g.cam.behind(Math.PI + 0.3);
    } finally {
      this.steered = false;
      p.aloft = false;
      free();
    }
    yield* this.indoors();
    void hq;
  }
  /** In through the door of the muffin, with his boots on. */
  *indoors() {
    const { g, m, body: b, hq } = this,
      at = hq.prop.root.position,
      s = b.pos.clone();
    this.mode = "";
    m.lookAt(null);
    m.gesture("fly", { hold: true });
    m.face(yawTo(b.pos, at));
    yield* over(beat(g, 4.2), (k) => b.pos.set(lerp(s.x, at.x, k), lerp(s.y, at.y + 5.4, Math.min(1, k * 1.15)) + Math.sin(k * Math.PI) * 1.6, lerp(s.z, at.z, k)), ease.inOut);
    m.stopGestures();
    g.fx.puff(b.pos, { n: 8, size: 0.4, color: "#ffffff", y: 0 });
    g.audio.sfx("bubble_pop_1", { pos: b.pos, gain: 0.5 });
    b.held = b.always = false;
    hq.away(b);
  }

  // --- With the whistle ------------------------------------------------------------------------------------------------------------------------------------
  /** Sun, rain, snow, or a rainbow: one only has to say which. He comes along, for it is he who makes it. */
  static effect(g, a) {
    const st = g.story,
      W = st.weather,
      hq = st.hq,
      b = hq.monsters.tot,
      p = g.player,
      out = () => g.space.outside,
      to = v3(),
      at = b.pos.clone(),
      off = [],
      seed = (from, r) => ({ w: Math.random() * TAU, r: from + r * Math.sqrt(Math.random()) });
    let kind = null,
      t = 0,
      fall = 0,
      sown = 0,
      cap = 0,
      gone = false,
      brolly = null,
      bed = null,
      bow = null,
      hat = null,
      day = null;
    b.held = true;
    a.glad = 1;
    a.high = 1;
    a.rain = 0;
    a.shine = 0.2;
    const choose = (id) => {
      kind = id;
      t = 0;
      W.wish(id);
      a.stopGestures();
      a.gesture("cheer");
      a.squash.kick(5);
      a.feel("joy");
      g.audio.sfx(GIGGLE, { pos: b.pos, gain: 0.8, rate: 1.42 });
      g.audio.sfx({ sol: "stardust_7", regn: "pust_alle", sne: "snow_poof", regnbue: "color_wave" }[id], { pos: b.pos, gain: 0.8 });
      g.fx.burst(b.pos, 24, { y: 0.3, tile: { sol: [TILE.spark, TILE.star], regn: TILE.drop, sne: TILE.flake, regnbue: [TILE.star, TILE.spark] }[id], colors: { sol: ["#ffe14a", "#fff3b0"], regn: DROPS, sne: ["#ffffff"], regnbue: SEVEN }[id], size: 0.16, speed: 2.6, add: id === "regn" ? 0 : 0.3 });
      g.stats.wishes = (g.stats.wishes ?? 0) + 1;
      if (g.stats.wishes < 4 || Math.random() < 0.4) g.tell("tot_17", { prio: 2, actor: a, mood: "proud" });
      a.shine = { sol: 1, regnbue: 0.6 }[id] ?? 0;
      if ((id === "sol" || id === "regnbue") && out() && G.uNight.value > 0.12) {
        // In the middle of the night the sun has to get up first
        day = { was: g.mood.hour, rate: g.mood.rate };
        g.mood.hour = MORNING;
        g.mood.rate = 2.4;
        g.audio.sfx("snore_out", { gain: 0.25, rate: 0.7, delay: 0.3 });
      }
      a.glad = id === "regn" ? 0.15 : 1; // it is good rain, and he is not sad at all
      if (id === "regn") {
        brolly = new Paraply(g, BROLLY.hero, { r: 0.6 });
        brolly.hold(g.hero, { side: 1, up: 0.44 }).open(true);
      } else if (id === "sol") bed = new Bed(g, g.engine.tier === "low" ? 26 : 60);
      else if (id === "regnbue") bow = new Rainbow(g.world.scene, true, 0.3);
      else {
        // Whoever stands still gets a cap of snow, and shakes it off with a hop
        const h = g.hero.j.head,
          m = new THREE.Matrix4();
        hat = toy([P(sph(0.15, 0, 0, 0, 1, 0.42, 1), "#ffffff"), P(sph(0.095, 0.025, 0.05, -0.01, 1, 0.62, 1), "#f6faff"), P(sph(0.05, -0.05, 0.055, 0.03, 1, 0.7, 1), "#ffffff")]);
        hat.matrixAutoUpdate = false;
        g.root.add(hat);
        const lid = {
          update() {
            const k = smooth(0, 1, cap);
            hat.visible = g.hero.shown && k > 0.02;
            hat.matrix.multiplyMatrices(h.matrixWorld, m.makeScale(k, k, k).setPosition(0, g.state.look?.hat ? 0.47 : 0.4, -0.01));
          },
        };
        g.props.add(lid);
        off.push(() => g.props.delete(lid));
        off.push(g.on("land", () => {
          if (cap < 0.25) return;
          cap = 0;
          g.audio.sfx("snow_poof", { pos: p.pos, gain: 0.7 });
          g.fx.burst(p.pos, 20, { y: 0.95, tile: TILE.flake, color: "#ffffff", size: 0.12, speed: 1.8, up: 1.4, add: 0 });
        }));
      }
    };
    g.ui.powers([{ id: "sol", icon: "sun", text: "Sol" }, { id: "regn", icon: "cloud", text: "Regn" }, { id: "sne", icon: "sne", text: "Sne" }, { id: "regnbue", icon: "rainbow", text: "Regnbue" }], choose);
    const stop = () => {
      if (gone) return;
      gone = true;
      if (!kind) g.ui.powers(null);
      W.wish(null);
      if (day && g.mood.hour === MORNING) (g.mood.hour = day.was === 21.8 ? null : day.was), (g.mood.rate = day.rate);
      for (const f of off) f();
      hat?.removeFromParent();
      bow?.mesh.removeFromParent();
      if (brolly) brolly.open(false), g.sched.run((function* () { yield 0.35; brolly.hold(null); brolly.remove(); })());
      if (bed) g.sched.run((function* () { yield 4; bed.remove(); })());
      a.shine = 0;
      a.rain = 0;
      a.lookAt(null);
      b.held = false;
      if (b.space === "none" || (b.space === "hq" && g.space.id === "hq")) return;
      g.fx.puff(b.pos, { n: 10, size: 0.45, color: "#ffffff", y: 0.3 });
      hq.away(b);
    };
    stop.step = (dt, o) => {
      t += dt;
      if (!kind) {
        o.t = 0;
        if (t > 25) return void (o.t = o.T);
      }
      // Up beside the child, where he can be seen and is in nobody's way
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw),
        up = g.space.outside ? 1.55 : 1.25;
      if (b.space !== g.space.id) (b.space = g.space.id), at.copy(p.pos).setY(p.pos.y + up), (b.wasNear = undefined);
      to.set(p.pos.x + c * 0.85 + s * 0.3, p.pos.y + up, p.pos.z - s * 0.85 + c * 0.3);
      at.lerp(to, 1 - Math.exp(-(3.4 + p.speed * 1.2) * dt));
      b.pos.set(at.x, at.y + 0.05 * Math.sin(t * 1.7), at.z);
      a.face(kind && p.speed > 1 ? p.yaw : yawTo(b.pos, p.pos));
      if (!kind) return;
      const floor = (x, z) => (out() ? g.world.ground.heightAt(x, z) : p.pos.y);
      // What comes out of him
      fall += dt * { sol: 7, regn: 26, sne: 16, regnbue: 12 }[kind];
      for (; fall > 1; fall--) {
        const q = seed(0, 0.27),
          x = b.pos.x + Math.cos(q.w) * q.r,
          z = b.pos.z + Math.sin(q.w) * q.r,
          y = b.pos.y + 0.08,
          h = Math.max(0.1, y - floor(x, z));
        if (kind === "regn") g.fx.add({ x, y, z, vx: 0, vy: -1, vz: 0, g: 9, life: (Math.sqrt(1 + 18 * h) - 1) / 9, size: 0.055, stretch: 0.05, tile: TILE.drop, color: DROPS[(Math.random() * 3) | 0], out: 0.02 });
        else if (kind === "sne") g.fx.add({ x, y, z, vx: 0, vy: -0.7, vz: 0, sway: 0.5, life: h / 0.7, size: 0.07 + 0.05 * Math.random(), tile: TILE.flake, color: "#ffffff", spin: 1, out: 0.2 });
        else g.fx.add({ x: x + (x - b.pos.x), y: y + 0.25, z: z + (z - b.pos.z), vx: 0, vy: 0.2, vz: 0, life: 1, size: 0.09 + 0.07 * Math.random(), tile: TILE.spark, color: kind === "sol" ? "#ffe27a" : SEVEN[(Math.random() * 7) | 0], add: 0.6 });
      }
      if (kind === "sol" && out() && p.grounded) {
        // Where one walks in the sun, something comes up
        sown += p.speed * dt + 0.25 * dt;
        if (sown > 0.42) {
          sown = 0;
          const q = seed(0.35, 0.8),
            x = p.pos.x + Math.cos(q.w) * q.r - s * 0.5,
            z = p.pos.z + Math.sin(q.w) * q.r - c * 0.5,
            land = g.world.ground;
          if (land.waterAt(x, z) < land.heightAt(x, z)) bed.grow(x, land.heightAt(x, z), z, FLOWERS[(Math.random() * FLOWERS.length) | 0], 0.8 + 0.6 * Math.random());
          if (land.restoredAt(x, z) < 0.6) land.dab(x, z, 1.7);
        }
      }
      if (hat && out() && p.stillT > 0.4) cap = Math.min(1, cap + dt * 0.16);
      if (bow) {
        // A small one goes along, over the child's head
        const r = 0.66 * (p.size ?? 1),
          k = Math.min(1, t / 1.4);
        bow.stand(to.set(p.pos.x - Math.cos(g.cam.yaw) * r, p.pos.y + 0.6 * (p.size ?? 1), p.pos.z + Math.sin(g.cam.yaw) * r), r, g.cam.yaw + Math.PI / 2, 0, k, 1.5);
      }
    };
    if (g.fast) choose("regnbue");
    return stop;
  }

  // --- When he has moved in -----------------------------------------------------------------------------------------------------------------------------------------
  /** He is so happy to live here. It has only rained a little. */
  static *home(T, a) {
    const { g } = T,
      hq = g.story.hq,
      b = hq.monsters.tot,
      n = T.A("anton");
    a.glad = a.s.glad = 0.72; // so white that the lamp has something to colour
    a.shine = 0;
    T.face("karla", a).lookAt(() => a.pos);
    T.close("karla", { yaw: 0.4 });
    yield* T.say("tot_14", { mood: "happy", gesture: "talk1" });
    T.hole("tot", 1.5);
    a.gesture("wave");
    a.rain = 0.5;
    yield* g.say("tot_15", { actor: a, mood: "proud", gesture: "cheer" });
    // Below him somebody has put his hat on, to be on the safe side
    const h = n.headHeight * n.scaleNow * 1.42;
    T.put("anton", [-0.5, -3.95, 0.12]);
    n.lookAt(() => b.pos);
    n.feel("surprised");
    a.lookAt(() => n.pos);
    a.gesture("peep");
    T.cut([0.12, 1.42, -1.35], [-0.42, 1.36, -4.4], 50, 1.2);
    yield beat(g, 0.35);
    const wet = new TotHunt(hq);
    for (let i = 0; i < 3; i++) {
      yield* wet.plop(v3(n.pos.x, n.pos.y + h, n.pos.z), n.pos.y + 2.1);
      yield beat(g, 0.14);
    }
    const q = new Paraply(g, BROLLY.anton, { r: 0.54 });
    q.hold(n).open(true);
    n.feel("joy");
    yield beat(g, 1.2);
    q.open(false);
    yield beat(g, 0.3);
    q.hold(null);
    q.remove();
    wet.end();
    n.lookAt(null);
    a.rain = 0;
    a.shine = 0;
  }
}
const UP = v3(0, 1, 0),
  TMP = v3(),
  E = new THREE.Euler();
