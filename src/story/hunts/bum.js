// The eighth hunt: the cups hop on the table, for something large says BUM. Every stroke runs out over the island in a ring, and
// whoever walks against the rings comes closer, until the whole wood dances. In the glade sits somebody whose heart beats so hard
// when he is alone that he has to drum along with it. He asks with his drum, and one answers by jumping from toadstool to toadstool.
import { Hunt, ALL, strokes } from "../hunt.js";
import { beat, clamp, damp, flat, lerp, over, smooth, until, v3, want, yawTo, TILE } from "../kit.js";
import { GESTURES } from "../../actors/actor.js";
import { item } from "../../game/items.js";
import { Drum, podium, pitch } from "./drums.js";
import { Road } from "./things.js";

const STAGE = { x: -130.5, z: 18.2 }, // the stump. Pictures are taken from the south; behind it the wood swings
  SEAT = 0.727, // so high is the stump
  HEART = 88, // his heart, beats a minute: four of them from one large stroke to the next
  GAME = 100, // and so fast he drums for somebody else
  MUSIC = 116,
  WAY = [[-40, 54], [-49, 47], [-57, 39], [-75, 31], [-93, 31], [-111, 31], [-121, 28], [-127, 23]],
  SONG = [..."DEFAAFBAGEEEFGABCd"], // the first lines of the colour song, along the path
  /** What he drums: when (in beats), which notes, and which strokes are large. */
  ROUNDS = [
    { at: [0, 1, 2], notes: [..."DEF"], big: [0, 1, 2], music: { dans_tromme: 1 } },
    { at: [0, 0.5, 1, 2], notes: [..."AAFB"], big: [2, 3], music: { dans_tromme: 1, dans_bas: 1 } },
    { at: [0, 0.5, 1, 2, 2.5, 3, 4], notes: [..."DEFABCd"], big: [2, 5, 6], music: { dans_tromme: 1, dans_bas: 1, dans_alle: 1 } },
  ],
  ALLE = { dans_tromme: 1, dans_bas: 1, dans_alle: 1 },
  BUMS = ["bum_1", "bum_2", "bum_3"],
  STAMPS = ["stamp_1", "stamp_2"],
  /** The chords of the dance, a bar each, and what the vacuum cleaners can beep along: which beep, and how many half tones up. */
  CHORDS = ["D", "D", "G", "A", "D", "Bm", "Em", "A", "G", "G", "D", "Bm", "Em", "D", "A", "D"],
  BEEPS = { D: [[4, 0], [2, 1]], G: [[4, 0], [2, 2]], A: [[1, 0], [3, 0]], Bm: [[4, 0], [2, 1]], Em: [[3, 0], [2, 2]] },
  LEAVES = ["bush_rustle_1", "bush_rustle_2", "bush_rustle_3"],
  /** Behind the stump, on both sides of it: metres to the right, metres towards the lens. */
  CROWD = { selma: [-1.75, -1.0], viggo: [1.75, -1.0], muffin: [1.15, -1.35], karla: [-1.2, -1.75], noor: [2.55, -1.35], ib: [0.95, -2.3], bo: [-0.75, -2.55], fie: [-2.55, -0.8], anton: [-3.25, -0.35], malle: [3.25, -0.6] };

export class BumHunt extends Hunt {
  static id = "bum";
  static name = "Bum";
  static title = "Den, der får alt til at danse";
  static icon = "tromme";
  static colour = "#2fc6c0";
  static body = { radius: 0.36, speed: 3.2 };
  static nest = 0.66;
  static lamp = 0.4;
  static visit = ["bum_19"];
  static power = { time: 32, line: "bum_18", icon: "tromme", stays: true };
  seen = { x: STAGE.x, z: STAGE.z };
  clock = 0; // beats of his heart
  mode = "";

  // --- At the table ---------------------------------------------------------------------------------------------------------------
  /** Cups and cakes along the edge of the table. They hop when it says BUM. */
  laid() {
    const { g, hq } = this,
      kinds = ["teacup", "muffin", "teacup", "cookie", "teacup", "muffin", "teacup", "cookie", "teacup"],
      list = [0.2, 2.25, 5.72, 5.2, 6.85, 8.0, 9.5, 11.15, 13.95].map((h, i) => {
        const a = (h / 16) * Math.PI * 2,
          r = 0.99,
          low = { teacup: 0.035, muffin: 0.08, cookie: 0.013 }[kinds[i]],
          size = kinds[i] === "teacup" ? 1.5 : 1.15,
          p = hq.at(Math.sin(a) * r, 0.482 + low * size, 0.1 - Math.cos(a) * r),
          mesh = item(kinds[i], size);
        mesh.position.copy(p);
        mesh.rotation.y = i * 1.7;
        g.root.add(mesh);
        return { mesh, kind: kinds[i], p, y: 0, v: 0, tip: 0, tv: 0, turn: i * 1.7 };
      }),
      q = {
        update(dt) {
          for (const c of list) {
            if (c.y > 0 || c.v > 0) {
              c.v -= 7.5 * dt;
              c.y += c.v * dt;
              if (c.y <= 0) {
                if (c.v < -0.45) g.audio.sfx(c.kind === "teacup" ? ["ting_1", "ting_2"] : ["klonk_1", "klonk_2"], { pos: c.p, gain: c.kind === "teacup" ? 0.16 : 0.12, rate: 1.5 + Math.random() * 0.5 });
                c.y = 0;
                c.v = c.v < -0.45 ? -c.v * 0.4 : 0;
              }
            }
            c.tv += (-c.tip * 190 - c.tv * 7) * dt;
            c.tip += c.tv * dt;
            c.mesh.position.y = c.p.y + c.y;
            c.mesh.rotation.set(clamp(c.tip, -0.6, 0.6), c.turn, clamp(c.tip, -0.6, 0.6) * 0.6);
          }
        },
      };
    g.props.add(q);
    const off = this.later(() => {
      g.props.delete(q);
      for (const c of list) c.mesh.removeFromParent();
    });
    return { list, off };
  }
  *brief(T) {
    const { g, hq, kids } = this,
      { A } = T,
      { list, off } = this.laid(),
      h = g.hero,
      mid = () => hq.at(0, 0.5, 0.1),
      bum = (k) => {
        g.audio.sfx("bum_fjern", { gain: 0.6 + 0.5 * k, vary: 0 });
        g.cam.shake(0.05 + 0.1 * k);
        for (const c of list) (c.v = (0.75 + Math.random() * 0.55) * k), (c.tv = (Math.random() - 0.5) * 9 * k), (c.turn += (Math.random() - 0.5) * 0.5 * k);
        for (const id in kids) {
          kids[id].actor.squash.kick(-1.5 * k);
          if (k > 0.9 && id !== "karla") g.sched.run((function* () { yield 0.06 + Math.random() * 0.05; kids[id].hop(1.7 * k); })());
        }
        h.squash.kick(-1.5 * k);
        g.muffin.actor.squash.kick(-1.8 * k);
        for (const id of hq.living) hq.monsters[id].actor.squash.kick(-1.4 * k);
      };
    // A cup of cocoa, and nobody says anything
    const cup = list[2].p,
      o = hq.room.origin,
      X = cup.x - o.x,
      Z = cup.z - o.z;
    T.cut([X * 0.2 - 0.1, 0.86, Z * 0.2], [X * 1.04, 0.61, Z * 1.04 + 0.02], 35, 1.3);
    g.cam.film(0.85, 0.8);
    A("fie").lookAt(() => cup);
    yield beat(g, 0.9);
    bum(0.55);
    yield beat(g, 1.15);
    for (const id in kids) kids[id].actor.feel("surprised");
    bum(0.8);
    yield beat(g, 0.95);
    T.cut([2.35, 1.75, 2.75], [-0.1, 0.5, -0.35], 48, 1.15);
    T.look(() => A("fie").pos);
    g.sched.run((function* () { yield beat(g, 1.1); bum(0.95); })());
    const fie = g.sched.run(T.say("bum_b_1", { mood: "surprised", gesture: "point", far: true }));
    yield beat(g, 0.7);
    T.close("fie", { yaw: 0.3 });
    yield* until(() => fie.done, 5);
    // All of them look at somebody whose heart is always in his mouth
    T.look(() => A("viggo").pos);
    T.cut([0.28, 1.2, 0.3], [-0.62, 0.7, -1.34], 36, 1.25);
    A("viggo").lookAt(null);
    A("viggo").feel("scared");
    A("viggo").gesture("hug", { hold: true });
    g.audio.sfx("heartbeat", { gain: 0.55, rate: 1.7, vary: 0 });
    yield beat(g, 0.75);
    g.audio.sfx("heartbeat", { gain: 0.55, rate: 1.7, vary: 0 });
    yield beat(g, 0.45);
    yield* T.say("bum_b_2", { mood: "scared" });
    A("viggo").stopGestures();
    // And then the whole room jumps
    T.look(mid);
    T.cut([-2.5, 1.95, 2.95], [0.05, 0.62, -0.45], 52, 1.12);
    yield beat(g, 0.35);
    for (const k of [1, 1, 1.25]) {
      bum(k);
      yield beat(g, 0.72);
    }
    T.cut([-0.1, 1.05, 0.62], [-1.6, 0.8, 0.08], 38, 1.25);
    A("karla").lookAt(null);
    yield* T.say("bum_b_3", { mood: "joy", gesture: "point" });
    g.sched.run((function* () {
      for (let i = 0; i < 3; i++) {
        yield beat(g, 1.6);
        if (g.space.id === "hq") bum(0.6);
      }
      off();
    })());
  }

