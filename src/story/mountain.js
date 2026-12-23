// Himmelbjerget: a cold lamb, a warm fire, and the biggest, shyest somebody in the whole world.
import { Quest, freeSpot } from "./quest.js";
import { approach, arrive, use, reach, want, beat, flat, yawTo, until, reward, pick, v3, TILE, meet, lerp, damp, over } from "./kit.js";
import { wander } from "../game/body.js";
import { PLACES } from "../world/map.js";
import { atWord } from "./home.js";

const P = PLACES.plateau;

export class Mountain extends Quest {
  constructor(story) {
    super(story, "fnug", "mountain", { x: -96, z: -103 });
  }
  async load() {
    const g = this.game;
    this.lamb = await g.bring("lamb", { model: "sheep", actor: { lamb: true }, space: "none", radius: 0.2, speed: 1.6 });
  }
  setup() {
    const g = this.game;
    const f = this.story.place.spot("campfire", "fire") ?? freeSpot(g, P.x + 6, P.z + 6, 1);
    this.fire = v3(f.x, g.spaces.island.floor(f.x, f.z, 99), f.z);
    const l = (this.lost = freeSpot(g, -120, -100, 0.6, { max: 6 }));
    if (g.did("mou_helped")) {
      this.lamb.place(this.fire.x + 1.6, this.fire.z + 0.8, 0, null, "island");
      this.lamb.brain = wander({ x: this.fire.x + 1.6, z: this.fire.z + 1 }, 2.5, { pause: [2, 7], speed: 0.8, hop: 0.2 });
    } else this.lamb.place(l.x, l.z, 2, null, "island");
    this.den = freeSpot(g, P.x - 9, P.z - 9, 1.4, { max: 8 });
    if (!this.done) {
      const b = this.show(this.den.x, this.den.z, yawTo(this.den, P));
      b.actor.hill = 1;
    }
  }
  *run() {
    const g = this.game;
    arrive(g, "mountain", "mou_title");
    if (!g.did("mou_helped")) yield* this.warm();
    yield* this.shyest();
  }
  // --- The lamb --------------------------------------------------------------------------------
  *warm() {
    const g = this.game,
      p = g.player,
      l = this.lamb,
      F = this.fire;
    g.goalLine = "mou_1";
    l.actor.feel?.("cry");
    let t = 1;
    l.brain = (b, dt) => {
      l.actor.tilt.z = Math.sin(g.time * 34) * 0.025; // brrr
      if ((t -= dt) < 0) {
        t = 3 + Math.random() * 2.5;
        g.audio.sfx(["sheep_2", "sheep_3"], { pos: b.pos, rate: 1.5, gain: 0.8 });
      }
    };
    if (!g.did("mou_met")) {
      yield* reach(g, () => l.pos, 8, { icon: "lamb" });
      this.busy = true;
      yield* g.scene(
        function* () {
          g.fx.burst(l.pos, 10, { y: 0.5, tile: TILE.flake, color: "#ffffff", size: 0.12, speed: 1 });
          yield* approach(g, l.actor, { two: { side: -1 } });
          yield* g.say("mou_1");
        }.call(this),
      );
      g.mark("mou_met");
      this.busy = false;
    }
    yield* use(g, { pos: () => l.pos, icon: "lamb", label: "Løft", r: 1.8, h: 0.9 });
    // Up in the arms
    l.brain = null;
    l.held = true;
    l.stop();
    p.carrying = true;
    g.hero.gesture("carry", { hold: true });
    g.audio.sfx("sheep_1", { pos: l.pos, rate: 1.6 });
    g.fx.hearts(p.pos, 3, 0.9);
    const hold = {
      update: (dt) => {
        const y = p.yaw;
        l.actor.pos.set(p.pos.x + Math.sin(y) * 0.3, p.pos.y + 0.42 + (g.hero.lift ?? 0), p.pos.z + Math.cos(y) * 0.3);
        l.actor.yaw = y + 1.5;
        l.actor.fresh = true;
        l.actor.tilt.z = damp(l.actor.tilt.z, Math.sin(g.time * 34) * 0.012, 8, dt);
      },
    };
    g.props.add(hold);
    let said = false;
    g.setGoal({ icon: "lamb", x: F.x, z: F.z, say: "mou_1" });
    want(g, { pos: F, r: 1.6, space: "island" });
    try {
      yield () => {
        if (!g.hero.active.some((a) => a.name === "carry" && !a.out)) g.hero.gesture("carry", { hold: true });
        if (!said && flat(p.pos, F) < 26) {
          said = true;
          g.tell("mou_2", { prio: 1 });
        }
        return flat(p.pos, F) < 2.6;
      };
    } finally {
      want(g, null);
      g.setGoal(null);
      g.props.delete(hold);
      p.carrying = false;
      g.hero.release("carry");
    }
    this.busy = true;
    yield* g.scene(
      function* () {
        const a = yawTo(F, p.pos);
        const at = v3(F.x + Math.sin(a) * 1.35, 0, F.z + Math.cos(a) * 1.35);
        l.place(at.x, at.z, a + Math.PI);
        l.held = false;
        p.place(F.x + Math.sin(a) * 2.3, F.z + Math.cos(a) * 2.3, a + Math.PI);
        g.muffin.place(F.x + Math.sin(a + 0.7) * 1.9, F.z + Math.cos(a + 0.7) * 1.9, a + 0.7 + Math.PI);
        g.cam.cut([F.x + Math.sin(a + 1.35) * 4.2, F.y + 1.4, F.z + Math.cos(a + 1.35) * 4.2], [F.x + Math.sin(a) * 1.1, F.y + 0.5, F.z + Math.cos(a) * 1.1], 38);
        // Muffin lights the fire with his lamp
        g.muffin.actor.gesture("nod");
        g.audio.sfx("lantern", { pos: F });
        yield beat(g, 0.4);
        this.story.place.fire?.(true);
        g.fx.burst(F, 34, { y: 0.3, tile: [TILE.spark, TILE.dot], colors: ["#ffb040", "#ff7a30", "#ffe27a"], size: 0.2, speed: 3, up: 1.4, g: -1 });
        g.mark("fire_lit");
        yield beat(g, 1.1);
        l.actor.tilt.z = 0;
        l.actor.feel?.("love");
        l.hop(3);
        g.audio.sfx("sheep_1", { pos: l.pos, rate: 1.55 });
        g.fx.hearts(l.pos, 5, 0.5);
        g.hero.gesture("cheer");
        yield* g.say("mou_3");
      }.call(this),
    );
    g.mark("mou_helped");
    l.brain = wander({ x: l.pos.x, z: l.pos.z }, 1.6, { pause: [2, 7], speed: 0.8, hop: 0.2 });
    yield* reward(g, l.pos, 1, 26);
    this.busy = false;
  }

