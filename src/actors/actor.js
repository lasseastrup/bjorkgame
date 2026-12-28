// Bodies that move. Every actor animates itself from how it is actually being moved, so game
// code only has to set a position (or call `walk`) and the legs, ears and hair follow.
import * as THREE from "three";
import { Puppet } from "./rig.js";
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, Spring, TAU, ease } from "../core/math.js";

const V = THREE.Vector3,
  Q = THREE.Quaternion;
const p0 = new V(),
  p1 = new V(),
  p2 = new V(),
  p3 = new V(),
  qa = new Q(),
  qb = new Q(),
  qc = new Q();

/** A joint whose tip lags behind: antennae, ears, tails, hair, hoods. */
class Jiggle {
  constructor(joint, { tip = [0, 0.1, 0], k = 160, c = 9, g = 0, max = 1.1 } = {}) {
    Object.assign(this, { joint, k, c, g, max, tip: new V(...tip), len: Math.hypot(...tip), pos: null, vel: new V() });
  }
  step(dt) {
    const j = this.joint;
    j.updateWorldMatrix(false, false);
    const pivot = p0.setFromMatrixPosition(j.matrixWorld),
      rest = p1.copy(this.tip).applyMatrix4(j.matrixWorld);
    const s = rest.distanceTo(pivot) / this.len;
    if (!this.pos || this.pos.distanceTo(rest) > this.len * s * 6) {
      this.pos = rest.clone();
      this.vel.set(0, 0, 0);
    }
    const n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vel.addScaledVector(p2.copy(rest).sub(this.pos), this.k * h);
      this.vel.y -= this.g * h;
      this.vel.multiplyScalar(Math.exp(-this.c * h));
      this.pos.addScaledVector(this.vel, h);
    }
    const a = p2.copy(rest).sub(pivot).normalize(),
      b = p3.copy(this.pos).sub(pivot).normalize();
    const ang = Math.acos(clamp(a.dot(b), -1, 1));
    if (ang > this.max) b.lerp(a, 1 - this.max / ang).normalize(); // never further than this
    this.pos.copy(pivot).addScaledVector(b, this.len * s);
    qa.setFromUnitVectors(a, b);
    j.parent.getWorldQuaternion(qb);
    qc.copy(qb).invert();
    j.quaternion.premultiply(qc.multiply(qa).multiply(qb));
    j.updateWorldMatrix(false, true);
  }
}

/** When the whole world dances (game/dance.js): how much, how many beats have gone, and where the child is. */
export const BEAT = { k: 0, at: 0, x: 0, z: 0 };

