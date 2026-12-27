// Answering Mormor. When she has said something, three answers come up at the bottom of the screen; the child says one
// of them aloud, and she has something to say to that. What can be said is written in src/content/answers.js.
//
// It hangs on Game.say(): whoever lets her say a line with answers gets the conversation thrown in, and waits for it.
// In a scene she looks at the child until it has answered (or for a good while); out on the island nobody has to
// stand still, and if there is no answer, that is fine as well.
import { ANSWERS, answersTo } from "../content/answers.js";
import { LINES } from "../content/lines.js";
import { Likeness } from "../render/likeness.js";
import { TILE, beat, damp, ease, flat, lerp, over, pick, until, v3, wrapAngle, yawTo } from "./kit.js";

const PORTRAIT = new Set(["muffin", "graa", "snuser", "holger", "georg", "nulle", "mormor"]); // pictures of people instead of things
const LATE = ["sp_mad", "sp_farve", "sp_dag", "sp_vits", "sp_ven", "sp_tal", "sp_dans", "sp_hem", "sp_stor", "sp_tand", "sp_nat", "sp_kram"],
  SMALL = ["mor_1", "mor_2", "mor_3", "mor_4", "mor_5"];
const AGAIN = new Set([...LATE, ...SMALL, "mor_6", "mor_regn", "hint_stop", "post_2", "jul_3"]); // she may ask these more than once
const KEPT = new Set(["sp_mad", "sp_farve"]); // what was answered is remembered in the save

export class Talk {
  constructor(story) {
    this.story = story;
    this.game = story.game;
    this.likeness = new Likeness(this.game);
    this.asked = new Set();
    this.open = null; // the question that is waiting for an answer
    this.bag = [];
  }
  /** Can this line be answered here and now? */
  wants(id, o = {}) {
    const g = this.game;
    if (!ANSWERS[id] || o.mute || g.fast || g.rush > 1) return false;
    if (g.player.ride || g.danger > 0.3 || g.photo || g.ui.paper || (g.button && !g.cutscene)) return false;
    return AGAIN.has(id) || !this.asked.has(id);
  }
  /** Have the faces ready before they are needed. */
  prepare(id) {
    if (this.wants(id)) for (const a of answersTo(id)) this.likeness.take(a.mood);
  }
  /** Somebody else has something to say, or there is no time now. */
  close() {
    this.open = null;
  }
  *ask(id, her) {
    const g = this.game,
      hero = g.hero,
      p = g.player,
      list = answersTo(id),
      staged = g.cutscene > 0 || !p.free, // the story holds the child's hand: it waits
      me = (this.open = { id });
    this.asked.add(id);
    let i = -1;
    try {
      i = yield* g.ui.answers(
        list.map((a) => ({ text: LINES[a.say][1], face: this.likeness.take(a.mood), [PORTRAIT.has(a.icon) ? "img" : "icon"]: a.icon })),
        { seconds: staged ? 22 : 11, staged, gone: () => this.open !== me || (!staged && (p.ride || g.danger > 0.3 || g.cutscene > 0 || !!g.ui.paper)) },
      );
    } finally {
      if (this.open === me) this.open = null;
    }
    if (i < 0) return;
    const a = list[i],
      she = LINES[a.reply][0] === "mormor",
      here = her?.shown && flat(her.pos, hero.pos) < 14 && Math.abs(her.pos.y - hero.pos.y) < 1.5,
      near = here && flat(her.pos, hero.pos) < 4.5;
    g.stats.answers = (g.stats.answers ?? 0) + 1;
    if (KEPT.has(id)) (g.state.done[id] = i + 1), g.keep();
    // The child says it, and in a scene one sees who is speaking
    const back = staged && g.cam.shot && hero.shown && !p.bush ? g.cam.bookmark() : null;
    if (here) hero.lookAt(() => her.pos);
    if (back) g.cam.close(hero, { yaw: here ? g.cam.sideOf(hero, her) : 0.42, dist: 0.86, height: 0.02 });
    try {
      yield* g.say(a.say, { actor: hero, mood: a.mood, gesture: a.act, mute: true, pause: 0.16 });
      back?.();
      const during = a.during && g.sched.run(this[a.during](a, her, near));
      yield* g.say(a.reply, { mood: here || !she ? (a.rm ?? "happy") : undefined, gesture: here || !she ? (a.ra ?? (she ? pick(["talk1", "talk2"]) : "cheer")) : undefined, mute: true });
      if (during) yield* until(() => during.done, 3);
      if (a.does) yield* this[a.does](a, her, near);
    } finally {
      if (here && !g.cutscene) hero.lookAt(null);
      const mood = hero.mood;
      if (mood === a.mood) hero.feel("happy");
      g.sched.run(
        (function* () {
          yield 2.5;
          if (hero.mood === "happy") hero.feel("neutral");
        })(),
      );
    }
  }

