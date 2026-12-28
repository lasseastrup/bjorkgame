// The headquarters of the monster catchers: a muffin as big as a house, right next to the pet shop. This is where everybody
// meets before they go out to look for monsters. Some go alone, some two and two, and some in a large group.
//
// Here is what goes on all the time: who is at home and where, the alarm, the way in and out. The scenes at the door and round
// the table are in hqscenes.js, the hunts themselves in hunts/, and what the monsters can do in game/powers.js.
import { Room } from "../world/rooms.js";
import { Tunnel } from "../world/tunnel.js";
import { DreamRoom, weave } from "../world/dream.js";
import { HqRoom } from "../world/hqroom.js";
import { Gear } from "../actors/kids.js";
import "../actors/small.js";
import { KIDS, LITTLE } from "../content/catchers.js";
import { Stage } from "./stage.js";
import { Line } from "./team.js";
import { HUNTS } from "./hunts/index.js";
import { password, tour, briefing, movedIn, welcomeHome } from "./hqscenes.js";
import { item, hold } from "../game/items.js";
import { beat, flat, pick, until, v3, want, yawTo, wrapAngle, TILE } from "./kit.js";

const FIRST = 32, // seconds of peace outside before somebody waves the first time, and between the alarms
  LATER = 95;
/** Where they are when nothing is going on: [x, z, yaw, y], as seen from the middle of the room. sits: on something. */
const HOME = {
  karla: { at: [-1.78, 0.36, 1.45], r: 1.5 },
  selma: { at: [3.0, 1.35, -1.9] },
  viggo: { at: [2.72, -0.72, -1.15] },
  ib: { at: [-3.74, 1.16, 1.32, 0.16], sits: 1, swing: 1 },
  bo: { at: [-3.4, 1.72, 1.02, 0.16], sits: 1, swing: 1 },
  noor: { at: [-4.42, 0.68, 1.62, 0.7], sits: 1, swing: 1, r: 2.1 },
  fie: { at: [1.77, 0.83, -1.96, 0.32], sits: 1, swing: 1 },
  anton: { at: [0.73, 1.87, -2.75, 0.32], sits: 1, swing: 1 },
  malle: { at: [-0.73, 1.87, 2.75, 0.32], sits: 1, swing: 1 },
};
const TALK = {
  karla: [["hq_k_1"], ["hq_k_2"], ["hq_k_3"]],
  selma: [["hq_s_1"], ["hq_s_2"], ["hq_s_3"]],
  viggo: [["hq_v_1"], ["hq_v_2"], ["hq_v_3"]],
  ib: [["hq_i_1", "hq_b_1"], ["hq_i_2", "hq_b_2"], ["hq_i_3", "hq_b_3"]],
  noor: [["hq_n_1"], ["hq_n_2"], ["hq_n_3"]],
  fie: [["hq_f_1"], ["hq_f_2"]],
  anton: [["hq_a_1"], ["hq_a_2"]],
  malle: [["hq_m_1"], ["hq_m_2"]],
};
TALK.bo = TALK.ib;
const NAMES = { karla: "Karla", selma: "Selma", viggo: "Viggo", ib: "Ib", bo: "Bo", noor: "Noor", fie: "Fie", anton: "Anton", malle: "Malle" };

