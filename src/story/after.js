// When the story is over the island is a playground: fly when you like, find the nisser, light the
// sky, and in December it is Christmas on Holgers Høj.
import { want, beat, flat, yawTo, v3, pick, TILE, REGIONS } from "./kit.js";
import { freeSpot } from "./quest.js";
import { mount, land } from "./flying.js";
import { firework } from "./song.js";
import { NISSE_AT } from "./nisser.js";
import { Rings } from "../game/ride.js";

/** December and the first days of January, by the clock of the machine. */
export const isChristmas = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);

// Courses in the air that turn up while flying: a tour of all the places they have been
const TOURS = [
  [[36, 40, 60], [70, 34, 96], [100, 24, 120], [130, 22, 100], [164, 18, 66], [190, 16, 30], [206, 24, -10]],
  [[150, 26, -50], [130, 18, -84], [104, 16, -106], [66, 26, -118], [30, 28, -130], [-8, 40, -110]],
  [[-40, 58, -86], [-72, 70, -104], [-100, 82, -120], [-132, 78, -110], [-146, 60, -70], [-140, 38, -20]],
  [[-150, 28, 10], [-128, 24, 40], [-100, 20, 62], [-64, 16, 88], [-34, 12, 102], [0, 26, 90]],
];

export class After {
  constructor(story) {
    this.story = story;
    this.game = story.game;
    this.tour = 0;
  }
  *run() {
    const g = this.game,
      st = this.story;
    st.apply();
    st.after = this;
    g.player.powers.fly = true;
    g.noDrones = false;
    st.home.residents();
    this.neighbours();
    if (!g.did("after_told")) {
      yield beat(g, 1.5);
      yield* g.say("aft_1");
      yield* g.say("aft_2", { actor: null });
      g.mark("after_told");
    }
    g.on("fly", () => g.sched.run(this.fly()));
    // The crumbs lead to whoever is still hiding
    while (true) {
      yield () => g.space.id === "island" && !g.cutscene && !g.player.ride;
      const n = this.nextNisse();
      if (n) {
        g.goalLine = "aft_1";
        g.setGoal({ icon: "hat", x: n.x, z: n.z, count: g.state.nisser.length, total: 1, text: `${g.state.nisser.length} af 24` });
        want(g, { pos: n, r: 1.4, space: "island", press: "act" });
      } else g.setGoal(null);
      const had = g.state.nisser.length;
      let t = 0;
      yield (dt) => (t += dt) > 20 || g.state.nisser.length !== had || g.player.ride;
      if (g.mood.hour === null && Math.random() < 0.2) this.evening();
    }
  }
  nextNisse() {
    const g = this.game,
      p = g.player.pos;
    let best = null,
      bd = 1e9;
    this.story.nisser.list.forEach((b, i) => {
      if (!b || b.caught) return;
      const q = b.home ?? { x: NISSE_AT[i][0], z: NISSE_AT[i][1] },
        d = flat(q, p);
      if (d < bd) (bd = d), (best = { x: q.x, y: q.y, z: q.z });
    });
    return best;
  }
  /** Hr. Grå is called Georg now. He vacuums the yard, badly, and the drones paint. */
  neighbours() {
    const g = this.game,
      b = this.story.graa,
      at = freeSpot(g, -8, 12, 0.6, { max: 6 });
    b.always = false;
    b.held = false;
    b.solid = true;
    b.r = 0.35;
    b.place(at.x, at.z, 0.5, null, "island");
    b.actor.colour = 1;
    b.actor.feel("happy");
    b.wasNear = undefined;
    g.act({
      space: "island", pos: b.pos, r: 2, icon: "talk", label: "Georg", when: () => !g.talking,
      run: function* () {
        b.actor.facePoint(g.player.pos);
        g.hero.gesture("wave");
        b.actor.gesture("wave");
        yield* g.say("end_9", { mood: "happy" });
      },
    });
  }
  /** A clear night now and then, with fireworks over the hill. */
  evening() {
    const g = this.game;
    if (g.space.id !== "island" || g.region !== "hill") return;
    g.mood.hour = 21.8;
    g.sched.run(
      function* () {
        yield 24;
        for (let i = 0; i < 16; i++) {
          this.rocket();
          yield 0.5 + Math.random() * 1.6;
        }
        yield 30;
        if (g.mood.hour === 21.8) g.mood.hour = null;
      }.call(this),
    );
  }
  rocket() {
    const g = this.game,
      a = Math.random() * 6.28,
      x = g.player.pos.x + Math.cos(a) * (30 + Math.random() * 30),
      z = g.player.pos.z + Math.sin(a) * (30 + Math.random() * 30),
      y = g.world.ground.heightAt(x, z);
    g.audio.sfx("firework_up", { gain: 0.4 });
    g.fx.add({ x, y, z, vy: 34, drag: 0.5, life: 1.2, size: 0.9, tile: TILE.spark, color: "#ffe9b0", add: 1, stretch: 0.2 });
    g.sched.run(
      (function* () {
        yield 1.15;
        firework(g, v3(x, y + 32 + Math.random() * 6, z), 1.3 + Math.random() * 0.5);
      })(),
    );
  }
  allNisser() {
    for (let i = 0; i < 12; i++) this.game.sched.run(function* () { yield i * 0.45; this.rocket(); }.call(this));
  }
  /** Skyggehorn comes when he is called. */
  *fly() {
    const g = this.game,
      st = this.story,
      p = g.player,
      b = st.monsters.horn;
    if (this.flying || st.locked || p.ride) return;
    this.flying = true;
    try {
      if (g.space.id !== "island") yield* g.enter("island", st.home.outside, { yaw: st.home.outside.yaw });
      const s = freeSpot(g, p.pos.x + Math.sin(p.yaw) * 4, p.pos.z + Math.cos(p.yaw) * 4, 1.6, { max: 7 });
      b.brain = null;
      b.stop();
      b.held = false;
      b.place(s.x, s.z, yawTo(s, p.pos), null, "island");
      b.actor.shown = true;
      b.actor.scaleNow = 1;
      b.actor.offset.set(0, 0, 0);
      b.wasNear = undefined;
      b.always = true;
      // Out of the blue
      const y = b.pos.y;
      b.held = true;
      b.actor.fly = 1;
      g.audio.sfx("wing_2", { pos: b.pos });
      let t = 0;
      yield (dt) => {
        t = Math.min(1, t + dt / beat(g, 1.6));
        const k = 1 - (1 - t) ** 3;
        b.actor.pos.set(s.x - Math.sin(p.yaw) * 0 + (1 - k) * 14, y + (1 - k) * 22, s.z + (1 - k) * 14);
        return t >= 1;
      };
      b.actor.fly = 0;
      g.fx.dust(b.pos, 14, "grass", 1.8);
      const ride = yield* mount(g, b, { quick: true });
      ride.flap(1.2);
      g.tell("fly_1", { prio: 1 });
      g.ui.hint("jump");
      want(g, { fly: null });
      // The next course of rings always lies ahead
      let rings = null,
        down = false,
        high = 0;
      g.rideAct = { icon: "paw", label: "Ned", run: () => (down = true) };
      while (!down) {
        if (!rings) {
          rings = new Rings(g, TOURS[this.tour++ % TOURS.length], { r: 5 });
          high++;
        }
        yield (dt) => {
          void dt;
          if (g.time % 60 > 59) g.ui.hint(null);
          // Free flight: he only helps when nobody steers
          ride.goal = rings.next;
          const m = g.input.move;
          ride.help = Math.hypot(m.x, m.y) > 0.1 ? 0 : 0.8;
          return down || rings.done;
        };
        if (rings.done) {
          g.stats.rings = (g.stats.rings ?? 0) + rings.got;
          g.fx.confetti(p.pos, 40, 1, 4);
          for (let i = 0; i < 3; i++) firework(g, v3(p.pos.x + Math.sin(p.yaw) * 40 + (Math.random() - 0.5) * 30, p.pos.y + 6 + Math.random() * 10, p.pos.z + Math.cos(p.yaw) * 40 + (Math.random() - 0.5) * 30), 1.4);
          if (high % 2) g.tell("fly_2");
        }
        rings.remove();
        rings = null;
      }
      g.rideAct = null;
      g.ui.hint(null);
      const L = this.under(ride);
      yield* land(g, ride, L, ride.yaw);
      b.solid = true;
      b.actor.feel("love");
      b.actor.lookAt(() => p.pos);
      g.act({ space: "island", pos: b.pos, r: 3, icon: "fly", label: "Flyv!", when: () => !this.flying && b.space === "island" && !p.ride, run: () => g.hook("fly") });
      // He lies down in the grass and waits
      const t0 = g.time;
      g.sched.run(
        function* () {
          yield () => this.flying || (g.time - t0 > 20 && flat(b.pos, p.pos) > 60);
          if (!this.flying) st.home.settle("horn");
        }.call(this),
      );
    } finally {
      this.flying = false;
      g.rideAct = null;
    }
  }
  /** Somewhere flat, dry and near under the rider. */
  under(ride) {
    const g = this.game,
      gr = g.world.ground,
      f = { x: ride.pos.x + Math.sin(ride.yaw) * 14, z: ride.pos.z + Math.cos(ride.yaw) * 14 };
    let best = null,
      bs = 1e9;
    for (let r = 0; r < 120; r += 5)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283,
          x = f.x + Math.cos(a) * r,
          z = f.z + Math.sin(a) * r;
        if (gr.waterAt(x, z) > gr.heightAt(x, z) - 0.1 || gr.slopeAt(x, z) > 0.4) continue;
        const s = r + gr.slopeAt(x, z) * 20;
        if (s < bs) (bs = s), (best = { x, z });
      }
    return freeSpot(g, best?.x ?? 0, best?.z ?? 14, 1.6, { max: 7 });
  }
}
/** The first time the game is opened in December: decorations, and somebody who says it. */
export function* christmas(story) {
  const g = story.game,
    day = new Date().toISOString().slice(0, 10);
  if (!isChristmas() || g.did("jul") === day || !g.did("hill")) return;
  g.mark("jul", day);
  yield beat(g, 3);
  yield () => story.calm();
  yield* g.say("jul_1");
  g.audio.sfx("sleigh_bells", { gain: 0.8 });
  for (let i = 0; i < 40; i++) g.fx.add({ x: g.player.pos.x + (Math.random() - 0.5) * 12, y: g.player.pos.y + 5 + Math.random() * 3, z: g.player.pos.z + (Math.random() - 0.5) * 12, vy: -0.9, sway: 0.8, life: 6, size: 0.2, tile: TILE.flake, color: "#ffffff", spin: 1, delay: Math.random() * 2 });
  yield 0.4;
  yield* g.say("jul_2", { actor: null });
}
export { pick, REGIONS };
