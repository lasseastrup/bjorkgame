// The monsters that nobody has ever caught: small bodies on two feet of their own, with arms and ears and tails that hang on
// them as best they can. Every one of them can do something that nobody else can.
import * as THREE from "three";
import { Monster, both, mirror, beat } from "./monsters.js";
import { Puppet } from "./rig.js";
import { CAST } from "./cast.js";
import { clamp, damp, lerp, smooth, Spring, TAU } from "../core/math.js";

/** Joints: base, body, chest, head, armL/R, handL/R, footL/R (on the base), and what else there may be. */
export class Small extends Monster {
  constructor(data, opts = {}) {
    super(data, opts);
    // step: how long a step is; hop: 0 = one foot after the other, 1 = both at once
    this.way = { step: 0.3, lift: 0.07, bob: 0.026, waddle: 0.13, hop: 0, hopRun: null, height: 0.13, arms: 0.7, lean: 0.06, ...opts.way };
    this.belly = new Spring(0, 170, 8);
    this.full = 0; // 1 = has eaten a whole cake
    this.furLen = this.puppet.u.uFurLen.value;
  }
  act(dt, v) {
    const { j, t } = this,
      W = this.way,
      still = 1 - this.move,
      hop = lerp(W.hop, W.hopRun ?? W.hop, this.run),
      st = lerp(W.step, W.step * 2, this.run),
      old = this.phase;
    this.phase = (this.phase + (dt * v * Math.PI) / st) % TAU;
    const p = this.phase,
      k = this.move * (1 - this.air);
    if (this.move > 0.3 && Math.floor(p / Math.PI) !== Math.floor(old / Math.PI)) {
      this.belly.kick(-1.2 - this.run);
      this.onStep?.(p < Math.PI ? 1 : -1);
    }
    this.belly.step(dt, 0);
    const b = this.belly.x,
      breath = Math.sin(t * 1.9) * still,
      sway = Math.sin(t * 0.7) * still,
      lean = this.lean.step(dt, clamp(v * W.lean + this.accel * 0.012, -0.3, 0.42) * (1 - this.air)),
      roll = this.roll.step(dt, clamp(-this.turnRate * 0.06, -0.35, 0.35));
    // Both feet at once: up in an arc, and down into the knees that nobody can see
    const fly = p > Math.PI ? Math.sin(p - Math.PI) : 0,
      down = p < Math.PI ? Math.sin(p) : 0,
      side = Math.sin(p) * (1 - hop),
      up = Math.abs(Math.sin(p)) * (1 - hop);
    j.base.position.y += hop * fly * W.height * (1 + this.run * 0.6) * k;
    for (const [s, ph] of [["L", 0], ["R", Math.PI]]) {
      const foot = j[`foot${s}`],
        q = (p + ph * (1 - hop) + (ph && hop ? 0.25 : 0)) % TAU,
        swing = q > Math.PI,
        u = (q % Math.PI) / Math.PI,
        e = u * u * (3 - 2 * u),
        z = (swing ? lerp(-1, 1, e) : 1 - 2 * u) * Math.min(st * 0.5, 0.19);
      if (!foot) continue;
      foot.position.z += z * k;
      foot.position.y += (swing ? Math.sin(Math.PI * u) * W.lift * (1 + this.run * 0.7) : 0) * k * (1 - hop * 0.6);
      foot.rotation.x += (swing ? lerp(0.8, -0.45, u) : smooth(0.75, 1, u) * 0.5) * k + this.air * clamp(0.5 - this.vy * 0.06, 0, 0.9);
      foot.position.y += this.air * 0.02;
    }
    const sq = b * 0.09 + breath * 0.014 + hop * k * (fly * 0.12 - down * 0.16);
    j.body.position.y += (up * W.bob * (1 + this.run) - hop * down * 0.03) * k + this.air * 0.012;
    j.body.position.x += side * 0.02 * k + sway * 0.006;
    j.body.rotation.set(lean + (this.grounded ? 0 : clamp(-this.vy * 0.05, -0.35, 0.35)) + hop * k * (fly - 0.5) * 0.12, Math.cos(p) * 0.12 * k * (1 - hop), -side * W.waddle * k + roll - sway * 0.025);
    j.body.scale.set((1 - sq * 0.5) * (1 + 0.5 * this.full), 1 + sq + 0.03 * this.full, (1 - sq * 0.5) * (1 + 0.45 * this.full));
    this.puppet.u.uFurLen.value = this.furLen * this.scaleNow; // short fur on somebody short
    j.chest.rotation.set(breath * 0.02, this.headLook.x * 0.25 - Math.cos(p) * 0.1 * k * (1 - hop), side * W.waddle * 0.5 * k + sway * 0.02);
    j.head.rotation.set(-lean * 0.75 + this.headLook.y * 0.8 + breath * 0.012 - b * 0.05, this.headLook.x * 0.72, -roll * 0.6 + side * 0.05 * k + Math.sin(t * 0.55 + 2) * 0.03 * still);
    for (const [s, sg] of [["L", 1], ["R", -1]]) {
      const arm = j[`arm${s}`];
      if (!arm) continue;
      arm.rotation.x += -sg * Math.cos(p) * W.arms * lerp(0.6, 1, this.run) * k * (1 - hop) - hop * k * (0.35 - fly * 0.7);
      arm.rotation.z += sg * (breath * 0.05 + this.run * 0.35 * k + this.air * 1.15 + hop * fly * 0.7 * k + Math.abs(b) * 0.4);
    }
    this.more?.(dt, v, { p, k, fly, down, side, up, breath, still });
  }
}
/** What they do with short arms and a large head. */
Small.prototype.moves = {
  wave: { len: 2.0, keys: [[0, {}], [0.3, { armR: [-0.2, 0, -2.0], head: [0, 0, 0.12], chest: [0, 0, 0.06] }], ...beat(5, 0.5, 0.2, (o) => [{ armR: [-0.2, 0, o ? -2.35 : -1.75], handR: [0, 0, o ? -0.35 : 0.35], head: [0, 0, 0.12], chest: [0, 0, 0.06] }]), [2.0, {}]] },
  cheer: { len: 1.9, keys: [[0, {}], [0.16, both({ armL: [0.4, 0, -0.2], body: [0.14, 0, 0], head: [0.12, 0, 0] }), -0.035], [0.42, both({ armL: [-0.2, 0, 2.2], body: [-0.08, 0, 0], head: [-0.28, 0, 0] }), 0.24], [0.68, both({ armL: [-0.2, 0, 2.0], head: [-0.1, 0, 0] }), 0], [0.94, both({ armL: [-0.2, 0, 2.4], head: [-0.3, 0, 0.1] }), 0.17], [1.2, both({ armL: [-0.2, 0, 2.0], head: [-0.1, 0, 0] }), 0], [1.9, {}]] },
  laugh: { len: 2.0, loop: [0.3, 1.5], keys: [[0, {}], ...beat(7, 0.2, 0.2, (o) => [both({ armL: [-1.1, -0.5, -0.1], head: [o ? -0.3 : -0.16, 0, 0.05], body: [o ? -0.05 : 0.05, 0, 0], mouth: [0.8, 0, 0], lids: [0.7, 0, 0] }), o ? 0.018 : 0]), [2.0, {}]] },
  point: { len: 1.9, keys: [[0, {}], [0.25, { armR: [-1.6, 0, 0.1], chest: [0, 0.14, 0], head: [0, -0.05, 0] }], [1.45, { armR: [-1.66, 0, 0.1], chest: [0, 0.14, 0], head: [0, -0.05, 0] }], [1.9, {}]] },
  shrug: { len: 1.6, keys: [[0, {}], [0.3, both({ armL: [-0.7, 0, 0.95], handL: [0, 0, 0.5], head: [-0.05, 0, 0.2] }), 0.012], [1.05, both({ armL: [-0.7, 0, 0.95], handL: [0, 0, 0.5], head: [-0.05, 0, 0.24] }), 0.012], [1.6, {}]] },
  gasp: { len: 1.5, loop: [0.4, 1.0], keys: [[0, {}], [0.12, both({ armL: [-0.6, 0, 1.4], body: [-0.2, 0, 0], head: [-0.14, 0, 0], mouth: [0.7, 0.3, 0] }), 0.09], [0.4, both({ armL: [-1.5, -0.3, 0.1], body: [-0.1, 0, 0], head: [-0.1, 0, 0], mouth: [0.7, 0.3, 0] })], [1.0, both({ armL: [-1.5, -0.3, 0.1], body: [-0.1, 0, 0], head: [-0.1, 0, 0], mouth: [0.6, 0.3, 0] })], [1.5, {}]] },
  cower: { len: 2.0, loop: [0.4, 1.6], keys: [[0, {}], ...beat(9, 0.3, 0.16, (o) => [both({ armL: [-1.9, -0.6, 0.5], body: [0.18, o ? 0.02 : -0.02, 0], head: [0.32, 0, 0], lids: [0.4, 0, 0] }), -0.02]), [2.0, {}]] },
  think: { len: 2.6, loop: [0.5, 2.1], keys: [[0, {}], [0.5, { armR: [-1.7, 0.4, 0.3], head: [0.02, 0.16, 0.2], chest: [0, 0.06, 0] }], [1.3, { armR: [-1.75, 0.4, 0.3], head: [-0.06, -0.1, 0.2], chest: [0, -0.04, 0] }], [2.1, { armR: [-1.7, 0.4, 0.3], head: [0.02, 0.16, 0.2] }], [2.6, {}]] },
  hug: { len: 2.6, loop: [0.5, 2.0], keys: [[0, {}], [0.3, both({ armL: [-0.7, 0, 1.0], head: [-0.1, 0, 0] })], [0.55, both({ armL: [-1.5, -0.75, 0.1], body: [0.14, 0, 0], head: [0.06, 0, 0.16], lids: [0.8, 0, 0] })], [2.0, both({ armL: [-1.5, -0.8, 0.1], body: [0.16, 0, 0], head: [0.08, 0, 0.2], lids: [0.8, 0, 0] })], [2.6, {}]] },
  bow: { len: 1.7, keys: [[0, {}], [0.4, { body: [0.55, 0, 0], head: [0.2, 0, 0], armR: [-1.0, 0.5, 0], armL: [0.6, 0, 0.5] }], [1.0, { body: [0.58, 0, 0], head: [0.2, 0, 0], armR: [-1.0, 0.5, 0], armL: [0.6, 0, 0.5] }], [1.7, {}]] },
  nod: { len: 1.0, keys: [[0, {}], [0.18, { head: [0.3, 0, 0] }], [0.4, { head: [-0.08, 0, 0] }], [0.6, { head: [0.24, 0, 0] }], [1.0, {}]] },
  no: { len: 1.2, keys: [[0, {}], [0.18, { head: [0, 0.42, 0] }], [0.42, { head: [0, -0.42, 0] }], [0.7, { head: [0, 0.34, 0] }], [1.2, {}]] },
  talk1: { len: 1.5, keys: [[0, {}], [0.35, { armR: [-0.8, 0, -0.55], head: [0.05, 0.08, 0.06] }], [0.8, { armR: [-0.6, 0, -0.85], head: [-0.04, 0.02, -0.05] }], [1.5, {}]] },
  talk2: { len: 1.7, keys: [[0, {}], [0.4, both({ armL: [-0.8, 0, 0.4], head: [-0.05, -0.08, 0.08] })], [0.95, both({ armL: [-0.5, 0, 0.8], head: [0.05, 0, -0.04] })], [1.7, {}]] },
  eat: { len: 1.6, loop: [0.35, 1.2], keys: [[0, {}], [0.35, both({ armL: [-1.7, -0.55, 0.15], head: [0.12, 0, 0] })], ...beat(4, 0.5, 0.18, (o) => [both({ armL: [-1.7, -0.55, 0.15], head: [o ? 0.18 : 0.06, 0, o ? 0.04 : -0.04], mouth: [o ? 0.6 : 0.05, 0, 0] })]), [1.6, {}]] },
  // Four beats, and it goes by the music
  boogie: { len: 2.2, loop: [0.2, 2.0], beats: 4, keys: [[0, {}], ...beat(5, 0.2, 0.45, (o) => [{ body: [0, 0, o ? 0.2 : -0.2], chest: [0, 0, o ? -0.16 : 0.16], head: [0.05, o ? 0.15 : -0.15, o ? -0.14 : 0.14], armL: [-0.6, 0, o ? 2.1 : 0.7], armR: [-0.6, 0, o ? -0.7 : -2.1] }, o ? 0.03 : 0]), [2.2, {}]] },
  hand: { len: 1.8, loop: [0.3, 1.5], keys: [[0, {}], [0.3, { armR: [-1.45, 0, 0.05], chest: [0.05, 0.1, 0], head: [-0.05, -0.05, 0.08] }], [1.5, { armR: [-1.45, 0, 0.05], chest: [0.05, 0.1, 0], head: [-0.05, -0.05, 0.08] }], [1.8, {}]] },
};

