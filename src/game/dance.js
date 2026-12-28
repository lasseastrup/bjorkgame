// The whole world dances: grass, trees, houses, people, sheep and the sun, all in time with the music. And a stroke on a large drum
// runs out over the land in a ring that lifts whatever it meets.
//
//   g.dance.go(1, { bpm: 116, set: "dans" })   everything dances, on the clock of that piece of music
//   g.dance.stop()                              and comes to rest
//   g.dance.wind = 1.2                          the band plays faster, and so do all the feet
//   g.dance.boom(p, 1, 80)                      a stroke at p, felt 80 metres away
//   g.on("beat", (n) => …)                      on every beat
import { G, BOOMS } from "../render/globals.js";
import { BEAT } from "../actors/actor.js";
import { TILE } from "../render/fx.js";
import { clamp, smooth } from "../core/math.js";

const SPEED = 23, // metres a second: how fast a ring runs
  REST = 0.9; // seconds from the last step until everything stands still

export class Dance {
  constructor(g) {
    Object.assign(this, { g, k: 0, to: 0, bpm: 116, pace: 1, wind: 1, at: 0, set: null, rings: [], side: 0 });
  }
  get on() {
    return this.to > 0;
  }
  /** Beats a second, as it goes right now. */
  get tempo() {
    return (this.bpm / 60) * this.pace * this.wind;
  }
  /** Everything dances: so much (0..1), so fast, and to the clock of this music, if anybody can hear it. */
  go(to = 1, { bpm = this.bpm, set = this.set, pace = 1 } = {}) {
    if (!this.k) {
      this.at = 0;
      // Sideways is as seen from where the camera is now
      const e = this.g.engine.camera.matrixWorld.elements,
        l = Math.hypot(e[0], e[2]) || 1;
      this.right = [e[0] / l, e[2] / l];
    }
    return Object.assign(this, { to, bpm, set, pace });
  }
  stop() {
    this.to = 0;
    return this;
  }
  /** Like time standing still: at once, without a last step. */
  clear() {
    Object.assign(this, { to: 0, k: 0, set: null, pace: 1, wind: 1 });
    this.rings.length = 0;
    this.present();
  }
  /** A stroke on a drum. far: how many metres away it can be felt; from: it is already so far out when it begins. */
  boom(p, k = 1, far = 60, from = 0) {
    if (this.rings.length >= BOOMS) this.rings.shift();
    this.rings.push({ x: p.x, z: p.z, r: from, from, k, far });
    return this;
  }
  /** How hard a ring is when it has come this far. */
  strength(q) {
    return (q.k * smooth(q.far, q.far * 0.6, q.r) * smooth(q.from, q.from + (q.from ? 9 : 1.5), q.r)) / (1 + q.r / 60);
  }
  step(dt) {
    const { g } = this;
    if (!this.to) this.wind = 1;
    this.k = this.to > this.k ? Math.min(this.to, this.k + dt * 0.9) : Math.max(this.to, this.k - dt / REST);
    if (this.k > 0) {
      const was = Math.floor(this.at);
      this.at += dt * this.tempo;
      const c = this.set ? g.audio.clock(this.set) : null;
      if (c) {
        // The feet follow the ears
        const all = (c.loop * this.bpm) / 60,
          e = ((((c.t * this.bpm) / 60 - this.at) % all) + all * 1.5) % all - all / 2;
        this.at += Math.abs(e) > 0.6 ? e : e * Math.min(1, dt * 5);
      }
      if (Math.floor(this.at) !== was) g.hook("beat", Math.floor(this.at));
    } else if (!this.to) this.set = null;
    for (const q of [...this.rings]) {
      const old = q.r;
      q.r += SPEED * dt;
      if (q.r > q.far) this.rings.splice(this.rings.indexOf(q), 1);
      const w = this.strength(q);
      if (w < 0.08 || !g.space.outside) continue;
      for (const b of g.bodies) {
        if (b.space !== g.space.id || b.hidden || !b.actor.shown) continue;
        const d = Math.hypot(b.pos.x - q.x, b.pos.z - q.z);
        if (d < old || d >= q.r) continue;
        b.actor.squash?.kick(-1.5 * w);
        if (w > 0.3 && !b.held && b.grounded !== false && !b.busy) b.hop?.(1.1 + 1.5 * w);
      }
      const p = g.player,
        d = Math.hypot(p.pos.x - q.x, p.pos.z - q.z);
      if (d >= old && d < q.r) g.hero.squash.kick(-1.3 * w), g.hook("boom", w);
      if (Math.abs(d - q.r) < 26) this.crest(q, w);
    }
  }
  /** What lies on the ground jumps when the ring goes under it: petals, straws and sparks, where the child can see them. */
  crest(q, w) {
    const { g } = this,
      p = g.player.pos,
      eye = g.engine.camera.position,
      to = Math.atan2(p.x - q.x, p.z - q.z),
      wide = Math.min(Math.PI, 11 / Math.max(3, q.r));
    for (let i = 0; i < 3; i++) {
      const a = to + (Math.random() - 0.5) * 2 * wide,
        r = q.r - Math.random() * 1.2,
        x = q.x + Math.sin(a) * r,
        z = q.z + Math.cos(a) * r;
      if (Math.hypot(x - p.x, z - p.z) > 22 || Math.hypot(x - eye.x, z - eye.z) < 2.4) continue; // no star right in front of the lens
      const y = g.world.ground.heightAt(x, z),
        sea = g.space.water?.(x, z) ?? -99,
        wet = sea > y;
      g.fx.add({
        x, y: Math.max(y, sea) + 0.1, z,
        vx: Math.sin(a) * 1.1, vy: 2.2 + 2.2 * w * Math.random(), vz: Math.cos(a) * 1.1,
        g: 6.5, drag: 0.6, life: 0.75 + Math.random() * 0.4, size: 0.1 + Math.random() * 0.09,
        tile: wet ? TILE.drop : [TILE.petal, TILE.leaf, TILE.star][i], color: wet ? "#dff4ff" : ["#ffd8ec", "#b8e07a", "#fff0a8"][i],
        add: i === 2 ? 0.7 : 0, spin: (Math.random() - 0.5) * 9, rot: Math.random() * 6.3,
      });
    }
  }
  present() {
    const p = this.g.player.pos,
      [x, z] = this.right ?? [1, 0],
      out = this.g.space.outside;
    G.uBeat.value.set(out ? this.k : 0, this.at % 1024, x, z);
    for (let i = 0; i < BOOMS; i++) {
      const q = this.rings[i];
      if (q && out) G.uBoom.value[i].set(q.x, q.z, q.r, clamp(this.strength(q), 0, 1.4));
      else G.uBoom.value[i].w = 0;
    }
    BEAT.k = this.k;
    BEAT.at = this.at;
    BEAT.x = p.x;
    BEAT.z = p.z;
  }
}
