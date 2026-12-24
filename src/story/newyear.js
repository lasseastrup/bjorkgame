// New Year's Eve on the island. Chairs stand in the grass outside the gate, the sky counts down from ten, and when the
// clock strikes everybody jumps into the new year together. (Add ?jul=31 to the address to see it on any other day.)
import { beat, clamp, ease, lerp, over, pick, smooth, v3, want, yawTo, TAU, TILE } from "./kit.js";
import { Goggles } from "../content/goggles.js";
import { HATS } from "../content/hats.js";
import { Cue } from "./song.js";
import { board, firework, line, picture, rocket, show } from "./fireworks.js";

const Z = 13.4, // where the row of chairs stands; everybody looks away from the house, over the fields and the sea
  SEAT = 0.45,
  FAR = 2.3, // how far one can jump from a kitchen chair
  NIGHT = 21.8,
  BAR = (4 * 60) / 108; // the music has four beats in a bar
const PAINT = ["#e2453c", "#3f8fd0", "#f0b430", "#4fae5c", "#a06cd0", "#f08a3c", "#e87aa8", "#3fb0a8", "#f4ecdf"];
const WORDS = ["Ti!", "Ni!", "Otte!", "Syv!", "Seks!", "Fem!", "Fire!", "Tre!", "To!", "En!"];
const GLOW = ["#ff5a7a", "#ff9d3c", "#ffd93b", "#6fd46a", "#4cc7e8", "#7d8bff", "#c77bff", "#ff8fc4", "#ffb050", "#fff2c8"];
const PICTURES = ["paw", "heart", "ice", "star", "duck", "present", "frog", "hat", "mushroom", "carrot"];
const CAKE = { x: 3.5, z: 15.6 },
  BUCKET = { x: -3.6, z: 16.2 };

export class NewYear {
  constructor(jul) {
    this.jul = jul;
    this.story = jul.story;
    this.game = jul.game;
    this.told = false; // Mormor has called
    this.flash = 0;
    this.shots = 0; // rockets
    this.M = [];
    this.specs = new Map(); // who wears goggles
  }
  /** The year that begins. */
  get year() {
    return this.jul.year + 1;
  }
  get done() {
    return this.game.state.done.nyt === this.year;
  }
  get due() {
    return this.told && !this.done && !this.on;
  }
  get y() {
    return this.game.world.ground.heightAt(0, Z);
  }
  async load() {
    const place = this.story.place;
    [this.cake, this.bucket] = await Promise.all([
      place.oneOf({ id: "kransekage", ...CAKE, yaw: 0.3 }),
      place.oneOf({ id: "rockets", ...BUCKET, yaw: 0.6 }),
      document.fonts?.load?.("800 40px Grandstander").catch(() => {}),
      this.chairs(this.count0(), this.done),
    ]);
  }
  wake() {
    const g = this.game,
      place = this.story.place;
    this.lamp = place.lights.add({ pos: v3(0, this.y + 3.4, Z + 6), color: "#ffffff", r: 17, k: () => this.flash });
    g.prop({ update: (dt) => (this.flash *= Math.exp(-2.6 * dt)) });
    g.act({ space: "island", pos: v3(-0.5, this.y, Z + 0.35), r: 1.5, h: 1.3, prio: 1.5, icon: "jump", label: "Hop op", when: () => this.set && (this.told || this.done) && !this.on && this.story.calm(), run: () => this.run() });
    if (this.cake) g.act({ space: "island", pos: this.cake.root.position, r: 1.35, h: 1.5, prio: 1, icon: "cookie", label: "Smag", when: () => this.cake.eaten < 12 && !this.on, run: () => this.taste() });
    if (this.bucket) g.act({ space: "island", pos: this.bucket.root.position, r: 1.5, h: 1.1, prio: 1, icon: "rocket", label: "Raket!", when: () => this.done && !this.on, run: () => this.launch() });
    let met = false;
    g.prop({
      update: () => {
        if (this.specs.size && !this.on && (g.space.id !== "island" || Math.hypot(g.player.pos.x, g.player.pos.z - Z) > 40)) this.bare();
        if (met || this.on || g.talking || g.cutscene || g.space.id !== "island" || !this.cake) return;
        if (this.cake.root.position.distanceTo(g.player.pos) > 3.2) return;
        met = true;
        g.muffin.actor.lookAt?.(() => this.cake.spot("cake"));
        g.tell("nyt_4", { prio: 1 });
      },
    });
  }
  /** It is the goal until they have jumped. */
  calls() {
    const g = this.game;
    if (g.goal?.icon === "jump") return true;
    const at = { x: -0.5, z: Z + 0.6 };
    g.goalLine = "nyt_2";
    g.setGoal({ icon: "jump", ...at });
    want(g, { pos: at, r: 1, press: "act", space: "island" });
    return true;
  }
  *taste() {
    const g = this.game,
      c = this.cake,
      at = c.spot("cake");
    g.hero.facePoint(at);
    g.hero.gesture("give");
    yield 0.35;
    c.eaten++;
    g.audio.sfx(["rabbit_munch_1", "rabbit_munch_2", "rabbit_munch_3"], { pos: at, gain: 0.8 });
    g.fx.burst(at, 10, { y: 0, spread: 0.16, speed: 1, size: 0.06, tile: [TILE.dot, TILE.paper], colors: ["#e9bd72", "#fffdf8", "#c98a3e"], life: 0.7, g: 4, add: 0 });
    g.hero.feel("joy");
    yield 0.5;
    if (g.muffin.dist(at) < 3) g.muffin.hop(2.4), g.audio.sfx("muffin_munch", { pos: g.muffin.pos, gain: 0.6 });
    if (c.eaten === 12) g.fx.hearts(at, 6, 0.2);
    yield 0.4;
  }
  /** After midnight there are as many as anybody wants. */
  *launch() {
    const g = this.game,
      b = this.bucket,
      from = b.spot("top");
    if (this.wear(g.hero) | this.wear(g.muffin.actor)) yield 0.5; // nobody lights anything without them
    g.hero.facePoint(from);
    g.hero.gesture("point");
    g.cam.behind(0, 0);
    yield 0.3;
    b.jiggle?.(1);
    const B = board(g, 40),
      to = B.at((Math.random() - 0.5) * 0.9, 0.42 + Math.random() * 0.2);
    g.sched.run(this.fire(from, to, B, 0.34));
    yield 0.25;
  }
  *fire(from, to, B, h) {
    const g = this.game,
      n = this.shots++;
    yield* rocket(g, from, to, { size: 1.1 });
    if (n % 4 === 3) firework(g, to, 0.85);
    else picture(g, PICTURES[(n - (n >> 2)) % PICTURES.length], to, B, { h });
    this.light(pick(GLOW), 1.6);
    for (const m of this.M) if (Math.random() < 0.35) this.kick(m, 1.4 + Math.random());
  }
  light(c, k = 2.4) {
    this.lamp?.c.set(c);
    this.flash = Math.max(this.flash, k);
    for (const s of this.specs.values()) s.burst(c);
    this.M.find((m) => m.who === "mormor")?.b.actor.glass.burst(c);
  }

