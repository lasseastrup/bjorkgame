// What all the hunts have in common: everybody runs out of the muffin, some alone, some two and two, some in a large group.
// One can meet them on the way. And whoever has found the monster is never alone with it for long: they all come running.
import { KIDS, LITTLE, TEAM } from "../content/catchers.js";
import { LINES } from "../content/lines.js";
import { Line } from "./team.js";
import { strokes } from "./care.js";
import { slices } from "./cake.js";
import { hold, item } from "../game/items.js";
import { all, beat, Bubble, clamp, flat, lerp, over, pick, until, v3, want, wrapAngle, yawTo, TILE } from "./kit.js";

const ALL = Object.keys(KIDS);

export class Hunt {
  constructor(hq) {
    Object.assign(this, { hq, story: hq.story, g: hq.g, team: hq.team, kids: hq.kids, choice: 1, hint: null, groups: [], off: [], t: 0 });
    this.body = hq.monsters[this.id];
    this.m = this.body.actor;
  }
  get id() {
    return this.constructor.id;
  }
  /** Who walks with the child. */
  get mates() {
    return this.choice === 2 ? ALL : this.choice === 1 ? TEAM : [];
  }
  /** What is told at the table. */
  *brief() {}
  *run() {}
  /** Every step while the hunt is on. */
  step(dt) {
    this.t += dt;
    const g = this.g;
    for (const w of this.groups) w.step(dt);
    // Whoever goes indoors in the middle of it all finds the way out again
    if (g.space.id !== "island") {
      if (g.goal?.way !== g.space.id && !g.cutscene) {
        const at = this.story.home.way("island");
        this.kept ??= { goal: g.goal, want: g.want };
        g.setGoal({ icon: "muffinhus", x: at.x, z: at.z, space: g.space.id, way: g.space.id });
        want(g, { pos: at, press: "act", r: 1.1, space: g.space.id });
      }
    } else if (this.kept) {
      g.setGoal(this.kept.goal);
      want(g, this.kept.want);
      this.kept = null;
    }
    this.act?.(dt);
  }
  /** Tidy up, however it ends. */
  end() {
    for (const f of this.off.splice(0).reverse()) f();
    for (const w of this.groups.splice(0)) w.end();
    this.g.mood.tune = null;
    this.g.blots.clear();
    this.hint = null;
  }
  later(fn) {
    this.off.push(fn);
    return fn;
  }
  /** Something that happens in every picture until the hunt is over. */
  every(fn) {
    const q = { update: fn };
    this.g.props.add(q);
    return this.later(() => this.g.props.delete(q));
  }
  put(mesh, p = null) {
    this.g.root.add(mesh);
    if (p) mesh.position.copy(p);
    this.later(() => mesh.removeFromParent());
    return mesh;
  }

  // --- Talking ---------------------------------------------------------------------------------------------------------------
  /** Is this one close enough to be heard? */
  here(id, r = 13) {
    const b = this.kids[id] ?? (id === this.id ? this.body : null);
    return !!b && b.space === this.g.space.id && b.dist(this.g.player.pos) < r;
  }
  /** Said by somebody who is here; left out if they are somewhere else. */
  *say(id, o = {}) {
    const who = LINES[id][0],
      b = this.kids[who];
    if (b && !this.here(who)) return;
    if (b && !this.g.cutscene) b.actor.gesture(o.gesture ?? pick(["talk1", "talk2"]));
    yield* this.g.say(id, { mood: "happy", ...o });
  }
  tell(id, o = {}) {
    const who = LINES[id][0];
    if (this.kids[who] && !this.here(who)) return;
    this.g.tell(id, { prio: 2, ...o });
  }
  radio(id, o = {}) {
    this.g.tell(id, { prio: 2, far: true, ...o });
  }

