// The last chapter. The whole family sings, the grey machine comes, and the hill wakes up.
import * as THREE from "three";
import { want, beat, flat, yawTo, until, over, v3, TILE, lerp, clamp, damp, smooth, ease, all, race, meet, TAU, pick, wrapAngle } from "./kit.js";
import { item } from "../game/items.js";
import { atWord } from "./home.js";
import { freeSpot } from "./quest.js";
import { mount, land } from "./flying.js";
import { Hill, FULL } from "../game/hill.js";
import { Rings } from "../game/ride.js";
import { REGIONS, PLACES as P } from "../world/map.js";
import { G } from "../render/globals.js";

const EAST = Math.PI / 2; // everybody faces the machine (and the giant faces the sea)
export const COLOUR = { muffin: "#ff8fc4", boble: "#58d8e8", mos: "#8fdc4a", sol: "#ffd23c", fnug: "#cfe8ff", prut: "#ff9a3c", horn: "#a98cff" };
const ORDER = ["muffin", "boble", "mos", "sol", "fnug", "prut", "horn"];
// Where they stand in the yard to sing: x, z
const CHOIR = { muffin: [8.6, 5.9], boble: [6.7, 2.4], mos: [6.4, 10.1], sol: [8.4, 8.4], fnug: [3.6, 6.9], prut: [7.5, 4.9], horn: [8.7, -0.7] };
const LEAD = { x: 7.5, z: 7.0 }; // the child
/** Joins the clock of a one-shot piece of music, so that pictures and orchestra arrive together. */
class Cue {
  constructor(g, id) {
    this.g = g;
    this.s = g.audio.sting(id, { duck: 0 });
    this.t = 0;
    this.last = g.time;
  }
  get now() {
    const g = this.g,
      c = g.audio.ctx;
    if (this.s.t0 !== null && c && c.state === "running") return c.currentTime - this.s.t0;
    this.t += g.time - this.last;
    this.last = g.time;
    return this.t;
  }
  *at(t) {
    const g = this.g;
    if (g.fast) return void (yield 0.01);
    yield () => this.now >= t || g.rush > 1;
  }
}

export class Finale {
  constructor(story) {
    this.story = story;
    this.game = story.game;
  }
  *run() {
    const g = this.game,
      st = this.story;
    st.locked = true;
    g.noDrones = true;
    yield* st.waitFor(this.prepare());
    try {
      if (!g.did("sneeze")) {
        yield* this.party();
        yield* this.grey();
        yield* this.sing();
        yield* this.wake();
        yield* this.tickle();
        yield* this.atchoo();
      }
      if (!g.did("epilogue")) {
        yield* this.reunion();
        yield* this.goodnight();
        yield* this.credits();
        g.mark("epilogue");
      }
    } finally {
      this.tidy();
    }
  }
  async prepare() {
    const g = this.game,
      st = this.story;
    this.giant = await g.bring("holger", { space: "none", solid: false, always: true }).catch(() => null);
    if (this.giant) this.giant.actor.shown = false;
    this.hill = new Hill(g, this.giant);
    this.machine = new Machine(g, st.place.at.storsuger ?? null);
  }
  tidy() {
    const g = this.game,
      st = this.story;
    this.hill?.end();
    st.locked = false;
    g.noDrones = false;
    g.button = null;
    g.mood.tune = null;
    g.mood.hour = null;
    g.mood.quietAmb = false;
    g.circleSize = null;
    g.circleOff = false;
    g.skyColour = null;
    g.world.sky.rainbow = 0;
    want(g, null);
    g.setGoal(null);
    this.graaHome();
    st.home.residents();
  }
  /** Everybody who takes part, as bodies. */
  get cast() {
    const m = this.story.monsters;
    return { muffin: this.game.muffin, ...m };
  }
  /** Colour in (0) or out (1) of a figure. */
  draw(id, k) {
    const a = id === "mormor" ? this.story.home.mormor.actor : this.cast[id]?.actor;
    if (a) a.puppet.u.uDrawn.value = k;
  }

  // --- 1. All together ------------------------------------------------------------------------------
  *party() {
    const g = this.game,
      st = this.story,
      p = g.player,
      home = st.home,
      c = home.cellar,
      M = home.mormor,
      m = M.actor,
      H = st.monsters.horn;
    g.mood.hour = 9.6;
    if (g.space.id !== "island") yield* g.enter("island", home.outside, { yaw: 0 });
    // The last one says hello to the morning
    if (H.space !== "island" || flat(H.pos, p.pos) > 14) {
      const at = freeSpot(g, 2, 15.5, 2, { max: 6 });
      H.held = false;
      H.brain = null;
      H.place(at.x, at.z, Math.PI, null, "island");
      H.actor.shown = true;
      H.wasNear = undefined;
      const q = freeSpot(g, at.x + 2.4, at.z - 1.6, 0.4, { max: 3 });
      p.place(q.x, q.z, yawTo(q, at));
      g.muffin.beside();
    }
    yield* g.scene(
      function* () {
        meet(g, H.actor);
        H.actor.feel("love");
        H.actor.curl = 0;
        g.cam.two(g.hero, H.actor, { side: 1, dist: 1.15, onto: 0.6 });
        H.actor.lookAt(() => ({ x: H.pos.x + 6, y: H.pos.y + 12, z: H.pos.z + 6 }));
        yield beat(g, 0.8);
        yield* g.say("horn_home", { mood: "love" });
        H.actor.lookAt(null);
        g.hero.gesture("hug");
        yield beat(g, 1.1);
      }.call(this),
    );
    // Down where it all began. The first time that every place at the table is taken.
    const centre = c.spot("centre");
    yield* g.enter("cellar", { x: centre.x, z: centre.z + 1.2, y: centre.y }, {
      yaw: Math.PI,
      before: () => {
        g.friend("horn");
        home.moveIn("horn");
        c.resident?.("horn", 1);
        this.round(centre);
      },
    });
    yield* g.scene(
      function* () {
        g.mood.tune = { set: "cellar", gains: Object.fromEntries(["cellar_base", ...ORDER.map((o) => `cellar_${o}`)].map((k) => [k, k === "cellar_base" ? 0.55 : 0.35])) };
        const R = 9;
        let w = 0.85;
        let on = true;
        g.cam.cut([centre.x + Math.sin(w) * R, centre.y + 4.4, centre.z + Math.cos(w) * R], [centre.x, centre.y + 1.4, centre.z], 46);
        g.sched.run(
          (function* () {
            yield (dt) => {
              w += dt * 0.09;
              const s = g.cam.shot;
              if (s && on) s.pos.set(centre.x + Math.sin(w) * R, centre.y + 4.4, centre.z + Math.cos(w) * R);
              return !on;
            };
          })(),
        );
        g.hero.gesture("cheer");
        yield* g.say("mac_1", { mood: "joy", gesture: "cheer" });
        // They sing, and all the lights in the cellar breathe with them
        g.mood.tune = { set: "cellar", gains: Object.fromEntries(["cellar_base", ...ORDER.map((o) => `cellar_${o}`), "cellar_voices"].map((k) => [k, 1])) };
        const sway = g.sched.run(this.sway(["mormor", ...ORDER]));
        yield beat(g, 9);
        on = false;
        g.cam.close(g.muffin.actor, { yaw: 0.2, dist: 1.8, height: 0.1 });
        yield beat(g, 1.6);
        // Something is outside
        sway.cancel();
        g.mood.tune = { set: null, fade: 0.25 };
        g.audio.sfx("machine_horn", { gain: 0.8 });
        g.audio.sfx("giant_step", { gain: 0.8 });
        g.cam.shake(0.6);
        c.shakeDust?.();
        // Seen from the ceiling: everybody looks up, and the nearest eyes are the biggest
        g.cam.cut([centre.x - 2.5, centre.y + 7.6, centre.z + 2.2], [centre.x + 0.4, centre.y + 0.8, centre.z - 0.2], 58);
        for (const id of ORDER) {
          const a = this.cast[id]?.actor;
          a?.feel("scared");
          a?.gesture("gasp");
          a?.lookAt({ x: centre.x, y: centre.y + 11, z: centre.z });
        }
        m.feel("scared");
        m.lookAt({ x: centre.x, y: centre.y + 11, z: centre.z });
        g.hero.lookAt({ x: centre.x, y: centre.y + 11, z: centre.z });
        yield beat(g, 0.9);
        c.shakeDust?.();
        yield* g.say("mac_2", { actor: null });
        g.mood.tune = { set: "threat", fade: 0.6 };
        yield beat(g, 0.3);
      }.call(this),
    );
  }
  /** In a ring on the old mosaic. */
  round(o) {
    const g = this.game,
      home = this.story.home,
      list = ["mormor", ...ORDER];
    const R = { horn: 4.0, boble: 3.0, fnug: 3.0 };
    list.forEach((id, i) => {
      const b = id === "mormor" ? home.mormor : this.cast[id];
      if (!b) return;
      const a = (i / list.length) * TAU * 0.88 - 0.13, // the biggest one sits opposite the camera
        r = R[id] ?? 2.5;
      b.stop();
      b.brain = null;
      b.held = false;
      const x = o.x + Math.sin(a) * r,
        z = o.z + Math.cos(a) * r;
      if (id === "muffin") g.muffin.mode = "scene";
      b.place(x, z, yawTo({ x, z }, o), o.y, "cellar");
      b.actor.shown = true;
      b.wasNear = undefined;
      b.actor.knitting = 0;
      if (id === "horn") b.actor.sit = 1; // cats sit in a circle, too
    });
  }
  /** Everyone sings: mouths, bodies and notes move with the waltz (132 beats a minute). */
  *sway(ids, { loud = () => 1 } = {}) {
    const g = this.game,
      B = 60 / 132;
    let beatNo = -1;
    const who = () => ids.filter((i) => (typeof i === "string" ? true : i));
    try {
      yield (dt) => {
        const t = g.time / B,
          n = Math.floor(t);
        void dt;
        for (const [i, id] of who().entries()) {
          const a = id === "mormor" ? this.story.home.mormor.actor : this.cast[id]?.actor;
          if (!a) continue;
          const k = loud(id);
          a.tilt.z = Math.sin((t * Math.PI) / 3 + i * 0.2) * 0.1 * k;
          if (g.talking?.actor !== a) a.puppet.talk = k > 0.1 ? 0.25 + 0.6 * Math.pow(Math.abs(Math.sin((t + (i % 2) * 0.15) * Math.PI)), 0.8) : 0;
          if (n !== beatNo && k > 0.1) {
            if (n % 3 === i % 3) a.hopStretch?.(0.35);
            if ((n + i) % 3 === 0) g.fx.notes(a.pos, a.headHeight ?? 0.8, 1, COLOUR[id] ?? "#ffd0a0");
          }
        }
        beatNo = n;
        return false;
      };
    } finally {
      for (const id of ids) {
        const a = id === "mormor" ? this.story.home.mormor.actor : this.cast[id]?.actor;
        if (!a) continue;
        a.tilt.z = 0;
        a.puppet.talk = 0;
      }
    }
  }

