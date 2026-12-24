// The animals in the shop and what they like best. A happy animal sprinkles stardust.
import { wander } from "../game/body.js";
import { item, hold, toss } from "../game/items.js";
import { use, want, meet, beat, flat, yawTo, over, until, all, pick, v3, TILE, reward } from "./kit.js";

const WHO = ["nulle", "boelle", "frumis", "pip", "pop", "kaptajn"];

export class Pets {
  constructor(home) {
    this.home = home;
    this.g = home.game;
    this.b = {};
    this.needs = {};
    this.busy = false;
  }
  get shop() {
    return this.home.shop;
  }
  async load() {
    const g = this.g;
    await Promise.all(WHO.map(async (n) => (this.b[n] = await g.bring(n, { space: "shop", radius: 0.2, speed: n === "boelle" ? 2.6 : 1.1 }))));
  }
  setup() {
    for (const n of WHO) this.settle(n);
    if (this.g.did("brush")) this.newNeeds();
    this.g.on("space", (id) => {
      if (id === "shop" && this.g.did("brush") && !this.busy && this.g.time - (this.last ?? -99) > 60) this.newNeeds();
    });
  }
  settle(n) {
    const b = this.b[n],
      s = this.shop.spot(n);
    b.at(s);
    b.space = "shop";
    b.solid = n !== "kaptajn";
    if (n === "kaptajn") {
      b.held = true;
      b.pos.set(s.x, s.y, s.z);
      b.brain = null;
    } else if (n === "frumis") {
      b.actor.lying = 1;
      b.brain = null;
      b.held = s.y > 0.2;
      if (b.held) b.pos.set(s.x, s.y, s.z);
    } else b.brain = wander(s, n === "boelle" ? 1.1 : 0.45, { pause: [2, 7], speed: n === "boelle" ? 1.8 : 0.7, hop: 0.15 });
  }
  /** Two or three animals have a wish each time the child comes home. */
  newNeeds() {
    const g = this.g;
    this.last = g.time;
    const all = ["boelle", "frumis", "pip", "kaptajn", "nulle"].filter((n) => !this.needs[n]);
    const fresh = g.did("cared_all") ? [] : all.filter((n) => !g.state.cared[n]);
    const list = [...fresh, ...all.sort(() => Math.random() - 0.5)].filter((n, i, l) => l.indexOf(n) === i).slice(0, 3);
    for (const n of list) this.wish(n);
  }
  wish(n) {
    const g = this.g,
      b = this.b[n],
      W = {
        nulle: { icon: "carrot", label: "Gulerod", run: () => this.feed() },
        boelle: { icon: "ball", label: "Kast", run: () => this.play(), say: "pet_1" },
        frumis: { icon: "comb", label: "Børst", run: () => this.groom(), say: "pet_2" },
        pip: { icon: "wash", label: "Vask", run: () => this.wash(), say: "pet_3" },
        kaptajn: { icon: "cookie", label: "Kiks", run: () => this.treat(), say: "pet_4" },
      }[n];
    if (n === "pip") this.b.pip.actor.dirty = this.b.pop.actor.dirty = 1;
    const off = g.act({
      space: "shop", pos: () => b.pos, r: 1.5, icon: W.icon, label: W.label, h: (b.actor.headHeight ?? 0.4) + 0.45, prio: 0.4, when: () => !this.busy && !this.home.story.locked,
      run: function* () {
        this.busy = true;
        const free = g.player.lock();
        try {
          if (W.say && !g.state.cared[n]) g.tell(W.say, { prio: 2 });
          yield* W.run();
          this.end(n);
        } finally {
          free();
          this.busy = false;
        }
        const m = this.home.mormor.actor;
        if (!g.did("told_good") && WHO.filter((k) => g.state.cared[k]).length >= 3) {
          g.mark("told_good");
          m.feel("love");
          g.tell("pet_5", { prio: 1 });
        }
      }.bind(this),
    });
    const wish = { off, icon: W.icon, t: Math.random() * 3 };
    this.needs[n] = wish;
    wish.show = g.prop({
      update: (dt) => {
        wish.t -= dt;
        if (wish.t < 0 && g.space.id === "shop" && !g.cutscene) {
          wish.t = 3.2;
          g.fx.emote(b.actor, TILE.heart, { color: "#ff8fb0", y: (b.actor.headHeight ?? 0.4) + 0.3, size: 0.24, life: 1.5 });
        }
      },
    });
  }
  /** After a kindness: hearts, dust, and the wish is gone. */
  end(n) {
    const g = this.g,
      b = this.b[n],
      w = this.needs[n];
    w?.off();
    if (w) g.props.delete(w.show);
    delete this.needs[n];
    g.state.cared[n] = (g.state.cared[n] ?? 0) + 1;
    g.stats.pets++;
    b.actor.feel("love");
    if (g.state.cared[n] > 1) g.tell(pick(["yes_1", "yes_2", "yes_3"]), { actor: this.home.mormor.actor });
    g.sched.run(reward(g, b.pos, 0.34, 14));
    g.keep();
    this.g.hook("cared", n);
  }
  /** Scratch somebody behind the ear, `n` times. */
  *strokes(n, times = 3) {
    const g = this.g,
      b = this.b[n],
      p = g.player;
    b.stop();
    const brain = b.brain;
    b.brain = null;
    for (let i = 0; i < times; i++) {
      yield* use(g, { pos: () => b.pos, icon: "hand", label: "Klø", r: 1.6, h: 0.75, goal: i ? false : undefined });
      p.yaw = yawTo(p.pos, b.pos);
      g.hero.gesture("pet", { speed: 1.25 });
      b.actor.face(yawTo(b.pos, p.pos) + 0.7);
      yield beat(g, 0.28);
      b.actor.feel(i === times - 1 ? "love" : "joy");
      b.actor.petted = 1;
      b.actor.hopStretch?.(0.5);
      g.fx.hearts(b.pos, 2 + i, 0.4);
      g.audio.sfx("heart_pop", { pos: b.pos, rate: 1 + i * 0.12 });
      yield beat(g, 0.45);
    }
    b.actor.petted = 0;
    b.brain = brain;
  }
  *feed() {
    const g = this.g,
      b = this.b.nulle,
      p = g.player,
      c = item("carrot", 1.1);
    b.stop();
    meet(g, b.actor);
    const drop = hold(g, c, { rot: [0.3, 0, 0.4] });
    g.hero.gesture("give");
    yield beat(g, 0.5);
    drop();
    const m = v3(b.pos.x, b.pos.y + 0.22, b.pos.z).lerp(p.pos, 0.25);
    m.y = b.pos.y + 0.22;
    yield* toss(g, c, p.pos.clone().add(v3(0, 0.5, 0)), m, { time: 0.35, height: 0.2, spin: 0, keep: true });
    b.actor.eat = 1;
    for (let i = 0; i < 4; i++) {
      yield beat(g, 0.38);
      g.audio.sfx(["rabbit_munch_1", "rabbit_munch_2", "rabbit_munch_3"], { pos: b.pos });
      c.scale.multiplyScalar(0.76);
      g.fx.burst(m, 4, { y: 0, tile: TILE.crumb, color: "#ff8a2b", size: 0.06, speed: 1, g: 6, add: 0 });
    }
    c.removeFromParent();
    b.actor.eat = 0;
    b.hop(3.5);
    // Muffin has to know what is so good about them
    const mu = g.muffin;
    if (!mu.on || g.fast || (this.fed = (this.fed ?? 0) + 1) % 3 !== 1) return;
    mu.go(m.x, m.z, { speed: 3, near: 0.32, timeout: 2 });
    yield* until(() => !mu.target, 2);
    mu.actor.facePoint(g.engine.camera.position);
    for (let i = 0; i < 3; i++) {
      g.audio.sfx(["rabbit_munch_1", "rabbit_munch_3"], { pos: mu.pos, rate: 0.8, gain: 0.7 });
      mu.actor.hopStretch?.(0.4);
      g.fx.burst(mu.pos, 3, { y: 0.35, tile: TILE.crumb, color: "#ff8a2b", size: 0.06, speed: 1, g: 6, add: 0 });
      yield 0.24;
    }
    yield* g.say("muf_14", { actor: mu.actor, mood: "sad" });
    mu.hop(3);
  }
  /** Throw the ball; Bølle brings it back, twice. */
  *play() {
    const g = this.g,
      b = this.b.boelle,
      p = g.player,
      ball = (this.ball ??= item("ball", 1)),
      s = this.shop.spot("toys"),
      brain = b.brain;
    b.brain = null;
    b.actor.wag = 1;
    try {
      for (let i = 0; i < 2; i++) {
        b.stop();
        meet(g, b.actor);
        g.audio.sfx(pick(["dog_bark_1", "dog_bark_2", "dog_bark_3"]), { pos: b.pos });
        b.hop(3);
        const drop = hold(g, ball, {});
        yield beat(g, 0.5);
        g.hero.gesture("throw", { speed: 1.1 });
        yield beat(g, 0.22);
        drop();
        const o = this.shop.origin,
          a = i ? 1 : -1,
          to = v3(o.x + a * 2 + (Math.random() - 0.5), 0.13, o.z + 1.4 + Math.random() * 1.2);
        g.sched.run(toss(g, ball, p.pos.clone().add(v3(0, 0.8, 0)), to, { time: 0.75, height: 1.1, keep: true }));
        yield beat(g, 0.3);
        b.go(to.x, to.z, { speed: 4.6, near: 0.32, timeout: 4 });
        g.audio.sfx("ball_bounce", { pos: to, delay: 0.45 });
        yield* until(() => !b.target, g.fast ? 0.02 : 4);
        yield* until(() => ball.position.y < 0.2, 1);
        // Back with it, very proud
        const mouth = { update: () => ball.position.set(b.pos.x + Math.sin(b.yaw) * 0.3, b.pos.y + 0.24 + (b.actor.offset?.y ?? 0), b.pos.z + Math.cos(b.yaw) * 0.3) };
        g.props.add(mouth);
        b.go(p.pos.x + Math.sin(p.yaw) * 0.8, p.pos.z + Math.cos(p.yaw) * 0.8, { speed: 3.4, near: 0.3, timeout: 5 });
        yield* until(() => !b.target, g.fast ? 0.02 : 5);
        g.props.delete(mouth);
        b.actor.facePoint(p.pos);
        ball.position.y = 0.13;
        g.audio.sfx("dog_pant_loop", { pos: b.pos, gain: 0.5 }).stop?.(1.2);
        g.hero.gesture("cheer");
        yield beat(g, 0.5);
      }
      b.hop(4.5);
      g.audio.sfx("dog_bark_1", { pos: b.pos });
    } finally {
      b.actor.wag = 0.3;
      b.brain = brain;
      ball.position.set(s.x, 0.13, s.z);
    }
  }
  *groom() {
    const g = this.g,
      b = this.b.frumis,
      p = g.player,
      drop = hold(g, item("comb", 1), { rot: [0, 0, 0] });
    const purr = g.audio.sfx("cat_purr_loop", { loop: true, pos: b.pos, gain: 0.8 });
    b.actor.purr = 1;
    try {
      p.yaw = yawTo(p.pos, b.pos);
      for (let i = 0; i < 4; i++) {
        g.hero.gesture("pet", { speed: 1.3 });
        yield beat(g, 0.3);
        g.audio.sfx("cloth_flap", { gain: 0.35, rate: 1.5, pos: b.pos });
        b.actor.hopStretch?.(0.4);
        g.fx.puff(v3(b.pos.x, b.pos.y + 0.15, b.pos.z), { color: "#fff2e2", n: 4, size: 0.12, speed: 0.6, life: 1.6, up: 0.4 });
        yield beat(g, 0.5);
      }
      g.audio.sfx(["cat_meow_1", "cat_meow_2"], { pos: b.pos });
      g.fx.burst(b.pos, 12, { tile: TILE.spark, size: 0.2, speed: 1.4 });
      yield beat(g, 0.5);
    } finally {
      purr.stop(0.8);
      b.actor.purr = 0;
      drop();
    }
  }
  *wash() {
    const g = this.g,
      p = g.player,
      tub = this.shop.spot("washIn"),
      two = [this.b.pip, this.b.pop],
      brains = two.map((b) => b.brain),
      home = two.map((b) => b.pos.clone());
    two.forEach((b) => ((b.brain = null), b.stop()));
    const water = g.audio.sfx("water_pour", { pos: tub, gain: 0.7 });
    try {
      // Hop, hop, plop
      for (let i = 0; i < 2; i++) {
        const b = two[i],
          a = b.pos.clone(),
          to = v3(tub.x + (i ? 0.17 : -0.17), tub.y + 0.02, tub.z);
        b.held = true;
        b.actor.gesture?.("hop");
        yield* over(beat(g, 0.5), (t) => {
          b.actor.pos.lerpVectors(a, to, t);
          b.actor.pos.y += Math.sin(Math.PI * t) * 0.6;
        });
        b.actor.facePoint(p.pos);
        g.audio.sfx("splash_big", { pos: tub, gain: 0.35, rate: 1.5 });
        g.fx.splash(to, 0.4, to.y + 0.1);
        g.audio.sfx(["guinea_wheek_1", "guinea_wheek_2", "guinea_wheek_3"], { pos: tub });
      }
      yield* walkNear(g, tub);
      const drop = hold(g, item("sponge", 1), { rot: [0, 0, 0] });
      for (let i = 0; i < 5; i++) {
        g.hero.gesture("pet", { speed: 1.5 });
        g.audio.sfx(["scrub_1", "scrub_2", "scrub_3"], { pos: tub });
        for (let k = 0; k < 9; k++) g.fx.add({ x: tub.x + (Math.random() - 0.5) * 0.6, y: tub.y + 0.15 + Math.random() * 0.2, z: tub.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.4, vy: 0.35 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.4, sway: 0.4, life: 1.4 + Math.random(), size: 0.1 + Math.random() * 0.12, tile: TILE.bubble, color: "#ffffff", add: 0.2 });
        two.forEach((b) => (b.actor.dirty = Math.max(0, 1 - (i + 1) / 5)));
        two[i % 2].actor.hopStretch?.(0.6);
        yield beat(g, 0.42);
      }
      drop();
      for (let i = 0; i < 2; i++) {
        const b = two[i],
          a = b.pos.clone(),
          to = home[i];
        yield* over(beat(g, 0.5), (t) => {
          b.actor.pos.lerpVectors(a, to, t);
          b.actor.pos.y += Math.sin(Math.PI * t) * 0.6;
        });
        b.held = false;
        b.actor.gesture?.("shake");
        g.fx.burst(b.pos, 14, { y: 0.2, tile: TILE.drop, color: "#cdeeff", size: 0.08, speed: 2.6, add: 0.2 });
        g.audio.sfx("guinea_wheek_2", { pos: b.pos });
      }
    } finally {
      water?.stop?.(0.3);
      two.forEach((b, i) => {
        b.held = false;
        b.brain = brains[i];
        b.actor.dirty = 0;
      });
    }
    g.state.cared.pop = 1;
  }
  *treat() {
    const g = this.g,
      b = this.b.kaptajn,
      p = g.player,
      c = item("cookie", 1.2),
      drop = hold(g, c, {});
    p.yaw = yawTo(p.pos, b.pos);
    g.hero.gesture("give");
    yield beat(g, 0.45);
    drop();
    yield* toss(g, c, p.pos.clone().add(v3(0, 0.6, 0)), b.pos.clone().add(v3(0, 0.25, 0)), { time: 0.4, height: 0.3 });
    b.actor.eat = 1;
    g.audio.sfx("apple", { pos: b.pos, rate: 1.3 });
    g.fx.burst(b.pos, 10, { y: 0.25, tile: TILE.crumb, color: "#d99a50", size: 0.06, add: 0, g: 6, speed: 1.4 });
    yield beat(g, 0.7);
    b.actor.eat = 0;
    this.kap = (this.kap ?? 0) + 1;
    yield* all(
      g.say(["kap_3", "kap_1", "kap_2", g.stats.farts > 3 ? "kap_4" : "kap_1"][(this.kap - 1) % 4], { mood: "proud" }),
      // A lap of honour round the lamp
      (function* () {
        const o = b.pos.clone(),
          m = v3(p.pos.x, 0, p.pos.z);
        b.actor.fly = 1;
        g.audio.sfx(["wing_1", "wing_2"], { pos: b.pos });
        yield* over(beat(g, 2.6), (t) => {
          const a = t * Math.PI * 2,
            r = Math.sin(Math.PI * t);
          b.actor.pos.set(o.x + (m.x - o.x) * r + Math.cos(a) * r * 1.2, o.y + 0.5 * r, o.z + (m.z - o.z) * r + Math.sin(a) * r * 1.2);
          b.actor.yaw = -a;
        });
        b.actor.fly = 0;
        b.actor.pos.copy(o);
      })(),
    );
    g.hero.gesture("cheer");
    g.audio.sfx("ui_star", { gain: 0.5 });
  }
}
function* walkNear(g, q) {
  const p = g.player,
    d = flat(p.pos, q);
  if (d < 1.25) {
    p.yaw = yawTo(p.pos, q);
    return;
  }
  const k = 1.05 / d,
    w = p.walkTo(q.x + (p.pos.x - q.x) * k, q.z + (p.pos.z - q.z) * k, { speed: 2.4, near: 0.2 });
  if (g.fast) return;
  yield () => w.done;
  p.yaw = yawTo(p.pos, q);
}
export { want };