// --- Gestures: key poses for upper bodies, shared by everyone with arms ----------------------
// Each key: [time, { joint: [x, y, z] }, lift]. Angles are added to the rest pose.
const G = {
  wave: { len: 1.7, loop: [0.45, 0.95], keys: [[0, {}], [0.22, { armR: [0, 0, -2.25], foreR: [0, 0, -0.35], head: [0, -0.1, -0.1] }], [0.45, { armR: [0, 0, -2.25], foreR: [0, 0, 0.55], head: [0, -0.1, -0.1] }], [0.7, { armR: [0, 0, -2.25], foreR: [0, 0, -0.45], head: [0, -0.1, -0.12] }], [0.95, { armR: [0, 0, -2.25], foreR: [0, 0, 0.55], head: [0, -0.1, -0.1] }], [1.2, { armR: [0, 0, -2.2], foreR: [0, 0, -0.35] }], [1.7, {}]] },
  cheer: { len: 1.5, loop: [0.62, 1.08], keys: [[0, {}], [0.14, { armL: [0.5, 0, -0.3], armR: [0.5, 0, 0.3], spine: [0.25, 0, 0], head: [0.1, 0, 0] }, -0.07], [0.36, { armL: [0, 0, 2.5], armR: [0, 0, -2.5], spine: [-0.18, 0, 0], head: [-0.22, 0, 0] }, 0.24], [0.62, { armL: [0, 0, 2.2], armR: [0, 0, -2.2], spine: [0.06, 0, 0] }, 0], [0.84, { armL: [0, 0, 2.5], armR: [0, 0, -2.5], spine: [-0.14, 0, 0], head: [-0.2, 0, 0] }, 0.15], [1.08, { armL: [0, 0, 2.1], armR: [0, 0, -2.1] }, 0], [1.5, {}]] },
  pet: { len: 1.7, loop: [0.35, 1.25], keys: [[0, {}], [0.3, { spine: [0.42, 0, 0], chest: [0.3, 0.1, 0], head: [-0.25, 0, 0.08], armR: [-1.15, 0, 0.15], foreR: [-0.25, 0, 0], armL: [-0.35, 0, 0] }, -0.13], [0.6, { spine: [0.42, 0.06, 0], chest: [0.3, 0.16, 0], head: [-0.25, 0, 0.1], armR: [-1.3, 0, 0.3], foreR: [-0.05, 0, 0], armL: [-0.35, 0, 0] }, -0.13], [0.9, { spine: [0.42, -0.06, 0], chest: [0.3, 0.02, 0], head: [-0.25, 0, 0.04], armR: [-1.02, 0, 0.0], foreR: [-0.45, 0, 0], armL: [-0.35, 0, 0] }, -0.13], [1.25, { spine: [0.42, 0, 0], chest: [0.3, 0.1, 0], head: [-0.25, 0, 0.08], armR: [-1.15, 0, 0.15], foreR: [-0.25, 0, 0], armL: [-0.35, 0, 0] }, -0.13], [1.7, {}]] },
  give: { len: 1.5, keys: [[0, {}], [0.3, { spine: [0.2, 0, 0], armR: [-1.35, 0.25, 0.35], foreR: [-0.2, 0, 0], armL: [-1.35, -0.25, -0.35], foreL: [-0.2, 0, 0], head: [-0.1, 0, 0] }, -0.03], [1.0, { spine: [0.24, 0, 0], armR: [-1.4, 0.25, 0.35], foreR: [-0.1, 0, 0], armL: [-1.4, -0.25, -0.35], foreL: [-0.1, 0, 0] }, -0.03], [1.5, {}]] },
  throw: { len: 0.75, keys: [[0, {}], [0.16, { chest: [-0.1, -0.7, 0], armR: [1.3, 0, -0.9], foreR: [-1.1, 0, 0], armL: [-0.8, 0, 0] }], [0.32, { chest: [0.3, 0.7, 0], spine: [0.2, 0.2, 0], armR: [-1.9, 0, -0.3], foreR: [-0.1, 0, 0], armL: [0.6, 0, 0] }], [0.75, {}]] },
  brush: { len: 0.95, keys: [[0, {}], [0.2, { chest: [-0.12, -0.95, 0], spine: [0, -0.3, 0], armR: [-0.3, 0, -1.7], foreR: [-0.5, 0, 0], armL: [-0.5, 0, 0.3], head: [0, 0.6, 0] }, 0.03], [0.46, { chest: [0.2, 1.0, 0], spine: [0.1, 0.4, 0], armR: [-1.5, 0, -0.3], foreR: [-0.1, 0, 0], armL: [0.7, 0, 0.7], head: [0, -0.6, 0] }, -0.05], [0.95, {}]] },
  point: { len: 1.8, keys: [[0, {}], [0.25, { armR: [-1.62, 0, 0.28], foreR: [0.1, 0, 0], chest: [0, 0.16, 0], head: [0, -0.06, 0] }], [1.35, { armR: [-1.66, 0, 0.28], foreR: [0.1, 0, 0], chest: [0, 0.16, 0], head: [0, -0.06, 0] }], [1.8, {}]] },
  think: { len: 2.4, loop: [0.4, 1.9], keys: [[0, {}], [0.4, { armR: [-0.9, 0, 0.5], foreR: [-1.9, 0, 0], armL: [-0.55, 0, -0.35], foreL: [-1.5, 0, 0], head: [0.05, 0.22, 0.16] }], [1.2, { armR: [-0.95, 0, 0.5], foreR: [-1.92, 0, 0], armL: [-0.55, 0, -0.35], foreL: [-1.5, 0, 0], head: [-0.05, 0.1, 0.2] }], [1.9, { armR: [-0.9, 0, 0.5], foreR: [-1.9, 0, 0], armL: [-0.55, 0, -0.35], foreL: [-1.5, 0, 0], head: [0.05, 0.22, 0.16] }], [2.4, {}]] },
  laugh: { len: 1.8, loop: [0.2, 1.4], keys: [[0, {}], [0.2, { spine: [-0.12, 0, 0], head: [-0.3, 0, 0.05], armL: [-0.5, 0, -0.5], foreL: [-1.4, 0, 0], armR: [-0.5, 0, 0.5], foreR: [-1.4, 0, 0] }, 0], ...Array.from({ length: 8 }, (_, i) => [0.35 + i * 0.15, { spine: [i % 2 ? -0.16 : 0.08, 0, 0], chest: [i % 2 ? -0.08 : 0.06, 0, 0], head: [i % 2 ? -0.34 : -0.16, 0, 0.05], armL: [-0.5, 0, -0.5], foreL: [-1.4, 0, 0], armR: [-0.5, 0, 0.5], foreR: [-1.4, 0, 0] }, i % 2 ? 0.02 : -0.012]), [1.8, {}]] },
  gasp: { len: 1.3, loop: [0.4, 0.9], keys: [[0, {}], [0.12, { spine: [-0.3, 0, 0], head: [-0.15, 0, 0], armL: [-0.7, 0, 0.8], foreL: [-1.5, 0, 0], armR: [-0.7, 0, -0.8], foreR: [-1.5, 0, 0] }, 0.09], [0.32, { spine: [-0.16, 0, 0], armL: [-0.7, 0, 0.5], foreL: [-1.6, 0, 0], armR: [-0.7, 0, -0.5], foreR: [-1.6, 0, 0] }, 0], [0.9, { spine: [-0.14, 0, 0], armL: [-0.7, 0, 0.45], foreL: [-1.6, 0, 0], armR: [-0.7, 0, -0.45], foreR: [-1.6, 0, 0] }, 0], [1.3, {}]] },
  cower: { len: 1.6, loop: [0.25, 1.3], keys: [[0, {}], [0.25, { spine: [0.35, 0, 0], head: [0.3, 0, 0], armL: [-1.7, 0, -0.5], foreL: [-1.6, 0, 0], armR: [-1.7, 0, 0.5], foreR: [-1.6, 0, 0] }, -0.1], ...Array.from({ length: 10 }, (_, i) => [0.3 + i * 0.1, { spine: [0.35, 0, i % 2 ? 0.035 : -0.035], head: [0.3, i % 2 ? 0.06 : -0.06, 0], armL: [-1.7, 0, -0.5], foreL: [-1.6, 0, 0], armR: [-1.7, 0, 0.5], foreR: [-1.6, 0, 0] }, -0.1]), [1.6, {}]] },
  hug: { len: 2.2, loop: [0.4, 1.7], keys: [[0, {}], [0.4, { spine: [0.2, 0, 0], armL: [-1.45, 0, -0.75], foreL: [-0.7, 0, 0], armR: [-1.45, 0, 0.75], foreR: [-0.7, 0, 0], head: [0.05, 0, 0.22] }], [1.05, { spine: [0.24, 0, 0.05], armL: [-1.45, 0, -0.82], foreL: [-0.75, 0, 0], armR: [-1.45, 0, 0.82], foreR: [-0.75, 0, 0], head: [0.05, 0, 0.26] }], [1.7, { spine: [0.2, 0, -0.03], armL: [-1.45, 0, -0.75], foreL: [-0.7, 0, 0], armR: [-1.45, 0, 0.75], foreR: [-0.7, 0, 0], head: [0.05, 0, 0.22] }], [2.2, {}]] },
  bow: { len: 1.6, keys: [[0, {}], [0.4, { spine: [0.6, 0, 0], chest: [0.35, 0, 0], head: [0.2, 0, 0], armR: [-0.5, 0, 0.75], foreR: [-1.2, 0, 0], armL: [0.7, 0, 0.2] }], [0.95, { spine: [0.62, 0, 0], chest: [0.35, 0, 0], head: [0.2, 0, 0], armR: [-0.5, 0, 0.75], foreR: [-1.2, 0, 0], armL: [0.7, 0, 0.2] }], [1.6, {}]] },
  shrug: { len: 1.4, keys: [[0, {}], [0.25, { armL: [-0.45, 0, 0.5], foreL: [-0.9, 0.9, 0], armR: [-0.45, 0, -0.5], foreR: [-0.9, -0.9, 0], head: [-0.05, 0, 0.2] }, 0.015], [0.9, { armL: [-0.45, 0, 0.5], foreL: [-0.9, 0.9, 0], armR: [-0.45, 0, -0.5], foreR: [-0.9, -0.9, 0], head: [-0.05, 0, 0.2] }, 0.015], [1.4, {}]] },
  nod: { len: 0.9, keys: [[0, {}], [0.16, { head: [0.3, 0, 0] }], [0.34, { head: [-0.08, 0, 0] }], [0.52, { head: [0.24, 0, 0] }], [0.9, {}]] },
  no: { len: 1.1, keys: [[0, {}], [0.16, { head: [0, 0.4, 0] }], [0.4, { head: [0, -0.4, 0] }], [0.64, { head: [0, 0.32, 0] }], [1.1, {}]] },
  shh: { len: 1.8, keys: [[0, {}], [0.3, { armR: [-1.1, 0, 0.62], foreR: [-1.75, 0, 0], spine: [0.15, 0, 0], head: [0.05, 0.1, 0.05] }], [1.4, { armR: [-1.1, 0, 0.62], foreR: [-1.75, 0, 0], spine: [0.15, 0, 0], head: [0.05, 0.1, 0.05] }], [1.8, {}]] },
  // Four beats each, and they go by the music: one hand to the sky, the twist, and both arms over the head with high knees
  dance1: { len: 2.2, loop: [0.2, 2.0], beats: 4, keys: [[0, {}], ...[0, 1, 2, 3, 4].map((i) => [0.2 + i * 0.45, i % 2 ? { armR: [-0.5, 0, 0.42], foreR: [-0.5, 0, 0], armL: [0, 0, 0.62], foreL: [-0.4, 0, -1.5], spine: [0.1, 0.12, -0.14], head: [0.12, -0.1, 0.1], legL: [-0.32, 0, 0.1], shinL: [0.6, 0, 0] } : { armR: [-0.1, 0, i % 4 ? -2.2 : -2.55], foreR: [0, 0, -0.15], armL: [0, 0, 0.62], foreL: [-0.4, 0, -1.5], spine: [-0.06, -0.16, 0.16], head: [-0.16, 0.24, -0.08], legR: [-0.2, 0, -0.16], shinR: [0.35, 0, 0] }, i % 2 ? -0.03 : 0.01]), [2.2, {}]] },
  dance2: { len: 2.2, loop: [0.2, 2.0], beats: 4, keys: [[0, {}], ...[0, 1, 2, 3, 4].map((i) => [0.2 + i * 0.45, i % 2 ? { chest: [0.08, 0.5, 0], spine: [0.1, -0.22, 0.06], head: [0, -0.3, 0.08], armL: [-0.5, 0, 0.5], foreL: [-1.5, 0, 0], armR: [-0.9, 0, -0.35], foreR: [-1.2, 0, 0], legL: [-0.5, 0, 0.12], shinL: [0.9, 0, 0], legR: [-0.3, 0, -0.12], shinR: [0.6, 0, 0] } : { chest: [0.08, -0.5, 0], spine: [0.1, 0.22, -0.06], head: [0, 0.3, -0.08], armR: [-0.5, 0, -0.5], foreR: [-1.5, 0, 0], armL: [-0.9, 0, 0.35], foreL: [-1.2, 0, 0], legR: [-0.5, 0, -0.12], shinR: [0.9, 0, 0], legL: [-0.3, 0, 0.12], shinL: [0.6, 0, 0] }, i === 2 ? -0.1 : -0.05]), [2.2, {}]] },
  dance3: { len: 2.2, loop: [0.2, 2.0], beats: 4, keys: [[0, {}], ...[0, 1, 2, 3, 4].map((i) => [0.2 + i * 0.45, i % 2 ? { armL: [0, 0, 2.7], foreL: [0, 0, 0.25], armR: [0, 0, -1.95], foreR: [0, 0, 0.1], spine: [-0.04, 0, -0.16], head: [-0.1, 0, 0.16], legL: [-0.95, 0, 0.1], shinL: [1.2, 0, 0] } : { armL: [0, 0, 1.95], foreL: [0, 0, -0.1], armR: [0, 0, -2.7], foreR: [0, 0, -0.25], spine: [-0.04, 0, 0.16], head: [-0.1, 0, -0.16], legR: [-0.95, 0, -0.1], shinR: [1.2, 0, 0] }, 0.02]), [2.2, {}]] },
  // In through the nose, and out through a round mouth between two hands
  blow: { len: 0.95, keys: [[0, {}], [0.13, { spine: [-0.24, 0, 0], chest: [-0.14, 0, 0], head: [-0.2, 0, 0], armL: [0.35, 0, 0.55], armR: [0.35, 0, -0.55] }, 0.035], [0.27, { spine: [0.27, 0, 0], chest: [0.16, 0, 0], head: [-0.06, 0, 0], armL: [-1.02, 0, -0.42], foreL: [-1.8, 0, 0], armR: [-1.02, 0, 0.42], foreR: [-1.8, 0, 0] }, -0.02], [0.6, { spine: [0.31, 0, 0], chest: [0.19, 0, 0], head: [-0.1, 0, 0], armL: [-1.05, 0, -0.38], foreL: [-1.76, 0, 0], armR: [-1.05, 0, 0.38], foreR: [-1.76, 0, 0] }, -0.02], [0.95, {}]] },
  whistle: { len: 1.4, keys: [[0, {}], [0.22, { armR: [-1.12, 0, 0.6], foreR: [-1.78, 0, 0], armL: [-0.9, 0, -0.35], foreL: [-0.9, 0, 0], spine: [-0.1, 0, 0], head: [-0.12, 0.08, 0.02] }], [0.45, { armR: [-1.14, 0, 0.6], foreR: [-1.8, 0, 0], armL: [-1.0, 0, -0.45], foreL: [-0.9, 0, 0], spine: [0.12, 0, 0], head: [0.1, 0.08, 0.02] }], [1.05, { armR: [-1.12, 0, 0.6], foreR: [-1.78, 0, 0], armL: [-0.9, 0, -0.35], foreL: [-0.9, 0, 0], spine: [0.1, 0, 0], head: [0.08, 0.08, 0.02] }], [1.4, {}]] },
  talk1: { len: 1.3, keys: [[0, {}], [0.3, { armR: [-0.7, 0, 0.0], foreR: [-1.0, 0, 0], head: [0.06, 0.1, 0.04] }], [0.6, { armR: [-0.85, 0, -0.25], foreR: [-0.7, 0, 0], head: [-0.05, 0.05, -0.03] }], [1.3, {}]] },
  talk2: { len: 1.5, keys: [[0, {}], [0.35, { armL: [-0.7, 0, 0.1], foreL: [-1.0, 0, 0], armR: [-0.7, 0, -0.1], foreR: [-1.0, 0, 0], head: [-0.06, -0.1, 0.06] }], [0.75, { armL: [-0.8, 0, 0.4], foreL: [-0.65, 0, 0], armR: [-0.8, 0, -0.4], foreR: [-0.65, 0, 0], head: [0.06, 0, 0] }], [1.5, {}]] },
  hands: { len: 1.09, loop: [0.27, 0.82], keys: [[0, {}], [0.27, { armL: [0, 0, 1.0], foreL: [0, 0, 0.15], armR: [0, 0, -1.0], foreR: [0, 0, -0.15] }], [0.545, { armL: [-0.15, 0, 1.45], foreL: [0, 0, 0.1], armR: [-0.15, 0, -1.45], foreR: [0, 0, -0.1] }], [0.82, { armL: [0, 0, 1.0], foreL: [0, 0, 0.15], armR: [0, 0, -1.0], foreR: [0, 0, -0.15] }], [1.09, {}]] },
  ice: { len: 1.2, loop: [0.25, 0.95], keys: [[0, {}], [0.25, { armR: [-0.95, 0, 0.12], foreR: [-1.0, 0, 0] }], [0.95, { armR: [-0.95, 0, 0.12], foreR: [-1.0, 0, 0] }], [1.2, {}]] },
  lick: { len: 0.95, keys: [[0, { armR: [-0.95, 0, 0.12], foreR: [-1.0, 0, 0] }], [0.2, { armR: [-1.1, 0, 0.5], foreR: [-1.45, 0, 0], head: [0.2, -0.04, 0] }], [0.45, { armR: [-1.1, 0, 0.5], foreR: [-1.45, 0, 0], head: [-0.14, -0.04, 0.05] }], [0.62, { armR: [-1.05, 0, 0.35], foreR: [-1.25, 0, 0], head: [-0.05, 0, 0] }], [0.95, { armR: [-0.95, 0, 0.12], foreR: [-1.0, 0, 0] }]] },
  carry: { len: 1.2, loop: [0.25, 0.95], keys: [[0, {}], [0.25, { armL: [-1.2, 0, -0.35], foreL: [-0.55, 0, 0], armR: [-1.2, 0, 0.35], foreR: [-0.55, 0, 0] }], [0.95, { armL: [-1.2, 0, -0.35], foreL: [-0.55, 0, 0], armR: [-1.2, 0, 0.35], foreR: [-0.55, 0, 0] }], [1.2, {}]] },
  sit: { len: 1.4, loop: [0.4, 1.0], keys: [[0, {}], [0.4, { legL: [-1.5, 0, 0.12], legR: [-1.5, 0, -0.12], shinL: [0.35, 0, 0], shinR: [0.35, 0, 0], armL: [-0.45, 0, -0.1], armR: [-0.45, 0, 0.1] }, -0.24], [1.0, { legL: [-1.5, 0, 0.12], legR: [-1.5, 0, -0.12], shinL: [0.35, 0, 0], shinR: [0.35, 0, 0], armL: [-0.45, 0, -0.1], armR: [-0.45, 0, 0.1] }, -0.24], [1.4, {}]] },
  ride: { len: 1.0, loop: [0.3, 0.7], keys: [[0, {}], [0.3, { legL: [-1.05, 0, 0.75], legR: [-1.05, 0, -0.75], shinL: [1.0, 0, 0], shinR: [1.0, 0, 0], armL: [-0.95, 0, -0.1], armR: [-0.95, 0, 0.1], foreL: [-0.35, 0, 0], foreR: [-0.35, 0, 0], spine: [0.12, 0, 0] }], [0.7, { legL: [-1.05, 0, 0.75], legR: [-1.05, 0, -0.75], shinL: [1.0, 0, 0], shinR: [1.0, 0, 0], armL: [-0.95, 0, -0.1], armR: [-0.95, 0, 0.1], foreL: [-0.35, 0, 0], foreR: [-0.35, 0, 0], spine: [0.12, 0, 0] }], [1.0, {}]] },
  // On an office chair at full speed
  whee: { len: 1.3, loop: [0.3, 1.0], keys: [[0, {}], [0.3, { legL: [-1.45, 0, 0.16], legR: [-1.55, 0, -0.16], shinL: [0.05, 0, 0], shinR: [0.3, 0, 0], armL: [-0.2, 0, 2.3], armR: [-0.2, 0, -2.1], spine: [-0.1, 0, 0.05], head: [-0.12, 0, 0] }, -0.24], [0.65, { legL: [-1.55, 0, 0.16], legR: [-1.45, 0, -0.16], shinL: [0.3, 0, 0], shinR: [0.05, 0, 0], armL: [-0.2, 0, 2.1], armR: [-0.2, 0, -2.4], spine: [-0.1, 0, -0.05], head: [-0.12, 0, 0] }, -0.24], [1.0, { legL: [-1.45, 0, 0.16], legR: [-1.55, 0, -0.16], shinL: [0.05, 0, 0], shinR: [0.3, 0, 0], armL: [-0.2, 0, 2.3], armR: [-0.2, 0, -2.1], spine: [-0.1, 0, 0.05], head: [-0.12, 0, 0] }, -0.24], [1.3, {}]] },
  // On the knees, sitting on the heels: the hands are free
  kneel: { len: 1.3, loop: [0.35, 0.95], keys: [[0, {}], [0.35, { legL: [-1.42, 0, 0.2], legR: [-1.42, 0, -0.2], shinL: [2.5, 0, 0], shinR: [2.5, 0, 0], footL: [0.5, 0, 0], footR: [0.5, 0, 0] }, -0.245], [0.95, { legL: [-1.42, 0, 0.2], legR: [-1.42, 0, -0.2], shinL: [2.5, 0, 0], shinR: [2.5, 0, 0], footL: [0.5, 0, 0], footR: [0.5, 0, 0] }, -0.245], [1.3, {}]] },
  // Both hands on a trunk, and then to and fro
  shake: { len: 1.0, keys: [[0, {}], [0.13, { armL: [-1.4, 0, -0.32], armR: [-1.4, 0, 0.32], foreL: [-0.15, 0, 0], foreR: [-0.15, 0, 0], spine: [0.3, 0, 0], head: [-0.3, 0, 0] }], ...[0.24, 0.35, 0.46, 0.57].map((t, i) => [t, { armL: [i % 2 ? -1.4 : -1.15, 0, -0.32], armR: [i % 2 ? -1.4 : -1.15, 0, 0.32], foreL: [i % 2 ? -0.15 : -0.85, 0, 0], foreR: [i % 2 ? -0.15 : -0.85, 0, 0], spine: [i % 2 ? 0.3 : -0.08, 0, 0], head: [-0.3, 0, i % 2 ? 0.05 : -0.05] }]), [1.0, {}]] },
  pick: { len: 0.72, keys: [[0, {}], [0.24, { spine: [0.62, 0, 0], chest: [0.36, 0, 0], head: [-0.35, 0, 0], armR: [-1.0, 0, 0.12], foreR: [-0.12, 0, 0], armL: [0.4, 0, -0.2] }, -0.15], [0.36, { spine: [0.62, 0, 0], chest: [0.36, 0, 0], head: [-0.35, 0, 0], armR: [-1.05, 0, 0.16], foreR: [-0.3, 0, 0], armL: [0.4, 0, -0.2] }, -0.15], [0.72, {}]] },
  // First the air has to get in, and one arm has to go up; then it is over, and one has not been tired at all
  yawn: { len: 2.9, keys: [[0, {}], [0.55, { spine: [-0.16, 0, 0], chest: [-0.08, 0, 0], head: [-0.28, 0.05, 0.06], armL: [0, 0, 1.9], foreL: [0, 0, 0.9], armR: [-1.0, 0, 0.5], foreR: [-1.7, 0, 0] }, 0.02], [1.15, { spine: [-0.22, 0, 0.03], chest: [-0.12, 0, 0], head: [-0.42, 0.05, 0.08], armL: [0, 0, 2.45], foreL: [0, 0, 0.75], armR: [-1.12, 0, 0.56], foreR: [-1.82, 0, 0] }, 0.03], [1.95, { spine: [-0.2, 0, 0.03], chest: [-0.1, 0, 0], head: [-0.38, 0.05, 0.08], armL: [0, 0, 2.4], foreL: [0, 0, 0.85], armR: [-1.12, 0, 0.56], foreR: [-1.82, 0, 0] }, 0.02], [2.35, { spine: [0.08, 0, 0], head: [0.1, 0, 0], armL: [0, 0, 0.5], armR: [-0.4, 0, 0.1], foreR: [-0.6, 0, 0] }, -0.02], [2.9, {}]] },
  // Asleep on one's feet: the head goes down, and down, and starts, and goes down
  doze: { len: 4.0, loop: [0.9, 3.1], keys: [[0, {}], [0.9, { spine: [0.1, 0, 0.04], chest: [0.08, 0, 0], head: [0.42, 0.05, 0.12], armL: [0.12, 0, 0.02], armR: [0.12, 0, -0.02] }, -0.015], [2.0, { spine: [0.15, 0, -0.03], chest: [0.1, 0, 0], head: [0.55, 0.02, 0.04], armL: [0.16, 0, 0.02], armR: [0.16, 0, -0.02] }, -0.03], [3.1, { spine: [0.1, 0, 0.04], chest: [0.08, 0, 0], head: [0.42, 0.05, 0.12], armL: [0.12, 0, 0.02], armR: [0.12, 0, -0.02] }, -0.015], [4.0, {}]] },
  // … and on the floor, with the hands in the lap
  nap: { len: 4.0, loop: [0.7, 3.3], keys: [[0, {}], [0.7, { legL: [-1.5, 0, 0.16], legR: [-1.5, 0, -0.16], shinL: [0.2, 0, 0], shinR: [0.2, 0, 0], armL: [-0.55, 0, -0.18], foreL: [-0.35, 0, 0], armR: [-0.55, 0, 0.18], foreR: [-0.35, 0, 0], spine: [0.12, 0, 0.05], chest: [0.05, 0, 0.03], head: [0.24, 0.05, 0.3] }, -0.24], [2.0, { legL: [-1.5, 0, 0.16], legR: [-1.5, 0, -0.16], shinL: [0.2, 0, 0], shinR: [0.2, 0, 0], armL: [-0.55, 0, -0.18], foreL: [-0.35, 0, 0], armR: [-0.55, 0, 0.18], foreR: [-0.35, 0, 0], spine: [0.06, 0, 0.05], chest: [0.02, 0, 0.03], head: [0.16, 0.05, 0.27] }, -0.232], [3.3, { legL: [-1.5, 0, 0.16], legR: [-1.5, 0, -0.16], shinL: [0.2, 0, 0], shinR: [0.2, 0, 0], armL: [-0.55, 0, -0.18], foreL: [-0.35, 0, 0], armR: [-0.55, 0, 0.18], foreR: [-0.35, 0, 0], spine: [0.12, 0, 0.05], chest: [0.05, 0, 0.03], head: [0.24, 0.05, 0.3] }, -0.24], [4.0, {}]] },
  // Breathe in … and as far as it will go
  spit: { len: 1.0, keys: [[0, {}], [0.34, { spine: [-0.26, 0, 0], chest: [-0.12, 0, 0], head: [-0.26, 0, 0], armL: [0.45, 0, 0.3], armR: [0.45, 0, -0.3] }, 0.02], [0.44, { spine: [0.26, 0, 0], chest: [0.16, 0, 0], head: [0.12, 0, 0], armL: [0.7, 0, 0.35], armR: [0.7, 0, -0.35] }, -0.03], [0.62, { spine: [0.22, 0, 0], chest: [0.14, 0, 0], head: [0.02, 0, 0], armL: [0.6, 0, 0.3], armR: [0.6, 0, -0.3] }, -0.02], [1.0, {}]] },
  // New boots: one is held out to be looked at and comes down with a thump, and then the other
  stamp: { len: 1.9, keys: [[0, {}], [0.22, { legR: [-1.0, 0, -0.12], shinR: [0.35, 0, 0], footR: [-0.4, 0, 0], head: [0.42, -0.12, 0], spine: [-0.06, 0, 0.05], armL: [0, 0, 0.6], armR: [0, 0, -0.6] }], [0.42, { legR: [-1.0, 0, -0.12], shinR: [0.35, 0, 0], footR: [0.3, 0, 0], head: [0.42, -0.16, 0.05], spine: [-0.06, 0, 0.05], armL: [0, 0, 0.6], armR: [0, 0, -0.6] }], [0.62, { legR: [-0.8, 0, -0.1], shinR: [0.9, 0, 0], footR: [-0.2, 0, 0], head: [0.4, -0.1, 0], armL: [0, 0, 0.7], armR: [0, 0, -0.7] }, 0.03], [0.74, { spine: [0.14, 0, 0], head: [0.42, 0, 0], armL: [0, 0, 0.2], armR: [0, 0, -0.2] }, -0.035], [0.98, { legL: [-1.0, 0, 0.12], shinL: [0.35, 0, 0], footL: [-0.4, 0, 0], head: [0.42, 0.12, 0], spine: [-0.06, 0, -0.05], armL: [0, 0, 0.6], armR: [0, 0, -0.6] }], [1.18, { legL: [-0.8, 0, 0.1], shinL: [0.9, 0, 0], footL: [0.2, 0, 0], head: [0.4, 0.1, 0], armL: [0, 0, 0.7], armR: [0, 0, -0.7] }, 0.03], [1.3, { spine: [0.14, 0, 0], head: [0.3, 0, 0], armL: [0, 0, 0.2], armR: [0, 0, -0.2] }, -0.035], [1.5, { spine: [-0.05, 0, 0], head: [-0.1, 0, 0] }], [1.9, {}]] },
};
export const GESTURES = Object.keys(G);

