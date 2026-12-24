// The storyteller's toolbox: small coroutines every chapter uses.
import * as THREE from "three";
import { all, race, over, until, Task } from "../core/co.js";
import { ease, lerp, clamp, damp, dampAngle, smooth, wrapAngle, TAU } from "../core/math.js";
import { TILE } from "../render/fx.js";
import { makeBubble } from "../game/brush.js";
import { REGIONS } from "../world/map.js";
import { G } from "../render/globals.js";

export const V = THREE.Vector3;
export const v3 = (x, y, z) => new V(x, y, z);
export const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const pick = (l) => l[(Math.random() * l.length) | 0];

/** What the child should do next. Tests play the game by reading it, and Muffin helps with it. */
export function want(g, w) {
  g.want = w;
}
/** Wait until the big button has been used on something. */
export function* use(g, o) {
  let hit = false;
  const off = g.act({ prio: 1, ...o, run: () => (hit = true) });
  want(g, { pos: o.pos, press: "act", r: o.r ?? 1.7, space: g.space.id });
  if (o.goal !== false) g.setGoal({ ...pointOf(o.pos), space: g.space.id, icon: o.icon, ...(o.goal ?? {}) });
  try {
    yield () => hit;
  } finally {
    off();
    want(g, null);
    if (o.goal !== false) g.setGoal(null);
  }
}
/** Wait until the hero comes near a place. */
export function* reach(g, pos, r = 3, o = {}) {
  want(g, { pos, r: r * 0.7, space: o.space ?? g.space.id });
  if (o.goal !== false) g.setGoal({ ...pointOf(pos), space: o.space ?? g.space.id, icon: o.icon ?? "paw", ...(o.goal ?? {}) });
  try {
    yield () => {
      const p = pointOf(pos);
      return g.space.id === (o.space ?? g.space.id) && flat(p, g.player.pos) < r && Math.abs((p.y ?? g.player.pos.y) - g.player.pos.y) < (o.dy ?? 6);
    };
  } finally {
    want(g, null);
    if (o.goal !== false) g.setGoal(null);
  }
}
export const pointOf = (p) => {
  const q = typeof p === "function" ? p() : p;
  return { x: q.x, y: q.y, z: q.z };
};
/** Wait for one of the game's own events. */
export function* heard(g, name, test = null, timeout = Infinity) {
  let ok = false,
    t = 0;
  const off = g.on(name, (...a) => (ok ||= test ? !!test(...a) : true));
  try {
    yield (dt) => ok || (t += dt) > timeout;
  } finally {
    off();
  }
  return ok;
}
/** The hero walks somewhere by itself during a scene. */
export function* walk(g, x, z, o = {}) {
  const a = g.player.walkTo(x, z, o);
  if (g.fast) {
    g.player.auto = null;
    g.player.place(x, z, o.face ?? g.player.yaw);
    return;
  }
  yield () => a.done;
}
/** While the picture changes: the child steps up to somebody, so that both fit in the next one. */
export function closer(g, a, d = g.cam.portrait ? 0.9 : 1.7) {
  const p = g.player,
    w = yawTo(a.pos, p.pos),
    gap = d + (a.radius ?? 0.35),
    q = { x: a.pos.x + Math.sin(w) * gap, y: p.pos.y, z: a.pos.z + Math.cos(w) * gap };
  if (flat(p.pos, a.pos) < gap + 0.2) return;
  g.space.solids.push(q, 0.3, 0.8);
  const y = g.space.floor(q.x, q.z, p.pos.y + 0.6);
  if (Math.abs(y - p.pos.y) > 0.6 || g.space.water(q.x, q.z) > y + 0.1 || flat(q, a.pos) < gap - 0.2) return;
  p.place(q.x, q.z, w + Math.PI, y);
}
/** Turn people towards each other. */
export function meet(g, actor, d = null) {
  const p = g.player.pos,
    a = actor.pos;
  g.player.yaw = yawTo(p, a);
  actor.face(yawTo(a, p));
  g.hero.lookAt(() => a);
  void d;
}
/**
 * A first meeting: we see who it is, close up, while the child walks right up to them; then both.
 *   speak   coroutine that runs meanwhile (the first line)     d   how near the child goes
 */