  // --- Red light, green light, with somebody who is afraid of being looked at -----------------------------
  *shyest() {
    const g = this.game,
      p = g.player,
      b = this.monster,
      a = b.actor,
      D = this.den;
    g.goalLine = "fnug_3";
    a.hill = 1;
    // He sits at the far end of the plateau; the child starts a good way off.
    const w0 = yawTo(D, P),
      start = freeSpot(g, D.x + Math.sin(w0) * 20, D.z + Math.cos(w0) * 20, 0.6, { max: 7 });
    yield* reach(g, D, 15, { icon: "eye" });
    this.busy = true;
    g.mood.tune = { set: "play_fnug", gains: { play_fnug: 0.7 } };
    if (!g.did("fnug_met")) {
      yield* g.scene(
        function* () {
          p.yaw = yawTo(p.pos, D);
          const w = yawTo(D, p.pos);
          g.cam.cut([D.x + Math.sin(w + 0.4) * 7, b.pos.y + 1.9, D.z + Math.cos(w + 0.4) * 7], [D.x, b.pos.y + 1.1, D.z], 40);
          yield beat(g, 0.9);
          g.audio.sfx("fnug_rustle_1", { pos: b.pos });
          yield* g.say("fnug_1", { reach: 60 });
          g.muffin.startle();
          a.hill = 0;
          a.shy = 0;
          a.feel("surprised");
          a.facePoint(p.pos);
          g.cam.shake(0.15);
          g.audio.sfx("fnug_rustle_2", { pos: b.pos });
          g.fx.burst(b.pos, 40, { y: 1.2, tile: [TILE.flake, TILE.puff], color: "#ffffff", size: 0.3, speed: 3.4, spread: 1 });
          yield beat(g, 1.0);
          // A big, soft, frightened face … and then he sees who is standing there
          g.cam.close(a, { yaw: 0.3, dist: 1.55, height: -0.03, fov: 32 });
          yield beat(g, 1.1);
          g.audio.sfx("fnug_rustle_1", { pos: b.pos });
          a.shy = 1;
          yield beat(g, 0.7);
          g.sched.run(
            (function* () {
              yield beat(g, 1.6);
              a.peek = 1;
              yield beat(g, 1.7);
              a.peek = 0;
            })(),
          );
          yield* g.say("fnug_2", { mood: "sad", reach: 60 });
          // What the game is about: hands up, go … eyes out, stand still
          p.place(start.x, start.z, yawTo(start, D));
          g.muffin.beside();
          a.facePoint(p.pos);
          const w2 = yawTo(b.pos, p.pos);
          g.cam.cut([p.pos.x + Math.sin(w2 + 0.42) * 3.1, p.pos.y + 1.55, p.pos.z + Math.cos(w2 + 0.42) * 3.1], [lerp(p.pos.x, b.pos.x, 0.5), p.pos.y + 0.75, lerp(p.pos.z, b.pos.z, 0.5)], 40);
          const told = g.sched.run(g.say("fnug_3"));
          yield* atWord(g, 6); // når han holder sig for øjnene
          a.shy = 1;
          a.peek = 0;
          g.hero.gesture("nod");
          yield* atWord(g, 12); // når han kigger …
          a.shy = 0;
          g.audio.sfx("fnug_rustle_1", { pos: b.pos });
          g.fx.emote(a, TILE.what, { y: 0.6, size: 0.8, color: "#ffffff" });
          yield* atWord(g, 15); // skal du stå helt stille
          g.hero.feel("surprised");
          yield told;
          a.shy = 1;
        }.call(this),
      );
      g.mark("fnug_met");
    }
    a.hill = 0;
    if (flat(p.pos, D) < 16) {
      yield* g.fade(1, 0.35, "#ffffff");
      p.place(start.x, start.z, yawTo(start, D));
      g.muffin.beside();
      g.cam.behind();
      g.cam.release(0);
      g.cam.snap();
      yield* g.fade(0, 0.4);
    }
    a.facePoint(p.pos);
    const bias = (g.cam.lookBias = { x: D.x, z: D.z, pull: 1.6, reach: 60 });
    let phase = "count",
      t = 0,
      n = 0,
      slip = 0,
      best = 99,
      said = 0,
      left = false;
    a.shy = 1;
    a.peek = 0;
    p.speedScale = 0.56; // on tiptoe through the snow: nobody gets there in one go
    try {
      yield (dt) => {
        t += dt;
        const d = flat(p.pos, D);
        best = Math.min(best, d);
        g.setGoal({ icon: phase === "count" ? "paw" : "eye", x: D.x, z: D.z, say: "fnug_3" });
        g.crumbs.set(null);
        want(g, { pos: D, r: 2, space: "island", redlight: phase !== "count" });
        if (d > 46) return (left = true);
        if (d < 3.1) return true;
        if (phase === "count") {
          if (t < dt * 1.5) {
            a.shy = 1;
            a.peek = 0;
            if (n % 2 === 0) g.tell("fnug_4", { prio: 1, reach: 80 });
          }
          const T = n % 2 === 0 ? 2.9 : 2.3; // »En … to … tre …« and then without counting aloud
          // A sniffle warns that he is about to look
          if (t > T - 0.75 && !this.warned) {
            this.warned = true;
            g.audio.sfx("fnug_sniff", { pos: b.pos, gain: 1.3, reach: 40 });
            a.peek = 0.4;
          }
          if (t > T) {
            phase = "look";
            t = 0;
            slip = 0;
            this.warned = false;
            a.shy = 0;
            a.peek = 1;
            if (n++ % 2 === 0) g.tell("fnug_5", { prio: 2, reach: 80 });
            g.fx.emote(a, TILE.bang, { color: "#cfe8ff", y: 0.5, size: 0.8 });
            g.audio.sfx("ui_tap", { gain: 0.8 });
          }
        } else if (phase === "look") {
          a.lookAt(p.pos);
          // Half a second to stop, and little wobbles do not count
          if (t > 0.65 && p.speed > 0.9 && p.free) slip += dt * p.speed;
          if (slip > 0.45 + (said > 3 ? 0.5 : 0)) {
            phase = "oops";
            t = 0;
            said++;
            g.tell("fnug_6", { prio: 3, reach: 80 });
            a.shy = 1;
            a.feel("scared");
            a.hopStretch?.(1.2);
            g.fx.emote(a, TILE.drop, { color: "#cfe8ff", y: 0.6 });
            // A soft puff of snow slides you a few steps back
            const w = yawTo(D, p.pos),
              back = Math.min(3.4, 24 - d);
            if (back > 0.4) {
              p.push.set(Math.sin(w) * back * 2.6, 2.6, Math.cos(w) * back * 2.6);
              p.noControl = 0.45;
              p.grounded = false;
            }
            g.fx.burst(p.pos, 26, { tile: [TILE.flake, TILE.puff], color: "#ffffff", size: 0.26, speed: 3 });
            g.audio.sfx("snow_poof", { pos: p.pos });
          } else if (t > 2.1) {
            phase = "count";
            t = 0;
            if (p.stillT > 1.4) {
              g.fx.burst(p.pos, 8, { y: 1.1, tile: TILE.star, color: "#cfe8ff", size: 0.17 });
              g.audio.sfx(`stardust_${1 + (n % 8)}`, { gain: 0.5 });
            }
          }
        } else if (t > 1.5) {
          phase = "count";
          t = 0;
          a.feel("scared");
        }
        return false;
      };
    } finally {
      p.speedScale = 1;
      want(g, null);
      g.setGoal(null);
      if (g.cam.lookBias === bias) g.cam.lookBias = null;
      a.lookAt(null);
      this.warned = false;
      if (left) g.mood.tune = null;
    }
    if (left) {
      this.busy = false;
      yield* this.shyest();
      return;
    }
    yield* g.scene(
      function* () {
        p.vel.set(0, 0, 0);
        meet(g, a);
        a.shy = 1;
        a.feel("scared");
        g.cam.two(g.hero, a, { side: 1, dist: 0.95, onto: 0.55 });
        yield beat(g, 0.9);
        g.hero.gesture("wave");
        yield beat(g, 1.1);
        a.shy = 0;
        a.peek = 1;
        a.feel("surprised");
        yield* g.say("fnug_7", { mood: "surprised" });
        yield* g.say("fnug_8", { mood: "sad" });
        g.muffin.beside();
        g.muffin.actor.feel("proud");
        g.cam.close(g.muffin.actor, { yaw: 0.35, dist: 1.4 });
        yield* g.say("fnug_9", { mood: "joy" });
        // The biggest hug
        g.cam.two(g.hero, a, { side: -1, dist: 1.0, onto: 0.5 });
        const y = yawTo(p.pos, a.pos);
        yield* over(beat(g, 0.6), (k) => {
          p.pos.x = lerp(p.pos.x, a.pos.x - Math.sin(y) * (1.0 + (a.radius ?? 0.9) * 0.55), k * 0.4);
          p.pos.z = lerp(p.pos.z, a.pos.z - Math.cos(y) * (1.0 + (a.radius ?? 0.9) * 0.55), k * 0.4);
        });
        g.hero.gesture("hug", { hold: true });
        a.gesture("hug", { hold: true });
        a.feel("love");
        g.audio.sfx("heart_pop", { pos: a.pos });
        g.fx.hearts(a.pos, 9, 1.6);
        yield beat(g, 1.9);
        a.release?.("hug");
        g.hero.release("hug");
      }.call(this),
    );
    g.mood.tune = null;
    yield* this.finish({
      radius: 2.0,
      view: [[P.x + 46, 76, P.z + 74], [P.x - 8, 44, P.z - 12], 50],
      reach: 150,
      after: function* () {
        yield* g.say("fnug_10", { mood: "love" });
        yield* g.say("fnug_11", { mood: "sly", gesture: "give" });
      },
    });
    this.goHome();
    this.busy = false;
    yield* this.story.lessons.power("snow");
  }
}
export { pick };
