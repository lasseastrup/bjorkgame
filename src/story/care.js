// Kindness, close up. The five animals in the shop and what they like best, seen from where one would really want to
// sit: at the edge of the tub, on the window seat, in the straw. Every stroke is the child's own.
import { item, hold, toss } from "../game/items.js";
import { foam } from "../game/foam.js";
import { G } from "../render/globals.js";
import { want, beat, yawTo, over, until, v3, V, THREE, TILE, ease, damp, lerp, clamp } from "./kit.js";

const QUIET = { icon: "", solo: true }; // a picture without any buttons
const MUNCH = ["rabbit_munch_1", "rabbit_munch_2", "rabbit_munch_3"];

/**
 * Do it yourself: every press counts, and so does rubbing with a finger, the mouse, the stick or the arrow keys.
 * `stroke(i)` is called for each of the `n` times; `gap` is how long one of them takes.
 */
export function* strokes(g, { n, icon, label, gap = 0.36, nudge = 6, stroke }) {
  const I = g.input,
    touch = I.mode === "touch";
  let from = I.rub,
    next = false,
    since = 9,
    idle = 0,
    told = false;
  g.button = { icon, label, pulse: true, solo: true };
  want(g, { press: "act", song: true });
  try {
    for (let i = 0; i < n; i++) {
      yield (dt) => {
        since += dt;
        idle += dt;
        if (I.pressed.has("act") || I.pressed.has("jump") || I.rub - from > 0.3) (next = true), (from = I.rub);
        if (!told && idle > 1.1) (told = true), g.ui.hint(touch && n > 1 ? "rub" : "act");
        if (idle > nudge || (g.fast && idle > 0.03)) next = true; // nobody has to wait for ever
        return next && since > gap;
      };
      next = false;
      since = idle = 0;
      g.ui.hint(null);
      stroke(i);
    }
  } finally {
    g.button = QUIET;
    g.ui.hint(null);
    want(g, null);
  }
}

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  DOWN = new V(0, -1, 0),
  FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), // a round thing seen from the front
  P = new V(),
  S = new V();
/** Where a joint was in the last picture, with every hop and lift. `off`: a point seen from the joint. */
const spot = (j, x = 0, y = 0, z = 0) => v3(x, y, z).applyMatrix4(j.matrixWorld);
/** Foam on somebody's head. It grows with every stroke, trembles like jelly, and is gone when it is rinsed off. */
class Hat {
  constructor(g, actor, at, { joint = "head", size = 1, lean = 0 } = {}) {
    Object.assign(this, { g, actor, at, size, lean, joint: actor.j[joint], k: 0, goal: 0, v: 0, w: 0, wv: 0, mesh: foam("dab") });
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    g.root.add(this.mesh);
    g.props.add(this);
  }
  grow(goal, shape = null) {
    this.goal = goal;
    this.wv += 7;
    if (shape) this.mesh.geometry = foam(shape).geometry;
  }
  update(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0, h = dt / n; i < n; i++) {
      this.v += ((this.goal - this.k) * 170 - this.v * 15) * h;
      this.k = Math.max(0, this.k + this.v * h);
      this.wv += (-this.w * 420 - this.wv * 6) * h;
      this.w += this.wv * h;
    }
    const s = this.k * this.size,
      q = clamp(this.w, -0.35, 0.35);
    M.compose(P.set(...this.at), Q.setFromEuler(E.set(q * 0.4, 0, this.lean + q * 0.7)), S.set(s * (1 - 0.35 * q), s * (1 + 0.7 * q), s * (1 - 0.35 * q)));
    this.mesh.matrix.multiplyMatrices(this.joint.matrixWorld, M);
    this.mesh.matrixWorldNeedsUpdate = true;
    this.mesh.visible = this.actor.shown && s > 0.01;
  }
  remove() {
    this.g.props.delete(this);
    this.mesh.removeFromParent();
  }
}
const HATS = [["swirl", "horns"], ["crown", "swirl"], ["horns", "crown"]]; // prettier-ignore

