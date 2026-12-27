// The bathroom over the shop: a bath with too much foam, teeth in front of the looking glass, and a chain one can pull.
import * as THREE from "three";
import { foam } from "../game/foam.js";
import { item } from "../game/items.js";
import { toyMaterial, paintGeo as P, mergeToys } from "../game/brush.js";
import { Hat, strokes } from "./care.js";
import { beat, over, v3, clamp, damp, lerp, smooth, ease, TILE, TAU } from "./kit.js";

const make = (list) => {
  const m = new THREE.Mesh(mergeToys(list), toyMaterial()),
    s = new THREE.Mesh(m.geometry, m.material);
  m.renderOrder = 30;
  s.layers.set(2);
  s.castShadow = true;
  m.add(s);
  return m;
};
const toothbrush = () =>
  make([
    P(new THREE.CapsuleGeometry(0.0095, 0.15, 4, 10).translate(0, -0.02, 0), "#4f97cf"),
    P(new THREE.CapsuleGeometry(0.0085, 0.045, 4, 10).translate(0, 0.095, 0), "#4f97cf"),
    P(new THREE.BoxGeometry(0.017, 0.052, 0.022, 2, 4, 2).translate(0, 0.098, 0.014), "#ffffff"),
    P(new THREE.SphereGeometry(0.013, 12, 10).scale(1, 1.6, 0.8).translate(0, 0.104, 0.03), "#8fe6e4"),
  ]);
const stream = () => make([P(new THREE.CylinderGeometry(0.014, 0.018, 1, 10).translate(0, 0.5, 0), "#bfe6f2")]);
/** How high the foam stands in the tub when it is full, and the tub itself. */
const FULL = 0.5,
  TUB = [5.08, -0.14];
/** What comes up when one pulls the chain; one after the other. */
const DEEP = ["prut", "drone", "quack", "burp"];

export class Bathroom {
  constructor(house) {
    this.house = house;
    this.g = house.g;
    this.stage = house.stage;
    this.level = 0;
    this.want = 0;
    this.pulls = 0;
    const room = house.room;
    this.foam = [-1, 1].map((s) => {
      const f = foam("bath", 1, true);
      f.position.set(TUB[0] + 0.37 * s, 0.2, TUB[1]);
      f.rotation.y = s * 1.57;
      f.scale.set(0.8, 1, 1); // (turned: along the tub it is as long as it was)
      f.visible = false;
      room.group.add(f);
      return f;
    });
    this.duck = item("duck", 0.95);
    this.duck.visible = false;
    room.group.add(this.duck);
    this.g.prop({ update: (dt, time) => this.update(dt, time) });
    house.add("bathside", { icon: "kar", label: "Bad", run: () => this.stage.play(this.bath()) });
    house.add("basin", { r: 0.8, icon: "tandborste", label: "Børst tænder", run: () => this.stage.play(this.teeth()) });
    house.add("chain", { r: 0.8, icon: "toilet", label: "Træk!", run: () => this.stage.play(this.chain()) });
  }
  sfx(id, o) {
    return this.g.audio.sfx(id, o);
  }
  update(dt, time) {
    if (this.g.space.id !== "house") return void (this.want = this.level = 0);
    this.level = damp(this.level, this.want, this.want ? 1.6 : 0.7, dt);
    const on = this.level > 0.02;
    for (const f of this.foam) {
      f.visible = on;
      f.position.y = lerp(0.22, FULL, this.level);
      f.material.uniforms.uWob.value = damp(f.material.uniforms.uWob.value, 0, 3, dt);
    }
    this.duck.visible = on && !this.duckAway;
    this.duck.position.set(TUB[0] - 0.02, lerp(0.22, FULL + 0.075, this.level) + 0.008 * Math.sin(time * 2.1), TUB[1] + 0.2);
    this.duck.rotation.set(0.05 * Math.sin(time * 1.7), 0.9 + 0.3 * Math.sin(time * 0.6), 0.06 * Math.sin(time * 2.3));
  }
  wobble(k = 1) {
    for (const f of this.foam) f.material.uniforms.uWob.value = k;
  }

