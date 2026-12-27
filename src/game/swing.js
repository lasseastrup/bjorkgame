// Somebody who hangs from something: a hood in a hose, or a small hand round a boot. The wind takes the feet, a start and a
// stop set it swinging, and by itself it comes to rest again.
import { Euler, Vector3 } from "three";
import { clamp } from "../core/math.js";

export class Swing {
  /**
   * `at`: the point it hangs by, seen from its own feet. `len`: how long the pendulum is, `drag`: how much the wind lifts,
   * `c`: how soon it is still, `lean`: how it hangs at rest if the hook is not above the middle.
   */
  constructor(at, { len = 0.36, drag = 0.045, c = 2.4, lean = 0 } = {}) {
    Object.assign(this, { len, drag, c, lean, x: 0, z: 0, vx: 0, vz: 0, old: null });
    this.at = new Vector3(...at);
    this.speed = new Vector3();
    this.pos = new Vector3();
    this.turn = new Euler(0, 0, 0, "YXZ");
  }
  reset() {
    this.old = null;
    this.x = this.z = this.vx = this.vz = 0;
    this.speed.set(0, 0, 0);
    return this;
  }
  /** `p`: what it hangs from; `size` and `yaw` of whoever hangs there. Afterwards `pos` and `turn` say how. */
  step(dt, p, yaw, size = 1) {
    if (!this.old || this.old.distanceTo(p) > 12) this.old = p.clone(); // a new picture, not a journey
    const o = this.old,
      wx = (p.x - o.x) / dt,
      wz = (p.z - o.z) / dt,
      ax = clamp((wx - this.speed.x) / dt, -26, 26),
      az = clamp((wz - this.speed.z) / dt, -26, 26),
      fast = Math.hypot(wx, wz) || 1,
      lean = Math.min(0.82, fast * this.drag) / fast,
      n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n,
      w2 = 9.8 / this.len;
    o.copy(p);
    this.speed.set(wx, 0, wz);
    for (let i = 0; i < n; i++) {
      this.vx += (w2 * (-wx * lean - this.x) - this.c * this.vx - ax / this.len) * h;
      this.vz += (w2 * (-wz * lean - this.z) - this.c * this.vz - az / this.len) * h;
      this.x += this.vx * h;
      this.z += this.vz * h;
      const m = Math.hypot(this.x, this.z);
      if (m > 0.88) {
        this.x *= 0.88 / m;
        this.z *= 0.88 / m;
        this.vx *= 0.5;
        this.vz *= 0.5;
      }
    }
    // (x, z) is where the feet are, seen from the hook. Turned into how far it leans forward and to the side
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      side = Math.asin(this.x * c - this.z * s);
    this.turn.set(-Math.asin(clamp((this.x * s + this.z * c) / Math.cos(side), -1, 1)), yaw, side + this.lean);
    this.pos.copy(this.at).multiplyScalar(size).applyEuler(this.turn).negate().add(p);
    return this;
  }
}