// --- Nogen ---------------------------------------------------------------------------------------------------------
const UNSEEN = /* glsl */ `
  uniform vec3 uSeen, uWet; // how far the paint has run: ears and tail, tummy, everything
  float seen(vec3 p, int id){
    float w = (texture2D(uNoise, p.xy * 1.7 + p.z * 1.1).r - 0.5) * 0.16;
    float ears = length(vec3(abs(p.x) - 0.20, p.y - 0.56, p.z)) + step(p.y, 0.55 + w * 0.3) * step(abs(p.x), 0.18 + w * 0.2) + step(p.y, 0.32);
    float tail = length(p - vec3(0.0, 0.26, -0.24)) + step(p.y > 0.29 && abs(p.x) < 0.055 ? -0.104 : -0.150, p.z);
    float d = uSeen.x * 0.31 - min(ears, tail) - 0.03 + w * uSeen.x * 0.5;
    d = max(d, uSeen.y * 0.235 - length((p - vec3(0.0, 0.205, 0.10)) * vec3(1.0, 1.0, 0.8)) - 0.03 + w * uSeen.y * 0.8);
    return max(d, uSeen.z * 1.0 - length(p - vec3(0.0, 0.24, 0.05)) - 0.05 + w);
  }`;
/** The one nobody sees. `paint`: [ears and tail, tummy, everything], each 0 to 1; `eyes`: 1 = two eyes in the empty air. */
export class Nogen extends Small {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.95,
      furClump: 1.5,
      furRoot: 0.56,
      seen: UNSEEN,
      face: { y: 0.432, scale: 0.1, mouthY: -0.12, mouthW: 0.4, teeth: 0.5, tongue: 1, front: 0.2, line: 0.045, blush: "#ff7a9c", blushAmount: 0 },
      gait: { walk: 1.3, run: 3.4 },
      way: { step: 0.24, lift: 0.075, hop: 0, hopRun: 1, height: 0.15 },
      ...opts,
      name: "nogen",
      headHeight: 0.5,
      radius: 0.3,
    });
    const u = this.puppet.u;
    this.u = u.uSeen = { value: new THREE.Vector3(1, 1, 1) };
    u.uWet = { value: new THREE.Color("#fff6b0").multiplyScalar(1.3) };
    this.paint = [1, 1, 1];
    this.eyes = 1;
    this.wishes({ shy: 8 });
    this.habits = ["think", "scratch"];
    const soft = (n, tip, k, c, max) => this.jiggle(n, { tip, k, c, max });
    for (const [s, x] of [["L", 1], ["R", -1]]) soft(`ear${s}`, [x * 0.14, 0.05, 0], 150, 7, 0.5), soft(`ear2${s}`, [x * 0.03, -0.12, 0], 90, 5, 0.9), soft(`ear3${s}`, [0, -0.11, 0.01], 80, 4.5, 0.9);
    soft("tail1", [0, -0.01, -0.16], 170, 8, 0.4);
    soft("tail2", [0, 0.2, -0.02], 120, 6, 0.5);
    soft("tail3", [0, 0.06, 0.08], 120, 6, 0.6);
  }
  /** Gone from one moment to the next, or there again. */
  vanish(on = true, now = false) {
    this.paint = on ? [0, 0, 0] : [1, 1, 1];
    this.eyes = on ? 0 : 1;
    if (now) this.u.value.setScalar(on ? 0 : 1), (this.puppet.eyeSize = on ? 0 : 1);
    return this;
  }
  more(dt, v, { breath }) {
    const { j, s, t } = this,
      q = this.u.value;
    q.x = damp(q.x, this.paint[0], 7, dt);
    q.y = damp(q.y, this.paint[1], 7, dt);
    q.z = damp(q.z, this.paint[2], 5, dt);
    this.puppet.eyeSize = damp(this.puppet.eyeSize, this.eyes, 16, dt);
    if (this.puppet.eyeSize < 0.02 && !this.eyes) this.puppet.eyeSize = 0;
    // Shy: he looks out from behind his own ears
    for (const [k, sg] of [["L", 1], ["R", -1]]) {
      j[`ear${k}`].rotation.x += -0.5 * s.shy;
      j[`ear${k}`].rotation.y += -sg * 0.7 * s.shy;
      j[`ear2${k}`].rotation.y += -sg * 0.5 * s.shy;
      j[`arm${k}`].rotation.x += -1.35 * s.shy;
      j[`arm${k}`].rotation.y += -sg * 0.5 * s.shy;
    }
    j.head.rotation.x += 0.2 * s.shy;
    j.tail1.rotation.y += Math.sin(t * 2.2) * 0.14 + Math.sin(this.phase) * 0.2 * this.move;
    j.tail2.rotation.x += breath * 0.04;
  }
}
Nogen.prototype.moves = {
  ...Small.prototype.moves,
  scratch: { len: 1.8, keys: [[0, {}], ...beat(7, 0.3, 0.16, (o) => [{ armR: [-1.9, 0.3, o ? -0.5 : -0.7], head: [0.1, 0, -0.22], lids: [0.5, 0, 0] }]), [1.8, {}]] },
};