  // --- A chat in the shop ---------------------------------------------------------------------
  /** What she talks about next: everything once before anything comes again. */
  next() {
    const g = this.game,
      fits = (id) => (id !== "mor_4" || !g.did("finale")) && (id !== "sp_ven" || g.muffin.on);
    if (!this.bag.some(fits)) {
      const list = [...SMALL, ...(g.did("hill") ? LATE : [])].filter((id) => id !== this.last);
      for (let i = list.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [list[i], list[k]] = [list[k], list[i]];
      }
      this.bag = list;
    }
    return (this.last = this.bag.splice(this.bag.findIndex(fits), 1)[0]);
  }

  // --- What comes of an answer --------------------------------------------------------------------
  *hearts(a, her, near) {
    const g = this.game;
    g.fx.hearts(g.hero.pos, 6, 0.95);
    if (near) g.fx.hearts(her.pos, 5, 0.95);
    g.audio.sfx("heart_pop");
    yield beat(g, 0.6);
  }
  /** A real hug: right up to her, arms round her, and for a moment nothing else. */
  *hug(a, her, near) {
    if (!near) return yield* this.hearts(a, her, near);
    const g = this.game,
      { hero: h, player: p, cam } = g,
      staged = g.cutscene > 0,
      sat = her.sitNow > 0.5,
      yaw = sat ? her.yaw : yawTo(her.pos, p.pos),
      d = sat ? 0.47 : 0.4,
      free = p.lock(),
      back = staged ? cam.bookmark() : null,
      m = this.story.home.mormor.actor;
    try {
      const way = p.walkTo(her.pos.x + Math.sin(yaw) * d, her.pos.z + Math.cos(yaw) * d, { speed: 1.7, near: 0.05, face: yaw + Math.PI });
      yield* until(() => way.done, 1.4);
      p.auto = null;
      p.vel.x = p.vel.z = 0;
      p.yaw = yaw + Math.PI;
      if (her === m) m.knitting = 0;
      h.lookAt(null);
      her.lookAt(null);
      h.feel("love").gesture("hug", { hold: true });
      her.feel("love").gesture("hug", { hold: true });
      if (staged) cam.two(her, h, { side: 1, dist: 0.76, onto: 0.55, open: 0.42, seconds: 0.5 });
      yield* over(beat(g, 0.45), (k) => ((h.tilt.x = 0.2 * k), (her.tilt.x = sat ? 0.1 * k : 0.16 * k)), ease.out);
      g.fx.hearts(h.pos, 7, 0.95);
      g.audio.sfx("heart_pop");
      yield* over(beat(g, 1.9), (k) => (h.tilt.z = her.tilt.z = Math.sin(k * Math.PI * 2) * 0.07 * Math.sin(k * Math.PI)), ease.linear);
      g.fx.hearts(her.pos, 6, 0.95);
      yield beat(g, 0.3);
      h.release("hug");
      her.release("hug");
      yield* over(beat(g, 0.4), (k) => ((h.tilt.x = 0.2 * (1 - k)), (her.tilt.x = (sat ? 0.1 : 0.16) * (1 - k))), ease.inOut);
    } finally {
      for (const x of [h, her]) x.tilt.set(0, 0, 0), x.release("hug");
      p.auto = null;
      free();
      back?.();
    }
  }
  /** She finds wool in the colour the child likes best, and that is what she knits with from now on. */
  *yarn(a, her, near) {
    const g = this.game,
      m = this.story.home.mormor.actor;
    if (near && her === m) {
      m.gesture("give");
      g.fx.burst(m.pos, 18, { y: 0.62, tile: [TILE.star, TILE.spark, TILE.swirl], colors: a.yarn ? [a.yarn, "#ffffff"] : ["#e8574e", "#ffc53a", "#6cc24a", "#3f8fd6", "#9a6bd8"], size: 0.12, speed: 1.2, up: 1, life: 1, floor: false });
      g.audio.sfx("stardust_2", { gain: 0.6 });
    }
    m.setYarn(a.yarn);
    if (!near) return;
    yield beat(g, 0.45);
    m.knitting = 1;
    // From the side where the child does not stand in the way
    if (g.cutscene) g.cam.close(m, { yaw: wrapAngle(yawTo(m.pos, g.hero.pos) - m.yaw) > 0 ? -0.36 : 0.36, dist: 0.92, height: 0.16, down: 0.3 });
    yield beat(g, 1.9);
  }
  /**
   * A polka round the shop floor, hand in hand, with Muffin hopping round them and everybody else keeping time.
   * Tired legs dance with their arms only.
   */
  *dance(a, her, near) {
    const g = this.game,
      { hero: h, player: p, cam, muffin: mu } = g,
      home = this.story.home,
      M = home.mormor;
    if (!near || her !== M.actor || g.space.id !== "shop") return yield* this.hearts(a, her, near);
    const O = home.shop.origin,
      C = v3(O.x - 0.8, O.y, O.z - 0.35), // on the bare boards, beside the rug
      free = p.lock(),
      back = g.cutscene ? cam.bookmark() : null,
      was = { x: p.pos.x, z: p.pos.z, yaw: p.yaw },
      up = cam.portrait,
      beats = () => {
        const c = g.audio.ctx,
          t0 = g.audio.clocks?.play_sol;
        return ((c?.state === "running" && t0 !== undefined && t0 < c.currentTime ? c.currentTime - t0 : g.time - t1) * 168) / 60;
      },
      shot = (x, y, z, fov = 40, pts = [[-0.62, 1.12, 0, 0.3], [0.62, 1.12, 0, 0.3], [0, 0.05, 0, 0.35]]) => {
        const v = cam.fit([C.x + x, C.y + y, C.z + z], pts.map(([a, b, c, w]) => [C.x + a, C.y + b, C.z + c, w]));
        cam.cut([C.x + x, C.y + y, C.z + z], v.look, Math.max(v.fov, fov));
      };
    let t1 = g.time,
      phi = 0.6,
      way = 1,
      turn = 0,
      last = -1;
    try {
      g.mood.tune = { set: "play_sol", fade: 0.15 };
      M.actor.knitting = 0;
      M.actor.lookAt(null);
      h.lookAt(null);
      M.held = true;
      if (mu.on) (mu.mode = "scene"), (mu.held = true);
      for (const x of [h, her]) x.feel("joy").stopGestures();
      // Hand in hand: both hands of the one meet both hands of the other in the middle, and swing in time
      const mid = (s, k) => {
        const b = beats() * Math.PI * 0.5;
        return v3(C.x + Math.cos(phi) * 0.17 * s, C.y + 0.62 + 0.1 * Math.sin(b) * s * (a.tired ? 1.7 : 1), C.z - Math.sin(phi) * 0.17 * s).addScaledVector(v3(Math.sin(phi), 0, Math.cos(phi)), 0.02 * k);
      };
      h.hand("L", () => mid(-1, 1)).hand("R", () => mid(1, 1));
      her.hand("L", () => mid(1, -1)).hand("R", () => mid(-1, -1));
      const put = (dt) => {
        const b = beats() / 2, // one hop to every bar
          n = Math.floor(b),
          hop = a.tired ? 0 : Math.abs(Math.sin(b * Math.PI));
        phi += dt * (a.tired ? 0.25 * Math.sin(b * 0.8) : 2.5 * way);
        turn = damp(turn, a.tired ? 0 : way, 4, dt);
        const R0 = 0.46,
          x = Math.sin(phi) * R0,
          z = Math.cos(phi) * R0;
        p.pos.set(C.x + x, C.y + hop * 0.11, C.z + z);
        p.vel.set(0, 0, 0);
        p.lastSafe.copy(p.pos);
        p.yaw = phi + Math.PI;
        M.pos.set(C.x - x, C.y + Math.abs(Math.sin((b + 0.5) * Math.PI)) * (a.tired ? 0 : 0.09), C.z - z);
        her.yaw = phi;
        her.yawGoal = null;
        h.tilt.z = -0.13 * turn + (a.tired ? 0.1 * Math.sin(b * Math.PI) : 0);
        her.tilt.z = -0.1 * turn + (a.tired ? 0.1 * Math.sin(b * Math.PI) : 0);
        if (mu.on) {
          const w = -phi * 0.55 + 2.4,
            r = 1.02;
          mu.place(C.x + Math.sin(w) * r, C.z + Math.cos(w) * r, w - (Math.PI / 2) * way, C.y, "shop");
          mu.actor.offset.y = Math.abs(Math.sin((b + 0.25) * Math.PI)) * 0.2;
        }
        if (n !== last) {
          last = n;
          if (!a.tired) h.hopStretch(0.4), her.hopStretch(0.35), g.audio.sfx(`step_wood_${1 + (n % 4)}`, { gain: 0.35 });
          g.fx.notes(n % 2 ? h.pos : her.pos, 1.25, 2);
          if (n % 2 === 0) home.pets?.b.nulle.hop(1);
        }
      };
      const run = (secs) => {
        let t = 0;
        return (dt) => {
          put(dt);
          return (t += dt) >= secs;
        };
      };
      put(0);
      M.actor.fresh = h.fresh = true;
      shot(0.35, up ? 1.35 : 1.15, up ? 3.1 : 2.75);
      yield run(beat(g, 2.9));
      way = -1;
      shot(-1.15, 0.42, up ? 2.4 : 1.95, 42);
      yield run(beat(g, 2.5));
      shot(1.05, 1.75, up ? 2.2 : 1.8, 42);
      yield run(beat(g, 1.6));
      // Round and round, and let go!
      g.cam.shake(0.12);
      h.hand("L", null).hand("R", null);
      her.hand("L", null).hand("R", null);
      const w0 = phi;
      yield* over(beat(g, 0.7), (k) => {
        p.pos.set(C.x + lerp(Math.sin(w0) * 0.46, 0.42, k), C.y + Math.sin(k * Math.PI) * (a.tired ? 0.1 : 0.42), C.z + lerp(Math.cos(w0) * 0.46, 0.1, k));
        p.yaw = w0 + Math.PI + (Math.PI * 2 + wrapAngle(-0.15 - w0 - Math.PI)) * k;
        M.pos.set(C.x + lerp(-Math.sin(w0) * 0.46, -0.42, k), C.y + Math.sin(k * Math.PI) * (a.tired ? 0.05 : 0.2), C.z + lerp(-Math.cos(w0) * 0.46, 0.1, k));
        her.yaw = w0 + (Math.PI * 2 + wrapAngle(0.15 - w0)) * k;
        h.tilt.z = her.tilt.z = -0.1 * (1 - k);
        if (mu.on) mu.place(C.x + 0.06, C.z + 0.72, 0, C.y, "shop"), (mu.actor.offset.y = 0.5 * Math.sin(k * Math.PI));
      });
      p.pos.y = M.pos.y = C.y;
      h.land(1);
      her.land(1);
      shot(0.1, up ? 1.05 : 0.9, up ? 2.9 : 2.5, 38, [[-0.62, 1.2, 0.1, 0.3], [0.62, 1.25, 0.1, 0.3], [0, 0.1, 0.7, 0.3]]);
      h.gesture("cheer");
      her.gesture("laugh");
      if (mu.on) mu.cheer();
      g.fx.confetti(C, 40, 1.5, 1.8);
      g.audio.sfx("bubble_pop_2");
      yield beat(g, 1.7);
    } finally {
      g.mood.tune = null;
      h.hand("L", null).hand("R", null);
      her.hand("L", null).hand("R", null);
      for (const x of [h, her]) x.tilt.set(0, 0, 0);
      M.held = false;
      M.at(home.shop.spot("mormor"));
      p.place(was.x, was.z, was.yaw);
      if (mu.on) (mu.actor.offset.y = 0), (mu.held = false), (mu.mode = "follow"), mu.beside();
      free();
      back?.();
    }
  }
  *home() {
    const g = this.game;
    if (g.cutscene || g.story.locked || g.space.id === "shop" || g.space.id === "house") return;
    g.sched.run(g.story.goHome());
  }
  *shake() {
    const g = this.game;
    yield beat(g, 2.1);
    g.cam.shake(0.45);
    g.audio.sfx("giant_groan", { gain: 0.5 });
  }
  *laugh(a, her, near) {
    const g = this.game;
    g.hero.feel("joy").gesture("laugh");
    if (near) her.gesture("laugh");
    this.story.home.pets?.b.nulle.hop(3);
    yield beat(g, 1.4);
  }
  /** For a moment the child is what it wants to be. */
  *bush() {
    const g = this.game,
      p = g.player;
    if (!g.canBush || p.bush) return;
    p.setBush(true);
    yield beat(g, 1.7);
    p.setBush(false);
    yield beat(g, 0.4);
  }
}
