// Mormor, Hr. Grå, the drones and the nisser.
import * as THREE from "three";
import { Actor, Humanoid } from "./actor.js";
import { MOODS } from "./rig.js";
import { Glass } from "./glass.js";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "../render/globals.js";
import { clamp, damp, lerp, smooth, Spring, TAU, wrapAngle } from "../core/math.js";

const V = THREE.Vector3,
  Q = THREE.Quaternion;
const v0 = new V(),
  v1 = new V(),
  v2 = new V(),
  v3 = new V(),
  v4 = new V(),
  v5 = new V(),
  v6 = new V(),
  q0 = new Q(),
  q1 = new Q(),
  q2 = new Q(),
  m0 = new THREE.Matrix4(),
  m1 = new THREE.Matrix4();
const TWO = ["L", "R"];
/** 0 → 1 → 0 with soft shoulders: the weight of a small action that lasts `len` seconds. */
const bell = (t, len, a = 0.35, b = a) => smooth(0, a, t) * smooth(len, len - b, t);

// Faces that only people make.
MOODS.guilty ??= { open: 1.14, browY: 0.07, browT: 0.36, smile: 0.62, wide: 1.5, mouth: 0.13, pupil: 0.78, blush: 1, tilt: 0.1 };
MOODS.moved ??= { open: 0.94, browY: 0.05, browT: 0.36, smile: 0.62, wide: 0.92, pupil: 1.28, sparkle: 1, blush: 0.8, tilt: 0.12 };
MOODS.shy ??= { open: 0.86, browY: 0.04, browT: 0.22, smile: 0.72, wide: 0.86, pupil: 1.15, blush: 1, sparkle: 0.4 };

/**
 * Follow-through for anything that dangles or wobbles. Like Actor's own jiggle, but the drag is mostly
 * relative to the body (so nothing streams backwards at a steady run) and `max` (radians) holds.
 * tip: the far end from the joint. k: stiffness, c: damping, g: gravity, air: share of true air drag.
 */
export class Dangle {
  constructor(joint, { tip = [0, 0.1, 0], k = 160, c = 9, g = 0, max = 1, air = 0.3 } = {}) {
    Object.assign(this, { joint, k, c, g, max, air, tip: new V(...tip), len: Math.hypot(...tip), pos: new V(), vel: new V(), was: new V(), on: false });
  }
  step(dt) {
    const j = this.joint;
    j.updateWorldMatrix(false, false);
    const pivot = v0.setFromMatrixPosition(j.matrixWorld),
      rest = v1.copy(this.tip).applyMatrix4(j.matrixWorld),
      L = rest.distanceTo(pivot);
    if (!this.on || rest.distanceTo(this.was) > L * 5 + 0.6 || dt <= 0) {
      this.on = true;
      this.pos.copy(rest);
      this.was.copy(rest);
      this.vel.set(0, 0, 0);
      return;
    }
    const n = Math.max(1, Math.ceil(dt / 0.01)),
      h = dt / n,
      drift = v2.copy(rest).sub(this.was).multiplyScalar((1 - this.air) / dt),
      e = Math.exp(-this.c * h);
    for (let i = 1; i <= n; i++) {
      v3.copy(this.was).lerp(rest, i / n).sub(this.pos);
      this.vel.addScaledVector(v3, this.k * h);
      this.vel.y -= this.g * h;
      this.vel.sub(drift).multiplyScalar(e).add(drift);
      this.pos.addScaledVector(this.vel, h);
    }
    this.was.copy(rest);
    const a = v2.copy(rest).sub(pivot).normalize(),
      b = v3.copy(this.pos).sub(pivot).normalize(),
      dot = clamp(a.dot(b), -1, 1),
      ang = Math.acos(dot);
    if (ang > this.max) {
      b.addScaledVector(a, -dot).normalize().multiplyScalar(Math.sin(this.max)).addScaledVector(a, Math.cos(this.max));
      this.vel.lerp(v4.copy(drift).multiplyScalar(1 / Math.max(0.05, 1 - this.air)), 0.35);
    }
    this.pos.copy(pivot).addScaledVector(b, L);
    q0.setFromUnitVectors(a, b);
    j.parent.getWorldQuaternion(q1);
    q2.copy(q1).invert();
    j.quaternion.premultiply(q2.multiply(q0).multiply(q1));
    j.updateWorldMatrix(false, true);
  }
}

/** Hands on something in the world (`actor.hand(side, at)`): a back to stroke, a letter to hold. The last thing in `dress`. */
export function hands(actor, dt, { stretch = 1.75, rate = 12, sunk = 0 } = {}) {
  const chest = actor.j.chest;
  for (const s in actor.hands) {
    const h = actor.hands[s];
    h.w = damp(h.w, h.at ? 1 : 0, rate, dt);
    if (h.at) h.p.copy(h.at());
    v6.copy(h.p).y -= sunk; // the body is only moved up or down (onto a chair, say) when everything else is done
    if (h.w > 0.003) reach(actor, s, chest.worldToLocal(v6).add(chest.userData.bind), h.w, { pole: [s === "L" ? 0.8 : -0.8, -0.7, -0.35], stretch });
  }
}
/** `at` says where in the world the hand is; null lets go. */
export function hand(actor, side, at) {
  ((actor.hands ??= { L: { w: 0, p: new V() }, R: { w: 0, p: new V() } })[side]).at = at;
  return actor;
}

/**
 * Two-bone reach: puts hand `side` at `target` (a point in bind space, seen from the chest), blended by w.
 * pole: where the elbow points. twist: turns the hand around the forearm. bend: tips the wrist [x, y, z].
 */
export function reach(actor, side, target, w = 1, { pole, twist = 0, bend = null, from = "chest", stretch = 1 } = {}) {
  if (w < 0.002) return;
  const j = actor.j,
    arm = j[`arm${side}`],
    fore = j[`fore${side}`],
    hand = j[`hand${side}`],
    sg = side === "L" ? 1 : -1;
  let La = v0.copy(fore.userData.rest).length(),
    Lb = v1.copy(hand.userData.rest).length();
  v0.normalize();
  v1.normalize();
  const t = Array.isArray(target) ? v2.set(...target) : v2.copy(target);
  t.sub(j[from].userData.bind).sub(arm.position);
  // Short arms and a long way: then they grow, as arms in a drawing do
  const k = Math.max(1, Math.min(stretch, t.length() / (La + Lb)));
  La *= k;
  Lb *= k;
  const d = clamp(t.length(), Math.abs(La - Lb) + 1e-3, (La + Lb) * 0.999);
  t.normalize();
  const p = pole ? v3.set(pole[0], pole[1], pole[2]) : v3.set(sg * 0.5, -1, -0.35);
  p.addScaledVector(t, -p.dot(t)).normalize();
  const along = (La * La + d * d - Lb * Lb) / (2 * d),
    h = Math.sqrt(Math.max(0, La * La - along * along));
  const e = v4.copy(t).multiplyScalar(along).addScaledVector(p, h);
  q0.setFromUnitVectors(v0, v5.copy(e).normalize());
  t.multiplyScalar(d).sub(e).applyQuaternion(q2.copy(q0).invert()).normalize();
  q1.setFromUnitVectors(v1, t);
  arm.quaternion.slerp(q0, w);
  fore.quaternion.slerp(q1, w);
  if (twist || bend) {
    q2.setFromAxisAngle(v1, twist);
    if (bend) q2.multiply(q0.setFromEuler(new THREE.Euler(bend[0], bend[1], bend[2])));
    hand.quaternion.slerp(q2, w);
  }
  if (stretch > 1) lengthen([arm, fore, hand], 1 + (k - 1) * w);
}
const long = Array.from({ length: 5 }, () => new THREE.Matrix4());
/** Stretch along a line: the identity, and a little more of itself in that one direction. */
function along(m, v, k) {
  const l = v.lengthSq(),
    f = (a, b) => ((k - 1) * a * b) / l,
    { x, y, z } = v;
  return m.set(1 + f(x, x), f(x, y), f(x, z), 0, f(y, x), 1 + f(y, y), f(y, z), 0, f(z, x), f(z, y), 1 + f(z, z), 0, 0, 0, 0, 1);
}
/** An arm that is longer than it is. Sleeve and hand stay together, and the hand keeps its size. */
function lengthen(list, k) {
  const on = k > 1.01,
    [arm, fore, hand] = list;
  for (const o of list) o.matrixAutoUpdate = !on;
  if (!on) return;
  const [up, upBack, low, lowBack, turn] = long,
    a = fore.userData.rest,
    b = hand.userData.rest;
  arm.updateMatrix();
  arm.matrix.multiply(along(up, a, k));
  fore.matrix.makeTranslation(fore.position).multiply(along(upBack, a, 1 / k)).multiply(turn.makeRotationFromQuaternion(fore.quaternion)).multiply(along(low, b, k));
  hand.matrix.makeTranslation(hand.position).multiply(along(lowBack, b, 1 / k)).multiply(turn.makeRotationFromQuaternion(hand.quaternion));
}
/** An arm without an elbow: it points at `to`, a point in the bind space of the body that it sits on, and grows until it gets there. */
export function pull(arm, hand, to, w) {
  const on = w > 0.01,
    a = hand.userData.rest;
  arm.matrixAutoUpdate = hand.matrixAutoUpdate = !on;
  if (!on) return;
  const way = v0.copy(to).sub(arm.parent.userData.bind).sub(arm.position),
    k = 1 + Math.max(0, way.length() / a.length() - 1) * w;
  arm.quaternion.slerp(q0.setFromUnitVectors(v1.copy(a).normalize(), way.normalize()), w);
  arm.updateMatrix();
  arm.matrix.multiply(along(long[0], a, k));
  hand.matrix.makeTranslation(hand.position).multiply(along(long[1], a, 1 / k)).multiply(long[4].makeRotationFromQuaternion(hand.quaternion));
}
/** How far a sitting (or other) gesture has come, 0..1. */
const sitting = (a) => (a.active.some((g) => g.name === "sit") ? clamp(-(a.pose.legL?.[0] ?? 0) / 1.5) : 0);

/**
 * People with real arms. Their arms are sculpted nearly straight out (so wide bodies do not stick to
 * the sleeves); `opts.armFix` is how much further down the hero's arms hang, and gestures, which
 * were drawn for the hero, get that angle back while they play.
 */
class Person extends Humanoid {
  constructor(data, opts) {
    super(data, opts);
    this.radius = opts.radius ?? 0.3;
    this.armBusy = { L: 0, R: 0 };
    this.sitNow = 0;
    this.sunk = 0; // how much lower the head is while sitting
    this.seat = "seat" in opts ? opts.seat : false; // true: sits on a seat whose top is at pos.y; null: finds out by itself (see settle)
    this.seated = false;
    this.seatT = 0;
    this.seatAt = new V(1e9, 0, 0);
    this.seatYaw = 0;
    this.deep = false;
  }
  /** Where the eyes are (cameras, hearts and other people's looks use it), also while sitting. */
  get headHeight() {
    return this.tall - this.sunk;
  }
  set headHeight(v) {
    this.tall = v;
  }
  /**
   * With `seat = null` somebody who has been put on a seat indoors sits down: that is a floor which ends
   * in front of the toes. Walking away gets them up again.
   */
  settle(dt) {
    const b = this.body,
      s = b?.spaceObj,
      was = this.seated;
    if (this.seat !== null) this.seated = this.seat;
    else if (!s?.floor || b.space === "island" || b.held || b.target || this.speed > 0.4) this.seated = false;
    else if ((this.seatT -= dt) < 0 || this.seatAt.distanceToSquared(this.pos) > 0.0025) {
      this.seatT = 0.5;
      this.seatAt.copy(this.pos);
      const yaw = was ? this.seatYaw : this.yaw,
        at = (d) => this.pos.y - s.floor(this.pos.x + Math.sin(yaw) * d, this.pos.z + Math.cos(yaw) * d, this.pos.y + 0.05),
        edge = [0.16, 0.24, 0.32, 0.42, 0.56].find((d) => at(d) > 0.28) ?? 9;
      this.seated = Math.abs(at(0)) < 0.1 && edge < 1 && at(edge) < 0.8;
      this.deep = edge > 0.3; // the seat is longer than her legs: they stick straight out
    }
    if (this.seated) {
      if (!was) this.seatYaw = this.yaw;
      if (!this.active.some((a) => a.name === "sit" && a.hold && !a.out)) this.gesture("sit", { hold: true });
      if (this.put) {
        // Whoever is put on a chair by the story has been sitting there all the time
        const a = this.active.find((q) => q.name === "sit" && !q.out);
        a.t = a.g.loop[0];
        a.w = 1;
        this.sunk = (0.24 * this.size) / this.scaleNow;
      }
    } else if (was) this.release("sit");
  }
  place(x, y, z, yaw) {
    super.place(x, y, z, yaw);
    if (this.seat === false) return this;
    this.speed = this.sunk = this.seatT = 0;
    this.seated = false;
    this.active = this.active.filter((a) => a.name !== "sit");
    this.put = true;
    this.settle(0);
    return this;
  }
  /** On a chair only the head and shoulders turn. */
  face(yaw) {
    return super.face(this.seated ? this.seatYaw + clamp(wrapAngle(yaw - this.seatYaw), -0.3, 0.3) : yaw);
  }
  update(dt) {
    this.settle(dt);
    this.put = false;
    super.update(dt);
  }
  dress(dt) {
    for (const s of TWO) {
      const b = (this.armBusy[s] = damp(this.armBusy[s], this.pose[`arm${s}`] ? 1 : 0, 11, dt));
      this.j[`arm${s}`].rotation.z -= (s === "L" ? 1 : -1) * (this.opts.armFix ?? 0) * b;
    }
    this.sitNow = sitting(this);
    this.sunk = (0.24 * this.sitNow * this.size) / this.scaleNow;
    const m = this.mood;
    this.weepNow = damp(this.weepNow ?? 0, m === "cry" ? 1 : m === "moved" || (m === "sad" && this.tears) ? 0.42 : 0, m === "cry" ? 2.5 : 4, dt);
    if (this.puppet.u.uTears) this.puppet.u.uTears.value = this.weepNow;
    this.act(dt);
    this.touch();
    if (this.hands) this.j.chest.updateWorldMatrix(true, false), hands(this, dt, { sunk: this.lift + this.offset.y + this.raise });
  }
  /** A hand on something in the world: `at` says where it is; null lets go. */
  hand(side, at) {
    return hand(this, side, at);
  }
  /** Whoever sits (with hold) stays seated while waving, nodding or gasping, until release("sit"). */
  gesture(name, o) {
    const sit = this.active.find((a) => a.name === "sit" && a.hold && !a.out);
    super.gesture(name, o);
    if (sit && name !== "sit") sit.out = false;
    return this;
  }
  /** How much of a mood is showing right now, eased 0..1. */
  mix(mood, rate = 7) {
    const k = (this.mixes ||= {});
    return (k[mood] = damp(k[mood] ?? 0, this.mood === mood ? 1 : 0, rate, this.dtNow));
  }
  animate(dt) {
    this.dtNow = dt;
    super.animate(dt);
  }
  jiggle(name, o) {
    this.jiggles.push(new Dangle(this.j[name], o));
    return this;
  }
  /** Gestures where a hand has to arrive somewhere: a chin, a mouth, a belly. */
  touch() {
    const at = this.opts.touch;
    if (!at) return;
    for (const a of this.active) {
      const e = a.w * bell(a.t, a.g.len, 0.32, 0.4),
        b = Math.sin(this.t * 21) * 0.006;
      if (a.name === "think") {
        reach(this, "R", at.chin, e, { pole: [-0.7, -1, 0.1], twist: 0.7 });
        reach(this, "L", at.elbow, e, { pole: [1, -0.6, -0.2] });
      } else if (a.name === "shh") reach(this, "R", at.mouth, e, { pole: [-0.8, -1, 0], twist: 0.9 });
      else if (a.name === "laugh") for (const s of TWO) reach(this, s, [at.belly[0] * (s === "L" ? 1 : -1), at.belly[1] + b, at.belly[2] + b], e, { pole: [s === "L" ? 1 : -1, -0.3, -0.5] });
      else if (a.name === "gasp") for (const s of TWO) reach(this, s, [at.cheek[0] * (s === "L" ? 1 : -1), at.cheek[1], at.cheek[2]], e, { pole: [s === "L" ? 1 : -1, -0.9, 0] });
    }
  }
  act() {}
}