  // --- A bath ----------------------------------------------------------------------------------------------------------------
  *bath() {
    const { g, stage: s, house } = this,
      h = g.hero,
      m = g.muffin,
      room = s.room,
      B = house.home.lives?.boble?.b,
      M = house.asleep ? null : house.mormor,
      tap = room.spot("tap");
    s.frame({ hero: [5.32, 0.7, -2.6], muffin: [5.9, 0.62, -2.3], cam: [5.55, 1.36, 2.05], look: [4.98, 0.6, 0.1], fov: 46, blur: 0.15, tall: { cam: [5.5, 1.7, 2.6], look: [5.0, 0.62, 0.1], fov: 46 } });
    h.lookAt(() => tap);
    yield* strokes(g, { n: 1, icon: "kar", label: "Tænd!", stroke: () => {} });
    const run = this.sfx("tap_loop", { loop: true, pos: tap, gain: 0.9 }),
      water = s.put(stream()),
      stopTap = () => run.stop(0.25);
    s.off.push(stopTap);
    this.want = 1;
    s.off.push(() => (this.want = 0));
    s.each((dt) => {
      const low = room.origin.y + this.foam[0].position.y;
      water.position.set(tap.x + 0.02, low, tap.z);
      water.scale.set(1, Math.max(0.01, tap.y - low), 1);
      if (this.want && Math.random() < dt * (water.visible ? 14 : 4)) s.bubble(s.at(TUB[0] + (Math.random() - 0.5) * 1.3, this.foam[0].position.y + 0.1, TUB[1] + (Math.random() - 0.5) * 0.4), 0.075);
    });
    yield beat(g, 1.9);
    // In we go, coat and all
    h.lookAt(null);
    h.feel("joy");
    s.frame({ cam: [4.9, 1.3, 1.72], look: [5.04, 0.67, -0.14], fov: 45, blur: 0.2, tall: { cam: [4.95, 1.75, 2.25], look: [5.06, 0.68, -0.14], fov: 46 } });
    yield* s.leap([5.5, -0.14, -0.8, 0.26], { time: 0.62, height: 0.75 });
    const splash = (x, n = 26) => {
      const q = s.at(x, 0.62, TUB[1]);
      this.sfx("splash_big", { pos: q, gain: 0.55, rate: 1.15 });
      s.drops(q, n, 2.2);
      g.fx.burst(q, 14, { y: 0, tile: TILE.puff, color: "#ffffff", size: 0.16, speed: 1.6, g: 4, life: 0.8, add: 0 });
      this.wobble(1.6);
    };
    splash(5.5);
    stopTap();
    water.visible = false;
    h.gesture("sit", { hold: true });
    s.see(h);
    if (m.on) {
      m.held = true;
      const from = m.pos.clone(),
        to = s.at(4.6, 0.44, -0.16);
      g.sched.run(
        over(beat(g, 0.55), (k) => {
          m.pos.lerpVectors(from, to, k);
          m.pos.y += Math.sin(Math.PI * k) * 0.6;
          m.actor.yaw = lerp(-2.3, 0.6, k);
        }),
      ).onEnd(() => {
        splash(4.6, 14);
        // He is a paper cup: he floats
        let t = 0;
        s.each((dt) => {
          t += dt;
          m.pos.set(to.x + 0.02 * Math.sin(t * 0.8), to.y + 0.02 * Math.sin(t * 1.9), to.z);
          m.actor.yaw = 0.6 + 0.25 * Math.sin(t * 0.7);
          m.actor.root.rotation.z = 0.07 * Math.sin(t * 1.9 + 1);
        });
        s.off.push(() => (m.actor.root.rotation.z = 0));
      });
    }
    yield beat(g, 1.0);
    if (M && !this.told) {
      this.told = true;
      yield* g.say("hus_ba_1", { actor: M.actor, far: true });
      yield* g.say("hus_ba_2", { mood: "joy" });
    }
    // Foam, more foam, and a beard
    const hat = new Hat(g, h, [0, 0.27, -0.01], { size: 2.3 }),
      beard = new Hat(g, h, [0, 0.05, 0.15], { size: 2, lean: Math.PI }),
      tash = new Hat(g, h, [0, 0.118, 0.195], { size: 1.15, lean: Math.PI });
    s.off.push(() => (hat.remove(), beard.remove(), tash.remove()));
    let rub = 0,
      busy = 0;
    const top = (side) => {
      const q = v3(side * 0.13 + 0.025 * Math.sin(rub * 9), 0.23 + 0.02 * Math.cos(rub * 9), 0.05 + 0.03 * Math.sin(rub * 9 + side)).applyMatrix4(h.j.head.matrixWorld);
      return q;
    };
    s.each((dt) => {
      busy = Math.max(0, busy - dt);
      if (busy) rub += dt * 1.6;
      else h.hand("L", null).hand("R", null);
    });
    yield* strokes(g, {
      n: 4,
      icon: "bubble",
      label: "Skrub!",
      gap: 0.5,
      stroke: (i) => {
        busy = 0.55;
        if (i < 3) h.hand("L", () => top(1)).hand("R", () => top(-1));
        this.sfx(["scrub_1", "scrub_2", "scrub_3"][i % 3], { pos: h.pos });
        this.sfx(["bubble_pop_1", "bubble_pop_2", "bubble_pop_3"], { pos: h.pos, gain: 0.5, delay: 0.15 });
        this.wobble(0.8);
        for (let k = 0; k < 7; k++) s.bubble(v3(h.pos.x + (Math.random() - 0.5) * 0.4, h.pos.y + 0.75, h.pos.z + Math.random() * 0.2), 0.09);
        if (i === 0) hat.grow(0.8, "dab");
        else if (i === 1) hat.grow(1.35, "dab");
        else if (i === 2) hat.grow(0.95, "swirl");
        else beard.grow(1, "swirl"), tash.grow(1, "beard");
      },
    });
    yield beat(g, 0.45);
    h.feel("joy");
    yield* g.say("hus_ba_6");
    m.actor.gesture?.("cheer");
    this.sfx("rubber_duck", { pos: h.pos });
    yield beat(g, 0.4);

    // Somebody has taken the wrong turning
    if (B) {
      const at = [5.06, -0.08],
        q = s.at(at[0], FULL + 0.12, at[1]),
        a = B.actor,
        rise = (k) => {
          B.pos.y = room.origin.y + lerp(0.08, 0.17, k);
          a.scaleNow = lerp(0.3, 0.78, k);
        };
      this.duckAway = true;
      s.off.push(() => (this.duckAway = false));
      house.visit(B, at[0], at[1], 0.05, 0.08, 0.3);
      a.bubble = 0; // (it has burst: soap in it)
      a.shown = false;
      s.off.push(() => ((a.bubble = 1), house.home.settle("boble")));
      a.lookAt(() => g.engine.camera.position);
      for (let k = 0; k < 3; k++) {
        this.sfx(["boble_blub_1", "boble_blub_2", "boble_blub_3"][k], { pos: q });
        for (let i = 0; i < 6; i++) s.bubble(q, 0.12);
        this.wobble(1);
        yield beat(g, 0.32);
      }
      h.feel("surprised");
      m.actor.feel("surprised");
      h.lookAt(() => s.at(4.9, 0.8, 0.5));
      a.shown = true;
      const cap = new Hat(g, a, [0, 0.17, 0], { size: 2.4 });
      cap.grow(1, "swirl");
      s.off.push(() => cap.remove());
      splash(at[0], 22);
      yield* over(beat(g, 0.45), rise, ease.outBack);
      yield* g.say("hus_ba_3", { actor: a });
      h.feel("joy");
      yield* g.say("hus_ba_4", { actor: m.actor });
      yield* g.say("hus_ba_5", { actor: a });
      a.gesture?.("wave");
      yield beat(g, 0.7);
      cap.grow(0);
      yield* over(beat(g, 0.5), (k) => rise(1 - k), ease.in);
      a.shown = false;
      this.sfx("boble_blub_4", { pos: q });
      for (let i = 0; i < 8; i++) s.bubble(q, 0.12);
      yield beat(g, 0.5);
    }
    // Out again, and shake like a dog
    hat.grow(0);
    beard.grow(0);
    tash.grow(0);
    splash(5.5, 16);
    s.frame({ cam: [5.9, 1.05, 2.2], look: [5.0, 0.64, 0.62], fov: 48, blur: 0.3, tall: { cam: [5.7, 1.35, 2.75], look: [5.0, 0.6, 0.6], fov: 44 } });
    yield* s.leap([4.98, 0.7, 0.5, 0], { time: 0.55, height: 0.6 });
    this.sfx("puddle_1", { pos: h.pos });
    h.gesture("shake");
    for (let k = 0; k < 5; k++) {
      s.drops(v3(h.pos.x, h.pos.y + 0.5, h.pos.z), 10, 2.6);
      yield beat(g, 0.16);
    }
    g.fx.burst(h.pos, 14, { y: 0.55, tile: TILE.spark, color: "#eafcff", size: 0.14, speed: 0.9, life: 0.9, add: 1 });
    this.sfx("stardust_5", { gain: 0.7 });
    h.feel("joy");
    h.gesture("cheer");
    yield beat(g, 1.1);
    g.stats.baths = (g.stats.baths ?? 0) + 1;
  }