export class Headquarters {
  constructor(story) {
    this.story = story;
    this.g = this.game = story.game;
    this.id = "hq"; // the space the stage stands in
    this.hunts = HUNTS;
    this.calm = 0;
    this.calling = null; // the hunt an alarm has been given for
    this.hunt = null; // the one that is going on
    this.wanted = false; // the child has asked for the way
    this.told = {};
  }
  /** The story lets everybody roam about, and nothing great is going on. */
  get awake() {
    const s = this.story;
    return !!this.room && (s.roaming || this.g.did("after_told")) && !s.locked;
  }
  get next() {
    return HUNTS.find((H) => !this.g.did(`h_${H.id}`)) ?? null;
  }
  /** Everybody who has moved in. */
  get living() {
    return HUNTS.filter((H) => this.g.did(`h_${H.id}`)).map((H) => H.id);
  }
  /** The button at the side is there while the alarm is on, and as a radio while everybody is out. */
  get waiting() {
    return this.awake && !this.busy && !this.playing && (this.hunt ? !!this.hunt.hint : !!this.calling);
  }
  /** The place of dreams is not built before somebody falls asleep so deeply that they get there. */
  get dream() {
    return (this.sky ??= this.g.addRoom("dream", new DreamRoom(this.g.engine)));
  }
  /** Generator: the same, but so slowly that nobody notices. */
  *weave() {
    if (this.sky || this.weaving) return;
    this.weaving = true;
    const shapes = yield* weave();
    this.weaving = false;
    this.sky ??= this.g.addRoom("dream", new DreamRoom(this.g.engine, shapes));
  }
  async load() {
    const g = this.g,
      room = await Room.load("hq", g.engine, g.base, HqRoom);
    room.island(g.world);
    this.room = g.addRoom("hq", room);
    this.tunnel = g.addRoom("tunnel", new Tunnel(g.engine));
    this.prop = this.story.place.at.hq;
    this.stage = new Stage(this);
    this.kids = {};
    this.monsters = {};
    await Promise.all([
      ...Object.keys(KIDS).map(async (id) => {
        const { look, size = 1 } = KIDS[id],
          b = (this.kids[id] = await g.bring(id, { model: "kid", actor: { look, size, shadow: g.engine.q.shadows }, space: "none", solid: false, radius: id === "karla" ? 0.36 : 0.24 * size }));
        b.id = id;
        b.kid = true;
        b.gear = new Gear(g, b.actor, id);
        b.actor.shown = false;
      }),
      ...HUNTS.map(async (H) => {
        const b = (this.monsters[H.id] = await g.bring(H.id, { actor: { shadow: g.engine.q.shadows, ...H.actor }, space: "none", solid: false, ...H.body }));
        b.id = H.id;
        b.actor.shown = false;
      }),
    ]);
    this.team = new Line(g);
    this.doors();
    this.acts();
    g.on("space", (id) => this.entered(id));
    g.prop({ update: (dt) => this.present(dt) });
    this.living.forEach((id) => (room.home[HUNTS.findIndex((H) => H.id === id)] = 1));
  }
  at(x, y, z) {
    const o = this.room.origin;
    return v3(o.x + x, o.y + y, o.z + z);
  }
  /** What one blows to call a monster. */
  whistle() {
    return item("whistle");
  }
  nest(id) {
    return HUNTS.findIndex((H) => H.id === id);
  }