/** Where a hand is, seen from the chest (position with an offset in the hand's own frame, and rotation). */
function handAt(actor, side, off, pos, quat) {
  const a = actor.j[`arm${side}`],
    f = actor.j[`fore${side}`],
    h = actor.j[`hand${side}`];
  pos.set(off[0], off[1], off[2]).applyQuaternion(h.quaternion).add(h.position).applyQuaternion(f.quaternion).add(f.position).applyQuaternion(a.quaternion).add(a.position);
  quat?.copy(a.quaternion).multiply(f.quaternion).multiply(h.quaternion);
  return pos;
}
/** The turn that makes something held by the chest hang straight down (in the body's own heading). */
const upright = (j, out) => out.copy(j.hips.quaternion).multiply(j.spine.quaternion).multiply(j.chest.quaternion).invert();
/** Puts an ankle at (z, y) in front of and above the ground under the body, sole tipped by `pitch`. */
function plant(actor, side, z, y, pitch, w) {
  const j = actor.j,
    leg = j[`leg${side}`],
    shin = j[`shin${side}`],
    foot = j[`foot${side}`];
  const hip = j.hips.position.y + leg.position.y,
    ank = leg.userData.bind.y - shin.userData.bind.y,
    a = Math.hypot(shin.userData.rest.y, shin.userData.rest.z),
    b = Math.hypot(foot.userData.rest.y, foot.userData.rest.z);
  const dy = y + foot.userData.bind.y - hip,
    d = clamp(Math.hypot(z, dy), Math.abs(a - b) + 0.01, (a + b) * 0.9995),
    al = Math.atan2(z, -dy),
    ga = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)),
    kn = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const lx = -(al + ga) - j.hips.rotation.x;
  leg.rotation.x = lerp(leg.rotation.x, lx, w);
  leg.rotation.z = lerp(leg.rotation.z, -j.hips.rotation.z, w);
  shin.rotation.x = lerp(shin.rotation.x, kn, w);
  foot.rotation.x = lerp(foot.rotation.x, al + ga - kn + pitch, w);
  return ank;
}

// Shared by everybody with a drawn face
const PEOPLE_GLSL = /* glsl */ `
  uniform float uTears;
  float soft(float d, float px){ return smoothstep(px, -px, d); }
  float grey(vec3 c){ return dot(c, vec3(0.30, 0.59, 0.11)); }
  // Tears, in face space. Up to 0.5: single drops that roll. 1: two little streams.
  vec3 weep(vec3 c, vec2 p){
    if (uTears < 0.02) return c;
    float s = p.x > 0.0 ? 1.0 : -1.0; vec2 q = vec2(abs(p.x) - uEyeP.x, p.y + uEyeP.z * 0.62);
    float flow = smoothstep(0.55, 0.95, uTears), w = (0.040 + 0.012 * sin(q.y * 24.0 + uTime * 10.0)) * smoothstep(0.03, -0.05, q.y);
    float st = aa(abs(q.x + 0.05 * sin(q.y * 5.0 + 1.0)) - w) * step(q.y, 0.02) * flow * smoothstep(-0.95, -0.80, q.y);
    float k = fract(uTime * 0.42 + (s > 0.0 ? 0.0 : 0.5)); vec2 t = q - vec2(0.02, -0.03 - k * k * 0.60); t.y *= 0.82; float r = 0.044 * smoothstep(0.0, 0.16, k);
    float dr = min(length(t) - r, seg(t, vec2(0.0), vec2(0.0, r * 2.1), r * 0.88, 0.002)); float m = aa(dr) * smoothstep(0.02, 0.3, uTears) * (1.0 - flow) * smoothstep(1.0, 0.86, k);
    c = mix(c, vec3(0.46, 0.76, 0.98), max(st * 0.72, m * 0.85)); c = mix(c, vec3(1.5), m * aa(length(t - vec2(-0.011, -0.010)) - r * 0.32));
    return mix(c, vec3(1.3), st * smoothstep(0.80, 0.98, sin(q.y * 13.0 + uTime * 11.0)) * 0.7);
  }
  vec2 facing(vec3 bp){ return (bp.xy - uFace.xy) / uFace.z; }
`;

// ==============================================================================================
// Mormor
// ==============================================================================================
const MORMOR_PATTERN = PEOPLE_GLSL + /* glsl */ `
  uniform vec3 uWool, uCream, uCoral; uniform float uSweat; uniform vec4 uYarn;
  const int STAR[13] = int[13](520, 792, 952, 7607, 3758, 1820, 64, 1820, 3758, 7607, 952, 792, 520);
  float noiseless(vec3 q){ float a = q.x * 0.8 + q.y * 0.6, b = q.z * 0.7 - q.y * 0.7, c = q.x * 0.6 - q.z * 0.8; float k = step(0.0, sin(q.x * 2.7 + 1.0) + cos(q.y * 3.1 + q.z)); return abs(sin(mix(a, k > 0.5 ? b : c, k) * 15.0)); }
  // One stitch each: x counts columns, y rows. Returns wool colour with the little v-shaped shadows.
  vec3 stitches(vec2 st, float px, int zone){
    float z = abs(fract(st.x) - 0.5); float row = st.y + z * 0.95; int ci = int(floor(st.x)), ri = int(floor(row));
    int c14 = ((ci % 14) + 14) % 14, c4 = ((ci % 4) + 4) % 4, r4 = ((ri % 4) + 4) % 4; vec3 c = uWool;
    if (zone < 2) {
      if (ri >= 0 && ri < 13) { if (c14 < 13 && ((STAR[ri] >> c14) & 1) == 1) c = uCream; else if (c14 == 13 && (ri == 0 || ri == 12 || ri == 6)) c = uCoral; }
      else if (ri == -2 || ri == 14) c = uCream; else if (ri == -3 || ri == 15) c = (ci & 1) == 0 ? uCoral : uWool; else if (ri == -4 || ri == 16) c = uCream;
      else if ((c4 == 0 && r4 == 0) || (c4 == 2 && r4 == 2)) c = uCream;
    }
    float k = abs(fract(row) - 0.5) * 2.0, near = smoothstep(0.75, 0.25, px);
    float v = mix(1.0, smoothstep(0.02, 0.17, z) , 0.42) * mix(1.0, smoothstep(1.02, 0.35, k), 0.55) * 1.12;
    return c * mix(0.86, v, near);
  }
  vec3 wool(vec3 p){
    vec3 q = vec3(abs(p.x), p.yz), a = vec3(0.098, 0.722, 0.0), d = normalize(vec3(0.342, 0.662, 0.014) - a);
    float al = dot(q - a, d); vec3 r = q - a - d * al; float px = length(fwidth(p));
    if (al > 0.052 && length(r) < 0.085) { // sleeves, unwrapped around their own axis
      vec3 w = normalize(cross(d, vec3(0.0, 0.0, 1.0))), u = cross(w, d); float an = atan(dot(r, w), dot(r, u));
      return stitches(vec2(an * 3.5014 + 7.0, (al - 0.064) / 0.0122), px / 0.0122, 1) * mix(0.72, 1.0, smoothstep(0.052, 0.060, al));
    }
    return stitches(vec2(atan(p.x, p.z / 0.93) * 13.369, (p.y - 0.536) / 0.0122), px / 0.0122, 0);
  }
  vec3 bloom(vec3 alb, vec3 p){ // small garden flowers, printed on cotton
    float px = length(fwidth(p)) * 27.0; vec2 uv = vec2(atan(p.x, p.z) * 6.3662, p.y * 26.0); vec3 c = alb;
    for (int k = 0; k < 2; k++) {
      vec2 q = uv + float(k) * vec2(0.5, 0.5); vec2 g = floor(q); vec2 f = fract(q) - 0.5; g.x = mod(g.x + 60.0, 40.0); vec2 h = hash22(g + float(k) * 37.0);
      f -= (h - 0.5) * 0.36; float a = atan(f.y, f.x) + h.x * 6.28, r = length(f); float s = k == 0 ? 0.33 : 0.17;
      float pet = r - s * (0.70 + 0.30 * cos(a * 5.0)); vec3 col = k == 0 ? (h.y > 0.45 ? vec3(0.86, 0.80, 0.68) : vec3(0.93, 0.52, 0.13)) : vec3(0.30, 0.55, 0.62);
      vec2 l = f * mat2(cos(h.x * 9.0), sin(h.x * 9.0), -sin(h.x * 9.0), cos(h.x * 9.0)); float leaf = max(length(l - vec2(0.0, s * 1.05)) , length(l + vec2(0.0, -s * 1.05))) ;
      if (k == 0) c = mix(c, vec3(0.13, 0.30, 0.12), soft(ell(l - vec2(s * 1.05, 0.0), vec2(0.13, 0.055)), px) * 0.9);
      c = mix(c, col, soft(pet, px)); c = mix(c, k == 0 ? vec3(0.80, 0.42, 0.05) : vec3(0.85, 0.75, 0.35), soft(r - s * 0.30, px));
    }
    return c;
  }
  vec3 years(vec3 c, vec3 bp){ // the lines a long, happy life has drawn
    vec2 p = (bp.xy - uFace.xy) / uFace.z; float s = p.x > 0.0 ? 1.0 : -1.0; p.x = abs(p.x); float d = 1.0, sm = uMouth.z;
    float fade = 0.0;
    for (int i = 0; i < 3; i++) { float a = (float(i) - 1.0) * 0.40; vec2 o = vec2(0.815, 0.0) + vec2(cos(a), sin(a)) * 0.05, e = o + vec2(cos(a * 1.3), sin(a * 1.3)) * 0.12, q2 = p; q2.y += 0.9 * (p.x - 0.87) * (p.x - 0.87) * sign(a + 0.01); fade = max(fade, 0.50 * smoothstep(0.016, 0.0, seg(q2, o, e, 0.003, 0.0))); }
    vec2 q = p - vec2(0.255, -0.345); float arc = abs(length(q - vec2(-0.235, -0.075)) - 0.262); fade = max(fade, 0.62 * smoothstep(0.022, 0.0, arc) * smoothstep(-0.26, -0.10, q.y) * smoothstep(0.13, 0.02, q.y) * step(0.0, q.x + 0.12));
    float under = abs(length((p - vec2(0.42, -0.10)) * vec2(0.85, 1.0)) - 0.205); fade = max(fade, 0.40 * smoothstep(0.018, 0.0, under) * smoothstep(-0.20, -0.30, p.y) * smoothstep(0.17, 0.05, abs(p.x - 0.42)));
    for (int i = 0; i < 2; i++) { float y = 0.60 + float(i) * 0.085 + uBrow.x * 0.5; float w = 0.24 - float(i) * 0.05; fade = max(fade, 0.38 * smoothstep(0.016, 0.0, abs(p.y - y + 0.35 * p.x * p.x)) * smoothstep(w, w * 0.5, p.x)); }
    c = mix(c, c * vec3(0.70, 0.46, 0.40), fade);
    if (uSweat > 0.01 && s > 0.0) { // caught out
      vec2 t = p - vec2(0.60, 0.62 - fract(uTime * 0.36) * 0.42); t.y *= 0.82; float r = 0.050 * smoothstep(0.0, 0.12, fract(uTime * 0.36)); float dr = length(t) - r; dr = min(dr, seg(t, vec2(0.0), vec2(0.0, r * 2.2), r * 0.9, 0.002));
      float m = aa(dr) * uSweat * smoothstep(1.0, 0.8, fract(uTime * 0.36)); c = mix(c, vec3(0.42, 0.72, 0.95), m * 0.85); c = mix(c, vec3(1.6), m * aa(length(t - vec2(-0.012, -0.010)) - r * 0.32));
    }
    p.x *= s; return weep(c, p);
  }
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 15) return wool(p) * alb;
    if (id == 12) return bloom(alb, p);
    if (id == 5) return mix(alb, mix(uYarn.rgb, vec3(1.0), 0.42 * soft(abs(fract(p.y * 16.0) - 0.5) - 0.13, length(fwidth(p)) * 16.0)), uYarn.a); // the scarf, in the colour the child likes best
    if (id == 1 && n.z > 0.0) return years(alb, p);
    if (id == 0) alb = mix(alb, uYarn.rgb, uYarn.a * smoothstep(0.066, 0.056, length(p - vec3(-0.022, 0.494, 0.254))));
    if (id == 0 && alb.r > alb.g * 1.6 && length(p - vec3(-0.022, 0.494, 0.254)) < 0.058) { // wound wool
      vec3 q = (p - vec3(-0.022, 0.494, 0.254)) * 20.0; float w = noiseless(q); return alb * (0.62 + 0.6 * w);
    }
    if (id == 2 && p.z > 0.02 && alb.g > 0.4) { // apron: a woven border and an embroidered heart on the pocket
      float a = abs(atan(p.x, p.z)), px = length(fwidth(p)); vec3 red = vec3(0.60, 0.045, 0.085);
      float f = max(max(a * 0.24 - 0.228 - 0.02 * cos((p.y - 0.24) * 9.0), p.y - 0.572), -p.y + 0.238 + 0.10 * pow(clamp(a - 0.55, 0.0, 1.0), 1.6));
      if (p.y < 0.55) { alb = mix(alb, red, soft(abs(f + 0.0165) - 0.0042, px)); alb = mix(alb, red, soft(abs(f + 0.027) - 0.0012, px)); }
      vec2 k = p.xy - vec2(0.0, 0.413); float hw = 0.094 - 0.25 * clamp(-k.y - 0.013, 0.0, 1.0); vec2 kq = abs(k) - vec2(hw, 0.060) + 0.022; float pk = length(max(kq, 0.0)) + min(max(kq.x, kq.y), 0.0) - 0.022;
      alb *= 1.0 - 0.38 * smoothstep(0.012, 0.0, abs(pk)) * step(k.y, 0.058); // pocket, stitched on
      alb = mix(alb, red, soft(abs(pk + 0.008) - 0.0013, px) * step(0.45, fract((k.x + k.y) * 105.0)) * step(k.y, 0.040));
      alb = mix(alb, red, soft(max(abs(k.x) - 0.100, abs(k.y - 0.052) - 0.0125), px));
      vec2 h = (p.xy - vec2(0.0, 0.396)) / 0.030; h.x = abs(h.x); h.y -= 0.72 * sqrt(max(h.x, 0.0)) - 0.15; float d = length(h) - 0.86;
      return mix(alb, red * (0.82 + 0.3 * sin((p.x + p.y) * 1500.0) * smoothstep(0.015, 0.003, px)), soft(d, px / 0.030));
    }
    return alb;
  }
`;