  // --- The wood --------------------------------------------------------------------------------------------------------------------
  /** Where something on the stage is, in metres from the stump: to the right, up, and towards the lens. */
  on(x, y, z, out = v3()) {
    return out.set(STAGE.x + x, this.y0 + y, STAGE.z + z);
  }
  lens(a, b, fov = 40, k = 1.25, seconds = 0) {
    const { g } = this,
      l = this.on(...b).toArray();
    g.cam.cut(g.cam.back(this.on(...a).toArray(), l, k), l, fov, seconds);
  }
  /** The stump, and a row of small drums along the path that nobody can see yet. */
  stock() {
    const { g } = this,
      ground = g.world.ground,
      floor = (x, z) => ground.heightAt(x, z),
      road = new Road(WAY, floor),
      solids = g.spaces.island.solids;
    this.y0 = floor(STAGE.x, STAGE.z);
    this.stump = this.put(podium(), this.on(0, 0, 0));
    this.stump.rotation.y = 0.42;
    const wall = { x: STAGE.x, z: STAGE.z, r: 0.66, y0: this.y0 - 1, y1: this.y0 + SEAT, surface: "wood" };
    solids.add(wall);
    this.later(() => solids.remove(wall));
    this.trail = SONG.map((note, i) => {
      const s = 6 + (i / (SONG.length - 1)) * (road.L - 15),
        q = road.at(s, (i % 2 ? 1 : -1) * (0.8 + 0.25 * Math.sin(i * 2.3)));
      return Object.assign(new Drum(g, { x: q.x, z: q.z, note, r: 0.3 + 0.06 * Math.sin(i * 1.7), h: 0.36 + 0.08 * Math.sin(i * 3.1) }), { cool: 0 });
    });
    this.later(() => {
      for (const d of [...this.trail, ...(this.row ?? [])]) d.remove();
    });
    for (const id in ALLE) g.audio.load?.("music", id)?.catch?.(() => {});
  }
  *run() {
    const { g, m, body: b } = this,
      p = g.player;
    this.stock();
    g.mood.hour = 11.2;
    g.mood.tune = { set: "dans", gains: {}, fade: 2 }; // he must be heard
    this.later(() => {
      g.mood.hour = null;
      g.dance.clear();
      m.play = m.tap = m.shy = m.heart = 0;
      m.stopGestures();
      b.held = b.always = false;
      g.hero.stopGestures();
      p.aloft = false;
      this.calmDown();
    });
    b.stop();
    b.brain = null;
    b.held = b.always = true;
    b.solid = b.hidden = false;
    b.place(STAGE.x, STAGE.z, Math.PI * 0.93, this.y0 + SEAT, "island");
    b.wasNear = undefined;
    m.shown = true;
    m.play = 1;
    m.lids = 0.75;
    m.feel("neutral");
    this.mode = "heart";
    yield* this.out({
      big: [[8, 24], [22, -28], [40, -60], [40, -75]],
      twins: [[5, 26], [6, 46], [40, 44], [78, 28]],
      noor: [[5, 26], [5, 50], [-10, 69], [-24, 52]],
    });
    want(g, { pos: v3(STAGE.x + 2.6, this.y0, STAGE.z + 6.4), r: 1.2, space: "island" });
    g.sched.run((function* () {
      yield 1.8;
      if (this.mode === "heart") this.radio("bum_1");
    }).call(this));
    yield* until(() => this.mode === "heart" && g.space.id === "island" && flat(p.pos, STAGE) < 9.5 && p.grounded && !p.ride && !g.cutscene);
    g.setGoal(null);
    want(g, null);
    yield* this.arrive();
    const free = p.lock();
    try {
      for (let i = 0; i < ROUNDS.length; i++) yield* this.round(i);
    } finally {
      free();
    }
    yield* this.hearts();
    g.story.powers.offer("bum");
  }

