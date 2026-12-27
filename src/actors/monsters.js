// The monsters (and the giant). Each one is a class with its own way of standing, walking and
// being silly. Game code sets plain 0..1 properties (hide, puff, fly ...) and the body eases
// towards them; everything else (feel, gesture, lookAt, place, talk) works as for everybody.
import * as THREE from "three";
import { Actor } from "./actor.js";
import { G, shader } from "../render/globals.js";
import { clamp, damp, lerp, smooth, wrapAngle, Spring, TAU, ease } from "../core/math.js";

const V = THREE.Vector3;
const HALF = Math.PI / 2;

/** What all monsters share: wishes that are eased, sleepy lids, their own gestures. */
export class Monster extends Actor {
  constructor(data, opts) {
    super(data, opts);
    this.name = opts.name;
    this.radius = opts.radius ?? 0.4;
    this.headHeight = opts.headHeight ?? 0.7;
    this.s = {}; // eased versions of the wishes
    this.move = 0;
    this.run = 0;
    this.air = 0;
    this.lids = opts.lids ?? 1; // how far the eyes open: below 1 is sleepy
    if (opts.face?.skew) this.puppet.u.uMouth2.value.z = opts.face.skew;
  }
  /** Declare 0..1 wishes: { name: rate } or { name: [stiffness, damping] } for a springy one. */
  wishes(list) {
    this.wish = list;
    for (const k in list) {
      this[k] = 0;
      this.s[k] = 0;
      if (Array.isArray(list[k])) (this.springs ||= {})[k] = new Spring(0, ...list[k]);
    }
  }
  gesture(name, o = {}) {
    const g = this.moves?.[name];
    if (!g) return super.gesture(name, o);
    const { speed = 1, hold = false, weight = 1 } = o;
    if (hold && this.active.some((a) => a.name === name && !a.out)) return this;
    for (const a of this.active) a.out = true;
    this.active.push({ name, g, t: 0, w: 0, speed, hold, weight, out: false });
    return this;
  }
  /** Do something a moment later, in the monster's own time. */
  soon(seconds, fn) {
    (this.timers ||= []).push([seconds, fn]);
    return this;
  }
  animate(dt) {
    this.rest();
    if (this.timers?.length) {
      const due = this.timers.filter((k) => (k[0] -= dt) <= 0);
      this.timers = this.timers.filter((k) => k[0] > 0);
      for (const k of due) k[1]();
    }
    for (const k in this.wish) {
      const s = this.springs?.[k],
        goal = clamp(+this[k], this.low?.[k] ?? 0, 1);
      if (Math.abs(goal - (this.was?.[k] ?? 0)) > 0.4) {
        this.turned?.(k, goal);
        (this.was ||= {})[k] = goal;
      }
      this.s[k] = s ? s.step(dt, goal) : damp(this.s[k], goal, this.wish[k], dt);
    }
    const v = this.speed / this.size,
      g = this.opts.gait ?? {};
    this.move = damp(this.move, smooth(0.05, 0.55, v), 11, dt);
    this.run = damp(this.run, smooth(g.walk ?? 1.6, g.run ?? 4, v), 8, dt);
    this.air = damp(this.air, this.grounded ? 0 : 1, 13, dt);
    this.daydream(dt);
    this.act(dt, v);
    this.addPose();
    this.finish?.(dt, v);
  }
  update(dt) {
    super.update(dt);
    this.after(Math.min(dt, 0.1));
  }
  /** Runs when joints and face are final: eyelids and other uniforms. */
  after() {
    const P = this.pose,
      u = this.puppet.u,
      shut = 1 - (P.lids?.[0] ?? 0);
    for (const m of this.puppet.eyes) {
      const k = m.material.uniforms;
      k.uEye.value.z *= this.lids * shut;
      k.uEye.value.w -= (this.droop ?? 0) * Math.sign(m.userData.e.pos[0]);
      k.uGaze.value.w += this.cheek ?? 0;
    }
    // Gestures may also open the mouth and close the eyes: keys "mouth", "lids"
    if (P.mouth) u.uMouth.value.x = Math.max(u.uMouth.value.x, P.mouth[0]);
    if (P.mouth) u.uMouth.value.y *= 1 - P.mouth[1];
  }
  /** Little things they do when nobody asks them for anything. */
  daydream(dt) {
    if (Actor.onStage) {
      if (this.dream) for (const a of this.active) if (a.name === this.dream) a.out = true;
      this.dream = null;
    }
    if (!this.habits || Actor.onStage || this.move > 0.1 || this.busy || this.puppet.talk > 0.02 || !this.grounded) return (this.bored = 0);
    this.bored = (this.bored ?? 0) + dt;
    const [a, b] = this.restless ?? [4, 11];
    if (this.bored < (this.patience ??= lerp(a, b, Math.random()))) return;
    this.patience = null;
    this.gesture((this.dream = this.habits[Math.floor(Math.random() * this.habits.length)]));
  }
  /** How strongly a gesture is playing right now. */
  playing(name) {
    let w = 0;
    for (const a of this.active) if (a.name === name) w = Math.max(w, a.w * smooth(0, 0.25, a.t) * smooth(a.g.len, a.g.len - 0.35, a.t));
    return w;
  }
  /**
   * Put the wrist somewhere: `at` in the space of the arm's parent, `turn` = how the hand is
   * turned there (a quaternion), `pole` = where the elbow points.
   */
  reach(side, at, turn, pole) {
    const arm = this.j["arm" + side],
      fore = this.j["fore" + side],
      hand = this.j["hand" + side],
      a = iA.copy(fore.userData.bind).sub(arm.userData.bind),
      b = iB.copy(hand.userData.bind).sub(fore.userData.bind),
      la = a.length(),
      lb = b.length(),
      u = iC.copy(at).sub(arm.position),
      d = clamp(u.length(), Math.abs(la - lb) * 1.02 + 1e-4, (la + lb) * 0.998);
    u.normalize();
    const x = (la * la - lb * lb + d * d) / (2 * d),
      e = iD.copy(pole).addScaledVector(u, -pole.dot(u)).normalize().multiplyScalar(Math.sqrt(Math.max(0, la * la - x * x))).addScaledVector(u, x);
    const w = u.multiplyScalar(d).sub(e).divideScalar(lb);
    arm.quaternion.setFromUnitVectors(a.divideScalar(la), e.divideScalar(la));
    fore.quaternion.setFromUnitVectors(b.divideScalar(lb), w.applyQuaternion(iQ.copy(arm.quaternion).invert()));
    hand.quaternion.copy(iQ.copy(arm.quaternion).multiply(fore.quaternion).invert()).multiply(turn);
  }
  /** Weight from foot to foot. Fills `this.w`: side (-1 right .. 1 left), up, and moves the feet. */
  waddle(dt, v, { step = 0.3, lift = 0.06, foot = 0.1, fast = 1.6 }) {
    const st = lerp(step, step * fast, this.run),
      old = this.phase;
    this.phase = (this.phase + (dt * v * Math.PI) / st) % TAU;
    if (this.move > 0.3 && Math.floor(this.phase / Math.PI) !== Math.floor(old / Math.PI)) {
      this.belly?.kick(-1.1 - this.run);
      this.onStep?.();
    }
    const p = this.phase,
      k = this.move * (1 - this.air),
      reach = Math.min(st, foot * 2) / 2;
    for (const [side, ph] of [["L", 0], ["R", Math.PI]]) {
      const q = (p + ph) % TAU,
        leg = this.j[`leg${side}`],
        swing = q > Math.PI ? Math.sin(q - Math.PI) : 0,
        z = q < Math.PI ? 1 - (2 * q) / Math.PI : -Math.cos(q - Math.PI);
      if (!leg) continue;
      leg.position.z += z * reach * k;
      leg.position.y += swing * lift * k;
      leg.rotation.x += (swing * 0.5 - (q < 0.7 ? (0.7 - q) * 0.5 : 0)) * k;
    }
    return { side: Math.sin(p) * k, up: Math.abs(Math.sin(p)) * k, twist: Math.cos(p) * k, p };
  }
}

// ---------------------------------------------------------------------------------------------
const mA = new THREE.Matrix4(),
  mB = new THREE.Matrix4(),
  vA = new V(),
  vB = new V(),
  qA = new THREE.Quaternion(),
  qB = new THREE.Quaternion(),
  Z = new V(0, 0, 1),
  iA = new V(),
  iB = new V(),
  iC = new V(),
  iD = new V(),
  iQ = new THREE.Quaternion();

/** Where a joint is, seen from the root, from the pose it has right now. */
function chain(o, root, out) {
  out.identity();
  for (; o && o !== root; o = o.parent) {
    o.updateMatrix();
    out.premultiply(o.matrix);
  }
  return out;
}

const LEGS = ["FL", "FR", "BL", "BR"];
/**
 * Four legs that really stand on the ground: the paws get places, the knees follow.
 * Joints: body, rump, chest, neck, head, leg/shin/paw + FL FR BL BR (hind legs may have a hock).
 */
class FourLegs extends Monster {
  constructor(data, opts) {
    super(data, opts);
    this.stride = { walk: 0.5, trot: 0.6, gallop: 1.5, lift: 0.07, leap: 0.12, ...opts.stride };
    this.feet = {};
    for (const k of LEGS) {
      const at = (n) => this.j[n + k]?.userData.bind,
        hip = at("leg"),
        knee = at("shin"),
        hock = at("hock"),
        paw = at("paw"),
        ankle = hock ?? paw;
      this.feet[k] = { hip, knee, hock, paw, a: vA.copy(knee).sub(hip).clone(), b: vA.copy(ankle).sub(knee).clone(), c: hock && vA.copy(paw).sub(hock).clone(), front: k[0] === "F", side: k[1] === "L" ? 1 : -1, x: paw.x, y: paw.y, z: paw.z, at: new V(), pitch: 0, bend: k[0] === "F" ? -1 : 1 };
      this.j["leg" + k].rotation.order = "ZYX";
    }
  }
  /** Bend a leg so that its paw joint ends at (x, y, z), measured from the root. */
  plant(k, x, y, z, pitch = 0, lean = 0) {
    const f = this.feet[k],
      leg = this.j["leg" + k],
      shin = this.j["shin" + k],
      hock = this.j["hock" + k],
      paw = this.j["paw" + k];
    chain(leg.parent, this.root, mA);
    const e = mA.elements,
      tip = Math.atan2(-e[9], e[10]); // how far the body is pitched
    const t = vB.set(x, y, z).applyMatrix4(mB.copy(mA).invert()).sub(leg.position);
    const all = vA.copy(f.paw).sub(f.hip),
      roll = Math.atan2(t.x, -t.y) - Math.atan2(all.x, -all.y);
    let ty = -Math.hypot(t.x, t.y) * Math.cos(Math.atan2(all.x, -all.y)),
      tz = t.z,
      last = 0;
    if (hock) {
      // The last bone keeps its own angle; the other two reach for its upper end
      last = lean - tip;
      const c = Math.cos(last),
        s = Math.sin(last);
      ty -= f.c.y * c - f.c.z * s;
      tz -= f.c.y * s + f.c.z * c;
    }
    const L1 = Math.hypot(f.a.y, f.a.z),
      L2 = Math.hypot(f.b.y, f.b.z),
      d = clamp(Math.hypot(ty, tz), Math.abs(L1 - L2) * 1.02 + 1e-4, (L1 + L2) * 0.999),
      to = Math.atan2(tz, -ty),
      up = to + f.bend * Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)),
      ky = -Math.cos(up) * L1,
      kz = Math.sin(up) * L1,
      low = Math.atan2(Math.sin(to) * d - kz, -(-Math.cos(to) * d - ky));
    const r1 = Math.atan2(f.a.z, -f.a.y) - up,
      r2 = Math.atan2(f.b.z, -f.b.y) - low;
    leg.rotation.set(r1, 0, roll);
    shin.rotation.x = r2 - r1;
    if (hock) hock.rotation.x = last - r2;
    paw.rotation.x = pitch - tip - (hock ? last : r2);
    paw.rotation.z = -roll;
  }
  /** Cycle of the legs for this speed. */
  gaitStep(dt, v) {
    const s = this.stride,
      run = this.run,
      trot = smooth(0.5, 1, v / (this.opts.gait?.walk ?? 1.4)) * (1 - run);
    const S = lerp(lerp(s.walk, s.trot, trot), s.gallop, run),
      duty = lerp(lerp(0.66, 0.52, trot), 0.36, run);
    const old = this.phase;
    this.phase = (this.phase + (dt * v) / S) % 1;
    if (this.move > 0.3 && Math.floor(this.phase * 2) !== Math.floor(old * 2)) this.onStep?.();
    const off = { BL: 0, BR: lerp(0.5, 0.1, run), FL: lerp(lerp(0.25, 0.5, trot), 0.52, run), FR: lerp(lerp(0.75, 1, trot), 0.62, run) };
    this.cycle = { S, duty, off, trot };
    // Crouching happens in the legs: the paws stay where they are. The heavy ones never leave the ground at all.
    const sink = this.heavy ? this.lift : Math.min(0, this.lift);
    this.j.body.position.y += sink / this.scaleNow;
    this.lift -= sink;
    return this.phase * TAU;
  }
  finish(dt, v) {
    const { S, duty, off } = this.cycle,
      s = this.stride,
      P = this.pose;
    for (const k of LEGS) {
      const f = this.feet[k],
        ph = (this.phase - off[k] + 2) % 1,
        reach = Math.min(S * duty, s.reach ?? 9);
      let z, y, pitch;
      if (ph < duty) {
        const u = ph / duty;
        z = reach * (0.5 - u);
        y = 0;
        pitch = smooth(0.7, 1, u) * 0.55;
        if (u > 0.7) y = smooth(0.7, 1, u) * f.y * 0.55;
      } else {
        const u = (ph - duty) / (1 - duty);
        z = reach * (-0.5 + ease.inOut(u) * 1.0);
        y = Math.sin(Math.PI * Math.pow(u, 0.8)) * lerp(s.lift, s.leap, this.run) + (1 - u) * (1 - u) * f.y * 0.55;
        pitch = 0.55 + Math.sin(u * Math.PI) * 0.5 - u * 0.85;
      }
      const m = this.move * (1 - this.air),
        p = f.at.set(f.x, f.y + y * m, f.z + z * m);
      f.pitch = pitch * m;
      if (this.air > 0.01) {
        const rise = clamp(this.vy / (this.opts.leap ?? 4), -1, 1);
        p.lerp(vA.set(f.x, f.y + (f.front ? 0.45 + 0.25 * rise : 0.2 - 0.25 * rise) * f.hip.y, f.z + (f.front ? 0.55 : -0.75) * f.hip.y), this.air);
        f.pitch = lerp(f.pitch, f.front ? 0.5 : 1.2, this.air);
      }
      this.step?.(k, f, p);
      const q = P[k];
      if (q) p.add(vA.fromArray(q));
      if (P[k + "r"]) f.pitch += P[k + "r"][0];
      this.plant(k, p.x, p.y, p.z, f.pitch, (this.lean3 ?? 0) + (P[k + "r"]?.[1] ?? 0));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Key poses are [time, { joint: [x, y, z] }, lift], added to the rest pose, as in actor.js.
export const mirror = (p) => Object.fromEntries(Object.entries(p).map(([k, [x, y, z]]) => [k.endsWith("L") ? k.slice(0, -1) + "R" : k.endsWith("R") ? k.slice(0, -1) + "L" : k, [x, -y, -z]]));
/** A pose given for the left side, done with both. */
export const both = (p) => ({ ...p, ...Object.fromEntries(Object.entries(p).filter(([k]) => k.endsWith("L")).map(([k, [x, y, z]]) => [k.slice(0, -1) + "R", [x, -y, -z]])) });
export const beat = (n, t0, dt, f) => Array.from({ length: n }, (_, i) => [t0 + i * dt, ...f(i % 2, i)]);

const MOSSY = /* glsl */ `
  uniform float uHide;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 13 || uHide < 0.01) return alb;
    float k = texture2D(uNoise, p.xy * 0.9 + p.z).r; // the light tummy turns as green as his back
    return mix(alb, mix(vec3(0.035, 0.125, 0.026), vec3(0.085, 0.235, 0.040), smoothstep(0.35, 0.65, k)), uHide * smoothstep(0.02, 0.12, p.y));
  }`;

/** Mos: half sleepy animal, half forest mound. Slow, soft, giggly. */
class Mos extends Monster {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.8,
      furClump: 1.9,
      pattern: MOSSY,
      face: { y: 0.632, scale: 0.2, mouthY: 0, mouthW: 0.56, teeth: 0, tongue: 1, front: 0.05, line: 0.038, skew: 0.35, blush: "#c8562e", blushAmount: 0 },
      gait: { walk: 1.5, run: 3.6 },
      ...opts,
      name: "mos",
      headHeight: 0.78,
      radius: 0.42,
    });
    this.hideU = this.puppet.u.uHide = { value: 0 };
    this.wishes({ hide: [90, 13], giggle: 9, peek: 8 });
    this.habits = ["yawn", "scratch"];
    this.belly = new Spring(0, 150, 7);
    this.droop = 0.1;
    this.cheek = 0.16;
    const soft = (n, tip, k, c, max = 0.7) => this.jiggle(n, { tip, k, c, max });
    soft("foreL", [0.05, -0.24, 0.05], 60, 5, 0.8);
    soft("foreR", [-0.05, -0.24, 0.05], 60, 5, 0.8);
    soft("earL", [0.09, -0.05, 0], 120, 6, 0.6);
    soft("earR", [-0.09, -0.05, 0], 120, 6, 0.6);
    soft("mushA", [-0.03, 0.17, 0], 190, 7, 0.5);
    soft("mushB", [0.01, 0.11, 0.02], 240, 7, 0.5);
    soft("mushC", [-0.02, 0.09, -0.07], 230, 7, 0.5);
    soft("mushD", [0.02, 0.08, -0.07], 210, 7, 0.5);
    soft("fern1", [0.09, 0.15, -0.05], 90, 4.5, 0.8);
    soft("fern2", [0.18, 0, -0.06], 80, 4, 0.8);
    soft("bloomA", [0.05, 0.05, 0.02], 160, 6, 0.4);
    soft("bloomB", [0, 0.09, -0.03], 160, 6, 0.4);
    soft("bloomC", [0, 0.05, -0.05], 160, 6, 0.4);
    soft("snail", [0.02, 0.07, 0], 260, 8, 0.4);
  }
  turned(k, on) {
    if (k !== "hide") return;
    // A little gasp up on his toes, then down into the moss with a soft bump
    this.hopStretch(on ? 0.55 : 0.8);
    this.soon(on ? 0.2 : 0.26, () => this.land(on ? 0.75 : 0.35));
  }
  act(dt, v) {
    const { j, t, s } = this,
      h = s.hide,
      hk = clamp(h),
      still = 1 - this.move;
    const w = this.waddle(dt, v, { step: 0.34, lift: 0.055, foot: 0.12 });
    this.belly.step(dt, 0);
    const b = this.belly.x,
      breath = Math.sin(t * 1.35) * still,
      lean = this.lean.step(dt, clamp(v * 0.05 + this.accel * 0.012, -0.25, 0.32) * (1 - this.air)),
      roll = this.roll.step(dt, clamp(-this.turnRate * 0.06, -0.3, 0.3));
    // Sleepy sway: he shifts his weight, sinks a little, and catches himself
    const sway = Math.sin(t * 0.55) * still * (1 - hk),
      nod = Math.pow(Math.max(0, Math.sin(t * 0.31 + 1)), 6) * still * (this.lookPoint ? 0 : 1) * (1 - hk);
    const g = Math.max(s.giggle, this.playing("laugh") * 0.8),
      ha = Math.sin(t * 34) * g,
      hb = Math.sin(t * 34 - 1.1) * g,
      hop = Math.abs(Math.sin(t * 17)) * g;
    j.body.position.x += w.side * 0.055 + sway * 0.012 + hb * hk * 0.008;
    j.body.position.y += w.up * lerp(0.02, 0.06, this.run) + hop * 0.012 * (1 - hk) - h * 0.03;
    j.body.position.z -= h * 0.12;
    j.body.rotation.set(lean + (this.grounded ? 0 : clamp(-this.vy * 0.04, -0.35, 0.35)) + h * 0.06, w.twist * 0.1, -w.side * 0.15 + roll - sway * 0.03 + ha * hk * 0.02);
    const sq = b * 0.09 + breath * 0.012 + ha * 0.018 - w.up * -0.03 - 0.02 * this.move;
    j.body.scale.set((1 - sq * 0.5) * lerp(1, 1.12, h), (1 + sq) * lerp(1, 0.86, h), (1 - sq * 0.5) * lerp(1, 1.06, h));
    j.skirt.scale.set(1 + 0.1 * h + ha * 0.02, 1 + 0.1 * h, 1 + 0.08 * h - ha * 0.02);
    j.spine.scale.setScalar(1 + breath * 0.012 + hb * 0.03 + b * 0.05);
    j.spine.rotation.set(0.02 * breath + nod * 0.05 + h * 0.34, w.twist * -0.1, w.side * 0.05 + sway * 0.03);
    j.chest.rotation.set(nod * 0.06 + h * (0.5 - 0.35 * s.peek), w.twist * -0.08 + this.headLook.x * 0.2 * (1 - hk), w.side * 0.07 + sway * 0.02);
    j.chest.position.y += Math.abs(ha) * 0.022 + breath * 0.004;
    j.head.position.y += hb * 0.008 - h * 0.05;
    j.head.rotation.set(-lean * 0.6 + this.headLook.y * 0.8 * (1 - hk) + nod * 0.3 + breath * 0.015 + h * (0.62 - 1.15 * s.peek) - hop * 0.05, this.headLook.x * 0.75 * (1 - hk * (1 - s.peek)) - w.twist * 0.05, w.side * 0.08 - sway * 0.05 + Math.sin(t * 0.47) * 0.03 * still * (1 - hk));
    j.head.scale.setScalar(1 - 0.06 * h);
    // The face is pulled in under the moss like the head of a tortoise
    const q = smooth(0.4, 1, hk) * (1 - s.peek * 0.9);
    j.face.position.z -= q * 0.13;
    j.face.scale.setScalar(lerp(1, 0.62, q));
    // Whatever grows on him keeps growing upwards
    const up = h * 1.05;
    j.mushA.rotation.x -= up;
    j.mushB.rotation.x -= up;
    j.fern1.rotation.x -= up * 0.8;
    j.bloomA.rotation.x -= up * 0.5;
    j.mushC.rotation.x -= h * 0.2;
    for (const [side, sg] of [["L", 1], ["R", -1]]) {
      const arm = j[`arm${side}`],
        leg = j[`leg${side}`];
      arm.rotation.x += -sg * w.twist * lerp(0.42, 0.9, this.run) + breath * 0.02 + hk * 0.35;
      arm.rotation.z += sg * (0.02 + (1 - w.up) * 0.05 * this.move + breath * 0.02 + Math.abs(ha) * 0.1 + this.air * 1.1 - hk * 0.66);
      arm.position.x -= sg * hk * 0.05;
      arm.position.y += Math.abs(hb) * 0.018;
      arm.scale.setScalar(1 - hk * 0.3);
      j[`fore${side}`].rotation.x += -0.1 - 0.2 * this.run;
      j[`ear${side}`].rotation.z += sg * (-hk * 0.7 + Math.sin(t * 0.8 + sg) * 0.04);
      j[`ear${side}`].scale.setScalar(1 - hk * 0.45);
      leg.position.z -= hk * 0.12;
      leg.scale.setScalar(1 - hk * 0.45);
      leg.rotation.x += this.air * 0.4;
    }
  }
  after(dt) {
    const h = clamp(this.s.hide),
      p = this.s.peek,
      surprise = smooth(1.05, 1.25, this.puppet.f.open);
    this.lids = lerp(lerp(0.62 + 0.38 * surprise, 1, smooth(0.6, 0.35, this.puppet.f.open)), 0, h);
    super.after(dt);
    this.hideU.value = h;
    // A peeping eye opens under the edge of the moss
    if (h > 0.5 && p > 0.02) this.puppet.eyes[0].material.uniforms.uEye.value.z = 0.75 * p * (1 - this.puppet.blink);
    this.puppet.u.uMouth2.value.w = 0.038 * (1 - smooth(0.4, 0.8, h));
  }
}
Mos.prototype.moves = {
  wave: { len: 2.4, keys: [[0, {}], [0.45, { armR: [-0.1, 0, -1.7], head: [0, 0, 0.14], chest: [0, 0, 0.08], spine: [0, 0, 0.05] }], ...beat(5, 0.72, 0.27, (o) => [{ armR: [-0.1, 0, o ? -1.82 : -1.55], foreR: [0, 0, o ? -0.35 : 0.55], head: [0, 0, 0.16], chest: [0, 0, 0.08], spine: [0, 0, 0.05] }]), [2.4, {}]] },
  cheer: { len: 2.3, keys: [[0, {}], [0.25, both({ armL: [0.3, 0, -0.2], spine: [0.16, 0, 0], head: [0.15, 0, 0] }), -0.05], [0.55, both({ armL: [0, 0, 1.65], foreL: [0, 0, 0.2], spine: [-0.12, 0, 0], head: [-0.25, 0, 0], mouth: [0.5, 0, 0] }), 0.1], [0.85, both({ armL: [0, 0, 1.35], foreL: [0, 0, 0.5], spine: [0.1, 0, 0], mouth: [0.4, 0, 0] }), -0.02], [1.15, both({ armL: [0, 0, 1.7], foreL: [0, 0, 0.1], spine: [-0.12, 0, 0.06], head: [-0.25, 0, 0.1], mouth: [0.55, 0, 0] }), 0.08], [1.5, both({ armL: [0, 0, 1.3], foreL: [0, 0, 0.5], spine: [0.08, 0, -0.04], mouth: [0.3, 0, 0] }), -0.02], [2.3, {}]] },
  hug: { len: 2.8, loop: [0.75, 2.1], keys: [[0, {}], [0.35, both({ armL: [0, -0.35, 0.8], spine: [-0.08, 0, 0], head: [-0.1, 0, 0] })], [0.75, both({ armL: [0, -1.25, 0.42], foreL: [0, -0.95, 0], spine: [0.2, 0, 0], chest: [0.12, 0, 0], head: [0.1, 0, 0.2], lids: [0.9, 0, 0] })], [1.4, both({ armL: [0, -1.3, 0.38], foreL: [0, -1.05, 0], spine: [0.22, 0, 0.05], chest: [0.12, 0, 0], head: [0.1, 0, 0.26], lids: [0.95, 0, 0] })], [2.1, both({ armL: [0, -1.25, 0.42], foreL: [0, -0.95, 0], spine: [0.2, 0, -0.03], chest: [0.12, 0, 0], head: [0.1, 0, 0.2], lids: [0.9, 0, 0] })], [2.8, {}]] },
  point: { len: 2.2, keys: [[0, {}], [0.4, { armR: [0, 1.25, -0.72], foreR: [0, 0.15, 0], chest: [0, 0.18, 0], head: [0, -0.1, 0.06] }], [1.7, { armR: [0, 1.3, -0.68], foreR: [0, 0.1, 0], chest: [0, 0.2, 0], head: [0, -0.1, 0.08] }], [2.2, {}]] },
  laugh: { len: 2.6, loop: [0.4, 2.0], keys: [[0, {}], [0.4, both({ armL: [0, -1.0, -0.1], foreL: [0, -1.25, 0], spine: [0.1, 0, 0], head: [-0.16, 0, 0.08], mouth: [0.7, 0, 0], lids: [0.8, 0, 0] })], [1.2, both({ armL: [0, -1.0, -0.1], foreL: [0, -1.25, 0], spine: [-0.06, 0, 0.04], head: [-0.24, 0, -0.08], mouth: [0.85, 0, 0], lids: [0.9, 0, 0] })], [2.0, both({ armL: [0, -1.0, -0.1], foreL: [0, -1.25, 0], spine: [0.1, 0, 0], head: [-0.16, 0, 0.08], mouth: [0.7, 0, 0], lids: [0.8, 0, 0] })], [2.6, {}]] },
  think: { len: 3.0, loop: [0.6, 2.4], keys: [[0, {}], [0.6, { armR: [-0.35, 0.5, -1.55], foreR: [0, 0, -1.05], head: [0.06, 0.1, 0.18], chest: [0, 0, 0.05] }], ...beat(5, 0.9, 0.3, (o) => [{ armR: [-0.35, 0.5, o ? -1.62 : -1.52], foreR: [0, 0, o ? -1.2 : -0.95], head: [0.06, 0.1, 0.18], chest: [0, 0, 0.05] }]), [2.4, { armR: [-0.35, 0.5, -1.55], foreR: [0, 0, -1.05], head: [0.06, 0.1, 0.18], chest: [0, 0, 0.05] }], [3.0, {}]] },
  yawn: { len: 3.4, keys: [[0, {}], [0.7, both({ armL: [0.15, 0, 0.5], head: [-0.12, 0, 0], spine: [-0.06, 0, 0], mouth: [0.35, 0.1, 0], lids: [0.5, 0, 0] })], [1.4, both({ armL: [0.1, 0, 1.35], foreL: [0, 0, 0.6], head: [-0.38, 0, 0.05], spine: [-0.14, 0, 0], mouth: [1.15, 0.3, 0], lids: [1, 0, 0] }), 0.03], [2.1, both({ armL: [0.1, 0, 1.45], foreL: [0, 0, 0.5], head: [-0.42, 0, 0.08], spine: [-0.15, 0, 0.03], mouth: [1.25, 0.32, 0], lids: [1, 0, 0] }), 0.035], [2.7, both({ armL: [0, 0, 0.2], head: [0.08, 0, 0], spine: [0.05, 0, 0], mouth: [0.1, 0, 0], lids: [0.6, 0, 0] }), -0.02], [3.4, {}]] },
  scratch: { len: 2.6, keys: [[0, {}], [0.45, { armL: [0, -1.05, -0.05], foreL: [0, -1.15, 0], head: [0.12, 0, 0], spine: [-0.05, 0, 0] }], ...beat(6, 0.65, 0.2, (o) => [{ armL: [0, o ? -0.95 : -1.15, -0.05], foreL: [o ? 0.16 : -0.16, -1.15, 0], head: [0.14, 0, 0], spine: [-0.05, 0, 0], lids: [0.3, 0, 0] }]), [2.6, {}]] },
  shrug: { len: 1.8, keys: [[0, {}], [0.4, both({ armL: [0, -0.7, 0.62], foreL: [0, 0.7, 0], head: [-0.05, 0, 0.2] }), 0.01], [1.2, both({ armL: [0, -0.7, 0.62], foreL: [0, 0.7, 0], head: [-0.05, 0, 0.24] }), 0.01], [1.8, {}]] },
  gasp: { len: 1.6, keys: [[0, {}], [0.14, both({ armL: [0, -0.5, 1.1], spine: [-0.16, 0, 0], head: [-0.15, 0, 0], mouth: [0.8, 0.3, 0] }), 0.07], [0.4, both({ armL: [0, -0.9, 0.7], foreL: [0, -0.9, 0], spine: [-0.1, 0, 0], mouth: [0.6, 0.3, 0] })], [1.1, both({ armL: [0, -0.9, 0.7], foreL: [0, -0.9, 0], spine: [-0.08, 0, 0], mouth: [0.4, 0.3, 0] })], [1.6, {}]] },
  talk1: { len: 1.8, keys: [[0, {}], [0.45, { armR: [0, 0.8, -0.35], foreR: [0, 0.3, 0], head: [0.05, 0.08, 0.06] }], [1.0, { armR: [0, 0.6, -0.55], foreR: [0, -0.2, 0], head: [-0.04, 0.02, -0.05] }], [1.8, {}]] },
  talk2: { len: 1.9, keys: [[0, {}], [0.5, both({ armL: [0, -0.7, 0.3], foreL: [0, -0.3, 0], head: [-0.05, -0.08, 0.08] })], [1.1, both({ armL: [0, -0.5, 0.55], foreL: [0, 0.3, 0], head: [0.05, 0, 0] })], [1.9, {}]] },
};

