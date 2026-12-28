// How time runs. For the child it always runs as it should. For the rest of the world it can stand still: waves, birds and
// drops of rain hang where they are, and the music runs down like a gramophone that nobody winds up. It can also race, until
// the days fly past. Whoever is `timeless` (Muffin, and Tik who does it) goes on like the child.
import { G } from "../render/globals.js";
import { clamp, damp, smooth } from "../core/math.js";

const FAR = 520; // how far the golden wave runs, metres: over the sea, and then up the sky

export class Flow {
  constructor(game) {
    this.g = game;
    this.now = 1; // 0 = the world holds its breath, 1 = as always
    this.goal = 1;
    this.rate = 4; // how fast it changes, per second
    this.clock = 0; // what the clocks out there show: this drives wind, waves and rain
    this.wave = 0; // how far the edge of the stopped time has come
    this.amber = 0;
    this.shut = false;
    this.touch = { x: 0, y: 0, z: 0, until: -1 };
  }
  get still() {
    return this.goal < 0.02;
  }
  /** Everything stands still, in a golden wave that runs out from `at`. */
  stop(at = this.g.player.pos, { seconds = 0.45, sound = true, amber = 1, wave = true } = {}) {
    const g = this.g;
    this.goal = 0;
    this.rate = 1 / Math.max(0.02, seconds);
    this.shut = true;
    this.deep = amber;
    this.wave = wave ? 0 : FAR;
    this.at = { x: at.x, z: at.z };
    this.edge = wave ? 1 : 0;
    if (sound) g.audio.sfx("time_stop", { gain: 0.9 });
    return this;
  }
  /** And on it goes. */
  go({ seconds = 1.1, sound = true, to = 1, at = null } = {}) {
    this.goal = to;
    this.rate = Math.max(0.2, Math.abs(to - this.now)) / Math.max(0.02, seconds);
    if (this.shut) {
      // The wave comes back the way it went, only faster
      if (at) this.at = { x: at.x, z: at.z };
      this.shut = false;
      this.edge = 1;
      this.wave = Math.min(this.wave, 130);
      if (sound) this.g.audio.sfx("time_go", { gain: 0.9 });
    }
    return this;
  }
  /** At once, as if nothing had happened. */
  reset() {
    this.now = this.goal = 1;
    this.shut = false;
    this.wave = this.amber = this.edge = 0;
  }
  step(dt) {
    this.now += clamp(this.goal - this.now, -this.rate * dt, this.rate * dt);
    this.clock += dt * this.now;
    return dt * this.now;
  }
  /** What the child has just put a hand on answers, even while everything else stands still. */
  touched(p) {
    if (p) Object.assign(this.touch, { x: p.x, y: p.y, z: p.z, until: this.g.time + 4 });
  }
  of(q, dt) {
    const t = this.touch,
      r = this.now === 1 || t.until < this.g.time ? null : q.root?.position;
    return r && (r.x - t.x) ** 2 + (r.z - t.z) ** 2 < 9 ? dt : dt * this.now;
  }
  present(dt) {
    const g = this.g,
      u = G.uStill.value;
    if (this.shut) this.wave = Math.min(FAR, this.wave + dt * (14 + this.wave * 2.6));
    else if (this.wave > 0) this.wave = Math.max(0, this.wave - dt * (30 + this.wave * 2.2));
    this.edge = damp(this.edge ?? 0, 0, this.shut ? 0.9 : 0.6, dt);
    this.amber = this.shut || this.wave > 0 ? (this.deep ?? 1) : 0;
    const c = this.at ?? g.player.pos;
    u.set(c.x, c.z, this.wave, this.amber);
    G.uStillEdge.value = this.edge;
    if (this.amber > 0) this.colours(dt);
    // The gramophone, and how fast somebody turns the handle
    g.audio.tape = Math.min(1, this.now) * g.dance.wind;
  }
  /** Whoever goes on keeps the colours; whoever has to stop loses them. */
  colours(dt) {
    const { g } = this,
      list = G.uAlive.value;
    let n = 0;
    for (const b of g.bodies) {
      const a = b.actor,
        to = b.timeless ? 1 : 0;
      if (b.space !== g.space.id || !a.shown) {
        b.glow = to;
        continue;
      }
      b.glow = damp(b.glow ?? to, to, 10, dt);
      if (b.glow < 0.03 || n === list.length) continue;
      const k = (a.scaleNow ?? 1) * (a.size ?? 1);
      list[n++].set(b.pos.x, b.pos.y + 0.45 * k, b.pos.z, 0.95 * Math.max(1, k) * b.glow);
    }
    for (; n < list.length && list[n].w > 0; n++) list[n].w = 0;
  }
  /** 1 = everything can be heard, 0 = the sea is silent. */
  get loud() {
    return smooth(0, 0.5, this.now);
  }
}