  // --- 2. The machine -----------------------------------------------------------------------------------
  *grey() {
    const g = this.game,
      st = this.story,
      p = g.player,
      cam = g.cam,
      K = this.machine,
      m = st.home.mormor.actor,
      gr = g.world.ground;
    yield* g.enter("island", LEAD, { yaw: EAST, before: () => this.yard() });
    yield* g.scene(
      function* () {
        g.mood.hour = 15.4;
        // Far out at sea something stands up
        g.noFog = 0;
        K.show();
        cam.cut([205, 7, 24], [K.x, 30, K.z], 34);
        g.audio.sfx("machine_loop", { gain: 0.5 });
        g.audio.sfx("rumble_loop", { gain: 0.6 });
        yield* all(over(beat(g, 3.4), (t) => (K.stand = t), ease.inOut), g.cam.move([203, 6, 26], [K.x, 34, K.z], { time: beat(g, 3.6), fov: 32 }));
        g.audio.sfx("machine_horn");
        cam.shake(0.3);
        yield beat(g, 0.5);
        // It wades ashore
        const a = v3(K.x, 0, K.z),
          b = v3(146, 0, -14);
        const walk = () => [K.x * 0.8 + 30, 17 + (440 - K.x) * 0.012, K.z + 3];
        cam.cut([150, 8.2, 37], walk(), 50);
        const beach = cam.shot;
        let step = 0;
        yield* all(
          over(beat(g, 6.2), (t) => {
            K.go(lerp(a.x, b.x, t), lerp(a.z, b.z, t));
            if (cam.shot === beach) beach.look.set(...walk());
            const n = Math.floor(t * 9);
            if (n !== step) {
              step = n;
              g.audio.sfx("giant_step", { gain: 0.5 + 0.5 * t });
              cam.shake(0.15 + 0.3 * t);
              for (let i = 0; i < 14; i++) g.fx.add({ x: K.x - 6 + Math.random() * 12, y: 1, z: K.z - 8 + Math.random() * 16, vx: (Math.random() - 0.5) * 6, vy: 5 + Math.random() * 6, vz: (Math.random() - 0.5) * 6, g: 12, life: 1.6, size: 1.6, tile: TILE.puff, color: K.x > 205 ? "#eaf6ff" : "#cdbb94", a: 0.7, add: 0, grow: 1.6 });
            }
          }, ease.sine),
          (function* () {
            yield beat(g, 2.6);
            cam.cut([4.9, 25.5, 9.2], [60, 33, -9], 34);
            g.hero.gesture("cower");
            yield* g.say("mac_3", { actor: null });
          })(),
        );
        // … and breathes in
        g.audio.sfx("vacuum_loop", { gain: 0.1 });
        this.suckLoop = g.audio.sfx("vacuum_loop", { loop: true, gain: 0.8 });
        this.stream(true);
        yield* over(beat(g, 0.9), (t) => (K.suck = t), ease.in);
        gr.startWave(150, -14, { radius: 430, speed: 110, to: 0 });
        g.skyColour = 0;
        g.audio.sfx("sketch_wipe");
        cam.cut([-10, 118, 190], [70, 0, 10], 46);
        g.sched.run(cam.move([10, 108, 176], [50, 0, 6], { time: 6, fov: 46 }));
        yield beat(g, 2.6);
        g.audio.sfx("sketch_wipe", { rate: 0.9 });
        yield beat(g, 1.6);
        // In the yard the colours go out one after another
        g.circleSize = 1.0;
        cam.cut([18.6, 26.8, 5.3], [5, 26.2, 3.4], 46);
        g.sched.run(cam.move([15.4, 25.7, 5.7], [6.4, 25.0, 5.5], { time: 6, fov: 42 }));
        for (const id of ["horn", "fnug", "boble", "prut", "sol", "mos"]) {
          const a0 = this.cast[id]?.actor;
          if (!a0) continue;
          a0.feel("sad");
          a0.gesture("gasp");
          g.audio.sfx("sketch_wipe", { rate: 1.4, gain: 0.4 });
          g.sched.run(over(beat(g, 0.7), (t) => (a0.puppet.u.uDrawn.value = t)));
          this.suckOut(a0, COLOUR[id]);
          yield beat(g, 0.42);
        }
        cam.close(m, { yaw: -0.3, dist: 1.1 });
        g.sched.run(over(beat(g, 1.8), (t) => (m.puppet.u.uDrawn.value = t)));
        yield* g.say("mac_4", { mood: "sad", gesture: "gasp" });
        const f = g.muffin.actor;
        cam.close(f, { yaw: 0.3, dist: 1.4, fov: 30 });
        f.feel("scared");
        this.suckOut(f, COLOUR.muffin);
        g.sched.run(over(beat(g, 2.2), (t) => ((f.puppet.u.uDrawn.value = t), (f.glow = 1 - 0.95 * t))));
        yield* g.say("mac_5", { mood: "sad" });
        g.hero.gesture("hug");
        cam.two(m, g.hero, { side: 1, dist: 1.1, onto: 0.35 });
        yield beat(g, 0.7);
        yield* g.say("mac_6", { mood: "proud", gesture: "cheer" });
      }.call(this),
    );
    // Whatever was skipped
    K.go(146, -14);
    K.stand = 1;
    K.suck = 1;
    for (const id of ORDER) this.draw(id, 1);
    this.draw("mormor", 1);
    gr.waves.length = 0;
    gr.owned.fill(0);
    gr.rebuild();
    g.skyColour = 0;
    g.circleSize = 1.4;
    this.stream(true);
    void p;
  }
  /** The choir takes its place in the yard, facing the machine. */
  yard() {
    const g = this.game,
      home = this.story.home;
    for (const id of ORDER) {
      const b = this.cast[id],
        q = CHOIR[id];
      if (!b) continue;
      b.stop();
      b.brain = null;
      b.held = false;
      if (id === "muffin") g.muffin.mode = "scene";
      b.place(q[0], q[1], EAST, null, "island");
      b.actor.shown = true;
      b.actor.scaleNow = id === "muffin" ? g.muffin.size : 1;
      b.wasNear = undefined;
      b.actor.lookAt(null);
      if (id === "horn") b.actor.sit = 0;
      b.always = true;
    }
    const M = home.mormor;
    M.place(6.8, 3.9, EAST, null, "island");
    M.actor.shown = true;
    M.actor.knitting = 0;
    M.actor.lookAt(null);
    M.always = true;
    M.wasNear = undefined;
    g.hero.lookAt(null);
  }
  suckOut(a, color) {
    const g = this.game,
      n = this.machine.nozzle();
    for (let i = 0; i < 26; i++) g.fx.add({ x: a.pos.x + (Math.random() - 0.5) * 0.6, y: a.pos.y + Math.random() * (a.headHeight ?? 0.8), z: a.pos.z + (Math.random() - 0.5) * 0.6, vx: 2 + Math.random() * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, home: n, homeY: 0, life: 1.6 + Math.random(), delay: i * 0.03, size: 0.24, tile: pick([TILE.splat, TILE.dot, TILE.puff]), color, add: 0.3, spin: 3 });
  }
  /** Colours fly through the air into the machine. */
  stream(on) {
    const g = this.game;
    if (!on) {
      if (this.air) g.props.delete(this.air);
      this.air = null;
      this.suckLoop?.stop(0.4);
      this.suckLoop = null;
      return;
    }
    if (this.air) return;
    const cols = ["#8fdc4a", "#ffd23c", "#ff8fb0", "#58d8e8", "#ff9a3c", "#6fae48", "#b48cff"];
    this.air = g.prop({
      update: (dt) => {
        const n = this.machine.nozzle(),
          c = g.cam.target;
        for (let i = 0; i < 3; i++) {
          if (Math.random() > dt * 40 * this.machine.suck) continue;
          const a = Math.random() * TAU,
            r = 8 + Math.random() * 60,
            x = lerp(c.x, 40, 0.3) + Math.cos(a) * r,
            z = lerp(c.z, 0, 0.3) + Math.sin(a) * r;
          g.fx.add({ x, y: g.world.ground.heightAt(x, z) + 1 + Math.random() * 5, z, vx: 6, vy: 2.4, vz: 0, home: n, homeY: 0, life: 3.4, size: 0.5 + Math.random() * 0.8, tile: pick([TILE.petal, TILE.splat, TILE.leaf, TILE.puff]), color: pick(cols), add: 0.15, spin: 5, sway: 1.5 });
        }
      },
    });
  }