/** A mound of moss that is nobody at all. It stands among the others when Mos hides. */
class MosHill extends Actor {
  constructor(data, opts = {}) {
    super(data, { furDense: 0.8, furClump: 1.9, ...opts, shells: Math.min(opts.shells ?? 6, 6), name: "moshill" });
    this.name = "moshill";
    this.headHeight = 0.5;
    this.radius = 0.55;
    this.shake = new Spring(0, 330, 5.5);
    this.rock = new Spring(0, 260, 4.5);
  }
  /** Somebody looked under it: a small shake like a jelly, and then nothing. */
  wiggle(force = 1) {
    this.shake.kick(-2.4 * force);
    this.rock.kick((Math.random() < 0.5 ? -1 : 1) * 1.7 * force);
    return this;
  }
  animate(dt) {
    this.rest();
    const y = this.shake.step(dt, 0),
      r = this.rock.step(dt, 0),
      b = this.j.body;
    b.scale.set(1 - y * 0.55, 1 + y, 1 - y * 0.55);
    b.rotation.set(y * 0.25, 0, r);
    this.addPose();
  }
}

const SUNNY = /* glsl */ `
  uniform float uFlare;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 10 || id == 45) { // the flames shine more towards their tips, and flicker
      float k = smoothstep(0.30, 0.85, alb.g), f = 0.5 + 0.5 * sin(uTime * 9.0 + p.x * 31.0 - p.y * 23.0) * sin(uTime * 5.3 + p.y * 17.0);
      return alb * (0.92 + k * (0.30 + 0.30 * f + uFlare * 1.8) + uFlare * 0.4);
    }
    if (id == 1) { // freckles where the whiskers would be
      vec2 q = vec2(abs(p.x), p.y); float d = min(min(length(q - vec2(0.057, 0.537)), length(q - vec2(0.077, 0.528))), length(q - vec2(0.066, 0.513)));
      alb = mix(vec3(0.33, 0.13, 0.05), alb, smoothstep(0.0036, 0.0052, d));
    }
    return alb;
  }`;

/** Sol: a lion cub with a mane of small flames who cannot stand still. */
class Sol extends FourLegs {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.85,
      furClump: 1.7,
      furRoot: 0.72,
      pattern: SUNNY,
      face: { y: 0.502, scale: 0.143, mouthY: 0, mouthW: 0.36, teeth: 0, tongue: 1, front: 0.05, line: 0.03, blushAmount: 0 },
      gait: { walk: 1.7, run: 4.2 },
      stride: { walk: 0.42, trot: 0.62, gallop: 1.75, lift: 0.075, leap: 0.13, reach: 0.44 },
      turn: 14,
      ...opts,
      name: "sol",
      headHeight: 0.6,
      radius: 0.4,
    });
    this.flareU = this.puppet.u.uFlare = { value: 0 };
    this.puppet.u.uFill.value = 0.1; // he is a small sun
    this.wishes({ flare: [120, 9], pounce: [130, 14], sit: 8 });
    this.habits = ["tap", "tap", "hop", "shake", "chase"];
    this.restless = [0.6, 2.2];
    this.wiggle = 0;
    this.rays = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * TAU,
        r = new V(Math.sin(a), Math.cos(a), 0);
      this.jiggle(`ray${i}`, { tip: [r.x * 0.2, r.y * 0.2, -0.04], k: 170, c: 9, max: 0.9 });
      return { j: this.j[`ray${i}`], axis: new V(Math.cos(a), -Math.sin(a), 0), a, i };
    });
    for (let i = 2; i < 6; i++) this.jiggle(`tail${i}`, { tip: [0, 0.09, i < 4 ? -0.05 : 0.02], k: 210, c: 9, max: 0.7 });
    this.jiggle("earL", { tip: [0.03, 0.07, 0], k: 320, c: 11, max: 0.5 }).jiggle("earR", { tip: [-0.03, 0.07, 0], k: 320, c: 11, max: 0.5 });
  }
  act(dt, v) {
    const { j, t, s, run, move } = this,
      still = 1 - move,
      p = this.gaitStep(dt, v),
      c = this.phase;
    const trot = move * (1 - run) * (1 - this.air),
      gal = move * run * (1 - this.air);
    this.lean.step(dt, clamp(this.accel * 0.014, -0.22, 0.25));
    this.roll.step(dt, clamp(-this.turnRate * 0.055 * (0.4 + run), -0.42, 0.42));
    // Impatience: a quick bounce that never quite stops
    const wig = clamp(s.pounce),
      buzz = Math.sin(t * 9.5) * still * (1 - wig) * (1 - s.sit),
      breath = Math.sin(t * 4.2) * still;
    const shake = Math.sin(t * 24) * wig * (0.55 + 0.45 * Math.sin(t * 3.1));
    const up = gal * Math.cos((c - 0.47) * TAU * 2) * 0.03 + trot * Math.cos(p * 2) * 0.016;
    j.body.position.y += up + buzz * 0.005 - wig * 0.085 - 0.012 * move + gal * 0.02;
    j.body.position.z += gal * Math.sin((c - 0.2) * TAU) * 0.03 - wig * 0.05;
    j.body.rotation.set(-gal * Math.cos((c - 0.2) * TAU) * 0.2 + wig * 0.3 + this.lean.x + clamp(-this.vy * 0.07, -0.55, 0.5) * this.air - s.sit * 0.55, 0, this.roll.x + trot * Math.sin(p) * 0.045);
    const flex = Math.cos((c - 0.96) * TAU) * gal;
    j.rump.rotation.set(flex * 0.34 + s.sit * -0.18 - wig * 0.2, trot * Math.sin(p) * 0.09 + shake * 0.1, shake * 0.16 - trot * Math.sin(p) * 0.03);
    j.rump.position.x += shake * 0.026;
    j.rump.position.y += wig * 0.055 + Math.abs(shake) * 0.008;
    j.chest.rotation.set(-flex * 0.24 + s.sit * 0.1 - wig * 0.1, -trot * Math.sin(p) * 0.08 + this.headLook.x * 0.22 + clamp(this.turnRate * 0.05, -0.35, 0.35), 0);
    j.body.scale.set(1 + breath * 0.012, 1 + breath * 0.016 + s.sit * 0.02, 1);
    j.body.position.y -= s.sit * 0.115;
    j.body.position.z -= s.sit * 0.02;
    j.rump.position.y -= s.sit * 0.035;
    const pitch = j.body.rotation.x + j.chest.rotation.x;
    j.neck.rotation.set(-pitch * 0.5 + gal * Math.sin((c - 0.1) * TAU) * 0.1 + this.headLook.y * 0.35 + wig * 0.12 - run * 0.1, this.headLook.x * 0.4, 0);
    j.head.rotation.set(-pitch * 0.5 + this.headLook.y * 0.5 - wig * 0.2 + Math.sin(p * 2 + 0.7) * 0.05 * trot + buzz * 0.02, this.headLook.x * 0.45, -this.roll.x * 0.6 + Math.sin(t * 1.7) * 0.05 * still);
    // Tail: a flag when happy, a whip when he hunts
    const wag = t * (9 + 5 * wig);
    for (let i = 1; i < 6; i++) j[`tail${i}`].rotation.set(run * move * -0.24 + (i === 1 ? wig * -0.7 : wig * 0.12) + Math.sin(t * 2.1 - i * 0.6) * 0.05 + s.sit * (i === 1 ? -0.3 : 0.05), 0, Math.sin(wag - i * 0.65) * (0.13 + 0.12 * still));
    const back = clamp(wig * 0.7 + run * 0.5 * move + (this.mood === "sad" || this.mood === "scared" ? 0.7 : 0));
    j.earL.rotation.set(-back * 0.5, 0, -back * 0.5 + Math.max(0, Math.sin(t * 1.9)) ** 24 * 0.4);
    j.earR.rotation.set(-back * 0.5, 0, back * 0.5 - Math.max(0, Math.sin(t * 1.9 + 2)) ** 24 * 0.4);
    // The mane burns: every flame dances on its own, all of them stream back when he runs
    const f = s.flare,
      wind = clamp(v / 6) * 0.95 + this.air * 0.25;
    for (const r of this.rays) {
      const n = Math.sin(t * 7.3 + r.i * 2.4) + 0.6 * Math.sin(t * 11.9 + r.i * 4.1),
        m = Math.sin(t * 6.1 + r.i * 1.7);
      qA.setFromAxisAngle(r.axis, -wind * (0.85 + 0.15 * m) - 0.09 * m + f * 0.12);
      qB.setFromAxisAngle(Z, 0.085 * n * (1 + wind + f * 0.6));
      r.j.quaternion.copy(qA).multiply(qB);
      r.j.scale.setScalar(1 + 0.055 * m + 0.03 * n + f * (0.42 + 0.06 * n) + wind * 0.12);
    }
  }
  /** Sitting and pouncing move the paws as well. */
  step(k, f, p) {
    const s = this.s,
      wig = clamp(s.pounce);
    if (f.front) {
      p.z += wig * 0.055 - s.sit * 0.045;
      p.x += f.side * wig * 0.02;
    } else {
      p.z += s.sit * 0.1 - wig * 0.01;
      p.x += f.side * (s.sit * 0.045 + wig * 0.02);
      p.y += Math.max(0, Math.sin(this.t * 24 + (f.side > 0 ? 0 : Math.PI))) * 0.014 * wig;
    }
  }
  after(dt) {
    const wig = clamp(this.s.pounce);
    this.lids = 1;
    super.after(dt);
    this.flareU.value = Math.max(0, this.s.flare);
    for (const m of this.puppet.eyes) m.material.uniforms.uEye.value.y *= 1 + wig * 0.35; // hunting pupils
  }
}
const paws = (h, z = 0) => ({ FL: [0, h, z], FR: [0, h, z] });
Sol.prototype.moves = {
  wave: { len: 1.7, keys: [[0, {}], [0.25, { FR: [-0.05, 0.34, 0.12], FRr: [-1.2, 0, 0], body: [-0.12, 0, -0.1], head: [0, 0, 0.16] }], ...beat(6, 0.4, 0.16, (o) => [{ FR: [o ? -0.13 : 0.0, 0.36, 0.12], FRr: [-1.3, 0, 0], body: [-0.12, 0, -0.1], head: [0, 0, o ? 0.2 : 0.12] }]), [1.7, {}]] },
  cheer: { len: 1.7, keys: [[0, {}], [0.14, { body: [0.12, 0, 0], ...paws(0, 0.02) }, -0.04], [0.34, { body: [-0.75, 0, 0], ...paws(0.36, 0.1), head: [0.35, 0, 0], mouth: [0.8, 0, 0] }, 0.26], [0.58, { body: [0.1, 0, 0], ...paws(0) }, -0.01], [0.7, { body: [0.1, 0, 0] }, -0.04], [0.92, { body: [-0.8, 0, 0.1], ...paws(0.4, 0.1), head: [0.35, 0, 0.15], mouth: [0.9, 0, 0] }, 0.3], [1.2, { body: [0.12, 0, 0] }, -0.02], [1.7, {}]] },
  hug: { len: 2.4, loop: [0.5, 1.9], keys: [[0, {}], [0.2, { body: [0.1, 0, 0] }, -0.03], [0.5, { body: [-0.72, 0, 0], FL: [-0.02, 0.4, 0.2], FR: [0.02, 0.4, 0.2], head: [0.5, 0, 0.24], lids: [0.9, 0, 0] }], [0.95, { body: [-0.74, 0, 0.04], FL: [-0.03, 0.42, 0.2], FR: [0.03, 0.4, 0.2], head: [0.5, 0.1, -0.22], lids: [0.95, 0, 0] }], [1.4, { body: [-0.72, 0, -0.04], FL: [-0.02, 0.4, 0.2], FR: [0.02, 0.42, 0.2], head: [0.5, -0.1, 0.26], lids: [0.95, 0, 0] }], [1.9, { body: [-0.72, 0, 0], FL: [-0.02, 0.4, 0.2], FR: [0.02, 0.4, 0.2], head: [0.5, 0, 0.24], lids: [0.9, 0, 0] }], [2.4, {}]] },
  point: { len: 1.6, keys: [[0, {}], [0.22, { FR: [0.02, 0.26, 0.24], FRr: [-0.9, 0, 0], body: [-0.1, 0, -0.06], head: [-0.05, 0, 0.05] }], [1.2, { FR: [0.02, 0.27, 0.25], FRr: [-0.9, 0, 0], body: [-0.1, 0, -0.06], head: [-0.05, 0, 0.05] }], [1.6, {}]] },
  laugh: { len: 1.9, loop: [0.2, 1.5], keys: [[0, {}], ...beat(11, 0.2, 0.13, (o) => [{ head: [o ? -0.42 : -0.24, 0, 0.1], body: [o ? -0.08 : 0.02, 0, 0], FR: [0, o ? 0.07 : 0, 0.02], mouth: [0.85, 0, 0], lids: [0.9, 0, 0] }, o ? 0.02 : 0]), [1.9, {}]] },
  think: { len: 2.4, loop: [0.4, 1.9], keys: [[0, {}], [0.4, { FR: [0.05, 0.36, 0.2], FRr: [-1.6, 0, 0], body: [-0.14, 0, -0.05], head: [0.08, 0.12, 0.3] }], [1.1, { FR: [0.05, 0.37, 0.2], FRr: [-1.8, 0, 0], body: [-0.14, 0, -0.05], head: [0.0, -0.12, -0.26] }], [1.9, { FR: [0.05, 0.36, 0.2], FRr: [-1.6, 0, 0], body: [-0.14, 0, -0.05], head: [0.08, 0.12, 0.3] }], [2.4, {}]] },
  gasp: { len: 1.0, keys: [[0, {}], [0.12, { body: [-0.25, 0, 0], ...paws(0.1, 0.05), mouth: [0.7, 0.3, 0] }, 0.16], [0.3, { body: [0.05, 0, 0], mouth: [0.6, 0.3, 0] }, -0.02], [0.7, { mouth: [0.4, 0.3, 0] }], [1.0, {}]] },
  tap: { len: 1.2, keys: [[0, {}], ...beat(9, 0.08, 0.115, (o) => [{ FL: [0, o ? 0.05 : 0, o ? 0.02 : 0], FR: [0, o ? 0 : 0.05, o ? 0 : 0.02], body: [0, 0, o ? 0.03 : -0.03], head: [0, 0, o ? -0.04 : 0.04] }]), [1.2, {}]] },
  hop: { len: 0.75, keys: [[0, {}], [0.14, { body: [0.08, 0, 0] }, -0.035], [0.32, { body: [-0.14, 0.12, 0], ...paws(0.07), BL: [0, 0.06, -0.03], BR: [0, 0.06, -0.03] }, 0.13], [0.5, { body: [0.06, 0, 0] }, -0.02], [0.75, {}]] },
  shake: { len: 1.0, keys: [[0, {}], ...beat(10, 0.1, 0.075, (o) => [{ head: [0.1, o ? 0.12 : -0.12, o ? 0.38 : -0.38], chest: [0, 0, o ? -0.08 : 0.08], lids: [0.9, 0, 0] }]), [1.0, {}]] },
  chase: { len: 1.5, keys: [[0, {}], [0.3, { head: [0.1, 1.0, 0.1], chest: [0, 0.45, 0], rump: [0, -0.3, 0] }], [0.6, { head: [0.1, 1.05, 0.15], chest: [0, 0.5, 0], rump: [0, -0.4, 0], FL: [0.02, 0.04, 0] }], [0.95, { head: [0.1, -1.0, -0.1], chest: [0, -0.45, 0], rump: [0, 0.3, 0] }], [1.5, {}]] },
};