export class Mormor extends Person {
  /** opts.skin: skin colour (match it to the hero's). */
  constructor(data, opts = {}) {
    super(data, {
      name: "mormor",
      pattern: MORMOR_PATTERN,
      colours: { hair: "#a9a4a8", skin: opts.skin ?? "#f2bd94" },
      face: { y: 0.966, scale: 0.2, eyeGap: 0.425, eyeW: 0.128, eyeH: 0.172, mouthY: -0.47, mouthW: 0.175, iris: "#4d8aa8", browCol: "#77706e", blush: "#ff5a48", blushAmount: 0.85, lashes: 0.35, front: 0.05, brow: 0.046, browL: 0.13, line: 0.02 },
      gait: { walk: 1.2, run: 3.0, step: [0.27, 0.62], bounce: [0.012, 0.034], arms: 0.46 },
      headHeight: 0.97,
      armFix: 0.63,
      touch: { chin: [-0.045, 0.812, 0.215], elbow: [-0.09, 0.62, 0.262], mouth: [-0.03, 0.862, 0.262], belly: [0.12, 0.565, 0.275], cheek: [0.15, 0.835, 0.17] },
      radius: 0.32,
      seat: null,
      ...opts,
    });
    const lin = (c) => ({ value: new THREE.Color(c) });
    Object.assign(this.puppet.u, { uWool: lin("#1c7f88"), uCream: lin("#eadfca"), uCoral: lin("#d9483f"), uSweat: { value: 0 }, uTears: { value: 0 }, uYarn: { value: new THREE.Vector4() } });
    this.knitting = 0; // 0..1 hands knit a small scarf
    this.chair = true; // sitting: legs hang down from a seat (false: legs straight out on the floor)
    this.knit = 0;
    this.guilt = 0;
    this.idle = 3 + Math.random() * 3;
    this.fid = null;
    this.slip = new Spring(0, 120, 9);
    this.glass = new Glass(this.puppet, "glasses", data.meta.lens);
    this.jiggle("hem", { tip: [0, -0.18, 0], k: 230, c: 10, max: 0.35 });
    this.jiggle("bun", { tip: [0, 0.11, 0], k: 420, c: 13, max: 0.22 });
    this.jiggle("bow", { tip: [0, -0.12, -0.02], k: 150, c: 8, max: 0.6 });
    this.jiggle("scarf2", { tip: [0, -0.1, 0], k: 120, c: 7, g: 6, max: 0.9 });
  }
  setSkin(c) {
    this.puppet.u.uSkin.value.set(c);
  }
  /** The colour of what she is knitting. Without one it has all the colours there are. */
  setYarn(c) {
    const k = c ? new THREE.Color(c) : null;
    this.puppet.u.uYarn.value.set(k?.r ?? 1, k?.g ?? 1, k?.b ?? 1, k ? 1 : 0);
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      still = 1 - this.move,
      p = this.puppet;
    // A quick little waddle
    const g = this.move * (1 - this.air);
    j.hips.rotation.z += Math.cos(this.phase) * 0.075 * g;
    j.head.rotation.z -= Math.cos(this.phase) * 0.06 * g;
    const a = Math.max(Math.abs(j.legL.rotation.x), Math.abs(j.legR.rotation.x));
    const sit = this.sitNow;
    j.hem.scale.z = lerp(1 + 0.13 * a, 0.42, sit);
    j.hem.scale.x = lerp(1 + 0.03 * a, 0.9, sit);
    j.hem.rotation.x -= 1.12 * sit;
    j.hem.position.y -= 0.03 * sit;
    if (this.chair && !(this.seated && this.deep)) {
      j.shinL.rotation.x += 1.12 * sit;
      j.shinR.rotation.x += 1.12 * sit;
      j.shinL.rotation.x += Math.sin(t * 1.9) * 0.12 * sit;
      j.shinR.rotation.x -= Math.sin(t * 1.9 + 0.6) * 0.12 * sit;
    } else if (sit > 0.01)
      for (const s of TWO) {
        // Slippers keep time like the hands of a clock
        const k = s === "L" ? 1 : -1;
        j[`foot${s}`].rotation.z += (Math.sin(t * 2.6) * 0.2 - k * 0.16) * sit;
        j[`foot${s}`].rotation.x += Math.sin(t * 1.3 + k) * 0.07 * sit;
      }
    // Knitting
    this.knit = damp(this.knit, this.knitting * still, 6, dt);
    const show = this.knit > 0.03;
    if (show !== !!this.knitShown) {
      this.knitShown = show;
      p.show(show ? ["base", "knitting"] : ["base"], this.opts);
    }
    // Guilt: caught, and a dreadful liar
    this.guilt = damp(this.guilt, this.mood === "guilty" ? 1 : 0, 7, dt);
    p.u.uSweat.value = smooth(0.6, 1, this.guilt);
    const G1 = this.guilt * (1 - this.knit);
    if (this.guilt > 0.01) this.fib(dt, G1);
    else p.lookAtPoint = this.lookPoint;
    if (show) this.knitNow(dt, sit);
    else this.fidget(dt, still * (1 - G1) * (this.busy ? 0 : 1));
    // Glasses creep down the nose when she is nervous
    this.slip.step(dt, clamp(this.guilt * 0.9 + (this.slid ?? 0)));
    j.glasses.position.y -= this.slip.x * 0.011;
    j.glasses.position.z += this.slip.x * 0.005;
    j.glasses.rotation.x += this.slip.x * 0.1;
  }
  fib(dt, w) {
    const j = this.j,
      t = (this.fibT = (this.fibT ?? 0) + dt),
      p = this.puppet;
    // Eyes: a glance at you, away, up at the ceiling, away, a glance ...
    const c = t % 5.2,
      eye = c < 0.55 ? [0, 0] : c < 1.7 ? [1, 0.1] : c < 2.5 ? [0.55, 0.95] : c < 3.0 ? [0, 0] : c < 4.3 ? [-1, 0.15] : [-0.4, 0.95];
    p.lookAtPoint = null;
    p.saccade = 1;
    p.lookGoal.set(eye[0], eye[1]);
    this.fibHead = damp(this.fibHead ?? 0, eye[0], 5, dt);
    j.head.rotation.y += this.fibHead * 0.34 * w;
    j.head.rotation.z += (0.1 * Math.sin(t * 1.3) + this.fibHead * 0.09) * w;
    j.head.rotation.x += -0.05 * w;
    j.head.position.y -= 0.014 * w;
    j.chest.position.y += 0.008 * w;
    j.spine.rotation.z += Math.sin(t * 1.25) * 0.045 * w;
    j.hips.rotation.y += Math.sin(t * 1.25) * 0.1 * w;
    // Hands wring each other
    const r = Math.sin(t * 5.2),
      s = Math.cos(t * 5.2);
    reach(this, "L", [0.034 + r * 0.008, 0.592 + s * 0.012, 0.272], w, { pole: [1, -0.5, -0.2], twist: 0.5 });
    reach(this, "R", [-0.030 - r * 0.008, 0.584 - s * 0.012, 0.284], w, { pole: [-1, -0.5, -0.2], twist: -0.5 });
    // One slipper draws circles on the floor
    if (!this.sitNow) {
      j.legR.rotation.x -= 0.16 * w;
      j.shinR.rotation.x += 0.42 * w;
      j.footR.rotation.x += 0.36 * w;
      j.legR.rotation.y += Math.sin(t * 2.4) * 0.4 * w;
    }
  }
  knitNow(dt, sit) {
    const j = this.j,
      w = smooth(0, 1, this.knit),
      t = (this.knitT = (this.knitT ?? 0) + dt * (0.35 + 0.65 * w));
    const c = t % 6.4,
      pull = bell(c - 5.0, 1.2, 0.35), // now and then she tugs more yarn out of her pocket
      f = t * 11.5,
      on = 1 - pull;
    const y = 0.592 + sit * 0.012,
      z = 0.292;
    const L = v0.set(0.074 + Math.sin(f) * 0.006 * on, y + Math.sin(f + 1) * 0.005 * on, z).clone(),
      R = new V(-0.078 - Math.cos(f) * 0.011 * on - pull * 0.05, y + Math.sin(f) * 0.012 * on + pull * 0.075, z + Math.cos(f) * 0.008 * on - pull * 0.02);
    reach(this, "L", L, w, { pole: [1, -0.75, -0.1], twist: 0.35 });
    reach(this, "R", R, w, { pole: [-1, -0.75, -0.1], twist: -0.35 });
    // Needles pass through the fists and cross in the middle
    const X = new V(0.002, y + 0.052, z + 0.052);
    const put = (joint, h, tip) => {
      const o = j[joint];
      o.position.copy(h).sub(j.chest.userData.bind);
      o.position.y += 0.012;
      o.quaternion.setFromUnitVectors(v1.set(0, 0, 1), v2.copy(tip).sub(h).normalize());
      o.scale.setScalar(Math.max(0.01, w));
    };
    put("needleL", L, v3.copy(X).setX(-0.02));
    put("needleR", R, v4.copy(X).setX(0.02).setY(X.y + Math.sin(f) * 0.012 * on));
    j.scarf.position.set(0.012 + Math.sin(f) * 0.003, y + 0.022, z + 0.036).sub(j.chest.userData.bind);
    j.scarf.scale.setScalar(Math.max(0.01, w));
    j.scarf.rotation.set(-0.1, 0, Math.sin(f) * 0.04 * on);
    j.yarn.rotation.x += Math.sin(t * 2.2) * 0.25 + pull * 2.5 * smooth(5, 6.2, c);
    j.yarn.position.y += Math.abs(Math.sin(c * 9)) * 0.012 * pull;
    // She watches the stitches, nods along, and looks up over the glasses when somebody comes near
    const up = this.lookPoint ? 0.75 : 0.12 + 0.88 * bell(t % 9, 2.2, 0.4);
    j.head.rotation.x += w * lerp(0.36, 0.05, up) + Math.sin(f * 0.5) * 0.012 * w;
    this.slid = w * 0.55;
    if (!this.lookPoint && this.guilt < 0.1) {
      this.puppet.saccade = 1;
      this.puppet.lookGoal.set(Math.sin(t * 0.9) * 0.12 * (1 - up), lerp(-0.85, 0.1, up));
    }
    j.spine.rotation.x += 0.05 * w;
  }
  /** Small habits while waiting: glasses, bun, apron. */
  fidget(dt, w) {
    this.slid = damp(this.slid ?? 0, 0, 3, dt);
    if (!this.fid) {
      this.idle -= dt * w;
      if (this.idle < 0 && w > 0.9 && !Actor.onStage && !this.lookPoint) {
        this.idle = 5 + Math.random() * 6;
        this.fid = { kind: ["glasses", "bun", "apron", "sway"][Math.floor(Math.random() * 4)], t: 0 };
      }
      return;
    }
    const f = this.fid,
      j = this.j;
    f.t += dt;
    if (w < 0.5) f.out = Math.min(f.out ?? 1, (f.out ?? 1) - dt * 5);
    const o = clamp(f.out ?? 1);
    if (f.kind === "glasses") {
      const e = bell(f.t, 1.5, 0.42) * o,
        push = smooth(0.5, 0.72, f.t);
      reach(this, "R", [-0.055, 0.905 + push * 0.012, 0.275], e, { pole: [-1, -0.6, 0.2], twist: 0.2 });
      j.head.rotation.x += (0.13 - push * 0.2) * e;
      this.slid = Math.max(this.slid, 0.9 * bell(f.t, 0.75, 0.3, 0.12));
      if (f.t > 1.5) this.fid = null;
    } else if (f.kind === "bun") {
      const e = bell(f.t, 1.9, 0.45) * o;
      reach(this, "L", [0.118 + Math.sin(f.t * 13) * 0.008, 1.205, -0.02 + Math.cos(f.t * 13) * 0.01], e, { pole: [1, 0.1, 0.3], twist: 0.4 });
      j.head.rotation.z += 0.12 * e;
      j.head.rotation.x += 0.08 * e;
      j.spine.rotation.z += -0.05 * e;
      if (f.t > 1.9) this.fid = null;
    } else if (f.kind === "apron") {
      const e = bell(f.t, 1.8, 0.35) * o,
        k = (f.t * 1.7) % 1,
        y = lerp(0.56, 0.47, smooth(0.1, 0.8, k));
      for (const s of TWO) reach(this, s, [(s === "L" ? 1 : -1) * 0.13, y, 0.245 + 0.02 * smooth(0.8, 1, k)], e, { pole: [s === "L" ? 1 : -1, -0.2, -0.4], twist: s === "L" ? 0.6 : -0.6 });
      j.spine.rotation.x += 0.12 * e;
      j.head.rotation.x += 0.2 * e;
      if (f.t > 1.8) this.fid = null;
    } else {
      const e = bell(f.t, 3.2, 0.7) * o; // hands behind her back, rocking on her heels
      for (const s of TWO) reach(this, s, [(s === "L" ? 1 : -1) * 0.05, 0.5, -0.27], e, { pole: [s === "L" ? 1 : -1, 0, -0.6] });
      j.hips.rotation.x += Math.sin(f.t * 3.4) * 0.05 * e;
      j.footL.rotation.x -= Math.sin(f.t * 3.4) * 0.05 * e;
      j.footR.rotation.x -= Math.sin(f.t * 3.4) * 0.05 * e;
      if (f.t > 3.2) this.fid = null;
    }
  }
  update(dt) {
    super.update(dt);
    this.puppet.u.uBrow.value.x += 0.165; // eyebrows live above the rims
    this.glass.update(this.guilt * 0.5);
  }
}