  // --- 3. Louder than it can suck --------------------------------------------------------------------------
  /** Tap the button (anyhow): one after another finds its voice, and its colour, again. */
  *sing() {
    const g = this.game,
      p = g.player,
      cam = g.cam,
      K = this.machine,
      free = p.lock(),
      power = Object.fromEntries(["mormor", ...ORDER].map((k) => [k, 0]));
    g.hush();
    p.yaw = EAST;
    g.muffin.mode = "scene";
    g.goalLine = "mac_6";
    g.button = { icon: "music", label: "SYNG!", pulse: true };
    if (g.input.mode !== "touch") g.ui.hint("act");
    const shots = [
      [[15.4, 25.7, 5.7], [6.4, 25.0, 5.5], 42],
      [[14.6, 26.5, 8.6], [6.6, 24.8, 7.0], 38], // Mos and Sol
      [[0.4, 28.2, 13.2], [24, 26.3, -2], 50], // Fnug and Prut, and what they sing against
      [[19.4, 27.0, 5.2], [5, 26.5, 3.0], 46], // everybody, Skyggehorn too
    ];
    cam.cut(...shots[0]);
    const sway = g.sched.run(this.sway(["mormor", ...ORDER], { loud: (id) => power[id] }));
    const gains = () => {
      const o = { cellar_base: 0.4 + 0.1 * done };
      for (const id of ORDER) o[`cellar_${id}`] = power[id];
      o.cellar_voices = smooth(5, 7, done);
      g.mood.tune = { set: "cellar", gains: o, fade: 0.7 };
    };
    let done = 0,
      tap = 0,
      idle = 0,
      total = 0;
    power.mormor = 0.8;
    gains();
    want(g, { press: "act", song: true });
    const PENTA = [1, 2, 3, 5, 4, 3, 5, 6, 7, 6, 5, 8];
    try {
      while (done < ORDER.length) {
        const id = ORDER[done],
          b = this.cast[id];
        g.setGoal({ icon: "music", x: 7, z: 6, silent: false, count: done, total: ORDER.length, say: "mac_6" });
        yield (dt) => {
          idle += dt;
          const hit = g.input.pressed.has("act") || g.input.pressed.has("jump") || (g.fast && idle > 0.05);
          // Nobody has to wait for ever: Mormor keeps the song going
          if (hit || idle > (total ? 2.6 : 7)) {
            if (hit) g.ui.hint(null);
            idle = 0;
            tap++;
            total++;
            g.hero.gesture(total % 4 === 0 ? "cheer" : "talk2", { speed: 1.3 });
            g.audio.sfx(`stardust_${PENTA[total % PENTA.length]}`, { gain: 0.9 });
            // Music flies against the wind
            for (let i = 0; i < 7; i++) {
              const c = g.fx.next();
              g.fx.add({ x: p.pos.x + 0.4, y: p.pos.y + 1.1, z: p.pos.z + (Math.random() - 0.5) * 0.4, vx: 3 + Math.random() * 4, vy: 1 + Math.random() * 2.6, vz: (Math.random() - 0.5) * 5, sway: 1.2, life: 2.2, size: 0.42, tile: pick([TILE.note, TILE.note2]), r: c.r, gg: c.g, b: c.b, add: 0.5, delay: i * 0.03 });
            }
            g.fx.ring(p.pos, "#ffffff", 1.4 + done * 0.5, 0.3, 0.7);
            g.circleBonus = Math.min(3, g.circleBonus + 0.8);
            if (b) {
              b.actor.hopStretch?.(0.8);
              const v = b.actor.puppet.u.uDrawn;
              v.value = Math.max(0, 1 - tap / 3);
            }
          }
          return tap >= 3;
        };
        tap = 0;
        done++;
        power[id] = 1;
        gains();
        g.circleSize = 1.4 + done * 1.9;
        if (b) {
          const a = b.actor;
          a.puppet.u.uDrawn.value = 0;
          if (id === "muffin") a.glow = 1.4;
          a.feel("joy");
          a.gesture("cheer");
          g.audio.sfx("ui_star", { gain: 0.8 });
          g.fx.burst(a.pos, 34, { y: (a.headHeight ?? 0.8) * 0.6, tile: [TILE.splat, TILE.star, TILE.note], color: COLOUR[id], size: 0.34, speed: 4, life: 1.2, add: 0.4 });
          g.fx.ring(a.pos, COLOUR[id], 2.4, 0.2, 0.9);
        }
        if (done === 2 || done === 4 || done === 6) cam.cut(...shots[done / 2]);
        // The machine has to work harder and harder
        K.strain = done / 7;
        if (done > 2) {
          g.audio.sfx("heartbeat", { gain: 0.3 + 0.1 * done });
          cam.shake(0.06 * done);
        }
        if (done === 5) g.audio.sfx("giant_groan", { gain: 0.45, rate: 0.9 });
      }
      this.draw("mormor", 0);
      yield beat(g, 5.4);
    } finally {
      sway.cancel();
      g.button = null;
      g.ui.hint(null);
      want(g, null);
      g.setGoal(null);
      free();
    }
  }