  // --- Follow the rings -------------------------------------------------------------------------------------------------------------
  /** One stroke of his heart, as it sounds from here. */
  stroke(k) {
    const { g, m, body: b } = this,
      d = flat(g.player.pos, b.pos),
      near = smooth(70, 14, d);
    m.strike(k, 0.14);
    g.sched.run((function* () {
      yield 0.14;
      if (this.mode !== "heart") return;
      if (near < 0.97) g.audio.sfx("bum_fjern", { pos: b.pos, reach: 420, gain: k * (1 - 0.75 * near) * (0.55 + 0.45 * smooth(170, 60, d)), rate: 1 + 0.06 * (1 - k), vary: 0, limit: 0 });
      if (near > 0.03) g.audio.sfx(BUMS, { pos: b.pos, reach: 60, gain: k * near * 0.95, rate: 1 + 0.08 * (1 - k), vary: 0.01, limit: 0 });
      if (g.space.outside && k > 0.8) g.dance.boom(b.pos, 1.25, d + 45, Math.max(0, d - 30));
    }).call(this));
  }
  act(dt) {
    const { g, mode } = this,
      p = g.player,
      D = g.dance;
    if (mode !== "heart") return;
    const d = flat(p.pos, STAGE),
      was = this.clock * 2,
      out = g.space.outside;
    this.clock += (dt * HEART) / 60;
    const now = Math.floor(this.clock * 2);
    if (now !== Math.floor(was)) {
      // Eight half beats to a bar: small, LARGE, and in between the wood plays along
      const n = now % 8,
        there = (r) => v3(p.pos.x + (STAGE.x - p.pos.x) * 0.12 + (Math.random() - 0.5) * r, p.pos.y + 2, p.pos.z + (STAGE.z - p.pos.z) * 0.12 + (Math.random() - 0.5) * r);
      if (n === 0) this.stroke(1);
      if (n === 7) this.stroke(0.5);
      if (out && !g.cutscene) {
        if (d < 80 && (n === 2 || n === 6)) g.audio.sfx(LEAVES, { pos: there(14), gain: 0.55, rate: 1.1 });
        if (d < 62 && n === 4) g.audio.sfx("svamp", { pos: there(10), gain: 0.34, rate: pitch("D") / 2, vary: 0 });
        if (d < 45 && (n === 3 || n === 5)) g.audio.sfx("svamp", { pos: there(10), gain: 0.26, rate: pitch(n === 3 ? "A" : "F") / 2, vary: 0 });
      }
    }
    // The nearer, the more everything dances
    const k = out ? smooth(88, 26, d) * 0.85 : 0;
    if (k > 0.03) {
      D.go(k, { bpm: HEART, set: null });
      D.at = this.clock;
    } else if (D.on) D.stop();
    if (!g.cutscene) this.path(dt, d);
  }
  /** Along the path: drums that pop up when a ring runs under them, and feet that dance all by themselves. */
  path(dt, d) {
    const { g, trail, kids } = this,
      p = g.player,
      rings = g.dance.rings;
    if (g.space.id !== "island") return;
    for (const q of trail) {
      const near = flat(q, p.pos);
      q.cool -= dt;
      if (!q.up) {
        if (near < 26 && rings.some((r) => Math.abs(Math.hypot(q.x - r.x, q.z - r.z) - r.r) < 1.6)) q.show();
        continue;
      }
      if (near > 60) q.show(false);
      if (q.cool > 0) continue;
      const over_ = p.pos.y - q.y;
      if (near < q.r + 0.28 && !p.grounded && p.vel.y < 0.5 && over_ < q.h + 0.25 && over_ > -0.2) {
        q.cool = 0.35;
        q.hit(1);
        p.bounce(8.4);
      } else if (near < 1.35 && over_ < 1.6) {
        q.cool = 1.6;
        q.hit(0.75);
      }
    }
    // Whoever stands still for a moment begins to dance
    const dances = d < 62 && p.stillT > 0.7 && !g.talking;
    if (dances !== this.dancing) {
      this.dancing = dances;
      [g.hero, ...this.mates.map((id) => kids[id].actor)].forEach((a, i) => (dances ? a.gesture(`dance${1 + (i % 3)}`, { hold: true }) : a.stopGestures()));
    }
    if (d < 58 && !this.said && this.here("selma") && !g.talking) {
      this.said = true;
      this.tell("bum_2", { mood: "joy" });
    }
    // Lost? Then the brush shows the way
    this.best ??= d;
    if (d < this.best - 7) (this.best = d), (this.lost = 0);
    this.lost = (this.lost ?? 0) + dt;
    if (this.lost > 13 && !this.told) {
      this.told = true;
      this.radio("bum_1");
      g.setGoal({ icon: "tromme", x: STAGE.x + 2, z: STAGE.z + 5 });
    }
  }
  calmDown() {
    const { g, kids } = this;
    this.dancing = false;
    for (const id in kids) kids[id].actor.quiet = 1;
    g.hero.quiet = g.muffin.actor.quiet = 1;
  }
  /** Everything holds its breath in the middle of a step. */
  freeze(on) {
    const { g, kids } = this;
    g.dance.pace = on ? 0 : 1;
    for (const id in kids) kids[id].actor.quiet = on ? 0 : 1;
    g.hero.quiet = g.muffin.actor.quiet = on ? 0 : 1;
  }
  /** Behind the stump, where everybody can see and nobody is in the way. */
  crowd(ids = this.mates) {
    const { g, kids, hq } = this,
      tight = g.cam.portrait ? 0.72 : 1;
    this.team.leave();
    for (const id of [...ids, "muffin"]) {
      const [x, z] = CROWD[id],
        at = this.on(x * tight, 0, z),
        yaw = yawTo(at, this.on(0, 0, 3.2));
      if (id === "muffin") {
        if (g.muffin.mode !== "scene") this.later(() => ((g.muffin.mode = "follow"), g.muffin.actor.lookAt(null)));
        g.muffin.mode = "scene";
        g.muffin.place(at.x, at.z, yaw, null, "island");
        continue;
      }
      const b = kids[id];
      hq.stand(b);
      b.busy = true;
      b.solid = false;
      b.place(at.x, at.z, yaw, null, "island");
      b.wasNear = undefined;
    }
  }

  // --- Somebody answers ---------------------------------------------------------------------------------------------------------------
  *arrive() {
    const { g, m, body: b, kids, hq } = this,
      p = g.player,
      D = g.dance,
      side = this.on(1.35, 0, 3.0),
      tap = () => {
        g.audio.sfx(["bum_finger_1", "bum_finger_2"], { pos: b.pos, gain: 0.9 });
        g.sched.run((function* () {
          D.pace = 1.35; // the whole wood nods once
          yield 60 / HEART / 1.35;
          D.pace = 0;
        })());
      };
    yield* g.scene((function* () {
      // Somebody sits with his back to the world, and drums
      const s = this.on(3.4, 0, 8.6);
      p.place(s.x, s.z, yawTo(s, STAGE));
      this.team.leave();
      const come = this.mates.map((id, i) => {
        const q = kids[id],
          x = 4.5 + (i % 3) * 0.75 - (i > 5 ? 2.4 : 0),
          z = 8.9 + ((i / 3) | 0) * 0.9 - (i % 3) * 0.45,
          a = this.on(x, 0, z);
        hq.stand(q);
        q.busy = true;
        q.solid = false;
        q.place(a.x, a.z, yawTo(a, STAGE), null, "island");
        q.wasNear = undefined;
        return () => q.go(a.x - 1.9, a.z - 4.6, { speed: 1.9, near: 0.2, timeout: 9, snap: false });
      });
      g.muffin.beside();
      this.lens([1.75, 1.35, 3.7], [0.05, 1.12, 0], 40, 1.2);
      g.sched.run(g.cam.move(g.cam.back(this.on(1.2, 1.25, 2.75).toArray(), this.on(0, 1.14, 0).toArray(), 1.2), this.on(0, 1.14, 0).toArray(), { fov: 38, time: beat(g, 5) }));
      yield beat(g, 1.4);
      yield* g.say("bum_3", { actor: m, mood: "neutral" });
      yield beat(g, 0.7);
      // … and does not hear us coming
      this.lens([-0.95, 1.45, -2.5], [0.18, 1.22, 0.1], 40, 1.25);
      g.cam.film(2.5, 0.7);
      p.walkTo(side.x, side.z, { speed: 2.2, near: 0.15, face: yawTo(side, STAGE) });
      for (const f of come) f();
      yield* until(() => flat(p.pos, side) < 1.1 || g.fast, 3.4);
      // A twig
      g.audio.sfx("clock_tock", { pos: p.pos, gain: 1, rate: 0.62 });
      this.mode = "hush";
      p.auto = null;
      m.lids = 1.05;
      m.feel("surprised");
      this.freeze(true);
      yield beat(g, 0.95);
      // Not a leaf moves
      if (g.cam.portrait) this.lens([3.0, 1.95, 7.7], [0.75, 0.95, 2.0], 45, 1);
      else this.lens([-3.1, 0.7, 5.2], [1.05, 1.25, 0.6], 54, 1);
      yield beat(g, 1.9);
      this.lens([-0.75, 1.42, 2.5], [0.02, 1.2, 0.05], 38, 1.25);
      m.lookAt(() => p.pos);
      yield beat(g, 0.55);
      for (const w of [Math.PI * 0.62, Math.PI * 0.3, 0.32]) {
        m.face((m.yaw = w));
        m.squash.kick(-1.6);
        g.audio.sfx("bounce_1", { pos: b.pos, gain: 0.18, rate: 1.5 });
        yield beat(g, 0.36);
      }
      m.shy = 0.75;
      m.play = 0;
      yield beat(g, 0.75);
      // One finger, very softly: is anybody there?
      m.shy = 0.35;
      m.play = 1;
      yield beat(g, 0.3);
      m.strike(0.25, 0.14);
      yield beat(g, 0.14);
      tap();
      yield beat(g, 1.25);
      m.feel("sad");
    }).call(this));
    // And now it is our turn
    const free = p.lock();
    try {
      for (const id of this.mates) kids[id].stop();
      g.hero.quiet = 1;
      p.place(side.x, side.z, yawTo(side, STAGE));
      if (g.cam.portrait) this.lens([2.6, 2.0, 6.3], [0.6, 0.8, 1.3], 42, 1);
      else this.lens([-1.5, 1.35, 5.7], [0.72, 0.72, 1.5], 42, 1);
      yield* strokes(g, { n: 1, icon: "tromme", label: "Bum!", back: false, nudge: 8, stroke: () => this.stamp() });
      yield beat(g, 0.42);
      tap();
      yield beat(g, 0.5);
    } finally {
      free();
    }
    yield* g.scene((function* () {
      this.lens([-0.62, 1.4, 2.3], [0.03, 1.2, 0.05], 37, 1.25);
      m.shy = 0;
      m.feel("surprised");
      m.gesture("gasp");
      yield beat(g, 0.7);
      m.feel("joy");
      m.strike(0.5, 0.14);
      yield beat(g, 0.14);
      tap();
      yield beat(g, 0.5);
      m.gesture("cheer");
      for (const id of this.mates) kids[id].actor.feel("joy");
      yield* g.say("bum_4", { far: true });
    }).call(this));
    this.freeze(false);
    D.stop();
  }
  /** The child stamps, and it can be felt. */
  stamp(k = 0.7) {
    const { g } = this,
      p = g.player;
    g.hero.gesture("stamp", { speed: 1.5 });
    g.sched.run((function* () {
      yield 0.3;
      g.audio.sfx(STAMPS, { pos: p.pos, gain: 0.9 });
      g.hero.squash.kick(-2.2);
      g.fx.dust(p.pos, 8, "grass", 1.2);
      g.dance.boom(p.pos, k, 14);
    })());
  }