const CITRUS = /* glsl */ `
  uniform float uPuff, uShame;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id > 1) return alb;
    float skin = smoothstep(0.22, 0.42, alb.r) * smoothstep(-0.04, 0.12, p.z);
    alb *= 0.94 + 0.12 * smoothstep(0.05, 0.4, texture2D(uNoise, (p.xy + p.zz * 0.6) * 1.9).g); // peel
    alb = mix(alb, vec3(0.66, 0.040, 0.030), skin * uPuff * 0.8 * smoothstep(0.34, 0.50, p.y));
    float cheek = smoothstep(0.125, 0.03, length((vec2(abs(p.x) - 0.185, p.y - 0.458)) * vec2(1.0, 1.25)));
    return mix(alb, vec3(0.80, 0.055, 0.085), skin * cheek * uShame * 0.85);
  }`;

/** Prut: extremely polite, extremely gassy. */
class Prut extends Monster {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 1.5,
      furClump: 1.3,
      furRoot: 0.78,
      pattern: CITRUS,
      face: { y: 0.386, scale: 0.12, mouthY: 0, mouthW: 0.38, teeth: 0.7, tongue: 1, front: 0.05, line: 0.045, blushAmount: 0 },
      gait: { walk: 1.6, run: 3.6 },
      ...opts,
      name: "prut",
      headHeight: 0.54,
      radius: 0.4,
    });
    const u = this.puppet.u;
    this.puffU = u.uPuff = { value: 0 };
    this.shameU = u.uShame = { value: 0 };
    this.wishes({ puff: [150, 8] });
    this.habits = ["monocle", "twirl", "bounce"];
    this.belly = new Spring(0, 190, 8);
    this.shame = 0;
    this.hop = { y: 0, v: 0 };
    this.lid = { y: 0, v: 0, tilt: 0, spin: 0 }; // the hat, when it leaves the head
    this.tipping = 0;
    this.jiggle("stacheL", { tip: [0.17, 0.03, -0.05], k: 420, c: 11, max: 0.4 }).jiggle("stacheR", { tip: [-0.17, 0.03, -0.05], k: 420, c: 11, max: 0.4 });
    this.jiggle("bow", { tip: [0, -0.05, 0.06], k: 900, c: 22, max: 0.16 }).jiggle("lens", { tip: [0.03, -0.08, 0.02], k: 520, c: 14, max: 0.15 });
  }
  /** Pardon! force 0..2 */
  toot(force = 1) {
    this.squash.kick(-4.2 * force);
    this.belly.kick(-5 * force);
    this.hop.v = Math.max(this.hop.v, 1.15 * Math.sqrt(force));
    this.lid.v = Math.max(this.lid.v, 2.1 * Math.sqrt(force));
    this.lid.spin = (Math.random() < 0.5 ? -1 : 1) * (2.5 + 2 * Math.random());
    this.flutter = 1;
    this.shame = 1;
    this.soon(0.32, () => {
      if (!this.busy && this.move < 0.3) this.gesture("oops");
    });
    return this;
  }
  tipHat() {
    return this.gesture("tipHat");
  }
  act(dt, v) {
    const { j, t, s, move, run } = this,
      still = 1 - move,
      p = s.puff,
      pk = clamp(p, 0, 1.3);
    const w = this.waddle(dt, v, { step: 0.24, lift: 0.05, foot: 0.13, fast: 2 });
    this.belly.step(dt, 0);
    this.shame = damp(this.shame, 0, this.shame > 0.7 ? 0.25 : 0.8, dt);
    this.flutter = damp(this.flutter ?? 0, Math.max(this.air, clamp(run * 0.5)), 3, dt);
    // Ballistics: the gentleman, and then his hat
    const h = this.hop,
      l = this.lid;
    h.v -= 9.5 * dt;
    h.y += h.v * dt;
    if (h.y <= 0) {
      if (h.y < 0 && h.v < -0.6) this.squash.kick(h.v * 1.6);
      h.y = h.v = 0;
    }
    l.v -= 9.5 * dt;
    l.y += l.v * dt;
    l.tilt = damp(l.tilt, 0, 5, dt) + (l.y > 0.01 ? l.spin * dt : 0);
    if (l.y <= 0) {
      if (l.v < -0.5) (l.v *= -0.32), (l.spin *= -0.6);
      else l.v = 0;
      l.y = 0;
    }
    const b = this.belly.x,
      breath = Math.sin(t * 2.1) * still,
      strain = Math.sin(t * 61) * clamp(p) * (0.4 + 0.6 * p),
      lean = this.lean.step(dt, clamp(v * 0.045 + this.accel * 0.012, -0.25, 0.32) * (1 - this.air)),
      roll = this.roll.step(dt, clamp(-this.turnRate * 0.05, -0.3, 0.3)),
      rock = Math.sin(t * 0.9) * still; // heel and toe, hands behind him, good weather today
    this.offset.y = h.y;
    j.body.position.x += w.side * 0.028 + strain * 0.004;
    j.body.position.y += w.up * lerp(0.016, 0.045, run) + pk * 0.016 + Math.max(0, rock) * 0.008;
    j.body.rotation.set(lean + rock * 0.035 - pk * 0.05 + (this.grounded ? 0 : clamp(-this.vy * 0.05, -0.35, 0.35)), w.twist * 0.12, -w.side * 0.12 + roll + strain * 0.012);
    const sq = b * 0.1 + breath * 0.014 + w.up * 0.03 * move;
    j.belly.scale.set((1 - sq * 0.5) * (1 + pk * 0.2), (1 + sq) * (1 + pk * 0.13), (1 - sq * 0.5) * (1 + pk * 0.2));
    j.belly.rotation.set(breath * 0.012, w.twist * -0.1 + this.headLook.x * 0.35, w.side * 0.04);
    j.head.rotation.set(-lean * 0.5 + this.headLook.y * 0.5 - rock * 0.02 - 0.03, this.headLook.x * 0.4, w.side * 0.05 + Math.sin(t * 0.6) * 0.02 * still);
    const talk = this.puppet.talkSmooth.x;
    for (const [side, sg] of [["L", 1], ["R", -1]]) {
      j[`cheek${side}`].scale.setScalar(1 + pk * 0.42 + strain * 0.02);
      j[`cheek${side}`].position.x += sg * pk * 0.012;
      j[`stache${side}`].rotation.z += sg * (0.06 * talk * Math.sin(t * 19) + 0.03 * Math.sin(t * 1.3) + pk * 0.22 + (this.mood === "sad" ? -0.35 : this.mood === "happy" || this.mood === "joy" ? 0.12 : 0));
      j[`brow${side}`].position.y += this.puppet.f.browY * 0.22 + 0.006 * Math.sin(t * 0.8 + sg) - pk * 0.018;
      j[`brow${side}`].rotation.z += sg * (this.puppet.f.browT * -0.7 - pk * 0.25);
      // Wings: decorative
      const wing = j[`wing${side}`],
        fl = Math.sin(t * 52) * this.flutter + Math.max(0, Math.sin(t * 1.1 + 1)) ** 30 * Math.sin(t * 40) * 0.7;
      wing.rotation.set(0, sg * (-0.35 + 0.15 * fl), sg * (0.12 + 0.55 * fl));
    }
    // Left hand rests on the tummy; in a hurry it holds on to the hat
    const hurry = smooth(0.35, 0.8, run) * (1 - this.air);
    j.armL.rotation.set(0.1 * w.twist * (1 - hurry), lerp(-0.95, -0.25, hurry) + w.twist * 0.25 * move, lerp(-0.12, 1.72, hurry) + this.air * 1.2);
    j.foreL.rotation.set(lerp(-0.1, 0, hurry), lerp(-1.05, 0, hurry) * (1 - this.air * 0.7), lerp(0, 1.05, hurry));
    j.armL.scale.setScalar(1 + 0.12 * hurry + 0.32 * this.playing("tipHat"));
    j.armR.rotation.set(0.12 * -w.twist + run * 0.2 * w.side, 0.3 + w.twist * 0.2 * move, -0.1 - this.air * 1.1 - Math.max(0, w.side) * 0.25 * move);
    j.foreR.rotation.set(-0.25 - Math.max(0, w.side) * 0.5 * move, 0.15, 0);
    j.legL.rotation.x += this.air * 0.5 * Math.sin(t * 9);
    j.legR.rotation.x -= this.air * 0.5 * Math.sin(t * 9);
    // The hat
    j.hat.position.y += l.y + pk * 0.004 + this.air * 0.02;
    j.hat.rotation.set(0.02 - lean * 0.2, 0, -0.13 + l.tilt - w.side * 0.04 + Math.sin(t * 40) * hurry * 0.02);
  }
  finish() {
    // The walking stick stays upright in his hand, and swings a little as he goes
    const c = this.j.cane,
      P = this.pose.stick;
    chain(c.parent, this.root, mA);
    qA.setFromRotationMatrix(mA).invert();
    qB.setFromEuler(eA.set(-0.05 + 0.3 * this.move * Math.sin(this.phase) + (P?.[0] ?? 0) - this.air * 0.5, 0, -0.05 + (P?.[2] ?? 0)));
    c.quaternion.copy(qA).multiply(qB);
    // While he tips the hat it follows the hand, held by the brim
    const g = smooth(0.35, 0.75, this.playing("tipHat"));
    if (g > 0.01) {
      const at = vA.setFromMatrixPosition(chain(this.j.handL, this.root, mA)).add(vB.set(-0.1, 0.05, 0.02));
      this.j.hat.position.lerp(at.applyMatrix4(chain(this.j.hat.parent, this.root, mB).invert()), g);
      this.j.hat.rotation.z -= 0.25 * g;
    }
  }
  after(dt) {
    const p = clamp(this.s.puff),
      q = clamp(this.shame);
    this.lids = 1 - p * (0.42 + 0.08 * Math.sin(this.t * 47)) - q * 0.12;
    this.cheek = p * 0.35 + 0.05;
    super.after(dt);
    this.puffU.value = p;
    this.shameU.value = q;
    const u = this.puppet.u;
    if (p > 0.05) {
      u.uMouth.value.x *= 1 - p;
      u.uMouth.value.y *= 1 - 0.55 * p;
      u.uMouth.value.z *= 1 - 1.4 * p;
    }
    for (const m of this.puppet.eyes) {
      const k = m.material.uniforms;
      k.uEye.value.y *= 1 - p * 0.35;
      k.uGaze.value.x += q > 0.3 ? 0.32 * q : 0; // looks anywhere but at you
    }
  }
}
const eA = new THREE.Euler();
Prut.prototype.moves = {
  wave: { len: 1.9, keys: [[0, {}], [0.3, { armL: [0, 0.75, 1.9], foreL: [0, 0.95, 0.4], head: [0, 0, -0.08], belly: [0, 0, -0.05] }], ...beat(5, 0.5, 0.2, (o) => [{ armL: [0, 0.75, 1.9], foreL: [0, 0.95, o ? 0.85 : 0.05], head: [0, 0, -0.1], belly: [0, 0, -0.05] }]), [1.9, {}]] },
  tipHat: { len: 2.1, keys: [[0, {}], [0.42, { armL: [0, 0.75, 2.15], foreL: [0, 1.0, 0.75], head: [0.04, 0, 0.1] }], [0.6, { armL: [0, 0.75, 2.15], foreL: [0, 1.0, 0.75], head: [0.04, 0, 0.1] }], [0.95, { armL: [-0.25, 0.8, 2.35], foreL: [0, 1.0, 0.3], head: [0.2, 0, 0.08], belly: [0.26, 0, 0], body: [0.1, 0, 0], lids: [0.7, 0, 0] }], [1.35, { armL: [-0.25, 0.8, 2.35], foreL: [0, 1.0, 0.25], head: [0.22, 0, 0.08], belly: [0.28, 0, 0], body: [0.1, 0, 0], lids: [0.75, 0, 0] }], [1.72, { armL: [0, 0.75, 2.15], foreL: [0, 1.0, 0.75], head: [0.04, 0, 0.1] }], [2.1, {}]] },
  bow: { len: 1.9, keys: [[0, {}], [0.5, { armL: [0, 0.2, 0], belly: [0.42, 0, 0], body: [0.2, 0, 0], head: [0.25, 0, 0], lids: [0.8, 0, 0] }], [1.2, { belly: [0.44, 0, 0], body: [0.2, 0, 0], head: [0.25, 0, 0], lids: [0.85, 0, 0] }], [1.9, {}]] },
  cheer: { len: 1.7, keys: [[0, {}], [0.16, { body: [0.1, 0, 0], armL: [0, 0, -0.2] }, -0.03], [0.4, { armL: [0, 0.95, 2.2], foreL: [0, 1.0, 0.1], armR: [0, -0.3, -2.0], foreR: [0.3, 0, 0], body: [-0.1, 0, 0], head: [-0.15, 0, 0], stick: [0, 0, 1.2], mouth: [0.7, 0, 0] }, 0.16], [0.68, { armL: [0, 0.95, 1.9], foreL: [0, 1.0, 0.3], armR: [0, -0.3, -1.7], foreR: [0.3, 0, 0], stick: [0, 0, 1.0], mouth: [0.5, 0, 0] }, -0.01], [0.95, { armL: [0, 0.95, 2.25], foreL: [0, 1.0, 0.1], armR: [0, -0.3, -2.05], foreR: [0.3, 0, 0], body: [-0.1, 0, 0.06], head: [-0.15, 0, 0], stick: [0, 0, 1.3], mouth: [0.7, 0, 0] }, 0.12], [1.25, { armL: [0, 0.9, 1.5], foreL: [0, 1.0, 0.3], armR: [0, -0.2, -1.3], stick: [0, 0, 0.7] }], [1.7, {}]] },
  hug: { len: 2.3, loop: [0.55, 1.8], keys: [[0, {}], [0.25, { armL: [0, 1.0, 1.0], foreL: [0, 0.9, 0], armR: [0, -0.4, -0.95], foreR: [0.2, 0, 0], body: [-0.08, 0, 0] }], [0.55, { armL: [0, -0.35, 0.75], foreL: [0, 0.45, 0], armR: [0, 1.0, -0.75], foreR: [0.2, 0.5, 0], body: [0.14, 0, 0], head: [0.05, 0, 0.16], lids: [0.9, 0, 0] }], [1.2, { armL: [0, -0.4, 0.75], foreL: [0, 0.35, 0], armR: [0, 1.05, -0.75], foreR: [0.2, 0.6, 0], body: [0.16, 0, 0.04], head: [0.05, 0, 0.2], lids: [0.95, 0, 0] }], [1.8, { armL: [0, -0.35, 0.75], foreL: [0, 0.45, 0], armR: [0, 1.0, -0.75], foreR: [0.2, 0.5, 0], body: [0.14, 0, -0.03], head: [0.05, 0, 0.16], lids: [0.9, 0, 0] }], [2.3, {}]] },
  point: { len: 1.9, keys: [[0, {}], [0.3, { armR: [0, 1.0, -0.95], foreR: [0.25, 0.1, 0], stick: [-1.5, 0, 0], head: [-0.04, 0.05, 0.05] }], [1.4, { armR: [0, 1.05, -0.98], foreR: [0.25, 0.1, 0], stick: [-1.55, 0, 0], head: [-0.04, 0.05, 0.05] }], [1.9, {}]] },
  laugh: { len: 2.0, loop: [0.25, 1.6], keys: [[0, {}], ...beat(10, 0.25, 0.15, (o) => [{ belly: [o ? -0.12 : 0.05, 0, 0], head: [o ? -0.2 : -0.06, 0, 0.04], armL: [0, 0.15, 0.1], mouth: [0.8, 0, 0], lids: [0.7, 0, 0] }, o ? 0.018 : 0]), [2.0, {}]] },
  think: { len: 2.6, loop: [0.45, 2.1], keys: [[0, {}], [0.45, { armL: [-0.35, 0.05, 0.78], foreL: [0, -0.35, 0.95], head: [0.05, -0.12, -0.14] }], ...beat(4, 0.75, 0.35, (o) => [{ armL: [-0.35, 0.05, 0.78], foreL: [o ? 0.1 : -0.1, -0.35, o ? 1.05 : 0.9], head: [0.03, -0.12, -0.16] }]), [2.1, { armL: [-0.35, 0.05, 0.78], foreL: [0, -0.35, 0.95], head: [0.05, -0.12, -0.14] }], [2.6, {}]] },
  oops: { len: 1.9, keys: [[0, {}], [0.22, { armL: [-0.3, -0.05, 0.62], foreL: [0, -0.62, 0.7], head: [0.1, 0.18, 0.1], belly: [0.05, 0.1, 0] }, -0.01], [1.35, { armL: [-0.3, -0.05, 0.64], foreL: [0, -0.62, 0.72], head: [0.12, 0.22, 0.12], belly: [0.05, 0.12, 0] }, -0.01], [1.9, {}]] },
  gasp: { len: 1.3, keys: [[0, {}], [0.12, { armL: [0, 0.6, 1.1], foreL: [0, 0.4, 0.4], armR: [0, 0, -0.5], belly: [-0.12, 0, 0], head: [-0.12, 0, 0], mouth: [0.8, 0.3, 0] }, 0.08], [0.32, { armL: [-0.2, 0.1, 0.8], foreL: [0, -0.4, 0.7], head: [-0.06, 0, 0], mouth: [0.6, 0.3, 0] }], [0.9, { armL: [-0.2, 0.1, 0.8], foreL: [0, -0.4, 0.7], head: [-0.06, 0, 0], mouth: [0.4, 0.3, 0] }], [1.3, {}]] },
  monocle: { len: 2.2, keys: [[0, {}], [0.45, { armL: [-0.35, -0.02, 0.92], foreL: [0, -0.28, 1.05], head: [0.06, -0.1, -0.06] }], [0.75, { armL: [-0.35, -0.02, 0.98], foreL: [0, -0.28, 1.12], head: [-0.05, -0.1, -0.08], lids: [0.35, 0, 0] }], [1.05, { armL: [-0.35, -0.02, 0.92], foreL: [0, -0.28, 1.05], head: [0.02, -0.1, -0.06] }], [1.5, { armL: [-0.35, -0.02, 0.95], foreL: [0, -0.28, 1.08], head: [-0.02, 0.1, 0.02] }], [2.2, {}]] },
  twirl: { len: 1.6, keys: [[0, {}], [0.3, { armR: [0, 0.4, -0.5], foreR: [-0.3, 0, 0], stick: [-0.5, 0, 0] }], [1.0, { armR: [0, 0.4, -0.5], foreR: [-0.3, 0, 0], stick: [-6.8, 0, 0], head: [0, -0.2, 0.05] }], [1.25, { armR: [0, 0.1, -0.1], stick: [-6.28, 0, 0] }], [1.26, { armR: [0, 0.1, -0.1], stick: [0, 0, 0] }], [1.6, {}]] },
  bounce: { len: 1.0, keys: [[0, {}], [0.18, { body: [0.05, 0, 0] }, -0.012], [0.36, { body: [-0.04, 0, 0], head: [-0.06, 0, 0] }, 0.03], [0.54, { body: [0.05, 0, 0] }, -0.01], [0.72, { body: [-0.03, 0, 0], head: [-0.05, 0, 0] }, 0.026], [1.0, {}]] },
  shrug: { len: 1.5, keys: [[0, {}], [0.3, { armL: [0, 1.1, 0.6], foreL: [0, 0.4, 0.3], armR: [0, -0.4, -0.5], head: [0, 0, 0.16] }, 0.01], [1.0, { armL: [0, 1.1, 0.6], foreL: [0, 0.4, 0.3], armR: [0, -0.4, -0.5], head: [0, 0, 0.18] }, 0.01], [1.5, {}]] },
  talk1: { len: 1.5, keys: [[0, {}], [0.35, { armL: [0, 0.55, 0.35], foreL: [0, 0.2, 0.2], head: [0.05, 0.06, 0.04] }], [0.85, { armL: [0, 0.8, 0.5], foreL: [0, 0.45, 0.1], head: [-0.04, 0, -0.04] }], [1.5, {}]] },
  talk2: { len: 1.4, keys: [[0, {}], [0.3, { armR: [0, 0.35, -0.35], foreR: [-0.2, 0, 0], head: [0.06, -0.08, 0] }, 0.012], [0.5, { armR: [0, 0.35, -0.1], head: [0.08, -0.08, 0] }, -0.004], [1.4, {}]] },
};

