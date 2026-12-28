// Children who go out together. They walk where whoever is in front has walked: on both sides of the hero like geese, so that
// nobody stands between the hero and the lens, or in a long line behind Karla like ducklings. When everybody stands still
// they come closer and look at what there is to see.
import { clamp, dampAngle, pick, wrapAngle, TILE } from "./kit.js";

const STEP = 0.14, // how close the points of the trail are
  // Where they stand when nobody walks, as the lens sees it: sideways, and away from it
  PLACES = [[-1.35, 0.7], [1.4, 0.85], [-2.25, 0.1], [2.3, 0.2], [-1.9, 1.8], [1.95, 1.9], [0.1, 2.2], [-3.1, 0.9], [3.1, 1.0]];

export class Line {
  /** `front`: { pos, speed, yaw, grounded } of whoever they follow; the hero if nothing else is said. */
  constructor(g, front = null, { first = front ? 1.05 : 0.45, gap = 0.8, pairs = !front, spread = 0.12 } = {}) {
    Object.assign(this, { g, front: front ?? g.player, hero: !front, first, gap, pairs, spread, list: [], trail: [], still: 0, at: null });
  }
  get ids() {
    return this.list.map((b) => b.id);
  }
  has(id) {
    return this.list.some((b) => b.id === id);
  }
  /** Bodies join at the end of the line. */
  join(...bodies) {
    for (const b of bodies) {
      if (this.list.includes(b)) continue;
      b.line = this;
      b.brain = null;
      b.held = false;
      b.solid = true;
      b.swims = true;
      this.list.push(b);
    }
    return this;
  }
  leave(...bodies) {
    for (const b of bodies.length ? bodies : [...this.list]) {
      if (b.line !== this) continue;
      b.line = null;
      if (b.veiled) (b.veiled = false), (b.actor.shown = true);
      b.stop();
      b.actor.stopGestures();
      b.actor.swimming = false;
      this.list = this.list.filter((q) => q !== b);
    }
  }
  /** A trail behind whoever leads, as if they had come from there. */
  lay(yaw = this.front.yaw) {
    const f = this.front.pos,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    this.trail = [];
    const n = Math.ceil((this.length + 2) / STEP);
    for (let i = n; i >= 0; i--) this.trail.push({ x: f.x - s * i * STEP, z: f.z - c * i * STEP, y: f.y, d: (n - i) * STEP, up: 0 });
    return this.trail;
  }
  /** Everybody appears where the line is now. */
  gather(yaw = this.front.yaw, space = this.g.space.id) {
    this.lay(yaw);
    this.list.forEach((b, i) => {
      const q = this.spot(i);
      b.place(q.x, q.z, yaw, this.g.spaces[space].outside ? null : this.front.pos.y, space);
      b.actor.shown = true;
      b.wasNear = undefined;
    });
    return this;
  }
  get length() {
    return this.first + Math.ceil(this.list.length / (this.pairs ? 2 : 1)) * this.gap;
  }
  /** How far behind number i walks, and how far to the side. */
  spot(i) {
    const row = this.pairs ? i >> 1 : i,
      side = this.pairs ? (i % 2 ? 1 : -1) * (1.05 + row * 0.3) : Math.sin(i * 2.4) * this.spread,
      t = this.trail,
      end = t[t.length - 1],
      want = (end?.d ?? 0) - this.first - row * this.gap;
    let a = 0,
      b = t.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (t[m].d < want) a = m;
      else b = m;
    }
    const p = t[a] ?? { ...this.front.pos, d: 0 },
      q = t[Math.min(t.length - 1, a + 3)] ?? p,
      dx = q.x - p.x,
      dz = q.z - p.z,
      l = Math.hypot(dx, dz) || 1;
    // Where it is narrow they walk one after the other
    const wide = Math.abs(side) < 0.5 || this.open(p.x + (dz / l) * side, p.z - (dx / l) * side) ? side : Math.sign(side) * 0.22;
    return { x: p.x + (dz / l) * wide, z: p.z - (dx / l) * wide, y: p.y, d: p.d, up: t[b]?.up ?? 0, dx: dx / l, dz: dz / l };
  }
  open(x, z) {
    const g = this.g,
      n = g.nav;
    return !g.space.outside || !n?.cost || n.cost[n.cell(z) * n.N + n.cell(x)] > 0;
  }
  step(dt) {
    const g = this.g,
      f = this.front,
      here = f.pos;
    if (!this.list.length) return;
    let t = this.trail,
      end = t[t.length - 1];
    if (!end || Math.hypot(here.x - end.x, here.z - end.z) > 6) {
      t = this.lay(f.yaw ?? f.actor?.yaw ?? 0);
      end = t[t.length - 1];
    }
    const far = Math.hypot(here.x - end.x, here.z - end.z);
    if (far > STEP) {
      t.push({ x: here.x, z: here.z, y: here.y, d: end.d + far, up: this.jumped || 0 });
      this.jumped = 0;
      if (t.length > 260) t.splice(0, 60);
    }
    // Whoever is in front jumps: the others jump at the same place
    const up = f.vel?.y ?? 0;
    if (up > 3 && !this.rising) this.jumped = up;
    this.rising = up > 3;
    const speed = this.hero ? f.speed : Math.hypot(f.vel.x, f.vel.z);
    this.still = speed < 0.35 ? this.still + dt : 0;
    if (this.still === 0) this.at = null;
    this.list.forEach((b, i) => this.lead(b, i, dt, speed));
    if (this.hero) this.lens();
  }
  /** Whoever the lens runs into is not drawn until it has got past them: a wheel as big as the picture helps nobody. */
  lens() {
    const g = this.g,
      c = g.engine.camera.position,
      free = !g.cutscene && !g.cam.shot && g.space.outside;
    for (const b of this.list) {
      const a = b.actor,
        d = Math.hypot(b.pos.x - c.x, b.pos.z - c.z, Math.max(0, c.y - b.pos.y - (a.headHeight ?? 0.8) * 1.15)),
        r = (b.id === "karla" ? 1.5 : 1.1) + (b.veiled ? 0.25 : 0),
        hide = free && !b.busy && d < r;
      if (hide !== !!b.veiled) (b.veiled = hide), (a.shown = !hide);
    }
  }
  /** Where they stand around the hero: chosen once, so that nobody runs round and round when the view turns. */
  around() {
    const g = this.g,
      p = this.front.pos,
      yaw = g.cam.yaw,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      free = PLACES.map(([x, z]) => ({ x: p.x + c * x - s * z, z: p.z - s * x - c * z }));
    // Everybody takes the nearest place that is left
    this.at = this.list.map((b) => {
      let k = 0,
        best = 1e9;
      free.forEach((q, n) => {
        const d = b.dist(q) + n * 0.35;
        if (d < best) (best = d), (k = n);
      });
      return free.splice(k, 1)[0] ?? { x: b.pos.x, z: b.pos.z };
    });
  }
  lead(b, i, dt, speed) {
    const g = this.g,
      a = b.actor,
      sp = g.spaces[b.space];
    if (b.busy) return; // somebody else tells this one what to do
    const q = this.spot(i),
      d = Math.hypot(q.x - b.pos.x, q.z - b.pos.z);
    if (d > 15 || Math.abs(q.y - b.pos.y) > 6.5) {
      if (this.hero && !(g.player.grounded || g.player.swimming)) return; // up in the air nobody can follow
      b.place(q.x, q.z, Math.atan2(q.dx, q.dz), null, this.hero ? g.space.id : this.front.space);
      if (g.space.id === b.space) g.fx.puff(b.pos, { n: 5, size: 0.32, color: "#fff6e4", y: 0.4 });
      return;
    }
    a.swimming = !!sp?.outside && sp.water(b.pos.x, b.pos.z) - sp.floor(b.pos.x, b.pos.z, b.pos.y) > 0.55;
    if (this.hero && this.still > 0.7) {
      if (!this.at) this.around();
      const w = this.at[i];
      if (w && b.dist(w) > 0.5 && !w.done && !g.cutscene) {
        const wet = sp.outside && sp.water(w.x, w.z) - sp.floor(w.x, w.z, b.pos.y + 1) > 0.3;
        if (!wet && !b.target) b.go(w.x, w.z, { speed: 2.6 + (i % 3) * 0.3, near: 0.2, timeout: 2.5, snap: false });
        if (wet) w.done = true;
      } else if (w) w.done = true;
      if (!b.target) this.idle(b, i, dt);
      return;
    }
    this.look(b, null);
    if (d > (speed > 0.5 ? 0.3 : 0.75)) {
      const run = clamp(speed * 1.03 + d * 2.1, 1.3, 9.5);
      b.target = { x: q.x + q.dx * 0.5, z: q.z + q.dz * 0.5, speed: run, near: 0.12, face: null, done: false, t: 0, timeout: 3, snap: false };
      a.rolling = run;
    } else if (b.target && speed < 0.4) b.stop();
    if (q.up && b.grounded && b.hopped !== q.d) (b.hopped = q.d), b.hop(clamp(q.up * 0.8, 4, 6.4));
  }
  look(b, at) {
    if (b.looking === at) return;
    b.looking = at;
    b.actor.lookAt(at);
  }
  /** Nobody stands quite still: they look at the hero, at each other and at what everybody is waiting for. */
  idle(b, i, dt) {
    const g = this.g,
      a = b.actor;
    b.idleT = (b.idleT ?? 1 + i * 0.7) - dt;
    const at = this.watch ?? this.front.actor ?? this.front;
    this.look(b, at);
    const p = at.pos ?? at,
      yaw = Math.atan2(p.x - b.pos.x, p.z - b.pos.z);
    if (Math.abs(wrapAngle(yaw - a.yaw)) > 0.5) a.yaw = dampAngle(a.yaw, yaw, 4, dt);
    if (b.idleT > 0 || g.cutscene || g.talking) return;
    b.idleT = 3.5 + Math.random() * 6;
    if (Math.random() < 0.55) a.gesture(pick(["shrug", "think", "nod", "wave", "point"]));
    else if (b.id !== "karla") b.hop(3.4);
  }
  /** All of them at once, one a little after the other. */
  each(fn, gap = 0.09) {
    this.list.forEach((b, i) => this.g.sched.run((function* () { yield i * gap; fn(b, i); })()));
  }
  cheer() {
    this.each((b) => {
      b.actor.feel("joy");
      b.actor.gesture("cheer");
      if (b.id !== "karla") b.hop(4.6);
    });
  }
  scare() {
    this.each((b) => {
      b.actor.feel("scared");
      b.actor.gesture("gasp");
      this.g.fx.emote(b.actor, TILE.bang, { color: "#ffd84d", y: 1.1 });
    }, 0.05);
  }
}