  // --- In and out ------------------------------------------------------------------------------------------------------------
  doors() {
    const g = this.g,
      P = this.story.place;
    this.door = P.spot("hq", "knock");
    this.outside = P.spot("hq", "outside");
    g.act({ space: "island", pos: P.spot("hq", "mat"), r: 1.5, icon: "door", label: "Ind", when: () => this.awake && !this.busy, run: () => this.goIn() });
    this.bell = g.actions.at(-1);
    g.act({ space: "hq", pos: this.room.spot("doorIn"), r: 1.05, icon: "door", label: "Ud", when: () => !this.story.locked && !this.busy && !this.playing, run: () => this.goOut() });
  }
  *goIn() {
    const g = this.g,
      r = this.room,
      p = this.prop;
    if (this.busy) return;
    this.busy = true;
    const free = g.player.lock(),
      first = !g.did("hq_in");
    try {
      if (first) yield* password(this);
      else if (!g.fast) {
        g.audio.sfx("knock", { pos: this.door });
        p.knock(2);
        yield 0.35;
        g.audio.sfx("bell", { pos: this.door, gain: 0.6, rate: 1.3 });
      }
      p.open = 1;
      g.audio.sfx("door_creak", { pos: this.door, gain: 0.6 });
      yield beat(g, 0.3);
      const s = r.spot("doorIn"),
        to = r.spot("arrive");
      if (first) {
        // It is dark in there, and the round window stays closed until somebody finds the switch
        g.setSpace("hq");
        g.player.place(to.x, to.z, to.yaw, to.y);
        g.muffin.beside();
        g.cam.snap();
      } else {
        yield* g.enter("hq", s, { yaw: s.yaw, before: () => !g.fast && g.player.walkTo(to.x, to.z, { speed: 2.4, near: 0.12 }) });
        yield* until(() => !g.player.auto, 1.5);
      }
    } finally {
      g.player.auto = null;
      p.open = 0;
      free();
      this.busy = false;
    }
    if (g.space.id !== "hq") return;
    if (first) yield* tour(this);
    if (this.fresh) yield* welcomeHome(this);
    if (!this.hunt && this.next && (this.calling || !g.did(`h_${HUNTS[0].id}`))) yield* this.start();
  }
  *goOut() {
    const g = this.g,
      o = this.outside,
      p = this.prop;
    this.busy = true;
    g.audio.sfx("door_creak", { gain: 0.6 });
    p.open = 1;
    try {
      yield* g.enter("island", o, { yaw: o.yaw });
    } finally {
      p.open = 0;
      this.busy = false;
    }
  }
  /** Into the room or out of it. */
  entered(id) {
    const g = this.g;
    if (id === "hq") {
      const r = this.room;
      r.awake = g.did("sneeze") ? 1 : 0.35 + 0.09 * g.friendCount;
      r.want.snow = g.world.ground.winterAt(this.outside.x, this.outside.z);
      r.uOut.uWet.value = g.weather?.now?.rain ?? 0;
      this.wanted = false;
      if (!this.hunt) this.settle();
    } else if (this.home) {
      this.home = false;
      for (const id in this.kids) if (this.kids[id].space === "hq") this.away(this.kids[id]);
      for (const id in this.monsters) if (this.monsters[id].space === "hq") this.away(this.monsters[id]);
    }
  }
  away(b) {
    b.line?.leave(b); // whoever is gone follows nobody
    b.space = "none";
    b.brain = null;
    b.stop();
    b.actor.shown = false;
    b.actor.stopGestures();
    b.actor.lookAt(null);
  }
  /** One of them goes to a place in the room, at once. */
  put(b, [x, z, yaw = 0, y = 0], { sits = 0, swing = 0, held = !!sits } = {}) {
    const q = this.at(x, y, z),
      a = b.actor;
    b.stop();
    b.brain = null;
    b.held = false;
    b.place(q.x, q.z, yaw, q.y, "hq");
    b.held = held;
    b.hidden = false;
    b.wasNear = undefined;
    a.shown = true;
    a.scaleNow = 1;
    a.swimming = false;
    if (a.wheels) return b;
    a.sits = a.sat = sits;
    a.swing = swing;
    return b;
  }
  /** Everybody at home, each in their favourite place. */
  settle() {
    const g = this.g;
    this.home = true;
    this.team.leave();
    for (const id in HOME) {
      const h = HOME[id],
        b = this.put(this.kids[id], h.at, h);
      b.actor.feel(id === "noor" ? "neutral" : "happy");
      b.actor.lookAt(null);
      b.solid = !h.sits;
    }
    for (const id of this.living) this.nestle(id);
  }
  /** A monster in its own hole in the wall. */
  nestle(id) {
    const s = this.room.spot(`nest${this.nest(id)}`),
      b = this.monsters[id],
      a = b.actor;
    b.stop();
    b.brain = null;
    b.held = false;
    b.place(s.x, s.z, s.yaw, s.y, "hq");
    b.held = true;
    b.hidden = false;
    b.wasNear = undefined;
    a.shown = true;
    a.scaleNow = HUNTS[this.nest(id)].nest ?? 0.9;
    a.feel("happy");
    this.room.home[this.nest(id)] = 1;
    this.room.dim[this.nest(id)] = HUNTS[this.nest(id)].lamp ?? 1;
    return b;
  }