// --- Soap bubbles: two shells, the far wall first ----------------------------------------------
const FILM_V = /* glsl */ `
  uniform float uWob; uniform vec4 uStretch; varying vec3 vW, vN, vO;
  vec3 shape(vec3 p){
    float d = sin(p.y * 3.1 + uTime * 1.9) * sin(p.x * 2.3 - uTime * 1.5) * 0.022 + sin(p.z * 3.7 + p.y * 2.0 + uTime * 2.5) * 0.012;
    d += uWob * (sin(p.y * 4.2 + uTime * 19.0) * 0.6 + sin(p.x * 3.4 - p.z * 2.1 + uTime * 25.0) * 0.5) * 0.09;
    float a = dot(p, uStretch.xyz);
    return p * (1.0 + d + uStretch.w * (a * a - 0.33) - uStretch.w * a * 0.35);
  }
  void main(){
    vec3 p = normalize(position), q = shape(p);
    vec3 t = normalize(cross(p, abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b = cross(p, t);
    vN = normalize(mat3(modelMatrix) * cross(shape(normalize(p + t * 0.06)) - q, shape(normalize(p + b * 0.06)) - q));
    vO = p; vW = (modelMatrix * vec4(q, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
const FILM_F = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uTint; uniform float uBack, uPop, uRainbow, uThin; varying vec3 vW, vN, vO;
  void main(){
    vec3 v = normalize(cameraPosition - vW), n = normalize(vN) * (uBack > 0.5 ? -1.0 : 1.0);
    float ndv = sat(dot(n, v)), f = pow(1.0 - ndv, 2.4);
    // The film is thicker at the bottom, drains slowly and swirls; its thickness is its colour.
    vec2 uv = vO.xy * 0.20 + vec2(vO.z * 0.12, uTime * 0.009);
    float a = texture2D(uNoise, uv).r, b = texture2D(uNoise, uv * 1.8 + a * 0.45 - uTime * 0.006).r;
    if (uPop > 0.001 && texture2D(uNoise, vO.xy * 0.7 + vO.z * 0.4).g < uPop * 1.1) discard;
    float th = 0.95 - vO.y * 0.50 + (b - 0.5) * 2.0 + ndv * 0.75;
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (th * vec3(1.0, 1.13, 1.30) + vec3(0.02, 0.36, 0.66)));
    film = mix(uTint, film, uRainbow);
    vec3 light = uSkyCol * 1.0 + uSunCol * 0.38 + 0.10;
    vec3 r = reflect(-v, n), env = mix(uGroundCol, mix(uHorizon, uZenith, sat(r.y)), smoothstep(-0.25, 0.10, r.y));
    vec3 c = film * light * (0.075 + 1.05 * f) + env * (0.02 + 0.34 * f);
    // Highlights shaped like windows, bent around the ball
    vec3 vr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), vu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 h = vec2(dot(n, vr), dot(n, vu)) * (uBack > 0.5 ? -1.0 : 1.0); float rho = length(h), an = atan(h.y, h.x);
    float w = smoothstep(0.100, 0.055, abs(rho - 0.70)) * smoothstep(0.50, 0.36, abs(an - 2.22)) * (1.0 - 0.85 * smoothstep(0.035, 0.015, abs(an - 2.30)));
    w += 0.8 * smoothstep(0.050, 0.030, length((h - vec2(-0.02, 0.72)) * vec2(0.75, 1.3)));
    w += 0.42 * smoothstep(0.045, 0.010, abs(rho - 0.84)) * smoothstep(0.62, 0.20, abs(an + 0.85));
    c += (uSkyCol * 0.5 + uSunCol * 0.45 + 0.12) * w * (uBack > 0.5 ? 0.22 : 0.85);
    c += uSunCol * pow(sat(dot(r, uSunDir)), 420.0) * mix(0.25, 1.5, smoothstep(0.35, 0.8, rho));
    float o = uBack > 0.5 ? 1.0 : clamp(0.03 + 0.34 * f + 0.5 * w, 0.0, 0.9);
    gl_FragColor = vec4(applyFog(c * (uBack > 0.5 ? 0.55 : 1.0) * uThin, vW), o * mix(1.0, uThin, step(uBack, 0.5)));
  }`;
const ball = new THREE.SphereGeometry(1, 48, 32);
class Bubble {
  constructor({ rainbow = 1, tint = "#cfeaf0" } = {}) {
    this.u = { uWob: { value: 0 }, uStretch: { value: new THREE.Vector4(0, 1, 0, 0) }, uPop: { value: 0 }, uRainbow: { value: rainbow }, uThin: { value: 1 }, uTint: { value: new THREE.Color(tint) } };
    this.root = new THREE.Group();
    // Drawn after sky and clouds. The far wall only adds light, so its alpha is free to say "always
    // in colour" for everything seen through the bubble; the near wall is premultiplied.
    for (const back of [1, 0]) {
      const m = new THREE.Mesh(ball, shader({ vertex: FILM_V, fragment: FILM_F, uniforms: { ...this.u, uBack: { value: back } }, side: back ? THREE.BackSide : THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: back ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }));
      m.renderOrder = back ? 65 : 66;
      m.frustumCulled = false;
      this.root.add(m);
    }
  }
}