export class Care {
  constructor(pets) {
    this.pets = pets;
    this.g = pets.g;
    this.b = pets.b;
    this.times = {};
  }
  get shop() {
    return this.pets.home.shop;
  }
  /** All places are given as seen from the middle of the shop. */
  at(x, y, z) {
    const o = this.shop.origin;
    return v3(o.x + x, o.y + y, o.z + z);
  }
  /** A picture: where the child stands [x, z, yaw], where Muffin is, and where the lens is. `tall`: the same for a phone held upright. */
  frame({ hero, muffin, cam, look, fov = 40, blur = 0.4, back = 1.55, tall = null }) {
    const g = this.g,
      m = g.muffin,
      o = this.shop.origin;
    if (g.cam.portrait) (cam = tall?.cam ?? g.cam.back(cam, look, back)), (look = tall?.look ?? look), (fov = tall?.fov ?? fov);
    if (hero) g.player.place(o.x + hero[0], o.z + hero[1], hero[2], o.y);
    if (m.on) {
      const at = muffin ?? [0, -30, 0];
      m.held = false;
      m.up = 0;
      m.from = null;
      m.actor.scaleNow = m.size;
      m.place(o.x + at[0], o.z + at[1], at[2] ?? 0, null, "shop");
      m.held = !muffin;
    }
    g.cam.cut(this.at(...cam), this.at(...look), fov);
    g.cam.faces = true;
    if (blur) g.cam.film(this.at(...cam).distanceTo(this.at(...look)), blur);
    return this;
  }
  /** Everything between the first picture and the last: these animals wait for what we do, and afterwards all is as before. */
  *scene(names, gen) {
    const g = this.g,
      m = g.muffin,
      p = g.player,
      list = names.map((n) => this.b[n]),
      brains = list.map((b) => b.brain),
      free = p.lock();
    for (const b of list) b.stop(), (b.brain = null);
    g.button = QUIET;
    m.mode = "scene";
    g.brush.away = true;
    this.off = [];
    try {
      yield* gen;
    } finally {
      for (const f of this.off) f();
      list.forEach((b, i) => {
        b.brain = brains[i];
        b.actor.petted = b.actor.eat = b.actor.sniff = 0;
        b.actor.lookAt?.(null);
      });
      g.hero.hand("L", null).hand("R", null);
      g.hero.stoop = 0;
      g.hero.lookAt(null);
      g.brush.away = false;
      g.button = null;
      want(g, null);
      m.held = false;
      m.mode = "follow";
      if (m.on) m.beside();
      g.cam.release(g.fast ? 0 : 1.1);
      g.cam.focusOn(6, 0);
      free();
    }
  }
  /** Right in front of a bright window: the lens is closed a little, and the haze is left out. */
  against(k) {
    const post = this.g.engine.post,
      sun = G.uSunCol.value,
      day = clamp((sun.r + sun.g + sun.b) / 4);
    post.dim = lerp(1, k, day);
    post.haze = lerp(1, 0.4, day);
    this.off.push(() => (post.dim = post.haze = 1));
  }
  /** Something that happens in every picture until the scene is over (or the returned function is called). */
  each(fn) {
    const g = this.g,
      q = { update: fn };
    g.props.add(q);
    const off = () => g.props.delete(q);
    this.off.push(off);
    return off;
  }
  /** Something in a hand, turned the way we want it and not the way the arm happens to lie. `pose(where the hand is)`. */
  carry(mesh, side, pose) {
    const g = this.g,
      j = g.hero.j[`hand${side}`],
      palm = j.userData.rest.clone().normalize().multiplyScalar(0.045);
    g.root.add(mesh);
    const stop = this.each((dt) => pose(spot(j, palm.x, palm.y, palm.z), dt)),
      drop = () => (stop(), mesh.removeFromParent());
    this.off.push(drop);
    return drop;
  }
  /** Look into the lens. */
  see(...actors) {
    for (const a of actors) a.lookAt(() => this.g.engine.camera.position);
  }
  /** Through the air in an arc. */
  *leap(b, to, { from = b.pos.clone(), time = 0.6, height = 0.5, turn = null, easing } = {}) {
    b.held = true;
    b.grounded = false;
    b.actor.yawGoal = null;
    b.actor.yaw = turn ?? yawTo(from, to);
    yield* over(
      beat(this.g, time),
      (t) => {
        b.pos.lerpVectors(from, to, t);
        b.pos.y += Math.sin(Math.PI * t) * height;
      },
      easing,
    );
    b.grounded = true;
    b.actor.land?.(0.9);
  }
  /** Which time is it that we do this? 0, 1, 2, … */
  time(n) {
    return (this.times[n] = (this.times[n] ?? (this.g.state.cared[n] ?? 0) - 1) + 1);
  }