function sampleGesture(g, t, out, w) {
  const k = g.keys;
  let i = 0;
  while (i < k.length - 2 && k[i + 1][0] <= t) i++;
  const a = k[i],
    b = k[i + 1],
    u = ease.inOut(clamp((t - a[0]) / (b[0] - a[0])));
  for (const key of new Set([...Object.keys(a[1]), ...Object.keys(b[1])])) {
    const x = a[1][key] ?? [0, 0, 0],
      y = b[1][key] ?? [0, 0, 0],
      o = (out[key] ||= [0, 0, 0]);
    for (let n = 0; n < 3; n++) o[n] += w * lerp(x[n], y[n], u);
  }
  return w * lerp(a[2] ?? 0, b[2] ?? 0, u);
}

/** Shared by all bodies: position, heading, measured speed, moods, gestures, springs. */
export class Actor {
  /** True while a scene is being played: nobody yawns or fiddles in the middle of a story. */
  static onStage = false;
  constructor(data, opts = {}) {
    this.puppet = new Puppet(data, opts);
    this.j = this.puppet.j;
    this.root = this.puppet.root;
    this.opts = opts;
    this.size = opts.size ?? 1;
    this.pos = this.root.position;
    this.pos.owner = this; // whoever is given this point can find the face
    this.yaw = 0;
    this.yawGoal = null;
    this.turnRate = 0;
    this.speed = 0; // measured, metres per second along the ground
    this.vy = 0;
    this.accel = 0;
    this.grounded = true;
    this.last = new V();
    this.phase = 0;
    this.t = Math.random() * 10;
    this.squash = new Spring(1, 260, 15);
    this.lean = new Spring(0, 90, 13);
    this.roll = new Spring(0, 80, 11);
    this.offset = new V(); // extra visual offset (hops, floating): belongs to the figure's own movement
    this.raise = 0; // lifted by something else, a bubble for instance
    this.tilt = new THREE.Euler();
    this.jiggles = [];
    this.active = [];
    this.pose = {};
    this.lift = 0;
    this.headLook = new THREE.Vector2();
    this.lookPoint = null;
    this.scaleNow = 1;
    this.fresh = true;
    this.quiet = 1; // 0 = frozen like a statue
  }
  add(scene) {
    this.puppet.add(scene);
    return this;
  }
  remove() {
    this.puppet.remove();
  }
  set shown(v) {
    this.puppet.shown = v;
  }
  get shown() {
    return this.puppet.shown;
  }
  jiggle(name, o) {
    this.jiggles.push(new Jiggle(this.j[name], o));
    return this;
  }
  feel(m) {
    this.puppet.feel(m);
    return this;
  }
  get mood() {
    return this.puppet.mood;
  }
  /** Look at a point, at another actor's `pos` (then: at the face), or at whatever a function returns. */
  lookAt(p) {
    this.lookSource = p;
    this.findLook();
    return this;
  }
  findLook() {
    const s = this.lookSource,
      q = typeof s === "function" ? s() : s,
      p = q?.pos ?? q; // a point, or somebody who stands there
    if (!p) this.lookPoint = null;
    else {
      const o = p.owner;
      this.lookPoint = (this.lookVec ||= new V()).set(p.x, (p.y ?? this.pos.y + (this.headHeight ?? 0.8)) + (o ? (o.headHeight ?? 0.8) * o.scaleNow + (o.offset?.y ?? 0) + (o.raise ?? 0) : 0), p.z);
    }
    this.puppet.lookAtPoint = this.lookPoint;
  }
  face(yaw) {
    this.yawGoal = yaw;
    return this;
  }
  facePoint(p) {
    return this.face(Math.atan2(p.x - this.pos.x, p.z - this.pos.z));
  }
  place(x, y, z, yaw = this.yaw) {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.yawGoal = null;
    this.fresh = true;
    return this;
  }
  /** Play a gesture. `hold` keeps its middle looping until release(). */
  gesture(name, { speed = 1, hold = false, weight = 1 } = {}) {
    const g = G[name];
    if (!g) return this;
    const old = this.active.find((a) => a.name === name && !a.out);
    if (old && hold) return this;
    for (const a of this.active) if (a.name !== name || !hold) a.out = true;
    this.active.push({ name, g, t: 0, w: 0, speed, hold, weight, out: false });
    return this;
  }
  release(name) {
    for (const a of this.active) if (!name || a.name === name) a.hold = false;
    return this;
  }
  stopGestures() {
    for (const a of this.active) a.out = true;
    return this;
  }
  get busy() {
    return this.active.some((a) => !a.out);
  }
  land(force = 1) {
    this.squash.kick(-3.4 * force);
  }
  hopStretch(force = 1) {
    this.squash.kick(3.2 * force);
  }
  measure(dt) {
    // A number that is no number would end the game: whoever has lost the way stands where they stood
    if (!(Math.abs(this.pos.x) + Math.abs(this.pos.y) + Math.abs(this.pos.z) < 1e6)) this.pos.copy(this.last);
    if (!Number.isFinite(this.yaw)) this.yaw = this.accel = this.speed = this.vy = this.turnRate = 0;
    if (this.fresh || dt <= 0) {
      this.last.copy(this.pos);
      this.fresh = false;
      this.speed = 0;
      this.vy = 0;
      return;
    }
    const dx = this.pos.x - this.last.x,
      dz = this.pos.z - this.last.z,
      v = Math.hypot(dx, dz) / dt;
    const now = v > 40 ? 0 : v;
    this.accel = damp(this.accel, (now - this.speed) / Math.max(dt, 1e-3), 8, dt);
    this.speed = damp(this.speed, now, 18, dt);
    this.vy = damp(this.vy, clamp((this.pos.y - this.last.y) / dt, -40, 40), 20, dt);
    this.last.copy(this.pos);
  }
  /** Everybody is in it: hips from side to side, and off the ground between the beats. `dances`: how much they care for it. */
  dance(dt) {
    const d = Math.hypot(this.pos.x - BEAT.x, this.pos.z - BEAT.z),
      f = (this.tact = Math.max(0, BEAT.at - 0.012 * d)),
      s = Math.sin(Math.PI * f);
    this.groove = damp(this.groove ?? 0, d < 90 ? BEAT.k * (this.dances ?? 1) * (this.speed > 0.8 ? 0.4 : 1) : 0, 5, dt);
    this.lift += s * s * 0.075 * this.groove * this.size;
    this.swing = s * 0.115 * this.groove;
    this.swivel = Math.sin(Math.PI * f * 0.5) * 0.24 * this.groove;
  }
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.t += dt * this.quiet;
    this.measure(dt);
    const before = this.yaw;
    if (this.yawGoal !== null) this.yaw = dampAngle(this.yaw, this.yawGoal, this.opts.turn ?? 11, dt);
    this.turnRate = damp(this.turnRate, wrapAngle(this.yaw - before) / Math.max(dt, 1e-3), 10, dt);
    // Gestures
    this.pose = {};
    this.lift = 0;
    this.swing = this.swivel = 0;
    if (BEAT.k > 0 || this.groove > 0.01) this.dance(dt);
    for (const a of this.active) {
      a.t += dt * a.speed;
      if (a.hold && a.g.loop && a.t > a.g.loop[1]) a.t = a.g.loop[0] + (a.t - a.g.loop[1]);
      // A dance goes by the music and not by the clock
      if (a.g.beats && BEAT.k > 0 && a.t >= a.g.loop[0] && !a.out) a.t = a.g.loop[0] + ((this.tact % a.g.beats) / a.g.beats) * (a.g.loop[1] - a.g.loop[0]);
      a.w = damp(a.w, a.out ? 0 : 1, 12, dt);
      if (a.t >= a.g.len) a.done = true;
      this.lift += sampleGesture(a.g, Math.min(a.t, a.g.len), this.pose, a.w * a.weight) * this.size;
    }
    this.active = this.active.filter((a) => !a.done && !(a.out && a.w < 0.02));
    // Head follows the point of interest
    if (this.lookSource) this.findLook();
    let hy = 0,
      hp = 0;
    if (this.lookPoint) {
      const h = (this.headHeight ?? 0.8) * this.scaleNow;
      const dx = this.lookPoint.x - this.pos.x,
        dz = this.lookPoint.z - this.pos.z,
        dy = this.lookPoint.y - (this.pos.y + h);
      const a = wrapAngle(Math.atan2(dx, dz) - this.yaw);
      if (Math.abs(a) < 2.3) {
        hy = clamp(a * 0.72, -1.05, 1.05);
        hp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)) * 0.7, -0.7, 0.6);
      }
    }
    this.headLook.x = damp(this.headLook.x, hy, 7, dt);
    this.headLook.y = damp(this.headLook.y, hp, 7, dt);
    this.squash.step(dt, 1);
    this.animate(dt);
    const sy = clamp(this.squash.x, 0.55, 1.5),
      sx = 1 / Math.sqrt(sy),
      s = this.scaleNow;
    this.root.scale.set(sx * s, sy * s, sx * s);
    this.root.rotation.set(this.tilt.x, this.yaw + this.tilt.y + this.swivel, this.tilt.z + this.swing, "YXZ");
    const y = this.pos.y;
    this.root.position.y = y + this.lift + this.offset.y + this.raise;
    this.root.position.x += this.offset.x;
    this.root.position.z += this.offset.z;
    this.root.updateMatrixWorld(true);
    for (const j of this.jiggles) j.step(dt);
    this.puppet.update(dt);
    this.root.position.y = y;
    this.root.position.x -= this.offset.x;
    this.root.position.z -= this.offset.z;
  }
  rest() {
    for (const o of this.puppet.list) {
      o.rotation.set(0, 0, 0);
      o.position.copy(o.userData.rest);
      o.scale.set(1, 1, 1);
    }
  }
  addPose(names) {
    for (const k in this.pose) {
      const o = this.j[names?.[k] ?? k],
        p = this.pose[k];
      if (!o) continue;
      o.rotation.x += p[0];
      o.rotation.y += p[1];
      o.rotation.z += p[2];
    }
  }
  animate() {}
}