// ==============================================================================================
// Hr. Grå
// ==============================================================================================
const GRAA_PATTERN = PEOPLE_GLSL + /* glsl */ `
  uniform float uColour;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    float px = length(fwidth(p)), near = smoothstep(0.0032, 0.0010, px), h = p.x + p.z * 0.9;
    if (id == 12 && p.z > -9.0) { // herringbone tweed with flecks of heather
      float z = abs(fract(h * 34.0) - 0.5) * 0.026, k = abs(fract((p.y + z) * 150.0) - 0.5) * 2.0; alb *= mix(0.98, 0.78 + 0.42 * smoothstep(0.15, 0.85, k), near);
      float f = hash12(floor(vec2(h, p.y) * 260.0)); alb = mix(alb, alb * vec3(1.7, 1.25, 0.8) + 0.02, step(0.955, f) * near * 0.8);
      alb *= 0.90 + 0.22 * smoothstep(0.55, 1.35, p.y);
    } else if (id == 10) { float a = p.x > 0.0 ? p.x - 0.066 : p.x + 0.066; float k = abs(fract(atan(a, p.z) * 2.8648) - 0.5); alb = mix(alb, alb * 1.75, soft((k - 0.065) * 0.018, px) * 0.7); }
    else if (id == 2) { vec2 g = abs(fract(vec2(h * 23.0, p.y * 23.0)) - 0.5), g2 = abs(fract(vec2(h * 23.0 + 0.5, p.y * 23.0 + 0.5)) - 0.5); float l = max(step(0.42, max(g.x, g.y)) * 0.55, step(0.475, max(g2.x, g2.y))); alb = mix(alb, alb * vec3(0.50, 0.36, 0.30), l * 0.75 * smoothstep(0.008, 0.002, px)); }
    else if (id == 1 && n.z > 0.0) {
      vec2 f = facing(p); float s = f.x > 0.0 ? 1.0 : -1.0; vec2 q = vec2(abs(f.x), f.y); float line = 0.0, stern = 1.0 - smoothstep(0.35, 0.8, uColour);
      float bag = abs(length((q - vec2(0.30, -0.10)) * vec2(0.92, 1.0)) - 0.205); line = max(line, 0.55 * stern * smoothstep(0.018, 0.0, bag) * smoothstep(-0.20, -0.29, q.y) * smoothstep(0.16, 0.05, abs(q.x - 0.30)));
      line = max(line, 0.5 * stern * smoothstep(0.012, 0.0, abs(q.x - 0.055 - 0.1 * abs(q.y - 0.27))) * smoothstep(0.10, 0.03, abs(q.y - 0.27)));
      line = max(line, (0.25 + 0.35 * stern) * smoothstep(0.016, 0.0, abs(q.x - 0.27 - 0.55 * (q.y + 0.95) * (q.y + 0.55))) * smoothstep(-1.02, -0.90, q.y) * smoothstep(-0.52, -0.64, q.y));
      alb = mix(alb, alb * vec3(0.68, 0.47, 0.41), line);
      vec2 c = f * 21.0, g = floor(c), r = hash22(g); float fr = length(fract(c) - 0.25 - r * 0.5) - 0.13 - 0.10 * r.x; float where = smoothstep(0.30, 0.10, length((q - vec2(0.36, -0.36)) * vec2(1.0, 1.35)));
      alb = mix(alb, alb * vec3(0.78, 0.50, 0.36), aa(fr) * step(0.35, r.y) * where * 0.65);
      alb = weep(alb, f);
    }
    // His own colours come back from the heart outwards.
    if (uColour < 0.999) {
      float d = length((p - vec3(0.03, 1.24, 0.12)) * vec3(1.0, 0.92, 1.0)) + (texture2D(uNoise, p.xy * 1.7 + p.z).r - 0.5) * 0.34;
      float f = uColour * 1.75 - 0.10, m = smoothstep(f, f + 0.10, d); alb = mix(alb, vec3(grey(alb)) * (id == 3 ? 0.42 : 1.0), m);
      alb += vec3(1.0, 0.72, 0.35) * smoothstep(0.10, 0.0, abs(d - f - 0.02)) * smoothstep(0.02, 0.12, uColour) * 0.35;
    }
    return alb;
  }
`;

// For these he needs both hands, so the briefcase is put down beside him
const BOTH_HANDS = new Set(["hug", "cheer", "gasp", "shrug", "give", "laugh", "cower", "carry"]);
// Points on his head, given as sculpted (the head was scaled up afterwards, see graa.py)
const onHead = (x, y, z) => [x * 1.14, (y - 1.52) * 1.14 + 1.465, z * 1.14];