  // --- Vask -----------------------------------------------------------------------------------------
  *wash() {
    const g = this.g,
      { pip, pop } = this.b,
      two = [pip, pop],
      a = two.map((b) => b.actor),
      home = two.map((b) => b.pos.clone()),
      tub = this.shop.spot("washIn"),
      wob = this.shop.bath?.material.uniforms.uWob ?? { value: 0 },
      lens = g.engine.post.lens,
      duck = this.shop.duck,
      shapes = HATS[this.time("pip") % HATS.length],
      hats = a.map((x, i) => new Hat(g, x, [0, 0.085, 0.0], { lean: i ? -0.12 : 0.12 })),
      foamy = () => v3(tub.x + (Math.random() - 0.5) * 0.7, tub.y + 0.14, tub.z + (Math.random() - 0.5) * 0.6);
    yield* this.scene(
      ["pip", "pop"],
      function* () {
        this.off.push(() => {
          hats.forEach((h) => h.remove());
          wob.value = 0;
          two.forEach((b, i) => ((b.held = false), b.pos.copy(home[i]), (b.actor.dirty = 0)));
        });
        // From the cage, straight at us
        this.frame({ hero: [3.2, 1.0, 1.1], cam: [2.7, 1.2, 2.6], look: [3.9, 0.65, 1.25], fov: 42 });
        for (const x of a) (x.dirty = 1), x.facePoint(g.engine.camera.position);
        this.see(...a);
        g.hero.gesture("cheer", { speed: 1.2 });
        g.audio.sfx("guinea_wheek_1", { pos: pip.pos });
        yield beat(g, 0.8);
        const c = g.engine.camera.position;
        for (const [i, b] of two.entries()) {
          g.audio.sfx(["guinea_wheek_2", "guinea_wheek_3"][i], { pos: b.pos });
          g.sched.run(this.leap(b, v3(c.x + (i ? 0.1 : -0.06), c.y - 0.16, c.z + 0.1), { time: 0.6, height: 0.1, easing: (t) => t ** 1.4 }));
          yield beat(g, 0.26);
        }
        yield beat(g, 0.4);
        // Plop, plop
        this.frame({ hero: [-3.28, 2.35, 0], muffin: [-2.42, 2.5, -0.35], cam: [-3.3, 0.98, 4.32], look: [-3.27, 0.72, 2.8], tall: { cam: [-3.32, 1.08, 4.9], look: [-3.3, 0.74, 2.8], fov: 44 } });
        const seat = [0, 1].map((i) => v3(tub.x + (i ? 0.25 : -0.19), tub.y + 0.02, tub.z - 0.1 - 0.03 * i));
        two.forEach((b) => (b.pos.y = tub.y + 4));
        g.hero.stoop = 0.4;
        g.hero.feel("happy");
        g.hero.lookAt(() => tub);
        this.each((dt) => (wob.value = damp(wob.value, 0, 2.2, dt)));
        for (const i of [0, 1]) {
          const b = two[i];
          g.sched.run(
            function* () {
              yield* this.leap(b, seat[i], { from: v3(seat[i].x + (i ? 0.25 : -0.25), tub.y + 1.5, seat[i].z), time: 0.42, height: 0.1, turn: i ? -0.1 : 0.1, easing: (t) => t * t });
              g.audio.sfx("splash_big", { pos: tub, gain: 0.4, rate: 1.5 + i * 0.2 });
              this.drops(seat[i], 16, 2.2);
              lens.splash(0.22 + i * 0.1);
              wob.value = 1;
              if (i) g.audio.sfx("rubber_duck", { pos: tub, delay: 0.12 });
              for (let k = 0; k < 5; k++) this.bubble(foamy());
            }.bind(this)(),
          );
          yield beat(g, 0.3);
        }
        yield beat(g, 0.5);
        // Scrub! One hand on each
        const rub = { t: 0, k: 0 };
        this.each((dt) => {
          rub.k = damp(rub.k, 0, 2.6, dt);
          rub.t += dt * 15 * rub.k;
        });
        const top = (i) => () => v3(two[i].pos.x + Math.cos(rub.t) * 0.045 * (i ? 1 : -1), two[i].pos.y + 0.17 + 0.05 * hats[i].k, two[i].pos.z - 0.03 + Math.sin(rub.t) * 0.045);
        g.hero.hand("R", top(0)).hand("L", top(1));
        const N = 6;
        yield* strokes(g, {
          n: N,
          icon: "wash",
          label: "Skrub!",
          stroke: (i) => {
            rub.k = 1;
            wob.value = 1;
            g.audio.sfx(["scrub_1", "scrub_2", "scrub_3"][i % 3], { pos: tub, rate: 1 + 0.05 * i });
            for (const [k, x] of a.entries()) {
              x.dirty = Math.max(0, 1 - (i + 1) / N);
              x.petted = 1;
              x.hopStretch?.(0.45);
              hats[k].grow([0.55, 0.8, 1.05, 1.3, 1.5, 1][i], i === N - 1 ? shapes[k] : null);
            }
            for (let k = 0; k < 4; k++) this.bubble(foamy());
            if (i % 2) g.audio.sfx(["guinea_wheek_1", "guinea_wheek_3"][(i >> 1) % 2], { pos: tub, gain: 0.55, rate: 1.1 });
          },
        });
        // The duck would like one too
        const third = new Hat(g, { j: { head: duck }, shown: true }, [0, 0.125, 0.026], { size: 0.62, lean: 0.1 });
        this.off.push(() => third.remove());
        third.grow(1, "swirl");
        g.audio.sfx("rubber_duck", { pos: tub, rate: 1.1 });
        g.audio.sfx("bubble_pop_1", { pos: tub });
        g.fx.burst(v3(tub.x, tub.y + 0.35, tub.z), 14, { y: 0, tile: [TILE.spark, TILE.bubble], size: 0.12, speed: 1.4 });
        yield beat(g, 0.35);
        g.hero.hand("L", null).hand("R", null);
        g.hero.stoop = 0;
        a.forEach((x) => ((x.petted = 0), x.feel("joy")));
        this.see(...a);
        if (g.muffin.on) {
          g.muffin.actor.face(-0.75);
          g.muffin.actor.lookAt(() => tub);
          g.muffin.hop(3);
          yield* g.say("muf_15", { mood: "joy", actor: g.muffin.actor });
          g.muffin.actor.feel("happy");
        } else yield beat(g, 1.2);
        // Rinse
        const jug = item("jug", 1.05),
          spill = { t: 0, tip: 0, to: 0 },
          mouth = v3(0, 0, 0),
          drop = this.carry(jug, "R", (h, dt) => {
            spill.tip = damp(spill.tip, spill.to, 9, dt);
            jug.position.copy(h).add(v3(0.02, -0.02, 0.06));
            jug.rotation.set(0.25, 0, -2.05 * spill.tip);
          });
        g.hero.hand("R", () => v3(tub.x - 0.24, tub.y + 0.4, tub.z - 0.26));
        g.hero.stoop = 0.12;
        yield* strokes(g, { n: 1, icon: "wash", label: "Skyl!", stroke: () => {} });
        const water = g.audio.sfx("water_pour", { pos: tub, gain: 0.8 });
        spill.to = 1;
        g.hero.hand("R", () => v3(tub.x - 0.2 + 0.36 * ease.inOut(clamp(spill.t / 1.2)), tub.y + 0.41, tub.z - 0.24));
        yield* until((dt) => {
          spill.t += dt;
          wob.value = 0.8;
          jug.localToWorld(mouth.set(0, 0.11, 0));
          if (spill.tip > 0.6) for (let k = 0; k < 3; k++) g.fx.add({ x: mouth.x + (Math.random() - 0.5) * 0.03, y: mouth.y, z: mouth.z + (Math.random() - 0.5) * 0.03, vx: 0.12, vy: -0.4, vz: 0, g: 7, life: 0.26, size: 0.055, stretch: 0.5, tile: TILE.drop, color: "#cfeeff", add: 0.35 });
          if (spill.t > 0.25) hats[0].goal = 0;
          if (spill.t > 0.95) hats[1].goal = 0;
          return spill.t > (g.fast ? 0.05 : 1.45);
        });
        water.stop(0.5);
        spill.to = 0;
        drop();
        g.hero.hand("R", null);
        a.forEach((x) => x.feel("surprised"));
        yield beat(g, 0.45);
        // … and everybody knows what comes now
        g.hero.lookAt(() => tub);
        g.muffin.actor?.feel("scared");
        a.forEach((x) => x.gesture("shake"));
        g.audio.sfx("cloth_flap", { pos: tub, rate: 2.1, gain: 0.8 });
        yield beat(g, 0.32);
        lens.splash(1);
        g.audio.sfx("splash_big", { pos: tub, gain: 0.35, rate: 1.9 });
        this.drops(v3(tub.x - 0.17, tub.y + 0.1, tub.z), 26, 3.1);
        this.drops(v3(tub.x + 0.17, tub.y + 0.1, tub.z), 26, 3.1);
        const beard = new Hat(g, g.hero, [0, 0.095, 0.235], { size: 1.15 }),
          cap = new Hat(g, g.hero, [0.02, 0.43, 0.03], { size: 1.5, lean: -0.16 });
        this.off.push(() => (beard.remove(), cap.remove()));
        beard.grow(1, "beard");
        cap.grow(1, "swirl");
        g.hero.gesture("gasp");
        g.audio.sfx("guinea_wheek_2", { pos: tub });
        yield beat(g, 0.9);
        a.forEach((x) => (x.feel("love"), x.play("popcorn")));
        g.audio.sfx("guinea_wheek_3", { pos: tub });
        g.hero.feel("joy");
        g.hero.gesture("laugh");
        yield beat(g, 1.7);
        // Home again, twice as big
        two.forEach((b, i) => ((b.held = false), b.pos.copy(home[i])));
        beard.remove();
        cap.remove();
        lens.dry();
        this.frame({ hero: [3.25, 0.95, 1.0], cam: [2.75, 1.0, 2.75], look: [3.98, 0.66, 1.62], fov: 38 });
        this.fluffy(a);
        a.forEach((x) => x.facePoint(g.engine.camera.position));
        this.see(...a);
        g.audio.sfx("guinea_wheek_1", { pos: pip.pos, rate: 1.1 });
        g.fx.burst(v3(pip.pos.x, pip.pos.y + 0.15, (pip.pos.z + pop.pos.z) / 2), 16, { tile: TILE.spark, size: 0.14, speed: 1.2 });
        yield beat(g, 1.5);
      }.call(this),
    );
    g.state.cared.pop = 1;
  }
  bubble(q) {
    this.g.fx.add({ x: q.x, y: q.y, z: q.z, vx: (Math.random() - 0.5) * 0.35, vy: 0.3 + Math.random() * 0.45, vz: (Math.random() - 0.5) * 0.35, sway: 0.35, life: 1.4 + Math.random(), size: 0.06 + Math.random() * 0.1, tile: TILE.bubble, color: "#ffffff", add: 0.2 });
  }
  /** Water in the air. */
  drops(q, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        s = speed * (0.4 + 0.6 * Math.random());
      this.g.fx.add({ x: q.x, y: q.y + 0.1, z: q.z, vx: Math.cos(a) * s * 0.5, vy: s * (0.5 + 0.5 * Math.random()), vz: Math.sin(a) * s * 0.4, g: 9, life: 0.45 + 0.35 * Math.random(), size: 0.022 + 0.03 * Math.random(), stretch: 0.4, tile: TILE.drop, color: "#e4f6ff", add: 0.4 });
    }
  }
  /** Newly washed fur stands straight out for a while. */
  fluffy(actors, seconds = 9) {
    this.g.sched.run(over(this.g.fast ? 0.01 : seconds, () => actors.forEach((x) => (x.fuzz = 1))));
  }

  // --- Børst ----------------------------------------------------------------------------------------
  *groom() {
    const g = this.g,
      b = this.b.frumis,
      a = b.actor,
      seat = b.pos.clone(),
      bunny = this.pets.fluff?.next();
    yield* this.scene(
      ["frumis"],
      function* () {
        this.frame({ hero: [0.07, -3.47, 3.68], cam: [-1.28, 1.02, -2.76], look: [-0.2, 0.78, -3.8], fov: 40, tall: { cam: [-1.6, 1.12, -2.2], look: [-0.06, 0.8, -3.8], fov: 41 } });
        g.hero.raise = 0.16; // on tiptoe
        a.yawGoal = null;
        a.yaw = -0.95; // with the back to the brush and the nose to us
        this.off.push(() => (g.hero.raise = 0));
        this.against(0.55);
        // From the neck to the tail, and lifted back
        const s = { t: 1, k: 0, dir: v3(Math.sin(a.yaw), 0, Math.cos(a.yaw)) },
          comb = item("comb", 1.2);
        comb.rotation.order = "YXZ";
        this.carry(comb, "L", (h, dt) => {
          s.t = Math.min(2, s.t + dt / 0.3);
          s.k = s.t < 1 ? ease.inOut(s.t) : 1 - ease.inOut(s.t - 1);
          comb.position.set(h.x, h.y - 0.02, h.z);
          comb.rotation.set(-0.35 - 0.5 * s.k, a.yaw, 0);
        });
        const purr = g.audio.sfx("cat_purr_loop", { loop: true, pos: b.pos, gain: 0.25 });
        this.off.push(() => (purr.stop?.(0.8), (a.purr = 0)));
        g.hero.stoop = 0.45;
        g.hero.feel("happy");
        g.hero.lookAt(() => b.pos);
        g.hero.hand("L", () => v3(seat.x, seat.y + 0.3 - 0.17 * s.k ** 1.2 + (s.t >= 1 ? 0.08 * Math.sin((s.t - 1) * Math.PI) : 0), seat.z).addScaledVector(s.dir, 0.0 - 0.17 * s.k));
        const nest = this.at(-0.62, 0, -3.72);
        nest.y = seat.y;
        if (bunny) {
          bunny.show(nest);
          bunny.actor.puppet.dense(44);
          bunny.actor.scaleNow = 0.01;
          bunny.actor.awake = bunny.actor.up = 0;
          bunny.actor.feel("asleep");
          bunny.actor.yaw = yawTo(nest, g.cam.shot.pos) + 2.7; // nobody has seen its face yet
        }
        const N = 6;
        let size = 0;
        this.each((dt) => bunny && (bunny.actor.scaleNow = damp(bunny.actor.scaleNow, Math.max(0.01, size), 9, dt)));
        yield beat(g, 0.5);
        yield* strokes(g, {
          n: N,
          icon: "comb",
          label: "Børst!",
          gap: 0.42,
          stroke: (i) => {
            s.t = 0;
            a.purr = (i + 1) / N;
            purr.setGain?.(0.25 + (0.75 * (i + 1)) / N);
            a.feel("happy");
            g.audio.sfx("cloth_flap", { gain: 0.35, rate: 1.4 + 0.06 * i, pos: b.pos });
            size = [0.34, 0.5, 0.66, 0.8, 0.94, 1.08][i];
            // The loose hair knows where to go
            for (let k = 0; k < 7; k++) g.fx.add({ x: b.pos.x + (Math.random() - 0.5) * 0.2, y: b.pos.y + 0.22, z: b.pos.z + (Math.random() - 0.5) * 0.1, vx: (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 0.5, vz: 0.5 * Math.random(), drag: 1.5, life: 0.9 + Math.random() * 0.3, size: 0.09, tile: TILE.puff, color: "#b9b2c4", a: 0.8, home: nest, homeY: 0.06, delay: Math.random() * 0.12 });
            bunny?.actor.hopStretch(0.35);
          },
        });
        yield beat(g, 0.55);
        g.hero.hand("L", null);
        g.hero.stoop = 0;
        g.audio.sfx(["cat_meow_1", "cat_meow_2"], { pos: b.pos });
        yield beat(g, 0.5);
        if (!bunny) return;
        // Quite a heap. Did it move?
        const n = bunny.actor;
        g.hero.lookAt(() => nest);
        a.lookAt(() => nest);
        g.cam.cut(...this.near(nest, 0.62, 0.17));
        g.cam.faces = true;
        g.cam.film(0.62, 0.55);
        yield beat(g, 0.75);
        n.hopStretch(0.8);
        g.audio.sfx("fluff_1", { pos: nest });
        yield beat(g, 0.6);
        n.facePoint(g.cam.shot.pos);
        g.audio.sfx("cloth_flap", { pos: nest, rate: 2.4, gain: 0.3 });
        yield beat(g, 0.16);
        n.awake = 1;
        n.feel("surprised");
        n.hopStretch(1.3);
        this.see(n);
        g.audio.sfx("fluff_2", { pos: nest });
        g.fx.puff(nest, { color: "#cfc8dc", n: 9, size: 0.03, speed: 0.55, y: 0.05 });
        yield beat(g, 0.9);
        n.feel("happy");
        g.audio.sfx("fluff_3", { pos: nest });
        n.gesture("wave");
        yield* g.say("pet_6", { actor: this.pets.home.mormor.actor });
        n.play("roll");
        yield beat(g, 0.75);
      }.call(this),
    );
    bunny?.live();
  }
  /** Eye to eye with somebody small: [pos, look, fov]. */
  near(q, d, h, fov = 36) {
    const o = this.g.engine.camera.position,
      w = Math.atan2(o.x - q.x, o.z - q.z),
      k = this.g.cam.portrait ? 1.5 : 1;
    return [v3(q.x + Math.sin(w) * d * k, q.y + h, q.z + Math.cos(w) * d * k), v3(q.x, q.y + 0.09, q.z), fov];
  }

  // --- Gulerod --------------------------------------------------------------------------------------
  /** A carrot, bite by bite. `then`: what else happens before the picture is over. */
  *feed({ then = null } = {}) {
    const g = this.g,
      b = this.b.nulle,
      a = b.actor,
      p = g.player,
      m = g.muffin;
    yield* this.scene(
      ["nulle"],
      function* () {
        // Down in the straw, the two of us
        this.frame({ hero: [2.5, 2.96, 0.95], muffin: [1.95, 2.3, 0.6], cam: [2.98, 0.62, 4.55], look: [2.94, 0.51, 2.98], fov: 40, blur: 0.5, tall: { cam: [2.86, 0.65, 4.95], look: [2.84, 0.53, 2.98], fov: 41 } });
        const q = this.at(3.3, 0.03, 2.98),
          mouth = () => spot(a.j.mouth),
          dir = v3(0, 0, 0),
          c = { left: 1, push: 0, x: q.x };
        b.place(q.x, q.z, -0.98, null, "shop");
        a.lookAt(() => v3(p.pos.x, p.pos.y + 0.75, p.pos.z));
        const carrot = item("carrot", 1.15),
          drop = this.carry(carrot, "R", (h) => {
            dir.copy(mouth()).sub(h).normalize();
            carrot.position.copy(h).addScaledVector(dir, 0.1);
            carrot.quaternion.setFromUnitVectors(DOWN, dir);
          });
        g.hero.stoop = 0.4;
        g.hero.feel("happy");
        g.hero.lookAt(() => v3(q.x - 0.05, q.y + 0.42, q.z + 0.3));
        // Along the line from the mouth to the shoulder, and nearer with every bite
        g.hero.hand("R", () => {
          const shoulder = spot(g.hero.j.armR);
          return mouth().lerp(shoulder, clamp((Math.max(0.05, 0.3 - 0.355 * (1 - c.left)) + 0.05 * c.push) / shoulder.distanceTo(mouth())));
        });
        this.each((dt) => ((c.push = damp(c.push, 0, 4, dt)), (b.pos.x = damp(b.pos.x, c.x, 9, dt))));
        a.sniff = 1;
        yield beat(g, 0.55);
        a.lookAt(() => carrot.position);
        yield beat(g, 0.3);
        yield* strokes(g, {
          n: 4,
          icon: "carrot",
          label: "Nam!",
          gap: 0.5,
          stroke: (i) => {
            a.sniff = 0;
            a.eat = 0.55;
            g.audio.sfx(MUNCH[i % 3], { pos: b.pos });
            g.fx.burst(mouth(), 7, { y: 0, tile: TILE.crumb, color: "#ff8a2b", size: 0.045, speed: 0.9, g: 6, add: 0 });
            c.left = 1 - (i + 1) / 4.4;
            c.push = 1;
            g.hero.stoop += 0.06;
            if (i < 3) (c.x -= 0.062), a.hopStretch(0.35); // after it!
            const left = shorter(carrot.geometry, c.left);
            carrot.geometry = left;
            for (const k of carrot.children) k.geometry = left;
          },
        });
        yield beat(g, 0.5);
        drop();
        g.hero.hand("R", null);
        yield beat(g, 0.35);
        a.eat = 0;
        yield beat(g, 0.45);
        // Good manners
        a.lookAt(() => g.engine.camera.position);
        a.hopStretch(0.9);
        a.gesture("gasp");
        g.audio.sfx("burp", { pos: b.pos });
        yield beat(g, 0.75);
        g.hero.stoop = 0;
        g.hero.gesture("laugh");
        a.feel("joy");
        if (m.on && !g.fast) {
          if (this.time("nulle") % 3 === 1) {
            // Muffin has to know what is so good about them
            const drop2 = hold(g, item("carrot", 0.8), { joint: "head", at: [0.05, -0.08, 0.27], rot: [0.2, 0, 1.45], actor: m.actor });
            this.off.push(drop2);
            m.actor.facePoint(g.engine.camera.position);
            for (let i = 0; i < 3; i++) {
              g.audio.sfx(MUNCH[i], { pos: m.pos, rate: 0.8, gain: 0.7 });
              m.actor.hopStretch?.(0.4);
              g.fx.burst(m.pos, 4, { y: 0.28, tile: TILE.crumb, color: "#ff8a2b", size: 0.05, speed: 1, g: 6, add: 0 });
              yield 0.26;
            }
            drop2();
            yield* g.say("muf_14", { actor: m.actor, mood: "sad" });
          } else yield* g.say("muf_16", { actor: m.actor, mood: "happy" });
        }
        a.lookAt(null);
        if (then) yield* then();
        else {
          a.play("binky");
          g.audio.sfx("rabbit_squeak", { pos: b.pos });
          yield beat(g, 1.3);
        }
      }.call(this),
    );
  }
  /** Scratch the rabbit behind the ear. Only inside a scene. */
  *scratch(times = 3) {
    const g = this.g,
      b = this.b.nulle,
      a = b.actor,
      rub = { t: 0, k: 0 };
    g.hero.stoop = 0.5;
    g.hero.lookAt(() => b.pos);
    const near = b.pos.x - 0.47; // a small step closer, for short arms
    this.each((dt) => {
      rub.k = damp(rub.k, 0, 2.4, dt);
      rub.t += dt * 17 * rub.k;
      if (g.player.pos.x < near) g.player.pos.x = damp(g.player.pos.x, near, 7, dt);
    });
    const j = a.j.head;
    g.hero.hand("R", () => spot(j).add(v3(-0.01 + Math.sin(rub.t) * 0.035, 0.105, Math.cos(rub.t) * 0.02)));
    yield* strokes(g, {
      n: times,
      icon: "hand",
      label: "Klø!",
      gap: 0.6,
      stroke: (i) => {
        rub.k = 1;
        a.petted = 1;
        a.feel(i === times - 1 ? "love" : "joy");
        a.hopStretch(0.5);
        g.fx.hearts(b.pos, 2 + i, 0.42);
        g.audio.sfx("heart_pop", { pos: b.pos, rate: 1 + i * 0.12 });
      },
    });
    yield beat(g, 0.9);
    a.petted = 0;
    g.hero.hand("R", null);
    g.hero.stoop = 0;
  }

  // --- Kast -----------------------------------------------------------------------------------------
  /** Right past the lens, three times. What comes back is not always what was thrown. */
  *play() {
    const g = this.g,
      b = this.b.boelle,
      a = b.actor,
      p = g.player,
      ball = (this.ball ??= item("ball", 1)),
      shoe = item("slipper", 1.25),
      toys = this.shop.spot("toys"),
      o = this.shop.origin,
      lens = g.engine.post.lens,
      home = b.pos.clone();
    a.wag = 1;
    yield* this.scene(
      ["boelle"],
      function* () {
        this.off.push(() => {
          a.wag = 0.3;
          shoe.removeFromParent();
          g.root.add(ball);
          ball.visible = true;
          ball.position.set(toys.x, 0.13, toys.z);
          if (Math.hypot(b.pos.x - o.x, b.pos.z - o.z) > 6 || b.pos.z - o.z > 3.4) b.place(home.x, home.z);
        });
        const view = { hero: [0.42, 0.3, -0.12], muffin: [1.12, -0.35, -0.25], cam: [0.1, 0.5, 3.5], look: [0.16, 0.62, 0.6], fov: 44, back: 1.3, tall: { cam: [0.12, 0.72, 4.3], look: [0.12, 0.66, 0.6], fov: 44 } };
        const spot = this.at(-0.38, 0, 0.75),
          hand = () => v3(p.pos.x - 0.14, p.pos.y + 0.98, p.pos.z + 0.24);
        this.frame(view);
        const lensAt = g.cam.shot.pos.clone();
        b.place(spot.x, spot.z, yawTo(spot, p.pos) - 0.6);
        for (let i = 0; i < 3; i++) {
          const out = i < 2 ? ball : shoe, // what is thrown …
            back = i === 1 ? shoe : ball, // … and what he finds
            drop = hold(g, out, { at: [-0.06, 0.02, 0.05], rot: [0, 0, 0] });
          this.off.push(drop);
          b.stop();
          a.facePoint(this.at(0.3, 0, 1.6));
          a.lookAt(hand);
          g.hero.lookAt(() => b.pos);
          g.hero.hand("R", hand);
          g.audio.sfx(["dog_bark_1", "dog_bark_2", "dog_bark_3"][i], { pos: b.pos });
          b.hop(3);
          yield beat(g, 0.45);
          yield* strokes(g, { n: 1, icon: out === ball ? "ball" : "slipper", label: "Kast!", stroke: () => {} });
          g.hero.hand("R", null);
          g.hero.gesture("throw", { speed: 1.2 });
          yield beat(g, 0.2);
          drop();
          // Straight at us. Duck!
          const side = i % 2 ? -1 : 1;
          g.sched.run(toss(g, out, v3(p.pos.x - 0.1, p.pos.y + 1.0, p.pos.z + 0.3), v3(lensAt.x + side * 0.3, lensAt.y + 0.03, lensAt.z + 0.5), { time: beat(g, 0.6), height: 0.16, keep: true })).onEnd(() => (out.visible = false));
          yield beat(g, 0.14);
          a.lookAt(null);
          const run = this.at(side * 1.7, 0, 3.0);
          g.audio.sfx("dog_bark_2", { pos: b.pos, rate: 1.1 });
          b.go(run.x, run.z, { speed: 5.4, near: 0.3, timeout: 1.2, snap: false });
          yield* until(() => !b.target, g.fast ? 0.02 : 1.2);
          // Behind the lens somebody is looking for something
          if (i) g.audio.sfx("rummage", { pos: run, rate: i === 1 ? 1 : 1.25 });
          else g.audio.sfx("ball_bounce", { pos: run }), g.audio.sfx("step_wood_3", { pos: run, delay: 0.15, rate: 1.6 });
          a.wag = 1;
          if (i) {
            g.hero.lookAt(() => lensAt);
            g.hero.gesture("think");
            yield beat(g, i === 1 ? 1.5 : 1.1);
          }
          // … and back from the other side
          const from = this.at(-side * 1.9, 0, 2.9);
          b.place(from.x, from.z, 0);
          back.matrixAutoUpdate = true;
          back.visible = true;
          back.rotation.set(0, 0, 0);
          g.root.add(back);
          const mouth = this.each(() => {
            const w = b.yaw;
            back.position.set(b.pos.x + Math.sin(w) * 0.31, b.pos.y + (back === ball ? 0.25 : 0.3) + (a.offset?.y ?? 0), b.pos.z + Math.cos(w) * 0.31);
            if (back === shoe) back.rotation.set(0, w + 1.57, 0.2 * Math.sin(g.time * 13));
          });
          if (i < 2) {
            b.go(spot.x, spot.z, { speed: 4.2, near: 0.3, timeout: 2.2 });
            yield* until(() => !b.target, g.fast ? 0.02 : 2.2);
            a.facePoint(back === shoe ? lensAt : p.pos);
            if (back === shoe) {
              yield beat(g, 0.35);
              // That is not a ball
              const c = this.at(-0.14, 0.5, 2.05),
                q = this.at(-0.2, 0.42, 0.72);
              g.cam.cut(g.cam.back(c, q, 1.2), q, 40);
              g.cam.faces = true;
              g.cam.film(1.3, 0.5);
              a.facePoint(c);
              this.see(a);
              g.hero.lookAt(() => shoe.position);
              g.fx.emote(g.hero, TILE.what, { y: 1.35, size: 0.34, life: 1.4 });
              yield* g.say("pet_7", { actor: this.pets.home.mormor.actor });
              g.hero.gesture("laugh");
              yield beat(g, 0.7);
              this.frame(view);
            } else {
              g.hero.gesture("cheer");
              g.fx.hearts(b.pos, 3, 0.5);
              yield beat(g, 0.5);
            }
            mouth();
            continue;
          }
          // He stops. Who is that, looking at him all the time?
          const stop = this.at(0.06, 0, 1.95);
          b.go(stop.x, stop.z, { speed: 3.6, near: 0.22, timeout: 2 });
          yield* until(() => !b.target, g.fast ? 0.02 : 2);
          mouth();
          ball.position.set(stop.x + 0.34, 0.13, stop.z + 0.12);
          a.facePoint(lensAt);
          this.see(a);
          a.feel("surprised");
          a.wag = 0;
          yield beat(g, 0.75);
          g.cam.cut(this.at(0.1, 0.44, 3.05), this.at(0.08, 0.41, 1.85), 46);
          g.cam.faces = true;
          const nose = this.at(0.09, 0, 2.47);
          a.sniff = 1;
          a.wag = 1;
          g.audio.sfx("sniff", { pos: b.pos });
          b.go(nose.x, nose.z, { speed: 1.1, near: 0.06, timeout: 1.4, snap: false });
          yield* until(() => !b.target, g.fast ? 0.02 : 1.4);
          a.sniff = 0;
          a.feel("love");
          yield beat(g, 0.35);
          lens.lick();
          g.audio.sfx("lick_1", { gain: 1 });
          g.audio.sfx("lick_2", { gain: 1, delay: 0.52 });
          yield beat(g, 1.15);
          // And that calls for a trick: up on the ball
          b.place(stop.x, stop.z, 0);
          ball.position.set(stop.x + 0.02, 0.13, stop.z + 0.12);
          a.gesture("cheer");
          g.hero.lookAt(() => b.pos);
          g.hero.gesture("laugh");
          g.hero.feel("joy");
          this.frame({ ...view, muffin: [0.98, 0.75, -0.15] });
          yield beat(g, 0.5);
          if (g.muffin.on) yield* g.say("muf_17", { actor: g.muffin.actor, mood: "joy", gesture: "laugh" });
          yield beat(g, 0.6);
        }
      }.call(this),
    );
  }

  // --- Kiks -----------------------------------------------------------------------------------------
  *treat() {
    const g = this.g,
      b = this.b.kaptajn,
      a = b.actor,
      p = g.player,
      perch = b.pos.clone(),
      n = this.time("kaptajn");
    yield* this.scene(
      ["kaptajn"],
      function* () {
        this.off.push(() => ((a.fly = 0), b.pos.copy(perch), (b.held = true), (a.eat = 0)));
        // A captain does not bend down. So somebody has to climb up
        const at = [3.83, -0.98],
          stool = item("stool", 1);
        stool.position.copy(this.at(at[0], 0, at[1]));
        g.root.add(stool);
        g.hero.raise = 0.45;
        this.off.push(() => (stool.removeFromParent(), (g.hero.raise = 0)));
        this.frame({ hero: [...at, 1.1], muffin: [3.2, -0.45, 1.2], cam: [3.88, 1.22, 1.4], look: [4.0, 1.04, -0.8], fov: 40, back: 1.25 });
        const c = item("cookie", 1.3),
          crisp = (m) => (h) => (m.position.copy(h).add(v3(0.06, 0.05, 0)), m.quaternion.copy(g.engine.camera.quaternion).multiply(FLAT)),
          drop = this.carry(c, "L", crisp(c)); // the arm behind the head: the face is what we want to see
        const beak = () => spot(a.j.beak).add(v3(-0.13, -0.05, 0.03));
        a.face(-1.15);
        a.lookAt(() => c.position);
        g.hero.lookAt(() => ({ x: perch.x, y: perch.y + 0.36, z: perch.z }));
        g.hero.feel("happy");
        g.muffin.actor?.lookAt(() => c.position); // he would like to have one too
        g.hero.hand("L", () => v3(perch.x - 0.4, perch.y + 0.17, perch.z + 0.05));
        a.squawk();
        g.audio.sfx("parrot_squawk_1", { pos: b.pos });
        yield beat(g, 0.6);
        yield* strokes(g, { n: 1, icon: "cookie", label: "Kiks!", stroke: () => {} });
        g.hero.hand("L", beak);
        yield beat(g, 0.3);
        a.gesture("nod", { speed: 1.4 });
        yield beat(g, 0.2);
        drop();
        g.audio.sfx("cone", { pos: b.pos, rate: 1.2 });
        a.eat = 1;
        g.hero.hand("L", null);
        for (let i = 0; i < 3; i++) {
          g.fx.burst(b.pos, 6, { y: 0.2, tile: TILE.crumb, color: "#d99a50", size: 0.05, add: 0, g: 6, speed: 1.2 });
          yield beat(g, 0.32);
        }
        a.eat = 0;
        a.squawk();
        g.audio.sfx("parrot_squawk_2", { pos: b.pos });
        yield beat(g, 0.45);
        // One more. This time he has to catch it
        stool.visible = false;
        g.hero.raise = 0;
        this.frame({ hero: [2.35, 0.45, 0.2], muffin: [1.62, 0.32, 0.35], cam: [2.2, 0.78, 3.0], look: [2.1, 1.3, 0.2], fov: 56, back: 1.25 });
        const c2 = item("cookie", 1.3),
          drop2 = this.carry(c2, "R", crisp(c2));
        const up = () => v3(p.pos.x - 0.14, p.pos.y + 1.02, p.pos.z + 0.2);
        g.hero.hand("R", up);
        g.hero.lookAt(() => b.pos);
        a.lookAt(up);
        yield beat(g, 0.35);
        yield* strokes(g, { n: 1, icon: "cookie", label: "Kast!", stroke: () => {} });
        g.hero.hand("R", null);
        g.hero.gesture("throw", { speed: 1.1 });
        yield beat(g, 0.2);
        drop2();
        const peak = this.at(2.85, 1.85, 0.95),
          crown = () => spot(g.hero.j.head).add(v3(0, this.pets.home.story.hat ? 0.5 : 0.31, -0.02));
        g.sched.run(toss(g, c2, v3(p.pos.x, p.pos.y + 1.0, p.pos.z + 0.15), peak, { time: beat(g, 0.75), height: 0.25 }));
        a.fly = 1;
        g.audio.sfx(["wing_1", "wing_2"], { pos: b.pos });
        a.lookAt(null);
        const fly = function* (path, time) {
          const curve = new THREE.CatmullRomCurve3(path),
            w = v3(0, 0, 0);
          yield* over(beat(g, time), (t) => {
            curve.getPointAt(t, b.pos);
            curve.getTangentAt(Math.min(0.98, t), w);
            a.yawGoal = null;
            if (Math.hypot(w.x, w.z) > 0.2) a.yaw = Math.atan2(w.x, w.z);
          });
        };
        yield* fly([perch.clone(), this.at(3.8, 1.85, 0.25), peak], 0.8);
        g.audio.sfx("cone", { pos: b.pos, rate: 1.4 });
        g.fx.burst(peak, 12, { y: 0, tile: TILE.crumb, color: "#d99a50", size: 0.06, add: 0, g: 6, speed: 1.6 });
        g.fx.burst(peak, 8, { y: 0, tile: TILE.star, size: 0.16, speed: 1.6 });
        yield* fly([peak, this.at(2.2, 1.08, 1.7), this.at(1.55, 1.25, 1.2), this.at(1.5, 1.5, 0.2), this.at(2.0, 1.7, 0.0), crown()], 1.7); // once round, close by
        a.fly = 0;
        // Land in sight
        g.hero.hopStretch?.(-0.6);
        g.hero.lookAt(() => ({ x: p.pos.x, y: p.pos.y + 1.6, z: p.pos.z + 0.5 })); // who is that up there?
        g.hero.gesture("gasp");
        const ride = this.each((dt) => {
          b.pos.copy(crown());
          a.yaw = damp(a.yaw, p.yaw, 9, dt);
        });
        a.facePoint(g.engine.camera.position);
        this.see(a);
        const h = p.pos.y;
        g.cam.cut(this.at(2.5, h + 1.12, 2.28), this.at(2.42, h + 1.02, 0.45), 38);
        g.cam.faces = true;
        g.cam.film(1.8, 0.5);
        yield beat(g, 0.75);
        g.hero.lookAt(() => g.engine.camera.position);
        g.hero.feel("joy");
        const line = n === 0 ? "kap_5" : ["kap_5", "kap_3", "kap_1", g.stats.farts > 3 ? "kap_4" : "kap_2"][n % 4];
        yield* g.say(line, { actor: a, mood: "proud" });
        yield beat(g, 0.5);
        ride();
        a.fly = 1;
        g.audio.sfx(["wing_1", "wing_2"], { pos: b.pos });
        g.sched.run(fly([b.pos.clone(), this.at(2.8, 2.2, 1.1), this.at(3.3, 2.4, 2.1)], 0.7));
        yield beat(g, 0.65);
      }.call(this),
    );
  }
}

/** The same toy with its lower end bitten off, `k` of its length is left. */
const cuts = new Map();
function shorter(geo, k) {
  const full = geo.userData.full ?? geo,
    key = `${full.uuid} ${k.toFixed(2)}`;
  if (cuts.has(key)) return cuts.get(key);
  const g = full.clone();
  full.computeBoundingBox();
  const { min, max } = full.boundingBox,
    p = g.attributes.position,
    limit = lerp(min.y, max.y, 1 - k);
  for (let i = 0; i < p.count; i++) if (p.getY(i) < limit) p.setY(i, limit + 0.004 * Math.sin(p.getX(i) * 900 + p.getZ(i) * 700));
  g.userData.full = full;
  g.computeBoundingSphere();
  cuts.set(key, g);
  return g;
}