// --- Bette ------------------------------------------------------------------------------------------------------------
/** As tall as a carrot, and used to giving orders. `cross`: arms at her sides, brows down. */
export class Bette extends Small {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.95,
      furClump: 1.5,
      furRoot: 0.56,
      face: { y: 0.306, scale: 0.098, mouthY: -0.1, mouthW: 0.44, teeth: 0.7, tongue: 1, front: 0.2, line: 0.045, blush: "#ff5d86", blushAmount: 0 },
      gait: { walk: 1.0, run: 2.6 },
      way: { step: 0.17, lift: 0.06, waddle: 0.2, bob: 0.03, arms: 0.9 },
      ...opts,
      name: "bette",
      headHeight: 0.42,
      radius: 0.26,
    });
    this.wishes({ cross: 9 });
    this.cross = 0.6;
    this.habits = ["stamp", "crown"];
    const soft = (n, tip, k, c, max) => this.jiggle(n, { tip, k, c, max });
    soft("cape1", [0, -0.1, -0.05], 90, 6, 0.5);
    soft("cape2", [0, -0.1, -0.02], 80, 5, 0.6);
    soft("crown", [0, 0.1, 0], 260, 7, 0.22);
    soft("flag", [-0.1, 0, 0], 120, 5, 0.4);
  }
  more(dt, v, { p, k, side, breath }) {
    const { j, s, t } = this,
      idle = s.cross * (1 - this.busyness(dt)) * (1 - this.air);
    for (const [n, sg] of [["L", 1], ["R", -1]]) {
      j[`brow${n}`].rotation.z += -sg * 0.42 * s.cross;
      j[`brow${n}`].position.y += -0.012 * s.cross + breath * 0.001;
    }
    // One hand on her hip, and the sceptre straight up
    j.armL.rotation.x += 0.5 * idle;
    j.armL.rotation.z += 0.55 * idle;
    j.handL.rotation.z += -1.5 * idle;
    j.armR.rotation.x += -0.35 * idle;
    j.head.rotation.x += -0.12 * s.cross; // everybody else is taller
    j.cape1.rotation.y += side * 0.12 * k;
    j.flag.rotation.y += Math.sin(t * 5.2) * 0.16 + Math.sin(p) * 0.2 * k;
  }
  /** 1 while a gesture plays, so that the hands are free for it. */
  busyness(dt) {
    return (this.hands = damp(this.hands ?? 0, this.busy ? 1 : 0, 10, dt));
  }
}
Bette.prototype.moves = {
  ...Small.prototype.moves,
  stamp: { len: 1.5, keys: [[0, {}], ...beat(6, 0.2, 0.2, (o) => [{ footR: [o ? -0.5 : 0, 0, 0], body: [0.05, 0, o ? 0.1 : 0], head: [0.1, 0, 0], armR: [o ? -0.9 : -0.4, 0, 0] }, o ? 0.02 : 0]), [1.5, {}]] },
  crown: { len: 1.8, keys: [[0, {}], [0.35, both({ armL: [-0.4, 0, 2.5], head: [0.1, 0, 0] })], [0.7, both({ armL: [-0.4, 0, 2.45], head: [0.12, 0, 0.1], crown: [0, 0.4, 0] })], [1.2, both({ armL: [-0.4, 0, 2.5], head: [0.05, 0, -0.06], crown: [0, -0.3, 0] })], [1.8, {}]] },
  command: { len: 1.6, loop: [0.3, 1.2], keys: [[0, {}], [0.25, { armR: [-2.3, 0, -0.2], body: [-0.05, 0, 0], head: [-0.16, 0, 0] }], [1.2, { armR: [-2.4, 0, -0.1], body: [-0.05, 0, 0], head: [-0.2, 0, 0] }], [1.6, {}]] },
};

// --- Tik --------------------------------------------------------------------------------------------------------------
/** Lets the time go, and holds on to it. `rate`: how fast his clock runs (0 = everything stands still). */
export class Tik extends Small {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.95,
      furClump: 1.4,
      furRoot: 0.56,
      face: { y: 0.45, scale: 0.098, mouthY: -0.12, mouthW: 0.36, teeth: 0.4, tongue: 1, front: 0.2, line: 0.045, blush: "#e88a5a", blushAmount: 0 },
      gait: { walk: 1.2, run: 3.2 },
      way: { step: 0.26, lift: 0.05, waddle: 0.17, bob: 0.02, arms: 0.45 },
      lids: 0.8,
      ...opts,
      name: "tik",
      headHeight: 0.56,
      radius: 0.32,
    });
    this.rate = 1;
    this.clock = 1.7; // where the hands stand, in hours
    this.swing = 0;
    this.wind = 0;
    this.j.key.scale.setScalar(1.7); // one must be able to see it from behind
    this.habits = ["listen", "wind"];
  }
  more(dt, v, { breath }) {
    const { j } = this,
      old = this.swing;
    // The pendulum has its own second hand: the tail goes tick, the hands go tock
    this.swing += dt * Math.PI * this.rate;
    if (Math.floor(this.swing / Math.PI) !== Math.floor(old / Math.PI)) this.onTick?.(Math.floor(this.swing / Math.PI) % 2);
    this.clock += dt * this.rate * 0.12;
    const s = Math.sin(this.swing),
      hard = Math.sign(s) * Math.abs(s) ** 0.75;
    j.tail1.rotation.z += hard * 0.62;
    j.tail2.rotation.z += hard * 0.1;
    j.hour.rotation.z = -(this.clock % 12) * (TAU / 12);
    j.minute.rotation.z = -(this.clock % 1) * TAU;
    this.wind = damp(this.wind, 0, 1.2, dt);
    j.key.rotation.z += this.t * 0.35 * this.rate + this.wind * 9;
    j.hammer.rotation.z += this.ringing ? Math.sin(this.t * 60) * 0.5 : hard * 0.06;
    for (const [n, sg] of [["L", 1], ["R", -1]]) {
      j[`bell${n}`].rotation.z += (this.ringing ? Math.sin(this.t * 47 + sg) * 0.09 : 0) - sg * breath * 0.01;
      j[`stache${n}`].rotation.z += sg * (breath * 0.05 + (this.mood === "joy" ? 0.16 : 0));
    }
  }
}
Tik.prototype.moves = {
  ...Small.prototype.moves,
  // A hand to where the ear would be, if there were no bell
  listen: { len: 2.6, keys: [[0, {}], [0.45, { armR: [-1.5, 0, -1.55], head: [0.04, -0.12, -0.18], lids: [0.6, 0, 0] }], [2.0, { armR: [-1.5, 0, -1.6], head: [0.04, -0.12, -0.2], lids: [0.6, 0, 0] }], [2.6, {}]] },
  wind: { len: 2.2, keys: [[0, {}], ...beat(6, 0.35, 0.26, (o) => [{ armL: [0.9, 0, 0.7], armR: [0.9, 0, -0.7], chest: [0.05, o ? 0.12 : -0.12, 0], lids: [0.4, 0, 0] }]), [2.2, {}]] },
  stop: { len: 1.6, loop: [0.2, 1.3], keys: [[0, {}], [0.16, both({ armL: [-1.5, 0, 0.35], handL: [-0.9, 0, 0], body: [-0.06, 0, 0], head: [-0.05, 0, 0] })], [1.3, both({ armL: [-1.5, 0, 0.35], handL: [-0.9, 0, 0], body: [-0.06, 0, 0], head: [-0.05, 0, 0] })], [1.6, {}]] },
  // Hands before his eyes, counting
  hide: { len: 2.0, loop: [0.35, 1.6], keys: [[0, {}], [0.35, both({ armL: [-1.95, -0.55, 0.35], head: [0.14, 0, 0], lids: [0.95, 0, 0] })], [1.6, both({ armL: [-1.95, -0.55, 0.35], head: [0.14, 0, 0], lids: [0.95, 0, 0] })], [2.0, {}]] },
};