export class Graa extends Person {
  constructor(data, opts = {}) {
    super(data, {
      name: "graa",
      pattern: GRAA_PATTERN,
      colours: { hair: "#c8552a", skin: "#f3b496" },
      groups: ["hat", "case"],
      face: { y: 1.7044, scale: 0.228, eyeGap: 0.3, eyeW: 0.116, eyeH: 0.168, mouthY: -0.775, mouthW: 0.15, iris: "#5f8f5a", browCol: "#9c3f1a", blush: "#ff5f48", blushAmount: 0.8, front: 0.05, brow: 0.046, browL: 0.135, line: 0.02 },
      gait: { walk: 1.7, run: 4.2, step: [0.66, 1.25], bounce: [0, 0], arms: 0.62 },
      headHeight: 1.72,
      armFix: 0,
      radius: 0.3,
      turn: 7,
      touch: { chin: onHead(-0.06, 1.5, 0.2), elbow: [-0.1, 1.17, 0.2], mouth: onHead(-0.045, 1.56, 0.24), belly: [0.1, 1.05, 0.2], cheek: onHead(0.155, 1.6, 0.12) },
      ...opts,
    });
    Object.assign(this.puppet.u, { uColour: { value: 0 }, uTears: { value: 0 } });
    this.colour = opts.colour ?? 0; // 0 = everything about him is grey, 1 = himself again
    this.tint = this.colour;
    this.holding = "case"; // "case", "notes" or null
    this.writing = 0; // 0..1 scribbles in the notebook (needs holding = "notes")
    this.chair = false; // gesture "sit": false = down in the grass with his knees up, true = on a seat 0.6 m high
    this.floorSit = 0;
    this.own = { L: 0, R: 0 }; // arms busy with a gesture other than sitting
    this.hatOn = true;
    this.down = 0; // 1 = the briefcase stands on the ground beside him
    this.pen = 0;
    this.hatY = new Spring(0, 95, 6);
    this.tail = 0;
    this.idle = 2 + Math.random() * 3;
    this.fid = null;
    this.jiggle("tail", { tip: [0, -0.36, -0.06], k: 120, c: 8, max: 0.5 });
    this.jiggle("flapL", { tip: [0, -0.36, 0.04], k: 190, c: 11, max: 0.35 }).jiggle("flapR", { tip: [0, -0.36, 0.04], k: 190, c: 11, max: 0.35 });
    this.jiggle("scarf", { tip: [0, -0.14, 0.03], k: 170, c: 9, max: 0.4 }).jiggle("scarf2", { tip: [0, -0.16, 0.01], k: 110, c: 7, max: 0.7 });
    this.jiggle("case", { tip: [0, -0.2, 0], k: 70, c: 4.5, max: 0.6 });
    this.jiggle("nose", { tip: [0, -0.04, 0.15], k: 1100, c: 16, max: 0.12, air: 0 });
  }
  feel(m) {
    if (m !== this.mood && (m === "scared" || m === "surprised")) this.popHat(m === "scared" ? 1 : 0.6);
    return super.feel(m);
  }
  /** The hat jumps off his head and lands again. */
  popHat(force = 1) {
    this.hatY.kick(3.4 * force);
  }
  /** Lifts the hat politely. */
  tipHat() {
    this.fid = { kind: "tip", t: 0, asked: true };
    return this;
  }
  setGroups() {
    const want = ["base", this.hatOn && "hat", this.cryNow > 0.12 && "hanky", this.holding].filter(Boolean),
      key = want.join();
    if (key === this.groupKey) return;
    this.groupKey = key;
    this.puppet.show(want, this.opts);
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      u = this.puppet.u,
      go = this.move * (1 - this.air) * (1 - this.swim),
      still = 1 - this.move;
    // Colour: the light turns warm at once, the pigment spreads from the heart
    this.tint += clamp(this.colour - this.tint, -0.4 * dt, 0.4 * dt);
    u.uGrey.value = 1 - smooth(0, 0.08, this.tint);
    u.uColour.value = this.tint;
    const kind = smooth(0.35, 0.9, this.tint),
      proud = this.mix("proud"),
      sly = this.mix("sly", 5),
      scared = this.mix("scared", 12),
      cry = (this.cryNow = this.mix("cry", 5)),
      moved = this.mix("moved", 5),
      sad = this.mix("sad", 5),
      angry = this.mix("angry"),
      soft_ = Math.max(cry, moved, sad),
      stiff = clamp((1 - kind) * (1 - Math.max(scared, soft_, sly * 0.8)) + proud * 0.7);
    this.setGroups();
    const drop = this.holding === "case" && this.move < 0.3 && this.grounded && !this.seated && (this.floorSit > 0.2 || Math.max(cry, scared) > 0.4 || this.active.some((a) => !a.out && BOTH_HANDS.has(a.name)));
    this.down = damp(this.down, drop ? 1 : 0, drop ? 9 : 6, dt);
    const grip = (this.grip = this.holding === "case" && this.down < 0.5);
    this.stride(dt, go);
    // Posture: chest out and chin up, or gently folded
    j.spine.rotation.x += -0.05 * stiff + 0.05 * kind * (1 - proud) + 0.13 * sly + 0.16 * cry + 0.06 * (moved + sad) - 0.16 * scared + 0.08 * angry;
    j.chest.rotation.x += -0.07 * stiff + 0.06 * kind * (1 - proud) + 0.06 * sly + 0.14 * cry + 0.08 * (moved + sad) - 0.05 * scared;
    j.neck.rotation.x += 0.04 * kind + 0.34 * sly + 0.2 * cry + 0.12 * (moved + sad) - 0.10 * scared + 0.2 * angry - 0.05 * stiff;
    j.head.rotation.x += -0.05 * stiff - 0.10 * proud - 0.40 * sly + 0.08 * cry + 0.05 * kind * still - 0.12 * angry;
    j.head.rotation.z += (0.05 + 0.02 * Math.sin(t * 0.7)) * kind * still + 0.07 * moved;
    j.head.position.z += 0.02 * sly;
    j.chest.scale.x *= 1 + 0.035 * stiff + 0.03 * proud * Math.max(0, Math.sin(t * 1.9));
    j.neck.position.y += 0.012 * stiff - 0.016 * (kind + soft_ * 0.5) * still - 0.03 * scared;
    // The moustache says what he will not: waxed and proud, bristling with fright, or hanging like wet string
    const wax = 0.1 * proud + 0.05 * stiff - 1.25 * Math.max(sad, cry) - 0.5 * moved * (1 - cry) + 0.55 * scared + 0.16 * kind * (1 - soft_) + (this.puppet.f.mouth ?? 0) * 0.12;
    this.wax ||= new Spring(0, 260, 11);
    this.wax.step(dt, wax + Math.sin(t * 2.1) * 0.02);
    for (const s of TWO) {
      const g = s === "L" ? 1 : -1,
        k = j[`stache${s}`];
      k.rotation.z += g * (this.wax.x + (s === "L" ? 0.25 * sly : -0.1 * sly) * (0.6 + 0.4 * Math.sin(t * 2.3)));
      k.rotation.y -= g * 0.12 * Math.max(0, -this.wax.x);
    }
    // A heron's head: darts forward, then waits for the body
    const hp = (this.phase * 2) % TAU,
      dart = go * (1 - this.run * 0.6) * (hp < 2 ? smooth(0, 2, hp) : 1 - (hp - 2) / (TAU - 2));
    j.neck.rotation.x += dart * 0.13;
    j.head.rotation.x -= dart * 0.13;
    j.head.position.z += dart * 0.02 - 0.01 * go;
    if (sly > 0.02) {
      const q = Math.sin(t * 1.15),
        l = Math.sign(q) * Math.abs(q) ** 0.35;
      if (!this.lookPoint) j.head.rotation.y += l * 0.42 * sly * still;
      j.nose.rotation.x += Math.sin(t * 19) * 0.05 * sly * smooth(0.2, 0.6, Math.sin(t * 1.7));
    }
    if (scared > 0.02) {
      const q = Math.sin(t * 34) * 0.012 * scared;
      j.spine.rotation.z += q;
      j.head.rotation.z -= q * 1.5;
      j.stache.rotation.z += Math.sin(t * 41) * 0.07 * scared;
      for (const s of TWO) if (still > 0.5) (j[`leg${s}`].rotation.z += (s === "L" ? -0.12 : 0.12) * scared), (j[`shin${s}`].rotation.x += 0.12 * scared);
      for (const s of TWO) if (!(s === "L" && grip)) reach(this, s, onHead((s === "L" ? 1 : -1) * 0.158, 1.585, 0.125), scared * still, { pole: [s === "L" ? 1 : -1, -0.9, 0.1], twist: s === "L" ? 0.5 : -0.5 });
    }
    // Arms: one stays behind his back while he is being important
    for (const s of TWO) this.own[s] = damp(this.own[s], this.active.some((a) => a.name !== "sit" && !a.out && a.g.keys.some((k) => k[1][`arm${s}`])) ? 1 : 0, 11, dt);
    const free = 1 - lerp(Math.max(this.armBusy.L, this.armBusy.R), Math.max(this.own.L, this.own.R), this.floorSit),
      behind = stiff * free * (1 - this.pen) * (1 - this.run) * (this.fid ? 1 - bell(this.fid.t, this.fid.len ?? 2, 0.3) : 1) * (this.sitNow > 0.1 ? 0 : 1);
    reach(this, "R", [-0.02, 0.965, -0.2], behind * 0.96, { pole: [-1, -0.2, -0.5], twist: 0.4 });
    if (grip) {
      j.armL.rotation.x *= 1 - 0.65 * free;
      j.foreL.rotation.x *= 1 - 0.6 * free;
    }
    if (kind > 0.02) {
      // Shy hands find each other
      const e = kind * still * free * (1 - this.pen) * (1 - Math.max(cry, moved, scared)) * (grip ? 0 : 1) * (this.fid ? 0 : 1) * (1 - this.sitNow);
      this.shy = damp(this.shy ?? 0, e, 6, dt);
      const w = Math.sin(t * 1.7) * 0.012;
      reach(this, "L", [0.035, 1.0 + w, 0.2], this.shy, { pole: [1, -0.3, -0.3], twist: 0.6 });
      reach(this, "R", [-0.035, 0.99 - w, 0.21], this.shy, { pole: [-1, -0.3, -0.3], twist: -0.6 });
    }
    if (moved > 0.02) reach(this, "R", [0.03, 1.255 + Math.sin(t * 1.9) * 0.004, 0.19], moved * free, { pole: [-1, -0.6, 0], twist: -0.5 });
    if (cry > 0.02) this.weepLoudly(t, cry * free);
    this.write(dt, still);
    if (!this.pen && !cry) this.fidget(dt, still * (this.busy ? 0 : 1) * (1 - Math.max(scared, moved)), kind);
    else this.fid = null;
    // Coat tails follow the legs
    const L = j.legL.rotation.x,
      R = j.legR.rotation.x,
      sit = this.sitNow;
    j.flapL.rotation.x += Math.min(0, L * 0.82) * (1 - sit) - 0.62 * sit;
    j.flapR.rotation.x += Math.min(0, R * 0.82) * (1 - sit) - 0.62 * sit;
    j.flapL.rotation.z += 0.06 * go + 0.42 * sit;
    j.flapR.rotation.z -= 0.06 * go + 0.42 * sit;
    j.flapL.rotation.y += 0.35 * sit;
    j.flapR.rotation.y -= 0.35 * sit;
    j.tail.rotation.x += Math.max(0, L, R) * 0.75 * (1 - sit) + 0.35 * this.run * go;
    if (this.chair || this.seated) (j.shinL.rotation.x += 1.12 * sit), (j.shinR.rotation.x += 1.12 * sit);
    if (this.seated) (j.hips.position.y -= 0.535 * sit), (this.sunk = 0.775 * sit);
    this.sitOnGrass(dt, sit);
    // Hat
    const y = Math.max(0, this.hatY.step(dt, 0));
    if (this.hatY.x < 0) (this.hatY.x = 0), (this.hatY.v = Math.abs(this.hatY.v) * 0.32);
    j.hat.position.y += y * 0.75;
    j.hat.rotation.z += Math.sin(y * 9) * 0.35 * Math.min(1, y * 5) + 0.1 * kind;
    j.hat.rotation.x += y * 0.5 - 0.05 * kind + 0.07 * stiff;
    // The case hangs from the fist
    if (this.holding === "case") {
      handAt(this, "L", [0, 0, 0], j.case.position, null);
      upright(j, j.case.quaternion);
      j.case.quaternion.multiply(q0.setFromAxisAngle(v0.set(1, 0, 0), Math.sin(this.phase) * 0.1 * go));
      if (this.down > 0.003) {
        const e = this.down * this.down * (3 - 2 * this.down);
        v0.set(lerp(0.4, 0.6, this.floorSit), 0.312 - this.lift - this.offset.y, lerp(0.1, 0.2, this.floorSit)).applyMatrix4(rel(j.chest, m0).invert());
        j.case.position.lerp(v0, e);
        j.case.rotateY(0.35 * e);
      }
    }
  }
  /** All that leg has to go somewhere: hips on the ground, knees up, arms across them. */
  sitOnGrass(dt, sit) {
    const j = this.j,
      f = (this.floorSit = damp(this.floorSit, sit > 0.05 && !this.chair && !this.seated ? 1 : 0, sit > 0.05 ? 5 : 3.6, dt));
    if (f < 0.004) return;
    this.sunk = lerp(this.sunk, 0.775, f);
    const up = -this.lift, // the gesture has already let the whole body down a little
      sink = Math.sin(Math.min(1, f) * Math.PI) * 0.1;
    j.hips.position.y -= (0.775 - up) * f;
    j.hips.rotation.x -= 0.16 * f;
    j.spine.rotation.x += 0.2 * f + sink;
    j.chest.rotation.x += 0.16 * f;
    j.neck.rotation.x -= 0.1 * f;
    const breath = Math.sin(this.t * 1.5) * 0.006;
    for (const s of TWO) {
      const g = s === "L" ? 1 : -1;
      plant(this, s, 0.46 + 0.05 * g, up, -0.12 + 0.06 * Math.sin(this.t * 1.3) * (g > 0 ? 1 : 0), f);
      j[`leg${s}`].rotation.z += g * 0.13 * f;
      if (this.grip && s === "L") continue;
      // A forearm over each knee, the hand hanging
      rel(j[`shin${s}`], m0);
      rel(j.chest, m1).invert();
      v6.setFromMatrixPosition(m0);
      v6.y += 0.065 + breath;
      v6.z += 0.09;
      v6.x -= g * 0.02;
      v6.applyMatrix4(m1).add(j.chest.userData.bind);
      reach(this, s, v6, f * (1 - (s === "R" ? this.cryNow : 0)) * (1 - this.own[s]), { pole: [g, 0.4, -0.6], bend: [0.7, 0, 0] });
    }
    for (const s of TWO) (j[`flap${s}`].rotation.x += lerp(0, -0.75, f)), (j[`flap${s}`].position.y -= 0.01 * f);
    j.tail.rotation.x += 1.25 * f;
  }
  /** Long steps with the knees lifted like a wading heron; the standing foot never slides. */
  stride(dt, w) {
    if (w < 0.004) return;
    const j = this.j,
      g = this.gait,
      run = this.run,
      speed = this.speed / this.size,
      S = lerp(g.step[0], g.step[1], run) * (1 + smooth(g.run * 1.2, g.run * 1.9, speed) * 0.35) * smooth(0, 0.55, speed + 0.2),
      len = 0.752;
    const feet = {};
    let low = 1;
    for (const s of TWO) {
      let a = (this.phase + (s === "L" ? 0 : Math.PI) + Math.PI / 2) % TAU;
      const u = a / Math.PI; // 0..1 swinging, 1..2 standing
      if (u < 1) {
        const k = smooth(0.1, 0.97, u),
          up = Math.sin(Math.PI * u ** 0.92);
        feet[s] = { z: lerp(-S / 2, S / 2, k), y: up ** 1.15 * lerp(0.4, 0.3, run), pitch: u < 0.55 ? lerp(0.55, 0.85, u / 0.55) : lerp(0.85, -0.38, smooth(0.55, 0.92, u)) };
      } else {
        const p = u - 1;
        feet[s] = { z: S / 2 - S * p, y: smooth(0.72, 1, p) * 0.055, pitch: -0.38 * smooth(0.16, 0, p) + 0.55 * smooth(0.72, 1, p) };
        low = Math.min(low, Math.sqrt(Math.max(0.05, len * len - feet[s].z ** 2)));
      }
    }
    const fly = run * 0.09 * Math.abs(Math.cos(this.phase)) ** 1.5; // both feet leave the ground when he hurries
    j.hips.position.y += (low - len + 0.004) * lerp(0.86, 0.95, run) * w + (fly - 0.035 * run) * w;
    j.hips.rotation.y *= 1 - 0.4 * w;
    for (const s of TWO) plant(this, s, feet[s].z - 0.012, feet[s].y + fly * 0.6, feet[s].pitch, w);
  }
  weepLoudly(t, w) {
    const j = this.j,
      c = t % 4.6,
      sob = Math.abs(Math.sin(t * 5.2)) ** 2 * (c < 3 ? 1 : 0.2),
      honk = bell(c - 3.05, 1.35, 0.25); // then he blows that nose
    j.chest.position.y += sob * 0.016 * w;
    j.chest.rotation.x += sob * 0.05 * w;
    j.head.rotation.x += sob * 0.05 * w - honk * 0.12 * w;
    j.head.rotation.y += Math.sin(t * 2.6) * 0.07 * (1 - honk) * w;
    const h = honk * (0.5 + 0.5 * Math.sin(t * 46));
    reach(this, "R", onHead(-0.055 * (1 - honk) - 0.03 * honk + Math.sin(t * 7) * 0.012 * (1 - honk), lerp(1.655, 1.585, honk), 0.27 + honk * 0.05), w, { pole: [-1, -0.6, 0.1], twist: 0.4 });
    j.nose.scale.set(1 + h * 0.1, 1 + h * 0.1, 1 - h * 0.12);
    j.stache.rotation.x += h * 0.35 * w;
    j.hat.position.y += h * 0.018 * w;
    if (honk > 0.9 && !this.honked) (this.honked = true), this.onHonk?.();
    if (honk < 0.05) this.honked = false;
  }
  write(dt, still) {
    const j = this.j,
      on = this.holding === "notes";
    this.pen = damp(this.pen, on ? clamp(this.writing) : 0, 6, dt);
    if (this.pen < 0.004) this.pen = 0;
    if (!on) return;
    const w = this.pen,
      t = (this.penT = (this.penT ?? 0) + dt);
    if (w > 0) {
      const c = t % 5.6,
        look = bell(c - 3.9, 1.5, 0.3), // up again: a sharp glance over the notebook
        line = (c * 0.9) % 1,
        s = 1 - look;
      const B = [0.055, 1.205, 0.31];
      reach(this, "L", [B[0] + 0.045, B[1] - 0.085, B[2] - 0.012], w, { pole: [1, -0.8, -0.2], twist: 0.9 });
      const px = B[0] + 0.045 - line * 0.085 + Math.sin(t * 24) * 0.004 * s,
        py = B[1] + 0.05 - Math.floor((c * 0.9) % 4) * 0.022 + Math.cos(t * 31) * 0.004 * s;
      reach(this, "R", [px - 0.052, py - 0.052 + look * 0.03, B[2] - 0.085 - look * 0.03], w, { pole: [-1, -0.7, -0.1], twist: -0.4 });
      j.neck.rotation.x += 0.16 * w * s;
      j.head.rotation.x += lerp(0.3, -0.08, look) * w;
      if (!this.lookPoint) (this.puppet.saccade = 1), this.puppet.lookGoal.set(lerp(0.12, 0, look), lerp(-0.7, 0.05, look));
      v0.set(B[0], B[1], B[2]).sub(j.chest.userData.bind);
      handAt(this, "R", [0, 0, 0], v1, null);
      v2.set(px, py, B[2] - 0.012).sub(j.chest.userData.bind).sub(v1).normalize();
    }
    // Book and pencil live in the fists, and turn towards the page when he writes
    handAt(this, "L", [0.03, -0.028, 0.01], j.book.position, null);
    upright(j, j.book.quaternion).multiply(q0.setFromEuler(new THREE.Euler(0.15, 0.3, 0.12)));
    if (w > 0) {
      j.book.position.lerp(v0, w);
      j.book.quaternion.slerp(q0.setFromEuler(new THREE.Euler(0.5, 0.06, 0.05)), w);
    }
    handAt(this, "R", [0, 0, 0], j.pencil.position, q1);
    j.pencil.quaternion.copy(q1).multiply(q0.setFromEuler(new THREE.Euler(0.5, 0, 0)));
    if (w > 0) j.pencil.quaternion.slerp(q0.setFromUnitVectors(v3.set(0, 0, 1), v2), w);
  }
  fidget(dt, w, kind) {
    if (!this.fid) {
      this.idle -= dt * w;
      if (this.idle < 0 && w > 0.9 && !Actor.onStage) {
        this.idle = 4 + Math.random() * 6;
        const list = kind > 0.5 ? ["neck", "tip"] : ["twirl", "twirl", "hat", "badge", "heels"];
        this.fid = { kind: list[Math.floor(Math.random() * list.length)], t: 0 };
      }
      return;
    }
    const f = this.fid,
      j = this.j;
    f.t += dt;
    if (w < 0.4 && !f.asked) f.out = (f.out ?? 1) - dt * 5;
    const o = clamp(f.out ?? 1),
      len = (f.len = { twirl: 2.6, hat: 1.7, badge: 2.2, heels: 3, neck: 2, tip: 1.9 }[f.kind]);
    if (f.kind === "twirl") {
      const e = bell(f.t, len, 0.5) * o,
        a = f.t * 11;
      reach(this, "R", onHead(-0.137 + Math.cos(a) * 0.009, 1.627 + Math.sin(a) * 0.009, 0.178), e, { pole: [-1, -0.7, 0.1], twist: 0.6 });
      j.stache.rotation.z += -0.1 * e + Math.sin(a) * 0.05 * e;
      j.head.rotation.z -= 0.06 * e;
      j.head.rotation.x -= 0.05 * e;
    } else if (f.kind === "hat" || f.kind === "tip") {
      const e = bell(f.t, len, 0.45) * o,
        up = f.kind === "tip" ? bell(f.t - 0.45, 1.05, 0.28) : 0,
        s = f.kind === "hat" ? Math.sin(f.t * 15) * 0.02 * bell(f.t - 0.4, 0.8, 0.2) : 0;
      reach(this, "R", onHead(-0.155 + up * 0.03, 1.835 + up * lerp(0.1, 0.17, kind), 0.15 + up * 0.06), e, { pole: [-1, -0.4, 0.2], twist: 0.5 });
      j.hat.position.y += up * lerp(0.075, 0.15, kind) * o;
      j.hat.position.z += up * 0.045 * o;
      j.hat.rotation.x += up * 0.35 * o;
      j.hat.rotation.y += s * 4;
      j.head.rotation.x += up * lerp(0.1, 0.26, kind) * o;
      j.spine.rotation.x += up * lerp(0.03, 0.13, kind) * o;
    } else if (f.kind === "badge") {
      const e = bell(f.t, len, 0.45) * o;
      reach(this, "R", [0.07, 1.25 + Math.sin(f.t * 16) * 0.012, 0.185], e, { pole: [-1, -0.6, 0.1], twist: -0.3 });
      j.head.rotation.x += 0.24 * e;
      j.head.rotation.y += 0.22 * e;
    } else if (f.kind === "heels") {
      const e = bell(f.t, len, 0.5) * o,
        q = Math.sin(f.t * 4.2);
      j.hips.position.y += (0.5 + 0.5 * q) * 0.028 * e;
      for (const s of TWO) (j[`foot${s}`].rotation.x += (0.5 + 0.5 * q) * 0.3 * e), (j[`foot${s}`].position.y -= 0);
      j.chest.rotation.x -= 0.03 * e * q;
    } else if (f.kind === "neck") {
      const e = bell(f.t, len, 0.45) * o;
      reach(this, "R", onHead(-0.09, 1.55 + Math.sin(f.t * 12) * 0.012, -0.1), e, { pole: [-1, 0.3, 0.3] });
      j.head.rotation.x += 0.2 * e;
      j.head.rotation.z += 0.14 * e;
      this.puppet.lookGoal.set(0.7, -0.6);
      this.puppet.saccade = 0.3;
    }
    if (f.t > len || o <= 0) this.fid = null;
  }
}