  // --- "Briller på!" --------------------------------------------------------------------------------
  /** True if they had none on. (Mormor has.) */
  wear(actor, then) {
    const g = this.game,
      p = actor.puppet;
    if (!p || actor.glass || this.specs.has(p) || this.story.hat?.pup === p) return false;
    const pop = () => {
      g.audio.sfx(pick(["bubble_pop_1", "bubble_pop_2", "bubble_pop_3"]), { pos: actor.pos ?? actor.root.position, gain: 0.5, rate: 0.8 + Math.random() * 0.5 });
      then?.();
    };
    this.specs.set(p, new Goggles(p, undefined, pop));
    return true;
  }
  bare(...keep) {
    for (const [p, s] of this.specs) if (!keep.some((a) => a.puppet === p)) s.removeFromParent(), this.specs.delete(p);
  }
  /** They are for keeps, and lie among the hats from now on. */
  keep() {
    const s = this.game.state;
    this.bare(this.game.hero, this.game.muffin.actor);
    if (s.hats.includes("briller")) return;
    s.hats.push("briller");
    this.game.ui.toast({ ic: "hat", text: HATS.briller.name, sub: "Godt nytår!" });
    if (s.look.hat) return;
    this.bare(this.game.muffin.actor);
    s.look.hat = "briller";
    this.story.wearHat("briller");
    this.story.hat.t = 1;
  }

  // --- Chairs ---------------------------------------------------------------------------------------
  /** Who stands on which chair: the two of them in the middle, the others to both sides, and the nisser two and two. */
  seats(M) {
    const one = (id) => M.filter((m) => m.who === id),
      nisser = one("nisse");
    return [one("hero"), one("muffin"), one("mormor"), one("mos"), nisser.slice(0, 2), one("sol"), one("prut"), nisser.slice(2), one("graa")].filter((l) => l.length);
  }
  count0() {
    return this.seats(this.jul.cast()).length;
  }
  /** The middle of the row, and from how far away all of it is in the picture, with the bubble at the end. */
  row(fov) {
    const xs = this.M.filter((m) => m.seat !== undefined || m.who === "boble").map((m) => m.x),
      a = Math.min(...xs) - 0.45,
      b = Math.max(...xs) + 0.45;
    return [(a + b) / 2, clamp((b - a) / 2 / (Math.tan((fov * Math.PI) / 360) * this.game.engine.camera.aspect), 3.6, 9.5)];
  }
  static x(i) {
    return (i % 2 ? 1 : -1) * (0.5 + (i >> 1));
  }
  async chairs(n, there = false) {
    const g = this.game,
      place = this.story.place;
    if (this.set?.count >= n) return;
    if (this.set) g.props.delete(this.set), this.set.dispose();
    const old = this.set?.count ?? 0;
    this.set = await place.manyOf("chair", Array.from({ length: n }, (_, i) => ({ x: NewYear.x(i), y: g.world.ground.heightAt(NewYear.x(i), Z), z: Z, yaw: (((i * 0.618) % 1) - 0.5) * 0.16, tint: PAINT[i % PAINT.length], hidden: !there && i >= old })), "newyear");
  }
  /** One after the other they pop out of the grass. */
  *out() {
    const g = this.game,
      s = this.set;
    if (!s) return;
    const order = s.items.map((o, i) => [o, i]).filter(([o]) => o.hidden).sort((a, b) => a[0].x - b[0].x); // prettier-ignore
    for (const [o, i] of order) {
      g.sched.run(
        over(beat(g, 0.5), (t) => {
          s.set(i, { hidden: false, scale: Math.max(0.01, 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2) });
        }),
      );
      g.audio.sfx(pick(["bounce_1", "bounce_2"]), { pos: v3(o.x, o.y, o.z), gain: 0.4, rate: 1.2 + 0.09 * i });
      g.fx.dust(v3(o.x, o.y, o.z), 5, "grass", 0.8);
      yield beat(g, 0.17);
    }
    yield beat(g, 0.55);
    order.forEach(([, i]) => s.set(i, { hidden: false, scale: 1 }));
    this.story.place.solids("newyear", s.solids);
  }