/** People: hips, spine, chest, head, armL/R, foreL/R, handL/R, legL/R, shinL/R, footL/R. */
export class Humanoid extends Actor {
  constructor(data, opts = {}) {
    super(data, opts);
    this.gait = { walk: 1.7, run: 4.6, step: [0.42, 0.98], bounce: [0.014, 0.05], arms: 0.62, stiff: 0, ...(opts.gait ?? {}) };
    this.headHeight = opts.headHeight ?? 0.85;
    this.air = 0;
    this.swim = 0;
    this.swimming = false;
    this.hang = 0; // 1 = somebody holds it by the hood: arms and legs dangle
    this.hangNow = 0;
    this.run = 0;
    this.move = 0;
  }
  animate(dt) {
    const j = this.j,
      g = this.gait,
      t = this.t;
    this.rest();
    this.air = damp(this.air, this.grounded || this.swimming || this.hang ? 0 : 1, 14, dt);
    this.swim = damp(this.swim, this.swimming ? 1 : 0, 9, dt);
    this.hangNow = damp(this.hangNow, this.hang, 11, dt);
    const speed = this.hang ? 0 : this.speed / this.size / Math.max(1, this.scaleNow);
    const move = (this.move = damp(this.move, smooth(0.08, 0.9, speed), 14, dt)),
      run = (this.run = damp(this.run, smooth(g.walk * 0.9, g.run, speed), 9, dt)),
      fast = smooth(g.run * 1.2, g.run * 1.9, speed);
    const step = lerp(g.step[0], g.step[1], run) * (1 + fast * 0.35);
    this.phase = (this.phase + (dt * speed * Math.PI) / step) % TAU;
    const s = Math.sin(this.phase),
      c = Math.cos(this.phase),
      G2 = move * (1 - this.air) * (1 - this.swim * 0.7);
    // Legs
    const amp = lerp(0.52, 1.02, run) + fast * 0.15,
      knee = lerp(0.75, 1.7, run);
    const leg = (side, ph) => {
      const S = Math.sin(this.phase + ph),
        C = Math.cos(this.phase + ph);
      const swing = Math.max(0, C),
        k = knee * swing ** 1.2 + 0.18 * run * Math.max(0, S);
      j[`leg${side}`].rotation.x += (-S * amp - 0.12 * run) * G2;
      j[`shin${side}`].rotation.x += k * G2;
      j[`foot${side}`].rotation.x += (-k * 0.25 + 0.55 * Math.max(0, -S) * (0.4 + run * 0.6) - 0.35 * Math.max(0, S) * (1 - swing)) * G2;
    };
    leg("L", 0);
    leg("R", Math.PI);
    // Body
    const c2 = Math.cos(this.phase * 2);
    const bounce = lerp(g.bounce[0] * c2, g.bounce[1] * (0.35 - c2), run) * G2 * this.size;
    this.lean.step(dt, clamp(0.05 * move + 0.20 * run + 0.12 * fast + this.accel * 0.012, -0.35, 0.5) * (1 - this.air * 0.6) * (1 - this.swim));
    this.roll.step(dt, clamp(-this.turnRate * 0.035 * (0.4 + run), -0.32, 0.32));
    const L = this.lean.x;
    const breath = Math.sin(t * 1.9) * (1 - move);
    j.hips.position.y += bounce / this.size;
    j.hips.rotation.set(L * 0.45, s * 0.13 * G2, c * 0.05 * G2 + this.roll.x * 0.6);
    j.spine.rotation.set(L * 0.35 + breath * 0.012, -s * 0.10 * G2, -c * 0.045 * G2 + this.roll.x * 0.3);
    j.chest.rotation.set(L * 0.2 + breath * 0.018, -s * lerp(0.12, 0.24, run) * G2, Math.sin(t * 0.7) * 0.02 * (1 - move));
    j.chest.scale.setScalar(1 + breath * 0.008);
    j.head.rotation.set(-L * 0.72 + c2 * 0.03 * run * G2 + breath * 0.014 + this.headLook.y * (1 - run * 0.4), s * 0.12 * G2 + this.headLook.x, -this.roll.x * 0.7 + Math.sin(t * 0.83) * 0.022 * (1 - move));
    // Arms hang from a relaxed A-pose
    const down = g.arms,
      arm = (side, sg) => {
        const sw = sg * s;
        const a = j[`arm${side}`].rotation,
          f = j[`fore${side}`].rotation;
        a.x += sw * lerp(0.42, 0.95, run) * G2 + 0.03 * Math.sin(t * 1.3 + sg) * (1 - move);
        a.z += -sg * (down - 0.16 * run - fast * 0.3) + sg * breath * 0.02;
        f.x += -(0.16 + lerp(0.12, 1.15, run) * move) * (1 - this.air) - Math.max(0, -sw) * 0.35 * G2;
      };
    arm("L", 1);
    arm("R", -1);
    // In the air: arms up like wings, legs tucked unevenly
    if (this.air > 0.01) {
      const a = this.air,
        up = clamp(this.vy / 5, -1, 1);
      const fl = Math.sin(t * 17) * 0.22 * smooth(-1.5, -5, this.vy);
      j.armL.rotation.z += a * (1.15 + 0.3 * -up + fl);
      j.armR.rotation.z -= a * (1.15 + 0.3 * -up - fl);
      j.armL.rotation.x += a * -0.25;
      j.armR.rotation.x += a * -0.25;
      j.legL.rotation.x += a * (up > 0 ? -0.75 : -0.35);
      j.shinL.rotation.x += a * (up > 0 ? 1.15 : 0.5);
      j.legR.rotation.x += a * (up > 0 ? 0.22 : -0.1);
      j.shinR.rotation.x += a * (up > 0 ? 0.55 : 0.45);
      j.head.rotation.x += a * -0.16 * up;
    }
    if (this.swim > 0.01) {
      const w = this.swim,
        q = t * lerp(3.2, 9, smooth(0, 3, speed));
      j.legL.rotation.x += w * (-0.5 + Math.sin(q) * 0.55);
      j.legR.rotation.x += w * (-0.5 - Math.sin(q) * 0.55);
      j.shinL.rotation.x += w * (0.7 + Math.cos(q) * 0.3);
      j.shinR.rotation.x += w * (0.7 - Math.cos(q) * 0.3);
      j.armL.rotation.set(-0.25 * w, 0, w * 0.62);
      j.armR.rotation.set(-0.25 * w, 0, -w * 0.62);
      j.foreL.rotation.x = j.foreR.rotation.x = -0.35 * w;
      j.hips.position.y += w * (0.03 * Math.sin(t * 2.2));
      j.hips.rotation.z += w * 0.05 * Math.sin(t * 1.7);
    }
    if (this.hangNow > 0.01) {
      // Kicking for a while, and then only dangling
      const w = this.hangNow,
        q = t * 9.5,
        k = 0.22 + 0.78 * smooth(-0.35, 0.5, Math.sin(t * 1.25)),
        a = Math.sin(q),
        b = Math.cos(q);
      j.legL.rotation.x += w * (-0.3 + a * 0.75 * k);
      j.legR.rotation.x += w * (-0.3 - a * 0.75 * k);
      j.shinL.rotation.x += w * (0.5 + b * 0.5 * k);
      j.shinR.rotation.x += w * (0.5 - b * 0.5 * k);
      j.footL.rotation.x += w * 0.35;
      j.footR.rotation.x += w * 0.35;
      j.armL.rotation.z += w * (0.95 + Math.sin(q * 0.62) * 0.34 * k);
      j.armR.rotation.z -= w * (0.95 + Math.sin(q * 0.62 + 2.2) * 0.34 * k);
      j.foreL.rotation.x -= w * 0.25;
      j.foreR.rotation.x -= w * 0.25;
      j.hips.rotation.y += w * 0.12 * Math.sin(q * 0.5) * k;
      j.head.rotation.x += w * 0.1;
    }
    this.addPose();
    this.dress?.(dt);
  }
}