export function* approach(g, a, { d = 1.15, speak = null, close = {}, two = {} } = {}) {
  const p = g.player,
    q = a.pos,
    w = yawTo(q, p.pos),
    gap = d * (g.cam.portrait ? 0.75 : 1) + (a.radius ?? 0.35), // an upright picture is narrow
    x = q.x + Math.sin(w) * gap,
    z = q.z + Math.cos(w) * gap;
  a.facePoint?.(p.pos);
  g.hero.lookAt(() => a);
  g.cam.close(a, { yaw: 0.35, dist: 1.5, fov: 34, ...close });
  const dry = g.space.water(x, z) < g.space.floor(x, z, p.pos.y + 0.6) + 0.2;
  let there = !dry || flat(p.pos, q) < gap + 0.3;
  if (!there) g.sched.run(walk(g, x, z, { speed: 3.4, near: 0.3, face: w + Math.PI })).onEnd(() => (there = true));
  yield* all(speak ?? beat(g, 1.2), until(() => there, g.fast ? 0.5 : 3.2));
  if (!there) {
    g.player.auto = null;
    if (Math.abs(g.space.floor(x, z, p.pos.y + 0.6) - p.pos.y) < 2.5) p.place(x, z, w + Math.PI);
  }
  p.yaw = yawTo(p.pos, q);
  a.facePoint?.(p.pos);
  g.muffin.beside();
  g.cam.two(g.hero, a, { side: 1, dist: 1.1, onto: 0.55, ...two });
}
/** Everything waits while time is skipped in tests. */
export const beat = (g, s) => (g.fast ? 0.01 : s);

/** A rainbow bubble that can hold anybody. */
export class Bubble {
  constructor(g, actor, r = null) {
    this.g = g;
    this.actor = actor;
    this.mesh = makeBubble(65);
    this.r = r ?? Math.max(0.9, (actor.headHeight ?? 0.8) * 0.95);
    this.k = 0;
    this.goal = 1;
    this.lift = 0;
    this.liftGoal = 0;
    this.t = 0;
    this.v = 0;
    g.root.add(this.mesh);
    g.props.add(this);
  }
  update(dt) {
    this.t += dt;
    // A springy pop into being
    this.v += ((this.goal - this.k) * 130 - this.v * 11) * dt;
    this.k = clamp(this.k + this.v * dt, 0, 1.6);
    this.lift = damp(this.lift, this.liftGoal, 1.4, dt);
    const a = this.actor,
      h = (a.headHeight ?? 0.8) * 0.55 * (a.scaleNow ?? 1);
    a.raise = this.lift + Math.sin(this.t * 1.6) * 0.1 * Math.min(1, this.lift);
    this.mesh.position.set(a.pos.x, a.pos.y + h + (a.offset?.y ?? 0) + a.raise, a.pos.z);
    const w = 1 + 0.04 * Math.sin(this.t * 5),
      s = this.r * this.k * (a.scaleNow ?? 1);
    this.mesh.scale.set(s * w, s / w, s * w);
    this.mesh.visible = this.k > 0.02;
    if (this.lift > 0.3 && Math.random() < dt * 12) {
      const c = this.g.fx.next(),
        q = Math.random() * TAU;
      this.g.fx.add({ x: this.mesh.position.x + Math.cos(q) * s, y: this.mesh.position.y - s * 0.4, z: this.mesh.position.z + Math.sin(q) * s, vy: -0.3, sway: 0.4, life: 1.2, size: 0.13, tile: TILE.star, add: 1, r: c.r, gg: c.g, b: c.b, spin: 3 });
    }
  }
  pop() {
    this.g.audio.sfx(["bubble_pop_1", "bubble_pop_2", "bubble_pop_3"], { pos: this.mesh.position });
    this.g.fx.burst(this.mesh.position, 26, { y: 0, speed: 4, tile: [TILE.drop, TILE.spark, TILE.star], size: 0.2, spread: this.r });
    this.remove();
    this.liftGoal = this.lift = 0;
  }
  remove() {
    this.g.props.delete(this);
    this.g.root.remove(this.mesh);
    this.actor.raise = 0;
  }
}

/**
 * The great moment of every region: the child paints a bubble around the monster, the monster
 * turns happy, and a wave of colour rolls over the land.
 *   o.id       which monster        o.body   its Body
 *   o.region   what gets its colour  o.view   [pos, look] of the wide picture of the wave
 *   o.before   coroutine: lines inside the bubble      o.after  lines when the colour is back
 */