// ==============================================================================================
// Snuser: the drone
// ==============================================================================================
const CAMERA_LENS_V = /* glsl */ `
  uniform mat4 uM; varying vec3 vL, vW, vN;
  void main(){ vL = position; vec4 w = uM * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(uM) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const CAMERA_LENS_F = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uLight, uLid; uniform vec4 uAim; // look x, y, aperture, swirl
  uniform vec4 uLids; // upper, lower, tilt, joy
  uniform float uScan, uGrey, uDrawn, uSpin; varying vec3 vL, vW, vN;
  float edge(float d){ return smoothstep(0.7, -0.7, d / max(fwidth(d), 1e-5)); }
  void main(){
    vec3 l = normalize(vL), n = normalize(vN), v = normalize(cameraPosition - vW); vec2 p = l.xy;
    vec2 q = p - uAim.xy * vec2(0.34, 0.30) * (1.0 - 0.35 * length(p)); float r = length(q), a = atan(q.y, q.x);
    float sw = uAim.w; a += sw * (r * 9.0 - uSpin * 9.0);
    // Deep glass: dark, with a cool sheen, and rings that catch the light
    vec3 c = mix(vec3(0.012, 0.016, 0.026), vec3(0.03, 0.05, 0.085), smoothstep(1.0, 0.2, length(p)));
    float ap = uAim.z; // radius of the glowing opening
    float hex = r * (1.0 + 0.045 * cos((a + uSpin * 0.4) * 6.0));
    c = mix(c, vec3(0.045, 0.055, 0.075) * (0.75 + 0.5 * step(0.5, fract(a * 0.95493 + uSpin * 0.38))), edge(abs(r - 0.60) - 0.17));
    c += uLight * 0.55 * edge(abs(r - 0.775) - 0.016); c += uLight * 0.25 * edge(abs(r - 0.42) - 0.010);
    float ticks = step(0.70, fract(a * 3.8197 - uSpin * 1.2)); c += uLight * 0.40 * ticks * edge(abs(r - 0.835) - 0.028);
    float glow = edge(hex - ap); c = mix(c, uLight * (1.15 + 0.9 * smoothstep(ap, 0.0, r)), glow); c = mix(c, vec3(1.0) * dot(uLight, vec3(0.4)) + uLight * 1.6, smoothstep(ap * 0.55, ap * 0.25, r) * 0.75);
    c += uLight * 0.35 * smoothstep(0.55, 0.0, r);
    if (sw > 0.01) { float s = sin(a * 2.0 + r * 16.0 - uSpin * 14.0); c = mix(c, mix(vec3(0.02, 0.03, 0.05), uLight * 1.6, smoothstep(-0.25, 0.25, s)), sw * smoothstep(0.98, 0.85, length(p))); }
    if (uScan > 0.01) { float y = sin(uTime * 3.4) * 0.72; c += uLight * uScan * (1.7 * smoothstep(0.045, 0.0, abs(p.y - y)) + 0.35 * smoothstep(0.35, 0.0, (p.y - y) * sign(cos(uTime * 3.4)) * -1.0) * step(0.0, (p.y - y) * -sign(cos(uTime * 3.4)))); }
    // Glass on top: window light that stays put while the lens turns
    vec3 vr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), vu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 h = vec2(dot(n, vr), dot(n, vu));
    vec3 rf = reflect(-v, n); float fr = 0.04 + 0.7 * pow(1.0 - sat(dot(n, v)), 3.0); c = mix(c, mix(uHorizon, uZenith, sat(rf.y)), fr);
    float w1 = smoothstep(0.02, -0.02, max(abs(h.x + 0.30 + h.y * 0.12) - 0.135, abs(h.y - 0.40 + h.x * 0.15) - 0.125)); w1 *= smoothstep(0.006, 0.016, abs(h.x + 0.30 + h.y * 0.12)) * smoothstep(0.006, 0.016, abs(h.y - 0.40 + h.x * 0.15));
    c = mix(c, vec3(1.25), w1 * 0.80); c = mix(c, vec3(1.0), smoothstep(0.075, 0.05, length(h - vec2(0.33, -0.30))) * 0.55);
    // Shutters: two enamel lids, the only face it has
    float up = uLids.x - uLids.z * abs(p.x) * 0.9 - 0.10 * p.x * p.x, lo = uLids.y - 0.42 * uLids.w * p.x * p.x - 0.05 * p.x * p.x;
    float d = max(p.y - up, lo - p.y); vec3 lit = uSunCol * smoothstep(-0.2, 0.8, dot(n, uSunDir)) * sunShadow(vW + n * 0.02, n) + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5) + pointLights(vW, n) + 0.05;
    c *= mix(1.0, 0.45, smoothstep(-0.20, 0.0, d)); vec3 lc = uLid * lit; float slat = fract((p.y > 0.0 ? p.y - up : lo - p.y) * 5.0); lc *= 0.86 + 0.20 * smoothstep(0.0, 0.2, slat) - 0.18 * smoothstep(0.92, 1.0, slat);
    c = mix(c, lc, edge(-d)); c = mix(c, vec3(0.03), edge(abs(d - 0.012) - 0.018));
    c = mix(c, vec3(0.02), smoothstep(0.90, 1.0, length(p)) * 0.8);
    float g = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(g), uGrey);
    gl_FragColor = vec4(applyFog(c, vW), 1.0 - uDrawn);
  }`;
const lensDome = new THREE.SphereGeometry(1, 36, 14, 0, TAU, 0, Math.PI * 0.5).rotateX(Math.PI / 2);

const BLUR_F = /* glsl */ `
  uniform vec3 uTone; uniform float uOn, uTurn; varying vec3 vL, vW, vN;
  void main(){
    float r = length(vL.xz), a = atan(vL.z, vL.x); vec3 n = vec3(0.0, 1.0, 0.0), v = normalize(cameraPosition - vW);
    float ghost = 0.5 + 0.5 * cos(3.0 * (a + uTurn)); float al = smoothstep(1.0, 0.94, r) * smoothstep(0.06, 0.16, r) * (0.16 + 0.34 * ghost * ghost + 0.16 * smoothstep(0.80, 0.96, r));
    vec3 lit = uTone * (uSunCol * 0.7 + uSkyCol * 0.9 + pointLights(vW, n)); lit += uSunCol * 0.35 * pow(sat(1.0 - abs(dot(normalize(v + uSunDir), n) - 0.85) * 3.0), 2.0);
    gl_FragColor = vec4(applyFog(lit, vW), al * uOn);
  }`;
const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);

const DRONE_PATTERN = /* glsl */ `
  uniform vec3 uTintCol, uTintDot, uLampA, uLampB, uLampC; uniform float uHappy;
  float sdf(float d, float px){ return smoothstep(px, -px, d); }
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    float px = length(fwidth(p));
    if (id == 8) return p.y > 0.67 && abs(p.x) < 0.06 ? uLampA : p.z < -0.2 ? vec3(1.0, 0.10, 0.05) * dot(uLampA, vec3(0.5)) : p.x > 0.0 ? uLampB : uLampC;
    if (id == 15) {
      vec3 q = p - vec3(0.0, 0.5, 0.0); float a = atan(q.x, q.y); vec3 c = alb;
      // Scratches and scuffs: it has bumped into every fence on the island
      vec2 s = vec2(a * 0.17, q.z); for (int i = 0; i < 3; i++) { float t = float(i) * 2.1 + 0.6; vec2 r = mat2(cos(t), sin(t), -sin(t), cos(t)) * s; vec2 g = r * vec2(9.0, 46.0) + float(i) * 7.3; vec2 h = hash22(floor(g)); vec2 f = fract(g);
        float l = step(0.80, h.x) * sdf(abs(f.y - 0.3 - h.y * 0.4) - 0.035, px * 46.0) * smoothstep(0.0, 0.15, f.x) * smoothstep(0.55 + h.y * 0.4, 0.45 + h.y * 0.3, f.x); c = mix(c, i == 1 ? c * 0.62 : c * 1.35 + 0.05, l * 0.55 * (1.0 - 0.6 * uHappy)); }
      c *= 0.93 + 0.14 * texture2D(uNoise, s * 1.7).a;
      // Police livery: a dark band with a paw print on either side
      float band = max(abs(q.z + 0.075) - 0.052, 0.0 - (p.y - 0.30)); float dark = sdf(band, px) * (1.0 - uHappy); if (q.z < 0.04) c = mix(c, vec3(0.075, 0.085, 0.115), dark * 0.92);
      float chk = step(0.5, fract(a * 6.3662 + step(0.0, q.z + 0.075 + 0.040) * 0.5)) * sdf(abs(abs(q.z + 0.075) - 0.040) - 0.0085, px); if (q.z < 0.04) c = mix(c, vec3(0.70), chk * (1.0 - uHappy) * 0.85);
      vec2 w = vec2(q.z + 0.075, q.y - 0.045); if (abs(q.x) > 0.09 && q.z < 0.04) { float k = length((w + vec2(0.0, 0.012)) * vec2(1.0, 1.15)) - 0.0155; for (int i = 0; i < 4; i++) { float b = (float(i) - 1.5) * 0.62; k = min(k, length((w - vec2(sin(b), cos(b)) * 0.027 + vec2(0.0, 0.006)) * vec2(1.0, 0.85)) - 0.0068); } c = mix(c, vec3(0.72), sdf(k, px) * (1.0 - uHappy)); }
      // Panel lines
      c *= 1.0 - 0.45 * sdf(abs(q.z + 0.205) - 0.0016, px); if (q.z < -0.21) c *= 1.0 - 0.55 * sdf(abs(fract(length(q.xy) * 42.0) - 0.5) - 0.13, px * 42.0) * step(0.03, length(q.xy)) * step(length(q.xy), 0.10);
      // Painted by children: colour, dots and hearts
      if (uHappy > 0.01) {
        vec3 t = uTintCol * (0.80 + 0.5 * dot(alb, vec3(0.6))); vec2 g = vec2(a * 2.8648, q.z * 17.0); g.x += step(1.0, mod(g.y, 2.0)) * 0.5; vec2 i = floor(g), f = fract(g) - 0.5; float h = hash12(i + 3.0);
        float d = h > 0.45 ? length(f) - 0.25 : length(vec2(abs(f.x), f.y + 0.05 - 0.75 * sqrt(abs(f.x)) * 0.42) ) - 0.23; t = mix(t, uTintDot, sdf(d, px * 17.0) * step(-0.235, q.z) * step(q.z, 0.17));
        c = mix(c, t, smoothstep(0.0, 1.0, uHappy * 1.5 - (q.z + 0.3)));
      }
      return c;
    }
    return alb;
  }
`;