/** Round friends that bounce along: body, head, optional armL/R and footL/R. */
export class Hopper extends Actor {
  constructor(data, opts = {}) {
    super(data, opts);
    this.hop = { step: 0.7, height: 0.17, squash: 0.2, waddle: 0.1, rate: 1, ...(opts.hop ?? {}) };
    this.headHeight = opts.headHeight ?? 0.5;
    this.move = 0;
  }
  animate(dt) {
    const j = this.j,
      h = this.hop,
      t = this.t,
      speed = this.speed / this.size;
    this.rest();
    const move = (this.move = damp(this.move, smooth(0.08, 0.7, speed), 12, dt));
    const stepLen = h.step * (0.75 + 0.5 * smooth(1, 6, speed));
    const old = this.phase;
    this.phase += (dt * Math.max(speed, move > 0.05 ? 0.8 : 0) * Math.PI * h.rate) / stepLen;
    if (move > 0.3 && Math.floor(this.phase / Math.PI) !== Math.floor(old / Math.PI)) this.onStep?.();
    const a = Math.abs(Math.sin(this.phase)),
      g = this.grounded ? move : 0;
    const sq = g * h.squash * (a * 1.35 - 0.62);
    const breath = Math.sin(t * 2.1) * 0.018 * (1 - move);
    const b = j.body;
    b.scale.set(1 - (sq + breath) * 0.55, 1 + sq + breath, 1 - (sq + breath) * 0.55);
    this.offset.y = g * h.height * a * this.size;
    this.lean.step(dt, clamp(speed * 0.035 + this.accel * 0.01, -0.4, 0.45));
    this.roll.step(dt, clamp(-this.turnRate * 0.05, -0.4, 0.4));
    b.rotation.set(this.lean.x + (this.grounded ? 0 : clamp(-this.vy * 0.05, -0.4, 0.4)), 0, this.roll.x + Math.sin(this.phase) * h.waddle * g + Math.sin(t * 1.1) * 0.02 * (1 - move));
    if (j.head) j.head.rotation.set(-this.lean.x * 0.7 + this.headLook.y * 0.6, this.headLook.x * 0.6, -this.roll.x * 0.6 + Math.sin(t * 0.9) * 0.025);
    b.rotation.y += this.headLook.x * 0.35 * (1 - move);
    for (const [side, sg] of [["L", 1], ["R", -1]]) {
      const arm = j[`arm${side}`],
        foot = j[`foot${side}`];
      if (arm) {
        arm.rotation.z += sg * (g * (a * 1.1 - 0.35) + Math.sin(t * 1.7 + sg) * 0.06 + (this.grounded ? 0 : 0.9));
        arm.rotation.x += Math.sin(this.phase * 2 + sg) * 0.18 * g;
      }
      if (foot) {
        foot.rotation.x += g * (0.7 * a) + (this.grounded ? 0 : 0.5);
        foot.position.y += g * a * 0.02 + Math.max(0, Math.sin(this.phase + (sg > 0 ? 0 : Math.PI))) * 0.03 * g;
      }
    }
    this.addPose();
    this.dress?.(dt);
  }
}