// --- Magne ----------------------------------------------------------------------------------------------------------------
/** A head taller than the children, and sorry about it. He walks as if there were something breakable under every step. */
export class Magne extends Small {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.9,
      furClump: 1.6,
      furRoot: 0.56,
      face: { y: 0.712, scale: 0.142, mouthY: -0.1, mouthW: 0.4, teeth: 0.55, tongue: 1, front: 0.3, line: 0.045, blush: "#ff6a4a", blushAmount: 0 },
      gait: { walk: 1.1, run: 3.0 },
      way: { step: 0.42, lift: 0.075, waddle: 0.15, bob: 0.03, arms: 0.5 },
      lids: 0.8,
      ...opts,
      name: "magne",
      headHeight: 0.86,
      radius: 0.46,
    });
    this.hum = 0; // 1 = everything of iron is on its way
    this.wishes({ sorry: 5 });
    this.habits = ["fiddle", "sigh"];
    const soft = (n, tip, k, c, max) => this.jiggle(n, { tip, k, c, max });
    soft("tail1", [0, 0.02, -0.16], 120, 6, 0.4);
    soft("tail2", [0, 0.1, -0.02], 70, 4, 0.6);
    soft("magnet", [0, 0.2, 0], 420, 11, 0.12);
  }
  more(dt, v, { breath, side, k }) {
    const { j, s, t } = this;
    // Sad shoulders: he makes himself smaller than he is
    j.chest.rotation.x += 0.16 * s.sorry;
    j.head.rotation.x += 0.1 * s.sorry;
    for (const [n, sg] of [["L", 1], ["R", -1]]) {
      j[`arm${n}`].rotation.x += -0.55 * s.sorry;
      j[`arm${n}`].rotation.y += -sg * 0.5 * s.sorry;
      j[`brow${n}`].rotation.z += sg * (-0.3 * s.sorry + (this.mood === "joy" || this.mood === "love" ? 0.22 : 0));
      j[`brow${n}`].position.y += breath * 0.002;
    }
    j.tail1.rotation.y += Math.sin(t * 1.7) * 0.2 + side * 0.2 * k;
    j.magnet.rotation.z += Math.sin(t * 43) * 0.012 * this.hum;
    j.body.rotation.z += Math.sin(t * 31) * 0.006 * this.hum;
  }
}
Magne.prototype.moves = {
  ...Small.prototype.moves,
  // One finger against the other
  fiddle: { len: 2.6, keys: [[0, {}], ...beat(8, 0.35, 0.24, (o) => [both({ armL: [-1.15, -0.72, 0.1], handL: [0, 0, o ? 0.25 : -0.1], head: [0.12, o ? 0.03 : -0.03, 0.05] })]), [2.6, {}]] },
  sigh: { len: 2.8, keys: [[0, {}], [0.9, both({ armL: [-0.1, 0, 0.32], chest: [-0.1, 0, 0], head: [-0.16, 0, 0] })], [1.7, both({ armL: [-0.1, 0, -0.06], chest: [0.12, 0, 0], head: [0.2, 0, 0], lids: [0.5, 0, 0] })], [2.8, {}]] },
  // Something has hit him from the side
  clank: { len: 0.7, keys: [[0, {}], [0.07, { body: [0, 0, 0.12], head: [0, 0, 0.2], lids: [0.9, 0, 0] }], [0.25, { body: [0, 0, -0.05], head: [0, 0, -0.08] }], [0.7, {}]] },
};

// --- Hulda ------------------------------------------------------------------------------------------------------------
/** She has lost everything through the hole in her pocket. `has`: welly, lamp, bamse (0 or 1), and `sewn`: how many stitches there are. */
export class Hulda extends Small {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.95,
      furClump: 1.4,
      furRoot: 0.56,
      face: { y: 0.404, scale: 0.09, mouthY: -0.12, mouthW: 0.46, teeth: 0.6, tongue: 1, front: 0.2, line: 0.045, blush: "#e87aa4", blushAmount: 0 },
      gait: { walk: 1.1, run: 3.2 },
      way: { step: 0.21, lift: 0.06, waddle: 0.2, bob: 0.026, arms: 0.6 },
      lids: 0.9,
      ...opts,
      name: "hulda",
      headHeight: 0.64,
      radius: 0.32,
    });
    this.has = { welly: 0, lamp: 0, bamse: 0, sewn: 0 };
    this.pop = {};
    this.sniff = 0;
    this.slip = 0; // how far the glasses have slid down
    this.habits = ["rummage", "specs", "sniffs"];
    const soft = (n, tip, k, c, max) => this.jiggle(n, { tip, k, c, max });
    soft("snout2", [0, 0, 0.1], 190, 7, 0.35);
    soft("brim", [0, -0.02, -0.12], 150, 6, 0.4);
    soft("hem", [0, -0.09, 0], 120, 6, 0.28);
    soft("bamse", [0, 0.08, 0], 130, 6, 0.4);
    this.equip();
  }
  /** Everything she owns is back (or not yet). */
  equip(all = false, now = true) {
    if (all) Object.assign(this.has, { welly: 1, lamp: 1, bamse: 1, sewn: 3 });
    if (now) for (const k of ["welly", "lamp", "bamse", "stitch0", "stitch1", "stitch2"]) this.pop[k] = null;
    return this;
  }
  more(dt, v, { k, breath }) {
    const { j, t } = this,
      put = (n, on) => {
        const s = (this.pop[n] ??= new Spring(on, 260, 14));
        s.step(dt, on);
        j[n].scale.setScalar(Math.max(0.001, s.x));
      };
    put("welly", this.has.welly);
    put("lamp", this.has.lamp);
    put("bamse", this.has.bamse);
    for (let i = 0; i < 3; i++) put(`stitch${i}`, this.has.sewn > i ? 1 : 0);
    put("hole", this.has.sewn >= 3 ? 0.3 : 1);
    // A nose that is never quite still, and glasses that follow it down
    const n = this.sniff + 0.25 * smooth(0.55, 0.9, Math.sin(t * 0.9 + 1));
    j.snout.rotation.x += Math.sin(t * 17) * 0.05 * n + breath * 0.015;
    j.snout.rotation.y += Math.sin(t * 11.3) * 0.05 * n;
    j.snout2.rotation.x += Math.sin(t * 23) * 0.1 * n;
    this.slip = this.gestures?.specs ? this.slip : Math.min(1, this.slip + dt * (0.03 + 0.06 * k));
    j.glasses.position.y -= 0.018 * this.slip;
    j.glasses.position.z += 0.016 * this.slip;
    j.glasses.rotation.x += 0.12 * this.slip;
    // Heavy hands
    for (const [n, sg] of [["L", 1], ["R", -1]]) j[`hand${n}`].rotation.z += -sg * 0.1 * (1 - this.move);
  }
}
Hulda.prototype.moves = {
  ...Small.prototype.moves,
  // Up to the elbow in her pocket
  rummage: { len: 2.6, loop: [0.4, 2.0], keys: [[0, {}], [0.35, { armR: [-0.75, 0.75, 0.1], handR: [0, 0, -0.6], head: [0.34, -0.08, 0], chest: [0.14, 0, 0] }], ...beat(9, 0.4, 0.18, (o) => [{ armR: [o ? -0.95 : -0.6, 0.8, o ? 0.2 : 0], handR: [0, 0, o ? -0.9 : -0.4], head: [0.36, o ? -0.1 : 0.02, 0], chest: [0.15, o ? 0.05 : -0.03, 0] }]), [2.6, {}]] },
  // Up with the glasses
  specs: { len: 1.5, keys: [[0, {}], [0.35, { armR: [-2.0, 0.45, 0.1], head: [0.1, 0, 0] }], [0.55, { armR: [-2.25, 0.45, 0.1], head: [-0.12, 0, 0], glasses: [-0.1, 0, 0] }], [0.9, { armR: [-2.2, 0.45, 0.1], head: [-0.08, 0, 0] }], [1.5, {}]] },
  sniffs: { len: 1.8, keys: [[0, {}], ...beat(6, 0.25, 0.22, (o) => [{ head: [o ? -0.22 : -0.1, o ? 0.12 : -0.08, 0], snout: [o ? -0.25 : -0.05, 0, 0] }]), [1.8, {}]] },
  // One hand after the other, and the earth flies
  dig: { len: 1.6, loop: [0.2, 1.4], keys: [[0, {}], ...beat(9, 0.2, 0.15, (o) => [{ body: [0.42, 0, 0], head: [0.1, 0, 0], armL: [o ? -1.9 : -0.6, 0, 0.15], armR: [o ? -0.6 : -1.9, 0, -0.15] }]), [1.6, {}]] },
  // A hole, thrown like a plate
  fling: { len: 1.3, keys: [[0, {}], [0.4, { chest: [0, 0.75, 0], armR: [-1.2, 1.15, 0], head: [0, -0.5, 0] }], [0.58, { chest: [0, -0.55, 0], armR: [-1.45, -0.5, 0], head: [0.05, 0.35, 0] }], [0.9, { chest: [0, -0.4, 0], armR: [-1.3, -0.4, 0], head: [0.05, 0.3, 0] }], [1.3, {}]] },
};