  // --- What one can do in there ---------------------------------------------------------------------------------------------
  get free() {
    return !this.busy && !this.playing && !this.story.locked;
  }
  acts() {
    const g = this.g,
      r = this.room,
      add = (pos, o) => g.act({ space: "hq", pos, r: 0.95, h: 0.8, ...o, when: () => this.free && (o.when?.() ?? true) });
    for (const id in HOME)
      if (id !== "bo") add(() => this.kids[id].pos, { r: HOME[id].r ?? 1.25, h: HOME[id].sits ? 0.95 : 1.15, icon: "talk", label: id === "ib" ? "Ib og Bo" : NAMES[id], when: () => this.kids[id].space === "hq" && !g.talking, run: () => this.chat(id) });
    add(r.spot("bell"), { icon: "bell", label: "Ring", when: () => !this.hunt, run: () => this.ringing() });
    add(r.spot("portrait"), { icon: "picture", label: "Hvem?", when: () => !g.talking, run: () => this.portrait() });
    add(r.spot("board"), { icon: "map", label: "Planen", when: () => !g.talking, run: () => this.plan() });
    add(r.spot("cakes"), { r: 0.8, icon: "cake", label: "Kage", when: () => !this.cake, run: () => this.eat() });
    add(r.spot("scope"), { r: 0.75, icon: "kikkert", label: "Kig", when: () => !this.hunt, run: () => this.gaze() });
    HUNTS.forEach((H, i) => add(r.spot(`front${i}`), { r: 0.62, h: i < 5 ? 1.5 : 2.4, icon: H.icon ?? "monster", label: H.name, when: () => g.did(`h_${H.id}`) && !g.talking, run: () => this.visit(H) }));
  }
  *chat(id) {
    const g = this.g,
      p = g.player,
      list = TALK[id],
      n = (this.told[id] = (this.told[id] ?? Math.floor(Math.random() * list.length)) + 1) % list.length,
      b = this.kids[id];
    p.yaw = yawTo(p.pos, b.pos);
    g.hero.lookAt(() => b.pos);
    try {
      for (const l of list[n]) {
        const who = this.kids[l.slice(3, 4) === "b" ? "bo" : id],
          a = who.actor;
        a.lookAt(() => p.pos);
        if (!a.sits && !a.wheels) a.face(yawTo(a.pos, p.pos));
        a.gesture(pick(["talk1", "talk2"]));
        if (l === "hq_m_1") a.gesture("cower"), (a.jaw = 1);
        yield* g.say(l, { mood: { hq_m_1: "angry", hq_f_1: "scared", hq_v_1: "scared" }[l] ?? "happy" });
        if (l === "hq_i_1") for (const k of ["ib", "bo"]) this.kids[k].actor.feel("proud");
      }
      if (id === "fie" && n === 0) g.fx.emote(b.actor, TILE.drop, { color: "#9fd8ff", y: 0.9 });
      if (id === "malle") (p.vel.y = 3), g.hero.feel("surprised");
    } finally {
      g.hero.lookAt(null);
      for (const k of [id, "bo"]) this.kids[k].actor.lookAt(null), this.kids[k].actor.feel("happy");
    }
  }
  /** The cherry shines, everybody runs to the table … and then it was only somebody who wanted to hear the bell. */
  *ringing() {
    const g = this.g,
      r = this.room;
    if (this.calling) return void (yield* this.start());
    r.ring();
    r.alarm = 1;
    g.audio.sfx("bell", { gain: 1 });
    const ring = [["selma", 2.4], ["viggo", 3.4], ["fie", 5.4], ["anton", 7.2], ["malle", 8.6], ["ib", 10.6], ["bo", 11.7]];
    for (const [id, k] of ring) {
      const b = this.kids[id],
        a = (k / 16) * Math.PI * 2,
        q = this.at(Math.sin(a) * 1.66, 0, 0.1 - Math.cos(a) * 1.66);
      this.stand(b);
      b.go(q.x, q.z, { speed: 3.4, near: 0.12, face: yawTo(q, this.at(0, 0, 0.1)), timeout: 4 });
      b.actor.feel("surprised");
      b.actor.gesture("gasp");
    }
    yield beat(g, 1.6);
    yield* g.say("hq_klo_1", { mood: "surprised", gesture: "point" });
    r.alarm = 0;
    for (const id in this.kids) this.kids[id].actor.lookAt(() => g.player.pos);
    yield* g.say("hq_klo_2", { mood: "joy", gesture: "laugh" });
    for (const [id] of ring) this.kids[id].actor.feel("joy"), this.kids[id].actor.gesture("laugh");
    yield* g.say("hq_klo_3", { mood: "sad" });
    yield beat(g, 1.4);
    if (g.space.id === "hq" && !this.playing) yield* this.back();
  }
  /** Down from the seat and onto the floor. */
  stand(b) {
    const a = b.actor;
    if (a.wheels) return b;
    a.sits = 0;
    a.swing = 0;
    b.held = false;
    b.solid = false;
    return b;
  }
  /** Everybody walks back to where they like to be. */
  *back() {
    const g = this.g;
    for (const id in HOME) {
      const h = HOME[id],
        b = this.kids[id],
        q = this.at(h.at[0], 0, h.at[1]);
      if (flat(b.pos, q) < 0.4) continue;
      const step = h.sits ? 0.5 : 0,
        go = b.go(q.x + Math.sin(h.at[2]) * step, q.z + Math.cos(h.at[2]) * step, { speed: 1.8, near: 0.15, face: h.at[2], timeout: 6 });
      g.sched.run(function* () {
        yield* until(go, 6);
        if (g.space.id !== "hq" || this.playing || this.hunt) return;
        if (h.sits) b.hop(3.2), yield 0.2;
        this.put(b, h.at, h);
        b.solid = !h.sits;
        b.actor.lookAt(null);
        b.actor.feel("happy");
      }.call(this));
    }
  }
  *portrait() {
    const g = this.g,
      m = this.room.meta.portrait,
      at = this.at(m[0], m[1], m[2]);
    g.player.yaw = yawTo(g.player.pos, at);
    g.hero.lookAt(at);
    g.muffin.actor.lookAt(at);
    const s = Math.sin(m[3]),
      c = Math.cos(m[3]),
      from = (out, side = 0, y = 0) => v3(at.x + s * out + c * side, at.y + y, at.z + c * out - s * side),
      { muffin: M } = g,
      mode = M.mode;
    try {
      yield* g.scene(function* () {
        g.cam.cut(from(1.35), at, 38);
        g.sched.run(g.cam.move(from(1.0), at, { fov: 36, time: 6 }));
        // Behind the lens the two of them come closer
        const h = from(1.5, -0.24),
          q = from(1.42, 0.36);
        g.player.place(h.x, h.z, yawTo(h, at), this.room.origin.y);
        M.mode = "scene";
        M.place(q.x, q.z, yawTo(q, at), null, "hq");
        yield* g.say("hq_bil_1", { far: true });
        yield* g.say("hq_bil_2", { far: true });
        // And now the picture looks at them. One of them has seen that smile before
        g.cam.cut(from(0.16, 0.02, 0.12), from(1.45, 0.06, -0.88), g.cam.portrait ? 44 : 50);
        yield beat(g, 0.8);
        M.actor.feel("surprised");
        M.hop?.(2.4);
        g.fx.emote(M.actor, TILE.bang, { color: "#ffe27a", y: 0.8 });
        g.audio.sfx("muffin_chirp_3", { pos: M.pos });
        yield beat(g, 0.7);
        M.actor.lookAt(g.hero);
        yield beat(g, 0.5);
        g.hero.lookAt(M.actor);
        g.hero.gesture("shrug");
        yield beat(g, 1.4);
      }.call(this));
    } finally {
      M.mode = mode;
      M.actor.feel("happy");
      M.actor.lookAt(null);
      g.hero.lookAt(null);
    }
  }
  *plan() {
    const g = this.g,
      m = this.room.meta.board,
      at = this.at(m[0], m[1], m[2]),
      s = Math.sin(m[3]),
      c = Math.cos(m[3]);
    yield* g.scene(function* () {
      g.cam.cut(g.cam.back([at.x + s * 1.9, at.y + 0.05, at.z + c * 1.9], [at.x, at.y, at.z], 1.5), [at.x, at.y, at.z], 42);
      yield* g.say("hq_tav_1", { far: true });
      yield beat(g, 0.8);
    }());
  }
  *eat() {
    const g = this.g,
      s = this.room.spot("cakes"),
      p = g.player,
      v = this.kids.viggo.actor;
    this.cake = true;
    const free = p.lock();
    try {
      const n = (this.eaten = (this.eaten ?? 0) + 1);
      p.yaw = s.yaw;
      yield* this.munch(3);
      if (v.shown) yield* g.say(n % 2 ? "hq_kag_1" : "hq_kag_2", { mood: "happy", gesture: n % 2 ? "give" : "talk1" });
      g.muffin.cheer();
    } finally {
      free();
      this.cake = false;
    }
  }
  /** A small cake in the hand, and so many bites. */
  *munch(n = 3) {
    const g = this.g,
      h = g.hero,
      c = item("muffin", 0.8),
      off = hold(g, c, { joint: "handR", at: [-0.01, -0.035, 0.05] });
    try {
      for (let i = 0; i < n; i++) {
        h.gesture("lick");
        yield beat(g, 0.32);
        g.audio.sfx(`bite_${1 + (i % 3)}`, { pos: h.pos });
        g.fx.burst(c.getWorldPosition(v3()), 7, { y: 0, spread: 0.05, tile: TILE.crumb, colors: ["#ff9cc2", "#e8b06a", "#fff3da"], size: 0.05, add: 0, up: 0.8, speed: 0.8, g: 6 });
        c.scale.multiplyScalar(0.8);
        yield beat(g, 0.5);
      }
      h.feel("joy");
      g.fx.hearts(h.pos, 4, 0.9);
    } finally {
      off();
    }
  }
  /** Through the periscope: the same glass as the one in Mormor's bedroom, only that this one can turn all the way round. */
  *gaze() {
    const g = this.g;
    yield* this.stage.play(this.look());
    if (!this.toldScope) (this.toldScope = true), yield* g.say("hq_kik_1");
  }
  *look() {
    const { g, stage: s } = this,
      loft = this.story.house.loft,
      up = this.prop.j.scope.getWorldPosition(v3()); // the head of the periscope, high above the icing
    up.y += 0.95;
    s.frame({ hero: [-3.05, 0.5, 3.14], muffin: [-2.5, 0.55, -2.6], cam: [-1.7, 1.0, 1.4], look: [-3.0, 0.75, 0.2], fov: 40, still: true });
    g.hero.hand("L", () => this.at(-2.9, 0.72, 0.16)).hand("R", () => this.at(-3.2, 0.72, 0.16));
    this.gazing = { x: 0, z: 40 };
    s.off.push(() => (this.gazing = null));
    yield beat(g, 1.1);
    const ring = document.createElement("div");
    ring.className = "scope";
    g.ui.root.prepend(ring);
    const glass = { g, house: this, out: false },
      outside = (on) => {
        if (on === glass.out) return;
        loft.outside.call(glass, on);
        if (!on) g.space = g.spaces.hq;
      };
    s.off.push(() => (ring.remove(), outside(false)));
    outside(true);
    const T = beat(g, 9);
    let a = Math.PI * 0.75;
    const I = g.input;
    g.button = { icon: "ok", label: "Færdig", pulse: true, solo: true };
    let t = 0;
    yield (dt) => {
      t += dt;
      a += dt * (0.42 - I.move.x * 1.5);
      const s = Math.sin(a),
        c = Math.cos(a);
      this.gazing = { x: up.x + s * 60, z: up.z + c * 60 };
      loft.point([up.x + s * 0.5, up.y, up.z + c * 0.5], [up.x + s * 60, up.y - 8 - 3 * Math.sin(t * 0.5), up.z + c * 60], 52);
      if (t > 0.5 && (I.pressed.has("act") || I.pressed.has("jump"))) return true;
      return t > T * 2.2;
    };
    outside(false);
    ring.remove();
  }
  *visit(H) {
    const g = this.g,
      a = this.monsters[H.id].actor,
      n = this.nest(H.id),
      s = this.room.spot(`front${n}`),
      q = this.room.spot(`nest${n}`);
    // From in front of the hole, a little from the middle of the wall, so that the poles are not in the way
    const o = this.room.origin,
      r = 1 / Math.hypot(q.x - o.x, q.z - o.z),
      ix = (o.x - q.x) * r,
      iz = (o.z - q.z) * r,
      tall = (a.headHeight ?? 0.8) * (a.scaleNow ?? 1),
      d = 0.75 + tall * 1.75,
      side = (n < 5 ? (n < 3 ? 1 : -1) : n < 7 ? 1 : -1) * 0.42 * d,
      look = [q.x + ix * 0.1, q.y + tall * 0.72, q.z + iz * 0.1],
      from = [q.x + ix * d - iz * side, q.y + tall * 0.95, q.z + iz * d + ix * side];
    yield* g.scene((function* () {
      const way = g.player.walkTo(s.x, s.z, { speed: 2.4, near: 0.12, face: s.yaw });
      a.lookAt(g.hero);
      g.hero.lookAt(a);
      g.cam.cut(g.cam.back(from, look, 1.2), look, 36);
      yield* until(() => way.done, 1.2);
      a.gesture("wave");
      g.hero.gesture("wave");
      yield* g.say(pick(H.visit), { actor: a, mood: "happy" });
      yield beat(g, 0.3);
      a.lookAt(null);
      g.hero.lookAt(null);
    })());
  }

