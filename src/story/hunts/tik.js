// The third hunt: down on the beach the waves stand still, a gull hangs in the sky with somebody's ice cream, and in the
// middle of it all sits Tik with his back turned and says tick, tock. Whoever wants to get to him must know how one plays
// "Rødt lys, stop!". It is the best day he has ever had, and he does not want it to end. So somebody has to wind him up.
import { Hunt, Walk, ALL, LITTLE, strokes, item } from "../hunt.js";
import { beat, clamp, ease, flat, lerp, over, pick, until, v3, want, wrapAngle, yawTo, TILE } from "../kit.js";
import { tower, rope, drops, ring, bucket, towel, splash } from "./things.js";

const IN = { x: 181.5, z: 14.2 }, // where the path meets the sand
  START = { x: 188, z: 16.4 },
  TOWER = { x: 190.6, z: 38.4 },
  WAY = Math.atan2(TOWER.x - START.x, TOWER.z - START.z), // the direction from the start to him
  L = Math.hypot(TOWER.x - START.x, TOWER.z - START.z),
  TALK = { x: 195.2, z: 34.2 }, // down on the sand, with the sea behind him
  SEA = { x: 196.6, z: 28.6 }, // where they all sit and watch
  HOUR = 17.5, // an afternoon that never ends
  SLOW = 0.5, // time is as thick as syrup close to him
  // Those who ran ahead, in the middle of what they were doing: a gull has taken Anton's ice cream, and Malle has just sat down on nothing
  CAUGHT = {
    anton: { x: 186.55, z: 8.35, y: 0.5, yaw: -1.62, move: "cheer", t: 0.38, mood: "surprised", tilt: [0.2, 0, 0] },
    fie: { x: 187.55, z: 7.35, y: 0.14, yaw: -1.45, move: "gasp", t: 0.2, mood: "scared", tilt: [0.28, 0, 0.06] },
    malle: { x: 187.15, z: 9.85, y: 0.62, yaw: -1.95, move: "whee", t: 0.34, mood: "joy", tilt: [-0.34, 0, 0.14] },
    ib: { x: 198.7, z: 21.9, yaw: Math.PI - 0.12, move: "cower", t: 0.3, mood: "scared", tilt: [-0.12, 0, 0] },
    bo: { x: 198.35, z: 19.35, y: 0.1, yaw: 0.13, move: "throw", t: 0.33, mood: "joy", tilt: [0.18, 0, 0] },
    noor: { x: 182.7, z: 21.5, yaw: 1.1, move: "shh", t: 0.7, mood: "sly" },
    selma: { x: 191.6, z: 24.6, yaw: WAY, move: "stamp", t: 0.3, mood: "proud" },
    viggo: { x: 187.2, z: 29.2, yaw: WAY + 0.3, move: "pick", t: 0.28, mood: "surprised" },
  },
  GULL = { x: 185.2, z: 8.3, y: 1.26, yaw: -1.9 },
  THIEF = { x: 186.2, z: 8.5 }; // the middle of that

export class TikHunt extends Hunt {
  static id = "tik";
  static name = "Tik";
  static title = "Den, der kan standse tiden";
  static icon = "clock";
  static colour = "#ffc24a";
  static body = { radius: 0.32, speed: 2.6, timeless: true };
  static visit = ["tik_20", "tik_22"];
  static power = { time: 16, line: "tik_21", icon: "clock" };
  seen = { x: 186, z: 22 };
  track = [];
  fails = 0;

  /** In the middle of the cocoa everything stands still. Everything. Then it goes on, and nobody has noticed a thing. */
  *brief(T) {
    const { g, hq } = this,
      a = T.A("viggo"),
      b = this.kids.viggo,
      cup = item("teacup", 1.55);
    a.stopGestures();
    a.feel("joy");
    a.yaw = yawTo(a.pos, hq.at(0.4, 0, 0.3));
    const h = this.held(cup, a, "handR", [0, -0.03, 0.05]);
    a.gesture("cheer");
    const head = () => v3(a.pos.x, a.pos.y + 0.86 * (a.size ?? 1), a.pos.z),
      c = Math.cos(a.yaw),
      s = Math.sin(a.yaw),
      put = (x, y, z) => v3(a.pos.x + c * x + s * z, a.pos.y + y, a.pos.z - s * x + c * z),
      eye = (x, y, z) => put(x, y, z).toArray();
    g.cam.cut(g.cam.back(eye(0.85, 1.05, 1.6), eye(0, 0.92, 0.05), 1.25), eye(0, 0.96, 0.05), 42);
    yield beat(g, 0.34);
    // Stop
    g.flow.stop(b.pos, { seconds: 0.06 });
    g.still = 0;
    const up = put(-0.33, 1.06, 0.14),
      to = put(0.1, 1.08, 0.08),
      wave = drops(up, to, { n: 3, high: 0.27, col: "#8a5230", light: "#c98f5c", size: 0.034, from: 0.02, to: 0.98 });
    g.root.add(wave);
    try {
      // The lens is the only thing that moves
      g.sched.run(g.cam.move(g.cam.back(eye(-1.2, 1.18, 1.45), eye(0, 0.98, 0.05), 1.25), eye(0, 1.0, 0.05), { fov: 39, time: beat(g, 2.7), easing: ease.inOut }));
      for (let i = 0; i < 5; i++) {
        yield beat(g, 0.52);
        g.audio.sfx(i % 2 ? "clock_tock" : "clock_tick", { gain: 0.55, rate: 0.8 });
      }
    } finally {
      g.still = 1;
      g.flow.go({ seconds: 0.15 });
    }
    yield* over(beat(g, 0.2), (k) => wave.position.setY(-0.34 * k * k), ease.linear);
    wave.removeFromParent();
    const q = head();
    g.audio.sfx(["paint_splash_2", "paint_splash_3"], { pos: q, gain: 0.8 });
    g.fx.burst(q, 26, { tile: TILE.drop, colors: ["#8a5230", "#a86a3e", "#6d3f22"], size: 0.1, add: 0, up: 1.4, speed: 1.5, g: 8, spread: 0.1, life: 0.8 });
    a.stopGestures();
    a.feel("surprised");
    a.gesture("gasp");
    const cap = this.cocoa(a);
    yield beat(g, 0.7);
    T.close("karla", { yaw: 0.35, dist: 1.05 });
    yield* T.say("tik_b_1", { mood: "surprised", gesture: "shrug" });
    a.feel("sad");
    T.close("viggo", { yaw: 0.2, dist: 1.0 });
    yield* T.say("tik_b_2", { mood: "sad", gesture: "hands" });
    h();
    T.close("noor", { yaw: -0.3, dist: 1.05 });
    yield* T.say("tik_b_3", { mood: "scared", gesture: "shh" });
    this.later(cap);
  }
  /** A cup in a hand; the function that comes back takes it away. */
  held(mesh, actor, joint, at) {
    const { g } = this,
      q = { update: () => mesh.position.set(...at).applyMatrix4(actor.j[joint].matrixWorld) };
    g.root.add(mesh);
    g.props.add(q);
    const off = () => (g.props.delete(q), mesh.removeFromParent());
    return this.later(off);
  }
  /** Cocoa in his hair. It drips a little until he is out in the sun. */
  cocoa(a) {
    const { g } = this,
      m = splash();
    g.root.add(m);
    let t = 0;
    const q = {
      update: (dt) => {
        const j = a.j.head;
        m.matrixAutoUpdate = false;
        m.matrix.copy(j.matrixWorld).multiply(m.matrixWorld.identity().makeTranslation(0, 0.175, 0.002));
        m.matrixWorldNeedsUpdate = true;
        m.visible = a.shown;
        if ((t -= dt) < 0) (t = 0.5 + Math.random()), a.shown && g.fx.burst(v3(0, 0.22, 0.16).applyMatrix4(j.matrixWorld), 1, { tile: TILE.drop, color: "#8a5230", size: 0.06, add: 0, up: 0, speed: 0.1, g: 6, life: 0.7 });
      },
    };
    g.props.add(q);
    return () => (g.props.delete(q), m.removeFromParent());
  }