  // --- Teeth -----------------------------------------------------------------------------------------------------------------
  *teeth() {
    const { g, stage: s, house } = this,
      h = g.hero,
      room = s.room,
      [mx, my, mz] = room.meta.mirror,
      M = house.asleep ? null : house.mormor;
    // Over the shoulder into the looking glass
    s.frame({ hero: [mx, mz + 0.72, Math.PI, 0.45], muffin: [mx + 0.62, mz + 1.0, 2.7], still: true, cam: [mx, 1.95, mz + 1.68], look: [mx, 1.46, mz], fov: 31, blur: 0, tall: { cam: [mx, 1.95, mz + 1.68], look: [mx, 1.44, mz], fov: 34 } });
    h.lookAt(() => v3(room.origin.x + mx, room.origin.y + my + 0.1, room.origin.z + mz));
    const brush = toothbrush(),
      mouth = () => v3(0, 0.075, 0.21).applyMatrix4(h.j.head.matrixWorld),
      go = s.glide(0, 14),
      aim = v3(0, 0, 0);
    let t = 0,
      up = 1;
    s.carry(brush, "R", (palm) => {
      brush.position.copy(palm);
      const q = mouth().sub(palm).normalize();
      brush.quaternion.setFromUnitVectors(v3(0, 1, 0), q);
    });
    h.hand("R", () => {
      const q = aim.set(-0.135 * up - 0.02, 0.05 - 0.16 * (1 - up), 0.225).add(v3(0.032 * Math.sin(go.v * 9), 0.006 * Math.cos(go.v * 18), 0));
      return q.applyMatrix4(h.j.head.matrixWorld);
    });
    s.each((dt) => (t += dt));
    const froth = new Hat(g, h, [0, 0.092, 0.178], { size: 1.7, lean: Math.PI }),
      more = new Hat(g, h, [0, 0.06, 0.185], { size: 1.3 });
    s.off.push(() => (froth.remove(), more.remove()));
    yield beat(g, 0.5);
    yield* strokes(g, {
      n: 6,
      icon: "tandborste",
      label: "Børst!",
      gap: 0.36,
      stroke: (i) => {
        go.to += 0.7;
        this.sfx(["toothbrush_1", "toothbrush_2", "toothbrush_3"][i % 3], { pos: h.pos });
        froth.grow(0.35 + 0.17 * i, "dab");
        more.grow(0.2 + 0.13 * i, "dab");
        const q = mouth();
        for (let k = 0; k < 3; k++) s.bubble(q, 0.04);
      },
    });
    yield beat(g, 0.35);
    up = 0;
    h.feel("sly");
    yield* g.say("hus_bo_1");
    // Rinse
    yield* strokes(g, {
      n: 1,
      icon: "glass",
      label: "Skyl!",
      stroke: () => {
        this.sfx("tap_loop", { pos: h.pos, gain: 0.7, loop: true }).stop(1.1);
        this.sfx("spit", { pos: h.pos, delay: 0.75 });
      },
    });
    h.gesture("spit");
    yield beat(g, 0.8);
    froth.grow(0);
    more.grow(0);
    s.drops(mouth(), 10, 1);
    yield beat(g, 0.55);
    h.stopGestures();
    h.feel("joy");
    this.sfx("teeth", { pos: h.pos });
    const q = mouth();
    g.fx.add({ x: q.x + 0.02, y: q.y + 0.015, z: q.z - 0.02, vx: 0, vy: 0, vz: 0, g: 0, life: 0.9, size: 0.16, tile: TILE.spark, color: "#ffffff", spin: 3, add: 1 });
    yield beat(g, 0.7);
    if (M) yield* g.say("hus_bo_2", { actor: M.actor, far: true });
    else yield beat(g, 0.5);
    g.stats.teeth = (g.stats.teeth ?? 0) + 1;
  }