  // --- Out through the door -----------------------------------------------------------------------------------------------------
  /** Everybody comes tumbling out, and then they split up. `routes`: { big, twins, noor }: where the others walk. */
  *out(routes = {}) {
    const { g, hq, kids, team } = this,
      p = g.player,
      m = g.muffin,
      at = hq.outside,
      door = hq.story.place.spot("hq", "door"),
      s = Math.sin(at.yaw),
      c = Math.cos(at.yaw),
      spot = (x, z) => ({ x: at.x + c * x + s * z, z: at.z - s * x + c * z }),
      free = p.lock();
    try {
      for (const id in kids) hq.away(kids[id]), hq.stand(kids[id]);
      g.setSpace("island");
      g.mood.snapLight = true;
      hq.prop.open = 1;
      const q = spot(0.1, 1.5);
      p.place(q.x, q.z, at.yaw);
      m.beside();
      const mates = this.mates;
      // Two and two, tightly packed in front of the door
      const row = { selma: [-0.75, 1.1], viggo: [0.95, 1.05], karla: [0.1, 0.1], ib: [-1.5, 0.5], bo: [-1.35, 1.45], noor: [1.75, 0.35], fie: [1.6, 1.35], anton: [-0.7, 0.1], malle: [0.95, 0.15] };
      for (const id in row) {
        const b = kids[id],
          w = spot(...row[id]);
        b.space = "island";
        b.solid = false;
        b.hidden = false;
        b.place(w.x, w.z, at.yaw, null, "island");
        b.wasNear = undefined;
        b.actor.shown = true;
        b.actor.feel("joy");
      }
      yield* g.scene((function* () {
        const e = spot(-1.4, 6.2),
          f = spot(-0.6, 4.6),
          y = g.world.ground.heightAt(e.x, e.z);
        g.cam.cut(g.cam.back([e.x, y + 1.15, e.z], [q.x, p.pos.y + 0.72, q.z], 1.35), [q.x, p.pos.y + 0.72, q.z], 46);
        g.sched.run(g.cam.move(g.cam.back([f.x, y + 0.95, f.z], [q.x, p.pos.y + 0.68, q.z], 1.5), [q.x, p.pos.y + 0.68, q.z], { fov: 46, time: beat(g, 4) }));
        g.audio.sfx("door_creak", { pos: door, gain: 0.7 });
        g.audio.sting("sting_quest", { duck: 0.5 });
        g.sched.run(g.iris(true, 0.6));
        for (const id in row) if (id !== "karla") g.sched.run((function* () { yield Math.random() * 0.4; kids[id].hop(4.2); kids[id].actor.gesture("cheer"); })());
        g.hero.gesture("cheer");
        m.cheer();
        yield beat(g, 1.25);
        this.split(routes);
        g.hero.gesture("wave");
        yield beat(g, 1.9);
        for (const id of mates) kids[id].actor.lookAt(() => p.pos);
      }).call(this));
      void team;
    } finally {
      hq.prop.open = 0;
      free();
    }
  }
  split(routes) {
    const { g, kids, team } = this,
      mates = this.mates;
    team.leave();
    // A long line has Karla in front
    team.join(...(this.choice === 2 ? ["karla", "noor", "selma", "viggo", "ib", "bo", "fie", "anton", "malle"] : mates).map((id) => kids[id]));
    team.trail = [];
    for (const b of team.list) b.solid = true;
    if (this.choice === 2) return;
    const G = (ids, way, o) => way && this.groups.push(new Walk(this, ids.map((id) => kids[id]), way, o));
    G(["karla", ...LITTLE], routes.big, { lines: [["grp_k_1"], ["grp_k_2", "grp_f_1"], ["grp_a_1"], ["grp_m_1"]], speed: 2.1 });
    G(["ib", "bo"], routes.twins, { lines: [["grp_t_1", "grp_t_2"], ["grp_t_3", "grp_t_4"]], speed: 2.7 });
    G(["noor"], routes.noor, { lines: [["grp_n_1"], ["grp_n_2"]], speed: 3.1, once: true });
    void g;
  }