export class Snuser extends Actor {
  /** opts.tint: the colour it is painted in after the finale, opts.dots: colour of the dots. */
  constructor(data, opts = {}) {
    super(data, { name: "snuser", pattern: DRONE_PATTERN, ...opts });
    this.alarm = 0; // 0..1 calm pale blue .. orange-red, flashing, pointing like a hunting dog
    this.scan = 0; // 0..1 sweeps left and right
    this.dizzy = 0; // 0..1 spins with a swirling lens
    this.snow = 0; // 0..1 drops down and becomes a snowman
    this.happy = 0; // 0..1 painted, carries flowers
    this.club = null; // a colour: all its lamps shine in it (see Drone.disco)
    this.hover = 0.34; // metres of air under the brush (a game body that hovers takes over)
    this.headHeight = 0.5 + this.hover;
    this.radius = 0.38;
    this.wag = 0.35;
    this.n = { alarm: 0, scan: 0, dizzy: 0, snow: 0, happy: 0, hover: this.hover };
    this.pops = [0, 0, 0, 0].map(() => new Spring(0, 210, 11));
    this.spin = 0;
    this.rev = 1;
    this.lensT = 0;
    this.blink = 0;
    this.nextBlink = 2;
    this.bucketY = new Spring(0, 160, 9);
    const u = this.puppet.u,
      lin = (c) => ({ value: new THREE.Color(c) });
    Object.assign(u, { uTintCol: lin(opts.tint ?? "#f2b632"), uTintDot: lin(opts.dots ?? "#f6efe0"), uLampA: lin("#ffffff"), uLampB: lin("#ffffff"), uLampC: lin("#ffffff"), uHappy: { value: 0 } });
    this.lensMat = new THREE.ShaderMaterial({
      uniforms: { ...G, uM: { value: new THREE.Matrix4() }, uLight: lin("#9fe0ff"), uLid: lin("#8f9198"), uAim: { value: new THREE.Vector4(0, 0, 0.3, 0) }, uLids: { value: new THREE.Vector4(1, -1, 0, 0) }, uScan: { value: 0 }, uSpin: { value: 0 }, uGrey: u.uGrey, uDrawn: u.uDrawn },
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + CAMERA_LENS_V,
      fragmentShader: GLSL_COMMON + GLSL_LIGHT + CAMERA_LENS_F,
    });
    const lens = new THREE.Mesh(lensDome, this.lensMat);
    lens.frustumCulled = false;
    lens.renderOrder = 31;
    this.puppet.group.add(lens);
    this.discs = TWO.map((s) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...G, uM: { value: new THREE.Matrix4() }, uTone: lin("#6a6c73"), uOn: { value: 0 }, uTurn: { value: 0 } },
        defines: { ...DEFINES },
        vertexShader: GLSL_COMMON + CAMERA_LENS_V,
        fragmentShader: GLSL_COMMON + GLSL_LIGHT + BLUR_F,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(discGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 61;
      this.puppet.group.add(mesh);
      return { mesh, mat, joint: this.j[`prop${s}`], b: this.j[`prop${s}`].userData.bind };
    });
    const D = (n, o) => this.jiggles.push(new Dangle(this.j[n], o));
    D("hose1", { tip: [0, -0.02, 0.1], k: 150, c: 8, max: 0.35 });
    D("hose2", { tip: [0, -0.09, 0.05], k: 120, c: 6.5, g: 2, max: 0.5 });
    D("hose3", { tip: [0, -0.1, 0], k: 110, c: 5.5, g: 3, max: 0.6 });
    D("tail1", { tip: [0, 0.08, -0.07], k: 160, c: 7, max: 0.5 });
    D("tail2", { tip: [0, 0.1, -0.02], k: 130, c: 6, max: 0.6 });
    D("tail3", { tip: [0, 0.08, 0.04], k: 120, c: 5.5, max: 0.7 });
    D("earL", { tip: [0.12, 0.2, -0.02], k: 260, c: 9, max: 0.3 });
    D("earR", { tip: [-0.12, 0.2, -0.02], k: 260, c: 9, max: 0.3 });
    D("bucket", { tip: [0, 0.12, 0], k: 240, c: 8, max: 0.35 });
  }
  /** The colour it is painted in, and of its dots. */
  tint(c, dots) {
    this.puppet.u.uTintCol.value.set(c);
    if (dots) this.puppet.u.uTintDot.value.set(dots);
    return this;
  }
  setGroups() {
    const want = ["base", this.n.snow > 0.03 && "snow", this.n.happy > 0.25 && "flowers"].filter(Boolean),
      key = want.join();
    if (key === this.groupKey) return;
    this.groupKey = key;
    this.puppet.show(want, this.opts);
  }
  animate(dt) {
    const j = this.j,
      t = this.t,
      n = this.n,
      u = this.puppet.u,
      M = this.mood;
    this.rest();
    const lifted = this.body && (this.body.hover ?? 0) > 0;
    for (const k in n) n[k] = damp(n[k], k === "hover" && lifted ? 0 : this[k], k === "hover" ? 3 : k === "alarm" ? 6 : k === "snow" ? 9 : 5, dt);
    const S = n.snow,
      fly = 1 - smooth(0.05, 0.5, S),
      al = n.alarm * fly,
      sc = n.scan * fly,
      dz = n.dizzy,
      hp = n.happy,
      sp = Math.min(this.speed, 9);
    this.setGroups();
    this.headHeight = 0.5 + n.hover * fly;
    // Flying: bob, lean into the motion, bank in the turns
    const bob = Math.sin(t * 1.75) * 0.03 + Math.sin(t * 2.9 + 1) * 0.013 + (hp > 0.02 ? Math.abs(Math.sin(t * 3.6)) * 0.05 * hp : 0);
    this.offset.y = (n.hover + bob) * fly + dz * Math.sin(t * 3.1) * 0.06 * fly;
    this.lean.step(dt, clamp(sp * 0.075 + this.accel * 0.022, -0.45, 0.6) * fly);
    this.roll.step(dt, clamp(-this.turnRate * 0.11, -0.55, 0.55) * fly);
    const b = j.body,
      h = j.head;
    b.rotation.set(this.lean.x + Math.sin(t * 1.3) * 0.03 * fly, Math.sin(t * 0.77) * 0.05 * fly * (1 - al), this.roll.x + Math.sin(t * 1.1) * 0.035 * fly);
    // Its head leads, the canister follows
    h.rotation.set(-this.lean.x * 0.55 + this.headLook.y * 0.8, this.headLook.x * 0.75, -this.roll.x * 0.4);
    if (sc > 0.01) {
      const q = Math.sin(t * 1.5),
        w = Math.sign(q) * Math.abs(q) ** 0.6;
      h.rotation.y += w * 0.62 * sc;
      h.rotation.x += (0.16 + Math.sin(t * 3) * 0.05) * sc;
      b.rotation.y += Math.sin(t * 1.5 - 0.5) * 0.25 * sc;
    }
    if (al > 0.01) {
      // The pointer: everything in one line towards the target, trembling with excitement
      const q = al * (1 + 0.04 * Math.sin(t * 38));
      b.scale.set(1 - 0.05 * q, 1 - 0.05 * q, 1 + 0.12 * q);
      h.position.z += 0.05 * q;
      b.rotation.x += 0.1 * al;
      h.rotation.z += Math.sin(t * 31) * 0.012 * al;
    }
    if (dz > 0.01) {
      this.whirl = (this.whirl ?? 0) + dt * 7.5 * dz;
      b.rotation.y += this.whirl;
      b.rotation.z += Math.sin(t * 4.3) * 0.42 * dz * fly;
      b.rotation.x += Math.cos(t * 4.3) * 0.32 * dz * fly;
      h.rotation.z += Math.sin(t * 5.7) * 0.4 * dz;
      h.rotation.x += Math.cos(t * 4.9) * 0.25 * dz;
    } else this.whirl = 0;
    // Ears: rotors on stalks that perk, swivel and droop
    const sad = M === "sad" || M === "scared" ? 1 : 0;
    this.droop = damp(this.droop ?? 0, sad, 5, dt);
    for (const s of TWO) {
      const g = s === "L" ? 1 : -1,
        e = j[`ear${s}`];
      e.rotation.x += 0.28 * al - 0.055 * sp * fly + Math.sin(t * 2.3 + g) * 0.05 * fly;
      e.rotation.z += -g * (0.16 * al - 0.35 * this.droop - 0.06 * Math.sin(t * 1.9));
      e.rotation.y += g * 0.3 * Math.sin(t * 1.5 + g * 0.8) * sc;
      if (dz > 0.01) (e.rotation.z += Math.sin(t * 9 + g) * 0.4 * dz), (e.rotation.x += Math.cos(t * 8 + g * 2) * 0.35 * dz);
      if (S > 0.01) (e.rotation.z -= g * 1.0 * smooth(0.3, 0.9, S)), (e.rotation.x += 0.1 * S); // twig arms of the snowman
      if (S > 0.6) e.rotation.z += Math.max(0, Math.sin(t * 6.5)) * (s === "R" ? 0.35 : 0) * smooth(0.985, 1, Math.sin(t * 0.7) * 0.5 + 0.5) * g;
    }
    // Rotors
    this.rev = damp(this.rev, fly * lerp(1, 0.45, dz), 3, dt);
    this.spin += dt * lerp(3, 24 + sp * 1.5, this.rev);
    j.propL.rotation.y = this.spin * (this.rev > 0.02 ? 1 : 0);
    j.propR.rotation.y = -this.spin;
    const blur = smooth(0.45, 0.8, this.rev);
    for (const d of this.discs) (d.mat.uniforms.uOn.value = blur), (d.mat.uniforms.uTurn.value = this.spin * 0.21);
    // Nose: always at work
    const busy = 0.35 + 0.65 * smooth(-0.2, 0.5, Math.sin(t * 0.9)),
      sn = Math.sin(t * 21) * busy * (1 - al);
    j.hose1.rotation.x += Math.sin(t * 1.4) * 0.09 + sn * 0.03 - 0.95 * al - 0.75 * hp * (1 - al);
    j.hose1.rotation.y += Math.sin(t * 0.93) * 0.3 * (1 - al) * (1 - hp * 0.6) + Math.sin(t * 2.6) * 0.35 * sc;
    j.hose2.rotation.x += Math.sin(t * 1.4 - 0.7) * 0.1 + sn * 0.05 - 0.42 * al - 0.35 * hp * (1 - al);
    j.hose3.rotation.x += Math.sin(t * 1.4 - 1.4) * 0.12 + sn * 0.06 - 0.25 * al - 0.3 * hp * (1 - al);
    j.hose3.rotation.z += Math.sin(t * 1.17) * 0.16 * (1 - al);
    j.nozzle.rotation.x += sn * 0.16 - 0.1 * al;
    j.nozzle.scale.setScalar(1 + sn * 0.035);
    if (dz > 0.01) (j.hose2.rotation.z += Math.sin(t * 7) * 0.7 * dz), (j.hose1.rotation.y += Math.cos(t * 6) * 0.6 * dz);
    // Tail: a power cord with opinions
    const wag = clamp(this.wag + hp * 0.7 + (M === "happy" || M === "joy" ? 0.6 : 0)) * (1 - al),
      wv = t * (5 + wag * 15);
    for (let i = 1; i <= 3; i++) j[`tail${i}`].rotation.y += Math.sin(wv - i * 0.8) * (0.08 + wag * 0.42);
    j.tail1.rotation.z += Math.sin(wv) * 0.3 * wag;
    j.tail1.rotation.x += 0.5 * al - 0.9 * this.droop * (1 - al) + Math.sin(t * 1.3) * 0.08;
    j.tail2.rotation.x += -0.35 * al;
    for (const s of TWO) j[`wheel${s}`].rotation.x += this.spin * 0.05 * sp * 0.2;
    this.lids(dt, al, hp, S, dz, sc);
    this.snowman(dt, S);
    // Lamps
    const f = t * TAU,
      fl = 0.5 + 0.5 * Math.sin(f * 2.2),
      calm = v0.set(0.42, 0.8, 1.0),
      hot = v1.set(1.0, 0.2, 0.03),
      warm = v2.set(1.0, 0.72, 0.28);
    const base = v3.copy(calm).lerp(warm, hp * (1 - n.alarm)).lerp(hot, smooth(0.05, 0.8, n.alarm));
    if (this.club) base.set(this.club.r, this.club.g, this.club.b).multiplyScalar(1.5);
    const
      k = 0.75 + 0.25 * Math.sin(t * 2.1);
    u.uLampA.value.setRGB(base.x, base.y, base.z).multiplyScalar(lerp(k, 0.35 + 1.7 * (Math.sin(f * 1.1) > 0 ? 1 : 0.1), n.alarm) * (1 - 0.75 * S) + 0.6 * dz * fl);
    u.uLampB.value.setRGB(base.x, base.y, base.z).multiplyScalar(lerp(k * 0.8, 1.7 * smooth(0.45, 0.6, fl), n.alarm) * (1 - 0.9 * S));
    u.uLampC.value.setRGB(base.x, base.y, base.z).multiplyScalar(lerp(k * 0.8, 1.7 * smooth(0.55, 0.4, fl), n.alarm) * (1 - 0.9 * S));
    u.uGlow.value.setScalar(1.8);
    u.uHappy.value = hp;
    this.lensMat.uniforms.uLight.value.setRGB(base.x, base.y, base.z).multiplyScalar(lerp(0.95, 1.6 + 0.3 * Math.sin(f * 2.2), n.alarm));
    this.lensMat.uniforms.uLid.value.set("#8f9198").lerp(u.uTintCol.value, smooth(0.3, 0.9, hp));
    this.dress?.(dt);
  }
  lids(dt, al, hp, S, dz, sc) {
    const m = this.lensMat.uniforms,
      L = (this.lidsNow ||= { up: 1, lo: -1, tilt: 0, joy: 0, ap: 0.3 });
    let up = 0.86,
      lo = -1.05,
      tilt = 0,
      joy = 0,
      ap = 0.3;
    const mood = this.mood;
    if (mood === "happy" || mood === "love" || hp > 0.5) (lo = -0.42), (joy = 1);
    if (mood === "joy") (lo = -0.02), (joy = 1.3), (up = 0.95);
    if (mood === "sad" || mood === "cry") (up = 0.62), (tilt = 0.75), (ap = 0.34);
    if (mood === "sly" || mood === "proud") (up = 0.22), (lo = -0.55);
    if (mood === "surprised" || mood === "scared") (up = 1.2), (lo = -1.3), (ap = mood === "scared" ? 0.16 : 0.42);
    if (mood === "sleepy") up = -0.15;
    if (mood === "asleep") up = -0.75;
    if (al > 0.3 || mood === "angry") (up = 0.42), (tilt = -0.62), (lo = -0.85), (ap = 0.24);
    if (sc > 0.4) (up = 0.55), (lo = -0.62);
    if (S > 0.5) (up = 0.6 + 0.35 * Math.sin(this.t * 0.8)), (lo = -0.9), (ap = 0.26), (tilt = 0.3);
    if (dz > 0.4) (up = 1.2), (lo = -1.3);
    for (const [k, g] of [["up", up], ["lo", lo], ["tilt", tilt], ["joy", joy], ["ap", ap]]) L[k] = damp(L[k], g, 13, dt);
    // Blink like a camera
    this.nextBlink -= dt;
    if (this.nextBlink < 0) (this.nextBlink = Math.random() < 0.25 ? 0.25 : 1.8 + Math.random() * 3), (this.blinkT = 0);
    let bl = 0;
    if (this.blinkT !== undefined) {
      this.blinkT += dt;
      bl = Math.sin(Math.PI * clamp(this.blinkT / 0.16));
      if (this.blinkT > 0.16) this.blinkT = undefined;
    }
    if (dz > 0.4) bl = 0;
    m.uLids.value.set(lerp(L.up, -0.05, bl), lerp(L.lo, -0.05, bl), L.tilt * (1 - bl), L.joy);
    const p = this.puppet;
    p.headJoint = this.j.head;
    this.look2 ||= new THREE.Vector2();
    this.look2.x = damp(this.look2.x, p.look.x, 16, dt);
    this.look2.y = damp(this.look2.y, p.look.y, 16, dt);
    m.uAim.value.set(this.look2.x, this.look2.y, L.ap * (1 + 0.04 * Math.sin(this.t * 7)), smooth(0.1, 0.7, dz));
    this.lensT += dt * (0.25 + 2 * al + 1.2 * sc + 0.9 * dz);
    m.uSpin.value = this.lensT;
    m.uScan.value = sc;
    // The peak over the lens is its eyebrow
    const v = this.j.visor;
    v.rotation.x += clamp((0.86 - L.up) * 0.42, -0.25, 0.5) - bl * 0.05;
    v.position.y += clamp((L.up - 0.86) * 0.05, -0.02, 0.02);
    v.rotation.z += L.tilt > 0.1 ? 0.1 * Math.sin(this.t * 1.2) : 0;
  }
  snowman(dt, S) {
    const j = this.j,
      on = this.snow > 0.5;
    if (on !== !!this.wasSnow) {
      this.wasSnow = on;
      if (on) {
        this.snowT = 0;
        this.bucketY.set(1.1);
        this.squash.kick(-2.5);
        this.onPop?.();
      } else {
        this.squash.kick(3);
        this.onPop?.();
      }
    }
    this.snowT = (this.snowT ?? 0) + dt;
    const T = this.snowT,
      P = this.pops;
    const at = [0.08, 0.2, 0.34, 0.42];
    P.forEach((s, i) => s.step(dt, on && T > at[i] ? 1 : 0));
    const [A, B, C2, D] = P.map((s) => Math.max(0.001, s.x));
    j.snowBase.scale.set(A * (2 - Math.min(1.4, A)), A, A * (2 - Math.min(1.4, A)));
    j.snowHead.scale.setScalar(B);
    j.carrot.scale.set(1, 1, 1).multiplyScalar(C2);
    j.bucket.scale.setScalar(D);
    if (S < 0.01) return;
    const w = smooth(0, 0.6, S);
    // The body settles into the upper ball; the hose hides behind the carrot
    j.body.position.y += 0.075 * w;
    j.body.position.z -= 0.02 * w;
    this.bucketY.step(dt, T > 0.42 ? 0 : 1.1);
    j.bucket.position.y += Math.max(0, this.bucketY.x) * 0.5 - 0.03;
    for (const k of ["hose1", "nozzle"]) j[k].scale.multiplyScalar(lerp(1, 0.02, w));
    j.tail1.scale.setScalar(lerp(1, 0.6, w));
    const q = this.t;
    j.carrot.rotation.x += Math.sin(q * 15) * 0.05 * smooth(0.3, 0.8, Math.sin(q * 1.1)) * w; // still sniffing
    j.carrot.rotation.y += Math.sin(q * 0.8) * 0.12 * w;
    j.body.rotation.z += Math.sin(q * 1.6) * 0.03 * w;
    j.head.rotation.z += Math.sin(q * 1.6 - 0.5) * 0.03 * w;
  }
  update(dt) {
    super.update(dt);
    const e = this.j.lens;
    this.lensMat.uniforms.uM.value.copy(e.matrixWorld).multiply(m0.makeScale(0.143, 0.143, 0.075));
    for (const d of this.discs) {
      d.mat.uniforms.uM.value.copy(d.joint.parent.matrixWorld).multiply(m0.makeTranslation(d.joint.userData.rest.x, d.joint.userData.rest.y + 0.034, d.joint.userData.rest.z)).multiply(m1.makeScale(0.148, 0.148, 0.148));
      d.mesh.visible = d.mat.uniforms.uOn.value > 0.02;
      d.joint.scale.setScalar(1);
    }
  }
}

// ==============================================================================================
// Nisse
// ==============================================================================================
const NISSE_PATTERN = PEOPLE_GLSL + /* glsl */ `
  uniform float uFreckle;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    float px = length(fwidth(p)), a = atan(p.x, p.z);
    if (id == 15) { // grey wool with a knitted border of little hearts
      float w = texture2D(uNoise, vec2(a * 0.9, p.y * 5.0)).b, near = smoothstep(0.006, 0.0015, px); alb *= 0.86 + 0.26 * mix(0.5, w, near);
      if (length(p.xz) < 0.21 && p.y < 0.235) { float y = (p.y - 0.158) / 0.024; vec2 h = vec2((fract(a * 3.1831 + 0.5) - 0.5) * 3.1, y); h.x = abs(h.x); h.y -= 0.72 * sqrt(max(h.x, 0.0)) - 0.15; vec3 cr = vec3(0.80, 0.75, 0.66);
        alb = mix(alb, vec3(0.52, 0.025, 0.04), soft(length(h) - 0.62, px / 0.024)); alb = mix(alb, cr, soft(abs(abs(p.y - 0.160) - 0.028) - 0.0032, px)); }
      return alb;
    }
    if (id == 10) { float k = fract(p.y * 19.0); return mix(alb, vec3(0.56, 0.02, 0.035), soft((abs(k - 0.5) - 0.25) / 19.0, px)); }
    if (id == 0 && alb.r > alb.g * 5.0 && p.y > 0.62) { // felt, sewn by hand
      alb *= 0.88 + 0.24 * texture2D(uNoise, vec2(a * 0.6, p.y * 1.4)).a; float y = p.y - 0.672; vec2 c = vec2((fract(a * 5.4113) - 0.5) * 0.24, y);
      float x = min(abs(c.x + c.y), abs(c.x - c.y)) - 0.0045; return mix(alb, vec3(0.86, 0.80, 0.70), soft(max(x, max(abs(c.y), abs(c.x)) - 0.0155), px) * 0.95);
    }
    if (id == 1 && n.z > 0.0) {
      vec2 f = facing(p), q = vec2(abs(f.x), f.y); vec2 c = f * 15.0, g = floor(c), r = hash22(g + 5.0);
      float fr = length(fract(c) - 0.25 - r * 0.5) - 0.13 - 0.08 * r.x; alb = mix(alb, alb * vec3(0.76, 0.48, 0.34), aa(fr) * step(0.35, r.y) * smoothstep(0.30, 0.12, length((q - vec2(0.42, -0.32)) * vec2(1.0, 1.4))) * uFreckle);
      return weep(alb, f);
    }
    return alb;
  }
`;
const NISSE_WOOL = ["#8d8b90", "#74808a", "#8c8172", "#7d8a78", "#8a7884"];