export function* befriend(g, o) {
  const a = o.body.actor,
    p = g.player;
  o.body.stop();
  o.body.brain = null;
  g.brushFull = 1;
  g.fullSaid = true;
  a.facePoint(p.pos);
  if (!g.did("bubble_told")) {
    g.tell("brush_now", { prio: 2 });
    g.ui.hint("act");
  } else g.tell("brush_now", { prio: 2 });
  // Any swing will do, and nobody has to wait for ever.
  want(g, { press: "act", pos: a.pos, r: 3.2, space: g.space.id });
  yield* race(
    heard(g, "paint"),
    (function* () {
      yield 0.6;
      if (g.fast) return;
      yield 14;
    })(),
  );
  want(g, null);
  g.ui.hint(null);
  g.mark("bubble_told");
  yield* g.scene(
    (function* () {
      const b = new Bubble(g, a, o.radius);
      b.goal = 0;
      closer(g, a);
      meet(g, a);
      g.hero.gesture("brush", { speed: 1.1 });
      g.brush.t = 0;
      g.cam.two(g.hero, a, { side: o.side ?? 1, dist: 1.25, seconds: 0, fov: 36 });
      g.audio.sfx("bubble_shoot");
      const d = Math.max(1, flat(p.pos, a.pos));
      for (let i = 0; i < 46; i++) {
        const c = g.fx.next(),
          t = i / 46;
        g.fx.add({ x: p.pos.x + (a.pos.x - p.pos.x) * t * 0.2, y: p.pos.y + 0.9, z: p.pos.z + (a.pos.z - p.pos.z) * t * 0.2, vx: (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, home: a.pos, homeY: 0.5 * (a.headHeight ?? 0.8), life: 0.55 + d * 0.06 + t * 0.4, delay: t * 0.35, size: 0.24, tile: i % 4 ? TILE.spark : TILE.star, add: 1, r: c.r, gg: c.g, b: c.b, spin: 5, out: 0.1 });
      }
      yield beat(g, 0.75);
      b.goal = 1;
      b.v = 9;
      g.audio.sfx("capture");
      g.audio.sting("sting_friend", { duck: 0.15 });
      a.feel("surprised");
      a.gesture("gasp");
      const own = a.castName === "boble"; // lives in one already
      if (own) a.bubble = 0;
      g.fx.ring(a.pos, "#ffffff", 2.2, 0.3, 0.8);
      yield beat(g, 0.55);
      b.liftGoal = 1.15;
      g.cam.close(a, { yaw: 0.95 * (o.side ?? 1), dist: 1.75, height: -0.22, up: 1.05, down: 0.25, fov: 38, seconds: beat(g, 1.4) });
      yield beat(g, 1.1);
      a.feel("joy");
      a.gesture("cheer");
      g.muffin.cheer();
      if (o.before) yield* o.before();
      // The wave
      const at = { x: a.pos.x, z: a.pos.z };
      let done = false;
      if (o.view) g.cam.cut(o.view[0], o.view[1], o.view[2] ?? 50);
      else {
        const y = p.yaw + 0.5;
        g.cam.cut([a.pos.x - Math.sin(y) * 17, a.pos.y + 11, a.pos.z - Math.cos(y) * 17], [a.pos.x + Math.sin(y) * 14, a.pos.y + 1, a.pos.z + Math.cos(y) * 14], 52);
      }
      yield beat(g, 0.45);
      a.hopStretch?.(1.6);
      g.fx.burst(a.pos, 60, { speed: 9, up: 1, tile: [TILE.splat, TILE.star, TILE.drop], size: 0.34, life: 1.5, add: 0.4, g: 5 });
      g.fx.ring(a.pos, "#ffe27a", 7, 0.4, 1.4);
      g.cam.shake(0.4);
      if (o.view) {
        const s = g.cam.shot;
        g.sched.run(g.cam.move([lerp(s.pos.x, s.look.x, 0.12), s.pos.y + 3, lerp(s.pos.z, s.look.z, 0.12)], s.look, { fov: s.fov, time: 5 }));
      }
      g.restore(o.region, at, { speed: o.speed ?? 30, radius: o.reach ?? 130, onDone: () => (done = true) });
      yield* until(() => done || g.world.ground.waves.at(-1)?.r > 95, g.fast ? 4 : 6.5);
      yield beat(g, 0.3);
      g.emptyBrush();
      g.stats.bubbles = (g.stats.bubbles ?? 0) + 1;
      b.liftGoal = 0.05;
      closer(g, a);
      meet(g, a);
      g.cam.two(g.hero, a, { side: -(o.side ?? 1), dist: 1.15, fov: 36 });
      yield beat(g, 0.5);
      b.pop();
      if (own) a.bubble = 1;
      a.feel("love");
      g.fx.hearts(a.pos, 6, a.headHeight ?? 0.8);
      if (o.after) yield* o.after();
      g.friend(o.id);
      g.drones?.befriend(o.region);
      g.hero.gesture("cheer");
      g.hero.feel("joy");
      g.fx.confetti(p.pos, 50, 2.2, 4);
      yield beat(g, 1.2);
    })(),
  );
}
/** The monster travels home by bubble, over the trees, to the hill. */
export function* sendHome(g, body) {
  const a = body.actor,
    b = new Bubble(g, a),
    s = a.pos.clone();
  body.solid = false;
  body.held = true;
  a.gesture("wave");
  g.audio.sfx("bubble_wobble", { pos: a.pos });
  let t = 0;
  const T = g.fast ? 0.05 : 9;
  try {
    yield (dt) => {
      t = Math.min(1, t + dt / T);
      const k = t * t * (3 - 2 * t),
        d = Math.hypot(s.x, s.z) || 1;
      a.pos.set(s.x - (s.x / d) * k * 46, s.y + 26 * k + Math.sin(t * 14) * 0.4, s.z - (s.z / d) * k * 46);
      a.scaleNow = 1 - 0.55 * k;
      return t >= 1;
    };
  } finally {
    b.remove();
    a.scaleNow = 1;
    body.remove();
  }
}
/** Put on the place's name the first time we come there. */
export function arrive(g, region, line) {
  if (g.did(`seen_${region}`)) return;
  g.mark(`seen_${region}`);
  const c = { forest: "#a9d678", beach: "#8fdcec", meadow: "#ffd95e", bog: "#ffb877", mountain: "#e8f3ff", dark: "#b79af0", hill: "#ffc2dc" }[region];
  g.ui.title(REGIONS[region].title, "", 3.6, c);
  g.audio.sting("sting_title", { duck: 0.35 });
  if (line) g.tell(line, { prio: 2, keep: 12 });
}
/** Count aloud with Muffin: "En! To! Tre!" */
export function count(g, n, total, icon) {
  g.setGoal({ ...(g.goal ?? {}), icon, count: n, total });
  g.tell(`num_${n}`, { prio: 3 });
  g.audio.sfx("stardust_" + Math.min(8, n + 2), { gain: 0.8 });
}
/** Give someone a present of stardust for the brush. Fills it over `parts` good deeds. */
export function* reward(g, from, amount = 1, n = 26) {
  g.fx.hearts(from, 5, 0.6);
  g.stardust(from, amount, n);
  yield* until(() => g.brushFull >= Math.min(1, amount) - 0.02, 2.4);
  if (g.brushFull >= 1 && !g.did("full_told")) {
    g.mark("full_told");
    yield 0.4;
    yield* g.say("brush_full");
  }
}
/**
 * Right in front of a bright window, or a looking glass with one in it: the lens is closed a little, and the haze is left out.
 * The darker it is outside, the less. The function it returns puts everything back.
 */
export function against(g, k, haze = 0.4) {
  const post = g.engine.post,
    sun = G.uSunCol.value,
    day = clamp((sun.r + sun.g + sun.b) / 4);
  post.dim = lerp(1, k, day);
  post.haze = lerp(1, haze, day);
  return () => (post.dim = post.haze = 1);
}
export { all, race, over, until, Task, ease, lerp, clamp, damp, dampAngle, smooth, wrapAngle, TAU, TILE, REGIONS, THREE };
/** Wait until a certain word of the present line is being said. */
export function* atWord(g, i) {
  if (g.fast) return;
  let heard = !!g.talking,
    quiet = 0;
  yield* until((dt) => {
    const t = g.talking;
    if (!t) return heard || (quiet += dt) > 0.4; // a line that was just sent off begins in a moment
    heard = true;
    const w = t.v?.words,
      dur = t.dur ?? 4;
    const at = w?.[i]?.[0] ?? (dur * i) / Math.max(1, t.n ?? 12);
    return t.t >= at - 0.05;
  }, 12);
}