  // --- 4. The hill wakes up ------------------------------------------------------------------------------------
  *wake() {
    const g = this.game,
      st = this.story,
      p = g.player,
      cam = g.cam,
      H = this.hill,
      K = this.machine,
      m = st.home.mormor.actor,
      T = this.giant?.actor;
    for (const id of ORDER) this.draw(id, 0);
    this.draw("mormor", 0);
    yield* g.scene(
      function* () {
        g.mood.tune = { set: null, fade: 0.4 };
        g.mood.quietAmb = true;
        const cue = new Cue(g, "wake");
        this.cue = cue;
        const rumble = g.audio.sfx("rumble_loop", { loop: true, gain: 0.5 });
        for (const id of ORDER) this.cast[id]?.actor.stopGestures?.();
        // Boom … boom. That was not the machine.
        cam.cut([11.3, 24.9, 6.4], [7.6, 24.55, 6.3], 40);
        g.hero.lookAt({ x: 9, y: 23.5, z: 6.6 });
        g.hero.gesture("gasp");
        g.audio.sfx("heartbeat", { gain: 1 });
        cam.shake(0.25);
        yield* cue.at(1.6);
        g.audio.sfx("heartbeat", { gain: 1 });
        cam.shake(0.3);
        g.muffin.actor.feel("surprised");
        g.muffin.hop(3);
        yield* cue.at(3.4);
        cam.close(m, { yaw: 0.35, dist: 1.1, height: -0.1 });
        m.feel("surprised");
        m.lookAt({ x: m.pos.x + 1.5, y: 23.6, z: m.pos.z });
        g.audio.sfx("heartbeat", { gain: 1 });
        cam.shake(0.35);
        yield* cue.at(5.6);
        // The machine holds its breath
        cam.cut([104, 24, 26], [K.x, 34, K.z], 40);
        g.sched.run(over(beat(g, 1.4), (t) => (K.suck = 1 - t)));
        this.stream(false);
        g.audio.sfx("vacuum_choke", { gain: 0.8 });
        yield* cue.at(8.0);
        cam.cut([44, 17.5, 43], [10, 21, 4], 42);
        g.sched.run(cam.move([42, 17, 41], [12, 21.5, 4], { time: 4, fov: 42 }));
        H.begin();
        H.quake = 0.4;
        yield* cue.at(9.5);
        // Crack!
        g.audio.sfx("earth_crack");
        cam.shake(0.9);
        H.quake = 1;
        H.carry(p, g.muffin, st.home.mormor, ...ORDER.slice(1).map((i) => this.cast[i]));
        for (const id of ORDER) this.cast[id]?.actor.gesture("gasp");
        this.dust(60);
        yield* over(beat(g, 1.1), (t) => (H.rise = 2.4 * t), ease.outBack);
        yield* cue.at(12.2);
        g.audio.sfx("giant_rise", { gain: 0.9 });
        cam.cut([80, 22, 41], [15, 19, 1], 40);
        g.sched.run(cam.move([71, 19, 33], [17, 27, 0], { time: beat(g, 6.4), fov: 42 }));
        this.dust(60);
        yield* over(beat(g, 5.8), (t) => (H.rise = 2.4 + 17 * t), ease.inOut);
        H.quake = 0.35;
        yield* cue.at(18.2);
        // The eyes
        const eye = H.point(29, 9, 10.5);
        cam.cut([eye.x + 25, eye.y + 1.5, eye.z + 9], [eye.x, eye.y, eye.z - 0.6], 34);
        g.sched.run(cam.move([eye.x + 19, eye.y + 0.5, eye.z + 5], [eye.x, eye.y, eye.z - 0.6], { time: beat(g, 6), fov: 34 }));
        yield* cue.at(19.6);
        if (T) g.sched.run(over(beat(g, 3.2), (t) => (T.awake = t), ease.inOut));
        yield* cue.at(24.2);
        // Hold on to your hats
        const top = H.point(7.2, 24.6, 5.6);
        cam.cut([top.x + 9.2, top.y + 1.9, top.z + 6.4], [top.x, top.y + 0.7, top.z - 1.2], 48);
        H.quake = 0.8;
        for (const id of ORDER) this.cast[id]?.actor.feel("surprised");
        g.hero.feel("surprised");
        g.hero.gesture("cower", { hold: true });
        yield* over(beat(g, 5), (t) => {
          H.rise = 19.4 + 4.6 * t;
          const q = H.point(7.2, 24.6, 5.6),
            s = cam.shot;
          if (s) {
            s.pos.set(q.x + 9.2 + t, q.y + 1.9 - t * 0.6, q.z + 6.4);
            s.look.set(q.x, q.y + 0.7, q.z - 1.2);
          }
        });
        yield* cue.at(29.6);
        // And now all of him
        g.hero.release("cower");
        g.audio.sfx("giant_rise");
        cam.shake(0.8);
        this.dust(120);
        T?.feel("happy");
        // (The machine stands at x = 146: the camera stays on this side of it)
        cam.cut([86, 27, 66], [12, 30, 0], 50);
        g.sched.run(cam.fly([[[86, 27, 66], [10, 30, 0]], [[112, 33, 12], [10, 38, 0]], [[92, 58, -58], [4, 42, 0]]], { time: beat(g, 11), fov: 50, easing: (t) => t }));
        yield* over(beat(g, 8.4), (t) => {
          H.rise = 24 + (FULL - 24) * t;
          H.nod = -0.05 * Math.sin(t * Math.PI);
          H.quake = 1 - 0.8 * t;
        }, ease.inOut);
        g.hero.gesture("cheer");
        yield* cue.at(41);
        const roof = H.point(0, 27, 2);
        cam.cut([roof.x + 26, roof.y + 13, roof.z + 34], [roof.x, roof.y - 3, roof.z], 42);
        g.sched.run(cam.move([roof.x + 12, roof.y + 9, roof.z + 38], [roof.x, roof.y - 2, roof.z], { time: 8, fov: 42 }));
        H.quake = 0;
        rumble.stop(2);
        yield* cue.at(46);
        // Good morning, Holger
        this.face(0.12);
        yield* cue.at(49.4);
        yield* g.say("hol_1", { mood: "sleepy", loud: true });
        T?.lookAt?.(null);
        yield beat(g, 0.3);
        if (T) {
          T.feel("surprised");
          T.lookAt({ x: 60, y: 96, z: 0 });
        }
        yield* g.say("hol_2", { mood: "surprised", loud: true });
        // The one who did it
        this.onHill(m, { yaw: 0.35, dist: 1.25 });
        m.lookAt(null);
        yield* g.say("hol_3", { mood: "guilty", gesture: "shrug" });
        this.face(-0.2, 1.1);
        yield beat(g, 0.5);
        yield* g.say("hol_4", { mood: "happy", loud: true });
        // The machine's captain
        const k = K.cabin();
        const gA = this.graaAt(k);
        cam.close(gA, { yaw: 0.3, dist: 0.85, height: -0.05 });
        yield* g.say("hol_5", { mood: "surprised", gesture: "no", loud: true });
        // Trouble
        g.audio.sfx("sneeze_up_1", { gain: 0.8 });
        const n = this.nose();
        cam.cut([n.x + 26, n.y + 3, n.z + 13], [n.x - 2, n.y, n.z], 38);
        if (T) g.sched.run(over(beat(g, 1), (t) => (T.sneeze = 0.3 * Math.sin(t * Math.PI))));
        for (let i = 0; i < 24; i++) g.fx.add({ x: n.x + 2, y: n.y + 6 - i * 0.2, z: n.z + (Math.random() - 0.5) * 9, vy: -0.7, sway: 1.4, life: 5, size: 0.8, tile: TILE.puff, color: "#c9bfae", a: 0.6, add: 0, delay: i * 0.1 });
        yield* g.say("hol_6", { mood: "surprised", loud: true });
        this.onHill(m, { yaw: -0.3, dist: 1.2 });
        yield* g.say("hol_7", { mood: "joy", gesture: "point", loud: true });
        const hA = st.monsters.horn.actor;
        this.onHill(hA, { yaw: 0.4, dist: 1.1 });
        yield* g.say("hol_8", { mood: "proud", loud: true });
      }.call(this),
    );
    // Whatever was skipped
    H.begin();
    H.rise = FULL;
    H.nod = H.tilt = H.quake = 0;
    if (!H.riders.length) H.carry(p, g.muffin, st.home.mormor, ...ORDER.slice(1).map((i) => this.cast[i]));
    if (T) T.awake = 1;
    K.suck = 0;
    this.stream(false);
    this.cue?.s.stop?.(2);
  }
  /** The giant's face, seen from the air in front of him. */
  face(yaw = 0, dist = 1, y = 6) {
    const f = this.hill.point(30, y, 0),
      d = 66 * dist * (this.game.cam.portrait ? 1.35 : 1);
    const at = (k, up) => [f.x + Math.cos(yaw) * d * k, f.y + up, f.z + Math.sin(yaw) * d * k],
      cam = this.game.cam;
    cam.cut(at(1, 2), [f.x - 3, f.y - 1, f.z], 42);
    // Something that big deserves a picture that breathes
    this.game.sched.run(cam.move(at(0.8, 0), [f.x - 3, f.y + 0.5, f.z], { time: 9, fov: 42 }));
  }
  onHill(a, o) {
    this.game.cam.close(a, o);
  }
  nose(out = v3()) {
    const j = this.giant?.actor?.j?.noseTip;
    if (j) {
      j.updateWorldMatrix(true, false);
      return out.setFromMatrixPosition(j.matrixWorld);
    }
    return this.hill.point(41, 8, 0, out);
  }
  dust(n) {
    const g = this.game;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        r = 27 + Math.random() * 5,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      g.fx.add({ x, y: g.world.ground.heightAt(x, z) + 0.5, z, vx: Math.cos(a) * (2 + Math.random() * 4), vy: 2 + Math.random() * 5, vz: Math.sin(a) * (2 + Math.random() * 4), drag: 0.9, life: 3.4, size: 3 + Math.random() * 3, grow: 2.4, tile: TILE.puff, color: pick(["#c9b08a", "#a98c66", "#8f7a5c"]), a: 0.5, add: 0, delay: Math.random() * 0.8 });
    }
  }
  /** Hr. Grå at the controls of his machine. */
  graaAt(k) {
    const b = this.story.graa;
    b.held = true;
    b.solid = false;
    b.brain = null;
    b.space = "island";
    b.always = true;
    b.actor.place(k.x, k.y, k.z, k.yaw ?? -EAST);
    b.actor.shown = true;
    b.wasNear = undefined;
    b.actor.fresh = true;
    return b.actor;
  }
  graaHome() {
    const b = this.story.graa;
    b.always = false;
    b.held = false;
  }

  // --- 5. Tickle, tickle ------------------------------------------------------------------------------------------
  *tickle() {
    const g = this.game,
      st = this.story,
      p = g.player,
      H = this.hill,
      b = st.monsters.horn,
      T = this.giant?.actor;
    g.mood.quietAmb = false;
    g.mood.tune = { set: "finale", fade: 0.8 };
    H.drop(p);
    H.drop(b);
    H.drop(g.muffin);
    g.muffin.mode = "follow";
    // Mount up on the very top
    p.pos.copy(H.point(7.6, 24, 1.2));
    b.held = true;
    b.actor.pos.copy(H.point(9.6, 24, -1.4));
    const ride = yield* mount(g, b, { quick: true });
    ride.pos.copy(b.actor.pos);
    ride.yaw = EAST;
    ride.v = 9;
    ride.vy = 6;
    ride.border = 200;
    ride.ceiling = 96;
    ride.flap(1);
    // Nobody flies through his head
    ride.avoid = (q, dt, r) => {
      const d = Math.hypot(q.x, q.z),
        lim = q.y > H.rise + 27 ? 0 : 41;
      if (d < lim) {
        const k = Math.min(1, dt * 4);
        q.x += (q.x / (d || 1)) * (lim - d) * k;
        q.z += (q.z / (d || 1)) * (lim - d) * k;
        r.vy += 5 * dt;
      }
    };
    const spots = [
      () => this.nose().add(v3(2.6, 0.2, 0)),
      () => this.nose().add(v3(1.6, 2.6, -2.6)),
      () => this.nose().add(v3(1.4, -2.2, 1.6)),
    ];
    const loops = [
      [[74, 62, 18], [104, 58, 40], [122, 54, 14], [96, 50, -4]],
      [[96, 58, -34], [118, 60, -8], [92, 53, 4]],
      [[90, 44, 38], [122, 46, 16], [98, 46, 2]],
    ];
    const mur = { n: 0 };
    try {
      for (let i = 0; i < 3; i++) {
        const rings = new Rings(g, loops[i], { r: 5 });
        want(g, { fly: rings });
        yield () => {
          ride.goal = rings.next;
          ride.help = 1.15;
          g.setGoal({ icon: "fly", x: 0, z: 0, silent: true, say: "hol_7" });
          g.crumbs.set(null);
          return rings.done || g.fast;
        };
        rings.remove();
        const at = spots[i];
        const beacon = this.star(at);
        want(g, { flyTo: at });
        yield () => {
          ride.goal = at();
          ride.help = 1.6;
          return ride.pos.distanceTo(ride.goal) < 12 || g.fast;
        };
        // Hover in front of the nose, brush ready
        const T0 = g.time,
          from = ride.pos.clone(),
          y0 = ride.yaw;
        ride.auto = (r, dt) => {
          const q = at(),
            k = ease.out(Math.min(1, (g.time - T0) / 1.1));
          q.x += 5.2;
          q.y -= 1.0;
          r.pos.lerpVectors(from, q, k);
          r.pos.y += Math.sin(g.time * 2.4) * 0.3 * k;
          r.yaw = y0 + Math.atan2(Math.sin(-EAST - y0), Math.cos(-EAST - y0)) * k;
          r.v = 6;
          r.pitch = damp(r.pitch, 0.12, 3, dt);
          r.bank = damp(r.bank, 0, 3, dt);
          if (r.flapT <= 0) r.flap(0);
        };
        yield beat(g, 1.0);
        g.button = { icon: "brush", label: "KILD!", pulse: true };
        want(g, { press: "act", tickle: true });
        if (i === 0 && g.input.mode !== "touch") g.ui.hint("act");
        let n = 0,
          idle = 0;
        yield (dt) => {
          idle += dt;
          if (T) T.sneeze = damp(T.sneeze ?? 0, (i * 0.25 + n * 0.09) * (0.8 + 0.2 * Math.sin(g.time * 9)), 6, dt);
          if (g.input.pressed.has("act") || g.input.pressed.has("jump") || idle > 5 || (g.fast && idle > 0.02)) {
            idle = 0;
            n++;
            g.ui.hint(null);
            g.hero.gesture("brush", { speed: 1.4 });
            g.audio.sfx(pick(["brush_swing_1", "brush_swing_2", "brush_swing_3"]));
            g.audio.sfx(`sneeze_up_${Math.min(3, n)}`, { gain: 0.6, rate: 0.7 });
            const q = at();
            g.fx.burst(q, 22, { y: 0, tile: [TILE.feather, TILE.star, TILE.spark], size: 0.5, speed: 4, life: 1.2 });
            g.cam.shake(0.12);
          }
          return n >= 3;
        };
        g.button = null;
        beacon.remove();
        want(g, null);
        yield beat(g, 0.3);
        // Haaa …
        const back = ride.pos.clone(),
          t1 = g.time;
        ride.auto = (r, dt) => {
          // His breath pulls them in a little, and then blows them away
          const t = g.time - t1,
            k = smooth(1.2, 3.0, t);
          r.pos.set(back.x - 0.8 * Math.sin(Math.min(1, t) * 1.57) + 30 * k, back.y + 7 * k, back.z + (i === 1 ? -9 : 9) * k);
          r.yaw += Math.sin(g.time * 3) * dt * 0.6 * (1 - k) + dt * 1.05 * k * (i === 1 ? -1 : 1);
          r.bank = 0.5 * k * Math.sin(t * 5);
          r.v = 10;
        };
        if (T) g.sched.run(over(beat(g, 1.6), (t) => (T.sneeze = lerp(0.3 + i * 0.2, 0.6 + i * 0.2, t))));
        yield* g.say(["hol_ha1", "hol_ha2", "hol_ha3"][i], { loud: true });
        if (i === 2) break;
        if (T) g.sched.run(over(beat(g, 1.2), (t) => (T.sneeze = (0.6 + i * 0.2) * (1 - t))));
        yield beat(g, 0.6);
        ride.auto = null;
        g.sched.run(
          (function* () {
            if (i === 0) {
              yield* g.say("hol_9", { mood: "sad", loud: true });
              yield* g.say("hol_12", { loud: true });
              yield* g.say("hol_10", { mood: "happy", loud: true });
            } else yield* g.say("hol_11", { actor: null, loud: true });
          })(),
        );
        mur.n++;
      }
    } finally {
      g.button = null;
      g.ui.hint(null);
      want(g, null);
      g.setGoal(null);
    }
    this.ride = ride;
  }
  /** A big friendly star that says: here. */
  star(at) {
    const g = this.game;
    let t = 0;
    const s = {
      update: (dt) => {
        t += dt;
        const q = at();
        if (Math.random() < dt * 30) {
          const a = t * 5 + Math.random();
          const c = g.fx.next();
          g.fx.add({ x: q.x + 0.6, y: q.y + Math.sin(a) * 1.7, z: q.z + Math.cos(a) * 1.7, life: 0.7, size: 0.8, tile: TILE.star, add: 1, r: c.r, gg: c.g, b: c.b, spin: 3 });
        }
      },
      remove: () => g.props.delete(s),
    };
    g.props.add(s);
    return s;
  }

  // --- 6. … tjuuuuu! -----------------------------------------------------------------------------------------------
  *atchoo() {
    const g = this.game,
      st = this.story,
      cam = g.cam,
      H = this.hill,
      K = this.machine,
      T = this.giant?.actor,
      gr = g.world.ground,
      ride = this.ride,
      m = st.home.mormor.actor;
    yield* g.scene(
      function* () {
        g.mood.tune = { set: null, fade: 0.2 };
        const b = g.audio.sting("sneeze_build", { duck: 0 });
        // Everybody look out
        ride.auto = (r, dt) => {
          r.pos.lerp(v3(18, 92, 26), Math.min(1, dt * 1.6));
          r.yaw = r.yaw + (EAST + 0.4 - r.yaw) * Math.min(1, dt * 2);
          r.pitch = damp(r.pitch, 0, 2, dt);
          r.bank = damp(r.bank, 0, 2, dt);
          r.v = 6;
          if (r.flapT <= 0) r.flap(0);
        };
        this.face(0.28, 0.98, 5);
        g.sched.run(cam.move([H.point(30, 5, 0).x + 52, H.point(30, 5, 0).y - 2, 12], [H.point(30, 5, 0).x - 2, H.point(30, 5, 0).y - 1, 0], { time: beat(g, 6), fov: 44 }));
        // The biggest breath in the world
        const n = this.nose();
        let air = true;
        const wind = g.prop({
          update: (dt) => {
            for (let i = 0; i < 4; i++) {
              if (!air || Math.random() > dt * 60) continue;
              const a = Math.random() * TAU,
                r = 30 + Math.random() * 40;
              g.fx.add({ x: n.x + 14 + Math.random() * 40, y: n.y + Math.sin(a) * r * 0.5, z: Math.cos(a) * r, vx: -10, vy: 0, vz: 0, home: n, homeY: -2, life: 1.6, size: 1 + Math.random(), tile: pick([TILE.leaf, TILE.puff, TILE.petal]), color: pick(["#d8d2c4", "#bfb8a8", "#e8e2d4"]), add: 0, a: 0.8, spin: 6 });
            }
          },
        });
        g.sched.run(over(beat(g, 5.6), (t) => {
          if (T) T.sneeze = 0.6 + 0.4 * t;
          H.nod = -0.1 * ease.inOut(t);
          H.quake = 0.35 * t;
        }));
        yield beat(g, 1.6);
        this.onHill(m, { yaw: 0.3, dist: 1.3 });
        m.gesture("cower", { hold: true });
        m.feel("scared");
        yield beat(g, 1.3);
        const k = K.cabin();
        cam.close(this.graaAt(k), { yaw: -0.25, dist: 1.0 });
        st.graa.actor.gesture("cower", { hold: true });
        st.graa.actor.feel("scared");
        yield beat(g, 1.2);
        this.face(0.02, 0.8, 3);
        yield beat(g, Math.max(1.4, (b.duration || 7) - 5.2));
        air = false;
        g.props.delete(wind);
        // Silence.
        yield beat(g, 0.55);
        // ATJUUUUUUU!
        const u = g.engine.post.u;
        g.mark("sneeze");
        if (T) {
          T.atchoo?.();
          T.sneeze = 0;
        }
        g.audio.sfx("sneeze_blast", { gain: 1.1 });
        cam.shake(1);
        u.uFlash.value = 1.2;
        g.sched.run(over(beat(g, 0.9), (t) => (u.uFlash.value = 1.2 * (1 - t) ** 2)));
        g.sched.run(over(beat(g, 0.35), (t) => (H.nod = lerp(-0.1, 0.16, t)), ease.out));
        this.blast(n);
        const all7 = Object.keys(REGIONS);
        gr.startWave(n.x, n.z, { regions: all7, radius: 440, speed: 62, to: 1 });
        g.skyColour = 1;
        yield beat(g, 0.5);
        const color = g.audio.sting("color", { duck: 0 });
        this.colorSting = color;
        // What was standing in the way
        cam.cut([K.x - 46, 22, K.z + 50], [K.x + 6, 26, K.z], 44);
        this.fling();
        yield beat(g, 2.9);
        if (T) T.puppet.u.uDrawn.value = 0;
        // The whole island, all at once
        g.world.sky.rainbow = 1;
        g.mood.hour = 10.6;
        g.mood.rate = 1.6;
        cam.cut([150, 86, 196], [6, 14, 0], 46);
        g.sched.run(cam.fly([[[150, 86, 196], [6, 12, 0]], [[20, 104, 236], [0, 8, 0]], [[-120, 92, 190], [0, 10, 0]]], { time: beat(g, 9), fov: 46, easing: (t) => t }));
        this.fireworks(14);
        g.sched.run(over(beat(g, 3), (t) => (H.nod = lerp(0.16, 0, t)), ease.inOut));
        yield beat(g, 5.2);
        this.dronesPaint();
        for (const r of Object.keys(REGIONS)) gr.owned[Object.keys(REGIONS).indexOf(r)] = 1;
        cam.cut([212, 21, 66], [186, 3, 8], 48);
        g.sched.run(cam.move([206, 17, 56], [186, 3, 4], { time: 4, fov: 48 }));
        yield beat(g, 1.9);
        cam.cut([132, 25, 154], [30, 30, 20], 50);
        g.sched.run(cam.move([126, 22, 143], [28, 31, 20], { time: 4, fov: 50 }));
        yield beat(g, 2.1);
        // Aaah
        m.release("cower");
        H.quake = 0;
        this.face(0.2, 1.0, 5);
        T?.feel("love");
        yield* g.say("hol_13", { mood: "love", loud: true });
        this.onHill(m, { yaw: 0.3, dist: 1.2 });
        m.gesture("laugh");
        yield* g.say("hol_14", { mood: "joy", loud: true });
        this.face(-0.15, 0.9, 5);
        T?.lookAt?.({ x: 160, y: 20, z: 90 });
        yield* g.say("hol_15", { mood: "love", loud: true });
      }.call(this),
      { skip: true },
    );
    // Whatever was skipped
    gr.waves.length = 0;
    gr.owned.fill(1);
    gr.dabs.length = 0;
    gr.rebuild();
    g.engine.post.u.uFlash.value = 0;
    g.skyColour = 1;
    H.nod = H.quake = 0;
    if (T) {
      T.puppet.u.uDrawn.value = 0;
      T.sneeze = 0;
    }
    this.machine.broken();
    this.dronesPaint();
    g.mark("sneeze");
  }
  /** Everything he ever breathed in. */
  blast(n) {
    const g = this.game;
    for (let i = 0; i < 420; i++) {
      const c = g.fx.next(),
        a = Math.random() * TAU,
        e = (Math.random() - 0.5) * 1.1,
        v = 26 + Math.random() * 44;
      g.fx.add({ x: n.x + 2, y: n.y - 1, z: n.z, vx: Math.cos(e) * v, vy: Math.sin(a) * v * 0.34 + 3, vz: Math.cos(a) * v * 0.42, drag: 0.55, g: 3, life: 3.2 + Math.random() * 2, size: 1.2 + Math.random() * 2.6, grow: 1.6, tile: pick([TILE.splat, TILE.puff, TILE.petal, TILE.star, TILE.heart]), r: c.r, gg: c.g, b: c.b, add: Math.random() * 0.5, spin: (Math.random() - 0.5) * 6, delay: Math.random() * 0.5 });
    }
    for (let i = 0; i < 5; i++) g.fx.ring({ x: 0, y: g.world.ground.heightAt(60, 0), z: 0 }, ["#ff6f91", "#ffb03c", "#ffe27a", "#7ad67a", "#6fb8ff"][i], 60 + i * 26, 6, 2.4 + i * 0.25);
  }
  /** Storsugeren takes off, head over heels, and comes apart in a rain of colours. */
  fling() {
    const g = this.game,
      K = this.machine;
    const x0 = K.x,
      z0 = K.z;
    g.audio.sfx("machine_break", { delay: 0.5 });
    K.burst();
    g.sched.run(
      over(beat(g, 2.9), (t) => {
        K.go(x0 + 120 * t, z0 - 30 * t);
        K.y = Math.sin(t * Math.PI) * 22;
        K.spin = t * 5.4;
        for (let i = 0; i < 3; i++) {
          const c = g.fx.next();
          g.fx.add({ x: K.x + (Math.random() - 0.5) * 14, y: K.y + 12 + Math.random() * 26, z: K.z + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 16, vy: Math.random() * 14, vz: (Math.random() - 0.5) * 16, g: 8, life: 2.6, size: 2 + Math.random() * 3, tile: pick([TILE.splat, TILE.star, TILE.crumb, TILE.petal]), r: c.r, gg: c.g, b: c.b, add: 0.2, spin: 6 });
        }
      }, ease.sine),
    ).onEnd(() => K.broken());
  }
  fireworks(n) {
    const g = this.game;
    g.sched.run(
      (function* () {
        for (let i = 0; i < n; i++) {
          firework(g, v3((Math.random() - 0.5) * 190, 70 + Math.random() * 50, (Math.random() - 0.5) * 190), 2.2);
          yield beat(g, 0.3 + Math.random() * 0.4);
        }
      })(),
    );
  }
  dronesPaint() {
    const g = this.game;
    for (const r of Object.keys(REGIONS)) g.drones?.befriend(r);
  }

  // --- 7. Georg ---------------------------------------------------------------------------------------------------------
  *reunion() {
    const g = this.game,
      st = this.story,
      p = g.player,
      cam = g.cam,
      H = this.hill,
      T = this.giant?.actor,
      b = st.monsters.horn,
      h = b.actor,
      G2 = st.graa,
      a = G2.actor;
    // (Also the way in when the story is picked up again here.)
    H.begin();
    H.rise = FULL;
    if (T) (T.awake = 1), (T.puppet.u.uDrawn.value = 0), T.feel("happy");
    g.skyColour = 1;
    g.mood.hour = 10.6;
    g.mood.snapLight = true;
    if (g.space.id !== "island") g.setSpace("island");
    const S = freeSpot(g, 78, 14, 2.4, { max: 12 });
    // He sits in the grass, covered in paint, and the hat is gone
    G2.held = false;
    G2.space = "island";
    G2.solid = false;
    G2.always = true;
    G2.place(S.x, S.z, -EAST - 0.3, null, "island");
    a.shown = true;
    a.hatOn = false;
    a.holding = null;
    a.stopGestures();
    a.gesture("sit", { hold: true });
    a.feel("sad");
    a.colour = 0;
    a.lookAt(null);
    g.fx.splat({ x: S.x, y: S.y, z: S.z }, 3, g.fx.next());
    const L = freeSpot(g, S.x - 8, S.z + 3.4, 2, { max: 5 });
    if (this.ride) {
      yield* land(g, this.ride, L, yawTo(L, S));
      this.ride = null;
    } else {
      b.held = false;
      b.brain = null;
      b.place(L.x, L.z, yawTo(L, S), null, "island");
      h.shown = true;
      const q = freeSpot(g, L.x + 1, L.z + 2.6, 0.4, { max: 3 });
      p.place(q.x, q.z, yawTo(q, S));
      g.muffin.mode = "follow";
      g.muffin.beside();
    }
    const near = () => ({ x: S.x - 1, y: S.y, z: S.z + 0.4 });
    yield* g.scene(
      function* () {
        g.mood.tune = { set: null, fade: 1 };
        g.mood.quietAmb = true;
        const cue = new Cue(g, "reunion");
        cam.cut([S.x + 2.2, S.y + 1.2, S.z + 3.2], [S.x - 1.2, S.y + 1.3, S.z + 0.2], 38);
        yield beat(g, 1.4);
        cam.close(h, { yaw: 0.35, dist: 1.0 });
        h.feel("surprised");
        h.lookAt(() => a.pos);
        yield beat(g, 1.0);
        yield* g.say("end_1", { mood: "surprised", loud: true });
        a.gesture("gasp");
        a.lookAt(() => h.pos);
        cam.close(a, { yaw: 0.3, dist: 1.0, height: 0 });
        yield beat(g, 0.9);
        yield* g.say("end_2", { mood: "surprised", loud: true });
        // Very slowly, as you walk up to something that might disappear
        a.release("sit");
        a.stopGestures();
        const w = near();
        const d = yawTo(w, L);
        const mid = { x: lerp(S.x, L.x, 0.42), z: lerp(S.z, L.z, 0.42) };
        cam.cut([mid.x + Math.sin(d + 1.35) * 12.5, S.y + 2.4, mid.z + Math.cos(d + 1.35) * 12.5], [mid.x, S.y + 2.1, mid.z], 40);
        g.sched.run(cam.move([mid.x + Math.sin(d + 1.35) * 10.5, S.y + 1.9, mid.z + Math.cos(d + 1.35) * 10.5], [lerp(mid.x, S.x, 0.5), S.y + 1.9, lerp(mid.z, S.z, 0.5)], { time: 5, fov: 40 }));
        const stand = { x: S.x + Math.sin(yawTo(S, L)) * 2.7, z: S.z + Math.cos(yawTo(S, L)) * 2.7 };
        b.go(stand.x, stand.z, { speed: 1.3, near: 0.3, timeout: g.fast ? 0.02 : 6 });
        yield beat(g, 2.6);
        h.facePoint(a.pos);
        a.facePoint(h.pos);
        cam.two(a, h, { side: 1, dist: 1.12, onto: 0.5 });
        yield* g.say("end_3", { mood: "sad", loud: true });
        cam.close(a, { yaw: 0.35, dist: 0.95 });
        a.feel("sad");
        yield* g.say("end_4", { mood: "cry", loud: true });
        cam.close(h, { yaw: -0.35, dist: 0.95 });
        yield* g.say("end_5", { mood: "love", loud: true });
        // And there it is
        cam.two(a, h, { side: -1, dist: 1.05, onto: 0.5 });
        a.gesture("hug", { hold: true });
        h.gesture("hug");
        a.feel("cry");
        yield beat(g, 1.1);
        g.audio.sfx("color_wave", { gain: 0.7 });
        g.fx.ring(a.pos, "#ffb48c", 4, 0.2, 1.6);
        g.fx.burst(a.pos, 70, { y: 1.3, tile: [TILE.splat, TILE.petal, TILE.star, TILE.heart], colors: ["#e8703c", "#f2b134", "#7aa65a", "#ff9fb8", "#ffffff"], size: 0.3, speed: 4.4, life: 1.8, add: 0.3 });
        yield* over(beat(g, 3.0), (t) => (a.colour = t), ease.inOut);
        a.feel("love");
        yield beat(g, 0.8);
        // The smallest one says what everybody sees: he looks up, and so does the camera
        const w0 = yawTo(S, p.pos),
          mq = { x: S.x + Math.sin(w0) * 1.5, z: S.z + Math.cos(w0) * 1.5 };
        g.muffin.place(mq.x, mq.z, yawTo(mq, S), null, "island");
        g.muffin.staged = a.pos;
        g.muffin.hop(4);
        a.release("hug");
        a.facePoint(mq);
        a.lookAt(g.muffin.actor.pos);
        const w1 = w0 + 0.95;
        cam.cut([mq.x + Math.sin(w1) * 1.75, S.y + 0.42, mq.z + Math.cos(w1) * 1.75], [lerp(mq.x, S.x, 0.5), S.y + 0.98, lerp(mq.z, S.z, 0.5)], 46);
        cam.film(2, 0.35);
        yield* g.say("end_6", { mood: "surprised", loud: true });
        a.lookAt(null);
        a.release("hug");
        a.facePoint(p.pos);
        p.yaw = yawTo(p.pos, a.pos);
        cam.close(a, { yaw: -0.3, dist: 0.95 });
        yield* g.say("end_7", { mood: "sad", gesture: "bow", loud: true });
        g.hero.gesture("hug");
        a.feel("happy");
        a.gesture("wave");
        g.fx.hearts(a.pos, 6, 1.5);
        cam.two(g.hero, a, { side: 1, dist: 1.2, onto: 0.5 });
        yield beat(g, 1.4);
        this.face(0.25, 1, 4);
        T?.feel("love");
        yield beat(g, 1.8);
        cue.s.stop(2.5);
      }.call(this),
    );
    a.colour = 1;
    a.stopGestures();
    a.lookAt(null);
    h.lookAt(null);
  }

  // --- 8. Cocoa, and good night -----------------------------------------------------------------------------------------------
  *goodnight() {
    const g = this.game,
      st = this.story,
      home = st.home,
      c = home.cellar,
      p = g.player,
      cam = g.cam,
      H = this.hill,
      T = this.giant?.actor,
      M = home.mormor,
      m = M.actor,
      G2 = st.graa,
      a = G2.actor;
    // He lies down again, very carefully, because of the house
    yield* g.scene(
      function* () {
        g.mood.tune = { set: "title", fade: 2 };
        g.mood.quietAmb = false;
        g.mood.hour = 19.4;
        g.mood.rate = 1.2;
        cam.cut([124, 30, 74], [8, 32, 0], 44);
        g.sched.run(cam.move([112, 20, 70], [8, 22, 0], { time: beat(g, 7), fov: 42 }));
        T?.feel("sleepy");
        if (T) g.sched.run(over(beat(g, 5), (t) => (T.awake = 1 - 0.8 * t)));
        g.audio.sfx("giant_groan", { gain: 0.7 });
        yield* over(beat(g, 6.4), (t) => {
          H.rise = FULL * (1 - t);
          H.quake = 0.5 * Math.sin(t * Math.PI);
        }, ease.inOut);
        g.cam.shake(0.3);
        H.end();
      }.call(this),
      { skip: false },
    );
    H.end();
    const centre = c.spot("centre"),
      at = (x, y, z) => v3(centre.x + x, centre.y + y, centre.z + z),
      GP = at(-1.8, 0, 2.7),
      MP = at(-0.45, 0, 2.95),
      eye = at(-1.15, 1.34, -0.1), // from the middle of the circle one sees both their faces
      open = (from, to) => yawTo(from, to) + wrapAngle(yawTo(from, eye) - yawTo(from, to)) * 0.42;
    let cups = [];
    yield* g.enter("cellar", { x: centre.x + 0.95, z: centre.z + 2.2, y: centre.y }, {
      yaw: yawTo(at(0.95, 0, 2.2), GP),
      before: () => {
        this.round(centre);
        M.place(MP.x, MP.z, open(MP, GP), centre.y, "cellar");
        G2.held = false;
        G2.always = false;
        G2.place(GP.x, GP.z, open(GP, MP), centre.y, "cellar");
        a.shown = true;
        G2.wasNear = undefined;
        a.colour = 1;
        cups = [m, a, g.hero].map((who) => this.cocoa(who));
      },
    });
    yield* g.scene(
      function* () {
        g.mood.tune = { set: "cellar", gains: Object.fromEntries(["cellar_base", ...ORDER.map((o) => `cellar_${o}`)].map((k) => [k, 0.7])) };
        const wide = [at(6.8, 4.3, 6.2), at(-0.2, 1.4, 0.2)];
        cam.cut(...wide, 46);
        g.sched.run(cam.move(at(5.6, 3.8, 6.9), at(-0.3, 1.3, 0.5), { time: 9, fov: 45 }));
        yield* g.say("end_8", { mood: "joy", gesture: "wave" });
        g.fx.confetti(v3(centre.x, centre.y, centre.z), 60, 3, 6);
        for (const id of ORDER) this.cast[id]?.actor.gesture("cheer");
        yield beat(g, 0.8);
        const f = eye.clone().lerp(GP, 0.16);
        cam.cut([f.x, centre.y + 1.62, f.z], [GP.x + 0.12, centre.y + 1.56, GP.z], 34);
        cam.film(2.4, 0.7);
        a.lookAt(m.pos);
        m.gesture("carry", { hold: true });
        yield* g.say("end_9", { mood: "happy" });
        cam.cut(eye, at(-1.12, 1.02, 2.8), 44);
        cam.film(3, 0.55);
        m.lookAt(a.pos);
        yield* g.say("end_10", { mood: "joy" });
        // Now who could have dropped all those crumbs?
        const f2 = g.muffin.actor;
        cam.close(f2, { yaw: 0.25, dist: 1.5 });
        f2.feel("surprised");
        for (let i = 0; i < 16; i++) g.fx.add({ x: f2.pos.x + (Math.random() - 0.5) * 0.3, y: f2.pos.y + 0.45 + Math.random() * 0.2, z: f2.pos.z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random(), vz: (Math.random() - 0.5) * 0.8, g: 6, life: 1.1, size: 0.09, tile: TILE.crumb, color: pick(["#e0a868", "#ff9fc4", "#c98548"]), add: 0, spin: 5, delay: i * 0.05 });
        g.audio.sfx("muffin_munch", { gain: 0.7 });
        yield beat(g, 1.3);
        cam.cut(...wide, 46);
        for (const id of ORDER) this.cast[id]?.actor.feel("joy"), this.cast[id]?.actor.gesture("laugh");
        m.gesture("laugh");
        g.audio.sfx("muffin_chirp_2", { gain: 0.8 });
        g.audio.sfx(["mos_giggle_1", "mos_giggle_2", "mos_giggle_3"], { gain: 0.6, delay: 0.25 });
        yield beat(g, 1.6);
      }.call(this),
    );
    // Night over the hill
    yield* g.iris(false, 0.8);
    for (const drop of cups) drop();
    for (const id of ORDER) this.cast[id]?.actor.feel("happy");
    g.setSpace("island");
    g.mood.hour = 22.4;
    g.mood.snapLight = true;
    p.place(home.outside.x, home.outside.z, 0);
    for (const id of ORDER.slice(1)) {
      const b = this.cast[id];
      if (b) b.always = false;
    }
    home.lives = home.lives ?? {};
    M.always = false;
    M.at(home.shop.spot("mormor"), undefined);
    M.space = "shop";
    G2.space = "none";
    g.muffin.mode = "follow";
    g.muffin.beside();
    yield* g.scene(
      function* () {
        g.hero.shown = false;
        g.muffin.actor.shown = false;
        g.mood.tune = { set: "title", fade: 2 };
        cam.cut([26, 31, 38], [0, 25.6, -2], 40);
        g.sched.run(cam.move([40, 27, 34], [2, 24.5, -2], { time: 9, fov: 40 }));
        yield* g.iris(true, 0.9);
        g.audio.sfx("snore_in", { gain: 0.8 });
        yield beat(g, 1.6);
        yield* g.say("end_11", { loud: true, actor: null });
        g.audio.sfx("snore_out", { gain: 0.9 });
        for (let i = 0; i < 4; i++) g.fx.add({ x: 34 + i, y: 20 + i * 2, z: 6, vy: 1.2, vx: 0.6, sway: 1, life: 4, size: 2.4, tile: TILE.zed, color: "#dfe6ff", add: 0.4, delay: i * 0.7 });
        yield beat(g, 1.4);
        yield* all(g.say("end_12", { actor: null }), cam.fly([[[40, 27, 34], [2, 24.5, -2]], [[80, 60, 150], [0, 14, 0]], [[20, 120, 260], [0, 4, 0]]], { time: beat(g, 13), fov: 42 }));
        yield beat(g, 0.4);
        yield* g.say("end_13", { actor: null });
        yield beat(g, 0.6);
      }.call(this),
    );
    g.hero.shown = true;
    g.muffin.actor.shown = true;
    void yawTo;
  }

  /** A steaming cup between two hands. */
  cocoa(who) {
    const g = this.game,
      cup = item("teacup", 1.5),
      l = v3(),
      r = v3();
    g.root.add(cup);
    who.gesture("carry", { hold: true });
    let puff = Math.random();
    const p = g.prop({
      update: (dt) => {
        const j = who.j;
        if (!j.handL || !j.handR) return;
        l.setFromMatrixPosition(j.handL.matrixWorld);
        r.setFromMatrixPosition(j.handR.matrixWorld);
        cup.position.lerpVectors(l, r, 0.5);
        cup.position.y += 0.03;
        cup.position.x += Math.sin(who.yaw) * 0.05;
        cup.position.z += Math.cos(who.yaw) * 0.05;
        cup.visible = who.shown;
        if ((puff -= dt) < 0) {
          puff = 0.35 + Math.random() * 0.4;
          g.fx.add({ x: cup.position.x, y: cup.position.y + 0.07, z: cup.position.z, vy: 0.22, sway: 0.12, life: 1.5, size: 0.1, grow: 1.6, tile: TILE.puff, color: "#fff4e6", a: 0.35, add: 0.1 });
        }
      },
    });
    return () => {
      g.props.delete(p);
      cup.removeFromParent();
      who.release("carry");
    };
  }

  // --- 9. The song ----------------------------------------------------------------------------------------------------------------
  *credits() {
    const g = this.game,
      cam = g.cam,
      p = g.player;
    yield* g.scene(
      function* () {
        g.hero.shown = false;
        g.muffin.actor.shown = false;
        g.mood.tune = { set: null, fade: 0.8 };
        const cue = new Cue(g, "credits"),
          k = cue.s.markers,
          v1 = k.verse1 ?? 5.55,
          v2 = k.verse2 ?? 27.37,
          v3t = k.verse3 ?? 60.1;
        g.mood.hour = 6.6;
        g.mood.rate = 0.5;
        g.ui.credits(true);
        const flights = [
          [[[-10, 62, 190], [0, 16, 0]], [[-150, 54, 130], [-90, 8, 30]], [[-190, 30, 40], [-120, 10, 26]]],
          [[[-70, 14, 140], [-30, 5, 92]], [[20, 20, 170], [64, 10, 124]], [[96, 13, 158], [98, 6, 118]]],
          [[[150, 14, 60], [186, 3, 20]], [[214, 9, -4], [190, 6, -44]], [[160, 24, -110], [118, 3, -96]]],
          [[[40, 46, -150], [-60, 44, -110]], [[-60, 72, -60], [-104, 56, -124]], [[-150, 84, -110], [-104, 58, -128]]],
          [[[30, 22, -120], [10, 12, -172]], [[56, 36, -60], [0, 24, 0]], [[60, 34, 40], [0, 26, 0]]],
        ];
        g.sched.run(
          (function* () {
            for (let i = 0; g.cutscene; i = (i + 1) % flights.length) yield* cam.fly(flights[i], { time: beat(g, 17), fov: 46, easing: (t) => t });
          })(),
        );
        const V = VERSES,
          B = (3 * 60) / 132;
        const line = function* (list, t0) {
          for (const [bar, n, text, c] of list) {
            yield* cue.at(t0 + bar * B - 0.1);
            g.ui.lyric(text, c, n * B);
          }
        };
        yield* race(
          (function* () {
            yield* line(V[0], v1);
            yield* line(V[1], v2);
            yield* line(V[0], v3t);
            yield* cue.at((cue.s.duration || 105) - 6);
          })(),
          (function* () {
            // Only somebody who has heard it before is in a hurry
            yield () => g.fast || g.rush > 1;
          })(),
        );
        g.ui.lyric(null);
        yield* g.fade(1, beat(g, 1.6));
        g.ui.credits(false);
        cue.s.stop(1);
      }.call(this),
    );
    g.ui.credits(false);
    g.ui.lyric(null);
    g.hero.shown = true;
    g.muffin.actor.shown = true;
    g.mood.hour = null;
    g.mood.snapLight = true;
    g.mood.tune = null;
    const o = this.story.home.outside;
    p.place(o.x, o.z, 0);
    g.muffin.beside();
    g.cam.behind(0);
    g.cam.release(0);
    g.cam.snap();
    yield* g.fade(0, 1.2);
  }
}
/** Farvesangen: bar, length in bars, words, colour of the one who owns the line. */
export const VERSES = [
  [
    [0, 2, "Rød som et æble,", "#ff7a6b"],
    [2, 2, "blå som en sø,", "#6fc8f0"],
    [4, 4, "grøn som en skov på en lille ø,", "#9fdc6a"],
    [8, 4, "gul som en sol, der står op igen –", "#ffd84a"],
    [12, 4, "farverne kommer, når jeg får en ven.", "#ffb3d4"],
  ],
  [
    [0, 4, "Hvid som den sne, der falder så blød,", "#eaf5ff"],
    [4, 4, "sjov som en gulerod, rund som et brød,", "#ffb066"],
    [8, 4, "lilla som natten, hvor stjerner bor –", "#c2a6ff"],
    [12, 4, "verden er større, end nogen tror.", "#ffe9a8"],
  ],
];
export function firework(g, at, size = 1.4) {
  const c = g.fx.next().clone?.() ?? g.fx.next(),
    c2 = g.fx.next();
  g.audio.sfx(pick(["firework_burst_1", "firework_burst_2", "firework_burst_3"]), { pos: null, gain: 0.35, delay: 0.1 });
  const heart = Math.random() < 0.25,
    n = 64;
  for (let i = 0; i < n; i++) {
    let x, y, z;
    if (heart) {
      const t = (i / n) * TAU;
      x = 0.062 * 16 * Math.sin(t) ** 3;
      y = 0.062 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      z = 0;
    } else {
      const u = Math.random() * 2 - 1,
        a = Math.random() * TAU,
        s = Math.sqrt(1 - u * u);
      x = Math.cos(a) * s;
      y = u;
      z = Math.sin(a) * s;
    }
    const v = (heart ? 13 : 11 + Math.random() * 3) * size,
      k = i % 3 ? c : c2;
    g.fx.add({ x: at.x, y: at.y, z: at.z, vx: x * v, vy: y * v, vz: z * v, drag: 1.5, g: 1.6, life: 1.9 + Math.random() * 0.7, size: 0.9 * size, tile: i % 4 ? TILE.spark : TILE.star, r: k.r, gg: k.g, b: k.b, add: 1, twinkle: 7, out: 0.9 });
  }
}