// --- Også -------------------------------------------------------------------------------------------------------------
/** White like the inside of a shell: which colours one sees depends on from where. And what is dipped goes through them all. */
const OPAL = (y0, l) => /* glsl */ `
  const vec3 BOW[8] = vec3[8](vec3(1.0, 0.07, 0.10), vec3(1.0, 0.27, 0.03), vec3(1.0, 0.66, 0.05), vec3(0.16, 0.66, 0.09), vec3(0.02, 0.60, 0.58), vec3(0.06, 0.27, 1.0), vec3(0.36, 0.09, 0.98), vec3(1.0, 0.12, 0.52));
  vec3 bow(float h){ float x = fract(h) * 8.0; int i = int(x); return mix(BOW[i], BOW[(i + 1) & 7], smoothstep(0.28, 0.72, fract(x))); }
  vec3 pattern(vec3 a, vec3 b, vec3 n, int id){
    if (id == 15) return bow(0.02 - (b.y - ${y0.toFixed(3)}) / ${l.toFixed(3)} * 0.92 + uTime * 0.03);
    float w = smoothstep(0.22, 0.60, min(a.r, min(a.g, a.b))), f = 1.0 - sat(dot(gN, gV));
    vec3 c = bow(f * 1.15 + b.y * 0.8 + b.x * 0.45 + 0.05 * sin(uTime * 0.7));
    return mix(a, a * (0.40 + 0.92 * c), w * (0.26 + 0.7 * f));
  }`;
const X = new THREE.Vector3(1, 0, 0),
  tq = new THREE.Quaternion(),
  te = new THREE.Euler(),
  // How much each of the seven pieces is bent: like a question mark, hanging, and round the whole of oneself
  CURL = { up: [-1.95, 0.5, 0.55, 0.4, 0.45, 0.62, 0.7], down: [-2.72, -0.06, 0.08, 0.14, 0.2, 0.3, 0.4], hide: [0, 0.8, 0.8, 0.68, 0.74, 0.6, 0.4] };
/** A tail that shows what somebody feels, whether they want it or not. `up`: 1 = a question mark; `hide`: 1 = one is behind it; `wag`: how glad it is. */
class Tail {
  constructor(j) {
    this.j = Array.from({ length: 7 }, (_, i) => j[`tail${i}`]);
    Object.assign(this, { up: 1, hide: 0, wag: 0.4, u: 1, h: 0, w: 0.4, t: Math.random() * 9 });
    this.swing = this.j.map((_, i) => new Spring(0, 130 - i * 10, 7));
  }
  step(dt, turn = 0) {
    this.u = damp(this.u, this.up, 7, dt);
    this.h = damp(this.h, this.hide, 6, dt);
    this.w = damp(this.w, this.wag, 6, dt);
    this.t += dt * (3.2 + 9 * this.w);
    const { u, h, w, t } = this;
    this.j.forEach((o, i) => {
      const s = this.swing[i],
        x = lerp(lerp(CURL.down[i], CURL.up[i], u), CURL.hide[i], i ? h : 0),
        side = (0.05 + 0.2 * w) * Math.sin(t - i * 0.62) * (i ? 0.7 + i * 0.09 : 0.6) * (1 - 0.7 * h);
      s.step(dt, clamp(-turn * 0.05, -0.3, 0.3));
      if (i === 0) {
        o.quaternion.setFromAxisAngle(X, x);
        if (h > 0.001) o.quaternion.slerp(tq.setFromEuler(te.set(-0.46, 0.4, -1.4)), h);
        o.rotateZ(side + s.x);
      } else o.rotation.set(x + 0.03 * Math.sin(t * 0.4 + i), 0, side + s.x);
    });
  }
}
const tailed = (data) => ({ pattern: OPAL(data.meta.tail[0], data.meta.tail[2]), furDense: 0.95, furClump: 1.4, furRoot: 0.62 });
/** Only the tail, on somebody it does not belong to. `show`: 0 = put away, 1 = there it is. */
export class Hale {
  constructor(data, opts = {}) {
    this.puppet = new Puppet(data, { ...opts, ...tailed(data), name: "hale" });
    this.puppet.root.matrixAutoUpdate = false;
    this.tail = new Tail(this.puppet.j);
    this.root = data.meta.tail;
    this.size = 1;
    this.show = 1;
    this.k = new Spring(1, 190, 13);
  }
  /** On this actor, at this joint. */
  on(host, { joint = "hips", at = [0, -0.02, -0.095], size = 1.12 } = {}) {
    this.off();
    Object.assign(this, { host, joint, at, size });
    host.puppet.group.add(this.puppet.group);
    host.puppet.worn.add(this);
    this.k.x = this.show;
    return this;
  }
  off() {
    this.host?.puppet.worn.delete(this);
    this.puppet.remove();
    this.host = null;
  }
  follow(dt) {
    const { host, at, puppet: p } = this,
      k = Math.max(0, this.k.step(dt, this.show));
    p.group.visible = k > 0.03;
    if (!p.group.visible) return;
    this.tail.step(dt, host.turnRate);
    hM.compose(hP.set(...at), hQ.identity(), hS.setScalar(this.size * k)).multiply(hN.makeTranslation(0, -this.root[0], -this.root[1]));
    p.root.matrix.multiplyMatrices(host.j[this.joint].matrixWorld, hM);
    p.u.uFurLen.value = (this.fur ??= p.u.uFurLen.value) * this.size * k * host.scaleNow;
    p.update(dt);
  }
}
const hM = new THREE.Matrix4(),
  hN = new THREE.Matrix4(),
  hP = new THREE.Vector3(),
  hQ = new THREE.Quaternion(),
  hS = new THREE.Vector3();