export class Nisse extends Person {
  /** opts.kind: "beard" or "braids" (or groups: ["beard"]); opts.wool, opts.hair, opts.skin: colours; opts.seed or opts.tint: 0.. for a repeatable random look. */
  constructor(data, { groups = [], ...opts } = {}) {
    const seed = opts.seed ?? opts.tint ?? Math.floor(Math.random() * 1e6),
      r = (k) => ((Math.imul(seed + 11, 2654435761 + k * 40503) >>> 0) % 1000) / 1000;
    const kind = opts.kind ?? groups.find((k) => k === "beard" || k === "braids") ?? (r(1) < 0.55 ? "beard" : "braids"),
      tone = Math.floor(r(4) * 3.6),
      skin = opts.skin ?? ["#f0b68c", "#e6a678", "#bb8660", "#84593f"][tone],
      hair = opts.hair ?? (kind === "beard" ? ["#ffffff", "#ffffff", "#e9d9b8", "#b9b4ae"] : tone > 1 ? ["#3a2a22", "#2b2422", "#5a3520", "#3a2a22"] : ["#c9733a", "#8a5a30", "#e6c675", "#b4552a"])[Math.floor(r(3) * 4)];
    super(data, {
      name: "nisse",
      pattern: NISSE_PATTERN,
      size: 0.4,
      groups: [kind],
      colours: { accent: opts.wool ?? NISSE_WOOL[Math.floor(r(2) * 5)], hair, skin },
      face: { y: 0.612, scale: 0.2, eyeGap: 0.35, eyeW: 0.14, eyeH: 0.2, mouthY: -0.53, mouthW: kind === "beard" ? 0.15 : 0.2, iris: ["#4a7fa8", "#5a8a4a", "#6a4326"][Math.floor(r(5) * 3)], browCol: kind === "beard" ? "#b9b4ae" : new THREE.Color(hair).multiplyScalar(0.75), blush: "#ff5a48", blushAmount: tone > 1 ? 0.55 : 0.95, front: 0.05, brow: 0.04, browL: 0.11, line: 0.024, lashes: kind === "beard" ? 0 : 0.7 },
      gait: { walk: 1.5, run: 4.2, step: [0.3, 0.75], bounce: [0.02, 0.07], arms: 0.5 },
      headHeight: 0.625,
      armFix: 0.45,
      radius: 0.13,
      touch: { chin: [-0.05, 0.455, 0.2], elbow: [-0.05, 0.33, 0.18], mouth: [-0.05, 0.5, 0.26], belly: [0.09, 0.27, 0.17], cheek: [0.17, 0.52, 0.14] },
      ...opts,
    });
    Object.assign(this.puppet.u, { uTears: { value: 0 }, uFreckle: { value: kind === "braids" ? 0.7 : 0 } });
    this.scaleNow = 0.4;
    this.curls = kind === "braids" ? 1 : 0; // her fringe needs room under the hat
    this.hide = 0; // 0..1 crouches until only the hat is left
    this.peek = 0; // 0..1 lifts the hat a little and looks out (while hidden)
    this.autoPeek = true; // peeks by itself now and then
    this.hidden = 0;
    this.pk = 0;
    this.side = r(6) < 0.5 ? -1 : 1;
    this.giggleT = 0;
    this.idle = 2 + Math.random() * 4;
    this.fid = null;
    this.nextPeek = 2 + Math.random() * 5;
    this.brim = new Spring(0, 190, 9);
    this.feel("happy");
    this.jiggle("hat2", { tip: [0, 0.17, 0], k: 190, c: 7, g: 1.2, max: 0.55, air: 0.7 }).jiggle("hat3", { tip: [0, 0.13, 0], k: 130, c: 5.5, g: 1.6, max: 0.9, air: 0.8 }).jiggle("hat4", { tip: [0, 0.1, 0], k: 110, c: 4.5, g: 1.6, max: 1.1, air: 0.8 });
    if (kind === "beard") this.jiggle("beard", { tip: [0, -0.2, 0.03], k: 210, c: 9, max: 0.35 });
    else for (const s of TWO) this.jiggle(`braid${s}`, { tip: [0, -0.14, 0.02], k: 170, c: 7, g: 2, max: 0.7 }).jiggle(`braid2${s}`, { tip: [0, -0.12, 0.01], k: 150, c: 6, g: 2, max: 0.8 });
    this.jiggle("hem", { tip: [0, -0.12, 0], k: 260, c: 11, max: 0.3 });
  }
  /** A fit of giggles (about 1.4 s); works in hiding too. */
  giggle(len = 1.4) {
    this.giggleT = len;
    this.giggleLen = len;
    return this;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      p = this.puppet,
      still = 1 - this.move,
      S = this.side;
    this.hidden = damp(this.hidden, this.hide, this.hide > this.hidden ? 7 : 9, dt);
    if (Math.abs(this.hidden - this.hide) < 0.003) this.hidden = this.hide;
    const H = this.hidden,
      down = smooth(0, 0.62, H), // crouch first
      cover = smooth(0.3, 1, H); // then the hat comes down
    // Giggles
    this.giggleT = Math.max(0, this.giggleT - dt);
    const gg = bell((this.giggleLen ?? 1.4) - this.giggleT, this.giggleLen ?? 1.4, 0.15, 0.3) * (this.giggleT > 0 ? 1 : 0),
      shake = Math.abs(Math.sin(t * 17)) * gg;
    if (gg > 0.01) {
      j.chest.position.y += shake * 0.02;
      j.head.rotation.x += -0.12 * gg + shake * 0.1;
      j.head.rotation.z += Math.sin(t * 5) * 0.08 * gg;
      j.spine.rotation.x += 0.12 * gg;
      const w = gg * (1 - cover) * (1 - Math.max(this.armBusy.L, this.armBusy.R));
      for (const s of TWO) reach(this, s, [(s === "L" ? 1 : -1) * 0.045, 0.485 + shake * 0.015, 0.275], w, { pole: [s === "L" ? 1 : -1, -0.7, 0] });
    }
    p.f.happy = Math.max(p.f.happy, gg > 0.3 ? 0.9 : 0);
    if (gg > 0.3) (p.f.open = Math.min(p.f.open, 0.05)), (p.f.mouth = Math.max(p.f.mouth, 0.5 + 0.3 * shake));
    // The hat folds under its own weight
    j.hat2.rotation.z += S * 0.3 * (1 - cover * 0.5);
    j.hat3.rotation.z += S * 0.62 * (1 - cover * 0.35);
    j.hat4.rotation.z += S * 0.5;
    j.hat2.rotation.x -= 0.14;
    j.hat1.rotation.x -= 0.05;
    this.brim.step(dt, 0);
    // Ears say what the face says, and fold away under the hat
    const m = this.mood,
      perk = m === "sad" || m === "scared" || m === "sleepy" || m === "asleep" ? -0.55 : m === "happy" || m === "joy" || m === "surprised" ? 0.25 : 0;
    this.ear = damp(this.ear ?? 0, perk, 7, dt);
    for (const s of TWO) {
      const g = s === "L" ? 1 : -1,
        tw = Math.sin(t * 13 + g) * 0.14 * smooth(0.9, 1, Math.sin(t * 0.9 + g * 1.3));
      j[`ear${s}`].rotation.z += g * (this.ear + tw + gg * 0.12 * Math.sin(t * 17));
    }
    // Patter: he bobs from side to side
    const go = this.move * (1 - this.air);
    j.hips.rotation.z += Math.cos(this.phase) * 0.1 * go;
    j.hem.scale.z = 1 + 0.16 * Math.max(Math.abs(j.legL.rotation.x), Math.abs(j.legR.rotation.x));
    const sit = this.sitNow;
    if (sit > 0.01) (j.hem.rotation.x -= 0.9 * sit), (j.hem.scale.z *= 0.75);
    if (H < 0.01) {
      this.fidget(dt, still * (this.busy || gg > 0 ? 0 : 1));
      return;
    }
    // Hiding
    this.fid = null;
    for (const s of TWO) (j[`ear${s}`].rotation.y += (s === "L" ? 1 : -1) * 1.1 * down), j[`ear${s}`].scale.setScalar(1 - 0.5 * down);
    this.nextPeek -= dt * smooth(0.95, 1, H);
    if (this.autoPeek && this.nextPeek < 0) (this.nextPeek = 4 + Math.random() * 7), (this.peekT = 1.7);
    this.peekT = Math.max(0, (this.peekT ?? 0) - dt);
    this.pk = damp(this.pk, Math.max(this.peek, this.peekT > 0 ? 1 : 0) * cover, 9, dt);
    const wob = Math.sin(t * 2.2) * 0.02 * cover;
    j.hips.position.y -= 0.085 * down;
    for (const s of TWO) {
      const g = s === "L" ? 1 : -1;
      j[`leg${s}`].rotation.x -= 1.25 * down;
      j[`leg${s}`].rotation.z += g * 0.3 * down;
      j[`shin${s}`].rotation.x += 2.1 * down;
      j[`foot${s}`].rotation.x -= 0.85 * down;
      const e = bell(H, 1.4, 0.35, 0.55);
      reach(this, s, [g * 0.215, 0.665, 0.05], e, { pole: [g, -0.6, -0.2] });
    }
    j.spine.rotation.x += 0.25 * down * (1 - cover);
    j.head.rotation.x -= 0.15 * down * (1 - cover);
    const k = lerp(1, 0.62, smooth(0.08, 0.6, H));
    j.hips.scale.setScalar(k);
    j.hips.position.y -= cover * 0.125;
    // The hat is placed from the ground up, whatever the body does
    rel(j.head, m0);
    j.hat1.updateMatrix();
    m1.multiplyMatrices(m0, j.hat1.matrix).decompose(v0, q0, v1);
    const hop = shake * 0.03 * cover + Math.abs(Math.sin(t * 8.5)) * 0.012 * gg;
    v2.set(0, 0.036 + this.pk * 0.215 + hop, 0.012 * this.pk);
    q1.setFromEuler(new THREE.Euler(-0.3 * this.pk + Math.sin(t * 17) * 0.03 * gg, 0, wob + Math.sin(t * 13) * 0.05 * gg));
    v0.lerp(v2, cover);
    q0.slerp(q1, cover);
    v1.lerp(v3.set(1.12, 1.12, 1.12), cover).multiplyScalar(1 + 0.24 * bell(H, 1, 0.45, 0.4) * (1 - this.pk));
    m1.compose(v0, q0, v1).premultiply(m0.invert());
    m1.decompose(j.hat1.position, j.hat1.quaternion, j.hat1.scale);
    if (this.pk > 0.3 && this.peekT > 0 && !this.lookPoint) (p.saccade = 1), p.lookGoal.set(this.peekT > 0.9 ? -0.9 : 0.9, 0.1);
  }
  fidget(dt, w) {
    const j = this.j;
    if (!this.fid) {
      this.idle -= dt * w;
      if (this.idle < 0 && w > 0.9 && !Actor.onStage) {
        this.idle = 3 + Math.random() * 6;
        this.fid = { kind: ["slip", "slip", "hop", "look"][Math.floor(Math.random() * 4)], t: 0 };
      }
      return;
    }
    const f = this.fid;
    f.t += dt;
    if (w < 0.4) f.out = (f.out ?? 1) - dt * 5;
    const o = clamp(f.out ?? 1);
    if (f.kind === "slip") {
      // The hat slides over his eyes; he pushes it up again
      const fall = smooth(0, 0.16, f.t) * smooth(1.45, 1.2, f.t) * o,
        e = bell(f.t - 0.55, 1.1, 0.32) * o;
      j.hat1.position.y -= 0.098 * fall;
      j.hat1.position.z += (0.03 + 0.012 * this.curls) * fall;
      j.hat1.scale.set(1 + (0.24 + 0.06 * this.curls) * fall, 1 + 0.05 * fall, 1 + (0.17 + 0.12 * this.curls) * fall);
      for (const s of TWO) (j[`ear${s}`].rotation.z -= (s === "L" ? 1 : -1) * 0.75 * fall), j[`ear${s}`].scale.setScalar(1 - 0.55 * fall);
      j.hat1.rotation.x += 0.2 * fall;
      j.head.rotation.x += 0.12 * fall;
      reach(this, "R", [-0.1, 0.61 + smooth(1.15, 1.4, f.t) * 0.08, 0.255], e, { pole: [-1, -0.6, 0.1] });
      if (f.t > 1.75) this.fid = null;
    } else if (f.kind === "hop") {
      const a = f.t < 0.18 ? -0.05 * smooth(0, 0.18, f.t) : f.t < 0.6 ? Math.sin(((f.t - 0.18) / 0.42) * Math.PI) * 0.22 : 0;
      j.hips.position.y += a * o;
      if (a < 0) for (const s of TWO) (j[`leg${s}`].rotation.x += a * 9), (j[`shin${s}`].rotation.x -= a * 16), (j[`foot${s}`].rotation.x += a * 7);
      else if (f.t < 0.6) for (const s of TWO) (j[`leg${s}`].rotation.z += (s === "L" ? 1 : -1) * (0.45 - 0.75 * bell(f.t - 0.28, 0.24, 0.08)) * smooth(0.18, 0.3, f.t) * smooth(0.6, 0.5, f.t)), (j[`arm${s}`].rotation.z += (s === "L" ? 1 : -1) * 0.9 * smooth(0.6, 0.4, f.t));
      if (f.t > 0.58 && !f.hit) (f.hit = true), this.land(0.6);
      if (f.t > 0.9) this.fid = null;
    } else {
      const e = bell(f.t, 1.8, 0.3) * o,
        l = f.t < 0.9 ? -1 : 1;
      this.fl = damp(this.fl ?? 0, l, 12, dt);
      j.head.rotation.y += this.fl * 0.6 * e;
      j.spine.rotation.x += 0.12 * e;
      reach(this, l < 0 ? "R" : "L", [l * 0.17, 0.655, 0.2], e, { pole: [l, -0.6, 0], twist: 0.5 });
      if (f.t > 1.8) this.fid = null;
    }
    if (o <= 0) this.fid = null;
  }
}
/** Matrix of a joint relative to the actor's root. */
function rel(o, out) {
  out.identity();
  for (let k = o; k.parent; k = k.parent) {
    if (!k.userData.bind) break;
    k.updateMatrix();
    out.premultiply(k.matrix);
  }
  return out;
}

/** id → { file, make(data, opts), fur } : see CAST in cast.js */
export const PEOPLE = {
  mormor: { file: "mormor", make: (data, opts) => new Mormor(data, opts), fur: false },
  graa: { file: "graa", make: (data, opts) => new Graa(data, opts), fur: false },
  snuser: { file: "snuser", make: (data, opts) => new Snuser(data, opts), fur: false },
  nisse: { file: "nisse", make: (data, opts) => new Nisse(data, opts), fur: false },
};
