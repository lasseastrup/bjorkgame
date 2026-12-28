// Yawns are catching. One of Gab's rolls out over the ground as a ring, and whoever stands in its way gets heavy eyes. One can
// jump over it, just as over the end of a wave on the beach.
import { YawnWave } from "../render/yawn.js";
import { clamp, smooth } from "../core/math.js";

export class Yawns {
  list = [];
  pool = [];
  constructor(game) {
    this.g = game;
  }
  /** `box`: [x0, x1, z0, z1], the walls it stays between. `tall`: metres. */
  send(p, { speed = 4.4, far = 26, from = 0.4, strength = 1, tall = 0.42, box = null, space = this.g.space.id } = {}) {
    const mesh = this.pool.pop() ?? new YawnWave(),
      q = { mesh, x: p.x, y: p.y, z: p.z, r: from, from, speed, far, strength, space, tall, passed: false, life: 1 };
    mesh.material.uniforms.uBox.value.set(...(box ?? [-1e6, 1e6, -1e6, 1e6]));
    mesh.material.uniforms.uTall.value = tall;
    this.g.root.add(mesh);
    this.list.push(q);
    return q;
  }
  remove(q) {
    const i = this.list.indexOf(q);
    if (i < 0) return;
    this.list.splice(i, 1);
    q.mesh.visible = false;
    q.mesh.removeFromParent();
    this.pool.push(q.mesh);
  }
  clear() {
    for (const q of this.list.slice()) this.remove(q);
  }
  /** Every step: the rings get larger. Whoever is passed by one is told: `hook("yawn", ring, was it jumped over?)`. */
  step(dt) {
    const g = this.g,
      p = g.player.pos;
    for (const q of this.list.slice()) {
      const old = q.r;
      q.r += q.speed * dt;
      if (q.r > q.far || q.space !== g.space.id) {
        this.remove(q);
        continue;
      }
      if (q.passed || q.space !== g.space.id) continue;
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (old > d + 0.6) q.passed = true; // it was behind us from the start
      else if (q.r >= d) {
        q.passed = true;
        const floor = g.space.outside ? g.world.ground.heightAt(p.x, p.z) : q.y;
        if (Math.abs(floor - q.y) > 2 && !g.space.outside) continue; // that was in another storey
        g.hook("yawn", q, p.y - floor > 0.24);
      }
    }
  }
  /** The ring that gets here next, and in how many seconds. */
  coming(p) {
    let best = null,
      t = 99;
    for (const q of this.list) {
      if (q.passed || q.space !== this.g.space.id) continue;
      const s = (Math.hypot(p.x - q.x, p.z - q.z) - q.r) / q.speed;
      if (s > -0.05 && s < t) (t = s), (best = q);
    }
    return best ? { ring: best, t } : null;
  }
  present() {
    const g = this.g,
      ground = g.world.ground,
      floor = g.space.outside ? (x, z) => Math.max(ground.heightAt(x, z), ground.waterAt(x, z)) : null;
    for (const q of this.list) {
      const k = smooth(q.from, q.from + 1, q.r) * (1 - smooth(q.far * 0.72, q.far, q.r));
      q.mesh.lay(q.x, q.y, q.z, q.r, clamp(k * q.strength, 0, 1.6), floor);
    }
  }
}