  // --- From toadstool to toadstool --------------------------------------------------------------------------------------------------
  /** He drums, and for every stroke a small drum comes up. Then the child jumps the same way. */
  *round(i) {
    const { g, m } = this,
      p = g.player,
      R = ROUNDS[i],
      n = R.at.length,
      all = R.at[n - 1],
      S = 60 / GAME,
      wide = Math.min(g.cam.portrait ? 1.75 : 2.15, 0.44 * all + 0.4),
      dir = i % 2 ? -1 : 1,
      gap = (k) => Math.min(...[k - 1, k + 1].filter((q) => q >= 0 && q < n).map((q) => (Math.abs(R.at[q] - R.at[k]) / all) * 2 * wide)),
      xOf = (k) => dir * lerp(-wide, wide, R.at[k] / all),
      zOf = (x) => 1.5 - 0.34 * (x / 2.1) ** 2;
    this.mode = "game";
    for (const d of this.row ?? []) d.remove();
    this.row = R.at.map((t, k) => {
      const x = xOf(k),
        big = R.big.includes(k),
        at = this.on(x, 0, zOf(x));
      return new Drum(g, { x: at.x, z: at.z, note: R.notes[k], r: clamp(gap(k) * 0.47, 0.19, big ? 0.37 : 0.29), h: (big ? 0.42 : 0.32) + (i === 2 ? k * 0.02 : 0) });
    });
    const start = this.on(dir * (-wide - 0.75), 0, 1.25),
      goal = this.on(dir * (wide + 0.75), 0, 1.25);
    this.wide = wide;
    if (!i) {
      this.crowd();
      p.place(start.x, start.z, 0.5 * dir);
    }
    m.lookAt(() => this.at_);
    m.face((m.yaw = 0));
    m.play = 1;
    m.feel("happy");
    g.hero.lookAt(() => m.pos);
    this.film();
    if (!i) yield beat(g, 0.4);
    else {
      p.walkTo(start.x, start.z, { speed: 3.4, near: 0.12, face: 0.5 * dir });
      yield* until(() => flat(p.pos, start) < 0.3 || g.fast, 1.6);
      p.auto = null;
      p.place(start.x, start.z, 0.5 * dir);
      yield beat(g, 0.25);
    }
    for (let again = false; ; again = true) {
      // Listen …
      if (again) for (const d of this.row) d.show(false);
      yield beat(g, again ? 0.5 : 0.25);
      let t = -1,
        k = 0,
        up = 0;
      yield (dt) => {
        t += g.fast ? 1 : dt / S;
        while (up < n && t >= R.at[up] - 0.16 / S) m.strike(R.big.includes(up) ? 1 : 0.55, 0.15), up++;
        while (k < n && t >= R.at[k]) {
          const d = this.row[k],
            big = R.big.includes(k);
          d.show();
          d.hit(big ? 0.8 : 0.5, { gain: 0.45, spark: false });
          g.audio.sfx(BUMS, { pos: m.pos, gain: big ? 0.85 : 0.5, rate: big ? 1 : 1.12, vary: 0.01, limit: 0 });
          g.dance.boom(m.pos, big ? 0.55 : 0.3, 16);
          this.at_.copy(d.root.position);
          k++;
        }
        return t > all + 0.9;
      };
      // … and answer
      const quick = yield* this.answer(R, S, goal);
      if (!quick || again) break;
      m.gesture("no");
      m.feel("happy");
      yield* g.scene((function* () {
        this.lens([-0.62, 1.45, 2.5], [0.03, 1.2, 0.05], 37, 1.25);
        p.walkTo(start.x, start.z, { speed: 4, near: 0.12, face: 0.5 * dir });
        yield* g.say("bum_7", { actor: m, mood: "happy" });
      }).call(this));
      p.auto = null;
      p.place(start.x, start.z, 0.5 * dir);
      this.film();
    }
    // They were the same! Two bars of music, and everybody dances
    yield* this.fill(R.music, i);
    if (i === 2) return;
    yield* g.scene((function* () {
      for (const d of this.row) d.show(false);
      this.lens([-0.62, 1.45, 2.5], [0.03, 1.2, 0.05], 37, 1.25);
      m.lookAt(() => p.pos);
      m.feel("joy");
      yield* g.say(i ? "bum_6" : "bum_5", { actor: m, mood: i ? "sly" : "surprised", gesture: i ? "point" : "cheer" });
    }).call(this));
  }
  /** The lens stands in front of the stage and goes along with whoever has the word. */
  film() {
    const { g } = this,
      tall = g.cam.portrait,
      share = tall ? 0.62 : 0.24;
    this.at_ ??= this.on(0, 0, 1.5);
    this.at_.copy(this.on(0, 0, 1.5));
    this.lens([0, tall ? 2.5 : 2.0, tall ? 6.4 : 3.1 + this.wide * 0.95], [0, 0.72, 0.35], tall ? 41 : 42, 1);
    const mine = g.cam.shot,
      a = mine.pos.x,
      b = mine.look.x;
    let x = 0;
    this.reel?.();
    this.reel = this.every((dt) => {
      if (g.cam.shot !== mine) return;
      x = damp(x, (this.at_.x - STAGE.x) * share, 2.6, dt);
      mine.pos.x = a + x;
      mine.look.x = b + x;
    });
  }
  /** One press is one jump. Any rhythm will do, but not just hammering away. */
  *answer(R, S, goal) {
    const { g, m, row } = this,
      p = g.player,
      h = g.hero,
      I = g.input,
      n = row.length,
      before = g.button,
      T = 0.2,
      dir = Math.sign(goal.x - row[0].x) || 1,
      taps = [];
    let due = 0,
      done = 0,
      hop = null,
      idle = 0,
      t = 0,
      off = 0;
    const jump = (to, high) => {
        hop = { from: p.pos.clone(), to, high, t: 0 };
        p.aloft = true;
        p.yaw = dir * 1.0;
        h.hopStretch(0.8);
        g.audio.sfx(["jump_1", "jump_2"], { pos: p.pos, gain: 0.35 });
      },
      press = () => {
        idle = 0;
        g.ui.hint(null);
        if (due >= n || due - done > 2) return;
        due++;
        taps.push(t);
      };
    m.feel("happy");
    m.lookAt(() => p.pos);
    h.lookAt(null);
    h.feel("joy");
    g.button = { icon: "tromme", label: "Bum!", pulse: true, solo: true };
    want(g, { press: "act", song: true });
    try {
      yield (dt) => {
        t += dt;
        idle += dt;
        if (I.pressed.has("act") || I.pressed.has("jump")) press();
        else if (g.fast) press();
        const next = row[Math.min(due, n - 1)];
        next.ask = due < n && idle > 0.7 ? 1 : 0;
        if (idle > 1.5 && due < n) g.ui.hint("act");
        if (idle > 8) press(); // nobody has to wait for ever
        if (!hop && done < due) jump(row[done].top(), 0.34);
        if (hop) {
          hop.t = Math.min(1, hop.t + ((dt / T) * (due - done > 1 ? 1.6 : 1)) * (g.fast ? 9 : 1));
          const k = hop.t;
          p.pos.set(lerp(hop.from.x, hop.to.x, k), lerp(hop.from.y, hop.to.y, k) + 4 * hop.high * k * (1 - k), lerp(hop.from.z, hop.to.z, k));
          if (k >= 1) {
            hop = null;
            if (done < n) {
              const d = row[done],
                big = R.big.includes(done);
              d.hit(1);
              h.land(0.9);
              p.aloft = "still";
              g.audio.sfx(STAMPS, { pos: p.pos, gain: big ? 0.8 : 0.5, rate: big ? 1 : 1.15 });
              g.dance.boom(p.pos, big ? 0.7 : 0.45, 18);
              this.at_.copy(d.root.position);
              m.squash.kick(-0.6);
              done++;
            }
          }
        }
        // He rides up and down with the cap he stands on
        if (!hop && done) p.pos.y = row[done - 1].top().y + row[done - 1].skin.x * row[done - 1].h * 0.55;
        if (done === n && !hop) off += dt;
        return off > (g.fast ? 0 : 0.4);
      };
    } finally {
      g.button = before;
      g.ui.hint(null);
      want(g, null);
      for (const d of row) d.ask = 0;
    }
    // Down on the other side
    jump(goal, 0.5);
    this.at_.copy(goal);
    yield* over(beat(g, 0.32), (k) => p.pos.set(lerp(hop.from.x, goal.x, k), lerp(hop.from.y, goal.y, k) + 4 * hop.high * k * (1 - k), lerp(hop.from.z, goal.z, k)));
    p.aloft = false;
    p.place(goal.x, goal.z, dir * -0.55);
    h.land(1);
    g.audio.sfx(["land_soft_1", "land_soft_2"], { pos: p.pos });
    return !g.fast && taps[n - 1] - taps[0] < 0.42 * S * (R.at[n - 1] - R.at[0]);
  }
  /** What one has got to do with one's feet when there is music. */
  *fill(gains, i) {
    const { g, m, kids } = this,
      D = g.dance,
      h = g.hero;
    g.mood.tune = { set: "dans", gains, fade: 0.1 };
    D.go(1, { bpm: MUSIC, set: "dans_tromme" });
    D.at = 0;
    m.lookAt(null);
    m.feel("joy");
    h.feel("joy");
    h.lookAt(null);
    const off = this.drumming();
    h.gesture(`dance${1 + i}`, { hold: true });
    [...this.mates].forEach((id, j) => (kids[id].actor.feel("joy"), kids[id].actor.gesture(`dance${1 + ((i + j) % 3)}`, { hold: true })));
    m.gesture("boogie", { hold: true });
    g.fx.notes(m.pos, 1.2, 6);
    // The lens cannot stand still either: it goes past them, a little up and a little down
    const tall = g.cam.portrait,
      side = i % 2 ? -1 : 1,
      swing = (from, to, n) => {
        const a = v3(),
          k0 = D.at;
        this.lens(from, [0, 0.95, 0.3], 44, 1);
        const mine = g.cam.shot;
        this.reel?.();
        this.reel = this.every(() => {
          if (g.cam.shot !== mine) return;
          const k = clamp((D.at - k0) / n),
            bob = 0.05 * Math.sin((D.at % 1) * Math.PI);
          mine.pos.copy(this.on(lerp(from[0], to[0], k), lerp(from[1], to[1], k) + bob, lerp(from[2], to[2], k), a));
        });
      };
    swing([side * 2.4, 0.75, tall ? 6.0 : 4.7], [side * -0.7, 1.35, tall ? 6.4 : 5.2], 8);
    yield* this.till(8);
    if (i === 2) {
      swing([-1.35, 1.0, tall ? 4.2 : 3.3], [2.9, 1.9, tall ? 6.2 : 5.1], 8);
      yield* this.till(16);
    }
    off();
    g.mood.tune = { set: "dans", gains: {}, fade: 0.35 };
    D.stop();
    m.stopGestures();
    h.stopGestures();
    for (const id of this.mates) kids[id].actor.stopGestures();
  }
  /** Until the music has come to this beat. */
  *till(n) {
    const D = this.g.dance;
    if (this.g.fast) return void (yield 0.02);
    yield* until(() => D.at >= n, Math.max(0.05, (n - D.at) / D.tempo + 0.8));
  }
  /** He goes along with the band, and answers at the end of every line. */
  drumming(ring = 22) {
    const { g, m } = this;
    return g.on("beat", (n) => {
      const bar = Math.floor(n / 4) % 4,
        q = n % 4;
      if (bar === 3 && q === 2) {
        m.strike(0.7, 0.05);
        g.sched.run((function* () {
          yield 0.5 / (MUSIC / 60) - 0.1;
          m.strike(0.8, 0.1);
        })());
        g.dance.boom(m.pos, 0.4, ring);
      } else if (bar === 3 && q === 3) m.strike(1.2, 0.05), g.dance.boom(m.pos, 0.8, ring * 1.5);
      else m.strike(q ? 0.5 : 0.9, 0.05);
    });
  }