  // --- The chain ---------------------------------------------------------------------------------------------------------------
  *chain() {
    const { g, stage: s, house } = this,
      h = g.hero,
      m = g.muffin,
      room = s.room,
      seat = room.spot("toilet"),
      deep = seat.clone(),
      pull = room.spot("pull"),
      prut = house.home.lives?.prut?.b,
      list = DEEP.filter((k) => (k !== "prut" || prut) && (k !== "drone" || this.lost())),
      what = list[this.pulls++ % list.length];
    s.frame({ hero: [6.5, -1.62, -2.75], muffin: [5.62, -1.5, 2.3], cam: [5.02, 1.2, -0.58], look: [6.2, 0.74, -1.96], fov: 48, blur: 0.12, tall: { cam: [4.95, 1.4, -0.1], look: [6.2, 0.76, -1.92], fov: 48 } });
    h.lookAt(() => pull);
    m.actor.lookAt(() => seat);
    s.off.push(() => (room.want.lid = 0));
    yield beat(g, 0.35);
    // One tug
    const from = v3(0, 0, 0).setFromMatrixPosition(h.j.handR.matrixWorld);
    let k0 = 0;
    h.hand("R", () => from.clone().lerp(v3(pull.x, pull.y - 0.16 * smooth(0.6, 1, k0), pull.z), smooth(0, 0.6, k0)));
    yield* over(beat(g, 0.5), (k) => (k0 = k));
    room.pull();
    this.sfx("grey_squeak_1", { pos: pull, gain: 0.4 });
    yield beat(g, 0.25);
    h.hand("R", null);
    h.lookAt(() => v3(seat.x - 0.1, seat.y + 0.35, seat.z + 0.1));
    // The pipes wake up
    this.sfx("pipe_rumble", { pos: seat });
    const lid = s.each((dt) => {
      room.want.lid = Math.random() < 0.5 ? 0.16 : 0;
      if (Math.random() < dt * 12) s.drops(v3(seat.x, seat.y + 0.12, seat.z), 2, 1);
    });
    h.feel("surprised");
    m.actor.feel("scared");
    for (let i = 0; i < 6; i++) {
      g.cam.shake(0.05 + 0.02 * i);
      yield beat(g, 0.24);
    }
    lid();
    room.want.lid = 1;
    this.sfx("flush", { pos: seat });
    const jet = this.jet(deep);
    yield* this[what](seat, jet, prut);
    jet.off();
    room.want.lid = 0;
    this.sfx("box_open", { pos: seat, gain: 0.4, rate: 0.8 });
    yield beat(g, 0.5);
    g.stats.flushes = (g.stats.flushes ?? 0) + 1;
  }
  /** A column of water with somebody on top of it: `v` is how high it stands. */
  jet(at) {
    const s = this.stage,
      up = s.glide(0, 6),
      col = s.put(stream()),
      stop = s.each((dt) => {
        const w = 1 + 0.1 * Math.sin(this.g.time * 31);
        col.visible = up.v > 0.02;
        col.position.copy(at).y = at.y - 0.05;
        col.scale.set(5.2 * w, Math.max(0.01, up.v), 5.2 * w);
        if (up.v > 0.05 && Math.random() < dt * 50) s.drops(v3(at.x, at.y + up.v, at.z), 1, 1.1);
      });
    return { up, col, off: () => ((up.to = 0), stop(), (col.visible = false)), get y() { return at.y + up.v - 0.05; } }; // prettier-ignore
  }
  *prut(seat, jet, b) {
    const { g, stage: s, house } = this,
      o = s.room.origin,
      a = b.actor;
    house.visit(b, seat.x - o.x, seat.z - o.z, -0.5, 0, 0.42);
    s.off.push(() => house.home.settle("prut"));
    s.each(() => (b.pos.y = jet.y - 0.06));
    a.lookAt(() => g.hero.pos);
    jet.up.to = 0.3;
    this.sfx("prut_a", { pos: seat });
    g.fx.burst(seat, 12, { y: 0.4, tile: TILE.puff, color: "#cfe89a", size: 0.2, speed: 1.2, life: 0.9, add: 0 });
    yield beat(g, 0.7);
    yield* g.say("hus_to_1", { actor: a, gesture: "bow" });
    g.hero.feel("joy");
    yield* g.say("hus_to_2", { actor: a });
    this.sfx("prut_b", { pos: seat });
    jet.up.to = -0.9;
    yield beat(g, 0.9);
    yield* g.say("hus_to_4", { actor: g.muffin.actor });
  }
  *quack(seat, jet) {
    const { g, stage: s } = this,
      D = s.put(item("duck", 1.15));
    let spin = 0;
    s.each((dt) => {
      spin += dt * 5;
      D.position.set(seat.x, jet.y + 0.02 + 0.03 * Math.sin(g.time * 11), seat.z);
      D.rotation.set(0.12 * Math.sin(g.time * 9), spin, 0.12 * Math.cos(g.time * 9));
    });
    jet.up.to = 0.62;
    yield beat(g, 0.5);
    g.hero.feel("joy");
    g.muffin.actor.feel("joy");
    for (let i = 0; i < 4; i++) {
      this.sfx("rubber_duck", { pos: D.position, rate: 0.9 + 0.14 * i });
      if (i === 1) g.hero.gesture("laugh");
      if (i === 2) g.muffin.cheer();
      yield beat(g, 0.55);
    }
    jet.up.to = -0.2;
    yield beat(g, 0.6);
    D.visible = false;
    this.sfx("boble_blub_4", { pos: seat });
  }
  /** A drone that nobody misses just now. */
  lost() {
    return this.house.story.captive?.guards?.find((b) => b.space === "none");
  }
  /** Somebody who took a wrong turning. */
  *drone(seat, jet) {
    const { g, stage: s, house } = this,
      o = s.room.origin,
      b = this.lost(),
      a = b.actor;
    house.visit(b, seat.x - o.x, seat.z - o.z, -0.7, 0, 0.5);
    s.off.push(() => ((b.held = false), (b.space = "none"), (a.shown = false), (a.scaleNow = 1), (a.dizzy = 0)));
    s.each(() => b.pos.set(seat.x, jet.y + 0.02 + 0.012 * Math.sin(g.time * 6), seat.z));
    a.lookAt(() => g.hero.pos);
    jet.up.to = 0.34;
    this.sfx("drone_confused", { pos: seat });
    yield beat(g, 0.9);
    yield* g.say("hus_to_3", { actor: a });
    g.hero.feel("joy");
    g.hero.gesture("wave");
    a.happy = 1;
    this.sfx("drone_beep_2", { pos: seat });
    yield beat(g, 0.9);
    jet.up.to = -0.9;
    yield beat(g, 0.8);
    a.happy = 0;
  }
  *burp(seat, jet) {
    const { g, stage: s } = this;
    jet.up.to = 0.05;
    yield beat(g, 0.5);
    this.sfx("burp", { pos: seat, rate: 0.6, gain: 1.2 });
    g.cam.shake(0.25);
    const face = v3(g.hero.pos.x - seat.x, 0.3, g.hero.pos.z - seat.z).normalize();
    for (let i = 0; i < 16; i++) g.fx.add({ x: seat.x, y: seat.y + 0.15, z: seat.z, vx: face.x * (1 + Math.random() * 2), vy: 0.6 + Math.random(), vz: face.z * (1 + Math.random() * 2), g: -0.2, drag: 1.4, life: 1.3, size: 0.16 + Math.random() * 0.14, grow: 1, tile: i % 3 ? TILE.puff : TILE.bubble, color: "#c9e6a0", add: 0 });
    g.hero.gesture("cower");
    yield beat(g, 1.0);
    g.hero.feel("joy");
    g.hero.gesture("laugh");
    g.muffin.actor.feel("joy");
    this.sfx("muffin_chirp_3", { pos: g.muffin.pos });
    yield beat(g, 1.5);
    s.drops(seat, 6, 1);
  }
}