  // --- All together at the end ------------------------------------------------------------------------------------------------
  /** From here on pictures are taken of this place: the hero stands on one side of it, and the side next to that stays open. */
  middle(who = this.m) {
    const p = this.g.player;
    this.mid = { x: who.pos.x, y: who.pos.y, z: who.pos.z, yaw: yawTo(who.pos, p.pos) };
    return this.mid;
  }
  /** A picture of the middle from the open side. a: 0 = over the hero's shoulder, 1.57 = right from the side; `toward`: metres from the middle towards the hero that the lens aims at. */
  shot(a, d, { high = 0.7, to = 0.45, fov = 40, toward = 0, seconds = 0, tall = 1.45 } = {}) {
    const { g, mid: c } = this,
      k = d * (g.cam.portrait ? tall : 1),
      w = c.yaw + a,
      floor = (x, z, y) => Math.max(y, g.space.floor(x, z, y + 1) + 0.3),
      tx = c.x + Math.sin(c.yaw) * toward,
      tz = c.z + Math.cos(c.yaw) * toward,
      x = tx + Math.sin(w) * k,
      z = tz + Math.cos(w) * k;
    g.cam.cut([x, floor(x, z, c.y + high), z], [tx, c.y + to, tz], fov, seconds);
    g.cam.film(k, d > 3.4 ? 0.3 : 0.8);
  }
  /** Places in a ring round the middle, all but the side the pictures are taken from. */
  places(r, ids = ALL) {
    const c = this.mid,
      order = ["karla", "selma", "viggo", "fie", "noor", "ib", "bo", "anton", "malle"].filter((id) => ids.includes(id)),
      gap = Math.min(0.62, 3.95 / Math.max(1, order.length - 1));
    return order.map((id, i) => {
      const a = c.yaw - 0.8 - i * gap,
        R = r + (LITTLE.includes(id) ? -0.2 : 0) + (id === "karla" ? 0.2 : 0);
      return { id, a, side: i < order.length / 2 ? 1 : -1, x: c.x + Math.sin(a) * R, z: c.z + Math.cos(a) * R };
    });
  }
  /** Whoever stands about in the middle steps back, before the first picture is taken. */
  clearing(who = this.m, r = 4.6) {
    const { kids, team } = this,
      c = this.middle(who);
    team.leave();
    for (const q of this.places(r)) {
      const b = kids[q.id];
      if (b.space !== this.g.space.id || !b.actor.shown || b.dist(c) > 7) continue;
      this.hq.stand(b);
      b.busy = true;
      b.solid = false;
      b.place(q.x, q.z, yawTo(q, c), null, b.space);
      b.actor.lookAt(() => who.pos);
    }
    this.tuck();
  }
  /** Muffin sits beside the child, on the side where it hides nobody. */
  tuck() {
    const m = this.g.muffin,
      { mid: c } = this,
      a = c.yaw - 0.3,
      r = 2.45;
    if (!m.on) return;
    if (m.mode !== "scene") this.later(() => ((m.mode = "follow"), m.actor.lookAt(null)));
    m.mode = "scene";
    m.place(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + Math.PI, null, this.g.space.id);
    m.actor.lookAt(() => this.m.pos);
  }
  /** After a cut: whoever of the team stands between the lens and what it looks at has just stepped aside. */
  makeWay(r = 1.0) {
    const { g, kids } = this,
      s = g.cam.shot;
    if (!s) return;
    const dx = s.look.x - s.pos.x,
      dz = s.look.z - s.pos.z,
      l = Math.hypot(dx, dz) || 1,
      ux = dx / l,
      uz = dz / l;
    for (const id in kids) {
      const b = kids[id];
      if (b.space !== g.space.id || !b.actor.shown) continue;
      const x = b.pos.x - s.pos.x,
        z = b.pos.z - s.pos.z,
        along = x * ux + z * uz,
        side = x * uz - z * ux;
      if (along < -0.8 || along > l - 0.8 || Math.abs(side) > r) continue;
      const k = (side < 0 ? -1 : 1) * (r + 0.9);
      b.place(s.pos.x + ux * along + uz * k, s.pos.z + uz * along - ux * k, b.actor.yaw, null, b.space);
    }
  }
  /** One of those in the ring, seen from the middle: close enough that nobody gets in between. */
  look(id, { yaw = -0.35, fov = 34, ...o } = {}) {
    const { g } = this;
    g.cam.close(this.kids[id].actor, { yaw, dist: g.cam.portrait ? 0.58 : 1.1, fov, ...o });
  }
  /** Everybody comes running and stands round `who`. */
  *everybody(who = this.m, { r = 2.0, ids = ALL, from = 11 } = {}) {
    const { g, kids, hq } = this,
      c = this.middle(who);
    for (const w of this.groups.splice(0)) w.end();
    this.team.leave();
    const order = this.places(r, ids),
      done = [];
    order.forEach(({ id, a, side, ...q }, i) => {
      const b = kids[id];
      hq.stand(b);
      b.busy = true;
      b.solid = false;
      if (b.space !== g.space.id || !b.actor.shown || b.dist(q) > 16) {
        const A = a + side * 0.25;
        b.hidden = false;
        b.place(c.x + Math.sin(A) * from, c.z + Math.cos(A) * from, yawTo(q, c), null, g.space.id);
        b.wasNear = undefined;
        b.actor.shown = true;
      }
      const go = b.go(q.x, q.z, { speed: 4.6 + (i % 3) * 0.5, near: 0.15, face: yawTo(q, c), timeout: beat(g, 4), snap: true });
      done.push(go);
      b.actor.lookAt(() => who.pos);
      b.actor.feel("happy");
    });
    this.ring = order.map((q) => q.id);
    this.tuck();
    yield* until(() => done.every((f) => f()), 4.2);
    return this.ring;
  }
  /** Something all of them do, one a little after the other. */
  each(fn, ids = this.ring ?? this.mates, gap = 0.06) {
    ids.forEach((id, i) => this.g.sched.run((function* (b) { yield i * gap; fn(b.actor, id, b); })(this.kids[id])));
  }
  cheer(ids) {
    this.each((a, id, b) => {
      a.feel("joy");
      a.gesture("cheer");
      if (id !== "karla") b.hop(3.8 + Math.random());
    }, ids);
  }
  /** We catch monsters with cake: the child holds it out, and it is gone in three bites. */
  *cake({ lines = null, eat = 5 } = {}) {
    const { g, m } = this,
      h = g.hero,
      p = g.player,
      c = slices(8);
    c.scale.setScalar(0.72);
    g.brush.away = true;
    m.facePoint?.(p.pos);
    p.yaw = yawTo(p.pos, m.pos);
    const y = p.pos.y + 0.44,
      at = () => v3(p.pos.x + Math.sin(p.yaw) * 0.36, y, p.pos.z + Math.cos(p.yaw) * 0.36);
    h.hand("L", () => at().add(v3(Math.cos(p.yaw) * 0.15, -0.01, -Math.sin(p.yaw) * 0.15)));
    h.hand("R", () => at().add(v3(-Math.cos(p.yaw) * 0.15, -0.01, Math.sin(p.yaw) * 0.15)));
    g.root.add(c);
    c.position.copy(at());
    try {
      h.feel("joy");
      for (let i = 0; i < eat; i++) {
        const s = c.children[(i * 3) % 8],
          from = s.position.clone(),
          to = v3();
        g.sched.run((function* () {
          yield* over(beat(g, 0.3), (t) => {
            c.worldToLocal(to.set(m.pos.x, m.pos.y + (m.headHeight ?? 0.5) * (m.scaleNow ?? 1) * 0.86, m.pos.z));
            s.position.lerpVectors(from, to, t * 0.8);
          });
          s.visible = false;
        })());
        m.gesture("eat");
        yield beat(g, 0.32);
        g.audio.sfx(`bite_${1 + (i % 3)}`, { pos: m.pos });
        g.fx.burst(m.pos, 10, { y: (m.headHeight ?? 0.5) * 0.8, spread: 0.12, tile: TILE.crumb, colors: ["#ff9cc2", "#f2c27a", "#fff3da"], size: 0.06, add: 0, up: 0.9, speed: 1, g: 6 });
        yield beat(g, 0.2);
      }
    } finally {
      c.removeFromParent();
      h.hand("L", null).hand("R", null);
      g.brush.away = false;
    }
    m.stopGestures();
    m.feel("love");
    g.fx.hearts(m.pos, 8, m.headHeight ?? 0.6);
    if (lines) yield* lines();
  }
  /** From now on one of us: a card with the name, and everybody cheers. */
  *friend() {
    const { g, m } = this,
      H = this.constructor;
    g.audio.sting("sting_friend", { duck: 0.25 });
    g.ui.title(H.name, H.title, 3.4, H.colour);
    m.feel("joy");
    m.gesture("cheer");
    this.cheer();
    g.hero.feel("joy");
    g.hero.gesture("cheer");
    g.muffin.cheer();
    g.fx.confetti(m.pos, 90, 1.8, 4);
    g.fx.hearts(m.pos, 6, 0.8);
    g.mark(`h_${this.id}`);
    g.stats.hunts = (g.stats.hunts ?? 0) + 1;
    yield beat(g, 1.9);
  }
  /** Home to the hole in the wall, in a bubble over the trees. */
  *home() {
    const { g, body, hq } = this,
      at = hq.prop.root.position;
    yield* fly(g, body, at);
    hq.away(body);
    body.actor.scaleNow = 1;
  }
}