  // --- The alarm -----------------------------------------------------------------------------------------------------------------
  /** Every step of the world, wherever the child is. */
  step(dt) {
    const g = this.g;
    if (this.hunt) this.hunt.step(dt);
    if (this.team.list.length && !g.cutscene) this.team.step(dt);
    if (!this.awake || this.hunt || this.calling || !this.next || this.busy || this.playing) return;
    if (g.space.id === "hq") return;
    if (this.story.calm() && !g.player.ride && !g.goal?.post && !this.story.active?.busy) this.calm += dt * g.rush;
    const wait = this.living.length || g.did("hq_in") ? LATER : FIRST;
    if (this.calm > (g.fast ? 1 : wait)) this.ring();
  }
  ring() {
    const g = this.g;
    this.calm = 0;
    this.calling = this.next;
    this.room.alarm = 1;
    g.audio.sfx("bell", { pos: this.prop.root.position, gain: 1, reach: 90 });
    if (g.did("hq_in")) {
      g.audio.sfx("lantern", { gain: 0.5, rate: 1.7 });
      g.tell("hq_ring_1", { prio: 1, far: true, keep: 20 });
    } else g.muffin.actor.lookAt(() => this.prop.root.position);
  }
  /** The button: show me the way. While everybody is out: Karla says what one can do. */
  call() {
    const g = this.g;
    if (!this.waiting) return;
    if (this.hunt) return void g.tell(this.hunt.hint, { prio: 2, far: true });
    this.wanted = true;
    this.story.resume();
    g.setGoal(null);
    this.calls();
    if (g.did("hq_in")) g.tell(pick(["hq_ring_1", "hq_ring_2"]), { prio: 2, far: true });
  }
  /** Asked by the story when there is nothing more important: is this where we are going? */
  calls() {
    const g = this.g,
      home = this.story.home;
    if (this.hunt) return true;
    if (!this.awake || !this.calling || !(this.wanted || g.fast) || this.busy) {
      if (g.goal?.hq && !g.cutscene) this.story.resume(), (g.goal?.hq ? g.setGoal(null) : 0);
      return false;
    }
    const here = g.space.id;
    if (here === "hq") return true;
    if (g.cutscene || (g.goal?.hq === here && g.want)) return true;
    const at = here === "island" ? this.outside : home.way("island");
    g.goalLine = null;
    g.setGoal({ icon: "muffinhus", x: at.x, z: at.z, space: here, hq: here, text: "Hovedkvarteret" });
    want(g, { pos: here === "island" ? this.story.place.spot("hq", "mat") : at, press: "act", r: 1.1, space: here });
    return true;
  }
  /** Everybody to the table; and then out through the door with all of them. */
  *start(H = this.calling ?? this.next) {
    const g = this.g;
    if (!H || this.hunt || this.playing) return;
    this.calling = null;
    this.room.alarm = 1;
    this.story.tidyUp();
    this.story.active?.leave?.();
    this.story.active = null;
    g.setGoal(null);
    want(g, null);
    const hunt = (this.hunt = new H(this));
    yield* briefing(this, hunt);
    this.room.alarm = 0;
    this.home = false;
    g.sched.run(this.run(hunt), `hunt ${H.id}`);
  }
  *run(hunt) {
    const g = this.g,
      id = hunt.id;
    let done = false;
    try {
      yield* hunt.run();
      done = true;
    } finally {
      hunt.end();
      this.team.leave();
      if (done) this.stroll();
      else for (const k in this.kids) this.away(this.kids[k]);
      if (!done) this.away(this.monsters[id]);
      this.hunt = null;
      this.calm = 0;
      this.wanted = false;
      g.setGoal(null);
      want(g, null);
      this.story.resume();
      if (!done && this.awake) this.calling = this.next; // once more from the beginning
    }
    yield* movedIn(this, hunt);
    this.story.resume();
  }

