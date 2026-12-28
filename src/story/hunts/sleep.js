// What Gab can do. He yawns, and the whole island falls asleep: the day goes out, whoever stood, swam, climbed or vacuumed dreams
// of something, and what they dream can be jumped on. And in front of the child his own dreams float up one after the other, a
// stair to the stars that is only there as long as somebody climbs it.
import { beat, clamp, damp, dampAngle, smooth, v3, THREE, TILE } from "../kit.js";
import { paintGeo as P, makeBubble } from "../../game/brush.js";
import { makeHat } from "../../content/hats.js";
import { toy, sph, gaerde } from "./things.js";

const NIGHT = 22.9,
  LIGHT = 0.5, // nobody weighs very much in a dream
  HIGH = 2.35, // how far above a bubble it throws whoever lands on it
  STEP = 3.4, // from one bubble to the next (at least), and how much higher that is
  RISE = 1.15,
  CEILING = 17,
  RADIUS = 0.66;

/** A child no larger than a thumb. */
const thumb = (coat, hair) =>
  toy([
    P(new THREE.CylinderGeometry(0.045, 0.1, 0.17, 14).translate(0, 0.13, 0), coat),
    P(sph(0.085, 0, 0.27, 0, 1, 0.95, 1, 14), "#f0c09a"),
    P(sph(0.092, 0, 0.292, -0.014, 1, 0.86, 1, 14), hair),
    ...[-1, 1].flatMap((s) => [
      P(sph(0.034, s * 0.045, 0.03, 0.015, 1, 0.8, 1.4, 9), "#f7c325"),
      P(sph(0.027, s * 0.12, 0.19, 0.02, 1, 1, 1, 8), coat),
      P(sph(0.042, s * 0.085, 0.34, -0.03, 1, 1, 1, 9), hair),
      P(sph(0.012, s * 0.03, 0.268, 0.083, 1, 1.2, 0.6, 7), "#3a2620"),
    ]),
  ]);
/** Sheep cannot sleep either unless they count something. */
function counting() {
  const all = new THREE.Group(),
    fence = gaerde(),
    kids = [["#a06ad0", "#7a3f22"], ["#ffd23c", "#d8632a"], ["#4a90e0", "#f2d27a"]].map(([c, h]) => thumb(c, h));
  fence.scale.setScalar(0.8);
  fence.rotation.y = Math.PI / 2;
  all.add(fence, ...kids);
  const go = (t) =>
    kids.forEach((k, i) => {
      const f = (t * 0.32 + i / 3) % 1,
        up = clamp((f - 0.28) / 0.44);
      k.position.set((f - 0.5) * 1.5, 1.7 * up * (1 - up) * 0.8, 0);
      k.rotation.set(0, Math.PI / 2, 0);
      k.scale.setScalar(Math.min(1, f * 9, (1 - f) * 9));
    });
  go(0.4);
  return { mesh: all, tick: go, fit: 0.95, turn: 0.22 };
}
const crown = () => ({ mesh: makeHat("crown") }), // the frog
  /** What they dream about. Whoever is not here dreams about nothing in particular. */
  WISH = {
    nulle: "carrot", boelle: "ball", frumis: "slipper", pip: "nut", pop: "nut", kaptajn: "cookie", mormor: "teacup", graa: "balloon", nisse: "cookie",
    squirrel: "nut", duck: "duck", chick: "duck", hen: "comb", lamb: counting, sheep: counting, frog: crown, hedgehog: "strawberry", crab: "shell", postgull: "letter",
    mos: "stool", sol: "ball", boble: "sponge", prut: "balloon", fnug: "ice3", horn: "bamse",
    bette: "strawberry1", tik: "cookie", magne: "jug", hulda: "nut", ogsaa: "duck", tot: "balloon", bum: "stump",
  },
  /** What floats in the bubbles he blows himself. */
  OWN = ["muffin", "ball", "duck", "bamse", "strawberry", "shell", "teacup", "hjerte", "cookie", "slipper", "cherry", "lantern", "carrot", "balloon", "nut"];