/** By bubble up over the trees, and down the chimney of the muffin. */
export function* fly(g, body, to) {
  const a = body.actor,
    b = new Bubble(g, a),
    s = a.pos.clone();
  body.solid = false;
  body.held = true;
  a.gesture("wave");
  g.audio.sfx("bubble_wobble", { pos: a.pos });
  let t = 0;
  const T = g.fast ? 0.05 : 8,
    size = a.scaleNow;
  try {
    yield (dt) => {
      t = Math.min(1, t + dt / T);
      const k = t * t * (3 - 2 * t);
      a.pos.set(lerp(s.x, to.x, k), lerp(s.y, to.y + 6, k) + Math.sin(k * Math.PI) * 14 + Math.sin(t * 14) * 0.4 * (1 - t), lerp(s.z, to.z, k));
      a.scaleNow = size * (1 - 0.6 * k);
      return t >= 1;
    };
  } finally {
    b.remove();
    a.scaleNow = 1;
    body.held = false;
  }
}
/** A group on its way round. Whoever meets it hears how it goes. */
export class Walk {
  constructor(hunt, bodies, way, { lines = [], speed = 2.2, once = false } = {}) {
    Object.assign(this, { hunt, g: hunt.g, lead: bodies[0], bodies, way, lines, speed, once, i: 0, dir: 1, wait: 0, told: 0, quiet: 0 });
    this.line = new Line(hunt.g, bodies[0]);
    this.line.join(...bodies.slice(1));
    this.lead.solid = true;
    this.lead.swims = true;
  }
  step(dt) {
    const { g, lead: b, way } = this,
      p = g.player;
    this.quiet = Math.max(0, this.quiet - dt);
    if (g.space.id !== "island" || b.busy) return;
    const near = b.dist(p.pos);
    if (near > 70) {
      // Nobody sees them: they get on as they would have
      const [x, z] = way[this.i];
      if ((this.wait -= dt) < -Math.hypot(x - b.pos.x, z - b.pos.z) / this.speed) this.next(), b.place(x, z, b.yaw, null, "island"), (this.wait = 0);
      return;
    }
    this.line.step(dt);
    if (near < 4.6 && this.quiet <= 0 && !g.talking && !g.cutscene && this.lines.length && p.free) return void this.meet();
    if (this.talk) return;
    if ((this.wait -= dt) > 0) return;
    const [x, z] = way[this.i];
    if (b.dist({ x, z }) < 0.9) {
      this.next();
      this.wait = Math.random() < 0.45 ? 1.4 + Math.random() * 2.4 : 0; // look under a stone
      if (this.wait) b.stop(), b.actor.gesture(pick(["think", "point", "shrug"]));
      return;
    }
    if (!b.target) b.go(x, z, { speed: this.speed, near: 0.6, timeout: 6, snap: false, path: true });
  }
  next() {
    const n = this.way.length;
    if (this.once && this.i === n - 1) return;
    if (this.i + this.dir >= n || this.i + this.dir < 0) this.dir *= -1;
    this.i = clamp(this.i + this.dir, 0, n - 1);
  }
  meet() {
    const { g, lead: b } = this,
      p = g.player,
      list = this.lines[this.told++ % this.lines.length];
    this.quiet = 26;
    this.talk = g.sched.run(function* () {
      b.stop();
      for (const q of this.bodies) q.actor.lookAt(() => p.pos);
      for (const id of list) {
        const who = this.bodies.find((q) => q.id === LINES[id][0]) ?? b;
        if (who.dist(p.pos) > 11) break;
        if (!who.actor.wheels) who.actor.face?.(yawTo(who.pos, p.pos));
        who.actor.gesture(pick(["talk1", "talk2", "wave"]));
        yield* g.say(id, { actor: who.actor, mood: "happy" });
        yield 0.2;
      }
      yield 0.6;
      for (const q of this.bodies) q.actor.lookAt(null);
    }.call(this)).onEnd(() => (this.talk = null));
  }
  end() {
    this.talk?.cancel();
    this.talk = null;
    this.line.leave();
    this.lead.stop();
  }
}
export { ALL, TEAM, LITTLE, all, flat, hold, item, strokes, wrapAngle };