  /** It was a good day: everybody walks home by themselves, and is gone when nobody looks. */
  stroll() {
    const g = this.g,
      p = g.player,
      door = this.story.place.spot("hq", "mat");
    Object.keys(this.kids).forEach((id, i) => {
      const b = this.kids[id];
      if (b.space !== "island" || !b.actor.shown) return void this.away(b);
      let t = 0;
      this.stand(b);
      b.busy = false;
      b.solid = true;
      b.actor.lookAt(null);
      b.brain = (q, dt) => {
        t += dt;
        const d = b.dist(p.pos),
          home = b.dist(door) < 1.7;
        if (home) this.ajar();
        if (home || d > 48 || t > 90 || (t > 14 && d > 14 && this.behind(b))) return this.away(b);
        if (t > 0.6 + i * 0.22 && !b.target) b.go(door.x, door.z, { speed: 2.3 + (i % 3) * 0.35, near: 1.4, path: true, timeout: 14, snap: false });
      };
      if (i % 2) b.actor.gesture("wave");
    });
  }
  /** The door opens for whoever comes home, and shuts behind them. */
  ajar() {
    const p = this.prop;
    this.closing?.cancel();
    p.open = 1;
    this.closing = this.g.sched.run((function* () { yield 0.9; p.open = 0; })());
  }