/** `dreams`: what the children dream about, by name. */
export function goodNight(g, a, colour, dreams) {
  const st = g.story,
    hq = st.hq,
    b = hq.monsters.gab,
    p = g.player,
    c = g.muffin,
    M = g.mood,
    names = new Map(Object.entries(g.cast).map(([id, q]) => [q, id.replace(/L?\d+$/, "")])),
    was = { hour: M.hour, rate: M.rate, tune: M.tune, region: g.region },
    asleep = new Map(),
    from = v3(),
    ball = makeBubble(66);
  let t = 0,
    front = -1, // how far the yawn has come
    look = 0,
    blown = 0,
    count = 0, // dreams climbed without touching the ground
    chain = [], // the one we are on, and those in front of it
    base = null,
    down = 0,
    lead = 0, // how far ahead of somebody who runs the first one floats
    last = 0,
    room = null,
    ghost = null,
    air = 0,
    gone = false;
  const out = () => g.space.outside,
    floor = (x, z) => Math.max(g.space.floor(x, z, 99), g.space.water(x, z) || -99);
  ball.visible = false;
  g.root.add(ball);

  // --- Everybody else -----------------------------------------------------------------------------------------------------------
  /** Lamps in a room go down too. */
  const dim = (r) => {
    if (r === room) return;
    if (room) (room.hush = 0), room === st.home.shop && (room.lamp = null);
    room = r;
    if (!room) return;
    room.hush = 0.55;
    if (room === st.home.shop) room.lamp = 0.2;
  };
  const tuck = (q) => {
    const n = names.get(q),
      e = q.actor,
      drone = !!q.lamp && !!q.route,
      s = { brain: q.brain, lying: e.lying, drone, dream: null },
      big = clamp((e.headHeight ?? 0.6) * (e.scaleNow ?? 1), 0.25, 1.5);
    asleep.set(q, s);
    if (drone) q.nap = true;
    else {
      q.stop();
      q.brain = null;
      if (e.lying !== undefined) e.lying = true;
      e.lookAt?.(null);
      e.feel("asleep");
      if (e.j?.armL && e.j?.legL && e.gesture) e.gesture(dreams[n] && !e.wheels && !e.sits ? "nap" : "doze", { hold: true });
    }
    const w = drone ? "hjerte" : (dreams[n] ?? WISH[n] ?? null),
      x = typeof w === "function" ? w() : { mesh: w },
      k = out();
    s.dream = g.dreams.of(e, x.mesh, { space: q.space, r: k ? 0.24 + 0.15 * big : 0.17, up: k ? 0.42 + 0.2 * big : 0.32, side: k ? 0.3 : 0.14, turn: x.turn, fit: x.fit });
    if (x.tick) s.dream.tick = function () { x.tick(this.t); };
    if (q.dist(p.pos) < 24) g.fx.emote(e, TILE.zed, { color: "#aeb6ff", y: 0.2 });
  };
  const wake = (q, s) => {
    s.dream?.pop({ n: 7 });
    if (s.drone) return void (q.nap = false);
    const e = q.actor;
    if (q.brain === null) q.brain = s.brain;
    if (s.lying !== undefined) e.lying = s.lying;
    if (e.mood !== "asleep") return; // somebody else wants something of it by now
    e.stopGestures?.();
    e.feel("surprised");
    g.sched.run((function* () {
      yield 0.7;
      if (e.mood === "surprised") e.feel("happy");
    })());
  };
  /** Is it one of those who can fall asleep here and now? */
  const can = (q) => {
    const e = q.actor;
    return e?.shown && q !== b && q !== c && q.space === g.space.id && !q.scripted && !(q.held && q.brain) && !(q.target && !q.brain) && !e.busy && q.dist(b.pos) < front && q.dist(p.pos) < 44;
  };

  // --- The stair ----------------------------------------------------------------------------------------------------------------
  const heading = () => (Math.hypot(p.vel.x, p.vel.z) > 1.2 ? Math.atan2(p.vel.x, p.vel.z) : p.yaw);
  const blow = () => {
    const s = { at: v3(b.pos.x, b.pos.y + 0.8, b.pos.z), goal: v3(), slide: v3(), yaw: heading(), hits: 0, D: null };
    s.D = g.dreams.add({ over: () => s.at, thing: OWN[blown++ % OWN.length], r: RADIUS, up: 0, side: 0, dots: false, turn: 0.6 });
    chain.push(s);
    a.wide = 0.7;
    air = 0.25;
    g.audio.sfx("bubble_shoot", { pos: b.pos, gain: 0.45, rate: 0.75 + 0.05 * (blown % 6) });
    return s;
  };
  const leave = (s, wait) => g.sched.run((function* () { yield wait; s.D.pop({ sound: ["bubble_pop_1", "bubble_pop_2", "bubble_pop_3"], n: 9 }); })());
  /** Feet on something round. */
  const lands = (D, before) => p.vel.y < 0 && p.pos.y < D.top + 0.1 && before > D.top - 0.5 && Math.hypot(p.pos.x - D.pos.x, p.pos.z - D.pos.z) < D.r * 0.92 + 0.3,
    runs = (D) => p.grounded && p.speed > 1.2 && Math.abs(p.pos.y + 0.4 - D.pos.y) < D.r + 0.3 && Math.hypot(p.pos.x - D.pos.x, p.pos.z - D.pos.z) < D.r * 0.85 + 0.2;
  const bounce = (D, high) => {
    p.bounce(Math.sqrt(42 * p.weight * (high + clamp(D.top - p.pos.y, 0, 2))), { sound: "bubble_wobble", keepJump: false });
    D.k.kick(-4.5);
    count++;
    g.audio.sfx(`stardust_${Math.min(8, count)}`, { gain: 0.75, vary: 0 });
    g.fx.burst(D.pos, 7, { y: D.r * 0.8, tile: TILE.star, colors: ["#ffe27a", "#fff4c8", "#bfd4ff"], size: 0.17, add: 0.6, up: 2.2, speed: 1.6, life: 1.1 });
    // Whoever does not touch the ground for long enough is up where the stars fall
    if (count % 8 === 0) falling();
  };
  const falling = () => {
    g.audio.sfx("color_wave", { gain: 0.5, rate: 1.5 });
    const w = p.yaw;
    for (let i = 0; i < 7; i++) {
      const s = (i - 3) * 5 + Math.random() * 3,
        d = 18 + Math.random() * 8;
      g.fx.add({ x: p.pos.x + Math.sin(w) * d + Math.cos(w) * s, y: p.pos.y + 9 + Math.random() * 6, z: p.pos.z + Math.cos(w) * d - Math.sin(w) * s, vx: -Math.cos(w) * 13, vy: -6.5, vz: Math.sin(w) * 13, delay: i * 0.17, life: 1.3, size: 0.42, grow: -0.1, stretch: 3.4, tile: TILE.spark, color: ["#fff6d0", "#bfd4ff"][i % 2], add: 1 });
    }
  };
  const stairs = (dt, before) => {
    const q = p.pos;
    if (p.grounded || p.swimming) {
      if ((down += dt) > 0.12 && count) {
        // Back on earth: the rest of the stair is not needed, the next one starts from here
        for (const s of chain) leave(s, 0.1 + Math.random() * 0.5);
        chain = [];
        count = 0;
      }
      if (chain[0] && Math.hypot(chain[0].goal.x - q.x, chain[0].goal.z - q.z) > 7 + 0.7 * p.speed) for (const s of chain.splice(0)) leave(s, 0);
      if (!chain.length && down > 0.5 && !p.locked) {
        // Whoever stands has to jump. Whoever runs is scooped up
        lead = 0.55 * p.speed;
        base = v3(q.x, q.y + 1.0 - RISE, q.z);
        blow().yaw = heading();
      } else if (chain.length && p.speed > 1.2) {
        lead -= 6 * dt;
        chain[0].yaw = heading();
        base.set(q.x + p.vel.x * 0.22, q.y + 1.0 - RISE, q.z + p.vel.z * 0.22);
      }
    } else down = 0;
    // There are always two more ahead
    if (count && base && chain.length < 3 && air <= 0) blow().yaw = chain.at(-2)?.yaw ?? heading();
    if (!chain.length) return;
    const step = Math.min(10.5, Math.max(STEP, p.speed * 0.95)); // whoever is fast flies further
    chain.forEach((s, i) => {
      if (s.hits) return;
      const o = i ? chain[i - 1].goal : base;
      if (count) s.yaw = dampAngle(s.yaw, i && !chain[i - 1].hits ? chain[i - 1].yaw : heading(), 2.4, dt); // it goes where one wants to go
      const l = i || count ? step : Math.max(0, 2.9 + lead);
      s.goal.x = o.x + Math.sin(s.yaw) * l;
      s.goal.z = o.z + Math.cos(s.yaw) * l;
      s.goal.y = Math.max(Math.min(o.y + RISE, floor(s.goal.x, s.goal.z) + CEILING), floor(s.goal.x, s.goal.z) + 0.35);
    });
    // And wherever one comes down, it has got there first
    let to = null;
    if (!p.grounded && p.vel.y < 2.5)
      for (const s of chain) {
        const h = q.y - s.goal.y - RADIUS;
        if (h < -0.2) continue;
        const k = 27 * LIGHT,
          T = (p.vel.y + Math.sqrt(p.vel.y * p.vel.y + 2 * k * Math.max(0, h))) / k,
          x = q.x + p.vel.x * T - s.goal.x,
          z = q.z + p.vel.z * T - s.goal.z,
          d = Math.hypot(x, z);
        if (d < 3.4 && (!to || s.goal.y > to.s.goal.y)) to = { s, x, z, d };
      }
    for (const s of chain) {
      const k = to?.s === s ? clamp(to.d - 0.25, 0, 2.1) / Math.max(0.01, to.d) : 0;
      s.slide.x = damp(s.slide.x, k * (to?.x ?? 0), 6, dt);
      s.slide.z = damp(s.slide.z, k * (to?.z ?? 0), 6, dt);
      s.at.x = damp(s.at.x, s.goal.x + s.slide.x, 4.5, dt);
      s.at.y = damp(s.at.y, s.goal.y, 4.5, dt);
      s.at.z = damp(s.at.z, s.goal.z + s.slide.z, 4.5, dt);
    }
    // What has been used does not get in front of the lens
    if (chain[0].hits && chain.length > 1 && Math.hypot(chain[0].at.x - q.x, chain[0].at.z - q.z) > 1.7) (base = chain[0].goal.clone()), leave(chain.shift(), 0);
    const i = chain.findIndex((s) => s.D.size > 0.6 && (lands(s.D, before) || runs(s.D)));
    if (i < 0) return;
    const s = chain[i];
    for (const o of chain.splice(0, i)) leave(o, 0.05);
    s.hits++;
    s.goal.copy(s.at);
    s.slide.set(0, 0, 0);
    bounce(s.D, HIGH);
    g.ui.hint(null);
  };

  // --- He himself ---------------------------------------------------------------------------------------------------------------
  /** He weighs nothing either: outside he hangs in a bubble at the side of the child, and always behind it in the picture. */
  const beside = () => {
    const tall = g.cam.portrait, // an upright picture has no room at the sides
      w = g.cam.yaw + Math.PI + (tall ? 0.5 : 1.1),
      d = out() ? (tall ? 3.6 : 2.9) : 1.35;
    return { x: p.pos.x + Math.sin(w) * d, z: p.pos.z + Math.cos(w) * d };
  };
  const float = (dt) => {
    const o = beside(),
      q = { x: o.x + p.vel.x * 0.31, z: o.z + p.vel.z * 0.31 }, // or he would never catch up
      y = Math.max(p.pos.y + 0.1, floor(q.x, q.z) + 0.35) + 0.12 * Math.sin(t * 1.4);
    b.held = true;
    b.pos.x = damp(b.pos.x, q.x, 3.2, dt);
    b.pos.y = damp(b.pos.y, y, 3.2, dt);
    b.pos.z = damp(b.pos.z, q.z, 3.2, dt);
    a.yaw = dampAngle(a.yaw, Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 3, dt);
    a.tilt.x = damp(a.tilt.x, -0.22 + 0.08 * Math.sin(t * 1.1), 3, dt);
  };
  /** The yawn itself. */
  const yawn = () => {
    front = 0;
    from.copy(b.pos);
    const o = out(),
      R = g.space.room?.bounds;
    g.yawns.send(b.pos, { speed: 11, far: o ? 48 : 12, tall: o ? 0.62 : 0.42, strength: 1.2, box: o || !R ? null : [R.minX, R.maxX, R.minZ, R.maxZ] });
    g.audio.sfx("pust_alle", { pos: b.pos, gain: 0.5, rate: 0.7 });
    g.cam.shake(0.22);
    M.hour = NIGHT;
    M.rate = 1.15;
    M.tune = { set: "vugge", gains: { vugge_boks: 0.9, vugge_himmel: 0.7 }, fade: 1.6 };
    g.lids.sink(0.42);
    g.sched.run((function* () {
      yield 0.75;
      g.lids.open();
      c.actor.feel("asleep");
      ghost = g.dreams.of(c.actor, "cookie", { r: 0.17, up: 0.32, side: 0.14 }); // she walks in her sleep
    })());
    if (p.stillT > 0.2) g.hero.gesture("yawn");
  };
  b.stop();
  b.brain = null;
  b.held = false;
  a.lookAt(null);
  a.feel("sleepy");
  a.yawn({ k: 1, hold: 1.2, out: yawn });
  g.audio.sfx("gab", { pos: b.pos, gain: g.talking?.id === "gab_17" ? 0.3 : 0.9, delay: 0.6 });

  const stop = () => {
    if (gone) return;
    gone = true;
    // Cock-a-doodle-doo, and the day comes back
    M.hour = g.region === was.region ? was.hour : null;
    M.rate = 1.3;
    M.tune = was.tune?.set === "vugge" ? null : was.tune;
    dim(null);
    g.cam.sky = g.world.sky.starBoost = 0;
    g.audio.sfx("hane", { gain: 0.6 });
    g.audio.sfx(["bird_a", "bird_b"], { gain: 0.4, delay: 0.7 });
    g.lids.open();
    let i = 0;
    for (const [q, s] of asleep) g.sched.run((function* (k) { yield k; wake(q, s); })(beat(g, 0.1 + 0.07 * i++)));
    for (const s of chain) leave(s, 0.2 + 0.2 * i++);
    ghost?.pop({ n: 6 });
    c.actor.feel("surprised");
    ball.removeFromParent();
    a.wide = 0;
    a.tilt.x = 0;
    b.held = false;
    g.ui.hint(null);
    g.sched.run((function* () {
      yield 0.8;
      if (c.actor.mood === "surprised") c.actor.feel("happy");
      // Nobody gets their weight back in the middle of a jump
      let k = 0;
      yield (dt) => p.grounded || p.swimming || (k += dt) > 8;
      p.weight = 1;
      yield Math.max(0, 4 - k);
      if (M.rate === 1.3) M.rate = was.rate;
    })());
    b.stop();
    if (b.space === "none" || (b.space === "hq" && g.space.id === "hq")) return void a.stopGestures();
    a.stopGestures();
    g.fx.puff(b.pos, { n: 10, size: 0.45, color: colour, y: 0.4 });
    g.audio.sfx("bubble_pop_3", { pos: b.pos, gain: 0.5 });
    hq.away(b);
  };
  stop.step = (dt) => {
    const before = last;
    last = p.pos.y;
    t += dt;
    if (front < 0) return;
    front += 11 * dt;
    if (air > 0 && (air -= dt) <= 0) a.wide = 0;
    M.hour = NIGHT;
    const high = out() ? smooth(2.5, 9, p.pos.y - floor(p.pos.x, p.pos.z)) : 0;
    g.cam.sky = damp(g.cam.sky, 0.2 * high, 1.5, dt); // up there one wants to see the stars
    g.world.sky.starBoost = damp(g.world.sky.starBoost, 0.6, 1, dt);
    dim(out() ? null : g.space.room);
    if (ghost && c.actor.mood !== "asleep" && !c.actor.talking) c.actor.feel("asleep");
    // Through a door, or left far behind: he is there already
    if (b.space !== g.space.id || b.dist(p.pos) > 13) {
      const q = beside();
      b.stop();
      b.held = false;
      b.place(q.x, q.z, p.yaw, out() ? null : p.pos.y, g.space.id);
      b.wasNear = undefined;
      g.fx.puff(b.pos, { n: 8, size: 0.4, color: colour, y: 0.4 });
    }
    if ((look -= dt) < 0) {
      look = 0.15;
      for (const q of g.bodies) if (!asleep.has(q) && asleep.size < 26 && can(q)) tuck(q);
      for (const [q, s] of asleep) if (q.space !== g.space.id || q.dist(p.pos) > 58) asleep.delete(q), wake(q, s);
    }
    const o = out();
    p.weight = o ? damp(p.weight, LIGHT, 4, dt) : 1;
    ball.visible = o && t > 1.6;
    if (o) {
      if (t > 1.6) float(dt), stairs(dt, before);
      ball.position.set(b.pos.x, b.pos.y + 0.52, b.pos.z);
      ball.scale.setScalar(damp(ball.scale.x === 1 ? 0.1 : ball.scale.x, 0.98, 5, dt));
      if (t > 3 && t < 3.1 && !count) g.ui.hint("jump");
    } else {
      if (b.held) (b.held = false), (a.tilt.x = 0);
      for (const s of chain.splice(0)) leave(s, 0);
      const q = beside(),
        d = b.dist(q);
      if (d > 0.9 && !b.target) b.go(q.x, q.z, { speed: Math.max(2.6, p.speed + 1.6), near: 0.35, timeout: 1.2, snap: false });
      if (d < 0.9 && p.speed < 0.3) a.yaw = dampAngle(a.yaw, Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 4, dt);
    }
    // What the others dream about carries just as well
    if (!p.grounded && p.vel.y < 0)
      for (const s of asleep.values())
        if (s.dream && !s.dream.gone && s.dream.size > 0.6 && lands(s.dream, before)) {
          const D = s.dream;
          bounce(D, o ? HIGH : 0.55);
          if (!o) break;
          chain.splice(0).forEach((x) => leave(x, 0));
          base = v3(D.pos.x, D.pos.y + D.r - RADIUS, D.pos.z);
          break;
        }
  };
  return stop;
}