  // --- What it is that beats --------------------------------------------------------------------------------------------------------------
  /** One heartbeat, without hands. */
  thump(k = 1, gain = 0.6) {
    const { g, m } = this;
    m.skin.kick(-1.5 * k);
    m.belly.kick(-1.3 * k);
    m.glow = 1;
    g.audio.sfx("bum_2", { pos: m.pos, gain: gain * k, rate: 0.92, vary: 0, limit: 0 });
    g.dance.boom(m.pos, 0.4 * k, 9);
  }
  /** A small light in somebody's chest. */
  heartOf(a, colour = "#ff6fa8", k = 1) {
    const { g } = this,
      s = a.scaleNow ?? 1,
      y = (a.headHeight ?? 0.8) * 0.56 * s;
    g.fx.add({ x: a.pos.x + Math.sin(a.yaw) * 0.24, y: a.pos.y + y, z: a.pos.z + Math.cos(a.yaw) * 0.24, vy: 0.12, life: 0.5, size: 0.2 * k, grow: 1.7, tile: TILE.heart, color: colour, add: 0.55, out: 0.32, in: 0.03 });
  }
  *hearts() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      h = g.hero,
      A = (id) => kids[id].actor,
      eyes = () => p.pos,
      his = () => m.pos,
      tints = ["#ff5f6d", "#ff9a3c", "#ffd23c", "#8fd14f", "#38c9b4", "#4aa3ff", "#9b7bff", "#ff7ac6", "#ff8f6a"];
    let pulse = null,
      soft = 1;
    yield* g.scene((function* () {
      this.reel?.();
      for (const d of this.row) d.show(false);
      // He climbs down, and they all come
      const at = this.on(0.35, 0, 2.75);
      b.held = false;
      b.place(at.x, at.z, -0.7, null, "island");
      m.lids = 1;
      m.play = 0;
      m.lookAt(eyes);
      m.feel("happy");
      const me = v3(at.x + Math.sin(-0.7) * 1.15, 0, at.z + Math.cos(-0.7) * 1.15);
      p.place(me.x, me.z, yawTo(me, at));
      h.lookAt(his);
      this.middle(m);
      // A picture that stands up has room above and below: there they are seen from higher up, and in a row away from the lens
      const tall = g.cam.portrait,
        wide = (o = {}) => this.shot(0.6, tall ? 4.1 : 4.5, tall ? { high: 2.9, to: 0.35, fov: 44 } : { high: 1.35, to: 0.55, fov: 44, ...o });
      wide();
      yield* this.everybody(m, { r: 2.15 });
      m.yaw = -0.45;
      // So he goes on with it, for now it is as if nobody had asked
      pulse = g.sched.run((function* () {
        for (;;) {
          this.thump(0.55, 0.42 * soft);
          yield 0.24;
          this.thump(1, 0.5 * soft);
          yield 1.0;
        }
      }).call(this));
      this.look("karla");
      A("karla").lookAt(his);
      yield* g.say("bum_8", { mood: "happy", gesture: "hands" });
      m.lookAt(null);
      m.shy = 0.7;
      m.feel("sad");
      this.shot(0.5, 1.6, { high: 0.55, to: 0.46, fov: 36 });
      yield beat(g, 0.5);
      m.gesture("tummy");
      m.heart = 1;
      g.audio.sfx("stardust_3", { pos: m.pos, gain: 0.5 });
      yield* g.say("bum_9", { actor: m, mood: "sad" });
      yield beat(g, 0.8);
      m.lookAt(eyes);
      this.look("noor");
      yield* g.say("bum_10", { mood: "love", gesture: "point" });
      // A felt hand on a coat
      p.place(at.x + Math.sin(-0.7) * 0.6, at.z + Math.cos(-0.7) * 0.6, -0.7 + Math.PI);
      m.face((m.yaw = -0.7));
      m.shy = 0.15;
      m.gesture("hand", { hold: true });
      m.feel("neutral");
      h.feel("happy");
      soft = 0.35;
      this.shot(1.32, 2.05, { high: 0.74, to: 0.56, fov: 34, toward: 0.3, tall: 1.3 });
      yield beat(g, 0.9);
      for (let i = 0; i < 4; i++) {
        for (const w of [0.7, 1]) {
          g.audio.sfx(["bum_finger_1", "bum_finger_2"], { pos: p.pos, gain: 0.75 * w, rate: 1.12, limit: 0 });
          this.heartOf(h, tints[7], w);
          h.squash.kick(-0.35 * w);
          yield beat(g, w < 1 ? 0.17 : 0.46);
        }
        if (i === 1) m.feel("surprised");
      }
      m.feel("joy");
      yield* g.say("bum_11", { actor: m, mood: "surprised" });
      m.stopGestures();
      // Everybody has one
      this.look("karla", { yaw: 0.3 });
      yield* g.say("bum_12", { mood: "happy", gesture: "shh" });
      pulse.cancel();
      p.place(me.x, me.z, yawTo(me, at));
      wide({ high: 1.3 });
      this.each((a) => (a.feel("love"), a.gesture("hug", { hold: true })), ALL, 0.04);
      h.gesture("hug", { hold: true });
      m.shy = 0;
      m.lookAt(null);
      yield beat(g, 0.7);
      const say = g.sched.run(g.say("bum_13", { far: true }));
      for (let i = 0; i < 6; i++) {
        const big = i % 2;
        [h, ...ALL.map(A)].forEach((a, k) => {
          a.squash.kick(big ? -1.1 : -0.6);
          this.heartOf(a, tints[k % tints.length], big ? 1.2 : 0.8);
          if (big) g.fx.ring(a.pos, tints[k % tints.length], 1.2, 0.05, 0.55);
        });
        this.thump(big ? 1 : 0.6, 0.5);
        g.dance.boom(m.pos, big ? 0.6 : 0.3, 26);
        yield beat(g, big ? 0.62 : 0.22);
      }
      yield* until(() => say.done, 4);
      yield beat(g, 0.5);
      yield* this.below();
      m.feel("surprised");
      m.lookAt(eyes);
      this.shot(0.5, 1.55, { high: 0.5, to: 0.46, fov: 35 });
      yield beat(g, 0.3);
      yield* g.say("bum_14", { actor: m, mood: "joy", gesture: "cheer" });
      yield* this.number(at);
      p.place(me.x, me.z, yawTo(me, at));
      m.yaw = yawTo(at, me);
      m.lookAt(eyes);
      const both = () => (tall ? this.shot(0.5, 2.5, { high: 1.05, to: 0.52, fov: 38, toward: 0.5, tall: 1.25 }) : this.shot(1.12, 2.35, { high: 0.72, to: 0.46, fov: 40, toward: 0.72 }));
      both();
      yield* this.cake();
      wide();
      m.heart = 0;
      yield* this.friend();
      m.yaw = yawTo(b.pos, p.pos);
      both();
      yield* g.say("bum_15", { actor: m, mood: "proud", gesture: "point" });
      g.sched.run(this.home());
      if (tall) this.shot(0.6, 4.1, { high: 0.9, to: 2.0, fov: 50 });
      else wide({ high: 1.15, to: 1.35, fov: 50 });
      this.each((a) => (a.lookAt(his), a.gesture("wave")));
      h.lookAt(his);
      h.gesture("wave");
      yield beat(g, 2.6);
    }).call(this));
  }
  /** Somebody very large has been listening. It comes from under the hill, and it runs over the whole island. */
  *below() {
    const { g, m, kids } = this,
      D = g.dance,
      home = v3(0, 0, 0),
      far = flat(STAGE, home);
    for (const id of ALL) kids[id].actor.stopGestures(), kids[id].actor.feel("surprised");
    g.hero.stopGestures();
    g.hero.feel("surprised");
    yield beat(g, 0.4);
    // At home, on the hill
    const y = g.world.ground.heightAt(-20, 24);
    g.cam.cut(g.cam.back([-25, y + 5.5, 31], [3, 27.5, -4], 1.15), [3, 27.5, -4], 46);
    g.mood.tune = null;
    yield beat(g, 0.55);
    g.audio.sfx("bum_kaempe", { gain: 1.1, vary: 0 });
    D.boom(home, 2.6, 70);
    g.cam.shake(0.35);
    yield beat(g, 1.75);
    // … and through the wood
    const e = this.on(-5.2, 3.3, 6.4),
      l = this.on(9, 2.2, -1.5);
    g.cam.cut(g.cam.back(e.toArray(), l.toArray(), 1.1), l.toArray(), 52);
    const east = () => v3(0, 14, 0);
    for (const id of ALL) kids[id].actor.lookAt(east);
    g.hero.lookAt(east);
    m.lookAt(east);
    D.boom(home, 5, far + 60, far - 48);
    yield* until(() => !D.rings.length || D.rings.at(-1).r > far - 3 || g.fast, 3);
    g.audio.sfx("bum_kaempe", { gain: 0.75, rate: 1.06, vary: 0 });
    g.cam.shake(0.3);
    this.each((a, id, q) => (a.squash.kick(-1.4), id !== "karla" && q.hop(3.6)), ALL, 0.02);
    this.body.hop(3.4);
    g.muffin.actor.squash.kick(-2);
    g.hero.squash.kick(-1.8);
    g.fx.burst(this.on(0.4, 0, 2.6), 40, { y: 0.3, tile: [TILE.petal, TILE.leaf, TILE.star], colors: ["#ffd8ec", "#b8e07a", "#fff0a8", "#9fe3ff"], size: 0.16, spread: 5, up: 1.6, speed: 2.2, g: 2.5, life: 1.8 });
    yield beat(g, 1.5);
  }
  /** A whole orchestra. Eight bars: here, at home, from above, and here again. */
  *number(at) {
    const { g, m, body: b, kids, story: st } = this,
      p = g.player,
      h = g.hero,
      D = g.dance,
      M = st.home.mormor,
      y0 = this.y0,
      off = [],
      dance = () => {
        [h, ...ALL.map((id) => kids[id].actor)].forEach((a, i) => (a.lookAt(null), a.feel("joy"), a.gesture(`dance${1 + (i % 3)}`, { hold: true })));
        m.lookAt(null);
        m.gesture("boogie", { hold: true });
        g.muffin.actor.feel?.("joy");
      };
    m.play = 1;
    m.heart = 1;
    m.feel("joy");
    m.yaw = 0;
    p.yaw = 0;
    for (const id of ALL) kids[id].actor.yaw *= 0.35; // they turn to whoever is watching
    dance();
    g.mood.tune = { set: "dans", gains: ALLE, fade: 0.08 };
    D.go(1, { bpm: MUSIC, set: "dans_tromme" });
    D.at = 0;
    off.push(this.drumming(40));
    try {
      // Round and round
      const tall = g.cam.portrait,
        turn = (a, r, hh, lk) => [[at.x + Math.sin(a) * r, y0 + hh, at.z + Math.cos(a) * r], [at.x, y0 + lk, at.z - 0.2]],
        start = turn(-0.55, tall ? 7.4 : 5.6, 1.5, 0.85);
      g.cam.cut(start[0], start[1], 46);
      const mine = g.cam.shot;
      yield* until(() => {
        if (g.cam.shot === mine) {
          const k = clamp(D.at / 8),
            q = turn(lerp(-0.55, 0.75, k), tall ? 7.4 : 5.6, lerp(tall ? 1.8 : 1.0, tall ? 4.4 : 2.6, k), lerp(1.0, 0.7, k));
          mine.pos.fromArray(q[0]);
          mine.look.fromArray(q[1]);
        }
        return D.at >= 8 || g.fast;
      }, 6);
      // Boots
      const s = kids.selma.pos,
        w = kids.selma.actor.yaw,
        e = [s.x + Math.sin(w + 0.55) * 1.5, y0 + 0.2, s.z + Math.cos(w + 0.55) * 1.5];
      g.cam.cut(g.cam.back(e, [s.x, y0 + 0.22, s.z], 1.2), [s.x, y0 + 0.24, s.z], 44);
      const feet = g.on("beat", () => {
        for (const id of ALL) if (id !== "karla") kids[id].hop(1.9);
        g.audio.sfx(STAMPS, { pos: s, gain: 0.6 });
        g.fx.dust(s, 6, "grass", 1.2);
      });
      yield* this.till(12);
      feet();
      // Ba-da-BUM
      this.shot(1.05, 1.75, { high: 0.5, to: 0.46, fov: 38 });
      this.makeWay(0.7);
      yield* this.till(16);
      yield* this.elsewhere(M);
      // From above, over all the trees
      const up = v3(-86, y0 + 34, 62),
        to = v3(-132, y0 - 4, 6);
      g.cam.cut(up.toArray(), to.toArray(), 50);
      const high = g.cam.shot;
      yield* until(() => {
        if (g.cam.shot === high) high.pos.x = up.x - (D.at - 24) * 1.6;
        return D.at >= 28 || g.fast;
      }, 3);
      // Here again: one, two, and all together
      if (tall) g.cam.cut([at.x + 0.7, y0 + 2.9, at.z + 6.2], [at.x - 0.05, y0 + 0.55, at.z - 0.2], 42);
      else g.cam.cut([at.x + 0.5, y0 + 0.62, at.z + 4.5], [at.x - 0.1, y0 + 0.86, at.z - 0.3], 48);
      yield* this.till(30);
      for (const [n, v] of [[30.5, 2.4], [31, 5.2]]) {
        for (const id of ALL) if (id !== "karla") kids[id].hop(v);
        b.hop(v);
        yield* this.till(n);
      }
      g.audio.sfx("klap_3", { pos: m.pos, gain: 0.9 });
      g.audio.sfx("bum_1", { pos: m.pos, gain: 1 });
      D.boom(m.pos, 2.2, 80);
      g.fx.confetti(m.pos, 110, 2.0, 5);
      g.cam.shake(0.25);
    } finally {
      for (const f of off) f();
      g.mood.tune = { set: "dans", gains: {}, fade: 0.25 };
      D.stop();
      h.stopGestures();
      m.stopGestures();
      m.play = 0;
      for (const id of ALL) kids[id].actor.stopGestures();
    }
    yield beat(g, 1.2);
    this.each((a) => a.gesture("laugh"), ALL, 0.07);
    m.gesture("laugh");
    yield beat(g, 0.9);
  }
  /** Even at home on the hill nobody can stand still: not the shop, not Mormor, and not those who live in the wall. */
  *elsewhere(M) {
    const { g, hq } = this,
      from = { space: M.space, x: M.pos.x, y: M.pos.y, z: M.pos.z, yaw: M.yaw, held: M.held, knits: M.actor.knitting, solid: M.solid, brain: M.brain },
      living = hq.living.filter((id) => id !== this.id),
      y = g.world.ground.heightAt(0.4, 4.6);
    // Mormor in the garden
    M.held = true;
    M.brain = null;
    M.actor.knitting = 0;
    M.place(0.5, 5.4, -0.3, null, "island");
    M.wasNear = undefined;
    M.actor.shown = true;
    M.actor.feel("joy");
    M.actor.gesture("dance2", { hold: true });
    g.cam.cut(g.cam.back([-1.15, y + 0.95, 8.75], [0.72, y + 1.5, 3.4], 1.12), [0.72, y + 1.5, 3.4], 54);
    g.cam.snap?.();
    try {
      yield* this.till(20);
      // And the monsters we have already found
      const at = hq.outside,
        s = Math.sin(at.yaw),
        c = Math.cos(at.yaw),
        spot = (x, z) => [at.x + c * x + s * z, at.z - s * x + c * z],
        gap = Math.min(0.95, 5.2 / Math.max(1, living.length));
      living.forEach((id, i) => {
        const b = hq.monsters[id],
          [x, z] = spot((i - (living.length - 1) / 2) * gap, 1.7 + 0.25 * (i % 2));
        b.stop();
        b.brain = null;
        b.held = false;
        b.solid = b.hidden = false;
        b.place(x, z, at.yaw, null, "island");
        b.wasNear = undefined;
        b.actor.shown = true;
        b.actor.lookAt(null);
        b.actor.feel("joy");
        b.actor.gesture("boogie", { hold: true });
      });
      const [ex, ez] = spot(0.75, 5.5),
        [lx, lz] = spot(0, 1.2),
        h = g.world.ground.heightAt(lx, lz);
      g.cam.cut(g.cam.back([ex, h + 0.72, ez], [lx, h + 0.95, lz], 1.3), [lx, h + 0.95, lz], 50);
      yield* this.till(24);
    } finally {
      for (const id of living) hq.monsters[id].actor.stopGestures(), hq.away(hq.monsters[id]);
      M.actor.stopGestures();
      M.held = from.held;
      M.solid = from.solid;
      M.brain = from.brain;
      M.actor.knitting = from.knits;
      M.actor.feel("happy");
      M.place(from.x, from.z, from.yaw, from.y, from.space);
      M.wasNear = undefined;
    }
  }

  // --- With the whistle ------------------------------------------------------------------------------------------------------------------
  /** Everything dances, and he comes along, for somebody has got to beat time. The faster one runs, the faster it goes. */
  static effect(g, a) {
    const st = g.story,
      hq = st.hq,
      b = hq.monsters.bum,
      p = g.player,
      h = g.hero,
      D = g.dance,
      dancers = new Map(),
      lamps = st.drones?.dance(4) ?? [], // they come flying, and hang above the dance floor
      was = g.mood.tune;
    let look = 0,
      mine = false,
      over_ = false;
    const strike = (k) => (a.strike(k, 0.05), g.space.outside && k > 0.8 && D.boom(b.pos, 0.55 * k, 34)),
      off = [
        g.on("beat", (n) => {
          const q = n % 4,
            bar = Math.floor(n / 4) % 16;
          strike(q === 0 ? 1 : q % 2 ? 0.45 : 0.7);
          if (!lamps.length || q === 0 || (bar % 4 === 3 ? q !== 1 : q === 2)) return;
          const [beep, up] = BEEPS[CHORDS[bar]][q === 1 ? 0 : 1],
            d = lamps[(q === 1 ? 0 : 1) % lamps.length];
          g.audio.sfx(`drone_beep_${beep}`, { pos: d.pos, gain: 0.3, reach: 14, rate: 2 ** (up / 12) * D.wind, vary: 0, limit: 0 });
          d.actor.squash.kick(-1.2);
        }),
        // Whoever lands says BUM with both boots
        g.on("land", (f) => {
          if (f < 0.3 || !g.space.outside || g.cutscene) return;
          g.audio.sfx(STAMPS, { pos: p.pos, gain: 0.8 });
          D.boom(p.pos, 0.6 + 0.6 * Math.min(1, f), 24);
        }),
      ],
      beside = () => {
        const w = p.yaw + 1.1;
        return { x: p.pos.x + Math.sin(w) * 1.25, z: p.pos.z + Math.cos(w) * 1.25 };
      };
    a.play = 1;
    a.lookAt(null);
    a.feel("joy");
    b.stop();
    b.held = false;
    b.brain = () => {
      const q = beside(),
        d = b.dist(q);
      if (d > 0.9 && !b.target) b.go(q.x, q.z, { speed: Math.max(3, p.speed + 3.4), near: 0.35, timeout: 1.2, snap: false });
      if (d < 0.9 && p.speed < 0.3) b.actor.yaw = p.yaw * 1;
    };
    g.mood.tune = { set: "dans", gains: ALLE, fade: 0.12 };
    D.go(1, { bpm: MUSIC, set: "dans_tromme" });
    D.at = 0;
    const stop = () => {
      if (over_) return;
      over_ = true;
      for (const f of off) f();
      st.drones?.rest(lamps);
      g.mood.tune = was?.set === "dans" ? null : was;
      D.stop();
      a.play = 0;
      for (const [q] of dancers) q.stopGestures();
      if (mine) h.stopGestures();
      for (const d of st.drones?.list ?? []) if (d.state === "confused") d.calmFor = 4;
      b.brain = null;
      b.stop();
      if (b.space === "none" || (b.space === "hq" && g.space.id === "hq")) return void a.stopGestures();
      a.stopGestures();
      g.fx.puff(b.pos, { n: 10, size: 0.45, color: BumHunt.colour, y: 0.4 });
      g.audio.sfx("bubble_pop_3", { pos: b.pos, gain: 0.5 });
      hq.away(b);
    };
    stop.step = (dt) => {
      // Through a door, or left far behind: he is there already
      if (b.space !== g.space.id || b.dist(p.pos) > 13) {
        const q = beside();
        b.stop();
        b.place(q.x, q.z, p.yaw, g.space.outside ? null : p.pos.y, g.space.id);
        b.wasNear = undefined;
        g.fx.puff(b.pos, { n: 8, size: 0.4, color: BumHunt.colour, y: 0.4 });
      }
      // His feet are the metronome
      D.wind = damp(D.wind, 1 + 0.26 * smooth(2.5, 9, p.speed), 1.4, dt);
      // The child itself, as soon as it stands still
      const still = p.free && p.stillT > 0.3;
      if (still !== mine) (mine = still), still ? h.gesture(`dance${1 + ((Math.random() * 3) | 0)}`, { hold: true }) : h.stopGestures();
      if ((look -= dt) > 0) return;
      look = 0.4;
      for (const q of g.bodies) {
        const c = q.actor;
        if (!c?.gesture || !c.shown || q === g.muffin || q.space !== g.space.id) continue;
        const near = q.dist(p.pos) < 26 && !q.held && (q === b || p.speed < 99);
        if (near && !dancers.has(c) && !c.busy) {
          const move = c.moves?.boogie ? "boogie" : GESTURES.includes("dance1") && c.j?.armL && c.j?.legL ? `dance${1 + (dancers.size % 3)}` : null;
          if (move) dancers.set(c, move), c.gesture(move, { hold: true });
        } else if (!near && dancers.has(c)) dancers.delete(c), c.stopGestures();
      }
      // It says nothing about music in the instructions
      for (const d of st.drones?.list ?? []) {
        if (d.friend || d.party || d.homeward > 0 || d.space !== g.space.id || d.dist(p.pos) > 46 || d.state === "snow") continue;
        d.calmFor = 3;
        if (d.state !== "confused") d.set("confused"), d.stop(), g.fx.emote(d.actor, TILE.note, { color: "#ffe066", y: 0.75 });
        d.t = Math.min(d.t, 0.6);
      }
    };
    return stop;
  }
  // --- At home in the wall -------------------------------------------------------------------------------------------------------------------
  /** He is nearly asleep. Everything in the muffin hops a millimetre, once in a while. */
  static *home(T, a) {
    const g = T.g,
      hq = g.story.hq,
      tap = (k = 1) => {
        a.strike(0.22, 0.12, "R");
        g.sched.run((function* () {
          yield 0.12;
          g.audio.sfx(["bum_finger_1", "bum_finger_2"], { pos: a.pos, gain: 0.8 * k });
          for (const id in T.kids) T.kids[id].actor.squash.kick(-0.7 * k);
          g.hero.squash.kick(-0.7 * k);
          g.muffin.actor.squash.kick(-0.9 * k);
          for (const id of hq.living) if (id !== "bum") hq.monsters[id].actor.squash.kick(-0.7 * k);
        })());
      };
    a.lids = 0.4;
    a.feel("sleepy");
    a.play = 1;
    const task = g.sched.run((function* () {
      for (let i = 0; i < 9; i++) {
        tap(i % 2 ? 1 : 0.6);
        yield i % 2 ? 1.1 : 0.3;
      }
    })());
    T.face("karla", a).lookAt(() => a.pos);
    T.close("karla", { yaw: 0.4 });
    yield* T.say("bum_16", { mood: "happy" });
    T.hole("bum", 1.35);
    yield beat(g, 0.5);
    yield* g.say("bum_17", { actor: a, mood: "sleepy" });
    yield beat(g, 0.9);
    task.cancel();
    a.play = 0;
    a.lids = 1;
    a.feel("happy");
  }
}