/** What it looks like when it is only itself. `shy` 0..1: it holds the tail in front of its face. */
export class Ogsaa extends Small {
  constructor(data, opts = {}) {
    super(data, {
      ...tailed(data),
      face: { y: 0.422, scale: 0.092, mouthY: -0.1, mouthW: 0.42, teeth: 0.5, tongue: 1, front: 0.2, line: 0.045, blush: "#ff8fb0", blushAmount: 0 },
      gait: { walk: 1.2, run: 3.4 },
      way: { step: 0.24, lift: 0.07, waddle: 0.1, bob: 0.03, arms: 0.8, hop: 0.35, hopRun: 0.8, height: 0.12 },
      ...opts,
      name: "ogsaa",
      headHeight: 0.62,
      radius: 0.3,
    });
    this.shy = 0;
    this.tail = new Tail(this.j);
    const [, z] = data.meta.tail,
      r = this.j.tail0.userData.rest;
    r.z = -0.098;
    void z;
    this.habits = ["ears", "look"];
    for (const s of ["L", "R"]) this.jiggle(`ear${s}`, { tip: [s === "L" ? 0.05 : -0.05, 0.11, 0], k: 190, c: 8, max: 0.4 }).jiggle(`tip${s}`, { tip: [0, 0.07, 0], k: 120, c: 6, max: 0.5 });
    this.jiggle("tuft", { tip: [0.03, 0.08, 0], k: 150, c: 6, max: 0.5 });
  }
  /** Nothing to be seen of it: only what hangs on it, and that is a tail. */
  set bare(v) {
    const p = this.puppet;
    for (const k in p.meshes) for (const o of p.meshes[k]) o.visible = !v;
    for (const e of p.eyes) e.visible = !v;
  }
  more(dt, v, { breath }) {
    const { j, t } = this,
      s = this.tail,
      { mood } = this;
    s.hide = this.shy;
    s.up = mood === "sad" || mood === "scared" ? 0.25 : 1;
    s.wag = this.shy > 0.5 ? 0.05 : { joy: 1, love: 0.7, happy: 0.5, proud: 0.7, surprised: 0.2 }[mood] ?? 0.25;
    s.step(dt, this.turnRate);
    j.tail0.scale.setScalar(lerp(1.32, 1.5, s.h)); // bigger than the rest of it
    // Ears that listen to somebody else all the time
    const low = mood === "sad" || mood === "scared" ? 1 : this.shy * 0.6;
    this.low = damp(this.low ?? 0, low, 6, dt);
    for (const [n, sg, q] of [["L", 1, 0], ["R", -1, 1.7]]) {
      const tw = Math.max(0, Math.sin(t * 0.9 + q * 3) - 0.86) * 2.4 * Math.sin(t * 24);
      j[`ear${n}`].rotation.z += sg * (-0.62 * this.low + 0.05 * breath + tw * 0.12);
      j[`ear${n}`].rotation.x += -0.3 * this.low + 0.05 * breath + this.move * 0.25;
      j[`tip${n}`].rotation.z += -sg * 0.5 * this.low;
    }
  }
}
Ogsaa.prototype.moves = {
  ...Small.prototype.moves,
  ears: { len: 1.6, keys: [[0, {}], [0.3, { earL: [0.3, 0, -0.35], head: [0, 0.2, 0.14] }], [0.8, { earR: [0.3, 0, 0.35], head: [0, -0.2, -0.14] }], [1.6, {}]] },
  look: { len: 2.4, keys: [[0, {}], [0.5, { head: [-0.05, 0.6, 0.1], body: [0, 0.2, 0] }], [1.1, { head: [0.05, 0.6, 0.1], body: [0, 0.2, 0] }], [1.6, { head: [-0.05, -0.55, -0.1], body: [0, -0.2, 0] }], [2.4, {}]] },
};

// --- Tot, and his mother ------------------------------------------------------------------------------------------------
/** A cloud from y0 to y1. uSelf.x: 0 = grey and full of water, 1 = white, with the evening sun in its folds; .y: shines from inside. */
const CLOUD = (y0, y1, from, low = "0.86, 0.36, 0.46", glow = 0.45, high = "0.80, 0.79, 0.80") => /* glsl */ `
  vec3 pattern(vec3 a, vec3 b, vec3 n, int id){
    if (id == 3) return a;
    float w = smoothstep(0.42, 0.62, min(a.r, min(a.g, a.b))) * smoothstep(${from.toFixed(3)}, ${(from + (y1 - y0) * 0.06).toFixed(3)}, b.y); if (w < 0.01) return a;
    float h = sat((b.y - ${y0.toFixed(3)}) / ${(y1 - y0).toFixed(3)}), up = sat(n.y * 0.40 + 0.34 + 0.40 * h); if (id == 1) up = 0.60; // round the mouth it is as light as the rest of the face
    vec3 wet = mix(vec3(0.105, 0.145, 0.270), vec3(0.42, 0.51, 0.69), up);
    vec3 dry = mix(vec3(${low}), vec3(${high}), smoothstep(0.12, 0.70, up)); dry = mix(dry, vec3(0.90, 0.62, 0.44), ${glow.toFixed(2)} * smoothstep(0.30, 0.10, abs(up - 0.42)));
    // Gladness comes from above, like the sun
    float glad = smoothstep(0.0, 1.0, sat((uSelf.x * 1.4 - (1.0 - h)) / 0.4));
    return mix(a, a * mix(wet, dry, glad) * (1.0 + uSelf.y * vec3(0.55, 0.42, 0.30)), w);
  }`;
