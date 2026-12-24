// Mosen: a frog with hiccups, and a gentleman who plays an unusual instrument.
import { Quest, freeSpot } from "./quest.js";
import { approach, arrive, reach, want, beat, flat, yawTo, until, reward, pick, v3, TILE, meet, lerp, clamp, all, ease, atWord } from "./kit.js";
import { wander } from "../game/body.js";
import { PLACES } from "../world/map.js";

const NOTES = ["prut_a", "prut_b", "prut_d", "prut_e", "prut_fs"];
const COL = ["#ff7a7a", "#ffb03c", "#ffe14d", "#7fdc6a", "#6fc4ff"];

export class Bog extends Quest {
  constructor(story) {
    super(story, "prut", "bog", { x: 124, z: -84 });
  }
  async load() {
    this.frog = await this.game.bring("frog", { space: "none", radius: 0.2, speed: 2, swims: true });
  }
  setup() {
    const g = this.game,
      p = (this.pond = freeSpot(g, 128, -74, 0.8, { max: 9 }));
    this.frog.place(p.x, p.z, 0.6, null, "island");
    if (g.did("bog_helped")) this.frog.brain = wander(p, 4, { pause: [1, 5], speed: 2, hop: 0.6 });
    const S = PLACES.bogStage;
    this.stage = v3(S.x, 0, S.z);
    this.stage.y = g.spaces.island.floor(S.x, S.z, 99);
    this.shrooms = this.place5();
    if (!this.done) this.show(S.x, S.z, yawTo(this.stage, this.start), null);
  }
  /** Five mushrooms that each know one note. They belong to the stage from the start. */
  place5() {
    const g = this.game,
      S = this.stage,
      dir = yawTo(S, this.start),
      list = [];
    for (let i = 0; i < 5; i++) {
      const a = dir + (i - 2) * 0.46,
        d = 4.3,
        x = S.x + Math.sin(a) * d,
        z = S.z + Math.cos(a) * d,
        y = g.spaces.island.floor(x, z, S.y + 1);
      const set = this.story.place.shroom?.(i, x, y, z, a + Math.PI, COL[i]) ?? { press() {}, glow() {} };
      const m = { i, pos: v3(x, y, z), note: NOTES[i], col: COL[i], set, was: false };
      g.swats.add({ pos: m.pos, r: 0.9, space: "island", hit: () => this.play(m) });
      list.push(m);
    }
    g.prop({
      near: (q) => flat(q, S) < 60,
      update: () => {
        const p = g.player;
        if (g.space.id !== "island") return;
        for (const m of list) {
          const on = flat(p.pos, m.pos) < 0.78 && p.pos.y < m.pos.y + 1.4 && (p.grounded || p.vel.y < 0);
          if (on && !m.was) {
            this.play(m);
            if (p.free) p.bounce(6.2, { sound: "bounce_2" });
          }
          m.was = on;
        }
      },
    });
    return list;
  }
  play(m, by = "hero") {
    const g = this.game;
    m.set.press(1);
    m.set.glow(1);
    g.audio.sfx(m.note, { pos: m.pos, vary: 0, gain: 1 });
    g.fx.puff(m.pos, { color: m.col, n: 8, size: 0.34, y: 0.9, speed: 1.2, up: 0.7 });
    g.fx.notes(v3(m.pos.x, m.pos.y, m.pos.z), 1.3, 2, m.col);
    if (by === "hero") {
      g.stats.farts++;
      this.heardNote?.(m);
    }
  }
  *run() {
    const g = this.game;
    arrive(g, "bog", "bog_title");
    if (!g.did("bog_helped")) yield* this.hiccups();
    yield* this.concert();
  }
  // --- Hiccups ---------------------------------------------------------------------------------
  *hiccups() {
    const g = this.game,
      p = g.player,
      f = this.frog,
      home = this.pond;
    g.goalLine = "bog_2";
    let t = 1,
      scare = 0,
      done = false;
    f.brain = (b, dt) => {
      // Hic!
      if ((t -= dt) > 0) return;
      t = 1.5 + Math.random() * 1.1;
      b.hop(2.6);
      b.actor.hopStretch?.(1.5);
      g.audio.sfx(["frog_1", "frog_2", "frog_3"], { pos: b.pos, rate: 1.35 });
      g.fx.emote(b.actor, TILE.bubble, { color: "#d6ffe0", y: 0.5, size: 0.3 });
    };
    if (!g.did("bog_met")) {
      yield* reach(g, () => f.pos, 9, { icon: "frog" });
      this.busy = true;
      yield* g.scene(
        function* () {
          p.yaw = yawTo(p.pos, f.pos);
          g.cam.cut([f.pos.x + Math.sin(yawTo(f.pos, p.pos) + 0.5) * 2.1, f.pos.y + 0.6, f.pos.z + Math.cos(yawTo(f.pos, p.pos) + 0.5) * 2.1], [f.pos.x, f.pos.y + 0.25, f.pos.z], 38);
          yield beat(g, 1.6);
          yield* approach(g, f.actor, { d: 1.7, speak: g.say("bog_1"), two: { side: 1, dist: 1.15 } });
          const told = g.sched.run(g.say("bog_2"));
          yield* atWord(g, 8); // Bliv til en busk …
          g.cam.close(g.hero, { yaw: 0.5, dist: 1.0 });
          g.hero.gesture("think");
          yield* atWord(g, 12); // … list helt tæt på …
          g.cam.close(f.actor, { yaw: -0.5, dist: 1.3 });
          yield* atWord(g, 16); // … og hop frem!
          g.cam.stack(f.actor, g.hero, { side: -1 });
          g.hero.feel("joy");
          g.hero.gesture("nod");
          yield told;
        }.call(this),
      );
      g.mark("bog_met");
      this.busy = false;
    }
    g.setGoal({ icon: "bush", x: f.pos.x, z: f.pos.z, say: "bog_2" });
    g.ui.hint("bush");
    let told = 0,
      off = null;
    const boo = () => (done = true);
    try {
      yield (dt) => {
        const d = flat(p.pos, f.pos);
        scare = Math.max(0, scare - dt);
        told = Math.max(0, told - dt);
        want(g, d > 7 ? { pos: f.pos, r: 6, space: "island" } : p.bush ? { pos: f.pos, r: 1.5, press: d < 1.9 ? "act" : null, space: "island", sneak: true } : { press: "bush" });
        if (d < 3.4 && !p.bush && scare <= 0 && !done) {
          // It saw you coming: away it goes, still hiccuping
          scare = 1.4;
          const isle = g.spaces.island,
            a = yawTo(p.pos, f.pos) + (Math.random() - 0.5),
            // … to somewhere dry, where a bush can come sneaking
            q = [0, 0.5, -0.5, 1, -1].map((t) => ({ x: f.pos.x + Math.sin(a + t) * 4.4, z: f.pos.z + Math.cos(a + t) * 4.4 })).find((c) => flat(c, home) < 10 && isle.water(c.x, c.z) - isle.floor(c.x, c.z, 99) < 0) ?? home;
          f.go(q.x, q.z, { speed: 5, near: 0.3, timeout: 1.2, snap: false });
          f.hop(5);
          g.audio.sfx("frog_2", { pos: f.pos });
          g.setGoal({ icon: "bush", x: q.x, z: q.z, say: "bog_2" });
          if (!told) {
            told = 16;
            g.tell("bog_5", { prio: 1 });
          }
          g.ui.hint("bush");
        }
        if (p.bush) g.ui.hint(d < 2 ? "act" : null);
        // As a bush the big button means: BOO!
        if (p.bush && d < 2.0) {
          if (!off) {
            off = g.on("boo", boo);
            g.booTarget = f;
          }
        } else if (off) {
          off();
          off = null;
          g.booTarget = null;
        }
        return done;
      };
    } finally {
      off?.();
      g.booTarget = null;
      g.ui.hint(null);
      want(g, null);
      g.setGoal(null);
    }
    this.busy = true;
    f.brain = null;
    f.stop();
    p.setBush(false);
    yield* g.scene(
      function* () {
        p.yaw = yawTo(p.pos, f.pos);
        g.cam.stack(f.actor, g.hero);
        g.hero.gesture("cheer", { speed: 1.4 });
        g.hero.feel("joy");
        g.muffin.beside();
        g.muffin.hop(6);
        g.muffin.actor.feel("joy");
        f.actor.feel?.("surprised");
        f.hop(6);
        g.cam.shake(0.3);
        g.fx.emote(f.actor, TILE.bang, { color: "#ffe066", y: 0.6, size: 0.7 });
        g.fx.burst(f.pos, 18, { tile: TILE.leaf, colors: ["#6fae48", "#8fc65a"], add: 0, size: 0.18, spin: 8 });
        yield* g.say("bog_3", { mood: "joy" });
        yield beat(g, 0.9);
        g.audio.sfx("frog_3", { pos: f.pos, rate: 0.9 });
        f.actor.feel?.("happy");
        yield* g.say("bog_4");
      }.call(this),
    );
    g.mark("bog_helped");
    yield* reward(g, f.pos, 1, 26);
    f.brain = wander(home, 4, { pause: [1, 5], speed: 2, hop: 0.6 });
    this.busy = false;
  }