/** Four legs: body, chest, neck, head, tail1.., legFL/FR/BL/BR with shin.. and optional paw.. */
export class Quadruped extends Actor {
  constructor(data, opts = {}) {
    super(data, opts);
    this.gait = { trot: 1.6, gallop: 4.5, step: [0.5, 1.6], bounce: 0.05, legs: 0.6, ...(opts.gait ?? {}) };
    this.headHeight = opts.headHeight ?? 0.5;
    this.move = 0;
    this.run = 0;
    this.sit = 0;
    this.sitting = false;
    this.lie = 0;
    this.lying = false;
    this.wag = 0.4;
  }
  animate(dt) {
    const j = this.j,
      g = this.gait,
      t = this.t,
      speed = this.speed / this.size;
    this.rest();
    const move = (this.move = damp(this.move, smooth(0.06, 0.7, speed), 12, dt)),
      run = (this.run = damp(this.run, smooth(g.trot, g.gallop, speed), 7, dt));
    this.sit = damp(this.sit, this.sitting && move < 0.2 ? 1 : 0, 7, dt);
    this.lie = damp(this.lie, this.lying && move < 0.2 ? 1 : 0, 6, dt);
    this.phase = (this.phase + (dt * speed * TAU) / lerp(g.step[0], g.step[1], run)) % TAU;
    const p = this.phase,
      air = this.grounded ? 0 : 1;
    const amp = lerp(g.legs, g.legs * 1.6, run);
    // Trot pairs diagonals, gallop pairs front and back
    const ph = { FL: 0, FR: lerp(Math.PI, 0.5, run), BL: lerp(Math.PI, 2.7, run), BR: lerp(0, 3.2, run) };
    for (const k in ph) {
      const leg = j[`leg${k}`],
        shin = j[`shin${k}`],
        S = Math.sin(p + ph[k]),
        C = Math.cos(p + ph[k]),
        back = k[0] === "B" ? 1 : -1;
      if (!leg) continue;
      leg.rotation.x += -S * amp * move + air * (back > 0 ? 0.7 : -0.7);
      if (shin) shin.rotation.x += Math.max(0, C) * lerp(0.7, 1.3, run) * move * (back > 0 ? 0.9 : -0.9) * (g.kneeFlip ?? -1) * -1 + air * 0.4;
    }
    const breath = Math.sin(t * (2 + this.lie * -0.8)) * (1 - move);
    const b = j.body;
    b.position.y += (Math.abs(Math.sin(p)) - 0.4) * g.bounce * move * lerp(1, 2.4, run) - (this.sit * (g.sitDrop ?? 0.1) + this.lie * (g.lieDrop ?? 0.16));
    this.roll.step(dt, clamp(-this.turnRate * 0.04 * (0.4 + run), -0.35, 0.35));
    this.lean.step(dt, clamp(this.accel * 0.01, -0.25, 0.25));
    b.rotation.set(Math.sin(p * (run > 0.5 ? 1 : 2)) * lerp(0.02, 0.17, run) * move - this.sit * 0.5 + this.lean.x + clamp(-this.vy * 0.05, -0.5, 0.5) * air, 0, this.roll.x + Math.sin(p) * 0.03 * move);
    b.scale.set(1 + breath * 0.012, 1 + breath * 0.02, 1);
    if (j.chest) j.chest.rotation.set(-Math.sin(p) * 0.14 * run * move + this.sit * 0.16, this.headLook.x * 0.2, 0);
    if (this.sit > 0.01) for (const k of ["BL", "BR"]) if (j[`leg${k}`]) (j[`leg${k}`].rotation.x += this.sit * -0.75), j[`shin${k}`] && (j[`shin${k}`].rotation.x += this.sit * 1.0);
    if (this.sit > 0.01) for (const k of ["FL", "FR"]) if (j[`leg${k}`]) j[`leg${k}`].rotation.x += this.sit * 0.42;
    if (this.lie > 0.01)
      for (const [k, q] of [["FL", -1.35], ["FR", -1.35], ["BL", 1.2], ["BR", 1.2]]) {
        if (j[`leg${k}`]) j[`leg${k}`].rotation.x += this.lie * q;
        if (j[`shin${k}`]) j[`shin${k}`].rotation.x += this.lie * (k[0] === "F" ? 0.2 : -0.2);
      }
    const n = j.neck ?? j.head;
    n.rotation.x += this.headLook.y * 0.4 + Math.sin(p * 2) * 0.05 * move + this.sit * 0.28 + breath * 0.02;
    n.rotation.y += this.headLook.x * 0.45;
    if (j.neck) {
      j.head.rotation.x += this.headLook.y * 0.5 - Math.sin(p * 2 + 0.6) * 0.05 * move;
      j.head.rotation.y += this.headLook.x * 0.5;
    }
    j.head.rotation.z += Math.sin(t * 0.8) * 0.03 - this.roll.x * 0.5;
    for (let i = 1; j[`tail${i}`]; i++) {
      j[`tail${i}`].rotation.y += Math.sin(t * (4 + this.wag * 14) - i * 0.7) * (0.1 + this.wag * 0.34);
      j[`tail${i}`].rotation.x += Math.sin(t * 1.4 - i * 0.6) * 0.06 + run * 0.12;
    }
    this.addPose();
    this.dress?.(dt);
  }
}