const LID = { wet: new THREE.Color("#a9b6d8"), dry: new THREE.Color("#ffe3e4") };
/** What both of them have: a mood that one can see from far away, and folds that breathe. */
const cloudy = (a, dt) => {
  const u = a.puppet.u.uSelf.value,
    g = a.s.glad;
  u.x = g;
  u.y = a.s.shine;
  for (const m of a.puppet.eyes) m.material.uniforms.uLid.value.copy(LID.wet).lerp(LID.dry, g);
  for (const q of a.folds) {
    const j = a.j[q.n],
      s = (q.s ??= new Spring(1, 90, 6)).step(dt, 1 + 0.035 * Math.sin(a.t * q.w + q.p) + 0.05 * g);
    j.scale.setScalar(s);
  }
};
/** `glad` 0..1, `rain` how hard it comes out of him, `shine` when the sun goes through him; `high`: he flies and lets his boots hang. */
export class Tot extends Small {
  constructor(data, opts = {}) {
    super(data, {
      pattern: CLOUD(0.12, 0.58, 0.02),
      furDense: 0.95,
      furClump: 1.7,
      furRoot: 0.8,
      face: { y: 0.284, scale: 0.092, mouthY: -0.1, mouthW: 0.44, teeth: 0.25, tongue: 1, front: 0.15, line: 0.045, blush: "#ff7f9c", blushAmount: 0 },
      gait: { walk: 1.2, run: 3.4 },
      way: { step: 0.2, lift: 0.06, waddle: 0.2, bob: 0.03, arms: 0.8 },
      ...opts,
      name: "tot",
      headHeight: 0.62,
      radius: 0.3,
    });
    this.wishes({ glad: 1.6, rain: 4, shine: 2, high: 5 });
    this.folds = [
      { n: "puffL", w: 1.5, p: 0 },
      { n: "puffR", w: 1.3, p: 2 },
      { n: "puffB", w: 1.1, p: 4 },
      { n: "topA", w: 1.7, p: 1 },
      { n: "topB", w: 1.4, p: 3 },
    ];
    this.gx = new Spring(0, 38, 4.2); // how the wind tips him
    this.gz = new Spring(0, 38, 4.2);
    this.habits = ["kick", "peep"];
    for (const [s, x] of [["L", 1], ["R", -1]])
      this.jiggle(`foot${s}`, { tip: [0, -0.13, 0.02], k: 46, c: 2.6, max: 0.75 })
        .jiggle(`arm${s}`, { tip: [x * 0.07, -0.05, 0.03], k: 90, c: 6, max: 0.6 })
        .jiggle(`puff${s}`, { tip: [x * 0.09, 0, 0], k: 130, c: 5, max: 0.3 });
    this.jiggle("curl0", { tip: [0.04, 0.05, 0.03], k: 90, c: 4, max: 0.5 }).jiggle("curl1", { tip: [0.05, -0.03, 0.03], k: 80, c: 3.5, max: 0.6 });
    this.jiggle("topA", { tip: [-0.01, 0.13, 0], k: 150, c: 6, max: 0.2 }).jiggle("topB", { tip: [0.02, 0.11, 0], k: 170, c: 6, max: 0.2 });
  }
  /** The wind takes hold of him: from where (x, z in the world) and how hard. */
  gust(x, z, k = 1) {
    const y = this.yaw,
      s = Math.sin(y),
      c = Math.cos(y);
    this.gx.kick((x * s + z * c) * 6 * k);
    this.gz.kick(-(x * c - z * s) * 6 * k);
    this.squash.kick(-2.4 * k);
    for (const q of this.folds) q.s?.kick((Math.random() - 0.3) * 3 * k);
    return this;
  }
  more(dt, v, { breath }) {
    const { j, t } = this,
      h = this.s.high,
      sad = 1 - this.s.glad;
    cloudy(this, dt);
    j.base.position.y += h * (Math.sin(t * 1.7) * 0.024 + 0.01);
    j.base.rotation.x += this.gx.step(dt, 0);
    j.base.rotation.z += this.gz.step(dt, 0) + h * Math.sin(t * 1.1) * 0.05;
    // In the air his legs hang; and when he cries, everything does
    for (const [s, q] of [["L", 1], ["R", -1]]) {
      const f = j[`foot${s}`];
      f.position.y -= h * 0.035;
      f.rotation.x += h * (0.16 + 0.1 * Math.sin(t * 1.9 + q));
      f.rotation.z += h * q * 0.08;
      j[`arm${s}`].rotation.z += -q * 0.25 * sad * (1 - h * 0.4) + q * h * 0.35 * this.s.glad + breath * 0.02;
    }
    j.curl0.rotation.x += sad * 0.35;
    j.curl1.rotation.z += -sad * 0.5;
    j.head.rotation.x += sad * 0.07;
  }
}
Tot.prototype.moves = {
  ...Small.prototype.moves,
  sob: { len: 2.4, loop: [0.4, 2.0], keys: [[0, {}], ...beat(8, 0.35, 0.2, (o) => [both({ armL: [-2.3, -0.75, 0.25], head: [o ? 0.24 : 0.14, 0, 0], body: [o ? 0.08 : 0.02, 0, 0], lids: [0.65, 0, 0], mouth: [o ? 0.5 : 0.2, 0, 0] }), o ? -0.015 : 0]), [2.4, {}]] },
  // One eye wiped with the back of a hand
  sniff: { len: 1.7, keys: [[0, {}], [0.35, { armR: [-2.4, 0.7, -0.2], head: [0.1, 0.1, -0.12], lids: [0.5, 0, 0] }], [0.7, { armR: [-2.4, 1.0, -0.2], head: [0.1, -0.1, 0.1], lids: [0.5, 0, 0] }], [1.1, { head: [-0.16, 0, 0] }], [1.7, {}]] },
  kick: { len: 1.9, keys: [[0, {}], ...beat(7, 0.2, 0.2, (o) => [{ footL: [o ? -0.7 : 0.5, 0, 0], footR: [o ? 0.5 : -0.7, 0, 0], body: [0, o ? 0.08 : -0.08, 0] }]), [1.9, {}]] },
  peep: { len: 2.2, keys: [[0, {}], [0.5, { head: [0.34, 0.3, 0.1], body: [0.1, 0, 0] }], [1.2, { head: [0.34, -0.3, -0.1], body: [0.1, 0, 0] }], [2.2, {}]] },
  // Like an aeroplane
  fly: { len: 1.6, loop: [0.3, 1.3], keys: [[0, {}], ...beat(4, 0.3, 0.3, (o) => [both({ armL: [-0.2, 0, o ? 1.75 : 1.45], body: [0.3, 0, o ? 0.06 : -0.06], head: [-0.25, 0, 0] })]), [1.6, {}]] },
};
/** His mother: as big as a house, and in no hurry. `lie`: she has settled, and her lap is a bed for ten. */
export class Skymor extends Monster {
  constructor(data, opts = {}) {
    super(data, {
      pattern: CLOUD(0.2, 8.6, -9, "0.40, 0.50, 0.78", 0.12, "0.60, 0.62, 0.68"), // below she is as blue as the other clouds
      furDense: 0.12,
      furClump: 1.5,
      furRoot: 0.84,
      face: { y: 4.1, scale: 1.65, mouthY: -0.1, mouthW: 0.44, teeth: 0, tongue: 1, front: 0.1, line: 0.036, blush: "#ff8fa6", blushAmount: 0.5 },
      gait: { walk: 2, run: 9 },
      ...opts,
      name: "skymor",
      headHeight: 5.6,
      radius: 5,
    });
    this.wishes({ glad: 0.7, shine: 1.2, lie: 1.5 });
    this.glad = this.s.glad = 1;
    this.lids = 0.8;
    this.puppet.furReach = 5;
    this.restless = [5, 12];
    this.habits = ["sway"];
    this.folds = ["puffL", "puffR", "sideL", "sideR", "back", "topA", "topB", "curlL", "curlR"].map((n, i) => ({ n, w: 0.55 + 0.06 * i, p: i * 1.9 }));
    this.jiggle("topA", { tip: [0, 1.6, 0], k: 26, c: 2.4, max: 0.12 }).jiggle("topB", { tip: [0, 1.4, 0], k: 30, c: 2.4, max: 0.12 });
    for (const [s, x] of [["L", 1], ["R", -1]]) this.jiggle(`arm${s}`, { tip: [x * 2, -1.2, 1.8], k: 24, c: 3, max: 0.3 });
    this.sag = new Spring(0, 40, 5); // somebody jumps in her lap
  }
  act(dt) {
    const { j, t } = this,
      b = Math.sin(t * 0.8),
      s = this.sag.step(dt, 0);
    cloudy(this, dt);
    j.body.scale.set(1 + 0.012 * b - s * 0.3, 1 - 0.016 * b + s, 1 + 0.012 * b - s * 0.3);
    j.body.position.y += 0.05 * b;
    j.chest.rotation.set(0.01 * b, this.headLook.x * 0.15, 0.012 * Math.sin(t * 0.5));
    j.head.rotation.set(this.headLook.y * 0.55 + 0.012 * b, this.headLook.x * 0.6, 0.03 * Math.sin(t * 0.43 + 1));
    j.head.position.y += 0.05 * b + s * 1.5;
    for (const [n, q] of [["L", 1], ["R", -1]]) {
      j[`arm${n}`].rotation.z += q * (0.05 * Math.sin(t * 0.7 + 1) + 0.1 * (1 - this.s.lie));
      j[`arm${n}`].rotation.x += -0.12 * (1 - this.s.lie) + 0.03 * b;
    }
  }
}
Skymor.prototype.moves = {
  sway: { len: 5, keys: [[0, {}], [1.4, { head: [0.02, 0.1, 0.07], chest: [0, 0.05, 0.02] }], [3.4, { head: [0.02, -0.1, -0.07], chest: [0, -0.05, -0.02] }], [5, {}]] },
  wave: { len: 3.6, keys: [[0, {}], [0.8, { armR: [-0.5, 0.2, -1.25], head: [0, 0, 0.08] }], ...beat(4, 1.2, 0.42, (o) => [{ armR: [-0.5, 0.2, o ? -1.5 : -1.0], handR: [0, 0, o ? -0.3 : 0.3], head: [0, 0, 0.08] }]), [3.6, {}]] },
  // Both arms round what she has in her lap
  hug: { len: 5, loop: [1.4, 3.8], keys: [[0, {}], [1.3, both({ armL: [-0.45, -0.95, 0.25], handL: [0, -0.5, 0], head: [0.2, 0, 0.06], lids: [1, 0, 0] })], [3.8, both({ armL: [-0.45, -1.0, 0.25], handL: [0, -0.5, 0], head: [0.22, 0, 0.1], lids: [1, 0, 0] })], [5, {}]] },
  open: { len: 4, loop: [1.2, 2.8], keys: [[0, {}], [1.2, both({ armL: [-0.55, 0.25, 0.35], head: [0.1, 0, 0] })], [2.8, both({ armL: [-0.55, 0.3, 0.38], head: [0.12, 0, 0] })], [4, {}]] },
  nod: { len: 2.4, keys: [[0, {}], [0.6, { head: [0.16, 0, 0], lids: [0.5, 0, 0] }], [1.3, { head: [-0.03, 0, 0] }], [2.4, {}]] },
  talk1: { len: 3.2, keys: [[0, {}], [0.9, { head: [0.06, 0.05, 0.05], armR: [-0.3, 0, -0.3] }], [2.0, { head: [-0.02, 0, -0.03], armR: [-0.15, 0, -0.15] }], [3.2, {}]] },
  talk2: { len: 3.4, keys: [[0, {}], [1.0, both({ armL: [-0.3, 0.1, 0.2], head: [0.04, -0.05, -0.05] })], [2.2, { head: [0, 0.03, 0.03] }], [3.4, {}]] },
  gasp: { len: 2.6, keys: [[0, {}], [0.5, both({ armL: [-0.6, 0, 0.7], head: [-0.1, 0, 0], mouth: [0.4, 0.3, 0] })], [1.4, both({ armL: [-0.6, 0, 0.6], head: [-0.06, 0, 0] })], [2.6, {}]] },
};