  // --- Mormor calls ---------------------------------------------------------------------------------
  *invite() {
    const g = this.game,
      p = g.player,
      m = g.muffin,
      y = this.y,
      near = g.space.id === "island" && Math.hypot(p.pos.x, p.pos.z - Z) < 30;
    yield* this.story.waitFor(this.chairs(this.count0()));
    this.dusk();
    if (!near) {
      yield* g.say("nyt_2");
      this.set?.items.forEach((_, i) => this.set.set(i, { hidden: false }));
      if (this.set) this.story.place.solids("newyear", this.set.solids);
      this.told = true;
      return;
    }
    const tall = g.cam.portrait;
    yield* g.scene(
      function* () {
        m.mode = "scene";
        p.place(-0.75, Z + 2.5, Math.PI - 0.1);
        m.place(0.35, Z + 2.35, Math.PI + 0.1, null, "island");
        g.cam.cut(tall ? [-2.6, y + 1.7, Z + 7.4] : [-3.6, y + 1.5, Z + 5.6], [0, y + 1.0, Z - 1], tall ? 50 : 44);
        g.cam.faces = true;
        g.sched.run(g.cam.move(tall ? [-1.6, y + 1.6, Z + 6.9] : [-2.4, y + 1.4, Z + 5.3], [0, y + 1.05, Z - 1], { time: beat(g, 7), fov: tall ? 50 : 44 }));
        g.sched.run(this.out());
        yield* g.say("nyt_2", { actor: null });
        g.hero.feel("joy");
        m.actor.feel("joy");
        g.sched.run(function* () { for (let n = 0; n < 3; n++) (m.hop(3 + n * 0.5), yield beat(g, 0.55)); }.call(this)); // prettier-ignore
        g.audio.sfx("muffin_chirp_3", { pos: m.pos });
        yield beat(g, 1.1);
      }.call(this),
    );
    g.cam.faces = false;
    m.mode = "follow";
    g.cam.behind(Math.PI);
    this.told = true;
  }
  /** It gets dark now, and stays so until the child goes somewhere else. */
  dusk() {
    const g = this.game;
    this.jul.evening();
    g.mood.hour = NIGHT;
    g.mood.rate = 2.2;
  }