const JELLY = /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 11) return alb;
    // Darker freckles on the back, tiny air bubbles inside, a smile and two rosy cheeks
    float s = texture2D(uNoise, p.xy * 1.5 + p.zz * 0.9).g, up = smoothstep(-0.1, 0.45, -n.z + n.y * 0.7);
    alb = mix(alb, alb * vec3(0.42, 0.66, 0.80), smoothstep(0.16, 0.10, s) * up * 0.75 * step(0.15, p.y));
    float b = texture2D(uNoise, p.yx * 2.3 + p.z * 1.3 + 0.4).g; alb += vec3(0.30, 0.42, 0.40) * smoothstep(0.085, 0.05, b) * (1.0 - up);
    if (n.z > 0.0 && p.y > 0.66) {
      alb = mix(alb, vec3(0.95, 0.20, 0.30), 0.55 * smoothstep(0.052, 0.012, length((vec2(abs(p.x) - 0.142, p.y - 0.787)) * vec2(1.0, 1.25))));
      alb = drawFace(alb, p, n);
    }
    return alb;
  }`;

/** Boble: an axolotl who dreams with open eyes, adrift in a soap bubble. */
class Boble extends Monster {
  constructor(data, opts = {}) {
    super(data, {
      pattern: JELLY,
      face: { y: 0.768, scale: 0.2, mouthY: 0, mouthW: 0.47, teeth: 0, tongue: 1, front: 0.05, line: 0.028, blushAmount: 0 },
      turn: 5,
      ...opts,
      name: "boble",
      headHeight: 1.0,
      radius: 0.6,
    });
    this.puppet.u.uJelly.value = 1;
    this.wishes({ bubble: [240, 9], carry: [46, 9] });
    this.bubble = this.s.bubble = this.springs.bubble.x = 1;
    this.was = { bubble: 1 };
    this.habits = ["loop", "sigh", "blow"];
    this.restless = [5, 12];
    this.film = new Bubble();
    this.puppet.group.add(this.film.root);
    this.wob = new Spring(0, 60, 4);
    this.drag = new V();
    this.centre = new V(); // where the bubble is, and how big
    this.size2 = 0.6;
    this.glide = 0;
    this.orbit = 0;
    this.spin = 0;
    this.lids = 0.84;
    this.droop = 0.16; // dreamy: the outer corners hang
    this.cheek = 0.12;
    this.j.body.rotation.order = "YXZ";
    for (let i = 0; i < 3; i++) for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const d = this.j[`tip${i}${S}`].position;
      this.jiggle(`gill${i}${S}`, { tip: [d.x, d.y, d.z], k: 46, c: 4.5, max: 0.7 });
      this.jiggle(`tip${i}${S}`, { tip: [d.x, d.y, d.z], k: 40, c: 4, max: 0.8 });
    }
    for (let i = 2; i < 6; i++) this.jiggle(`tail${i}`, { tip: [0, -0.075, -0.02], k: 60, c: 5, max: 0.6 });
  }
  turned(k) {
    this.wob.kick(k === "bubble" ? 9 : 6);
    this.squash.kick(1.4);
  }
  act(dt, v) {
    const { j, t, s } = this,
      c = clamp(s.carry, 0, 1.2),
      ck = clamp(s.carry);
    const g = (this.glide = damp(this.glide, Math.max(smooth(0.5, 3, v), ck * 0.85), 3.2, dt));
    this.phase += dt * lerp(1.7, 6.2, g);
    this.orbit += dt * 0.95 * ck;
    const p = this.phase,
      calm = 1 - g;
    // Adrift: he turns slowly to one side, then to the other, looking at nothing in particular
    const idle = this.lookPoint || this.busy || this.puppet.talk > 0.02 || v > 0.3 ? 0 : 1;
    this.spin = damp(this.spin, idle * Math.sin(t * 0.27) * 1.15, 0.9, dt);
    this.tilt.y = this.spin;
    this.offset.y = (0.17 + 0.05 * Math.sin(t * 1.15)) * (1 - ck) + 0.03 * Math.sin(t * 0.9) * ck;
    this.roll.step(dt, clamp(-this.turnRate * 0.12, -0.5, 0.5));
    const yaw = this.orbit,
      R = 0.70 * c;
    j.body.position.x += Math.sin(yaw) * R;
    j.body.position.z += Math.cos(yaw) * R;
    j.body.position.y += (0.32 + 0.10 * Math.sin(yaw * 2)) * ck + 0.012 * Math.sin(t * 0.8);
    j.body.rotation.set(g * 1.12 + calm * (0.10 + 0.09 * Math.sin(t * 0.71)), wrapAngle(yaw + HALF) * ck, this.roll.x + calm * 0.13 * Math.sin(t * 0.53) + ck * 0.25);
    j.chest.rotation.set(-0.05 * calm, 0, Math.sin(p) * lerp(0.05, 0.10, g));
    j.head.rotation.set(-g * 0.86 + this.headLook.y * 0.8 + 0.05 * Math.sin(t * 0.9), this.headLook.x * 0.8, -Math.sin(p) * 0.06 + Math.sin(t * 0.43) * 0.07 * calm);
    j.hips.rotation.set(-0.10 * calm, 0, -Math.sin(p - 0.6) * lerp(0.07, 0.18, g));
    for (let i = 1; i < 6; i++) j[`tail${i}`].rotation.set(-calm * (0.13 + 0.05 * Math.sin(t * 0.8 - i * 0.5)) + 0.03 * g, 0, -Math.sin(p - 0.9 - i * 0.62) * lerp(0.13, 0.34, g));
    const breath = Math.sin(t * 1.5);
    j.body.scale.set(1 + breath * 0.012, 1 - breath * 0.008, 1 + breath * 0.02);
    // The gills breathe and wave; they also tell how he feels
    const m = this.mood,
      perk = m === "joy" || m === "happy" ? 0.22 : m === "surprised" || m === "scared" ? 0.4 : m === "sad" || m === "cry" ? -0.6 : m === "asleep" || m === "sleepy" ? -0.25 : 0.05;
    this.perk = damp(this.perk ?? 0, perk, 5, dt);
    for (let i = 0; i < 3; i++) for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const w = t * 1.9 - i * 0.8 + (sg > 0 ? 0 : 0.5);
      j[`gill${i}${S}`].rotation.set(g * -0.2, sg * (0.10 * Math.sin(w * 0.8) + g * 0.45), sg * (0.13 * Math.sin(w) + this.perk * (1 - i * 0.2)));
      j[`tip${i}${S}`].rotation.set(0, sg * (0.14 * Math.sin(w * 0.8 - 1) + g * 0.3), sg * (0.20 * Math.sin(w - 1.1) + this.perk * 0.4));
    }
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const w = Math.sin(t * 1.25 + (sg > 0 ? 0 : 1.7)) * calm,
        kick = Math.sin(p * 1.0 + (sg > 0 ? 0 : Math.PI));
      j[`arm${S}`].rotation.set(0.12 * w + g * 0.9, sg * 0.18 * w, sg * (0.22 * w - g * 0.55));
      j[`fore${S}`].rotation.set(g * 0.4, sg * 0.1 * w, sg * (0.18 * Math.sin(t * 1.25 - 0.8) * calm));
      j[`hand${S}`].rotation.set(0.3 * Math.sin(t * 1.25 - 1.2 + sg) * calm, 0, 0);
      j[`leg${S}`].rotation.set(0.16 * kick * lerp(0.6, 1.4, g) + g * 0.85, 0, sg * (0.10 * w - g * 0.35));
      j[`shin${S}`].rotation.set(0.15 + 0.2 * Math.sin(p - 0.8 + (sg > 0 ? 0 : Math.PI)) + g * 0.4, 0, 0);
    }
    // The bubble lags behind, trembles and calms down
    this.wob.step(dt, 0);
    const vx = Math.sin(this.yaw) * this.speed,
      vz = Math.cos(this.yaw) * this.speed;
    this.drag.lerp(vA.set(vx, this.vy, vz), 1 - Math.exp(-5 * dt));
  }
  land(force = 1) {
    this.wob.kick(7 * force);
    super.land(force * 0.5);
  }
  after(dt) {
    super.after(dt);
    this.puppet.u.uMouth.value.x *= 0.72; // a small chin
    const b = this.s.bubble,
      on = clamp(b),
      f = this.film,
      u = f.u,
      z = this.size * this.scaleNow;
    this.size2 = lerp(0.6, 1.1, this.s.carry) * z * (this.bubble < 0.5 ? lerp(1.16, 1, on) : Math.max(0.05, b));
    this.centre.set(this.pos.x, this.pos.y + (this.offset.y + 0.6) * z, this.pos.z);
    f.root.visible = b > 0.02 && !(this.bubble < 0.5 && on < 0.25);
    f.root.position.copy(this.centre);
    f.root.scale.setScalar(this.size2);
    u.uPop.value = this.bubble < 0.5 ? 1 - on : 0;
    u.uWob.value = clamp(Math.abs(this.wob.x), 0, 1.4);
    const d = this.drag.length();
    if (d > 0.05) u.uStretch.value.set(this.drag.x / d, this.drag.y / d, this.drag.z / d, Math.min(0.24, d * 0.045));
    else u.uStretch.value.w = 0;
  }
}
Boble.prototype.moves = {
  wave: { len: 2.4, keys: [[0, {}], [0.4, { armR: [-0.5, 0.35, -1.0], foreR: [0, 0, -0.35], head: [0, 0, 0.16], body: [0, 0, 0.08] }], ...beat(5, 0.65, 0.28, (o) => [{ armR: [-0.5, 0.35, o ? -1.2 : -0.85], foreR: [0, 0, o ? -0.75 : 0.35], handR: [0, 0, o ? -0.4 : 0.4], head: [0, 0, 0.18], body: [0, 0, 0.1] }]), [2.4, {}]] },
  cheer: { len: 2.0, keys: [[0, {}], [0.25, { body: [0.3, 0, 0] }, -0.05], [0.95, both({ armL: [-0.3, 0, 1.5], body: [-3.2, 0, 0], mouth: [0.5, 0, 0] }), 0.08], [1.55, both({ armL: [-0.3, 0, 1.6], body: [-6.28, 0, 0], mouth: [0.6, 0, 0] }), 0.1], [1.56, both({ armL: [-0.3, 0, 1.6], body: [0, 0, 0], mouth: [0.6, 0, 0] }), 0.1], [2.0, {}]] },
  hug: { len: 2.8, loop: [0.6, 2.2], keys: [[0, {}], [0.3, both({ armL: [0, 0.3, 0.7] })], [0.6, both({ armL: [-0.2, -0.75, 0.55], foreL: [0, -0.7, 0], legL: [-0.5, 0, 0], body: [0.2, 0, 0], head: [-0.1, 0, 0.22], lids: [0.95, 0, 0] })], [1.4, both({ armL: [-0.2, -0.85, 0.5], foreL: [0, -0.8, 0], legL: [-0.55, 0, 0], body: [0.22, 0, 0.08], head: [-0.1, 0, 0.28], lids: [0.95, 0, 0] })], [2.2, both({ armL: [-0.2, -0.75, 0.55], foreL: [0, -0.7, 0], legL: [-0.5, 0, 0], body: [0.2, 0, -0.05], head: [-0.1, 0, 0.22], lids: [0.95, 0, 0] })], [2.8, {}]] },
  point: { len: 2.1, keys: [[0, {}], [0.4, { armR: [-0.2, 0.95, -0.7], foreR: [0, 0.2, 0], body: [0, 0.2, 0], head: [0, -0.15, 0.08] }], [1.6, { armR: [-0.2, 1.0, -0.72], foreR: [0, 0.2, 0], body: [0, 0.2, 0], head: [0, -0.15, 0.1] }], [2.1, {}]] },
  laugh: { len: 2.2, loop: [0.3, 1.8], keys: [[0, {}], ...beat(9, 0.3, 0.18, (o) => [both({ armL: [0, -0.6, -0.2], foreL: [0, -0.9, 0], body: [o ? -0.22 : -0.05, 0, o ? 0.07 : -0.07], head: [-0.16, 0, 0], legL: [o ? -0.4 : 0.1, 0, 0], mouth: [0.7, 0, 0], lids: [0.8, 0, 0] }), o ? 0.02 : -0.01]), [2.2, {}]] },
  think: { len: 2.8, loop: [0.5, 2.3], keys: [[0, {}], [0.5, { armR: [-1.1, 0.5, -0.5], foreR: [-0.9, 0.4, 0], body: [-0.12, 0, 0.12], head: [-0.12, 0.15, 0.2] }], [1.4, { armR: [-1.15, 0.5, -0.5], foreR: [-1.0, 0.4, 0], body: [-0.12, 0, -0.1], head: [-0.2, -0.1, 0.12] }], [2.3, { armR: [-1.1, 0.5, -0.5], foreR: [-0.9, 0.4, 0], body: [-0.12, 0, 0.12], head: [-0.12, 0.15, 0.2] }], [2.8, {}]] },
  gasp: { len: 1.5, keys: [[0, {}], [0.15, both({ armL: [0, 0, 1.0], legL: [-0.5, 0, 0.4], body: [-0.3, 0, 0], mouth: [0.8, 0.4, 0] }), 0.06], [0.9, both({ armL: [-0.3, -0.4, 0.8], legL: [-0.3, 0, 0.2], body: [-0.12, 0, 0], mouth: [0.5, 0.4, 0] }), 0.02], [1.5, {}]] },
  loop: { len: 2.6, keys: [[0, {}], [0.4, { body: [0.25, 0, 0] }, -0.03], [2.1, { body: [-6.28, 0, 0], armL: [0, 0, 0.5], armR: [0, 0, -0.5] }], [2.11, { armL: [0, 0, 0.5], armR: [0, 0, -0.5] }], [2.6, {}]] },
  sigh: { len: 2.6, keys: [[0, {}], [0.8, { chest: [-0.12, 0, 0], head: [-0.15, 0, 0.05], lids: [0.4, 0, 0] }, 0.03], [1.6, { chest: [0.1, 0, 0], head: [0.14, 0, 0.1], mouth: [0.18, 0.5, 0], lids: [0.75, 0, 0] }, -0.03], [2.6, {}]] },
  blow: { len: 2.0, keys: [[0, {}], [0.5, { head: [-0.1, 0, 0], chest: [-0.1, 0, 0] }], [0.9, both({ armL: [-0.8, -0.5, 0.2], head: [0.08, 0, 0], mouth: [0.4, 0.7, 0] })], [1.4, both({ armL: [-0.8, -0.3, 0.4], head: [0.05, 0, 0], mouth: [0.3, 0.7, 0] })], [2.0, {}]] },
};

const SNOWY = /* glsl */ `
  uniform float uShy, uMum;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 1) { // shy: cheeks on fire, and a smile that wobbles
      float side = abs(p.x);
      alb = mix(alb, vec3(0.93, 0.20, 0.32), uShy * 0.55 * smoothstep(0.110, 0.015, length(vec2(side - 0.205, (p.y - 1.605) * 1.2))));
      if (uMum > 0.0 && n.z > 0.0) {
        float w = 0.066, t = p.x / w, k = 5.4, a = 0.9 * sin(uTime * 2.1);
        float y = 1.570 + 0.019 * (t * t - 0.5) + 0.0062 * sin(t * k + a) * (1.0 - 0.3 * t * t), sl = (0.038 * t + 0.0062 * k * cos(t * k + a)) / w;
        float d = max(abs(p.y - y) / sqrt(1.0 + sl * sl) - 0.0092, side - w);
        d = min(d, length(vec2(side - w, p.y - 1.5795 - 0.0043 * sin(sign(p.x) * k + a))) - 0.0125);
        alb = mix(alb, vec3(0.018, 0.010, 0.022), smoothstep(0.75, -0.75, d / max(fwidth(d), 1e-5)) * uMum * 0.92);
      }
      return alb;
    }
    if (id == 5) { // the scarf: cream stripes across, and two bands at each end
      float a = atan(p.x, p.z - 0.62) / 0.42, e = p.y < 1.26 ? 1.0 : 0.0;
      float s = mix(smoothstep(0.17, 0.14, abs(fract(a) - 0.5)), smoothstep(0.019, 0.013, abs(abs(p.y - (p.x < -0.17 ? 1.085 : 1.150)) - 0.034)), e);
      return mix(alb, vec3(0.80, 0.70, 0.48) * (alb.r / 0.58), s);
    }
    if (id != 0 || alb.r < 0.4) return alb;
    // Snow glitters, here and there, as you walk past it
    float g = texture2D(uNoise, p.xy * 0.83 + p.zz * vec2(0.41, 0.77)).b, k = texture2D(uNoise, p.zy * 0.71 + p.xx * 0.53).b;
    float tw = sin(uTime * 1.3 + g * 610.0 + dot(cameraPosition, vec3(2.1, 3.7, 1.7)));
    alb *= mix(vec3(0.86, 0.93, 1.05), vec3(1.03, 1.02, 1.0), smoothstep(0.3, 0.7, texture2D(uNoise, p.xy * 0.22 + p.z * 0.17).r));
    return alb + vec3(1.5, 1.7, 2.0) * step(0.93, g) * step(0.6, k) * smoothstep(0.9, 1.0, tw);
  }`;

/** Poses for hands that are placed (see reach): offset and turn for the left one, mirrored for the right. */
const hands = (at, turn = [0, 0, 0], rest = {}) => ({ HL: at, HR: [-at[0], at[1], at[2]], HLr: turn, HRr: [turn[0], -turn[1], -turn[2]], ...rest });

const LINGER = 1.5;

/** Fnug: a snow hill with feet, and terribly shy. */
class Fnug extends Monster {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.4,
      furClump: 0.42,
      furRoot: 0.66,
      pattern: SNOWY,
      face: { y: 1.575, scale: 0.44, mouthY: 0, mouthW: 0.17, teeth: 0, tongue: 0.7, front: 0.05, line: 0.021, blushAmount: 0 },
      gait: { walk: 1.7, run: 3.8 },
      turn: 3.5,
      ...opts,
      name: "fnug",
      headHeight: 1.75,
      radius: 1.3,
    });
    this.puppet.furReach = 3; // long fur is seen from far away
    this.wishes({ shy: [300, 27], peek: 9, hill: [46, 10] });
    this.shyU = this.puppet.u.uShy = { value: 0 };
    this.mumU = this.puppet.u.uMum = { value: 0 };
    this.up = { L: new Spring(0, 300, 27), R: new Spring(0, 300, 27) }; // hands in front of the face ...
    this.down = { L: new Spring(1, 120, 17), R: new Spring(1, 120, 17) }; // ... or slid down below the eyes
    this.linger = 0;
    this.cower = 0;
    this.rise = 0;
    this.eek = 9;
    this.flit = new Spring(0, 210, 11); // the robin
    this.habits = ["glance", "toe", "sigh", "count"];
    this.restless = [3, 8];
    this.belly = new Spring(0, 70, 5);
    this.lag = new V(); // the long fur has a will of its own
    this.lagV = new V();
    this.chirp = 0;
    this.cheek = 0.08;
    for (const [n, x, z] of [["F", 0, 1], ["B", 0, -1], ["L", 1, 0], ["R", -1, 0]]) {
      this.jiggle("mid" + n, { tip: [x * 0.5, 0, z * 0.5], k: 46, c: 3.6, max: 0.34 });
      this.jiggle("low" + n, { tip: [x * 0.45, -0.2, z * 0.45], k: 34, c: 3, max: 0.4 });
    }
    this.jiggle("tuft", { tip: [0, 0.22, -0.04], k: 130, c: 5, max: 0.4 }).jiggle("tuft2", { tip: [0, 0.3, -0.06], k: 110, c: 4, max: 0.5 });
    this.jiggle("brow", { tip: [0, -0.12, 0.12], k: 150, c: 7, max: 0.35 });
    this.jiggle("endA", { tip: [-0.08, -0.35, 0.05], k: 60, c: 4.5, max: 0.8 }).jiggle("endB", { tip: [0.02, -0.25, 0.06], k: 70, c: 4.5, max: 0.8 });
  }
  turned(k, on) {
    if (k === "shy" && on) {
      // Eek! A tiny jump, and the hands fly up
      this.linger = 0;
      this.eek = 0;
      this.hopStretch(0.5);
      this.soon(0.05, () => this.flit.kick(4));
      this.soon(0.24, () => {
        this.land(0.5);
        this.belly.kick(-1.6);
      });
    } else if (k !== "hill" && !on && this.shy < 0.5 && this.peek < 0.5) this.linger = LINGER;
    if (k !== "hill") return;
    this.hopStretch(0.35);
    this.soon(on ? 0.42 : 0.3, () => {
      this.land(on ? 0.75 : 0.3);
      this.belly.kick(on ? -3 : -1.2);
    });
  }
  gesture(name, o) {
    if (name === "hug") this.shy = this.peek = 0; // in somebody's arms there is nothing to hide from
    return super.gesture(name, o);
  }
  /**
   * Where the hands are on their way to. They fly up at once; but they come down in two goes: first
   * the eyes look over the fingertips, then he flinches, and only then he dares to let go.
   */
  shyHands(dt) {
    const now = this.active.find((a) => !a.out),
      free = !!now?.g.free, // these need the hands for something else
      cower = now?.name === "cower" && now.t < now.g.len - 0.5 ? 1 : 0,
      shy = free ? 0 : clamp(+this.shy),
      peek = free ? 0 : clamp(+this.peek);
    this.linger = free ? 0 : Math.max(0, this.linger - dt);
    this.eek += dt;
    const T = LINGER - this.linger,
      wait = this.linger > 0,
      over = Math.max(shy, peek, cower, wait ? 1 : 0),
      slid = over < 0.01 ? 1 : !wait || shy > 0 || cower ? 0 : T < 0.15 ? 0 : T > 0.75 && T < 0.98 ? 0.5 : 1;
    for (const S of ["L", "R"]) {
      const up = this.up[S],
        down = this.down[S],
        low = Math.max(slid, S === "L" ? peek : 0);
      up.k = over > up.x ? 300 : free ? 70 : 20;
      up.c = over > up.x ? 27 : free ? 16 : 8.6;
      down.k = low < down.x ? 340 : peek ? 130 : 60;
      down.c = low < down.x ? 31 : peek ? 18 : 14;
      up.step(dt, over);
      down.step(dt, low);
    }
    this.cower = damp(this.cower, shy, shy > this.cower ? 15 : 2.6, dt);
    this.rise = damp(this.rise, peek * (1 - shy), 6, dt);
    this.flit.step(dt, 0);
    return { cover: clamp(Math.max(this.up.L.x, this.up.R.x)), shy: this.cower, rise: this.rise };
  }
  act(dt, v) {
    const { j, t, s, move } = this,
      still = 1 - move,
      h = s.hill,
      hk = clamp(h),
      { cover, shy, rise } = this.shyHands(dt);
    const w = this.waddle(dt, v, { step: 0.86, lift: 0.2, foot: 0.34, fast: 1.5 });
    this.belly.step(dt, 0);
    const b = this.belly.x,
      breath = Math.sin(t * 1.05) * (0.6 + 0.4 * still),
      lean = this.lean.step(dt, clamp(v * 0.03 + this.accel * 0.01, -0.2, 0.25) * (1 - this.air)),
      roll = this.roll.step(dt, clamp(-this.turnRate * 0.05, -0.2, 0.2)),
      sway = Math.sin(t * 0.62) * still * (1 - hk),
      shiver = Math.sin(t * 38) * shy * 0.004,
      rock = Math.sin(t * 2.1) * shy * still, // he rocks himself a little while he waits
      eek = this.eek < 0.26 ? Math.sin((this.eek / 0.26) * Math.PI) : 0,
      K = this.K;
    // Each step: over to one side, up a little, and down with a soft thud that runs through all the fluff
    j.body.position.x += w.side * 0.15 + sway * 0.035 + shiver + rock * 0.02;
    j.body.position.y += w.up * lerp(0.07, 0.13, this.run) + b * 0.10 - h * 0.30 - shy * 0.15 + rise * 0.07 + eek * 0.13 + Math.abs(sway) * -0.012;
    j.body.rotation.set(lean + (this.grounded ? 0 : clamp(-this.vy * 0.03, -0.2, 0.2)), w.twist * 0.10, -w.side * 0.085 + roll - sway * 0.018 - rock * 0.022);
    const sq = b * 0.10 + breath * 0.011 - shy * 0.08 + rise * 0.07;
    j.torso.scale.set((1 - sq * 0.55 + breath * 0.004) * lerp(1, 1.20, h), (1 + sq) * lerp(1, 0.60, h), (1 - sq * 0.55 + breath * 0.008) * lerp(1, 1.16, h));
    j.torso.rotation.set(breath * 0.008 + shy * 0.02 + rise * 0.05, w.twist * -0.08 + this.headLook.x * 0.35, w.side * 0.04 + sway * 0.02 + h * 0.04);
    // He keeps his head down and looks up from under the fringe
    j.head.rotation.set(0.05 - lean * 0.6 + this.headLook.y * 0.6 + cover * K.bow - this.down.L.x * cover * 0.12 + breath * 0.012 - b * 0.05 + hk * 0.16, this.headLook.x * 0.6 - w.twist * 0.05 + Math.sin(t * 0.37) * 0.05 * still * (1 - cover) * (1 - hk), w.side * 0.06 - sway * 0.02 + s.peek * 0.09 + rise * 0.05 + rock * 0.03);
    j.head.position.y += -shy * 0.04 - h * 0.12 + b * 0.05;
    j.head.scale.setScalar(1 - shy * 0.02);
    // Behind the hands the little face comes forward, so that nose, mouth and cheeks can be seen
    j.face.position.z += cover * K.face[1] - hk * 0.62;
    j.face.position.y += cover * K.face[0] - hk * 0.08;
    j.face.scale.setScalar(1 + cover * K.face[2] - hk * 0.35);
    j.brow.rotation.x += hk * 0.55 - this.puppet.f.browY * 0.8;
    j.brow.position.y += cover * K.brow[0] - hk * 0.18;
    j.brow.position.z += cover * K.brow[1];
    j.brow.scale.setScalar(1 + cover * 0.22);
    j.scarf.scale.setScalar(1 - hk * 0.36);
    j.scarf.position.z -= hk * 0.12;
    j.scarf.position.y += cover * K.scarf[0];
    j.scarf.position.z += cover * K.scarf[1];
    j.tuft.rotation.x -= hk * 0.9;
    j.tuft.scale.setScalar(1 - hk * 0.5);
    for (const S of ["L", "R"]) {
      const leg = j["leg" + S];
      leg.position.z -= hk * 0.62 + shy * 0.03;
      leg.rotation.y -= (S === "L" ? 1 : -1) * shy * 0.38; // toes together
      leg.position.y += hk * 0.42 + shy * 0.15 - rise * 0.07 - (this.air > 0.01 ? this.air * 0.12 : 0);
      leg.scale.setScalar(1 - hk * 0.4);
      leg.rotation.x += this.air * 0.35;
    }
    // Somebody lives on top of him
    if (t > this.chirp) {
      this.chirp = t + 0.4 + Math.random() * 1.9;
      this.peep = [(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 0.7];
    }
    const r = (this.peepNow ||= [0, 0, 0]);
    for (let i = 0; i < 3; i++) r[i] = damp(r[i], this.peep?.[i] ?? 0, 26, dt);
    j.birdHead.rotation.set(r[0], r[1], r[2]);
    j.bird.rotation.set(w.up * -0.1, 0.35, -w.side * 0.1);
    j.bird.position.y += Math.abs(b) * 0.12 + Math.max(0, this.flit.x);
  }
  finish() {
    // Hands: folded over the tummy with thumbs going round, or in front of the eyes
    const { j, s, t, K } = this,
      P = this.pose,
      hk = clamp(s.hill),
      torso = j.torso.userData.bind,
      head = j.head.userData.bind;
    j.head.updateMatrix();
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const q = P["H" + S],
        r = P[`H${S}r`],
        up = clamp(this.up[S].x, 0, 1.08),
        c = clamp(up),
        d = this.down[S].x,
        idle = 1 - c;
      const at = vA.set(sg * (0.225 + 0.012 * Math.sin(t * 1.05)), 1.0 + (sg > 0 ? 0.05 : -0.03) + 0.02 * Math.sin(t * 1.05 + 0.4), 1.555 + (sg > 0 ? -0.035 : 0.05));
      at.y += this.run * 0.06 - this.belly.x * 0.06;
      if (q) at.add(vB.fromArray(q));
      at.sub(torso);
      eA.set(r?.[0] ?? 0, r?.[1] ?? 0, sg * 1.28 + (r?.[2] ?? 0));
      qA.setFromEuler(eA);
      if (c > 0.001) {
        const e = ease.inOut(c);
        vB.set(sg * lerp(K.eye[0], K.low[0], d), lerp(K.eye[1], K.low[1], d), lerp(K.eye[2], K.low[2], d)).sub(head).applyMatrix4(j.head.matrix);
        at.lerp(vB, e + (up - c));
        at.z += Math.sin(Math.PI * c) * 0.09; // not through the scarf
        qB.setFromEuler(eA.set(lerp(K.turn[0], K.turn2[0], d), sg * lerp(K.turn[1], K.turn2[1], d), sg * lerp(K.turn[2], K.turn2[2], d)));
        qA.slerp(qB.premultiply(j.head.quaternion), e);
      }
      if (hk > 0.001) at.lerp(vB.set(sg * 0.42, 1.0, 0.62).sub(torso), hk);
      vC.set(sg * lerp(0.9, K.pole[0], c), lerp(-0.75, K.pole[1], c), lerp(-0.15, K.pole[2], c));
      this.reach(S, at, qA, vC);
      j["hand" + S].scale.setScalar((1 - hk * 0.4) * lerp(1, K.hand, c));
      // Fingers: they rest on each other, spread in front of the eyes, and the thumbs twiddle
      const f = (i) => j[`f${i}${S}`],
        open = c * (K.spread + 0.10 * Math.sin(Math.PI * clamp(d)) + 0.02 * Math.sin(t * 5 + sg)),
        curl = -0.28 * idle * (1 - Math.min(1, this.playing("wave") + this.playing("cheer") + this.playing("hug")));
      f(0).rotation.x += curl;
      f(1).rotation.x += curl * 1.1;
      f(2).rotation.x += curl * 1.2;
      f(0).rotation.z -= sg * open;
      f(2).rotation.z += sg * open;
      const th = j["thumb" + S];
      th.rotation.x += idle * (0.32 * Math.sin(t * 2.6 + (sg > 0 ? 0 : Math.PI)) - 0.1);
      th.rotation.z += -sg * idle * (0.22 * Math.cos(t * 2.6 + (sg > 0 ? 0 : Math.PI)) - 0.25) - sg * c * K.thumb;
    }
  }
  /** Gasps and giggles need the ordinary mouth. */
  busyMouth() {
    return clamp((this.pose.mouth?.[0] ?? 0) * 4);
  }
  after(dt) {
    super.after(dt);
    const { s, puppet, K } = this,
      u = puppet.u,
      hide = clamp(s.hill * 1.6),
      cover = clamp(Math.max(this.up.L.x, this.up.R.x)),
      mum = cover * (1 - hide) * (1 - smooth(0.04, 0.2, puppet.talkSmooth.x)) * (1 - this.busyMouth());
    puppet.eyes.forEach((m, i) => {
      const k = m.material.uniforms,
        S = i ? "R" : "L",
        over = clamp(this.up[S].x),
        d = clamp(this.down[S].x),
        shut = smooth(0.4, 0.75, over * (1 - d)), // squeezed shut behind the hand
        wide = over * d;
      k.uEye.value.z *= (1 - shut) * lerp(1, 1.2, wide) * (1 - hide);
      m.userData.sq = [1, 1, 1].map((x, n) => (x + wide * (K.big + this.rise * 0.14)) * (n === 2 ? 1 - shut * 0.45 : 1));
      m.visible = hide < 0.98;
    });
    // An embarrassed little smile that will not keep still, and warm cheeks
    this.shyU.value = cover * (1 - hide);
    u.uMouth2.value.w = this.puppet.faceDef.line * (1 - smooth(0.2, 0.6, mum));
    this.mumU.value = smooth(0.4, 0.8, mum);
    // The fluff follows late, and swings on when he has stopped
    const B = puppet.u.uFurBend.value,
      side = vA.set(Math.sin(this.yaw) * this.speed, this.vy * 0.7 + this.belly.v * 0.12, Math.cos(this.yaw) * this.speed).multiplyScalar(-0.42),
      n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n;
    // The waddle throws it from side to side
    const sw = Math.cos(this.phase) * this.move * 1.1;
    side.x -= Math.cos(this.yaw) * (sw - this.turnRate * 0.5);
    side.z += Math.sin(this.yaw) * (sw - this.turnRate * 0.5);
    side.clampLength(0, 1.7);
    for (let i = 0; i < n; i++) {
      this.lagV.addScaledVector(vB.copy(side).sub(this.lag), 30 * h).multiplyScalar(Math.exp(-3.4 * h));
      this.lag.addScaledVector(this.lagV, h);
    }
    B.copy(this.lag);
  }
}
/**
 * The shy pose, measured on the resting figure (left side): the wrist and its turn with the palm on
 * the eye, the same with the hand slid down to the cheek, and where the elbow points. Behind the
 * hands the face grows and comes forward ([up, forward, bigger]), and fringe and scarf make room.
 */
Fnug.prototype.K = { eye: [0.245, 1.715, 1.4], turn: [0.08, 0, 0.12], low: [0.27, 1.3, 1.43], turn2: [-0.1, 0, 0.3], pole: [1, 0.1, -0.1], hand: 0.96, spread: 0.24, thumb: 0.2, face: [0.055, 0.08, 0.33], brow: [0.03, 0.09], scarf: [0.01, 0.07], bow: -0.13, big: 0.28 };
const vC = new V();
Fnug.prototype.moves = {
  // Everything he does, he does carefully, as if somebody might be asleep
  wave: { free: true, len: 3.0, keys: [[0, {}], [0.6, { HL: [0.42, 0.62, 0.02], HLr: [0, 3.0, -1.3], head: [0.06, 0, 0.12] }], ...beat(6, 0.85, 0.24, (o) => [{ HL: [0.42 + (o ? 0.05 : -0.05), 0.64, 0.02], HLr: [0, 3.0, o ? -1.62 : -1.0], head: [0.06, 0, 0.14] }]), [3.0, {}]] },
  cheer: { free: true, len: 2.6, keys: [[0, {}], [0.35, hands([0.05, -0.1, 0.05], [0, 0, 0], { body: [0.05, 0, 0] }), -0.1], [0.8, hands([0.72, 1.25, -0.55], [0, 3.0, -1.6], { head: [-0.14, 0, 0], mouth: [0.5, 0, 0] }), 0.12], [1.2, hands([0.8, 1.0, -0.5], [0, 3.0, -1.9], { mouth: [0.4, 0, 0] }), -0.04], [1.6, hands([0.70, 1.28, -0.55], [0, 3.0, -1.5], { head: [-0.14, 0, 0.05], mouth: [0.5, 0, 0] }), 0.1], [2.6, {}]] },
  hug: { free: true, len: 3.6, loop: [1.0, 2.7], keys: [[0, {}], [0.5, hands([0.62, 0.3, 0.05], [0, 0.5, -0.9], { head: [-0.04, 0, 0] })], [1.0, hands([0.06, 0.22, 0.38], [0.2, 0.25, -0.1], { torso: [0.12, 0, 0], head: [0.12, 0, 0.12], lids: [0.95, 0, 0] })], [1.8, hands([0.02, 0.24, 0.34], [0.2, 0.25, 0], { torso: [0.14, 0, 0.03], head: [0.14, 0, 0.15], lids: [1, 0, 0] })], [2.7, hands([0.06, 0.22, 0.38], [0.2, 0.25, -0.1], { torso: [0.12, 0, -0.02], head: [0.12, 0, 0.12], lids: [0.95, 0, 0] })], [3.6, {}]] },
  point: { free: true, len: 2.8, keys: [[0, {}], [0.6, { HR: [-0.3, 0.36, 0.34], HRr: [1.35, 0, 1.28], f0R: [-1.5, 0, 0], f2R: [-1.5, 0, 0], thumbR: [0, 0, -0.5], torso: [0, 0.08, 0], head: [0.02, 0.05, 0.06] }], [2.1, { HR: [-0.3, 0.38, 0.36], HRr: [1.35, 0, 1.28], f0R: [-1.5, 0, 0], f2R: [-1.5, 0, 0], thumbR: [0, 0, -0.5], torso: [0, 0.08, 0], head: [0.02, 0.05, 0.08] }], [2.8, {}]] },
  // A whispered giggle behind both hands
  laugh: { len: 2.8, loop: [0.5, 2.2], keys: [[0, {}], ...beat(11, 0.5, 0.16, (o) => [hands([-0.10, 0.36, -0.14], [-0.1, 0, -0.75], { head: [o ? 0.10 : 0.02, 0, 0.05], torso: [o ? 0.035 : -0.02, 0, 0], lids: [0.85, 0, 0] }), o ? 0.018 : -0.012]), [2.8, {}]] },
  think: { len: 3.2, loop: [0.7, 2.5], keys: [[0, {}], [0.7, { HR: [0.06, 0.27, -0.06], HRr: [-0.1, 0.35, 0.95], head: [0.03, -0.14, -0.12] }], [1.6, { HR: [0.06, 0.29, -0.06], HRr: [-0.1, 0.35, 0.85], f0R: [-0.2, 0, 0], head: [-0.03, -0.18, -0.15] }], [2.5, { HR: [0.06, 0.27, -0.06], HRr: [-0.1, 0.35, 0.95], head: [0.03, -0.14, -0.12] }], [3.2, {}]] },
  gasp: { len: 2.0, keys: [[0, {}], [0.16, hands([0.16, 0.42, -0.02], [0, 2.6, -1.1], { torso: [-0.10, 0, 0], head: [-0.1, 0, 0], mouth: [0.7, 0.2, 0] }), 0.12], [0.5, hands([0.14, 0.33, -0.12], [-0.1, 0.4, -1.0], { torso: [-0.05, 0, 0], mouth: [0.5, 0.3, 0] })], [1.4, hands([0.14, 0.33, -0.12], [-0.1, 0.4, -1.0], { torso: [-0.05, 0, 0], mouth: [0.35, 0.3, 0] })], [2.0, {}]] },
  // The hands go over the eyes, just as when he is shy (see shyHands)
  cower: { len: 2.4, loop: [0.4, 2.0], keys: [[0, {}], [0.4, { head: [0.12, 0, 0], torso: [0.06, 0, 0] }, -0.06], ...beat(12, 0.5, 0.12, (o) => [{ head: [0.12, o ? 0.03 : -0.03, 0], torso: [0.06, 0, o ? 0.012 : -0.012] }, -0.06]), [2.4, {}]] },
  shrug: { free: true, len: 2.2, keys: [[0, {}], [0.5, hands([0.34, 0.12, 0.04], [0.5, 2.3, -0.9], { head: [0, 0, 0.14] }), 0.03], [1.5, hands([0.34, 0.12, 0.04], [0.5, 2.3, -0.9], { head: [0, 0, 0.16] }), 0.03], [2.2, {}]] },
  bow: { len: 2.4, keys: [[0, {}], [0.7, { torso: [0.24, 0, 0], head: [0.2, 0, 0], lids: [0.8, 0, 0] }], [1.5, { torso: [0.25, 0, 0], head: [0.2, 0, 0], lids: [0.8, 0, 0] }], [2.4, {}]] },
  give: { free: true, len: 2.4, keys: [[0, {}], [0.6, hands([-0.02, 0.10, 0.36], [1.1, 0, -1.0], { torso: [0.08, 0, 0], head: [0.05, 0, 0] })], [1.7, hands([-0.02, 0.10, 0.40], [1.1, 0, -1.0], { torso: [0.10, 0, 0], head: [0.05, 0, 0] })], [2.4, {}]] },
  talk1: { len: 2.0, keys: [[0, {}], [0.5, { HL: [0.12, 0.14, 0.05], HLr: [0.3, 0.9, -0.7], head: [0.05, 0.05, 0.04] }], [1.2, { HL: [0.16, 0.08, 0.05], HLr: [0.3, 1.2, -0.7], head: [-0.02, 0, -0.03] }], [2.0, {}]] },
  talk2: { len: 2.2, keys: [[0, {}], [0.6, hands([0.04, 0.1, 0.04], [0, 0, -0.4], { head: [0.08, -0.06, 0.06] })], [1.4, hands([-0.02, 0.04, 0.04], [0, 0, 0.1], { head: [0, 0.04, 0] })], [2.2, {}]] },
  glance: { len: 3.0, keys: [[0, {}], [0.5, { head: [0.10, -0.42, 0.05], torso: [0, -0.08, 0] }], [1.2, { head: [0.12, -0.44, 0.06], torso: [0, -0.08, 0], lids: [0.2, 0, 0] }], [1.6, { head: [0.04, 0.08, -0.04] }], [2.2, { head: [0.16, 0, 0.02], lids: [0.35, 0, 0] }], [3.0, {}]] },
  toe: { len: 3.2, keys: [[0, {}], [0.6, { legR: [0.35, 0.3, 0], torso: [0, 0.05, 0.03], head: [0.22, -0.12, 0] }], ...beat(5, 0.95, 0.35, (o) => [{ legR: [0.35, o ? -0.35 : 0.35, 0], torso: [0, 0.05, 0.03], head: [0.24, o ? -0.1 : -0.18, 0] }]), [3.2, {}]] },
  sigh: { len: 3.0, keys: [[0, {}], [1.0, { torso: [-0.05, 0, 0], head: [-0.10, 0, 0] }, 0.06], [1.8, { torso: [0.05, 0, 0], head: [0.16, 0, 0.05], mouth: [0.3, 0.2, 0], lids: [0.5, 0, 0] }, -0.05], [3.0, {}]] },
  count: { len: 3.4, keys: [[0, {}], [0.6, { HL: [0.02, 0.22, 0.05], HLr: [-0.2, 0, -1.2], head: [0.2, 0.12, 0.08] }], [1.0, { HL: [0.02, 0.22, 0.05], HLr: [-0.2, 0, -1.2], f0L: [-0.9, 0, 0], head: [0.22, 0.12, 0.08] }], [1.5, { HL: [0.02, 0.22, 0.05], HLr: [-0.2, 0, -1.2], f0L: [-0.9, 0, 0], f1L: [-0.9, 0, 0], head: [0.2, 0.12, 0.04] }], [2.0, { HL: [0.02, 0.22, 0.05], HLr: [-0.2, 0, -1.2], f0L: [-0.9, 0, 0], f1L: [-0.9, 0, 0], f2L: [-0.9, 0, 0], head: [0.24, 0.12, 0.1] }], [2.6, { HL: [0.02, 0.2, 0.05], HLr: [-0.2, 0, -1.2], head: [0.1, 0, -0.05] }], [3.4, {}]] },
};

const NIGHTSKY = /* glsl */ `
  uniform sampler2D uTag;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 9) {
      float f = texture2D(uNoise, p.zy * 0.23 + p.xx * vec2(0.17, 0.11)).r, side = abs(p.x);
      alb *= 0.80 + 0.40 * f;
      // Tabby shadows across back and thighs
      float s = sin(p.z * 5.2 + f * 6.0 + side * 1.7 + p.y * 0.6), up = smoothstep(1.5, 2.9, p.y) * smoothstep(2.3, 1.6, p.z);
      alb *= 1.0 - 0.46 * smoothstep(0.25, 0.95, s) * up;
      // Along the back the night itself shines through: a milky way with freckles that are really stars
      vec2 q = mix(p.zy, p.zx, smoothstep(0.45, 0.80, n.y));
      float k = texture2D(uNoise, q * 0.31 + 0.13).g, k2 = texture2D(uNoise, q.yx * 0.83 + 0.4).g, m = texture2D(uNoise, q * 0.09 + 0.4).r, back = smoothstep(2.55, 3.35, p.y) * smoothstep(1.7, 0.9, p.z);
      float way = smoothstep(0.42, 0.72, texture2D(uNoise, vec2(p.z * 0.10, p.x * 0.16 + 0.2)).r) * back;
      alb += mix(vec3(0.05, 0.07, 0.30), vec3(0.24, 0.04, 0.26), smoothstep(0.35, 0.65, m)) * way * 0.55;
      float star = smoothstep(0.085, 0.035, k) * smoothstep(0.40, 0.52, m) + 0.55 * smoothstep(0.07, 0.03, k2) * smoothstep(0.55, 0.45, m);
      star *= smoothstep(2.1, 2.8, p.y) * smoothstep(2.0, 1.2, p.z);
      return alb + vec3(0.62, 0.56, 1.10) * star * (0.75 + 0.35 * sin(uTime * 1.7 + m * 70.0)) * (1.0 + 9.0 * uNight);
    }
    if (id == 0 && p.y > 3.25 && abs(p.x) > 0.6) { // veins in the wings
      float a = texture2D(uNoise, p.xz * vec2(0.13, 0.10)).r, b = texture2D(uNoise, p.xz * 0.31 + 0.3).r;
      return alb * (1.0 - 0.34 * smoothstep(0.045, 0.0, abs(a - 0.5)) - 0.20 * smoothstep(0.04, 0.0, abs(b - 0.52))) * (0.86 + 0.28 * b);
    }
    if (id == 12) { // old leather, sewn by hand
      vec3 q = p - vec3(0.0, 3.58, 1.62), ax = vec3(0.0, 0.7660, 0.6428); float h = dot(q, ax); vec3 r = q - ax * h; float a = atan(r.x, dot(r, vec3(0.0, -0.6428, 0.7660)));
      float w = texture2D(uNoise, vec2(a * 0.35, h * 0.9)).r; alb *= 0.55 + 0.85 * w; alb *= 1.0 - 0.45 * smoothstep(0.03, 0.0, abs(abs(h) - 0.082));
      return mix(alb, vec3(0.62, 0.48, 0.28), smoothstep(0.013, 0.007, abs(abs(h) - 0.103)) * smoothstep(0.36, 0.30, abs(fract(a * 9.0) - 0.5)));
    }
    if (id == 6 && p.z > 2.0) { // the tag, engraved long ago
      vec2 t = p.xy - vec2(0.0, TAGY), q = t * 2.5 + 0.5; float r = length(t), in_ = step(r, 0.185);
      float l = max(smoothstep(0.006, 0.002, abs(r - 0.186)), texture2D(uTag, q).r * in_), lit = texture2D(uTag, q + vec2(-0.004, 0.007)).r * in_;
      return alb * (1.0 - 0.8 * l + 0.45 * max(0.0, lit - l)) * (0.86 + 0.3 * texture2D(uNoise, p.xy * 1.7).r);
    }
    return alb;
  }`;

/** What a boy once had engraved for his best friend: a child can spell its way through it. */
let tag = null;
function engraving() {
  if (tag) return tag;
  const c = document.createElement("canvas"),
    x = c.getContext("2d"),
    draw = () => {
      x.fillStyle = "#000";
      x.fillRect(0, 0, 512, 512);
      x.fillStyle = "#fff";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.font = '700 92px Grandstander, "Trebuchet MS", sans-serif';
      for (const [text, y] of [["GEORGS", 206], ["BEDSTE", 292], ["VEN", 378]]) x.fillText(text, 256, y);
      x.beginPath(); // a heart above the words
      x.moveTo(256, 158);
      x.bezierCurveTo(206, 124, 216, 84, 240, 86);
      x.bezierCurveTo(250, 87, 256, 96, 256, 102);
      x.bezierCurveTo(256, 96, 262, 87, 272, 86);
      x.bezierCurveTo(296, 84, 306, 124, 256, 158);
      x.fill();
      tag.needsUpdate = true;
    };
  c.width = c.height = 512;
  tag = new THREE.CanvasTexture(c);
  tag.anisotropy = 4;
  draw();
  document.fonts?.load("700 92px Grandstander").then(draw, () => {});
  return tag;
}

const X1 = new V(1, 0, 0),
  Y1 = new V(0, 1, 0),
  Z1 = new V(0, 0, 1),
  qC = new THREE.Quaternion(),
  qD = new THREE.Quaternion(),
  ONE = new THREE.Quaternion();
/** The turn that takes direction `from` (its upper side facing up) to `to`, upper side facing `up`. */
function aim(from, to, up) {
  const base = (d, u) => {
    const x = d.clone().normalize(),
      y = u.clone().addScaledVector(x, -x.dot(u)).normalize();
    return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y));
  };
  return new THREE.Quaternion().setFromRotationMatrix(base(to, up).multiply(base(from, Y1).transpose()));
}
const D = (x, y, z) => new V(x, y, z);
/** Where the bones of a left wing point: [direction, where its upper side faces]. Seen from the chest. */
const WINGS = {
  fold: { wing: [D(0.32, 0.12, -0.94), D(0.9, 0.42, 0.3)], wing2: [D(-0.01, 0.03, 1.0), D(0.95, 0.3, 0)], rib1: [D(0.03, -0.46, -0.89), D(1, 0.1, 0)], rib2: [D(0.02, -0.33, -0.94), D(1, 0.12, 0)], rib3: [D(0, -0.20, -0.98), D(1, 0.16, 0)], rib4: [D(-0.06, -0.07, -0.99), D(0.95, 0.3, 0)] },
  // Wings up and half open: look how big I am
  mantle: { wing: [D(0.62, 0.72, -0.30), D(-0.5, 0.6, 0.6)], wing2: [D(0.62, 0.70, 0.36), D(-0.6, 0.6, 0.5)], rib1: [D(0.80, 0.52, -0.30), D(-0.45, 0.75, 0.45)], rib2: [D(0.80, 0.02, -0.60), D(-0.1, 0.8, 0.5)], rib3: [D(0.55, -0.32, -0.76), D(0.2, 0.85, 0.4)], rib4: [D(0.18, -0.48, -0.85), D(0.3, 0.85, 0.3)] },
  // A tent over his own head
  cover: { wing: [D(-0.10, 0.42, 0.90), D(-0.36, 0.9, 0.0)], wing2: [D(0.95, -0.24, 0.10), D(0, 1, 0.2)], rib1: [D(0.72, -0.48, -0.45), D(0.3, 0.9, 0.2)], rib2: [D(0.39, -0.18, -0.85), D(0.1, 1, 0)], rib3: [D(0.12, -0.08, -0.95), D(0, 1, 0)], rib4: [D(-0.24, -0.02, -0.91), D(0, 1, 0)] },
};
const STEPBACK = 2.35,
  BACKSTEP = { FL: [0, 0.5], BR: [0.15, 0.65], FR: [0.4, 0.88], BL: [0.5, 1] };
const SEG = ["wing", "wing2", "rib1", "rib2", "rib3", "rib4"];

/** Skyggehorn: a dragon who is mostly cat, and afraid of the dark. */
class Horn extends FourLegs {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.55,
      furClump: 0.62,
      furRoot: 0.6,
      pattern: NIGHTSKY.replace("TAGY", (data.meta.tag?.[1] ?? 2.7).toFixed(4)),
      gait: { walk: 2.4, run: 8.5 },
      stride: { walk: 1.9, trot: 2.6, gallop: 6.4, lift: 0.34, leap: 0.5, reach: 1.55 },
      turn: 4,
      leap: 9,
      ...opts,
      shells: Math.min(opts.shells ?? 10, 10),
      name: "horn",
      headHeight: 4.4,
      radius: 1.5,
    });
    this.puppet.u.uTag = { value: engraving() };
    this.puppet.furReach = 2.2;
    this.heavy = true;
    this.wishes({ fly: [26, 8.4], flap: 7, bank: 5, pitch: 5, curl: [20, 7.6], tremble: 2.2, roar: [130, 13], sit: [40, 11], wild: 4, nuzzle: [22, 8.5] });
    this.gentle = 0; // seconds he still keeps his head down at the child's height
    this.low3 = new Spring(0, 34, 10);
    this.low = { bank: -1, pitch: -1 };
    this.habits = ["flick", "tilt", "knead", "lick", "stretch", "yawn", "purr"];
    this.restless = [2.5, 7];
    this.beat = 0; // where the wings are in their stroke; 0 = top, PI = bottom
    this.burst = 0;
    this.lazy = 3;
    this.twitch = [0, 0];
    this.jaw = 0;
    this.tail = [1, 2, 3, 4, 5, 6, 7].map((i) => this.j[`tail${i}`]);
    const bind = (n) => this.j[n].userData.bind,
      tips = { wing: "wing2", wing2: "wing3" };
    // Bone directions and the turns for each pose; the right wing is the mirror image
    this.span = SEG.map((n) => {
      const a = bind(n + "L"),
        d = (n === "rib1" ? bind("wingTipL") : tips[n] ? bind(tips[n] + "L") : bind(n + "bL")).clone().sub(a),
        b = n[0] === "r" ? bind(n + "bL").clone().sub(a).cross(Y1).normalize() : null;
      const pose = {};
      for (const k in WINGS) pose[k] = aim(d, WINGS[k][n][0], WINGS[k][n][1]);
      return { n, pose, b };
    });
    for (let i = 2; i < 8; i++) this.jiggle(`tail${i}`, { tip: [0, 0, -0.44], k: 70, c: 6, max: 0.35 });
    this.jiggle("earL", { tip: [0.4, 0.95, -0.2], k: 260, c: 11, max: 0.35 }).jiggle("earR", { tip: [-0.4, 0.95, -0.2], k: 260, c: 11, max: 0.35 });
    this.jiggle("tag", { tip: [0, -0.4, 0.06], k: 90, c: 3.2, max: 1 }).jiggle("lock", { tip: [0, 0.2, 0.3], k: 120, c: 6, max: 0.5 });
    this.jiggle("ruff", { tip: [0, -0.5, 0.2], k: 90, c: 6, max: 0.3 }).jiggle("whiskL", { tip: [0.9, 0, 0], k: 200, c: 7, max: 0.3 }).jiggle("whiskR", { tip: [-0.9, 0, 0], k: 200, c: 7, max: 0.3 });
  }
  /** Where his face will be when he has done what you asked: cameras, hearts and labels go there. */
  /** Where his face really is at this moment (he bows, sits and stretches): the camera follows it. */
  get faceY() {
    const m = this.j.head?.matrixWorld;
    return m ? m.elements[13] - this.pos.y + 0.2 : this.headHeight;
  }
  get headHeight() {
    const near = this.gentle > 0 && !this.wild && !this.roar && !this.sit ? 1 : 0;
    return lerp(lerp(lerp(4.5, this.nuzzle ? 1.3 : 2.45, near) - 0.75 * (this.sit || 0), 1.15, clamp(this.curl || 0)), 2.75, smooth(0.45, 1, this.fly || 0));
  }
  set headHeight(v) {}
  /** When somebody small matters to him he bends down to them. */
  face(yaw) {
    this.gentle = Math.max(this.gentle ?? 0, 7);
    return super.face(yaw);
  }
  feel(m) {
    if (this.gentle > 0) this.gentle = Math.max(this.gentle, 6);
    return super.feel(m);
  }
  gesture(name, o) {
    if (name === "hug") this.gentle = Math.max(this.gentle, 5);
    return super.gesture(name, o);
  }
  /** One mighty stroke, now. */
  flapNow(power = 1) {
    if (this.burst < 0.35) this.beat = -1.0; // wings go up first, then down
    this.burst = Math.max(this.burst, 1.05 * power);
    this.lazy = 4;
    return this;
  }
  turned(k, on) {
    if (k === "fly") {
      if (on && this.fly > 0.7) this.hopStretch(0.8), this.flapNow(1.2);
      else if (!on && this.lifted > 0.4) this.land(0.7);
    }
    if (k === "curl" && on) this.soon(0.55, () => this.land(0.3));
  }
  act(dt, v) {
    const { j, t, s, run, move } = this,
      P = this.pose,
      fl = smooth(0.42, 1, s.fly), // up to .4 he only shows his wings
      curl = clamp(s.curl, 0, 1.1) * (1 - fl),
      sit = clamp(s.sit, 0, 1.1) * (1 - fl) * (1 - clamp(curl)),
      wild = clamp(Math.max(s.wild, s.roar)),
      still = (1 - move) * (1 - fl),
      p = this.gaitStep(dt, v * (1 - fl)),
      c = this.phase;
    this.flying = this.lifted = fl;
    this.curled = curl;
    this.seated = sit;
    // Eye to eye with a child
    const lp = this.lookPoint;
    if ((lp && lp.y - this.pos.y < 2.4 && Math.hypot(lp.x - this.pos.x, lp.z - this.pos.z) < 9) || (this.gentle > 0 && this.puppet.talk > 0.02)) this.gentle = Math.max(this.gentle, 2.5);
    this.gentle = Math.max(0, this.gentle - dt);
    if (this.nuzzle) this.gentle = Math.max(this.gentle, 1.5);
    const near = this.low3.step(dt, this.gentle > 0 && move < 0.1 && !wild && this.fly < 0.5 && this.curl < 0.5 && !this.sit ? 1 : 0) * (1 - clamp(curl)) * (1 - fl);
    this.bowed = clamp(near);
    // Down on his elbows, his big head in the arms of somebody who is a metre tall, eyes closed
    const nz = clamp(s.nuzzle, 0, 1.1) * near;
    this.lids = 1 - smooth(0.45, 0.92, nz);
    const trot = move * (1 - run) * (1 - this.air),
      gal = move * run * (1 - this.air);
    this.lean.step(dt, clamp(this.accel * 0.006, -0.12, 0.14) * (1 - fl));
    this.roll.step(dt, clamp(-this.turnRate * 0.09 * (0.4 + run), -0.3, 0.3) * (1 - fl));
    // --- Wing beats ---
    this.burst = Math.max(0, this.burst - dt * 0.85);
    if (fl > 0.6 && s.flap < 0.1 && this.burst <= 0 && (this.lazy -= dt * (1 + 2 * Math.max(0, s.pitch))) < 0) {
      this.lazy = 2.6 + Math.random() * 3;
      if (s.pitch > -0.25) (this.burst = 0.62), (this.beat = -0.8);
    }
    const amp = (this.amp = damp(this.amp ?? 0, Math.max(s.flap, Math.min(1, this.burst * 1.4)), 7, dt));
    this.beat += dt * lerp(1.7, 7.6, clamp(amp * 1.2));
    const up = Math.cos(this.beat) * amp,
      push = Math.sin(this.beat) * amp; // > 0: the wings press down and he rises
    const breath = Math.sin(t * 1.15) * (still * (1 - 0.3 * curl) + 0.3 * fl),
      purr = this.playing("purr") * Math.sin(t * 74) * 0.004,
      cold = clamp(s.tremble) * (0.55 + 0.45 * Math.sin(t * 2.3) * Math.sin(t * 0.9)),
      sh = (a) => Math.sin(t * 41 + a * 2.1) * Math.sin(t * 29 + a) * cold;
    const hop = gal * Math.cos((c - 0.47) * TAU * 2),
      rise = clamp(s.roar, 0, 1.2) * (1 - fl);
    // --- Body ---
    const b = j.body;
    b.rotation.order = "YXZ";
    b.position.y += gal * hop * 0.12 + trot * Math.cos(p * 2) * 0.06 - 0.10 * move - fl * (1.42 - 0.20 * push + 0.05 * Math.sin(t * 1.3)) - curl * 1.93 - sit * 0.82 - near * 0.52 - nz * 0.7 + breath * 0.02 + rise * 0.10 + purr + sh(0) * 0.012;
    b.position.x += sh(3) * 0.012 + Math.sin(t * 0.6) * 0.03 * still * (1 - curl);
    // Low down his face is right above `pos`: that is where people pet him and cameras look
    b.position.z -= sit * 0.25 + curl * 1.95 + near * (STEPBACK + 0.35) - nz * 0.1 - fl * 2.0;
    b.position.x += curl * 0.85;
    b.rotation.set(this.lean.x + gal * Math.sin(c * TAU) * 0.13 - fl * (s.pitch * 0.85 + push * 0.05 - 0.07) - sit * 0.44 + near * 0.25 + nz * 0.02 - rise * 0.10 + (1 - fl) * this.air * clamp(-this.vy * 0.03, -0.4, 0.4), -1.45 * curl, -fl * s.bank * 1.0 + this.roll.x + trot * Math.sin(p) * 0.03 + curl * 0.10 + sh(1) * 0.012);
    const breathe = 1 + breath * 0.014 + sh(2) * 0.006;
    j.chest.scale.set(breathe, 1, breathe);
    j.chest.rotation.set(-0.10 * gal * Math.sin(c * TAU) + push * 0.05 * fl - rise * 0.16 + curl * 0.30, trot * Math.sin(p) * 0.05 + curl * 0.75 + s.bank * 0.10 * fl, trot * Math.sin(p) * -0.03);
    j.rump.rotation.set(0.14 * gal * Math.sin(c * TAU + 0.6) - push * 0.06 * fl + sit * 0.12, -trot * Math.sin(p) * 0.06 - curl * 0.75 - s.bank * 0.10 * fl, trot * Math.sin(p) * 0.05 + this.playing("knead") * Math.sin(t * 5) * 0.03);
    // --- Neck and head: stretched out in flight, low and careful when he is a kitten ---
    const lx = this.headLook.x * (1 - 0.6 * fl) * (1 - curl),
      ly = this.headLook.y * (1 - curl);
    j.neck.rotation.set(0.68 * fl + curl * 0.65 + near * 0.46 + nz * 0.2 - rise * 0.10 + ly * 0.30 + breath * 0.012 - trot * 0.03 * Math.cos(p * 2 + 0.6) - sit * 0.08, lx * 0.34 + curl * 0.95 + s.bank * 0.16 * fl, 0);
    j.neck2.rotation.set(0.34 * fl + curl * 0.35 + near * 0.36 + nz * 0.1 - rise * 0.20 + ly * 0.30 + breath * 0.010, lx * 0.34 + curl * 0.80 + s.bank * 0.12 * fl, 0);
    j.head.rotation.set(-0.94 * fl - this.lean.x - curl * 1.22 - near * 0.92 + nz * 0.05 + rise * 0.16 + ly * 0.45 + sit * 0.34 - push * 0.04 * fl + trot * 0.05 * Math.cos(p * 2) - gal * 0.10 * Math.sin(c * TAU - 0.4) + sh(4) * 0.02, lx * 0.42 - curl * 0.85 + s.bank * 0.12 * fl + Math.sin(t * 0.41) * 0.05 * still * (1 - curl), -s.bank * -0.30 * fl + Math.sin(t * 0.53) * 0.03 * still + rise * Math.sin(t * 37) * 0.018);
    j.head.position.z += rise * 0.12;
    // The tag hangs straight down, in front of the fluff
    chain(j.neck, this.root, mA);
    qA.setFromRotationMatrix(mA).invert();
    const low = Math.max(near, fl * 0.7, sit);
    j.tag.quaternion.slerp(qA, 0.85 * Math.max(low, 0.3));
    j.tag.position.add(vA.set(0, 0, Math.max(0.26 * near, 0.36 * sit)).applyQuaternion(qA));
    j.ruff.position.z -= 0.20 * near;
    j.ruff.rotation.x += 0.22 * near;
    // --- Mouth ---
    const f = this.puppet.f,
      jaw = Math.max(this.puppet.talkSmooth.x * 0.42, f.mouth * 0.40, clamp(s.roar, 0, 1.15) * (0.86 + 0.05 * Math.sin(t * 43)), P.mouth?.[0] ?? 0);
    this.jaw = damp(this.jaw, jaw, 26, dt);
    j.jaw.rotation.x = this.jaw;
    j.jaw.position.z -= this.jaw * 0.10;
    const grin = f.smile * (1 - 0.6 * clamp(this.jaw * 1.5)) - wild * 0.5;
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const q = j["lip" + S].position;
      q.y += grin * 0.055 + clamp(s.roar) * 0.09;
      q.x += sg * Math.max(0, grin) * 0.035;
      q.z -= Math.max(0, grin) * 0.03;
    }
    // --- Ears: they say everything ---
    if (Math.random() < dt * 0.5) this.twitch[Math.random() < 0.5 ? 0 : 1] = 1;
    const m = this.mood,
      flat = Math.max(m === "scared" || m === "cry" ? 0.9 : m === "sad" ? 0.7 : m === "angry" ? 0.65 : m === "sleepy" || m === "asleep" ? 0.35 : 0, cold * 0.9, s.roar, fl * 0.38, wild * 0.5);
    this.flat = damp(this.flat ?? 0, flat, 8, dt);
    [["L", 1], ["R", -1]].forEach(([S, sg], i) => {
      this.twitch[i] = Math.max(0, this.twitch[i] - dt * 3.2);
      const w = Math.sin(this.twitch[i] * Math.PI * 4) * this.twitch[i] * 0.30;
      j["ear" + S].rotation.set(-this.flat * 0.62 + f.browY * 1.2 + sh(6 + i) * 0.05, sg * (this.flat * 0.35 + w), -sg * (this.flat * 0.62 - 0.04 + w * 0.4));
      const br = j["brow" + S];
      br.position.y += f.browY * 0.9 - wild * 0.12 - this.flat * 0.03;
      br.rotation.z += sg * (f.browT * -0.55 + wild * 0.32);
    });
    // --- Tail: one long lazy thought ---
    const lash = Math.max(wild, m === "angry" ? 0.8 : 0),
      T = this.tail,
      flick = this.playing("flick");
    T.forEach((q, i) => {
      const k = i / 6,
        wave = Math.sin(t * lerp(0.85, 4.2, lash) - i * 0.62) * (0.05 + 0.09 * k) * (still * (1 - curl) + 0.35 * move);
      const lift = [0.16, 0.20, 0.08, 0.02, 0.10, 0.24, 0.30][i] * (1 - fl) * (1 - curl) * (0.75 + 0.5 * move),
        straight = [-0.34, -0.30, -0.14, 0.10, 0.20, 0.26, 0.26][i] * fl;
      q.rotation.set(lift * 0.9 + straight + fl * (Math.sin(this.beat - 0.8 - i * 0.5) * 0.05 * (0.4 + amp) + s.pitch * 0.06) + curl * [-0.52, -0.02, 0.16, 0.16, 0.08, 0.02, 0.0][i] - sit * [0.75, 0.05, -0.25, -0.2, -0.1, 0, 0][i] * -1, wave * (1 + lash * 1.4) - curl * [0.30, 0.40, 0.40, 0.40, 0.40, 0.42, 0.42][i] - sit * 0.22 + s.bank * 0.09 * fl + Math.sin(t * 1.15 - i * 0.75) * 0.17 * fl + flick * Math.sin(t * 7 - i) * 0.10 * k, 0);
    });
    if (curl > 0.001) this.rollUp(ease.inOut(clamp(curl)), breath, sh);
  }
  /** Curled up like any cat: nose to the front, tail round his toes. Angles are seen from the ground. */
  rollUp(k, breath, sh) {
    const lift = 1 - clamp(this.s.tremble);
    const turn = (n, yaw, pitch, roll = 0) => {
      chain(this.j[n].parent, this.root, mA);
      qA.setFromRotationMatrix(mA).invert().multiply(qB.setFromEuler(eA.set(pitch, yaw, roll, "YXZ")));
      this.j[n].quaternion.slerp(qA, k);
    };
    turn("chest", -0.72, 0.24 + breath * 0.02, 0.06);
    turn("neck", 0.20, 0.92 - 0.10 * lift + breath * 0.02);
    turn("neck2", 0.95, 1.22 - 0.30 * lift);
    turn("head", 0.42 - 0.24 * lift + sh(4) * 0.03, 0.30 - 0.26 * lift + sh(5) * 0.02, -0.26 + 0.20 * lift + breath * 0.01);
    turn("rump", -2.2, 0, -0.05);
    this.tail.forEach((q, i) => turn(`tail${i + 1}`, -2.62 - 0.42 * i, [-0.75, -1.0, -0.62, -0.1, 0, 0.05, 0.12][i] + (i === 6 ? 0.25 * Math.pow(Math.max(0, Math.sin(this.t * 0.9)), 8) : 0)));
  }
  /** Legs: folded under him in the air, tucked in when he lies down, neat when he sits. */
  step(k, f, p) {
    const fl = this.flying,
      cu = clamp(this.curled),
      si = clamp(this.seated),
      side = f.side,
      from = f.front ? this.j.chest : this.j.rump;
    let lean = 0;
    if (this.bowed > 0.001) {
      // He walks backwards to make room for his big head: one paw after the other
      const [a, b] = BACKSTEP[k],
        u = smooth(a, b, this.bowed);
      p.z -= STEPBACK * u;
      p.y += Math.sin(Math.PI * u) * 0.42;
      f.pitch += Math.sin(Math.PI * u) * 0.5;
    }
    if (si > 0.001) {
      p.z += (f.front ? -0.26 : 0.92) * si;
      p.x += side * (f.front ? -0.14 : 0.16) * si;
      lean -= f.front ? 0 : 0.95 * si;
    }
    if (cu > 0.001) {
      chain(from, this.root, mB);
      vB.set(side * (f.front ? 0.36 : 0.72), f.front ? -0.76 : -0.66, f.front ? 1.02 : 0.78).applyMatrix4(mB);
      vB.y = Math.max(vB.y, 0.30);
      p.lerp(vB, cu);
      f.pitch = lerp(f.pitch, 0, cu);
      lean = lerp(lean, -1.15, cu);
    }
    if (fl > 0.001) {
      const kick = Math.sin(this.beat - 1.2 + (side > 0 ? 0 : 0.5)) * 0.06 * (0.3 + this.amp);
      chain(from, this.root, mB);
      if (f.front) vB.set(side * 0.40, -1.02 + kick, 0.10);
      else vB.set(side * 0.40, -0.52 + kick, -2.05);
      vB.applyMatrix4(mB);
      p.lerp(vB, ease.inOut(fl));
      f.pitch = lerp(f.pitch, f.front ? 2.0 : 2.5, fl);
      lean = lerp(lean, 1.55, fl);
    }
    this.lean3 = f.front ? 0 : lean;
  }
  finish(dt, v) {
    super.finish(dt, v);
    this.pinions(dt);
  }
  /** Both wings, bone by bone. */
  pinions(dt) {
    const { j, s, t } = this,
      P = this.pose.wings ?? [0, 0, 0],
      fl = clamp(s.fly, 0, 1.08),
      amp = this.amp,
      open = clamp(Math.max(fl, s.fly * 1.45, P[0]), 0, 1.06),
      rise = clamp(Math.max(clamp(s.roar) * (1 - this.lifted), P[1], s.fly * 1.6 * (1 - this.lifted) * (1 - clamp(this.curled)))),
      dive = Math.max(0, -s.pitch) * fl,
      back = Math.max(0, -Math.sin(this.beat)) * amp * fl;
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const inner = Math.max(0, s.bank * sg) * fl,
        cover = sg > 0 ? clamp(this.curled) * (1 - open) * lerp(0.30, 1, clamp(s.tremble * 1.2)) : 0;
      let gA = null,
        gB = null;
      this.span.forEach((o, i) => {
        const n = o.n,
          late = i < 2 ? i * 0.10 : 0.16 + (i - 2) * 0.05,
          shut = 1 - smooth(late, 0.80 + late, open),
          fold = clamp(shut + (1 - shut) * (back * (i < 2 ? 0.30 : 0.20) + dive * (i < 2 ? 0.34 : 0.26) + inner * 0.10));
        const g = (o["g" + S] ||= new THREE.Quaternion()).copy(ONE);
        g.slerp(o.pose.fold, ease.inOut(fold));
        if (rise > 0.001) g.slerp(o.pose.mantle, rise);
        if (cover > 0.001) g.slerp(o.pose.cover, ease.inOut(cover));
        // The stroke runs outwards through the wing: shoulder first, tips last
        const lag = [0, 0.42, 0.85, 0.95, 0.9, 0.7][i],
          gain = [0.58, 0.80, 1.0, 0.92, 0.78, 0.60][i],
          live = (1 - shut) * (1 - cover),
          a = live * ([0.17, 0.05, -0.05, -0.03, 0, 0.04][i] + amp * gain * Math.cos(this.beat - lag) + 0.03 * Math.sin(t * 1.25 - i * 0.4) - inner * 0.10) + (1 - live) * (0.02 * Math.sin(t * 1.15 + i) * (1 - this.move) + this.move * 0.035 * Math.sin(this.phase * TAU * 2 - i * 0.3));
        const tw = live * amp * -0.20 * Math.sin(this.beat - lag);
        g.premultiply(qC.setFromAxisAngle(X1, -tw)).premultiply(qC.setFromAxisAngle(Z1, a + (P[2] ?? 0) * live));
        if (sg < 0) g.set(g.x, -g.y, -g.z, g.w); // mirror
        const joint = j[n + S];
        if (i === 0) joint.quaternion.copy(g), (gA = g);
        else if (i === 1) joint.quaternion.copy(qD.copy(gA).invert().multiply(g)), (gB = g);
        else {
          joint.quaternion.copy(qD.copy(gB).invert().multiply(g)); // the wrist itself stays straight
          // Tips bend with the air
          const flex = live * (amp * 0.42 * Math.sin(this.beat - lag - 0.25) + 0.10 + 0.05 * Math.sin(t * 13 + i * 1.7) * smooth(6, 16, this.speed)) - shut * 0.10 - cover * 0.60;
          vA.copy(o.b);
          if (sg < 0) vA.set(vA.x, -vA.y, -vA.z);
          j[`${n}b${S}`].quaternion.setFromAxisAngle(vA, flex);
        }
      });
    }
  }
  after(dt) {
    super.after(dt);
    const { s, puppet } = this,
      wild = clamp(Math.max(s.wild, s.roar)),
      night = G.uNight.value,
      peep = smooth(0.75, 0.95, Math.sin(this.t * 0.9)) * 0.5,
      shut = clamp(this.curled) * clamp(s.tremble * 1.25 - 0.2) * (1 - peep) * 0.85;
    for (const m of puppet.eyes) {
      const k = m.material.uniforms,
        sg = Math.sign(m.userData.e.pos[0]);
      k.uSlit.value = lerp(0.16, 1, wild);
      k.uEye.value.y *= lerp(1.22, 0.86, wild);
      k.uEye.value.w += sg * wild * -0.0;
      k.uEye.value.z *= (0.90 - wild * 0.14) * (1 - shut);
      k.uEmit.value = 0.20 + 0.55 * night + 0.45 * wild;
    }
  }
}
Horn.prototype.moves = {
  wave: { len: 2.8, keys: [[0, {}], [0.5, { FR: [0.10, 1.75, 0.95], FRr: [-1.25, 0, 0], body: [0, 0, -0.05], head: [0, 0.1, 0.16] }], ...beat(6, 0.75, 0.24, (o) => [{ FR: [o ? -0.45 : 0.25, 1.80, 0.95], FRr: [-1.25, 0, 0], body: [0, 0, -0.05], head: [0, 0.1, 0.18] }]), [2.8, {}]] },
  cheer: { len: 2.7, keys: [[0, {}], [0.28, { body: [0.10, 0, 0], neck: [0.14, 0, 0], head: [0.1, 0, 0], lids: [0.4, 0, 0] }, -0.45], ...beat(5, 0.62, 0.32, (o, i) => [{ body: [-0.13, 0, o ? 0.03 : -0.03], neck: [-0.16, 0, 0], neck2: [-0.12, 0, 0], head: [0.02, 0, o ? 0.16 : -0.16], [o ? "FL" : "FR"]: [0, 0.85, 0.35], [o ? "FLr" : "FRr"]: [0.7, 0, 0], [o ? "FR" : "FL"]: [0, 0.05, 0], mouth: [i === 4 ? 0.2 : 0.45, 0, 0], lids: [0.55, 0, 0], wings: [0.62, 0.35, o ? -0.22 : 0.26], tail1: [0.35, o ? 0.25 : -0.25, 0] }, o ? 0.10 : 0.28]), [2.7, {}]] },
  // Down he comes, folds his wings round you and rubs his cheek against you (from the bowed position)
  hug: { len: 3.8, loop: [1.0, 3.0], keys: [[0, {}], [1.0, { neck: [0.10, 0, 0], neck2: [0.06, 0.05, 0], head: [-0.10, 0.10, 0.16], lids: [1, 0, 0], wings: [0.42, 0, -0.45] }, -0.20], [1.6, { neck: [0.12, 0.05, 0], neck2: [0.08, 0.10, 0], head: [-0.04, 0.06, 0.30], lids: [1, 0, 0], wings: [0.46, 0, -0.52] }, -0.26], [2.4, { neck: [0.12, -0.05, 0], neck2: [0.08, -0.10, 0], head: [-0.06, -0.06, -0.22], lids: [1, 0, 0], wings: [0.46, 0, -0.52] }, -0.26], [3.0, { neck: [0.10, 0, 0], neck2: [0.06, 0.05, 0], head: [-0.10, 0.10, 0.16], lids: [1, 0, 0], wings: [0.42, 0, -0.45] }, -0.20], [3.8, {}]] },
  point: { len: 2.6, keys: [[0, {}], [0.5, { FR: [-0.12, 1.45, 1.25], FRr: [-0.35, 0, 0], head: [0.06, 0.06, 0.05], neck: [0.10, 0, 0] }], [1.9, { FR: [-0.12, 1.50, 1.30], FRr: [-0.35, 0, 0], head: [0.06, 0.06, 0.08], neck: [0.12, 0, 0] }], [2.6, {}]] },
  laugh: { len: 2.6, loop: [0.35, 2.0], keys: [[0, {}], ...beat(11, 0.35, 0.165, (o, i) => [{ neck: [-0.12, 0, 0], head: [o ? -0.26 : -0.12, 0, 0.08], mouth: [o ? 0.42 : 0.28, 0, 0], lids: [0.85, 0, 0], chest: [o ? -0.03 : 0.02, 0, 0], FL: [0, i % 4 === 1 ? 0.22 : 0, 0], FR: [0, i % 4 === 3 ? 0.22 : 0, 0] }, o ? 0.05 : -0.04]), [2.6, {}]] },
  think: { len: 3.2, loop: [0.7, 2.4], keys: [[0, {}], [0.7, { FR: [-0.34, 2.05, 0.95], FRr: [-0.9, 0, 0], neck: [0.10, 0.05, 0], head: [0.10, -0.12, -0.24] }], [1.5, { FR: [-0.34, 2.12, 0.95], FRr: [-0.7, 0, 0], neck: [0.10, 0.05, 0], head: [0.02, -0.18, -0.30] }], [2.4, { FR: [-0.34, 2.05, 0.95], FRr: [-0.9, 0, 0], neck: [0.10, 0.05, 0], head: [0.10, -0.12, -0.24] }], [3.2, {}]] },
  gasp: { len: 1.7, keys: [[0, {}], [0.16, { body: [-0.14, 0, 0], neck: [-0.22, 0, 0], head: [-0.05, 0, 0], mouth: [0.40, 0, 0], wings: [0.35, 0, 0.1], FL: [0, 0.5, 0.1] }, 0.22], [0.5, { body: [-0.05, 0, 0], neck: [-0.14, 0, 0], mouth: [0.25, 0, 0], wings: [0.15, 0, 0] }, -0.08], [1.1, { neck: [-0.10, 0, 0], mouth: [0.15, 0, 0] }], [1.7, {}]] },
  cower: { len: 2.4, loop: [0.5, 2.0], keys: [[0, {}], [0.5, { neck: [0.62, 0, 0], neck2: [0.35, 0, 0], head: [-0.05, 0, 0], lids: [0.6, 0, 0] }, -0.55], ...beat(12, 0.6, 0.12, (o) => [{ neck: [0.62, o ? 0.012 : -0.012, 0], neck2: [0.35, 0, 0], head: [-0.05, 0, o ? 0.015 : -0.015], lids: [0.6, 0, 0] }, -0.55]), [2.4, {}]] },
  bow: { len: 2.6, keys: [[0, {}], [0.7, { body: [0.26, 0, 0], FL: [0.05, 0, 0.75], FR: [-0.05, 0, 0.75], neck: [-0.10, 0, 0], head: [0.05, 0, 0], tail1: [0.5, 0, 0], wings: [0.25, 0, 0] }, -0.55], [1.7, { body: [0.28, 0, 0], FL: [0.05, 0, 0.75], FR: [-0.05, 0, 0.75], neck: [-0.10, 0, 0], head: [0.08, 0, 0.05], tail1: [0.55, 0, 0], wings: [0.28, 0, 0] }, -0.58], [2.6, {}]] },
  talk1: { len: 1.9, keys: [[0, {}], [0.5, { head: [0.08, 0.10, 0.08], neck: [0.05, 0.04, 0] }], [1.1, { head: [-0.06, 0.02, -0.05] }], [1.9, {}]] },
  talk2: { len: 2.1, keys: [[0, {}], [0.6, { head: [-0.05, -0.12, 0.10], neck: [0.08, -0.04, 0] }], [1.3, { head: [0.08, 0.04, -0.06] }], [2.1, {}]] },
  // Small cat things
  flick: { len: 1.8, keys: [[0, {}], [0.4, { head: [0, 0.10, 0.04] }], [1.2, { head: [0, -0.08, 0] }], [1.8, {}]] },
  tilt: { len: 2.6, keys: [[0, {}], [0.4, { head: [0.04, 0.05, 0.34], neck: [0.05, 0, 0] }], [1.3, { head: [0.04, 0.05, 0.36], neck: [0.05, 0, 0] }], [1.7, { head: [0.04, -0.05, -0.30], neck: [0.05, 0, 0] }], [2.1, { head: [0.04, -0.05, -0.30], neck: [0.05, 0, 0] }], [2.6, {}]] },
  knead: { len: 3.4, keys: [[0, {}], ...beat(7, 0.4, 0.4, (o) => [{ FL: [0, o ? 0.30 : 0, 0.1], FR: [0, o ? 0 : 0.30, 0.1], FLr: [o ? 0.35 : 0, 0, 0], FRr: [o ? 0 : 0.35, 0, 0], head: [0.05, 0, o ? 0.05 : -0.05], lids: [0.55, 0, 0] }, -0.04]), [3.4, {}]] },
  lick: { len: 3.8, keys: [[0, {}], [0.6, { FL: [-0.30, 1.75, 0.85], FLr: [0.9, 0, 0], neck: [0.34, 0.10, 0], neck2: [0.30, 0, 0], head: [0.10, 0, -0.12], lids: [0.7, 0, 0] }], ...beat(6, 0.95, 0.36, (o) => [{ FL: [-0.30, 1.75, 0.85], FLr: [0.9, 0, 0], neck: [0.34, 0.10, 0], neck2: [0.30, 0, 0], head: [o ? -0.10 : 0.18, 0, -0.12], lids: [0.8, 0, 0], mouth: [o ? 0.05 : 0.18, 0, 0] }]), [3.8, {}]] },
  yawn: { len: 3.2, keys: [[0, {}], [0.8, { neck: [-0.14, 0, 0], head: [-0.16, 0, 0], mouth: [0.35, 0, 0], lids: [0.6, 0, 0] }], [1.5, { neck: [-0.20, 0, 0], head: [-0.34, 0, 0.05], mouth: [0.92, 0, 0], lids: [1, 0, 0], tail1: [0.3, 0, 0] }, 0.04], [2.1, { neck: [-0.20, 0, 0], head: [-0.34, 0, 0.08], mouth: [0.95, 0, 0], lids: [1, 0, 0], tail1: [0.3, 0, 0] }, 0.04], [2.6, { head: [0.08, 0, 0], mouth: [0.10, 0, 0], lids: [0.7, 0, 0] }], [3.2, {}]] },
  // One wing out, then the other: there are stars in them
  stretch: { len: 4.2, keys: [[0, {}], [0.9, { body: [0.16, 0, 0], FL: [0, 0, 0.55], FR: [0, 0, 0.55], neck: [-0.15, 0, 0], wings: [0.55, 0, 0.1], lids: [0.6, 0, 0] }, -0.35], [1.8, { body: [0.10, 0, 0], neck: [-0.18, 0, 0], head: [-0.1, 0, 0], wings: [1, 0, 0.34], lids: [0.9, 0, 0] }, -0.10], [2.6, { body: [0, 0, 0], neck: [-0.18, 0, 0], head: [-0.1, 0, 0], wings: [1.04, 0, 0.42], lids: [0.9, 0, 0] }, 0.08], [3.4, { wings: [0.5, 0, 0.1] }], [4.2, {}]] },
  purr: { len: 3.6, keys: [[0, {}], [0.7, { neck: [0.10, 0, 0], head: [0.06, 0, 0.10], lids: [1, 0, 0] }], [2.8, { neck: [0.12, 0, 0], head: [0.06, 0, 0.14], lids: [1, 0, 0] }], [3.6, {}]] },
};

const HILLFACE = /* glsl */ `
  // Seen from three sides and blended, so nothing is stretched where the face turns
  vec4 tri(vec3 p, vec3 w, float s, float o){ return texture2D(uNoise, p.zy * s + o) * w.x + texture2D(uNoise, p.xz * s + o) * w.y + texture2D(uNoise, p.xy * s + o) * w.z; }
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 13) { // everything green; the hedges are in bloom
      vec2 q = mix(p.xy, p.zy, smoothstep(0.35, 0.75, abs(n.x))); q = mix(q, p.xz, smoothstep(0.55, 0.85, abs(n.y)));
      float b = texture2D(uNoise, q * 0.061).r, f = texture2D(uNoise, q * 0.23).r, k = texture2D(uNoise, q * 0.115).g, m = texture2D(uNoise, q * 0.037 + 0.2).r;
      alb *= (0.60 + 0.80 * b) * (0.80 + 0.40 * f);
      return mix(alb, mix(vec3(0.85, 0.80, 0.78), vec3(0.85, 0.42, 0.52), step(0.5, m)), smoothstep(0.075, 0.055, k) * smoothstep(0.48, 0.54, abs(m - 0.5) + 0.42) * step(11.0, p.y) * step(p.x, 27.0) * 0.9);
    }
    if (id != 0 && id != 14) return alb;
    vec3 t = pow(abs(n), vec3(5.0)); t /= t.x + t.y + t.z;
    float a = tri(p, t, 0.017, 0.3).r, b = tri(p, t, 0.061, 0.0).r, f = tri(p, t, 0.23, 0.0).r, w = tri(p, t, 0.9, 0.0).a;
    float green = 0.0, day = smoothstep(0.05, 0.10, dot(alb, vec3(0.3333))); // nothing grows in dark places
    if (id == 0) {
      // Layers of soil: clear in his neck and under the lawn, only a hint in his face
      float inside = max(smoothstep(-17.0, -24.0, p.y), smoothstep(8.0, 14.5, p.y - 0.22 * max(0.0, p.z - 14.0) * 3.0));
      float y = p.y * 0.55 + (a - 0.5) * 5.0 + (f - 0.5) * 0.7, k = floor(y), r = fract(y), h = fract(sin(k * 12.9898) * 43758.5453);
      vec3 lay = alb * mix(vec3(0.62, 0.55, 0.50), vec3(1.30, 1.16, 1.00), h) * (0.86 + 0.3 * smoothstep(0.0, 0.35, r)); lay *= 1.0 - 0.35 * smoothstep(0.10, 0.0, r);
      alb = mix(alb * (0.80 + 0.42 * a), lay, inside * 0.85);
      alb *= 0.82 + 0.36 * b; alb *= 0.90 + 0.20 * w;
      // Little stones that sit in the earth, and fine cracks; not on his nose, which is red at the tip
      float snout = smoothstep(25.0, 30.0, p.z) * smoothstep(-3.0, 0.0, p.y);
      vec3 one = step(t.yzx, t) * step(t.zxy, t); // round things come from one side only
      float g = tri(p, one, 0.05, 0.17).g, m = tri(p, t, 0.023, 0.6).r, here = smoothstep(0.47, 0.55, m) * day * (1.0 - 0.85 * snout) * smoothstep(0.55, 0.75, max(t.x, max(t.y, t.z))), peb = smoothstep(0.17, 0.13, g) * here;
      alb = mix(alb, mix(vec3(0.115, 0.095, 0.075), vec3(0.24, 0.22, 0.19), step(0.5, f)) * (0.7 + 0.6 * b), peb * 0.8); alb *= 1.0 - 0.45 * smoothstep(0.14, 0.17, g) * smoothstep(0.23, 0.17, g) * here;
      float cr = abs(tri(p, t, 0.036, 0.8).r - 0.5); alb *= 1.0 - 0.30 * smoothstep(0.012, 0.0, cr) * (0.4 + 0.6 * inside) * (1.0 - snout);
      alb *= mix(vec3(1.0), vec3(1.10, 0.84, 0.76), smoothstep(9.0, 2.0, length(p - vec3(0.0, 6.5, 40.0))));
      alb *= 1.0 - snout * (0.28 * smoothstep(0.24, 0.08, g) * smoothstep(0.40, 0.60, m) + 0.13 * smoothstep(0.30, 0.10, tri(p, one, 0.21, 0.7).g) + 0.45 * (0.5 - tri(p, t, 0.095, 0.4).r));
      // Two deep, dark nostrils
      vec3 na = vec3(abs(p.x) - 2.75, p.y - 0.7, p.z - 38.6), nd = vec3(0.55, 3.9, -4.6); float nt = clamp(dot(na, nd) / dot(nd, nd), 0.0, 1.0);
      alb = mix(alb, vec3(0.007, 0.003, 0.002), smoothstep(0.50, 0.12, length(na - nd * nt) - mix(1.95, 1.30, nt)));
      green = smoothstep(0.52, 0.86, n.y + (b - 0.5) * 0.9) * smoothstep(-14.0, -8.0, p.y);
      green *= 1.0 - smoothstep(20.0, 23.0, p.z) * smoothstep(-3.5, -5.5, p.y); // not on his lips
    } else {
      alb *= (0.62 + 0.76 * b) * (0.84 + 0.32 * f); alb = mix(alb, vec3(0.42, 0.40, 0.30), smoothstep(0.60, 0.72, f) * 0.35); // lichen
      green = smoothstep(0.30, 0.75, n.y + (b - 0.5) * 1.1);
    }
    // Moss likes everything that looks up
    return mix(alb, mix(vec3(0.055, 0.115, 0.020), vec3(0.170, 0.270, 0.045), f) * (0.75 + 0.5 * w), green * day * 0.92);
  }`;

const PIVOT = -30,
  EAST = new THREE.Matrix4().makeRotationY(Math.PI / 2);
const RAD = Math.PI / 180;
/**
 * Holger, who has slept under the shop for three hundred years. He never moves by himself: the
 * matrix from matrixFor() carries him and the hill on his head.
 */
class Holger extends Monster {
  constructor(data, opts = {}) {
    super(data, {
      furDense: 0.052,
      furClump: 0.85,
      furRoot: 0.42,
      pattern: HILLFACE,
      ...opts,
      shells: Math.min(opts.shells ?? 14, 14),
      name: "holger",
      headHeight: 8,
      radius: 27.5,
    });
    this.puppet.furReach = 14;
    this.puppet.nextBlink = 1e9; // a mountain blinks in its own time
    this.wishes({ awake: 0.9, sneeze: 2.6 });
    this.habits = ["twitch", "sniff", "chew", "wonder"];
    this.restless = [5, 13];
    this.hill = new THREE.Matrix4();
    this.given = [0, 0, 0];
    this.extra = { rise: 0, nod: 0, tilt: 0 };
    this.sway = 1; // 0 = no breathing or sneezing in the matrix
    this.head = new Spring(0, 70, 9); // his own nodding, on top of the game's
    this.hush = new Spring(0, 90, 8); // what hangs from him swings after
    this.side = new Spring(0, 40, 6);
    this.boo = 0; // > 0 while an atchoo runs
    this.wink = { t: -1, next: 3 };
    this.root.matrixAutoUpdate = false;
    const swing = (n, tip, k, c, max) => this.jiggle(n, { tip, k, c, max });
    swing("beard2", [0, -5, -1], 40, 5, 0.2);
    swing("stache2L", [5, -8, -4], 34, 4, 0.4);
    swing("stache2R", [-5, -8, -4], 34, 4, 0.4);
    swing("sideL", [1, -7, 0], 30, 4, 0.25);
    swing("sideR", [-1, -7, 0], 30, 4, 0.25);
    swing("tree", [2.5, 6, 0.5], 60, 4, 0.4);
    this.matrixFor(0, 0, 0);
  }
  /** Where his face is above the island (his position stays in the middle of the island). */
  get headHeight() {
    return 8 + (this.given?.[0] ?? 0);
  }
  set headHeight(v) {}
  /**
   * The one matrix for him and for the hill on his head: up by `rise` metres, `nod` forwards and
   * `tilt` sideways (radians), turned about his neck. His breath and his sneeze are in it as well.
   */
  matrixFor(rise = 0, nod = 0, tilt = 0) {
    this.given = [rise, nod, tilt];
    const e = this.extra,
      k = this.sway * smooth(0, 10, rise); // as long as he lies still, nothing moves
    this.hill
      .makeTranslation(0, rise + e.rise * k + PIVOT, 0)
      .multiply(mA.makeRotationZ(-(nod + e.nod * k)))
      .multiply(mA.makeRotationX(tilt + e.tilt * k))
      .multiply(mA.makeTranslation(0, -PIVOT, 0));
    this.root.matrix.multiplyMatrices(this.hill, EAST);
    if (this.t > 0) {
      // The game asks after he has been posed: follow at once, not a frame later
      this.root.updateMatrixWorld(true);
      this.puppet.update(0);
      this.after(0);
    }
    return this.hill;
  }
  /**
   * The sneeze itself. After a build-up (`sneeze` above 0.5) the blow comes at once, otherwise he
   * draws a quick breath first (0.24 s): `then` is called at the moment of the blow.
   */
  atchoo(then) {
    if (this.boo > 0) return this;
    this.boo = this.s.sneeze > 0.5 ? 0.2 : 1e-6;
    this.blow = then ?? null;
    return this;
  }
  act(dt) {
    const { j, t, s } = this,
      P = this.pose,
      f = this.puppet.f,
      wake = clamp(s.awake),
      out = 1 - wake,
      talk = this.puppet.talkSmooth.x;
    // --- Breath: slow and deep, deeper when he sleeps ---
    const rate = lerp(0.62, 1.05, wake),
      br = Math.sin((this.air0 = (this.air0 ?? 0) + dt * rate)),
      blowing = Math.max(0, -Math.cos(this.air0)) * lerp(1, 0.4, wake),
      drawing = Math.max(0, Math.cos(this.air0));
    // --- The sneeze: ah ... aah ... AAH ... TCHOO ---
    const sn = clamp(s.sneeze) * (1 - smooth(0.2, 0.3, this.boo)),
      hitch = sn * (0.72 + 0.28 * Math.sin(t * 2.6 + Math.sin(t * 1.3))) + 0.02 * sn * sn * Math.sin(t * 43);
    let nod = -0.11 * hitch,
      jaw = 0.05 * out * (0.4 + drawing) + 0.24 * hitch,
      squeeze = 0.9 * smooth(0.25, 0.9, sn),
      puff = 0,
      wrinkle = hitch;
    if (this.boo > 0) {
      const b = (this.boo += dt);
      if (b < 0.24) (nod = -0.16), (jaw = 0.44), (wrinkle = 1.2);
      else {
        if (!this.blown) {
          this.blown = true;
          this.head.kick(4.2);
          this.hush.kick(-13);
          this.side.kick((Math.random() - 0.5) * 1.2);
          for (const q of this.jiggles) q.kick?.(1);
          this.blow?.();
        }
        puff = Math.exp(-(b - 0.24) * 4.5);
        nod = 0.10 * puff;
        jaw = lerp(0.30, 0.02, smooth(0.24, 0.75, b));
        wrinkle = 0.8 * puff;
      }
      squeeze = 1 - smooth(0.7, 1.5, b);
      if (b > 0.5 && this.sneeze) this.sneeze = 0;
      if (b > 0.7 && !this.eased) (this.eased = true), this.feel("happy");
      if (b > 3) (this.boo = 0), (this.blown = this.eased = false);
    }
    this.head.step(dt, nod);
    this.hush.step(dt, 0);
    this.side.step(dt, 0);
    const H = P.hill ?? [0, 0, 0];
    // He throws himself forward, but his chin stays out of the earth
    this.extra.nod = Math.min(this.head.x, Math.max(0, 0.31 - this.given[1])) + br * 0.0035 + H[0] + Math.sin(t * 0.23) * 0.006 * wake;
    this.extra.tilt = this.side.x * 0.1 + H[1] + Math.sin(t * 0.17) * 0.008 * wake;
    this.extra.rise = br * 0.22 + H[2] - puff * 1.4;
    // --- Blinking: down like a garden gate, slowly up again ---
    const w = this.wink;
    if (w.t >= 0) {
      w.t += dt;
      if (w.t > 0.85) w.t = -1;
    } else if ((w.next -= dt) < 0) {
      w.t = 0;
      w.next = Math.random() < 0.2 ? 0.5 : 3.5 + Math.random() * 5;
    }
    const wink = w.t < 0 ? 0 : smooth(0, 0.26, w.t) * (1 - smooth(0.34, 0.85, w.t));
    const lazy = P.lids?.[0] ?? 0,
      open = clamp(f.open, 0, 1.3) * wake * (1 - wink) * (1 - squeeze) * (1 - lazy),
      joy = clamp(f.happy) * wake,
      smile = f.smile + (P.lips?.[0] ?? 0);
    const up = lerp(lerp(-13, 33, open), 10, joy),
      low = lerp(lerp(-13.5, -41, clamp(open * 1.6)) + 13 * Math.max(0, smile) * open + 5 * squeeze, 5, joy);
    this.lidUp = up;
    this.lidLow = Math.min(low, up - 0.4);
    // --- Face ---
    const bY = f.browY * 9 + talk * 0.5 - out * 0.5 - 0.9 * squeeze + 0.5 * (hitch - squeeze * hitch) + puff * 0.6,
      cheek = Math.max(0, smile) * 1.15 + joy * 0.5 + squeeze * 0.9;
    j.nose.rotation.x = -0.07 * wrinkle + 0.05 * puff + talk * -0.012 + (P.nose?.[0] ?? 0);
    j.nose.rotation.z = P.nose?.[2] ?? 0;
    j.nose.scale.setScalar(1 + 0.05 * wrinkle + br * 0.008);
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const B = P["brows" + S] ?? [0, 0, 0],
        q = j["brow" + S];
      q.position.y += bY + B[0];
      q.position.z += 0.25 * bY;
      q.rotation.z += sg * (f.browT * 0.55 - 0.05 * hitch) + B[2] * sg;
      j["lid" + S].rotation.set((34 - this.lidUp) * RAD, 0, -sg * f.tilt * 0.25);
      j["low" + S].rotation.set((-40 - this.lidLow) * RAD, 0, 0);
      const c = j["cheek" + S];
      c.position.y += cheek;
      c.position.x += sg * cheek * 0.35;
      c.scale.setScalar(1 + 0.05 * cheek);
      const l = j["lip" + S],
        wide = (f.wide - 1) * 2.2;
      l.position.y += smile * 1.55 + (P.lips?.[1] ?? 0) * sg;
      l.position.x += sg * (Math.max(0, smile) * 0.9 + wide);
      l.position.z -= Math.max(0, smile) * 0.5;
      j["nos" + S].scale.setScalar(1 + 0.10 * drawing + 0.30 * wrinkle + 0.4 * puff);
      const m = j["stache" + S];
      m.rotation.set(-0.05 * blowing * (1 + 0.8 * out) + this.hush.x * 0.10 - 0.05 * wrinkle, sg * (0.03 * blowing + talk * 0.05), sg * (0.10 * Math.max(0, smile) + 0.10 * joy + talk * 0.05 + 0.10 * wrinkle + 0.02 * Math.sin(t * 0.8 + sg)));
      const e = j["ear" + S];
      e.rotation.set(0, sg * (P["ear" + S]?.[1] ?? 0) - sg * 0.12 * wrinkle + sg * this.hush.x * 0.04, sg * 0.05 * f.browY * 6);
    }
    // --- Mouth ---
    const mouth = Math.max(talk * 0.17, f.mouth * 0.17, jaw, P.mouth?.[0] ?? 0);
    this.jaw = damp(this.jaw ?? 0, mouth, this.boo > 0.24 ? 30 : 15, dt);
    j.jaw.rotation.x = this.jaw;
    j.jaw.position.x += P.jaw?.[1] ?? 0;
    j.beard.rotation.x = -0.35 * this.jaw + this.hush.x * 0.03 - 0.02 * br + Math.sin(t * 0.7) * 0.012;
    j.beard.rotation.z = Math.sin(t * 0.53) * 0.02;
    // --- Small neighbours ---
    j.tree.rotation.z += Math.sin(t * 0.9) * 0.02;
    const duck = clamp(sn * 0.8 + puff * 1.5 + (this.boo > 0 && this.boo < 1.6 ? 0.8 : 0));
    j.stork.rotation.set(0.35 * duck, Math.sin(t * 0.21) * 1.6, 0);
    j.stork.position.y -= 0.7 * duck;
    j.bill.rotation.set(Math.pow(Math.max(0, Math.sin(t * 0.37)), 12) * 0.9 * Math.abs(Math.sin(t * 9)) + 0.5 * duck, Math.sin(t * 0.7) * 0.5, 0);
  }
  after() {
    // The stone lids are real; the painted ones hide just behind their edges
    for (const m of this.puppet.eyes) {
      const k = m.material.uniforms;
      k.uJoy.value = 0;
      k.uEye.value.z = (Math.sin((this.lidUp ?? 33) * RAD) + 0.21) / 1.16;
      k.uEye.value.w = 0;
      k.uGaze.value.w = Math.sin((this.lidLow ?? -40) * RAD) + 0.95;
      k.uGaze.value.x *= 0.62;
      k.uGaze.value.y *= 0.62;
    }
  }
}
Holger.prototype.moves = {
  // He has no hands, but he has ears, eyebrows and a whole hill
  wave: { len: 2.6, keys: [[0, {}], ...beat(6, 0.35, 0.3, (o) => [{ earL: [0, o ? 0.55 : -0.25, 0], earR: [0, o ? 0.55 : -0.25, 0], browsL: [o ? 1.4 : 0.4, 0, 0], browsR: [o ? 1.4 : 0.4, 0, 0], hill: [0.02, o ? 0.02 : -0.02, 0], lips: [0.4, 0, 0] }]), [2.6, {}]] },
  cheer: { len: 3.0, keys: [[0, {}], [0.35, { hill: [0.05, 0, -1.2], lids: [0.4, 0, 0] }], ...beat(4, 0.85, 0.42, (o) => [{ hill: [o ? 0.03 : -0.05, o ? 0.03 : -0.03, o ? -0.4 : 1.5], browsL: [1.5, 0, 0], browsR: [1.5, 0, 0], mouth: [o ? 0.14 : 0.26, 0, 0], lips: [0.5, 0, 0], earL: [0, o ? 0.4 : -0.3, 0], earR: [0, o ? 0.4 : -0.3, 0] }]), [3.0, {}]] },
  hug: { len: 4.2, loop: [1.2, 3.2], keys: [[0, {}], [1.2, { hill: [0.075, 0.035, -0.6], lids: [1, 0, 0], lips: [0.6, 0, 0], browsL: [0.5, 0, 0.1], browsR: [0.5, 0, 0.1] }], [2.2, { hill: [0.08, -0.03, -0.8], lids: [1, 0, 0], lips: [0.6, 0, 0], browsL: [0.5, 0, 0.1], browsR: [0.5, 0, 0.1] }], [3.2, { hill: [0.075, 0.035, -0.6], lids: [1, 0, 0], lips: [0.6, 0, 0], browsL: [0.5, 0, 0.1], browsR: [0.5, 0, 0.1] }], [4.2, {}]] },
  point: { len: 2.6, keys: [[0, {}], [0.5, { hill: [0.05, 0, 0], browsL: [1.6, 0, 0], browsR: [1.6, 0, 0], nose: [-0.05, 0, 0] }], [0.9, { hill: [0.02, 0, 0], browsL: [0.8, 0, 0], browsR: [0.8, 0, 0], nose: [-0.09, 0, 0] }], [1.3, { hill: [0.05, 0, 0], browsL: [1.6, 0, 0], browsR: [1.6, 0, 0], nose: [-0.05, 0, 0] }], [2.6, {}]] },
  laugh: { len: 3.2, loop: [0.4, 2.5], keys: [[0, {}], ...beat(9, 0.4, 0.26, (o) => [{ hill: [o ? -0.035 : -0.015, 0, o ? 0.7 : -0.3], mouth: [o ? 0.30 : 0.17, 0, 0], lids: [0.75, 0, 0], lips: [0.6, 0, 0], browsL: [o ? 1.0 : 0.5, 0, 0], browsR: [o ? 1.0 : 0.5, 0, 0], nose: [o ? -0.04 : 0, 0, 0] }]), [3.2, {}]] },
  think: { len: 3.6, loop: [0.8, 2.8], keys: [[0, {}], [0.8, { hill: [-0.02, 0.05, 0], browsL: [2.0, 0, 0.12], browsR: [-0.7, 0, -0.10], lips: [-0.2, 0.7, 0], jaw: [0, 1.1, 0] }], [1.8, { hill: [-0.025, 0.055, 0], browsL: [2.2, 0, 0.14], browsR: [-0.8, 0, -0.10], lips: [-0.2, 0.8, 0], jaw: [0, -0.6, 0] }], [2.8, { hill: [-0.02, 0.05, 0], browsL: [2.0, 0, 0.12], browsR: [-0.7, 0, -0.10], lips: [-0.2, 0.7, 0], jaw: [0, 1.1, 0] }], [3.6, {}]] },
  yawn: { len: 5.4, keys: [[0, {}], [1.4, { hill: [-0.05, 0, 0.6], mouth: [0.22, 0, 0], lids: [0.6, 0, 0], browsL: [1.2, 0, 0.1], browsR: [1.2, 0, 0.1] }], [2.4, { hill: [-0.09, 0.01, 1.2], mouth: [0.46, 0, 0], lids: [1, 0, 0], browsL: [1.8, 0, 0.14], browsR: [1.8, 0, 0.14], nose: [-0.05, 0, 0] }], [3.4, { hill: [-0.09, -0.01, 1.2], mouth: [0.48, 0, 0], lids: [1, 0, 0], browsL: [1.8, 0, 0.14], browsR: [1.8, 0, 0.14], nose: [-0.05, 0, 0] }], [4.2, { hill: [0.03, 0, -0.4], mouth: [0.06, 0, 0], lids: [0.7, 0, 0] }], [5.4, {}]] },
  gasp: { len: 2.0, keys: [[0, {}], [0.25, { hill: [-0.05, 0, 0.6], mouth: [0.20, 0, 0], browsL: [2.2, 0, 0], browsR: [2.2, 0, 0], earL: [0, -0.5, 0], earR: [0, -0.5, 0] }], [1.2, { hill: [-0.04, 0, 0.3], mouth: [0.16, 0, 0], browsL: [1.8, 0, 0], browsR: [1.8, 0, 0] }], [2.0, {}]] },
  bow: { len: 3.4, keys: [[0, {}], [1.2, { hill: [0.13, 0, -0.5], lids: [0.8, 0, 0], lips: [0.4, 0, 0] }], [2.1, { hill: [0.13, 0, -0.5], lids: [0.8, 0, 0], lips: [0.4, 0, 0] }], [3.4, {}]] },
  shrug: { len: 2.2, keys: [[0, {}], [0.4, { hill: [0, 0.05, 0.5], browsL: [2.0, 0, 0], browsR: [2.0, 0, 0], earL: [0, 0.5, 0], earR: [0, 0.5, 0], lips: [-0.5, 0, 0] }], [1.3, { hill: [0, 0.05, 0.5], browsL: [2.0, 0, 0], browsR: [2.0, 0, 0], earL: [0, 0.5, 0], earR: [0, 0.5, 0], lips: [-0.5, 0, 0] }], [2.2, {}]] },
  nod: { len: 2.4, keys: [[0, {}], [0.5, { hill: [0.06, 0, 0] }], [0.95, { hill: [-0.015, 0, 0] }], [1.4, { hill: [0.05, 0, 0] }], [2.4, {}]] },
  no: { len: 2.6, keys: [[0, {}], [0.5, { hill: [0, 0.045, 0], browsL: [-0.5, 0, 0] }], [1.1, { hill: [0, -0.045, 0], browsR: [-0.5, 0, 0] }], [1.7, { hill: [0, 0.03, 0] }], [2.6, {}]] },
  talk1: { len: 2.8, keys: [[0, {}], [0.7, { hill: [0.02, 0.02, 0], browsL: [0.9, 0, 0], browsR: [0.9, 0, 0] }], [1.6, { hill: [-0.012, -0.012, 0] }], [2.8, {}]] },
  talk2: { len: 3.0, keys: [[0, {}], [0.8, { hill: [0.012, -0.025, 0], browsR: [1.3, 0, 0.06] }], [1.8, { hill: [0.025, 0.01, 0], browsL: [0.6, 0, 0] }], [3.0, {}]] },
  twitch: { len: 1.4, keys: [[0, {}], [0.15, { earL: [0, 0.6, 0] }], [0.35, { earL: [0, -0.3, 0] }], [0.55, { earL: [0, 0.4, 0] }], [1.4, {}]] },
  sniff: { len: 1.8, keys: [[0, {}], ...beat(5, 0.2, 0.17, (o) => [{ nose: [o ? -0.045 : 0.01, 0, o ? 0.03 : -0.03], browsL: [o ? 0.4 : 0, 0, 0], browsR: [o ? 0.4 : 0, 0, 0] }]), [1.8, {}]] },
  chew: { len: 3.0, keys: [[0, {}], ...beat(5, 0.4, 0.42, (o) => [{ mouth: [o ? 0.07 : 0.0, 0, 0], jaw: [0, o ? 0.9 : -0.9, 0], lips: [0.2, 0, 0] }]), [3.0, {}]] },
  wonder: { len: 3.6, keys: [[0, {}], [0.9, { hill: [-0.012, 0.03, 0], browsL: [1.5, 0, 0.06], browsR: [0.6, 0, 0] }], [2.4, { hill: [-0.012, -0.02, 0], browsL: [0.6, 0, 0], browsR: [1.5, 0, 0.06] }], [3.6, {}]] },
};

export const MONSTERS = {
  mos: { file: "mos", make: (d, o) => new Mos(d, o), fur: true },
  moshill: { file: "moshill", make: (d, o) => new MosHill(d, o), fur: true },
  sol: { file: "sol", make: (d, o) => new Sol(d, o), fur: true },
  boble: { file: "boble", make: (d, o) => new Boble(d, o), fur: false },
  prut: { file: "prut", make: (d, o) => new Prut(d, o), fur: true },
  fnug: { file: "fnug", make: (d, o) => new Fnug(d, o), fur: true },
  horn: { file: "horn", make: (d, o) => new Horn(d, o), fur: true },
  holger: { file: "holger", make: (d, o) => new Holger(d, o), fur: true },
};
