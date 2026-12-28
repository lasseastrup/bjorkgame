// The house over the pet shop. A flight of stairs in the shop leads up to it: kitchen, living room and bathroom, and under the
// roof Mormor's bedroom and a room of one's own. In here the child decides what time it is: there is a tall clock to turn.
import { CatmullRomCurve3 } from "three";
import { Room } from "../world/rooms.js";
import { HouseRoom, ROOMS } from "../world/houseroom.js";
import { Stairs } from "./stairs.js";
import { Stage } from "./stage.js";
import { NameSign } from "../world/namesign.js";
import { Kitchen } from "./kitchen.js";
import { Bathroom } from "./bathroom.js";
import { Living } from "./living.js";
import { Loft } from "./loft.js";
import { FRIENDS } from "../core/save.js";
import { beat, until, over, all, v3, yawTo, clamp, damp, lerp, ease, pick, TILE } from "./kit.js";

/** When it is evening and when it is morning in the house. */
const NIGHT = 22.4,
  MORNING = 9.6;
/** The colour of one's own wall is the favourite colour one has told Mormor (see answers.js, sp_farve); the third answer is "all of them". */
const WALL = ["#d8564c", "#3f8fd6", "#8f7fdc"];
/** Things one can bounce on: middle and half size, how high, and which cushion of the sofa gives way. */
const BOUNCY = [
  { x: -0.17, z: -0.38, hx: 0.3, hz: 0.36, pad: 0 },
  { x: 0.36, z: -0.38, hx: 0.24, hz: 0.36, pad: 1 },
  { x: 0.9, z: -0.38, hx: 0.3, hz: 0.36, pad: 2 },
  { x: -5.56, z: -0.74, hx: 1, hz: 0.58, up: true },
];