  // --- The concert --------------------------------------------------------------------------------
  *concert() {
    const g = this.game,
      p = g.player,
      b = this.monster,
      a = b.actor,
      S = this.stage,
      M = this.shrooms;
    g.goalLine = "prut_5";
    let t = 2;
    b.brain = (q, dt) => {
      if ((t -= dt) > 0) return;
      t = 4 + Math.random() * 4;
      g.audio.sfx(pick(NOTES), { pos: q.pos, reach: 40 });
      a.toot?.(0.6);
    };
    yield* reach(g, S, 8.4, { icon: "music" });
    b.brain = null;
    this.busy = true;
    if (!g.did("prut_met")) {
      yield* g.scene(
        function* () {
          p.yaw = yawTo(p.pos, S);
          // A stage in the middle of nowhere, and somebody on it who thinks he is alone
          const w = yawTo(b.pos, p.pos),
            at = (r, h, o) => [b.pos.x + Math.sin(w + o) * r, b.pos.y + h, b.pos.z + Math.cos(w + o) * r],
            face = [b.pos.x, b.pos.y + 0.42, b.pos.z];
          a.facePoint({ x: b.pos.x + Math.cos(w) * 4, z: b.pos.z - Math.sin(w) * 4 });
          g.cam.cut(at(8.2, 1.7, 0.42), [b.pos.x, b.pos.y + 1.2, b.pos.z], 46);
          g.sched.run(g.cam.move(at(2.5, 0.62, 0.42), face, { time: 3.6, fov: 34 }));
          yield beat(g, 1.1);
          g.audio.sfx("prut_a", { pos: b.pos });
          a.toot?.(0.6);
          yield beat(g, 1.6);
          g.audio.sfx("prut_d", { pos: b.pos });
          a.toot?.(1);
          g.fx.puff(b.pos, { color: "#ffb066", n: 14, size: 0.5, y: 0.3, speed: 1.6, up: 0.5 });
          yield beat(g, 0.8);
          a.feel("surprised");
          a.facePoint(p.pos);
          yield beat(g, 0.3);
          g.cam.cut(at(2.15, 0.6, 0.3), face, 34).film(2.15, 0.9);
          yield* g.say("prut_1", { mood: "scared" });
          a.tipHat?.();
          const hello = g.sched.run(g.say("prut_2", { mood: "proud", gesture: "bow" }));
          yield* atWord(g, 6); // Jeg er musiker: and the stage lights up
          g.cam.cut(at(8.6, 2.6, -0.16), [b.pos.x, b.pos.y + 1.0, b.pos.z], 46);
          g.audio.sfx("lantern", { pos: b.pos, reach: 40 });
          g.audio.sfx("stardust_5");
          g.fx.confetti(S, 30, 3, 3.6);
          yield* this.lights(true);
          yield hello;
          g.muffin.beside();
          g.cam.close(g.muffin.actor, { yaw: 0.3, dist: 1.5 });
          g.muffin.actor.feel("joy");
          g.hero.gesture("laugh");
          yield* g.say("prut_3", { mood: "joy" });
          g.cam.close(a, { yaw: -0.35, dist: 1.5 });
          yield* g.say("prut_4", { mood: "proud" });
          yield* g.say("prut_5", { mood: "happy" });
        }.call(this),
      );
      g.mark("prut_met");
    }
    g.mood.tune = { set: "play_prut", gains: { play_prut: 0.32 } };
    if (!g.spot) g.sched.run(this.lights(true));
    this.view = [S.x + Math.sin(yawTo(S, this.start)) * 10.4, S.y + 4.1, S.z + Math.cos(yawTo(S, this.start)) * 10.4];
    // Up on the stage, next to the musician
    if (flat(p.pos, b.pos) > 3) {
      const w = yawTo(S, this.start),
        x = b.pos.x + Math.cos(w) * 1.5 + Math.sin(w) * 0.5,
        z = b.pos.z - Math.sin(w) * 1.5 + Math.cos(w) * 0.5;
      p.place(x, z, w, g.space.floor(x, z, b.pos.y + 0.6));
      g.muffin.beside();
      g.cam.cut(this.view, [S.x, S.y + 0.6, S.z], 44);
    }
    // The child sees the whole stage from the front row, all the time
    g.cam.preset = { yaw: yawTo(S, this.start), pitch: 0.33, height: 0.7, dist: 10.6, fov: 44, at: S, follow: 0.22 };
    const songs = [[0, 2, 4], [0, 1, 2, 3], [4, 2, 3, 1, 0]];
    try {
      for (let r = 0; r < songs.length; r++) {
        let tries = 0;
        for (;;) {
          yield* this.demo(songs[r], tries);
          const ok = yield* this.answer(songs[r], r);
          if (ok === null) {
            // The child has walked away
            g.mood.tune = null;
            g.cam.preset = null;
            this.busy = false;
            yield* this.lights(false);
            yield* this.concert();
            return;
          }
          if (ok) break;
          tries++;
          yield beat(g, 0.3);
        }
        g.fx.confetti(S, 40, 3, 3.4);
        a.gesture("cheer");
        g.muffin.cheer();
        g.setGoal({ icon: "music", x: S.x, z: S.z, count: r + 1, total: 3 });
        g.audio.sfx("ui_star");
        if (r < 2) yield* g.say(r === 0 ? "prut_6" : "prut_7", { mood: "joy" });
      }
      // And now everybody together
      yield* this.finaleTune();
    } finally {
      g.mood.tune = null;
      g.cam.preset = null;
      this.heardNote = null;
      want(g, null);
      g.setGoal(null);
    }
    g.sched.run(this.lights(false));
    yield* this.finish({
      before: function* () {
        yield* g.say("prut_10", { mood: "happy" });
        yield* g.say("bob_8", { mood: "joy" });
      },
      view: [[S.x - 34, 32, S.z + 46], [S.x + 2, 1.5, S.z + 2], 50],
      after: function* () {
        yield* g.say("prut_11", { mood: "joy" });
        a.tipHat?.();
        yield* g.say("prut_12", { mood: "sly" });
      },
    });
    this.goHome();
    this.busy = false;
    this.story.lessons.learn("prut");
  }
  /** Prut plays, the mushrooms light up. Slower and slower for each new try. */
  /** The stage lamps: the whole stage glows in colour while the concert lasts. */
  *lights(on) {
    const g = this.game,
      S = this.stage,
      spot = g.spot ?? { x: S.x, y: S.y + 1, z: S.z, r: 0 },
      from = spot.r;
    if (on) g.spot = spot;
    let t = 0;
    yield (dt) => {
      t = Math.min(1, t + dt / (g.fast ? 0.02 : 1.1));
      spot.r = lerp(from, on ? 11.5 : 0, ease.out(t));
      return t >= 1;
    };
    if (!on && g.spot === spot) g.spot = null;
  }
  *demo(song, tries) {
    const g = this.game,
      a = this.monster.actor,
      M = this.shrooms,
      p = g.player;
    const free = p.lock();
    g.cam.cut(this.view, [this.stage.x, this.stage.y + 0.6, this.stage.z], 44, g.cam.shot ? 0 : 0.8);
    try {
      yield beat(g, 0.9);
      const gap = beat(g, 0.62 + Math.min(tries, 3) * 0.16);
      for (const i of song) {
        const m = M[i];
        a.toot?.(1);
        a.facePoint(m.pos);
        this.play(m, "prut");
        g.fx.puff(this.monster.pos, { color: m.col, n: 6, size: 0.4, y: 0.3, speed: 1.3, up: 0.6 });
        yield gap;
      }
      a.facePoint(p.pos);
      yield beat(g, 0.35);
    } finally {
      free();
    }
  }
  /** The child's turn. Returns true, false, or null when they went somewhere else. */
  *answer(song, r) {
    const g = this.game,
      p = g.player,
      M = this.shrooms;
    let i = 0,
      wrong = 0,
      idle = 0,
      last = null;
    this.heardNote = (m) => {
      idle = 0;
      if (wrong > 3 || i >= song.length) return;
      if (m.i === song[i]) {
        i++;
        g.fx.burst(m.pos, 12, { y: 1, tile: TILE.star, color: m.col, size: 0.2 });
        g.hero.feel("joy");
        this.monster.actor.gesture("nod");
      } else if (m !== last) {
        // A silly note is no disaster: Prut laughs, and the right one lights up
        wrong++;
        this.monster.actor.gesture("laugh");
        M[song[i]].set.glow(1);
        g.fx.ring(M[song[i]].pos, M[song[i]].col, 1.2, 0.3, 0.8);
        if (wrong === 3) g.tell("prut_8");
      }
      last = m;
    };
    g.cam.release(0.9);
    const res = yield* until((dt) => {
      idle += dt;
      const next = M[song[i]];
      if (next) want(g, { pos: next.pos, r: 0.5, space: "island", hopOn: true });
      g.setGoal({ icon: "music", x: this.stage.x, z: this.stage.z, count: r, total: 3, say: "prut_5" });
      g.crumbs.set(null);
      // Stuck: the next mushroom blinks
      if (next && idle > 5 && (idle % 1.4) < dt) {
        next.set.glow(1);
        g.fx.ring(next.pos, next.col, 1.2, 0.3, 0.8);
      }
      if (flat(p.pos, this.stage) > 12.5) return true;
      return wrong > 3 || i >= song.length;
    });
    void res;
    this.heardNote = null;
    want(g, null);
    if (flat(p.pos, this.stage) > 12.5) return null;
    yield beat(g, 0.6);
    return i >= song.length;
  }
  *finaleTune() {
    const g = this.game,
      a = this.monster.actor,
      M = this.shrooms,
      p = g.player,
      S = this.stage;
    yield* g.scene(
      function* () {
        meet(g, a);
        g.cam.cut(this.view, [S.x, S.y + 0.7, S.z], 42);
        g.sched.run(g.cam.move([lerp(this.view[0], S.x, 0.35), this.view[1] - 1, lerp(this.view[2], S.z, 0.35)], [S.x, S.y + 0.7, S.z], { time: 5, fov: 42 }));
        // The colour song, on five mushrooms
        const tune = [[2, 1], [4, 1], [4, 1], [3, 1], [2, 1], [3, 1], [4, 2], [2, 1], [1, 1], [0, 2]];
        g.hero.gesture("cheer", { hold: true });
        for (const [i, n] of tune) {
          this.play(M[i], "prut");
          a.toot?.(0.8);
          this.frog.hop?.(3.5);
          g.muffin.hop(3.4);
          yield beat(g, 0.27 * n);
        }
        g.audio.sfx("prut_giant", { gain: 0.7 });
        a.toot?.(1.6);
        g.cam.shake(0.45);
        for (const m of M) this.play(m, "prut");
        g.fx.confetti(S, 60, 4, 4);
        g.hero.stopGestures();
        g.hero.gesture("laugh");
        yield beat(g, 1.4);
        yield* g.say("prut_9", { mood: "love" });
      }.call(this),
    );
  }
}
export { clamp, all };