  // --- Into the new year ----------------------------------------------------------------------------
  *run() {
    const g = this.game;
    if (this.on) return;
    this.on = true;
    const again = this.done,
      ids = [];
    let feet = null;
    try {
      yield* this.story.waitFor(this.chairs(this.count0()));
      if (this.set?.items.some((o) => o.hidden)) yield* this.out();
      this.cast();
      for (const w of new Set(this.M.map((m) => (m.who === "hero" ? "mormor" : m.who)))) ids.push(`tael_${w}`, `nytaar_${w}`);
      if (g.did("epilogue")) ids.push("nytaar_holger");
      g.audio.preload("voice", [...ids, "nyt_1", "nyt_3", "nyt_5"]);
      g.audio.preload("music", ["nytaar"]);
      this.dusk();
      g.mood.tune = { set: null, fade: 1.2 };
      feet = g.sched.run(function* () { yield (dt) => this.step(dt); }.call(this)); // prettier-ignore
      yield* g.scene(this.up(again));
      if (!again) g.skyColour = Math.min(g.skyColour ?? 0, g.world.ground.owned.some(Boolean) ? 1 : 0); // in a new game the sky is still paper
      yield* this.count();
      yield* g.scene(this.leap());
      yield* this.rockets();
      yield* g.scene(this.name());
      this.keep();
    } finally {
      feet?.cancel();
      this.flying = false;
      this.cue?.s.stop?.(1.5);
      this.cue = null;
      g.still = 1;
      g.mood.tune = null;
      g.cam.faces = false;
      g.ui.lyric(null);
      g.skyColour = 1;
      this.bare(g.hero, g.muffin.actor);
      this.jul.off(this.M, false);
      this.M = [];
      this.on = false;
      g.cam.behind(0, 0.04);
    }
    g.sched.run(this.rest());
  }
  /** Half the night there is one more, somewhere out there. */
  *rest() {
    const g = this.game;
    for (let i = 0; i < 26; i++) {
      if (this.on || g.mood.hour !== NIGHT) return;
      if (g.space.outside && !g.player.ride && !g.cutscene) g.sched.run(show(g));
      yield 1.1 + Math.random() * 2.6;
    }
  }
  /** Everybody to their places in front of the chairs. */
  cast() {
    const g = this.game,
      J = this.jul,
      gr = g.world.ground,
      M = (this.M = J.cast()),
      seats = this.seats(M),
      on = new Set(seats.flat()),
      half = seats.length / 2;
    seats.forEach((l, i) =>
      l.forEach((m, k) => {
        m.x = NewYear.x(i) + (l.length > 1 ? (k ? 0.12 : -0.12) : 0);
        m.z = Z + 0.02 + (l.length > 1 ? (k ? 0.03 : -0.03) : 0);
        m.seat = i;
      }),
    );
    let n = 0;
    for (const m of M) {
      if (on.has(m)) continue;
      if (m.who === "boble") (m.x = (half % 1 ? 1 : -1) * (half + 0.55)), (m.z = Z - 0.1), (m.up = 0.42);
      else (m.x = (n % 2 ? 1 : -1) * (half + 0.1 + 0.55 * (n >> 1))), (m.z = Z + 0.75), n++; // the animals in front, at both ends
    }
    for (const m of J.giants()) M.push(m), (m.x = m.who === "fnug" ? half + 3.4 : -half - 4.4), (m.z = m.who === "fnug" ? Z - 0.6 : Z - 1.6);
    M.forEach((m, i) => {
      m.i = i;
      m.v = m.h = 0;
      m.yaw = m.seat === undefined ? 0 : Math.PI;
      m.ground = gr.heightAt(m.x, m.z) + (m.up ?? 0);
      m.at = { x: m.x, y: m.ground, z: m.seat === undefined ? m.z : Z + 0.72 };
      if (m.seat !== undefined) m.at.y = gr.heightAt(m.x, m.at.z);
      if (m.hero) g.player.place(m.at.x, m.at.z, m.yaw);
      else if (m.muffin) (g.muffin.mode = "scene"), (g.muffin.held = true), g.muffin.place(m.at.x, m.at.z, m.yaw, null, "island");
      else J.hold(m.b, m.at.x, m.at.z, m.yaw);
      m.b.actor.fresh = true;
      m.b.actor.feel?.("joy");
      m.b.actor.lookAt?.(null);
    });
    this.hero = M.find((m) => m.hero);
    return M;
  }
  kick(m, v) {
    if (m.h > 0.02) return;
    m.v = m.big ? v * 0.6 : v;
    m.b.actor.hopStretch?.(0.4);
  }
  /** Everybody's feet, once a frame: in the grass, on a seat or in the air. And their mouths. */
  step(dt) {
    const g = this.game,
      c = g.audio.ctx;
    for (const m of this.M) {
      const a = m.b.actor;
      if (m.v || m.h) {
        m.v -= 13 * dt;
        m.h = Math.max(0, m.h + m.v * dt);
        if (!m.h) a.land?.(clamp(-m.v / 6)), (m.v = 0);
      }
      const { x, y, z } = m.at,
        b = m.hero ? g.player : m.b;
      b.pos.set(x, y + m.h, z);
      b.vel.set(0, 0, 0);
      b.grounded = !this.flying && m.h < 0.05; // a chair is as good as the ground
      a.yaw = m.yaw;
      a.yawGoal = null;
      if (m.hero) (b.yaw = m.yaw), b.lastSafe.copy(b.pos);
      if (m.voice) {
        const v = m.voice.v,
          t = v.at && c?.state === "running" ? c.currentTime - v.at : g.time - m.voice.t0;
        a.puppet.talk = +(v.env?.[Math.max(0, Math.floor((t + 0.03) * 20))] ?? 0) / 9;
        if (t > v.duration) (a.puppet.talk = 0), (m.voice = null);
      }
    }
    return false;
  }
  /** All of them at once. Returns the voice that the others follow. */
  chorus(kind, loud) {
    const g = this.game,
      who = new Map();
    for (const m of this.M) {
      const id = `${kind}_${m.who}`;
      if (m.hero || !g.audio.man.voice[id]) continue;
      if (!who.has(id)) who.set(id, []);
      who.get(id).push(m);
    }
    const gain = Math.min(0.9, loud / Math.sqrt(who.size || 1));
    let lead = null;
    for (const [id, l] of who) {
      const v = g.audio.voice(id, { gain, pos: l[0].b.pos });
      lead ??= v;
      for (const m of l) m.voice = { v, t0: g.time };
    }
    return lead;
  }
  get sky() {
    return v3(0, this.y + 9, Z + 26);
  }
  /** Hop, hop, hop: everybody gets up on their chair, from the ends to the middle. */
  *up(again) {
    const g = this.game,
      gr = g.world.ground,
      y = this.y,
      tall = g.cam.portrait,
      L = this.M.filter((m) => m.seat !== undefined).sort((a, b) => Math.abs(b.x) - Math.abs(a.x) || b.x - a.x),
      [mid, far] = this.row(46);
    g.cam.cut(tall ? [1.5, y + 0.85, Z + 5.6] : [mid + far * 0.4, y + 0.75, Z + far + 0.9], [tall ? 0 : mid, y + (tall ? 1.15 : 0.95), Z], tall ? 52 : 46);
    g.cam.faces = true;
    g.sched.run(g.cam.move(tall ? [0.6, y + 0.9, Z + 5.2] : [mid + far * 0.1, y + 0.85, Z + far + 0.6], [tall ? 0 : mid, y + (tall ? 1.35 : 1.15), Z], { time: beat(g, 3.6), fov: tall ? 52 : 46 }));
    yield beat(g, 0.45);
    let left = L.length;
    for (const m of L) {
      const a = { ...m.at },
        top = gr.heightAt(m.x, Z) + SEAT;
      g.audio.sfx(pick(["jump_1", "jump_2"]), { pos: m.b.pos, gain: 0.3, rate: 0.9 + Math.random() * 0.5 });
      m.b.actor.hopStretch?.(0.8);
      g.sched.run(
        function* () {
          yield* over(beat(g, 0.46), (t) => {
            m.at.x = lerp(a.x, m.x, t);
            m.at.z = lerp(a.z, m.z, t);
            m.at.y = lerp(a.y, top, t) + 4 * 0.34 * t * (1 - t);
            m.yaw = Math.PI * (1 - ease.inOut(t));
          });
          m.b.actor.land?.(0.9);
          g.audio.sfx(`step_wood_${1 + (m.i % 5)}`, { pos: m.b.pos, gain: 0.6 });
          left--;
        }.call(this),
      );
      yield beat(g, L.length > 9 ? 0.15 : 0.22);
    }
    yield () => !left;
    g.muffin.actor.feel("joy");
    // "Briller på!" From the middle to the ends they snap on
    const mo = this.M.find((m) => m.who === "mormor"),
      line = L.sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).concat(this.M.filter((m) => m.seat === undefined)),
      say = !again && mo;
    if (say) {
      const at = tall ? [-0.35, y + 1.0, Z + 5.4] : [-0.1, y + 0.95, Z + 3.0],
        to = tall ? [-0.55, y + 1.15, Z] : [-0.35, y + 1.0, Z],
        fov = tall ? 42 : 46;
      g.cam.cut(at, to, fov);
      g.cam.faces = true;
      g.sched.run(g.cam.move([at[0], at[1], at[2] - 0.35], to, { time: beat(g, 4), fov }));
      for (const m of this.M) if (m !== mo) m.b.actor.lookAt?.(() => mo.b.actor);
      g.sched.run(g.say("nyt_5", { actor: mo.b.actor, mood: "joy" }));
      yield beat(g, 0.75);
    }
    for (const m of line) if (this.wear(m.b.actor, () => this.kick(m, 1.2))) yield beat(g, 0.09);
    for (const m of this.M) m.b.actor.lookAt?.(null);
    if (say) {
      yield beat(g, 0.35);
      mo.b.actor.fid = { kind: "glasses", t: 0 }; // she pushes hers up
      yield () => !g.talking;
    }
    g.audio.sfx("muffin_chirp_5", { pos: g.muffin.pos });
    for (const m of this.M) m.b.actor.lookAt?.(() => this.sky);
    yield beat(g, 0.5);
  }
  /** Ten, nine, eight … and whoever counts along makes the picture louder. */
  *count() {
    const g = this.game,
      p = g.player,
      cam = g.cam,
      y = this.y,
      tall = cam.portrait,
      free = p.lock();
    const S = [
      // from, to, fov, and how the number stands in the picture
      { t: -1, a: tall ? [[0, y + 1.55, 10.1], [0, y + 3.5, 17]] : [[0.5, y + 1.55, 10.5], [0.1, y + 2.9, 17]], b: tall ? [[0, y + 1.5, 10.3], [0, y + 3.6, 17]] : [[0.2, y + 1.5, 10.9], [0, y + 3.1, 17]], fov: 56, n: { y: 0.36, h: 0.46, far: 46 } },
      { t: 3, a: [[tall ? 1.4 : 2.6, y + 0.85, Z + (tall ? 5.8 : 5.0)], [0, y + (tall ? 1.95 : 1.75), Z - 1]], b: [[tall ? 0.8 : 1.4, y + 0.8, Z + (tall ? 5.5 : 4.6)], [0, y + (tall ? 1.95 : 1.8), Z - 1]], fov: 52, n: { y: tall ? 0.5 : 0.46, h: tall ? 0.34 : 0.42, far: tall ? 10 : 8.6 } },
      { t: 5, a: tall ? [[-0.34, y + 1.5, Z - 1.95], [-0.2, y + 3.3, Z + 8]] : [[0, y + 1.5, Z - 1.75], [0, y + 2.75, Z + 8]], b: tall ? [[-0.34, y + 1.5, Z - 1.75], [-0.2, y + 3.5, Z + 8]] : [[0, y + 1.5, Z - 1.5], [0, y + 2.95, Z + 8]], fov: 54, n: { y: 0.34, h: 0.5, far: 40 } },
      { t: 7, a: [[0.25, y + 0.72, Z + (tall ? 4.0 : 3.3)], [0, y + 1.55, Z - 0.6]], b: [[0, y + 0.72, Z + (tall ? 3.2 : 2.5)], [0, y + 1.45, Z - 0.6]], fov: 50, n: { y: 0.5, h: 0.4, far: tall ? 8 : 6.8 } },
    ];
    g.hush();
    const lead = this.chorus("tael", 1.3);
    let t = 0,
      wait = 0,
      n = 0,
      shot = -1,
      nudged = false;
    const now = (dt) => {
      const c = g.audio.ctx;
      if (lead && !lead.started && (wait += dt) < 1.5) return 0;
      return lead?.at && c?.state === "running" && !g.fast ? c.currentTime - lead.at : t + dt * (g.fast ? 40 : 1);
    };
    try {
      yield (dt) => {
        t = now(dt);
        while (shot + 1 < S.length && t >= S[shot + 1].t) {
          const { a, b, fov } = S[++shot];
          cam.cut(a[0], a[1], fov);
          cam.faces = true;
          g.sched.run(cam.move(b[0], b[1], { time: (S[shot + 1]?.t ?? 11) - Math.max(0, S[shot].t), fov, easing: (k) => k }));
        }
        const press = g.input.pressed.has("act") || g.input.pressed.has("jump");
        while (n < 10 && t >= 0.13 + n) this.number(n++, S[shot].n);
        if (t < 9.2) {
          if (press) this.kick(this.hero, 2.3), g.audio.sfx("jump_1", { gain: 0.3, rate: 1.3 });
          return false;
        }
        if (!g.button) {
          g.button = { icon: "jump", label: "HOP!", pulse: true, solo: true };
          want(g, { press: "act", song: true });
          if (g.input.mode !== "touch") g.ui.hint("act");
        }
        if (t > 10.35) g.ui.lyric("HOP!", "#ffd93b", 0.3);
        if (t > 12.6 && !nudged) (nudged = true), g.sched.run(g.say("nyt_3", { mood: "joy" }));
        return press || t > 16.5 || (g.fast && t > 11);
      };
    } finally {
      g.button = null;
      g.ui.hint(null);
      g.ui.lyric(null);
      want(g, null);
      free();
    }
  }
  /** A number stands in the sky, and paints a little of it. */
  number(i, { y, h, far }) {
    const g = this.game,
      c = GLOW[i];
    for (const fire of line(g, `${10 - i}`, { y, h, far, step: 0.07, color: c, life: 1.12, drag: 8, embers: 0.3 })) fire();
    if (i < 9) g.audio.sfx("firework_up", { gain: 0.16, delay: 0.4 });
    this.light(c, 2.6);
    g.skyColour = Math.max(g.skyColour ?? 1, (i + 1) / 10);
    g.ui.lyric(WORDS[i], c, 0.35);
    for (const m of this.M) this.kick(m, 0.7 + 0.1 * i + 0.4 * Math.random());
  }
  /** For a moment they hang in the air, between two years. */
  *leap() {
    const g = this.game,
      gr = g.world.ground,
      y = this.y,
      tall = g.cam.portrait,
      cue = (this.cue = new Cue(g, "nytaar")),
      [mid, far] = this.row(52);
    g.talking?.stop();
    g.cam.cut(tall ? [0.5, y + 0.42, Z + 6.6] : [mid + 0.9, y + 0.36, Z + far + 2.1], [tall ? 0 : mid, y + (tall ? 1.75 : 1.5), Z + 0.4], tall ? 54 : 52);
    g.cam.faces = true;
    g.sched.run(g.cam.move(tall ? [0.1, y + 0.4, Z + 6.2] : [mid + 0.1, y + 0.34, Z + far + 1.9], [tall ? 0 : mid, y + (tall ? 1.6 : 1.35), Z + 1.2], { time: beat(g, 3), fov: tall ? 54 : 50 }));
    for (const m of this.M) {
      const far = m.big ? 1 : FAR + (Math.random() - 0.5) * 0.3 + (m.hero ? 0.25 : 0);
      m.from = { ...m.at, y: m.at.y + m.h };
      m.v = m.h = 0;
      m.to = { x: m.x * (m.big ? 1 : 1.12), z: m.z + far };
      m.to.y = gr.heightAt(m.to.x, m.to.z) + (m.up ?? 0);
      m.high = m.hero ? 0.95 : m.big ? 0.6 : 0.62 + Math.random() * 0.3;
      const a = m.b.actor;
      a.hopStretch?.(1.1);
      a.gesture?.("cheer", { hold: true });
      a.feel?.("joy");
    }
    g.audio.sfx("jump_2", { gain: 0.6 });
    let u = 0,
      lit = 0;
    this.flying = true;
    const T = beat(g, 2.35);
    yield (dt) => {
      u = Math.min(1, u + dt / T);
      const s = u + 0.148 * Math.sin(TAU * u); // up quickly, hang, down quickly
      g.still = 1 - 0.78 * Math.sin(Math.PI * u) ** 2;
      for (const m of this.M) {
        const { from: a, to: b } = m;
        m.at.x = lerp(a.x, b.x, s);
        m.at.z = lerp(a.z, b.z, s);
        m.at.y = lerp(a.y, b.y, s) + 4 * m.high * s * (1 - s);
      }
      while (u > 0.06 + lit * 0.12 && lit < 8) {
        const B = board(g, 30);
        firework(g, B.at([-0.6, 0.55, 0.05, -0.85, 0.85, -0.3, 0.35, 0][lit], [0.62, 0.7, 0.86, 0.4, 0.45, 0.8, 0.5, 0.7][lit]), 0.75);
        this.light(GLOW[lit], 2.6);
        lit++;
      }
      return u >= 1;
    };
    // Down in the new one
    this.flying = false;
    g.still = 1;
    g.mark("nyt", this.year);
    g.keep?.();
    for (const m of this.M) {
      m.b.actor.land?.(1.3);
      if (!m.big) g.fx.dust(m.b.pos, 5, "grass", 1);
    }
    g.cam.shake(0.45);
    g.audio.sfx("land_hard", { gain: 0.6 });
    g.audio.sfx("color_wave", { gain: 0.7 });
    gr.growYard(64, 17);
    g.fx.ring(this.hero.b.pos, "#fff2c8", 3, 0.1, 0.9);
    this.chorus("nytaar", 1.4);
    for (const m of this.M) this.kick(m, 1.5 + Math.random() * 1.5);
    g.fx.confetti(v3(0, y, Z + FAR), 130, 2.6, 5);
    yield beat(g, 1.25);
    // … and there it stands, over the sea
    const verse = cue.s.markers?.verse ?? 4.54;
    g.cam.cut([0.6, y + 2.5, Z - 2.7], [0, y + (tall ? 4.6 : 3.5), Z + 8], 58);
    g.sched.run(g.cam.move([0.3, y + 3.1, Z - 3.6], [0, y + (tall ? 4.9 : 3.8), Z + 8], { time: beat(g, 5), fov: 58 }));
    for (const m of this.M) m.b.actor.release?.("cheer"), m.b.actor.lookAt?.(() => this.sky);
    yield beat(g, 0.12);
    this.write(`${this.year}`, { step: 0.08, y: 0.44, h: 0.36, wide: 0.8, life: 4.2 }, 0.13);
    if (g.did("epilogue")) {
      yield beat(g, 0.9);
      g.audio.sfx("giant_step", { gain: 0.5 });
      g.cam.shake(0.5);
      g.sched.run(g.say("nytaar_holger", { actor: null, far: true, loud: true }));
      for (const m of this.M) this.kick(m, 1.8);
    }
    yield* cue.at(verse - 0.1);
  }
  /** Letter by letter across the sky. */
  write(text, o, gap, then = null) {
    const g = this.game,
      L = line(g, text, { color: GLOW, ...o });
    g.sched.run(
      function* () {
        for (let i = 0; i < L.length; i++) {
          L[i]({ life: (o.life ?? 3) + (L.length - 1 - i) * gap });
          this.light(GLOW[i % GLOW.length], 2);
          then?.(i);
          yield beat(g, gap);
        }
      }.call(this),
    );
    return L.length * gap;
  }
  /** "Skuld gammel venskab", and the child sets fire to the sky. */
  *rockets() {
    const g = this.game,
      p = g.player,
      y = this.y,
      tall = g.cam.portrait,
      cue = this.cue,
      until = (cue.s.markers?.chorus ?? 22.32) - 2.3,
      free = p.lock();
    g.cam.cut([1.1, y + 1.35, Z - 2.3], [0, y + (tall ? 3.9 : 3.3), Z + 8], 58);
    g.sched.run(g.cam.move([-0.9, y + 1.3, Z - 2.3], [0, y + (tall ? 4.0 : 3.4), Z + 8], { time: 17, fov: 58 }));
    g.button = { icon: "rocket", label: "RAKET!", pulse: true, solo: true };
    want(g, { press: "act", song: true });
    if (g.input.mode !== "touch") g.ui.hint("act");
    let idle = 0,
      cool = 0,
      n = 0;
    try {
      yield (dt) => {
        idle += dt;
        cool -= dt;
        const press = g.input.pressed.has("act") || g.input.pressed.has("jump");
        if ((press && cool <= 0) || idle > (n ? 3.4 : 4.6) || (g.fast && idle > 0.05)) {
          if (press) g.ui.hint(null), this.hero.b.actor.gesture("throw", { speed: 1.2 });
          idle = 0;
          cool = 0.28;
          n++;
          const B = board(g, 42),
            to = B.at((((n * 0.618) % 1) - 0.5) * (tall ? 1.1 : 1.3), 0.2 + 0.54 * ((n * 0.382) % 1)),
            x = (((n * 0.755) % 1) - 0.5) * 5,
            z = Z + 6 + Math.random() * 2;
          g.sched.run(this.fire(v3(x, g.world.ground.heightAt(x, z), z), to, B, tall ? 0.27 : 0.46));
        }
        return cue.now > until || n >= 40 || (g.fast && n > 2);
      };
    } finally {
      g.button = null;
      g.ui.hint(null);
      want(g, null);
      free();
    }
  }
  /** And then the sky knows the child's name. */
  *name() {
    const g = this.game,
      y = this.y,
      tall = g.cam.portrait,
      cue = this.cue,
      M = cue.s.markers ?? {},
      chorus = M.chorus ?? 22.32,
      tag = M.tag ?? 40.14,
      h = this.hero.b,
      name = (g.state.name || "GODT NYTÅR").toLocaleUpperCase("da");
    // Two faces that look up, close together
    const mu = this.M.find((m) => m.muffin);
    mu.at.x = this.hero.at.x + 0.64;
    mu.b.actor.fresh = true;
    yield 0.02;
    const m = g.muffin.pos,
      see = (far) => {
        const e = [(h.pos.x + m.x) / 2 + 0.1, y + 0.58, h.pos.z + far];
        return [e, g.cam.fit(e, [[h.pos.x, h.pos.y + 0.98, h.pos.z, 0.24], [h.pos.x, h.pos.y + 0.7, h.pos.z, 0.24], [m.x, m.y + 0.66, m.z, 0.24], [m.x, m.y + 0.36, m.z, 0.24]])];
      },
      [a, A] = see(tall ? 2.6 : 2.0),
      [b, C] = see(tall ? 2.3 : 1.7);
    g.cam.cut(a, A.look, A.fov);
    g.cam.faces = true;
    g.sched.run(g.cam.move(b, C.look, { time: beat(g, 2.6), fov: C.fov }));
    g.hero.feel("love");
    g.muffin.actor.feel("love");
    // The last rockets, in their goggles
    for (const c of [2, 6, 3, 0, 4]) {
      this.light(GLOW[c], 2);
      g.audio.sfx(pick(["firework_burst_1", "firework_burst_2", "firework_burst_3"]), { gain: 0.35 });
      yield* cue.at(Math.min(cue.now + 0.42, chorus - 0.12));
    }
    yield* cue.at(chorus - 0.12);
    g.cam.cut([0.4, y + 1.15, Z - 1.2], [0, y + (tall ? 4.4 : 3.6), Z + 9], 58);
    g.sched.run(g.cam.move([0.1, y + 1.5, Z - 2.6], [0, y + (tall ? 4.6 : 3.8), Z + 9], { time: beat(g, 10), fov: 58 }));
    yield beat(g, 0.12);
    const B = board(g, 46),
      LONG = BAR * 4.3,
      gap = Math.min(BAR / 4, (BAR * 2.6) / name.length),
      all = this.write(name, { y: 0.4, h: 0.4, wide: 0.86, step: name.length < 6 ? 0.075 : name.length < 9 ? 0.085 : 0.1, life: LONG - gap * name.length, embers: 0.5 }, gap, () => {
        for (const m of this.M) if (Math.random() < 0.6) this.kick(m, 1.2 + Math.random());
      });
    yield beat(g, all + 0.2);
    g.hero.feel("joy");
    for (const m of this.M) m.b.actor.gesture?.("cheer", { hold: true });
    // Hearts and sparks round it for as long as it stands
    for (let i = 0; cue.now < chorus + BAR * 3.8 && !g.fast; i++) {
      const x = [-0.86, 0.86, -0.5, 0.5][i % 4] * (tall ? 0.85 : 1);
      if (i < 2) picture(g, "heart", B.at(x, 0.8), B, { h: tall ? 0.15 : 0.22, life: 2.6 });
      else firework(g, B.at(x + (Math.random() - 0.5) * 0.2, [0.02, 0.1, 0.84, 0.8][i % 4]), 0.55);
      this.light(GLOW[i % 10], 1.8);
      yield BAR / 4;
    }
    yield* cue.at(chorus + BAR * 4.4);
    // Mormor has something to say to one of them
    const mo = this.M.find((m) => m.who === "mormor");
    if (mo) {
      const turn = { h: this.hero.yaw, m: mo.yaw },
        a = yawTo(h.pos, mo.b.pos),
        d = v3(mo.b.pos.x - h.pos.x, 0, mo.b.pos.z - h.pos.z).normalize();
      // Two steps closer while nobody looks
      mo.at.x = h.pos.x + d.x * 0.78;
      mo.at.z = h.pos.z + d.z * 0.78;
      this.hero.yaw = a * 0.8 + 0.2 * turn.h;
      mo.yaw = yawTo(mo.at, h.pos);
      for (const m of [this.hero, mo]) (m.b.actor.fresh = true), m.b.actor.stopGestures?.();
      h.actor.lookAt(() => mo.b.actor);
      mo.b.actor.lookAt?.(() => h.actor);
      yield 0.02;
      const c = [(h.pos.x + mo.at.x) / 2, y, (h.pos.z + mo.at.z) / 2];
      g.cam.cut([c[0] + 0.35, y + 0.95, c[2] + (tall ? 3.1 : 2.4)], [c[0], y + 0.82, c[2]], 36);
      g.cam.faces = true;
      g.sched.run(g.cam.move([c[0] + 0.1, y + 0.92, c[2] + (tall ? 2.8 : 2.1)], [c[0], y + 0.84, c[2]], { time: beat(g, 5), fov: 36 }));
      mo.b.actor.gesture?.("hug", { hold: true });
      yield* g.say("nyt_1", { actor: mo.b.actor, mood: "love" });
      h.actor.feel("love");
      h.actor.gesture("hug", { hold: true });
      g.fx.hearts(v3(c[0], y, c[2]), 6, 1.1);
      this.light("#ffb0c8", 1.8);
      yield* cue.at(Math.min(tag - 0.1, chorus + BAR * 7));
      for (const m of [this.hero, mo]) m.b.actor.release?.("hug");
      this.hero.yaw = turn.h;
      mo.yaw = turn.m;
      for (const m of [this.hero, mo]) m.b.actor.lookAt?.(() => this.sky);
    }
    yield* cue.at(tag - 0.1);
    // The whole island sees it
    g.cam.cut([tall ? 9 : 17, y + 5.5, Z + 30], [0, y + (tall ? 11 : 8.5), 0], 56);
    g.sched.run(g.cam.move([tall ? 6 : 12, y + 6.5, Z + 34], [0, y + (tall ? 12 : 9.5), 0], { time: beat(g, 9), fov: 56 }));
    yield beat(g, 0.1);
    for (const m of this.M) m.b.actor.gesture?.("cheer", { hold: true });
    const W = board(g, 74);
    for (let i = 0; i < 15; i++) {
      firework(g, W.at((((i * 0.618) % 1) - 0.5) * 1.7, 0.2 + 0.66 * ((i * 0.382) % 1)), i % 3 ? 1.5 : 2.1);
      this.light(GLOW[i % 10], 2.6);
      yield beat(g, 0.17);
    }
    yield* cue.at((M.end ?? 42.76) - 0.1);
    picture(g, "heart", W.at(0, 0.42), W, { h: tall ? 0.34 : 0.62, life: 4.4, drag: 3.4 });
    yield beat(g, 3.6);
    for (const m of this.M) m.b.actor.release?.("cheer");
  }
}
