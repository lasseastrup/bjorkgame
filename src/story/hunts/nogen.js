// The first hunt: somebody eats the cake, and nobody is there. Pink footprints walk out through the door by themselves …
import { Hunt } from "../hunt.js";
import { beat, clamp, flat, until, v3, want, yawTo, THREE, TILE } from "../kit.js";
import { toyMaterial, mergeToys, paintGeo } from "../../game/brush.js";

const WAY = [[9.5, -3.2], [6.9, -0.3], [4.7, 1.8], [3.9, 4.6], [0.6, 7.6], [0.1, 11.6], [3, 20], [8, 32], [5, 45], [11, 57], [25, 66]],
  FIELD = { x: 25, z: 66 },
  PINK = "#ff8fbf";

export class NogenHunt extends Hunt {
  static id = "nogen";
  static name = "Nogen";
  static title = "Den, ingen kunne se";
  static icon = "ghost";
  static colour = "#8fe6cf";
  static body = { radius: 0.3, speed: 3 };
  static visit = ["ing_23", "ing_4"];
  static power = { time: 22, line: "ing_24", icon: "ghost" };
  seen = { x: 8, z: 20 };

  /** Pink feet have walked from the cake to the door. */
  *brief(T) {
    const { g, hq } = this,
      r = hq.room,
      from = hq.crumbs ?? { x: 0.55, z: -0.62 },
      way = [[from.x, from.z - 0.55], [-0.1, -1.95], [-1.1, -2.45], [-2.1, -2.35], [-3.0, -2.15], [-3.72, -2.7]];
    let side = 1;
    g.sched.run((function* () {
      for (let i = 0; i < way.length - 1; i++) {
        const [ax, az] = way[i],
          [bx, bz] = way[i + 1],
          l = Math.hypot(bx - ax, bz - az),
          yaw = Math.atan2(bx - ax, bz - az);
        for (let d = 0; d < l; d += 0.19) {
          const k = d / l,
            q = hq.at(ax + (bx - ax) * k + Math.cos(yaw) * 0.075 * side, 0, az + (bz - az) * k - Math.sin(yaw) * 0.075 * side);
          g.blots.add(q.x, q.z, yaw, side, { y: r.origin.y + 0.004, size: 0.075, color: PINK });
          side = -side;
        }
      }
    })());
    T.cut([-1.0, 1.75, 0.6], [-1.75, 0.1, -2.1], 46, 1.15);
    T.glide([-1.9, 1.35, -0.3], [-2.9, 0.15, -2.3], 3.6, 44, 1.15);
    T.look(() => hq.at(-2.4, 0.1, -2.3));
    T.A("karla").gesture("point");
    yield* T.say("ing_b_1", { mood: "surprised", far: true });
    T.close("selma", { yaw: 0.3, dist: 1.05 });
    yield* T.say("ing_b_2", { mood: "joy", gesture: "cheer" });
  }
  *run() {
    const { g } = this;
    yield* this.out({
      big: [[-6, 6], [-7, 1], [-13, 10], [-4, 14], [3, 20], [8, 31], [5, 43], [8, 52]],
      twins: [[14, -14], [21, -6], [25, 4], [24, 18], [18, 30], [10, 38]],
      noor: [[4, 12], [7, 28], [5, 45], [9, 55]],
    });
    yield* this.follow();
    yield* this.paint();
    yield* this.found();
    g.story.powers.offer("nogen");
  }
  // --- Following the tracks -----------------------------------------------------------------------------------------------------
  /** Nobody to be seen, only two feet that leave icing behind, and a shadow with long ears. */
  *follow() {
    const { g, body: b, m, story } = this,
      p = g.player,
      ground = g.world.ground,
      gate = story.gate;
    m.vanish(true, true);
    b.solid = false;
    b.place(WAY[0][0], WAY[0][1], 2.6, null, "island");
    b.hidden = false;
    b.wasNear = undefined;
    m.shown = true;
    m.scaleNow = 1;
    m.onStep = (side) => {
      if (g.space.id !== "island") return;
      const w = m.yaw;
      const x = b.pos.x + Math.cos(w) * 0.12 * side,
        z = b.pos.z - Math.sin(w) * 0.12 * side;
      g.blots.add(x, z, w, side, { ground, size: 0.17, color: PINK });
      if (b.dist(p.pos) < 30) g.fx.burst(v3(x, b.pos.y, z), 4, { y: 0.05, tile: TILE.drop, color: PINK, size: 0.13, add: 0, up: 1.5, speed: 0.6, g: 7, life: 0.7 });
      if (b.dist(p.pos) < 24) g.audio.sfx(["squish_1", "squish_2"], { pos: b.pos, gain: 0.4, rate: 1.5, vary: 0.12 });
    };
    this.later(() => (m.onStep = null));
    g.mood.tune = { set: "play_mos", gains: null, fade: 1.5 };
    this.hint = "ing_1";
    let i = 1,
      peek = 3,
      gone = 0;
    const event = {
      3: () => {
        const box = story.place.at.mailbox;
        box.mail = 1;
        g.audio.sfx("mail_flag", { pos: box.root.position });
        this.giggle();
        this.later(() => (box.mail = this.story.post?.waiting ? 1 : 0));
        g.sched.run((function* () { yield 1.4; box.mail = 0; yield 0.5; box.mail = 1; yield 1.2; box.mail = 0; })());
      },
      4: () => (gate?.swing(1), this.giggle()),
      6: () => this.tell("ing_2", { mood: "scared" }),
      7: () => g.tell("ing_3", { prio: 2, actor: m, far: false }),
      9: () => g.tell("ing_4", { prio: 2, actor: m }),
    };
    b.brain = (q, dt) => {
      const d = b.dist(p.pos),
        [x, z] = WAY[Math.min(i, WAY.length - 1)];
      peek -= dt;
      if (b.dist({ x, z }) < 0.9 && i < WAY.length) event[i++]?.();
      if (i >= WAY.length) return;
      if (d > 11.5) {
        // Too far ahead: it waits, and two eyes look back
        if (b.target) b.stop();
        gone += dt;
        m.facePoint?.(p.pos);
        if (peek < 0) (peek = 3.5 + Math.random() * 2), this.peek();
        if (gone > 14 && d > 24) (gone = 0), this.radio("ing_1");
        return;
      }
      gone = 0;
      const run = clamp(p.speed * 1.08 + (7.5 - d) * 0.9, 2.6, 8.8);
      if (!b.target) b.go(x, z, { speed: run, near: 0.7, timeout: 6, snap: false });
      else b.target.speed = run;
    };
    g.tell("ing_1", { prio: 2, far: true });
    for (let k = 1; k < WAY.length; k++) {
      const q = { x: WAY[k][0], z: WAY[k][1] };
      g.setGoal({ icon: "paw", ...q });
      want(g, { pos: q, r: 1.6, space: "island" });
      const last = k === WAY.length - 1;
      yield () => g.space.id === "island" && (flat(p.pos, q) < (last ? 8 : 6.5) || i > k + 1);
    }
    yield () => i >= WAY.length || b.dist(FIELD) < 6;
    want(g, null);
    b.brain = null;
  }
  giggle() {
    this.g.audio.sfx(["mos_giggle_1", "mos_giggle_2", "mos_giggle_3"], { pos: this.body.pos, rate: 1.45, gain: 0.8 });
  }
  /** Two eyes in the empty air, for a moment. */
  peek(s = 1.5) {
    const m = this.m;
    if (this.peeking) return;
    this.peeking = true;
    m.eyes = 1;
    m.lookAt(() => this.g.player.pos);
    if (Math.random() < 0.6) this.giggle();
    this.g.sched.run((function* () { yield s; })()).onEnd(() => ((this.peeking = false), m.paint[2] < 0.5 && (m.eyes = 0)));
  }
  // --- Paint --------------------------------------------------------------------------------------------------------------------------
  *paint() {
    const { g, body: b, m, team } = this,
      p = g.player,
      total = 3;
    let hits = 0,
      calm = 0,
      wait = 0,
      hurt = 0;
    this.hint = "ing_5";
    g.mood.tune = { set: "play_prut", gains: null, fade: 1 };
    team.watch = m;
    this.later(() => (team.watch = null));
    b.brain = (q, dt) => {
      hurt = Math.max(0, hurt - dt);
      calm += dt;
      if (b.target || hurt > 0.8) return;
      wait -= dt;
      const near = b.dist(p.pos) < 1.9 && calm < 12;
      if (wait > 0 && !near) return;
      // Round and round the child, never far away: the shadow gives it away
      const a = yawTo(p.pos, b.pos) + (Math.random() < 0.5 ? 1 : -1) * (0.7 + Math.random() * 1.1),
        r = 2.6 + Math.random() * 1.7,
        x = p.pos.x + Math.sin(a) * r,
        z = p.pos.z + Math.cos(a) * r,
        out = Math.hypot(x - FIELD.x, z - FIELD.z) > 11,
        q2 = out ? { x: FIELD.x + Math.sin(a) * 3, z: FIELD.z + Math.cos(a) * 3 } : { x, z };
      b.go(q2.x, q2.z, { speed: calm > 12 ? 2 : 3.6, near: 0.3, timeout: 2.2, snap: false });
      wait = 1.0 + Math.random() * 1.1 + Math.min(1.5, calm * 0.05);
      if (Math.random() < 0.55) this.peek(0.9);
    };
    const swat = {
      pos: () => b.pos,
      r: 0.75,
      space: "island",
      hit: (from, dir) => {
        if (hurt > 0 || hits >= total) return;
        hits++;
        hurt = 2.2;
        calm = 0;
        m.paint = [1, hits > 1 ? 1 : 0, hits > 2 ? 1 : 0];
        b.stop();
        b.hop(5);
        b.vel.x = dir.x * 2.4;
        b.vel.z = dir.z * 2.4;
        m.squash?.kick?.(-3.5);
        g.audio.sfx(["squish_1", "squish_2"], { pos: b.pos, gain: 0.9 });
        g.audio.sfx(`stardust_${3 + hits * 2}`, { gain: 0.8 });
        g.fx.burst(b.pos, 34, { y: 0.45, tile: [TILE.splat, TILE.drop, TILE.star], colors: ["#8fe6cf", "#fff6b0", "#ff8fbf"], size: 0.22, speed: 3.4, add: 0, g: 6 });
        if (hits > 2) m.eyes = 1;
        else this.peek(1.8);
        this.painted = hits;
      },
    };
    g.swats.add(swat);
    this.later(() => g.swats.delete(swat));
    const aim = () => {
      g.setGoal({ icon: "brush", x: b.pos.x, z: b.pos.z, count: hits, total });
      want(g, { pos: b.pos, press: "act", r: 2.9, space: "island" });
    };
    aim();
    g.tell("ing_5", { prio: 2, far: true });
    this.painted = 0;
    yield* this.hit(1, aim);
    yield* g.say("ing_8", { actor: m, mood: "surprised" });
    yield* this.net();
    aim();
    yield* this.hit(2, aim);
    m.gesture("laugh");
    yield* g.say("ing_9", { actor: m, mood: "joy" });
    aim();
    yield* this.hit(3, aim);
    b.brain = null;
    b.stop();
    want(g, null);
    g.setGoal(null);
    m.eyes = 1;
    m.shy = 1;
    yield 0.7;
  }
  *hit(n, aim) {
    const g = this.g;
    let t = 0;
    yield (dt) => {
      t += dt;
      if ((this.aimT = (this.aimT ?? 0) - dt) < 0 && !g.cutscene) (this.aimT = 0.4), aim();
      if (t > 9 && !g.talking && !this.reminded) (this.reminded = true), this.radio("ing_5");
      return this.painted >= n;
    };
  }
  /** Somebody else has a net, and is very quick with it. */
  *net() {
    const { g, kids, body: b, team } = this,
      s = kids.selma,
      v = kids.viggo,
      p = g.player;
    // They have heard it, wherever they were
    for (const [q, a] of [[s, 0.6], [v, 1.1]]) {
      if (q.space === "island" && q.actor.shown && q.dist(p.pos) < 14) continue;
      const w = p.yaw + Math.PI + a;
      this.hq.stand(q);
      q.hidden = false;
      q.place(p.pos.x + Math.sin(w) * 9, p.pos.z + Math.cos(w) * 9, w + Math.PI, null, "island");
      q.actor.shown = true;
      q.wasNear = undefined;
    }
    if (!team.has("selma") && this.choice === 0) this.guests = true;
    s.busy = v.busy = true;
    try {
      const at = { x: b.pos.x, z: b.pos.z },
        w = yawTo(at, p.pos) + 1.2;
      v.solid = s.solid = false;
      const going = v.go(at.x + Math.sin(w) * 0.6, at.z + Math.cos(w) * 0.6, { speed: 5.4, near: 0.2, timeout: 2, snap: true });
      v.actor.lookAt(() => b.pos);
      yield* until(going, 2.2);
      v.actor.gesture("point");
      const q = { x: v.pos.x + Math.sin(w) * 0.95, z: v.pos.z + Math.cos(w) * 0.95 },
        run = s.go(q.x, q.z, { speed: 6.2, near: 0.2, timeout: 2, snap: true, face: yawTo(q, v.pos) });
      yield* until(run, 2.2);
      yield* g.scene((function* () {
        // Both of them half towards the lens
        const to = yawTo(s.pos, v.pos),
          mid = v3((s.pos.x + v.pos.x) / 2, v.pos.y + 0.6, (s.pos.z + v.pos.z) / 2),
          far = g.cam.portrait ? 3.3 : 2.3,
          pos = g.cam.best([1, -1].map((k) => [[mid.x + Math.sin(to + k) * far, mid.y + 0.35, mid.z + Math.cos(to + k) * far], 0]), [mid], [s.actor, v.actor]),
          side = Math.sin(yawTo(mid, { x: pos[0], z: pos[2] }) - to) > 0 ? 1 : -1;
        s.actor.yaw = to + side * 0.4;
        v.actor.yaw = to + Math.PI - side * 1.35;
        v.actor.lookAt(() => g.engine.camera.position); // he looks at us, and does not even sigh
        g.cam.cut(pos, [mid.x, mid.y - 0.04, mid.z], 38);
        g.cam.film(far, 0.8);
        s.actor.gesture("throw");
        g.audio.sfx("cloth_flap", { pos: s.pos, rate: 1.3 });
        yield beat(g, 0.35);
        const n = netOver(g, v.actor);
        this.later(n.off);
        g.audio.sfx("land_soft_1", { pos: v.pos });
        v.actor.feel("surprised");
        s.actor.feel("joy");
        yield* g.say("ing_6", { actor: s.actor, mood: "joy", gesture: "cheer" });
        v.actor.gesture("shrug");
        yield* g.say("ing_7", { actor: v.actor, mood: "sad" });
        g.hero.feel("joy");
        g.hero.gesture("laugh");
        g.muffin.cheer();
        s.actor.feel("surprised");
        this.giggle();
        yield beat(g, 0.8);
        n.off();
      }).call(this));
    } finally {
      s.busy = v.busy = false;
      v.actor.lookAt(null);
      if (this.choice === 0) team.join(s, v);
      s.solid = v.solid = true;
    }
  }
  // --- Somebody -----------------------------------------------------------------------------------------------------------------------
  *found() {
    const { g, m, body: b, kids } = this,
      p = g.player,
      A = (id) => kids[id].actor;
    m.facePoint?.(p.pos);
    yield* g.scene((function* () {
      m.lookAt(() => p.pos);
      p.yaw = yawTo(p.pos, b.pos);
      g.hero.lookAt(() => m);
      if (b.dist(p.pos) > 1.9 || b.dist(p.pos) < 1.0) {
        const w = yawTo(b.pos, p.pos);
        p.place(b.pos.x + Math.sin(w) * 1.5, b.pos.z + Math.cos(w) * 1.5, w + Math.PI);
        g.muffin.beside();
      }
      m.yaw = yawTo(b.pos, p.pos);
      this.clearing(m);
      this.shot(0.55, 1.75, { high: 0.55, to: 0.36, fov: 34 });
      g.mood.tune = { set: "reunion", gains: null, fade: 2 };
      yield* g.say("ing_10", { actor: m, mood: "scared" });
      // They all come running
      const wide = (o) => this.shot(0.8, 4.7, { high: 1.65, to: 0.5, fov: 44, toward: 0.2, tall: 1.3, ...o });
      wide();
      yield* this.everybody(m, { r: 2.0 });
      m.yaw = this.mid.yaw + 0.25;
      this.look("karla");
      A("karla").lookAt(() => m.pos);
      m.lookAt(() => A("karla"));
      yield* g.say("ing_11", { mood: "happy", gesture: "wave" });
      m.lookAt(() => p.pos);
      m.yaw = this.mid.yaw + 0.3;
      this.shot(0.62, 1.7, { high: 0.5, to: 0.36, fov: 34 });
      m.shy = 0.5;
      yield* g.say("ing_12", { actor: m, mood: "sad" });
      m.shy = 0.35;
      yield beat(g, 0.3);
      yield* g.say("ing_13", { actor: m, mood: "sad", gesture: "shrug" });
      yield beat(g, 0.4);
      this.look("karla");
      yield* g.say("ing_14", { mood: "surprised", gesture: "hands" });
      this.look("viggo");
      yield* g.say("ing_15", { mood: "happy", gesture: "point" });
      m.shy = 0.2;
      this.look("selma");
      yield* g.say("ing_16", { mood: "joy", gesture: "cheer" });
      m.shy = 0;
      m.lookAt(() => p.pos);
      this.shot(0.5, 1.5, { high: 0.5, to: 0.36, fov: 34 });
      yield* g.say("ing_17", { actor: m, mood: "surprised" });
      wide();
      this.cheer();
      g.hero.gesture("cheer");
      yield* g.say("ing_18", { far: true });
      m.feel("joy");
      m.gesture("cheer");
      b.hop(5.4);
      g.fx.hearts(m.pos, 8, 0.7);
      // Once round and say hello to everybody
      g.sched.run((function* () {
        const w = yawTo(b.pos, p.pos),
          c = { x: b.pos.x, z: b.pos.z };
        for (let i = 0; i < 5; i++) {
          b.hop(4);
          yield* until(b.go(c.x + Math.sin(w + i * 1.25) * 0.75, c.z + Math.cos(w + i * 1.25) * 0.75, { speed: 3.4, near: 0.15, timeout: 0.7, snap: false }), 0.8);
          m.gesture("wave");
        }
        b.go(c.x, c.z, { speed: 3, near: 0.12, face: w, timeout: 1 });
      })());
      yield* g.say("ing_19", { actor: m, mood: "joy" });
      yield beat(g, 1);
      m.yaw = yawTo(b.pos, p.pos);
      m.lookAt(() => p.pos);
      const both = () => this.shot(1.12, 2.35, { high: 0.72, to: 0.46, fov: 40, toward: 0.72, tall: 1.5 });
      both();
      yield* g.say("ing_20", { actor: m, mood: "sly" });
      yield beat(g, 0.2);
      yield* this.cake();
      wide();
      yield* this.friend();
      m.yaw = yawTo(b.pos, p.pos);
      both();
      m.gesture("point");
      yield* g.say("ing_21", { actor: m, mood: "proud" });
      g.sched.run(this.home());
      wide({ high: 1.15, to: 1.35, fov: 50 });
      this.each((a) => (a.lookAt(() => m.pos), a.gesture("wave")));
      g.hero.lookAt(() => m.pos);
      g.hero.gesture("wave");
      yield beat(g, 2.6);
    }).call(this));
  }
  /** Nobody can see the child: not the drones, not the crabs, and Mormor least of all. Only the boots. */
  static effect(g) {
    const p = g.player,
      asked = new Set();
    let t = 0;
    p.unseen = true;
    g.audio.sfx("stardust_5", { gain: 0.8 });
    g.fx.burst(p.pos, 30, { y: 0.6, tile: [TILE.star, TILE.spark], color: this.colour, size: 0.2, speed: 1.6 });
    const stop = () => {
      p.unseen = false;
      g.fx.burst(p.pos, 22, { y: 0.6, tile: [TILE.star, TILE.spark], color: this.colour, size: 0.2, speed: 1.6 });
      for (const a of asked) a.lookAt(null);
    };
    // Those who stand close by hear steps, and see a pair of boots
    stop.step = (dt) => {
      if ((t -= dt) > 0) return;
      t = 0.4;
      for (const b of g.bodies)
        if (b !== g.muffin && b.actor?.feel && b.actor.gesture && b.actor.shown && b.space === g.space.id && !b.held && !b.actor.busy && !asked.has(b.actor) && b.dist(p.pos) < 2.8) {
          asked.add(b.actor);
          b.actor.lookAt(() => p.pos.clone().setY(p.pos.y + 0.1));
          b.actor.feel?.("surprised");
          g.fx.emote(b.actor, TILE.what, { color: "#fff3c4", y: (b.actor.headHeight ?? 0.7) + 0.45 });
          b.actor.gesture("gasp");
          return;
        }
    };
    return stop;
  }
  static *home(T, a) {
    const g = T.g;
    g.cam.focusOn(3, 0);
    yield* T.say("ing_22", { far: true });
    a.gesture("cheer");
    yield* g.say("ing_23", { actor: a, mood: "joy" });
  }
}
/** A net of light threads over somebody's head and shoulders. */
function netOver(g, actor) {
  const list = [],
    dome = (a, t) => [Math.cos(a) * Math.sin(t) * 0.36, Math.cos(t) * 0.42, Math.sin(a) * Math.sin(t) * 0.36],
    pipe = (pts) => paintGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 14, 0.0055, 4), "#fff6e4");
  for (let i = 0; i < 12; i++) list.push(pipe([0.05, 0.5, 1, 1.5, 1.9].map((t) => dome((i / 12) * Math.PI * 2 + t * 0.35, t))));
  for (let i = 0; i < 12; i++) list.push(pipe([0.05, 0.5, 1, 1.5, 1.9].map((t) => dome((i / 12) * Math.PI * 2 - t * 0.35, t))));
  list.push(paintGeo(new THREE.TorusGeometry(0.345, 0.014, 6, 30).rotateX(Math.PI / 2).translate(0, -0.13, 0), "#d9a25c"));
  const m = new THREE.Mesh(mergeToys(list), toyMaterial());
  m.renderOrder = 31;
  g.root.add(m);
  let t = 0,
    gone = false;
  const q = {
    update(dt) {
      t += dt;
      const k = 1 + 0.25 * Math.exp(-t * 7) * Math.sin(t * 22);
      m.position.set(actor.pos.x, actor.pos.y + (actor.headHeight ?? 0.8) * 0.8 + 0.35 * Math.max(0, 1 - t * 6), actor.pos.z);
      m.scale.set(k, 2 - k, k);
    },
  };
  g.props.add(q);
  return { off: () => gone || ((gone = true), g.props.delete(q), m.removeFromParent()) };
}