export class House {
  constructor(story) {
    this.story = story;
    this.g = this.game = story.game;
    this.hops = 0;
  }
  get home() {
    return this.story.home;
  }
  get mormor() {
    return this.home.mormor;
  }
  get hour() {
    return this.g.mood.hour ?? this.g.world.sky.hour;
  }
  get night() {
    return this.hour >= 20.4 || this.hour < 5.6;
  }
  /** May one go up there now? */
  get open() {
    return this.g.did("brush") && !this.story.locked;
  }
  async load() {
    const g = this.g,
      room = await Room.load("house", g.engine, g.base, HouseRoom);
    this.room = g.addRoom("house", room);
    this.stairs = new Stairs(g);
    this.stage = new Stage(this);
    this.sign = new NameSign(room);
    const o = room.origin;
    this.slide = new CatmullRomCurve3(room.meta.slide.map(([x, y, z]) => v3(o.x + x, o.y + y, o.z + z)));
    this.acts();
    this.kitchen = new Kitchen(this);
    this.bathroom = new Bathroom(this);
    this.lounge = new Living(this);
    this.loft = new Loft(this);
    g.on("space", (id) => this.entered(id));
    g.on("land", (force) => this.landed(force));
    g.prop({ update: (dt, time) => this.present(dt, time) });
  }
  /** A place in the house, seen from the middle of the ground floor. */
  at(x, y, z) {
    const o = this.room.origin;
    return v3(o.x + x, o.y + y, o.z + z);
  }
  // --- Up and down -----------------------------------------------------------------------------------------------------
  /** Every step of the world: the notes on the stairs, and whoever gets to the end of them is in another storey. */
  step(dt) {
    const g = this.g,
      p = g.player,
      shop = this.home.shop,
      here = g.space.id;
    this.stairs.step(dt);
    if (this.busy || g.cutscene || !p.free) return;
    if (here === "shop" && shop.stepAt(p.pos) >= 0) {
      const y = p.pos.y - shop.origin.y;
      if (!this.open) {
        if (y > 0.7) g.sched.run(this.notYet());
      } else if (y > 1.72 && p.vel.x > 0.05) g.sched.run(this.up());
    }
    if (here !== "house") return;
    const y = p.pos.y - this.room.origin.y;
    if (y < -1.1 && p.vel.x < -0.05) return void g.sched.run(this.down());
    this.living(dt);
  }
  /** While the story goes on down here, nobody runs off. */
  *notYet() {
    const g = this.g,
      p = g.player,
      f = this.home.shop.spot("stairFoot");
    this.busy = true;
    const free = p.lock();
    try {
      g.tell("hus_vent", { actor: this.mormor.actor, prio: 1 });
      const way = p.walkTo(f.x - 0.25, f.z, { speed: 2.6, near: 0.15 });
      yield* until(() => way.done, 3);
    } finally {
      p.auto = null;
      free();
      this.busy = false;
    }
  }
  /** From the shop to the living room. `walk`: from the foot of the stairs, all by itself. */
  *up(walk = false) {
    const g = this.g,
      p = g.player,
      shop = this.home.shop,
      room = this.room;
    if (this.busy) return;
    this.busy = true;
    const free = p.lock();
    try {
      const top = shop.spot("stairUp"),
        foot = shop.spot("stairFoot");
      if (walk && !g.fast) {
        const a = p.walkTo(foot.x - 0.1, foot.z, { speed: 2.8, near: 0.14 });
        yield* until(() => a.done, 2.5);
      }
      p.walkTo(top.x + 1.4, top.z, { speed: 3 });
      if (walk && !g.fast) yield* until(() => p.pos.y > top.y - 0.3, 4);
      const from = room.spot("from"),
        to = room.spot("arrive");
      let way = null;
      yield* g.enter("house", from, {
        yaw: Math.PI / 2,
        before: () => {
          // The first time we wait for them at the top of the stairs
          if (!g.did("hus_set")) g.cam.cut(this.at(2.12, 1.02, -1.32), this.at(0.1, 0.12, -2.12), g.cam.portrait ? 40 : 44);
          way = p.walkTo(to.x, to.z, { speed: 3, near: 0.12, face: 0.5 });
          if (g.muffin.on) g.muffin.place(from.x - 0.4, from.z, Math.PI / 2, room.heightAt(from.x - 0.4, from.z, from.y - 0.4), "house");
        },
      });
      yield* until(() => way.done, 2.5);
      if (!way.done) p.auto = null;
    } finally {
      free();
      this.busy = false;
    }
    if (g.space.id === "house" && !g.did("hus_set")) yield* this.welcome();
  }
  *down(walk = false) {
    const g = this.g,
      p = g.player,
      shop = this.home.shop,
      room = this.room;
    if (this.busy) return;
    this.busy = true;
    const free = p.lock();
    try {
      const from = room.spot("from"),
        top = shop.spot("stairUp"),
        foot = shop.spot("stairFoot"),
        out = shop.spot("stairs");
      if (walk && !g.fast) {
        const a = p.walkTo(room.origin.x + 1.12, from.z, { speed: 2.8, near: 0.12 });
        yield* until(() => a.done, 2);
        p.walkTo(from.x - 0.9, from.z, { speed: 3 });
        yield* until(() => p.pos.y < room.origin.y - 0.75, 3);
      } else p.walkTo(from.x - 0.9, from.z, { speed: 3 });
      let way = null;
      yield* g.enter("shop", top, {
        yaw: -Math.PI / 2,
        before: () => {
          way = p.walkTo(foot.x, foot.z, { speed: 3, near: 0.16 });
          if (g.muffin.on) g.muffin.place(top.x + 0.42, top.z, -Math.PI / 2, shop.heightAt(top.x + 0.42, top.z), "shop");
        },
      });
      yield* until(() => way.done, 3.5);
      way = p.walkTo(out.x, out.z + 0.2, { speed: 3, near: 0.2 });
      yield* until(() => way.done, 1.5);
      p.auto = null;
    } finally {
      free();
      this.busy = false;
    }
  }
  /** Into the house or out of it: Mormor is wherever the child is. Nobody has ever seen her on the stairs. */
  entered(id) {
    const g = this.g,
      M = this.mormor;
    if (id === "house") {
      this.visits = (this.visits ?? 0) + 1;
      this.dress();
      this.loft.pin();
      this.settle();
      return;
    }
    this.stopMusic();
    this.lounge?.finish(false);
    if (this.clockHeld && g.mood.hour === this.clockHeld) g.mood.hour = null;
    this.clockHeld = 0;
    if (M.space !== "house") return;
    const a = M.actor;
    a.tilt.set(0, 0, 0);
    a.offset?.set(0, 0, 0);
    a.lookAt(null);
    a.stopGestures();
    a.feel("neutral");
    M.held = false;
    M.space = "shop";
    M.at(this.home.shop.spot("mormor"));
    a.knitting = 1;
  }
  /** What the house looks like, by how far the story has come. */
  dress() {
    const g = this.g,
      r = this.room;
    r.awake = g.did("sneeze") ? 1 : clamp(0.25 + 0.13 * g.friendCount);
    r.want.snow = g.world.ground.winterAt(0, 4);
    r.uOut.uWet.value = g.weather?.now?.rain ?? 0;
    FRIENDS.forEach((id, i) => (r.gifts[i] = g.hasFriend(id) ? 1 : 0));
    const c = WALL[g.tally("sp_farve") - 1];
    if (c) r.colour(c);
    this.sign.write(g.state.name);
  }
  // --- Mormor ------------------------------------------------------------------------------------------------------------
  /** She is always here already: knitting by the fire in the daytime, and in bed at night. */
  settle() {
    const M = this.mormor,
      a = M.actor,
      r = this.room;
    M.stop();
    M.brain = null;
    a.stopGestures();
    a.lookAt(null);
    a.offset?.set(0, 0, 0);
    M.space = "house";
    this.asleep = this.night && !this.nap; // `nap`: she has fallen asleep in her rocking chair
    if (this.asleep) {
      const b = r.spot("bedM");
      M.held = true;
      M.place(b.x + 0.9, b.z, Math.PI / 2, b.y - 0.02, "house");
      a.knitting = 0;
      a.tilt.set(-Math.PI / 2 + 0.06, 0, 0);
      a.feel("asleep");
      r.sleeping = 1;
      return;
    }
    r.sleeping = 0;
    r.chatter = 0;
    M.held = false;
    a.tilt.set(0, 0, 0);
    const c = r.spot("rocker");
    M.place(c.x, c.z, c.yaw, c.y, "house");
    a.knitting = this.nap ? 0 : 1;
    a.feel(this.nap ? "asleep" : "happy");
  }
  /** Whoever sits in a rocking chair rocks. */
  present(dt, time) {
    if (this.g.space.id !== "house") return;
    const g = this.g,
      M = this.mormor,
      r = this.room;
    if (!this.asleep && M.space === "house" && !M.held && M.actor.sitNow > 0.5) M.actor.tilt.set(r.rocking ?? 0, 0, 0);
    r.uOut.uWet.value = damp(r.uOut.uWet.value, g.weather?.now?.rain ?? 0, 1.5, dt);
    if (this.asleep) this.snore(dt, time);
  }
  snore(dt) {
    const g = this.g,
      M = this.mormor,
      near = g.player.pos.y > this.room.origin.y + 2 ? 1 : 0.35;
    this.snoreT = (this.snoreT ?? 0) + dt;
    if (this.snoreT < 2.5) return;
    this.snoreT = 0;
    this.inhale = !this.inhale;
    const at = this.room.spot("bedM");
    g.audio.sfx(this.inhale ? "snore_in" : "snore_out", { pos: at, gain: 0.5 * near, rate: 1.16 });
    if (!this.inhale) for (let i = 0; i < 2; i++) g.fx.add({ x: at.x + 0.1, y: at.y + 0.35 + i * 0.1, z: at.z, vx: 0.12, vy: 0.35 + i * 0.1, vz: 0.12, g: 0, life: 2, size: 0.14 + i * 0.05, tile: TILE.zed, color: "#cfe0ff", sway: 0.5 });
    // Her teeth stand in a glass by the bed, and they are not asleep
    this.room.chatter = !this.inhale && this.dist("teeth") < 2.2 ? 1 : 0;
    if (this.room.chatter) {
      g.audio.sfx("teeth", { pos: this.room.spot("teeth"), gain: 0.5 });
      if (!this.heardTeeth) (this.heardTeeth = true), g.tell("hus_ta_1");
    }
    if (M.space === "house" && Math.random() < 0.12 && this.dist("bedM") < 3) g.tell(pick(["hus_sn_1", "hus_sn_2"]), { actor: M.actor });
  }
  /** A friend from the cellar turns up in the house for a moment, as big or as small as the place allows. */
  visit(b, x, z, yaw, y = 0, size = 1) {
    const o = this.room.origin,
      a = b.actor;
    b.stop();
    b.brain = null;
    b.held = true;
    b.place(o.x + x, o.z + z, yaw, o.y + y, "house");
    a.shown = true;
    a.hide = a.lying = 0;
    a.scaleNow = size;
    return b;
  }
  /** How far the child is from a place in the house; a storey is far. */
  dist(name) {
    const s = this.room.spot(name),
      p = this.g.player.pos;
    return Math.hypot(s.x - p.x, s.z - p.z) + Math.abs(s.y - p.y) * 1.2;
  }
  // --- All the time ------------------------------------------------------------------------------------------------------
  living(dt) {
    const g = this.g,
      p = g.player,
      r = this.room,
      where = r.roomAt(p.pos);
    if (where !== this.where) {
      this.where = where;
      if (where === "mine" && !g.did("hus_mit")) g.sched.run(this.mine());
      if (where === "mormor" && this.asleep && !this.tiptoe) (this.tiptoe = true), g.tell("hus_sn_3");
    }
    if (this.boing) p.bounce(this.boing.v, this.boing), (this.boing = null);
    this.lounge.step(dt);
    // Tiptoes: whoever sleeps should not be woken
    if (this.asleep && where === "mormor") p.vel.x *= 1 - Math.min(1, dt * 3), (p.vel.z *= 1 - Math.min(1, dt * 3));
  }
  landed() {
    const g = this.g,
      p = g.player,
      r = this.room;
    if (g.space.id !== "house" || g.cutscene || !p.free) return;
    const o = r.origin,
      x = p.pos.x - o.x,
      y = p.pos.y - o.y,
      z = p.pos.z - o.z,
      b = BOUNCY.find((q) => Math.abs(x - q.x) < q.hx + 0.06 && Math.abs(z - q.z) < q.hz && y > (q.up ? r.meta.up + 0.3 : 0.3) && y < (q.up ? r.meta.up : 0) + 0.7);
    if (Math.hypot(x - 2.36, z + 0.16) < 0.36 && y > 0.3 && y < 0.6) r.rock(2.2), g.audio.sfx("door_creak", { pos: p.pos, gain: 0.3, rate: 1.5 });
    if (!b || (this.asleep && b.up)) return void (this.hops = 0);
    this.hops = g.time - (this.hopAt ?? -9) < 1.8 ? this.hops + 1 : 1;
    this.hopAt = g.time;
    if (b.pad !== undefined) r.spring(b.pad, 5 + this.hops);
    this.boing = { v: Math.min(6.9, 4.6 + this.hops * 0.55), sound: ["bounce_1", "bounce_2", "bounce_3"][this.hops % 3] };
    if (g.muffin.on && this.hops === 3) g.muffin.hop(5);
    if (this.hops % 6 === 0) {
      // … and that was too much for a cushion
      g.audio.sfx("fluff_1", { pos: p.pos });
      g.fx.burst(p.pos, 40, { y: 0.2, tile: TILE.feather, colors: ["#fffaf0", "#ffe9d0", "#ffffff"], size: 0.2, speed: 2.4, lift: 1.6, g: 0.9, life: 3.4, spread: 0.5, sway: 1, spin: 2 });
      g.hero.feel("joy");
      g.hero.gesture("cheer");
    }
  }
  // --- What one can do -----------------------------------------------------------------------------------------------------
  get free() {
    return this.open && !this.busy && !this.playing && !this.lounge?.on;
  }
  /** Something to do at a place in the house. */
  add(name, o) {
    this.g.act({ space: "house", pos: typeof name === "string" ? this.room.spot(name) : name, r: 0.95, h: 0.7, ...o, when: () => this.free && (o.when?.() ?? true) });
  }
  acts() {
    const g = this.g,
      s = this.home.shop,
      r = this.room,
      add = (name, o) => this.add(name, o);
    g.act({ space: "shop", pos: s.spot("stairs"), r: 1.05, icon: "up", label: "Op", when: () => this.open && !this.busy, run: () => this.up(true) });
    add("arrive", { r: 0.8, icon: "down", label: "Ned", run: () => this.down(true) });
    g.act({
      space: "house", pos: () => this.mormor.pos, r: 1.35, h: 0.6, icon: "talk", label: "Mormor", when: () => this.free && !this.asleep && !g.talking,
      run: () => this.home.chat(),
    });
    add(this.at(-1.72, r.meta.up, -0.98), { r: 0.85, icon: "clock", label: "Uret", run: () => this.turnClock() });
    add("ladder", { icon: "up", label: "Op", when: () => g.player.pos.y < r.origin.y + 3.6, run: () => this.climb() });
    add("slideTop", { r: 0.75, icon: "slide", label: "Rutsj!", when: () => g.player.pos.y > r.origin.y + 3.9, run: () => this.whee() });
    add("starlamp", { r: 0.7, icon: "star", label: "Stjerner", run: () => this.stars() });
  }
  // --- The first time --------------------------------------------------------------------------------------------------------
  /** A house with the front taken off, dark at first; then one lamp after the other is lit. */
  *welcome() {
    const g = this.g,
      r = this.room,
      { cam, player: p, muffin: m } = g,
      M = this.mormor,
      her = M.actor,
      at = (x, y, z) => this.at(x, y, z).toArray(),
      cut = (a, b, fov, k = 1.4) => cam.cut(cam.back(at(...a), at(...b), k), at(...b), fov),
      glide = (a, b, time, fov, k = 1.4) => g.sched.run(cam.move(cam.back(at(...a), at(...b), k), at(...b), { time: beat(g, time), fov })),
      on = r.on;
    yield* g.scene(
      function* () {
        for (const k of ROOMS) on[k] = 0;
        on.living = 1;
        r.lamp = 0.8;
        g.hero.feel("surprised");
        g.hero.lookAt(this.at(0.4, 2.2, 4));
        m.actor.feel("surprised");
        m.actor.lookAt(this.at(0.4, 2.2, 4));
        cut([2.2, 0.98, -1.2], [1.12, 0.66, -1.8], 44, 1.15);
        glide([2.1, 1.0, -1.16], [1.1, 0.66, -1.8], 2, 42, 1.15);
        g.hero.gesture("gasp");
        yield beat(g, 1.5);
        m.actor.lookAt(null);
        // Back, and back, until the whole house is in the picture
        cut([0.9, 1.7, 5.4], [0.5, 1.4, 0], 44);
        glide([0.0, 2.9, 15.4], [0, 2.3, 0], 5.2, 42, 2.1);
        for (const k of ["kitchen", "bath", "landing", "mormor", "mine"]) {
          yield beat(g, 0.62);
          on[k] = 1;
          g.audio.sfx("lantern", { gain: 0.8, rate: 1.2 });
        }
        g.audio.sting("sting_wave", { duck: 0.5 });
        yield* g.say("hus_1", { mood: "joy", actor: m.actor, far: true });
        yield beat(g, 0.7);
        // Somebody is here before us
        p.place(this.at(1.42, 0, 0).x, r.origin.z + 0.52, yawTo(this.at(1.42, 0, 0.52), M.pos), r.origin.y);
        m.place(this.at(0.95, 0, 0).x, r.origin.z + 0.9, 1.2, r.origin.y, "house");
        m.mode = "stay";
        g.hero.lookAt(() => her.pos);
        her.lookAt(() => p.pos);
        cam.two(g.hero, her, { side: 1, dist: 1.15, onto: 0.5 });
        yield* g.say("hus_2", { mood: "surprised" });
        her.knitting = 0;
        yield* g.say("hus_3", { actor: her, mood: "sly" });
        her.lookAt(null);
        // From room to room
        cut([-3.6, 1.6, 4.4], [-4.4, 1.05, -0.8], 40);
        glide([-4.7, 1.45, 3.5], [-4.5, 1.05, -0.9], 3.2, 40);
        yield* all(g.say("hus_4", { actor: her, far: true }), beat(g, 2.4));
        cut([-1.0, 1.5, 4.4], [0.3, 0.8, -0.5], 40);
        glide([0.6, 1.3, 3.4], [0.4, 0.7, -0.5], 3.4, 40);
        m.held = true;
        g.sched.run(this.bouncing(m, beat(g, 3.4)));
        yield* all(g.say("hus_5", { actor: her, far: true }), beat(g, 2.6));
        cut([4.2, 1.7, 4.2], [5.0, 0.85, -0.9], 40);
        glide([5.2, 1.4, 3.2], [5.0, 0.8, -0.9], 3.4, 40);
        const tub = this.at(5.2, 0.55, -0.1);
        g.sched.run((function* () {
          yield beat(g, 1.3);
          g.audio.sfx("boble_blub_2", { pos: tub });
          for (let i = 0; i < 7; i++) g.fx.add({ x: tub.x + (Math.random() - 0.5) * 0.5, y: tub.y, z: tub.z, vx: 0, vy: 0.5 + Math.random() * 0.4, vz: 0, g: -0.1, life: 2.2, size: 0.1 + Math.random() * 0.12, tile: TILE.bubble, sway: 0.4 }), yield beat(g, 0.12);
        })());
        yield* all(g.say("hus_6", { actor: her, far: true }), beat(g, 2.4));
        const F = r.meta.up;
        cut([-4.0, F + 1.7, 4.6], [-4.6, F + 1.0, -0.7], 42);
        glide([-4.8, F + 1.5, 3.6], [-4.7, F + 0.9, -0.7], 4.6, 42);
        yield* g.say("hus_7", { actor: her, far: true });
        yield* g.say("hus_8", { actor: m.actor, far: true });
        // The last one, in the dark
        on.mine = 0;
        on.landing = 0.3;
        r.want.star = 0;
        cut([3.0, F + 1.5, 4.6], [4.3, F + 1.35, -0.7], 46);
        glide([4.4, F + 1.45, 3.9], [4.4, F + 1.4, -0.8], 6.4, 47);
        yield* g.say("hus_9", { actor: her, far: true });
        r.want.star = 1;
        g.audio.sting("sting_seen", { duck: 0.5 });
        yield beat(g, 1.5);
        on.mine = on.landing = 1;
        g.audio.sfx("lantern", { gain: 0.9 });
        yield beat(g, 0.7);
        p.place(this.at(3.3, 0, 0).x, r.origin.z + 0.75, 0.2, r.origin.y + F);
        m.place(this.at(3.95, 0, 0).x, r.origin.z + 0.85, -0.2, r.origin.y + F, "house");
        m.held = false;
        g.hero.lookAt(null);
        g.hero.gesture("cheer");
        cut([3.5, F + 0.95, 2.95], [3.55, F + 0.72, 0.6], 40);
        glide([3.6, F + 1.0, 3.5], [3.7, F + 0.95, 0.4], 3, 42);
        m.cheer();
        yield* g.say("hus_10", { mood: "joy" });
        yield beat(g, 0.5);
      }.call(this),
    );
    for (const k of ROOMS) on[k] = 1;
    r.lamp = null;
    r.want.star = 0;
    m.held = false;
    m.mode = "follow";
    g.hero.lookAt(null);
    her.lookAt(null);
    this.settle();
    // Now it is her own: she stands in it
    p.place(this.at(3.3, 0, 0).x, r.origin.z + 0.75, 0.2, r.origin.y + r.meta.up);
    m.place(this.at(3.95, 0, 0).x, r.origin.z + 0.85, -0.2, r.origin.y + r.meta.up, "house");
    g.mark("hus_set");
    g.mark("hus_mit");
    this.where = "mine";
    g.stardust(this.at(3.3, r.meta.up + 1.2, 1.0), 0.3, 16);
  }
  /** Muffin tries the sofa. */
  *bouncing(m, seconds) {
    const seats = [-0.17, 0.36, 0.9],
      r = this.room;
    let t = 0,
      k = 0;
    yield (dt) => {
      const old = t;
      t += dt;
      const T = 0.52,
        i = Math.floor(t / T),
        f = (t % T) / T;
      if (i !== Math.floor(old / T) || old === 0) r.spring(i % 3, 7), this.g.audio.sfx("bounce_1", { pos: m.pos, gain: 0.5, rate: 1.2 }), (k = i);
      m.pos.copy(this.at(lerp(seats[k % 3], seats[(k + 1) % 3], f), 0.44 + Math.sin(Math.PI * f) * 0.62, -0.32));
      m.actor.yaw = 0.2 * Math.sin(t * 6);
      return t >= seconds;
    };
  }
  /** For somebody who has seen the house, but not been up here yet. */
  *mine() {
    this.g.mark("hus_mit");
    this.room.want.star = 1;
    yield 2.5;
    this.room.want.star = 0;
  }
  // --- The tall clock on the landing ---------------------------------------------------------------------------------------------
  /** Turn the hands, and the sun has to follow. */
  *turnClock() {
    const g = this.g,
      p = g.player,
      r = this.room,
      F = r.meta.up,
      m = g.muffin,
      to = this.night ? MORNING : NIGHT;
    this.playing = true;
    const free = p.lock();
    try {
      yield* g.scene(
        function* () {
          p.place(this.at(-1.52, 0, 0).x, r.origin.z - 0.72, Math.PI + 0.35, r.origin.y + F);
          g.hero.lookAt(this.at(-1.82, F + 1.6, -1.4));
          if (m.on) m.stay(this.at(-0.75, 0, 0).x, r.origin.z - 0.45, this.at(-0.3, F, -2.4));
          g.cam.cut(g.cam.back(this.at(0.55, F + 1.5, 2.3).toArray(), this.at(-0.85, F + 1.35, -1.8).toArray(), 1.5), this.at(-0.85, F + 1.35, -1.8), 42);
          g.hero.hand("R", () => this.at(-1.83, F + 1.18, -1.3));
          yield beat(g, 0.5);
          yield* this.pass(to, beat(g, 3.4), true);
          g.hero.hand("R", null);
          g.audio.sfx("bell", { gain: 0.6, rate: 0.6, pos: this.at(-1.8, F + 1.4, -1.5) });
          if (to === NIGHT) {
            g.hero.feel("happy");
            if (m.on) m.actor.feel("sleepy");
            yield* g.say(this.saidNight ? "hus_ur_3" : "hus_ur_1", { actor: this.saidNight && m.on ? m.actor : undefined });
            this.saidNight = true;
          } else {
            if (m.on) m.cheer();
            yield* g.say("hus_ur_2", { mood: "joy" });
          }
        }.call(this),
        { frame: false },
      );
    } finally {
      g.hero.hand("R", null);
      g.hero.lookAt(null);
      if (m.on) m.mode = "follow";
      free();
      this.playing = false;
      this.setHour(to);
      this.settle();
    }
  }
  setHour(h) {
    this.g.mood.hour = this.clockHeld = h;
    this.g.mood.snapLight = true;
    this.g.mood.rate = 0.35;
  }
  /** The hours go by while one looks. */
  *pass(to, seconds, tick = false) {
    const g = this.g,
      from = this.hour,
      way = (((to - from) % 24) + 24) % 24;
    let last = 0;
    yield* over(
      seconds,
      (t) => {
        this.setHour((from + way * t) % 24);
        const k = Math.floor(t * 22);
        if (tick && k !== last) g.audio.sfx(k % 2 ? "clock_tick" : "clock_tock", { gain: 0.6, rate: 1 + 0.4 * Math.sin(Math.PI * t) }), (last = k);
        if (this.asleep !== this.night) this.settle();
      },
      ease.inOut,
    );
  }
  // --- My own room -----------------------------------------------------------------------------------------------------------------
  stars() {
    const g = this.g,
      r = this.room,
      on = r.want.star < 0.5;
    r.want.star = on ? 1 : 0;
    r.on.mine = on ? 0 : 1;
    g.audio.sfx(on ? "stardust_5" : "ui_tap", { pos: r.spot("star") });
    g.audio.sfx("lantern", { gain: 0.6, pos: r.spot("star") });
    if (on && !g.did("hus_stjerner")) g.mark("hus_stjerner"), g.tell("hus_st_1");
  }
  /** Up the ladder, hand over hand. */
  *climb() {
    const g = this.g,
      p = g.player,
      r = this.room,
      a = r.spot("ladder"),
      b = r.spot("ladderTop"),
      foot = v3(a.x, a.y, r.origin.z + 0.62);
    this.playing = true;
    const free = p.lock();
    try {
      const way = p.walkTo(foot.x, foot.z, { speed: 2.6, near: 0.2, face: Math.PI });
      yield* until(() => way.done || Math.hypot(p.pos.x - foot.x, p.pos.z - foot.z) < 0.24, 1.2);
      p.auto = null;
      p.aloft = true;
      const from = p.pos.clone(),
        high = v3(b.x, b.y + 0.02, r.origin.z + 0.5);
      let n = 0;
      yield* over(beat(g, 1.05), (t) => {
        p.pos.lerpVectors(from, high, t);
        p.pos.y = lerp(from.y, high.y, t) + 0.03 * Math.abs(Math.sin(t * Math.PI * 4));
        p.yaw = p.actor.yaw = Math.PI;
        const k = Math.floor(t * 4);
        if (k !== n) (n = k), g.audio.sfx(["step_wood_1", "step_wood_2", "step_wood_3"][k % 3], { pos: p.pos, rate: 1 + k * 0.08 });
        const up = (s) => () => v3(p.pos.x + s * 0.11, p.pos.y + 0.62 + 0.09 * Math.sin(t * Math.PI * 4 + (s > 0 ? 0 : Math.PI)), r.origin.z + 0.4);
        g.hero.hand("L", up(-1)).hand("R", up(1));
      });
      g.hero.hand("L", null).hand("R", null);
      const top = p.pos.clone(),
        inn = v3(b.x, b.y, b.z);
      yield* over(beat(g, 0.32), (t) => {
        p.pos.lerpVectors(top, inn, t);
        p.pos.y += Math.sin(Math.PI * t) * 0.34;
      });
      p.place(b.x, b.z, Math.PI, b.y);
      g.audio.sfx("land_soft_1", { pos: p.pos });
      if (g.muffin.on) g.muffin.place(b.x + 0.42, b.z, -0.6, b.y, "house");
    } finally {
      g.hero.hand("L", null).hand("R", null);
      p.aloft = false;
      free();
      this.playing = false;
    }
  }
  *whee() {
    const g = this.g,
      p = g.player,
      r = this.room,
      loop = g.audio.sfx("slide_loop", { loop: true, gain: 0.6 });
    this.playing = true;
    let done = false;
    const free = p.lock();
    try {
      const s = r.spot("slideTop");
      p.place(s.x, s.z, -Math.PI / 2, s.y);
      g.hero.gesture("sit", { hold: true });
      g.hero.feel("joy");
      if (!g.fast) {
        // Seen from the foot of the slide: here somebody comes
        const F = r.meta.up,
          a = this.at(1.95, F + 0.95, 1.55).toArray(),
          b = this.at(3.85, F + 0.95, -0.24).toArray();
        g.cam.cut(g.cam.back(a, b, 1.3), b, 46);
      }
      p.rail = { curve: this.slide, speed: 3.4, onDone: () => (done = true) };
      yield* until(() => done, 4);
    } finally {
      p.rail = null;
      loop.stop(0.2);
      g.hero.stopGestures();
      free();
      this.playing = false;
    }
    g.cam.release(0.9);
    p.vel.y = 2.4;
    p.vel.x = -2.2;
    p.grounded = false;
    g.fx.puff(p.pos, { color: "#ffe9c0", n: 6, size: 0.24 });
    g.audio.sfx("land_soft_2", { pos: p.pos });
    g.hero.feel("neutral");
    if (g.muffin.on) g.muffin.beside();
  }
  // --- The gramophone (see music.js in here later) ------------------------------------------------------------------------------------
  stopMusic() {
    if (!this.tune) return;
    this.tune = null;
    this.room.want.record = 0;
    if (this.g.mood.tune?.house) this.g.mood.tune = null;
  }
}