// Where Bum's hands belong, measured on the model: the shoulder, from there to the felt, and three places in front of the drum
const SHOULDER = new THREE.Vector3(0.198, 0.424, 0.03),
  REACH = new THREE.Vector3(0.166, -0.142, 0.082),
  READY = new THREE.Vector3(0.15, 0.4, 0.32),
  RAISED = new THREE.Vector3(0.2, 0.62, 0.33),
  STRUCK = new THREE.Vector3(0.07, 0.315, 0.252),
  aim = new THREE.Vector3(),
  reach = new THREE.Vector3(),
  turn = new THREE.Quaternion();
/**
 * Bum, whose tummy is a drum. He is hardly ever still: something in him always beats time, and if it is not his hands it is the
 * felt at the end of his tail.
 */
export class Bum extends Small {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.92,
      furClump: 1.6,
      furRoot: 0.58,
      face: { y: 0.55, scale: 0.104, mouthY: -0.06, mouthW: 0.42, teeth: 0.5, tongue: 1, front: 0.18, line: 0.045, blush: "#ff8f6a", blushAmount: 0.25 },
      gait: { walk: 1.1, run: 3.2 },
      way: { step: 0.32, lift: 0.075, waddle: 0.19, bob: 0.034, arms: 0.55 },
      ...opts,
      name: "bum",
      headHeight: 0.84,
      radius: 0.36,
    });
    this.wishes({ shy: 4, play: 7, tap: 5, heart: 5 });
    this.skin = new Spring(0, 900, 13); // the skin of the drum
    this.glow = 0; // the heart on the skin lights up when it beats
    this.strokes = [];
    this.tail = new Spring(0, 260, 11);
    this.habits = ["tummy", "nod"];
    for (let i = 0; i < 4; i++) this.jiggle(`crest${i}`, { tip: [0, 0.09, -0.04], k: 130 - i * 14, c: 4.2, max: 0.6 });
    for (const [n, x] of [["L", 1], ["R", -1]]) this.jiggle(`ear${n}`, { tip: [x * 0.03, 0.06, 0], k: 190, c: 7, max: 0.35 });
  }
  /** A stroke that lands in `lead` seconds. k: how hard. */
  strike(k = 1, lead = 0.12, side = null) {
    const n = side ?? (this.other = this.other === "L" ? "R" : "L");
    this.strokes.push({ n, k, t: -lead, lead });
    return this;
  }
  more(dt, v, { breath, k }) {
    const { j, s, t } = this;
    // The hands: up, down on the skin, and off it again as if it were hot
    const lift = { L: 0, R: 0 };
    for (const q of this.strokes) {
      const was = q.t;
      q.t += dt;
      if (was < 0 && q.t >= 0) {
        this.skin.kick(-1.5 * q.k);
        this.belly.kick(-1.6 * q.k);
        this.squash.kick(-0.7 * q.k);
        this.glow = 1;
        this.onStroke?.(q.k);
      }
      const u = q.t < 0 ? smooth(-q.lead, -q.lead * 0.45, q.t) * (1 - smooth(-q.lead * 0.3, 0, q.t)) : 0,
        hit = q.t < 0 ? smooth(-q.lead * 0.35, 0, q.t) : Math.exp(-q.t * 13);
      lift[q.n] += -u * (0.5 + 0.5 * q.k) + hit;
    }
    this.strokes = this.strokes.filter((q) => q.t < 0.5);
    const S = this.skin.step(dt, 0);
    j.skin.position.z += clamp(S * 0.05, -0.035, 0.03);
    j.skin.scale.setScalar(1 - clamp(S, -0.4, 0.4) * 0.03);
    const P = Math.max(s.play, this.strokes.length ? 1 : 0);
    this.ready = damp(this.ready ?? 0, P, 12, dt);
    for (const [n, sg] of [["L", 1], ["R", -1]]) {
      const a = j[`arm${n}`],
        h = j[`hand${n}`],
        q = clamp(lift[n], -1, 1),
        r = this.ready;
      a.rotation.x += -0.5 * s.shy * (1 - r);
      a.rotation.y += -sg * 0.6 * s.shy * (1 - r);
      a.rotation.z += -sg * 0.12 * s.shy;
      if (r > 0.01) {
        // The felt goes where it has to go, and the arm stretches to follow
        aim.copy(READY).lerp(q < 0 ? RAISED : STRUCK, Math.abs(q));
        aim.z += clamp(S * 0.05, -0.035, 0.03) * Math.max(0, q);
        aim.x *= sg;
        reach.set(sg * SHOULDER.x, SHOULDER.y, SHOULDER.z);
        aim.sub(reach);
        reach.set(sg * REACH.x, REACH.y, REACH.z);
        const far = aim.length() / reach.length();
        turn.setFromUnitVectors(reach.normalize(), aim.normalize());
        a.quaternion.slerp(turn, r);
        h.position.multiplyScalar(lerp(1, far, r));
      }
      j[`brow${n}`].rotation.z += sg * (-0.3 * s.shy + (this.mood === "joy" || this.mood === "love" ? 0.2 : 0));
      j[`ear${n}`].rotation.z += -sg * 0.35 * s.shy;
    }
    j.head.rotation.x += 0.16 * s.shy - this.skin.x * 0.06;
    this.glow = Math.max(0, this.glow - dt * 2.6);
    const seen = s.heart * (0.72 + 0.34 * this.glow * this.glow);
    j.heart.scale.setScalar(Math.max(0.001, seen));
    j.heart.position.z -= seen < 0.3 ? 0.03 : 0; // behind the skin nobody can see it
    // The tail keeps time when he believes that nobody can hear it
    this.tail.step(dt, 0);
    const beat = Math.max(0, Math.sin(t * 5.2)) ** 6 * s.tap;
    j.tail1.rotation.x += -0.1 + breath * 0.04 + this.tail.x * 0.4 + 0.75 * s.tap - beat * 0.55;
    j.tail1.rotation.y += Math.sin(t * 2.1) * 0.16 * (1 - s.tap) + Math.sin(this.phase) * 0.25 * k;
    j.tail2.rotation.x += Math.sin(t * 2.6) * 0.08 + 0.25 * s.tap - beat * 0.3;
    j.tail3.rotation.x += Math.sin(t * 2.6 - 0.8) * 0.12 + 0.2 * s.tap - beat * 0.35;
  }
}
Bum.prototype.moves = {
  ...Small.prototype.moves,
  // Looks down at his tummy and strokes it with one hand
  tummy: { len: 2.4, keys: [[0, {}], [0.4, { head: [0.34, 0.06, 0], armR: [-0.75, 0.7, 0.05] }], ...beat(4, 0.6, 0.34, (o) => [{ head: [0.36, 0.06, 0.05], armR: [-0.8, o ? 0.85 : 0.6, o ? 0.05 : -0.1] }]), [2.4, {}]] },
};

const add = (id, make, fur = true) => (CAST[id] = { file: id, make, fur });
add("nogen", (d, o) => new Nogen(d, o));
add("bette", (d, o) => new Bette(d, o));
add("tik", (d, o) => new Tik(d, o));
add("magne", (d, o) => new Magne(d, o));
add("hulda", (d, o) => new Hulda(d, o));
add("ogsaa", (d, o) => new Ogsaa(d, o));
add("hale", (d, o) => new Hale(d, o));
add("tot", (d, o) => new Tot(d, o));
add("skymor", (d, o) => new Skymor(d, o));
add("bum", (d, o) => new Bum(d, o));
void mirror;