  // --- Every picture ------------------------------------------------------------------------------------------------------------
  present(dt) {
    const g = this.g,
      p = this.prop,
      on = !!this.calling && this.awake;
    p.alarm = on || (this.hunt && this.playing) ? 1 : 0;
    // The periscope: when there is something to be told, it follows the child; whoever comes near makes it duck
    const near = g.space.outside ? flat(g.player.pos, p.root.position) : 99;
    p.watch = this.gazing ?? (on && near < 60 ? g.player.pos : null);
    p.duck = near < 5.2 && !this.busy && g.player.stillT < 1.5 ? 1 : 0;
    // Indoors its other end hangs under the ceiling, and comes down to whoever stands below it
    const r = this.room,
      down = this.gazing || (g.space.id === "hq" && !this.playing && flat(g.player.pos, r.spot("scope")) < 1.25) ? 1 : 0;
    if (down !== r.want.scope) (r.want.scope = down), g.space.id === "hq" && g.audio.sfx("scope", { pos: r.spot("scope"), gain: 0.55, rate: down ? 1.05 : 0.9 });
    if (g.space.id !== "hq") return;
    this.idle(dt);
    this.room.uOut.uWet.value += ((g.weather?.now?.rain ?? 0) - this.room.uOut.uWet.value) * Math.min(1, dt * 1.5);
  }
  /** In the room: whoever is near is looked at, and now and then somebody does something. */
  idle(dt) {
    const g = this.g;
    if (this.playing || g.cutscene || g.talking || !this.home) return;
    this.idleT = (this.idleT ?? 3) - dt;
    if (this.idleT > 0) return;
    this.idleT = 2.2 + Math.random() * 3;
    const id = pick([...Object.keys(HOME), ...this.living]),
      b = this.kids[id] ?? this.monsters[id],
      a = b.actor;
    if (a.busy || b.target) return;
    if (Math.random() < 0.5) a.lookAt(() => g.player.pos);
    else a.lookAt(null);
    if (this.kids[id] && !HOME[id].sits) a.gesture(pick(["think", "nod", "shrug", id === "karla" ? "point" : "wave"]));
    else if (LITTLE.includes(id) && Math.random() < 0.6) a.gesture(pick(["cheer", "laugh", "wave"]));
    else if (this.monsters[id]) a.gesture(pick(["wave", "think", "nod"]));
  }
  /** Is the child looking the other way? */
  behind(b) {
    const p = this.g.player;
    return Math.abs(wrapAngle(yawTo(p.pos, b.pos) - p.yaw)) > 1.9;
  }
}
