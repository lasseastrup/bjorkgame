// Tired eyes. When Gab has yawned, two lids sink over the picture, and everything behind them gets soft. Whoever jumps is wide awake
// again, for a while. They are drawn in the last pass over the picture (src/render/post.js).
import { clamp, damp, smooth } from "../core/math.js";

export class Lids {
  k = 0; // how far shut they are: 0 open, 1 shut
  to = null; // held here by a scene; null: they do what they like
  tired = 0; // how fast they sink by themselves: the whole way in 1 / tired seconds
  rate = 7;
  pop = 0; // just opened: wider than wide
  stars = 0;
  constructor(game) {
    this.game = game;
  }
  /** Are they shut? */
  get shut() {
    return this.k > 0.985;
  }
  /** One more yawn. */
  sink(much = 0.3) {
    this.k = clamp(this.k + much);
  }
  /** Eyes open! */
  open(much = 1) {
    if (this.k > 0.2) this.pop = 1;
    this.lift = Math.max(this.lift ?? 0, clamp(much));
  }
  /** A scene holds them where it wants them; `null` lets go. */
  hold(k, rate = 7) {
    this.to = k;
    this.rate = rate;
    return this;
  }
  clear() {
    this.k = this.tired = this.pop = this.lift = this.stars = 0;
    this.to = null;
  }
  step(dt) {
    if (this.to !== null) return void (this.k = Math.abs(this.k - this.to) < 0.004 ? this.to : damp(this.k, this.to, this.rate, dt));
    if (this.lift > 0) {
      const d = Math.min(this.lift, dt * 4.5);
      this.lift -= d;
      this.k = Math.max(0, this.k - d);
      return;
    }
    // Lids are heavy: they sink, start up a little, and sink again
    if (this.tired > 0) this.k = clamp(this.k + dt * this.tired * (0.7 + 0.6 * Math.sin(this.game.time * 1.7)));
  }
  present(dt) {
    const u = this.game.engine.post.u.uLids.value,
      g = this.game;
    this.pop = Math.max(0, this.pop - dt * 3);
    // The slow blinking of somebody who is not at all tired
    const t = g.time,
      heavy = this.tired > 0 || this.k > 0.15 ? 0.05 * smooth(0.1, 0.5, this.k) * Math.sin(t * 2.3) : 0,
      k = clamp(this.k + (this.k < 0.97 ? heavy : 0));
    u.x = k < 0.004 ? 0 : k;
    u.y = smooth(0.12, 0.85, k) * 0.9;
    u.z = damp(u.z, Math.max(this.stars, smooth(0.8, 1, k)), 4, dt);
  }
}