/** The world's largest vacuum cleaner. Works (as an idea) even before its model is there. */
class Machine {
  constructor(g, prop) {
    this.g = g;
    this.p = prop;
    this.x = P.factory.x;
    this.z = P.factory.z;
    this.y = 0;
    this.spin = 0;
    this.stand = 0;
    this.suck = 0;
    this.strain = 0;
    this.bag = 0;
  }
  show() {
    if (this.ticking) return;
    this.ticking = this.g.prop({ update: (dt) => this.update(dt) });
  }
  go(x, z) {
    this.show();
    this.x = x;
    this.z = z;
  }
  update(dt) {
    const p = this.p;
    this.bag = damp(this.bag, this.suck > 0.5 ? 1 : this.bag, 0.25, dt);
    if (!p || this.gone) return;
    p.root.position.set(this.x, this.y, this.z);
    p.root.rotation.set(0, this.yaw ?? -EAST, -this.spin);
    if ("stand" in p) p.stand = this.stand;
    if ("suck" in p) p.suck = this.suck;
    if ("bag" in p) p.bag = this.bag;
    if ("strain" in p) p.strain = this.strain;
    p.dirty();
  }
  nozzle() {
    const q = this.p?.spot?.("nozzle");
    return q ?? v3(this.x - 20, 22, this.z);
  }
  cabin() {
    const q = this.p?.spot?.("cabin");
    return q ? { x: q.x, y: q.y, z: q.z, yaw: q.yaw ?? -EAST } : { x: this.x - 9, y: 34, z: this.z, yaw: -EAST };
  }
  burst() {
    this.p?.burst?.();
  }
  /** Out at sea again, a bit crooked, with flowers on. */
  broken() {
    if (this.gone) return;
    this.gone = true;
    if (this.ticking) this.g.props.delete(this.ticking);
    this.ticking = null;
    const p = this.p;
    if (!p) return;
    if ("suck" in p) p.suck = 0;
    if ("stand" in p) p.stand = 0;
    p.root.position.set(P.factory.x, 0, P.factory.z);
    p.root.rotation.set(0, -EAST, 0);
    p.happy !== undefined && (p.happy = 1);
    p.dirty();
  }
}
export { clamp, until, atWord, flat };