  *run() {
    const { g } = this;
    this.build();
    yield* this.out({ twins: [[14, -14], [21, -23], [30, -32], [40, -34]], noor: [[16, 0], [25, 3], [36, 0], [47, -1]] });
    this.ahead();
    yield* this.arrive();
    yield* this.ice();
    yield* this.lights();
    yield* this.reached();
    yield* this.key();
    yield* this.day();
    yield* this.feast();
    g.story.powers.offer("tik");
  }
  floor(x, z) {
    return this.g.world.ground.heightAt(x, z);
  }
  /** What stands on the beach today. */
  build() {
    const { g, body: b, m } = this,
      f = (x, z) => this.floor(x, z),
      t = (this.tower = this.put(tower(), v3(TOWER.x, f(TOWER.x, TOWER.z), TOWER.z))),
      { solids } = g.spaces.island,
      wall = { x: TOWER.x, z: TOWER.z, r: 0.82, y0: t.position.y - 0.5, y1: t.position.y + t.top };
    solids.add(wall);
    this.later(() => solids.remove(wall));
    t.rotation.y = WAY + Math.PI;
    t.sign.rotation.y = Math.PI; // green: go
    this.disc = Math.PI;
    this.disc_ = 0;
    this.put(rope({ x: START.x - 3.1, z: START.z + 0.25 }, { x: START.x + 3.1, z: START.z - 0.35 }, f));
    this.put(towel(f, 193.4, 38.9, -0.5));
    const lay = (name, k, x, z, y = 0, yaw = 0) => {
      const q = this.put(item(name, k), v3(x, f(x, z) + y, z));
      q.rotation.y = yaw;
      return q;
    };
    lay("teacup", 1.5, 193.1, 38.75, 0.075);
    lay("cookie", 1.5, 193.65, 39.0, 0.04, 1);
    lay("strawberry", 1.6, 193.45, 38.7, 0.08);
    this.pail = this.put(bucket("#4f97cf"), v3(186.7, f(186.7, 37), 37));
    // Him, up there, with his hands over his eyes
    b.brain = null;
    b.held = true;
    b.solid = false;
    b.hidden = false;
    b.place(TOWER.x, TOWER.z, WAY, null, "island");
    b.pos.y = t.position.y + t.top;
    b.wasNear = undefined;
    m.shown = true;
    m.scaleNow = 1;
    m.feel("happy");
    m.lookAt(null);
    m.rate = 1;
    m.gesture("hide", { hold: true });
    m.onTick = (side) => {
      if (!this.quiet && g.space.id === "island") g.audio.sfx(side ? "clock_tick" : "clock_tock", { pos: b.pos, gain: 0.95, reach: 46, vary: 0.02 });
    };
    this.later(() => {
      m.onTick = null;
      m.rate = 1;
      m.ringing = false;
      m.stopGestures();
    });
  }
  /** Every step: whoever leaves the beach finds that time goes on out there, and stands still again when they come back. */
  act(dt) {
    const { g } = this,
      p = g.player,
      sign = this.tower?.sign;
    if (sign) {
      // The disc swings round like the ones along a railway
      const a = wrapAngle(this.disc - sign.rotation.y);
      this.disc_ = (this.disc_ + a * 170 * dt) * Math.exp(-11 * dt);
      sign.rotation.y += this.disc_ * dt;
    }
    if (this.cold && !g.cutscene) {
      const near = g.space.id === "island" && flat(p.pos, IN) < (g.flow.still ? 95 : 60);
      if (near !== g.flow.still) near ? g.flow.stop(TOWER, { sound: false }) : g.flow.go({ sound: false });
    }
    if (this.playing && !this.back) {
      const t = this.track,
        e = t[t.length - 1];
      if (!e || Math.hypot(e.x - p.pos.x, e.z - p.pos.z) > 0.06) t.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw });
      if (t.length > 500) t.splice(0, 100);
    }
  }
  /** The beach! The three small ones cannot wait for anybody. */
  ahead() {
    const { g, kids, team, hq } = this;
    for (const [i, id] of LITTLE.entries()) {
      const b = kids[id];
      if (team.has(id)) team.leave(b);
      hq.stand(b);
      b.busy = b.solid = true;
      b.swims = true;
      g.sched.run(
        (function* () {
          yield 0.25 * i;
          b.go(IN.x - 4 - i, IN.z + 1 - i, { speed: 6.9 - 0.2 * i, near: 1.5, timeout: 60, path: true, snap: false });
          yield 0.6 + i * 0.7;
          b.hop(4);
        })(),
      );
    }
    if (this.choice === 2) return;
    // Karla rolls round the muffin and keeps an eye on the telescope
    this.groups.push(new Walk(this, [kids.karla], [[4.7, 1.8], [0.6, 7.6], [0.1, 11.6], [3, 20], [8, 31], [5, 43]], { lines: [["grp_k_1"]], speed: 2.1 }));
  }
  // --- A golden wave ----------------------------------------------------------------------------------------------------------
  *arrive() {
    const { g } = this,
      p = g.player;
    g.mood.tune = { set: "play_fnug", gains: null, fade: 2 };
    this.hint = "tik_1";
    g.setGoal({ icon: "clock", x: IN.x, z: IN.z });
    want(g, { pos: IN, r: 2.4, space: "island" });
    yield beat(g, 1.6);
    this.radio("tik_1");
    yield () => g.space.id === "island" && flat(p.pos, IN) < 50;
    this.freeze();
    yield beat(g, 1.7);
    g.hero.gesture("gasp");
    g.hero.feel("surprised");
    yield () => g.space.id === "island" && flat(p.pos, THIEF) < 8.5;
    want(g, null);
    yield* g.scene(this.wonder());
  }
  /** One can walk round it, as if it were a picture somebody has hung up on the beach. */
  *wonder() {
    const { g, kids } = this,
      p = g.player,
      an = kids.anton.actor,
      y = this.floor(THIEF.x, THIEF.z),
      h = g.hero,
      stand = { x: 185.0, z: 9.9 };
    p.place(stand.x, stand.z, yawTo(stand, GULL));
    g.muffin.mode = "scene";
    g.muffin.place(184.0, 10.3, yawTo({ x: 184, z: 10.3 }, GULL), null, "island");
    this.team.list.forEach((b, i) => {
      const w = { x: 184.7 + 0.95 * (i % 4) + 0.3 * (i >> 2), z: 11.7 + 0.35 * (i % 2) + 0.9 * (i >> 2) };
      b.busy = true;
      b.stop();
      b.place(w.x, w.z, yawTo(w, GULL), null, "island");
      b.actor.lookAt(() => v3(GULL.x, y + GULL.y, GULL.z));
    });
    h.lookAt(() => v3(GULL.x, y + GULL.y, GULL.z));
    try {
      // The lens is the only thing that moves
      const at = [185.9, y + 1.22, 8.55],
        k = 1.25;
      g.cam.cut(g.cam.back([182.75, y + 1.35, 6.7], at, k), at, 46);
      g.sched.run(g.cam.move(g.cam.back([182.55, y + 1.3, 9.3], at, k), at, { fov: 44, time: beat(g, 3.8), easing: ease.sine }));
      yield beat(g, 0.7);
      if (this.here("selma", 30) && kids.selma.timeless) yield* g.say("tik_2", { mood: "surprised", gesture: "point", far: true });
      yield beat(g, 1.1);
      // Hello?
      const q = { x: 185.62, z: 8.42 };
      p.place(q.x, q.z, yawTo(q, an.pos));
      h.lookAt(() => an.pos.clone().setY(an.pos.y + 0.7));
      g.muffin.place(185.45, 9.5, yawTo({ x: 185.45, z: 9.5 }, an.pos), null, "island");
      const m = [186.05, y + 0.95, 8.4];
      g.cam.cut(g.cam.back([185.55, y + 1.05, 5.65], m, 1.2), m, 40);
      yield beat(g, 0.35);
      h.gesture("wave", { speed: 1.5 });
      yield beat(g, 1.25);
      g.muffin.hop(3.4);
      h.feel("surprised");
      h.gesture("shrug");
      yield beat(g, 1.0);
    } finally {
      g.muffin.mode = "follow";
      h.lookAt(null);
      for (const b of this.team.list) (b.busy = false), b.actor.lookAt(null);
    }
  }
  freeze() {
    const { g, kids, team, story } = this;
    this.cold = true;
    g.mood.hour = HOUR;
    for (const id in kids) kids[id].timeless = true;
    this.later(() => {
      this.cold = false;
      g.mood.hour = null;
      g.muffin.timeless = true;
      for (const id in kids) (kids[id].timeless = false), (kids[id].held = false), kids[id].actor.tilt.set(0, 0, 0);
      if (g.flow.goal !== 1) g.flow.go({ sound: false });
      g.player.speedScale = 1;
      g.circleSize = null;
    });
    g.flow.stop(TOWER, { seconds: 0.6 });
    // The small ones could not wait, so they were the first
    const list = [...LITTLE, ...ALL.filter((id) => id !== "karla" && !LITTLE.includes(id) && !team.has(id))];
    for (const id of list) this.hold(id, CAUGHT[id]);
    this.gone = list;
    const an = kids.anton.actor,
      y = this.floor(GULL.x, GULL.z) + GULL.y,
      grab = (z) => () => v3(GULL.x + 0.8, y + 0.5, GULL.z + z);
    an.hand("L", grab(0.3)).hand("R", grab(-0.3));
    for (let i = 0; i < 30; i++) kids.anton.present(1 / 60, g.engine.camera);
    this.later(() => an.hand("L", null).hand("R", null));
    // The gull with the ice cream
    const G = story.place.gulls,
      o = G?.list?.[0];
    this.scoop = this.put(item("ice2", 1.35));
    this.owner = "gull";
    this.every(() => this.carry());
    if (o) {
      const b = o.b,
        brain = b.brain;
      if (G.ice?.owner === o) G.gone();
      if (G.hunter === o) G.hunter = null;
      b.brain = null;
      o.way = null;
      b.held = true;
      b.hidden = false;
      b.place(GULL.x, GULL.z, GULL.yaw, null, "island");
      b.pos.y += GULL.y;
      b.wasNear = undefined;
      o.a.shown = true;
      o.a.fly = 1;
      o.a.glide = 0.55;
      for (let i = 0; i < 52; i++) b.present(1 / 60, g.engine.camera);
      this.bird = { G, o, brain };
      this.later(() => this.letGo());
    }
    // Two who splash: a whole bucket of sea hangs between them
    if (list.includes("ib")) {
      const y = this.floor(198.4, 19.6);
      this.water = this.put(drops(v3(198.3, y + 0.62, 19.75), v3(198.68, y + 0.72, 21.7), { n: 5, high: 0.62, size: 0.062 }));
      this.pail.position.set(198.36, y + 0.5, 19.68);
      this.pail.rotation.set(1.35, 0.13, 0);
    }
    this.float = this.put(ring(), v3(187.22, this.floor(187.22, 9.92), 9.92));
  }
  /** Somebody who was in the middle of something. */
  hold(id, q) {
    const { g, kids, hq, team } = this,
      b = kids[id],
      a = b.actor;
    for (const w of [...this.groups]) if (w.bodies.includes(b)) w.end(), this.groups.splice(this.groups.indexOf(w), 1);
    if (team.has(id)) team.leave(b);
    hq.stand(b);
    Object.assign(b, { busy: true, solid: false, held: true, hidden: false, timeless: false });
    b.place(q.x, q.z, q.yaw, null, "island");
    b.pos.y += q.y ?? 0;
    b.grounded = !q.y;
    b.wasNear = undefined;
    a.shown = true;
    a.fresh = true;
    a.lookAt(null);
    a.stopGestures();
    a.feel(q.mood);
    a.gesture(q.move, { hold: true });
    a.tilt.set(...(q.tilt ?? [0, 0, 0]));
    for (let i = 0; i < q.t * 60; i++) b.present(1 / 60, g.engine.camera);
  }
  letGo() {
    const q = this.bird;
    if (!q) return;
    this.bird = null;
    q.o.b.brain = q.brain;
    q.o.a.glide = 0;
    q.G.home(q.o);
    q.G.cry(q.o, 0.7);
  }
  // --- What one can do while nobody else can ----------------------------------------------------------------------------------------
  /** The ice cream goes back to the one it belongs to. He will be surprised. */
  *ice() {
    const { g, kids, scoop } = this,
      p = g.player,
      q = { x: GULL.x - 0.25, z: GULL.z },
      an = kids.anton.actor,
      at = v3();
    yield* this.touch(q, { icon: "ice", label: "Tag isen", r: 1.9 });
    p.yaw = yawTo(p.pos, GULL);
    g.hero.gesture("ice", { hold: true });
    g.audio.sfx("bubble_pop_1", { pos: scoop.position, gain: 0.7 });
    g.fx.burst(at.copy(scoop.position), 8, { tile: TILE.spark, color: "#ffe27a", size: 0.12, speed: 1 });
    this.owner = "hero";
    yield beat(g, 0.4);
    yield* this.touch({ x: CAUGHT.anton.x, z: CAUGHT.anton.z }, { icon: "ice", label: "Giv ham den", r: 1.9, prio: 2 });
    p.yaw = yawTo(p.pos, an.pos);
    g.hero.release("ice");
    this.owner = "anton";
    this.saved = true;
    g.audio.sfx("stardust_4", { gain: 0.8 });
    g.fx.hearts(an.pos, 5, 0.9);
    g.hero.feel("joy");
    g.hero.gesture("laugh");
    yield beat(g, 0.9);
  }
  /** Where the ice cream is: in the beak, in the child's hand, or back where it belongs. */
  carry() {
    const { g, scoop, owner, bird } = this,
      p = g.player;
    scoop.visible = !!owner;
    if (owner === "gull") {
      if (!bird) return void (scoop.visible = false);
      bird.G.beak(bird.o, scoop.position);
      const s = Math.sin(GULL.yaw),
        c = Math.cos(GULL.yaw);
      scoop.position.add(v3(s * 0.1, -0.07, c * 0.1));
      scoop.rotation.set(0.5, GULL.yaw, 0.25, "YXZ");
    } else if (owner) {
      const a = owner === "hero" ? g.hero : this.kids.anton.actor,
        e = a.j.handR.matrixWorld.elements;
      scoop.position.set(e[12], e[13] + 0.1, e[14]);
      scoop.rotation.set(0, a.yaw, 0);
      scoop.visible = a.shown && !(owner === "hero" && p.bush);
    }
  }
  /** Go there and put a hand on it. */
  *touch(q, { icon, label, r = 1.8, prio = 1.5 }) {
    const { g } = this;
    let hit = false;
    const off = g.act({ pos: q, r, icon, label, prio, h: 1.5, space: "island", run: () => (hit = true) });
    want(g, { pos: q, press: "act", r: r - 0.3, space: "island" });
    g.setGoal({ icon, x: q.x, z: q.z });
    this.later(off);
    try {
      yield () => hit;
    } finally {
      off();
      want(g, null);
    }
  }
  // --- Red light, stop! ---------------------------------------------------------------------------------------------------------------
  *lights() {
    const { g, m, kids, team } = this,
      p = g.player;
    g.setGoal({ icon: "foot", x: START.x, z: START.z });
    want(g, { pos: START, r: 1.4, space: "island" });
    yield () => g.space.id === "island" && flat(p.pos, START) < 2.3;
    want(g, null);
    yield* g.scene(this.rules());
    const goal = (go) => g.setGoal({ icon: go ? "foot" : "eye", x: TOWER.x, z: TOWER.z, h: 3.4 });
    g.cam.behind(WAY, 0.16);
    this.hint = "tik_6";
    this.playing = true;
    this.track = [{ x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw }];
    p.speedScale = SLOW;
    const mates = team.list.map((b) => b.id),
      side = (i) => (i % 2 ? 1 : -1) * (1.35 + 0.8 * (i >> 1)),
      on = (k, s) => ({ x: START.x + (TOWER.x - START.x) * k + Math.cos(WAY) * s, z: START.z + (TOWER.z - START.z) * k - Math.sin(WAY) * s }),
      far = Object.fromEntries(mates.map((id) => [id, 0.02])),
      mine = () => clamp(((p.pos.x - START.x) * Math.sin(WAY) + (p.pos.z - START.z) * Math.cos(WAY)) / L);
    let round = 0;
    try {
      for (;;) {
        // Tick, tock: he looks the other way
        goal(true);
        want(g, { pos: TOWER, r: 1.6, space: "island" });
        this.hush(false);
        this.turn(true);
        if (round === 0 || round === 3) g.tell("tik_3", { actor: m, prio: 2 });
        const T = 2.5 + Math.random() * 1.3 + Math.min(1.4, this.fails * 0.35);
        let t = 0,
          look = 0,
          funny = false;
        yield (dt) => {
          t += dt;
          m.rate = 1.5 + 0.9 * clamp(t / T); // the clock gets more and more eager
          if ((look -= dt) < 0) {
            look = 0.2;
            // They keep a little ahead, so that one can see how they freeze
            mates.forEach((id, i) => {
              const b = kids[id],
                lead = Math.min(1, t * 0.8) * (0.09 + 0.045 * (i % 3) + 0.02 * (i % 2));
              b.busy = true;
              b.actor.lookAt(null);
              far[id] = Math.min(Math.max(far[id], mine() + lead), 0.87 - 0.03 * i);
              const q = on(far[id], side(i));
              b.go(q.x, q.z, { speed: 3.7 + (i % 3) * 0.4, near: 0.2, timeout: 4, snap: false });
            });
          }
          if (!funny && t > T - 0.26) {
            funny = true;
            for (const id of mates) if (Math.random() < 0.6) Math.random() < 0.4 && id !== "karla" ? kids[id].hop(4.4) : kids[id].actor.gesture(pick(["cheer", "gasp", "bow", "throw", "stamp", "point"]));
          }
          return this.near() || t > T;
        };
        if (this.near()) return;
        if (g.space.id !== "island" || flat(p.pos, START) > 46) {
          // Gone for an ice cream? He waits
          g.setGoal({ icon: "foot", x: START.x, z: START.z });
          yield () => g.space.id === "island" && flat(p.pos, START) < 40;
          continue;
        }
        // Stop!
        round++;
        goal(false);
        want(g, null);
        this.turn(false);
        g.tell("tik_4", { actor: m, prio: 4 });
        yield 0.12;
        this.hush(true);
        const was = { x: 0, z: 0 },
          late = 0.55 + Math.min(0.5, this.fails * 0.12);
        let seen = false;
        t = 0;
        yield (dt) => {
          t += dt;
          if (t < late) return (was.x = p.pos.x), (was.z = p.pos.z), false;
          seen = !g.fast && !p.unseen && Math.hypot(p.pos.x - was.x, p.pos.z - was.z) > 0.3;
          return seen || t > 2.3;
        };
        if (seen) yield* this.rewind();
        else if (round === 2) yield* g.say("tik_7", { actor: m, mood: "sly" });
        else if (round === 4) yield* g.say("tik_8", { actor: m, mood: "joy" });
      }
    } finally {
      this.playing = false;
      p.speedScale = 1;
      this.hush(false);
      want(g, null);
      for (const id of mates) kids[id].busy = false;
    }
  }
  near() {
    const p = this.g.player.pos;
    return this.g.space.id === "island" && flat(p, TOWER) < 2.15;
  }
  /** Nobody may move now: neither the others nor Muffin, not even in the middle of a hop. */
  hush(on) {
    this.g.muffin.timeless = !on;
    for (const b of this.team.list) b.timeless = !on;
  }
  /** He turns his back, or he turns round and holds up his hands. */
  turn(back) {
    const { g, m } = this,
      a = m.yaw,
      to = a + wrapAngle((back ? WAY : WAY + Math.PI) - a);
    this.disc = back ? Math.PI : 0;
    this.quiet = !back;
    m.rate = back ? 1.5 : 0;
    m.stopGestures();
    if (!back) {
      m.feel("sly");
      m.lookAt(() => g.player.pos);
      m.gesture("stop", { hold: true });
      g.audio.sfx("bell", { pos: m.pos, gain: 0.5, rate: 1.5, reach: 50 });
    } else {
      m.lookAt(null);
      m.feel("happy");
      m.gesture("hide", { hold: true });
    }
    this.turning?.cancel();
    this.turning = g.sched.run(over(beat(g, back ? 0.4 : 0.2), (k) => (m.yaw = lerp(a, to, k)), ease.outBack));
  }
  /** Seen! The last steps run backwards, like a film. */
  *rewind() {
    const { g, m, track: t } = this,
      p = g.player,
      free = p.lock();
    this.back = true;
    this.fails++;
    m.stopGestures();
    m.gesture("point");
    if (this.fails < 3 || Math.random() < 0.5) g.tell("tik_5", { actor: m, prio: 4, mood: "joy" });
    g.hero.feel("surprised");
    yield beat(g, 0.35);
    g.audio.sfx("time_back", { gain: 0.9 });
    let left = this.fails > 3 ? 2.2 : 4.2,
      s = 0;
    try {
      yield (dt) => {
        let go = 6.5 * dt;
        while (go > 0 && left > 0 && t.length > 1) {
          const a = t[t.length - 1],
            b = t[t.length - 2],
            d = Math.hypot(a.x - b.x, a.z - b.z) || 1e-3;
          if (d <= go) t.pop(), (go -= d), (left -= d);
          else {
            for (const k of ["x", "y", "z"]) a[k] += ((b[k] - a[k]) * go) / d;
            left -= go;
            go = 0;
          }
        }
        const q = t[t.length - 1];
        p.pos.set(q.x, this.floor(q.x, q.z), q.z);
        p.vel?.set(0, 0, 0);
        p.yaw = q.yaw;
        if ((s -= dt) < 0) (s = 0.05), g.fx.burst(p.pos, 2, { y: 0.5, spread: 0.3, tile: [TILE.spark, TILE.star], color: "#ffcf5a", size: 0.15, speed: 0.5, life: 0.6 });
        return left <= 0 || t.length < 2;
      };
      yield beat(g, 0.5);
      g.hero.gesture("laugh");
      g.hero.feel("joy");
    } finally {
      this.back = false;
      free();
    }
  }
  /** Once, so that everybody knows how: Muffin cannot stand still. */
  *rules() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      mu = g.muffin,
      s = Math.sin(WAY),
      c = Math.cos(WAY),
      at = (along, side, y = 0) => {
        const x = START.x + s * along + c * side,
          z = START.z + c * along - s * side;
        return v3(x, this.floor(x, z) + y, z);
      };
    p.place(at(-0.6, 0).x, at(-0.6, 0).z, WAY);
    g.hero.lookAt(() => m);
    this.team.list.forEach((q, i) => {
      const w = at(-0.7 - 0.35 * (i >> 1), (i % 2 ? 1 : -1) * (1.15 + 0.75 * (i >> 1)));
      q.busy = true;
      q.stop();
      q.place(w.x, w.z, WAY, null, "island");
      q.actor.lookAt(() => m);
    });
    mu.mode = "scene";
    const home = at(0.15, -0.75);
    mu.place(home.x, home.z, WAY, null, "island");
    this.quiet = false;
    this.disc = Math.PI;
    try {
      const e = b.pos;
      g.cam.cut(at(-3.4, 1.1, 1.2).toArray(), at(14, -0.2, 1.3).toArray(), g.cam.portrait ? 38 : 32);
      g.sched.run(g.cam.move(at(-2.7, 1.0, 1.05).toArray(), at(16, -0.2, 1.5).toArray(), { fov: g.cam.portrait ? 32 : 25, time: beat(g, 1.6) }));
      yield beat(g, 1.55);
      // His back, with a key in it
      const back = (d, side, up) => [e.x - s * d + c * side, e.y + up, e.z - c * d - s * side];
      g.cam.cut(back(2.3, -0.9, 0.62), [e.x + c * 0.12, e.y + 0.42, e.z - s * 0.12], g.cam.portrait ? 48 : 38);
      g.sched.run(g.cam.move(back(1.75, -0.45, 0.5), [e.x + c * 0.1, e.y + 0.4, e.z - s * 0.1], { fov: g.cam.portrait ? 48 : 38, time: beat(g, 3.6) }));
      yield* g.say("tik_3", { actor: m, far: true });
      // Muffin runs
      const k = at(4.6, -0.5);
      g.cam.cut(at(7.4, -1.9, 0.75).toArray(), at(2.6, -0.45, 0.35).toArray(), 44);
      mu.go(k.x, k.z, { speed: 3.2, near: 0.2, timeout: 3 });
      const hop = g.sched.run(
        (function* () {
          for (;;) {
            mu.hop(3.6);
            yield 0.42;
          }
        })(),
      );
      yield beat(g, 1.05);
      this.turn(false);
      const yell = g.sched.run(g.say("tik_4", { actor: m, far: true }));
      yield beat(g, 0.14);
      hop.cancel();
      this.hush(true);
      yield beat(g, 0.55);
      g.cam.cut([e.x - s * 1.9 + c * 0.55, e.y + 0.34, e.z - c * 1.9 - s * 0.55], [e.x, e.y + 0.34, e.z], g.cam.portrait ? 44 : 34);
      m.lookAt(() => mu.pos);
      yield* until(() => yell.done, 1.4);
      yield beat(g, 0.35);
      // ... but not for long
      g.cam.cut(at(6.9, -1.5, 0.7).toArray(), at(3.3, -0.5, 0.4).toArray(), 38);
      yield beat(g, 0.55);
      mu.timeless = true;
      yield beat(g, 0.3);
      mu.actor.gesture?.("shake");
      mu.hop(3);
      g.fx.emote(mu.actor, TILE.bang, { color: "#ffffff", y: 0.7 });
      m.stopGestures();
      m.gesture("point");
      yield* g.say("tik_5", { actor: m, mood: "joy", far: true });
      g.audio.sfx("time_back", { gain: 0.9 });
      mu.stop();
      const from = mu.pos.clone();
      yield* over(beat(g, 0.85), (q) => {
        mu.pos.set(lerp(from.x, home.x, q), 0, lerp(from.z, home.z, q));
        mu.pos.y = this.floor(mu.pos.x, mu.pos.z) + Math.abs(Math.sin(q * Math.PI * 3)) * 0.3;
        if (Math.random() < 0.3) g.fx.burst(mu.pos, 1, { y: 0.4, tile: TILE.spark, color: "#ffcf5a", size: 0.14, speed: 0.4 });
      });
      mu.place(home.x, home.z, WAY, null, "island");
      mu.actor.squash?.kick?.(4);
      // And in words
      this.turn(true);
      this.hush(false);
      if (this.here("karla", 9)) {
        kids.karla.actor.gesture("point");
        g.cam.close(kids.karla.actor, { yaw: 0.5, dist: g.cam.portrait ? 0.6 : 1.2, fov: 36 });
      } else g.cam.cut(at(1.7, 0.85, 0.85).toArray(), at(-0.6, -0.1, 0.6).toArray(), g.cam.portrait ? 50 : 40);
      yield* g.say("tik_6", { far: true });
    } finally {
      mu.mode = "follow";
      this.hush(false);
      g.hero.lookAt(null);
    }
  }
  // --- Got him ----------------------------------------------------------------------------------------------------------------------------
  *reached() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      s = Math.sin(WAY),
      c = Math.cos(WAY),
      A = (id) => kids[id].actor;
    this.hint = null;
    g.setGoal(null);
    yield* g.scene(
      (function* () {
        this.quiet = false;
        this.disc = Math.PI;
        const e = b.pos,
          deck = e.y,
          // From him: `d` metres back to where we came from, `side` metres along the edge of the chair
          by = (d, side, up) => v3(e.x - s * d + c * side, deck + up, e.z - c * d - s * side),
          h = g.hero,
          step = by(0.94, 0, 0);
        m.rate = 1;
        m.yaw = WAY;
        // Up the ladder, one rung at a time. He has not heard a thing
        p.place(step.x, step.z, WAY);
        p.aloft = "still";
        const low = deck - 1.42,
          high = deck - 0.62;
        p.pos.y = low;
        const mu = by(1.7, -0.62, 0);
        g.muffin.mode = "scene";
        g.muffin.place(mu.x, mu.z, WAY + 0.2, null, "island");
        h.lookAt(() => m.pos.clone().setY(deck + 0.5));
        h.hand("L", () => by(0.6, -0.17, 0.02)).hand("R", () => by(0.6, 0.17, 0.02));
        const eye = by(-1.55, -1.45, 0.62).toArray(),
          mid = by(0.3, -0.05, 0.28).toArray();
        g.cam.cut(g.cam.back(eye, mid, 1.2), mid, 42);
        for (let i = 0; i < 3; i++) {
          g.audio.sfx(`step_wood_${i + 1}`, { pos: step, gain: 0.45, rate: 1.1 + i * 0.08 });
          yield* over(beat(g, 0.42), (k) => (p.pos.y = lerp(low, high, (i + k) / 3)), ease.outCubic);
          yield beat(g, 0.14);
        }
        g.muffin.hop(4.4);
        h.feel("sly");
        yield beat(g, 0.75);
        // Ding!
        h.hand("R", () => by(0.17, 0.13, 0.44));
        yield beat(g, 0.32);
        g.audio.sfx("bell", { pos: e, gain: 0.8, rate: 1.7 });
        m.ringing = true;
        m.squash?.kick?.(6);
        this.disc = 0;
        m.stopGestures();
        m.gesture("gasp");
        m.feel("surprised");
        yield beat(g, 0.3);
        h.hand("R", () => by(0.6, 0.17, 0.02));
        h.feel("joy");
        const a = m.yaw;
        g.sched.run(over(beat(g, 0.45), (k) => (m.yaw = lerp(a, a + Math.PI, k)), ease.inOut));
        yield beat(g, 0.4);
        m.ringing = false;
        m.lookAt(() => p.pos.clone().setY(p.pos.y + 0.7));
        const face = by(1.55, -0.72, 0.62).toArray();
        g.cam.cut(g.cam.back(face, [e.x, deck + 0.36, e.z], 1.3), [e.x, deck + 0.36, e.z], 36);
        m.feel("love");
        yield* g.say("tik_9", { actor: m, mood: "love", far: true });
        h.hand("L", null).hand("R", null);
        p.aloft = false;
        // The children may move again. The rest of the world must wait a little
        yield* this.free();
        // Down on the sand
        const from = b.pos.clone(),
          y = this.floor(TALK.x, TALK.z);
        p.place(TALK.x - 1.5, TALK.z - 0.35, Math.PI / 2 - 0.2);
        g.muffin.mode = "follow";
        g.muffin.beside();
        m.stopGestures();
        g.hero.lookAt(() => m);
        const w = yawTo(TALK, p.pos);
        g.cam.cut(g.cam.back([198.6, y + 0.95, 29.7], [194.3, y + 1.0, 35.0], 1.15), [194.3, y + 1.0, 35.0], 42);
        yield beat(g, 0.3);
        g.audio.sfx("jump_1", { pos: from, gain: 0.5, rate: 1.4 });
        m.feel("joy");
        m.gesture("cheer");
        yield* over(
          beat(g, 0.75),
          (k) => {
            b.pos.set(lerp(from.x, TALK.x, k), lerp(from.y, y, k) + Math.sin(Math.PI * k) * 0.75, lerp(from.z, TALK.z, k));
            m.yaw = yawTo(from, TALK);
          },
          ease.linear,
        );
        b.held = false;
        b.place(TALK.x, TALK.z, w, null, "island");
        m.land?.(0.9);
        g.fx.dust?.(b.pos, 6, "sand", 0.8);
        g.audio.sfx("land_soft_2", { pos: b.pos, gain: 0.6 });
        m.lookAt(() => p.pos);
        yield beat(g, 0.35);
        const near = (o) => this.shot(-0.4, 1.5, { high: 0.6, to: 0.42, fov: 38, tall: 1.2, ...o }),
          wide = (o) => this.shot(0.8, 4.6, { high: 1.6, to: 0.55, fov: 44, toward: 0.2, tall: 1.3, ...o });
        this.middle(m);
        wide();
        yield* this.everybody(m, { r: 2.05 });
        // Why?
        this.look("karla");
        A("karla").lookAt(() => m.pos);
        m.lookAt(() => A("karla"));
        yield* g.say("tik_10", { mood: "surprised", gesture: "talk1" });
        m.yaw = this.mid.yaw + 0.25;
        near();
        yield* g.say("tik_11", { actor: m, mood: "sad" });
        this.look("selma");
        A("selma").gesture("stamp");
        yield* g.say("tik_12", { mood: "angry" });
        this.look("viggo");
        yield* g.say("tik_13", { mood: "neutral", gesture: "shrug" });
        m.lookAt(() => A("viggo"));
        near();
        yield* g.say("tik_14", { actor: m, mood: "surprised", gesture: "listen" });
        this.look("karla");
        yield* g.say("tik_15", { mood: "love", gesture: "hands" });
        m.lookAt(() => p.pos);
        near();
        yield beat(g, 0.3);
        yield* g.say("tik_16", { actor: m, mood: "happy", gesture: "nod" });
        wide();
        this.cheer();
        yield beat(g, 0.9);
      }).call(this),
    );
  }
  /** Three who were hanging in the air come down again. */
  *free() {
    const { g, kids } = this,
      y = this.floor(THIEF.x, THIEF.z);
    for (const id in kids) {
      const b = kids[id];
      b.timeless = true;
      if (!LITTLE.includes(id)) (b.held = false), b.actor.stopGestures(), b.actor.tilt.set(0, 0, 0);
    }
    const [an, fie, ma] = ["anton", "fie", "malle"].map((id) => kids[id]);
    g.cam.cut(g.cam.back([182.9, y + 1.25, 8.1], [186.7, y + 0.72, 8.55], 1.25), [186.7, y + 0.72, 8.55], 42);
    yield beat(g, 0.35);
    an.actor.hand("L", null).hand("R", null);
    for (const b of [an, fie, ma]) {
      b.held = false;
      b.grounded = false;
      b.vel.set(0, 0, 0);
      const { x, y: turn, z } = b.actor.tilt;
      g.sched.run(over(0.3, (k) => b.actor.tilt.set(x * (1 - k), turn * (1 - k), z * (1 - k))));
    }
    an.actor.stopGestures();
    fie.actor.stopGestures();
    ma.actor.stopGestures();
    yield beat(g, 0.36);
    // Boing
    g.audio.sfx(["bounce_1", "bounce_2"], { pos: ma.pos, gain: 0.8 });
    ma.hop(4.2);
    ma.actor.feel("surprised");
    ma.actor.gesture("whee");
    this.float.scale.set(1.12, 0.7, 1.12);
    g.sched.run(over(0.4, (k) => this.float.scale.set(lerp(1.12, 1, k), lerp(0.7, 1, k), lerp(1.12, 1, k)), ease.outElastic));
    if (this.saved) {
      an.actor.lookAt(() => this.scoop.position);
      an.actor.gesture("ice", { hold: true });
      an.actor.feel("surprised");
      g.fx.emote(an.actor, TILE.what, { color: "#fff3c4", y: 1.35 });
      yield beat(g, 0.75);
      an.actor.feel("joy");
      g.fx.hearts(an.pos, 6, 1);
      an.hop(3.4);
    } else yield beat(g, 0.7);
    fie.actor.feel("joy");
    fie.actor.gesture("laugh");
    yield beat(g, 0.95);
  }
  // --- Wind him up --------------------------------------------------------------------------------------------------------------------------
  *key() {
    const { g, m, body: b } = this,
      p = g.player,
      h = g.hero,
      free = p.lock(),
      n = 4;
    this.cold = false;
    // He turns his back to the child and looks out over the sea
    const y = b.pos.y,
      yaw = Math.PI / 2;
    m.stopGestures();
    m.lookAt(null);
    m.yaw = yaw;
    m.feel("happy");
    p.place(b.pos.x - 0.6, b.pos.z, yaw);
    h.lookAt(() => m.j.key.getWorldPosition(v3()));
    g.muffin.mode = "scene";
    g.muffin.place(b.pos.x - 1.15, b.pos.z + 0.75, yaw - 0.4, null, "island");
    const key = v3(),
      grip = (s) => () => {
        m.j.key.getWorldPosition(key);
        const r = m.j.key.rotation.z;
        return v3(key.x - 0.05, key.y + 0.01 + Math.sin(r + (s > 0 ? 0 : Math.PI)) * 0.03, key.z + Math.cos(r + (s > 0 ? 0 : Math.PI)) * 0.035);
      };
    g.brush.away = true;
    h.hand("L", grip(-1)).hand("R", grip(1));
    // The others stand behind them in a half circle and hold their breath
    ALL.forEach((id, i) => {
      const o = this.kids[id],
        a = Math.PI + (i - 4.4) * 0.27,
        r = 2.75 + 0.55 * (i % 2),
        q = { x: b.pos.x - 0.3 + Math.sin(a) * r, z: b.pos.z + Math.cos(a) * r };
      o.busy = true;
      o.solid = false;
      o.stop();
      o.place(q.x, q.z, yawTo(q, b.pos), null, "island");
      o.actor.stopGestures();
      o.actor.lookAt(() => m.pos);
      o.actor.feel("happy");
    });
    const { x: X, z: Z } = b.pos,
      see = (d, up, fov, sec) => {
        const to = [X - 0.24, y + 0.5, Z],
          pos = g.cam.back([X + 0.42 * d, y + up, Z + 1.02 * d], to, 1.35);
        sec ? g.sched.run(g.cam.move(pos, to, { fov, time: sec })) : g.cam.cut(pos, to, fov);
      };
    see(1.65, 0.62, 38);
    g.cam.film(2, 0.35);
    this.disc = Math.PI;
    try {
      yield* strokes(g, {
        n,
        icon: "clock",
        label: "Træk op",
        gap: 0.62,
        back: false,
        stroke: (i) => {
          m.wind = 0.55 + 0.2 * i;
          m.squash?.kick?.(3);
          m.feel("joy");
          g.audio.sfx("clock_tick", { pos: b.pos, gain: 1, rate: 0.8 + i * 0.12 });
          for (let k = 1; k < 5; k++) g.audio.sfx("clock_tock", { pos: b.pos, gain: 0.7, rate: 0.9 + i * 0.12 + k * 0.05, delay: k * 0.085 });
          g.fx.burst(v3(b.pos.x - 0.2, y + 0.36, b.pos.z), 7, { tile: [TILE.spark, TILE.star], color: "#ffcf5a", size: 0.13, speed: 1.1 });
          // The world trembles, and goes a little, and a little more
          if (i < n - 1) {
            g.flow.goal = [0.03, 0.12, 0.34][i];
            g.flow.rate = 0.5;
          }
          see(1.85 + 0.3 * i, 0.66 + 0.05 * i, 39 + i, 0.5);
        },
      });
      yield beat(g, 0.3);
      m.ringing = true;
      m.gesture("cheer");
      yield beat(g, 0.35);
      // From above one sees how the colours come running home from the sea
      g.cam.cut([X - 4.9, y + 3.7, Z + 4.9], [X + 3.2, y + 0.3, Z - 3.1], 52);
      g.sched.run(g.cam.move([X - 4.2, y + 2.8, Z + 4.3], [X + 4, y + 0.7, Z - 3.6], { fov: 52, time: beat(g, 2.9) }));
      yield beat(g, 0.3);
      this.letGo();
      g.flow.go({ at: b.pos, seconds: 1.4 });
      g.mood.tune = { set: "reunion", gains: null, fade: 1.5 };
      if (this.water) this.fall(this.water);
      this.water = null;
      yield beat(g, 0.9);
      m.ringing = false;
      h.hand("L", null).hand("R", null);
      h.gesture("cheer");
      this.cheer(ALL);
      yield beat(g, 1.5);
    } finally {
      h.hand("L", null).hand("R", null);
      h.lookAt(null);
      g.brush.away = false;
      g.muffin.mode = "follow";
      free();
    }
  }
  /** A bucket of water that has waited for a long time. */
  fall(w) {
    const { g } = this;
    g.audio.sfx("splash_big", { pos: { x: 198.5, y: 0.8, z: 20.8 }, gain: 0.6, delay: 0.25 });
    g.sched.run(over(0.4, (k) => w.position.setY(-0.9 * k * k), ease.linear)).onEnd(() => w.removeFromParent());
    this.pail.rotation.set(0, 0, 0);
    this.pail.position.y = this.floor(198.36, 19.68);
  }
  // --- A whole day, a whole night, and the next morning ---------------------------------------------------------------------------------------
  *day() {
    const { g, m, body: b, kids, hq } = this,
      p = g.player,
      h = g.hero,
      mu = g.muffin,
      sky = g.world.sky,
      cam = g.cam,
      moon = sky.u.uMoonDir.value,
      home = moon.clone();
    yield* g.scene(
      (function* () {
        const row = ["ib", "bo", "noor", "selma", "viggo", "muffin", "hero", "tik", "karla", "fie", "anton", "malle"],
          at = (i) => {
            const k = i - 5.5;
            return { x: SEA.x - Math.abs(k) * 0.12 + (i % 2) * 0.1, z: SEA.z + k * 0.82 };
          },
          east = Math.PI / 2,
          far = (up, side) => v3(SEA.x + 40, up, SEA.z + side);
        this.circle(46);
        row.forEach((id, i) => {
          const q = at(i),
            yaw = east + (5.5 - i) * -0.012;
          if (id === "hero") return void (p.place(q.x, q.z, yaw), h.stopGestures(), h.gesture("sit", { hold: true }), h.lookAt(null));
          if (id === "muffin") return void ((mu.mode = "scene"), mu.place(q.x, q.z, yaw, null, "island"));
          const o = id === "tik" ? b : kids[id];
          if (o !== b) hq.stand(o), Object.assign(o, { busy: true, solid: false, held: false, hidden: false, timeless: true });
          o.place(q.x, q.z, yaw, null, "island");
          o.wasNear = undefined;
          o.actor.shown = true;
          o.actor.lookAt(null);
          o.actor.stopGestures();
          o.actor.feel("happy");
          if (o !== b && !o.actor.wheels) o.actor.gesture("sit", { hold: true });
        });
        this.owner = null;
        const y = this.floor(SEA.x, SEA.z),
          eye = (d, up) => [SEA.x - d, y + up, SEA.z - 0.3],
          look = (up) => [SEA.x + 9, y + up, SEA.z + 0.1];
        // Seen from behind, with all of the sea in front of them
        cam.cut(eye(7.3, 1.75), look(2.3), 50);
        g.sched.run(cam.move(eye(5.9, 1.35), look(2.75), { fov: 47, time: beat(g, 12.8), easing: ease.sine }));
        const lead = sky.cloudU.uLead;
        const hour = (x) => {
            g.mood.hour = x % 24;
            g.mood.snapLight = true;
            // The moon climbs out of the sea, and goes to the right as the sun does
            const k = clamp((x - 21) / 7.2),
              up = lerp(-0.05, 0.47, k),
              side = lerp(-0.46, 0.42, k);
            moon.set(Math.cos(side) * Math.cos(up), Math.sin(up), Math.sin(side) * Math.cos(up)).normalize();
          },
          run = function* (a, z, time, e = ease.linear) {
            const T = beat(g, time);
            let t = 0;
            yield (dt) => {
              t = Math.min(1, t + dt / T);
              hour(lerp(a, z, e(t)));
              lead.value += dt * 130; // the clouds rush past
              return t >= 1;
            };
          },
          wish = (z) =>
            g.fx.add({ x: SEA.x + 38, y: y + 17, z: SEA.z + z, vx: 0, vy: -9, vz: 30, life: 0.75, size: 0.7, tile: TILE.spark, color: "#fff6d8", add: 1, stretch: 0.09, in: 0.05, out: 0.5 });
        g.flow.go({ to: 2.6, seconds: 1.6, sound: false });
        g.audio.sfx("time_go", { gain: 0.6, rate: 0.8 });
        sky.starBoost = 0.5;
        yield* run(HOUR, 20.7, 2.8, ease.inOut);
        // Night: some of them cannot keep their eyes open, and the others see a star that falls
        const sleepy = ["malle", "bo"].map((id) => kids[id].actor),
          zed = (a) => g.fx.emote(a, TILE.zed, { color: "#dfe8ff", y: 1.0, size: 0.34 });
        g.sched.run(
          (function* () {
            for (const a of sleepy) a.feel("asleep");
            yield beat(g, 0.7);
            zed(sleepy[0]);
            yield beat(g, 0.55);
            wish(-17);
            for (const a of [h, kids.fie.actor, kids.viggo.actor, m]) a.lookAt(() => far(14, 4));
            yield beat(g, 0.55);
            zed(sleepy[1]);
            yield beat(g, 0.5);
            wish(-2);
            yield beat(g, 0.5);
            zed(sleepy[0]);
          })(),
        );
        yield* run(20.7, 28.4, 4.0);
        // Morning comes up out of the sea
        h.lookAt(null);
        for (const id in kids) kids[id].actor.feel("surprised"), kids[id].actor.lookAt(null);
        m.lookAt(null);
        h.feel("surprised");
        g.sched.run(
          (function* () {
            yield beat(g, 1.5);
            for (const id in kids) kids[id].actor.feel("joy");
          })(),
        );
        g.flow.goal = 1.4;
        g.flow.rate = 1.5;
        yield* run(28.4, 30.3, 3.4, ease.sine);
        // The faces, in the first light
        const fy = this.floor(SEA.x + 3, SEA.z);
        g.flow.go({ seconds: 0.6, sound: false });
        cam.cut(cam.back([SEA.x + 3.9, fy + 0.95, SEA.z + 0.2], [SEA.x, y + 0.6, SEA.z + 0.8], 1.5), [SEA.x, y + 0.6, SEA.z + 0.8], 46);
        g.sched.run(cam.move([SEA.x + 3.1, fy + 0.8, SEA.z + 0.6], [SEA.x, y + 0.6, SEA.z + 0.9], { fov: 45, time: beat(g, 2.8) }));
        h.feel("joy");
        m.feel("love");
        g.sched.run(run(30.3, 31.1, 2.8));
        g.audio.sfx("gull_1", { gain: 0.3, delay: 0.4 });
        yield beat(g, 1.2);
        for (const id in kids) {
          const a = kids[id].actor;
          a.stopGestures();
          a.gesture("cheer");
          if (!a.wheels) kids[id].hop(3 + Math.random());
        }
        h.stopGestures();
        h.gesture("cheer");
        m.gesture("cheer");
        mu.cheer();
        yield beat(g, 1.5);
      }).call(this),
    );
    moon.copy(home);
    sky.starBoost = 0;
    mu.mode = "follow";
  }
  /** So much joy that the colours reach far out over the sea. */
  circle(r) {
    const { g } = this;
    g.circleSize = r;
    g.skyColour = 1;
    this.later(() => ((g.circleSize = null), (g.skyColour = null)));
  }
  *feast() {
    const { g, m, body: b } = this,
      p = g.player;
    yield* g.scene(
      (function* () {
        g.mood.hour = 8.2;
        p.place(b.pos.x - 1.45, b.pos.z - 0.2, Math.PI / 2);
        g.hero.stopGestures();
        g.hero.lookAt(() => m);
        m.yaw = yawTo(b.pos, p.pos);
        m.lookAt(() => p.pos);
        this.clearing(m, 2.1);
        this.ring = ALL;
        const both = (o) => this.shot(1.05, 2.4, { high: 0.78, to: 0.5, fov: 40, toward: 0.7, tall: 1.5, ...o }),
          wide = (o) => this.shot(0.8, 4.7, { high: 1.65, to: 0.55, fov: 44, toward: 0.2, tall: 1.3, ...o });
        both();
        yield* this.cake({
          lines: function* () {
            yield* g.say("tik_17", { actor: m, mood: "love" });
          },
        });
        wide();
        yield* this.friend();
        m.yaw = yawTo(b.pos, p.pos);
        both();
        m.gesture("point");
        yield* g.say("tik_18", { actor: m, mood: "proud" });
        g.mood.hour = null;
        g.sched.run(this.home());
        wide({ high: 1.15, to: 1.35, fov: 50 });
        this.each((a) => (a.lookAt(() => m.pos), a.gesture("wave")));
        g.hero.lookAt(() => m.pos);
        g.hero.gesture("wave");
        yield beat(g, 2.6);
        g.hero.lookAt(null);
      }).call(this),
    );
  }

  /** What time is it, Tik? */
  static *home(T, a) {
    T.close("karla", { yaw: 0.3, dist: 1.1 });
    yield* T.say("tik_19", { mood: "happy", gesture: "wave" });
    T.g.cam.close(a, { yaw: 0.25, dist: 1.2, fov: 30 });
    yield* T.g.say("tik_20", { actor: a, mood: "love" });
  }
  /** The whole world to oneself. */
  static effect(g) {
    const p = g.player;
    let t = 0,
      n = 0;
    g.flow.stop(p.pos);
    const stop = () => {
      g.flow.go({ at: p.pos });
      // Whoever stood near has just seen a child disappear and turn up somewhere else
      for (const b of g.bodies) {
        const a = b.actor;
        if (b.timeless || b.space !== g.space.id || !a?.shown || !a.gesture || !a.feel || b.held || b.dist(p.pos) > 7) continue;
        a.gesture("gasp");
        g.fx.emote(a, TILE.what, { color: "#fff3c4", y: (a.headHeight ?? 0.8) + 0.4 });
      }
    };
    stop.step = (dt, o) => {
      if ((t -= dt) > 0 || o.T - o.t < 3.2) return;
      t = 1;
      g.audio.sfx(n++ % 2 ? "clock_tock" : "clock_tick", { gain: 0.32, rate: 0.9 });
    };
    return stop;
  }
}
