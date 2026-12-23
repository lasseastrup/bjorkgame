// When nothing gets any closer for a while, Muffin works out what to do: runs over to the right
// place, hops up and down on the spot and calls. A nudge, never a nag: playing about is fine too.
import { TILE } from "../render/fx.js";

export class Help {
  constructor(game) {
    this.g = game;
    this.at = null; // where Muffin is showing the way just now: { x, z }
    this.q = null; // what the child is looking for
    this.reset(null);
    this.rest = 0;
  }
  reset(q) {
    this.q = q && { x: q.x, z: q.z };
    this.best = Infinity;
    this.t = 0;
    this.at = null;
  }
  /** The next thing to do, as a place in the room we are in. */
  target() {
    const g = this.g,
      w = g.want;
    if (!w || w.fly || w.flyTo) return null;
    const space = w.space ?? g.space.id;
    if (space !== g.space.id) return g.story?.home?.way?.(space) ?? null;
    return (typeof w.pos === "function" ? w.pos() : w.pos) ?? null;
  }
  update(dt) {
    const g = this.g,
      p = g.player,
      m = g.muffin;
    this.rest -= dt;
    if (g.cutscene || g.fast || !p.free || p.ride || (m.on && m.mode !== "follow") || g.booTarget) return this.reset(this.q);
    const q = this.target();
    if (!q) return this.reset(null);
    if (!this.q || Math.hypot(q.x - this.q.x, q.z - this.q.z) > 2 || this.space !== g.space) this.reset(q);
    this.space = g.space;
    const out = g.space.outside,
      d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z),
      close = !out || d < 15,
      left = close || !Number.isFinite(g.crumbs.left) ? d : g.crumbs.left;
    if (left < this.best - (out ? 4 : 1.5)) {
      this.best = left;
      if (!this.at) this.t = 0; // on the way: no need of help
    }
    this.t += dt;
    if (this.at) this.show(q, d, close);
    else if (this.rest < 0 && !g.talking && this.t > (out ? (close ? 20 : 42) : 17)) {
      if (!m.on) return this.twinkle(q);
      this.at = { x: m.pos.x, z: m.pos.z };
      this.t = 0;
      this.told = false;
      this.hopT = 0;
      m.hop(4);
      g.tell(close ? "help_1" : "muf_5");
    }
  }
  /** Before we have met Muffin: it is said once more, and the thing itself twinkles. */
  twinkle(q) {
    const g = this.g,
      at = { x: q.x, y: q.y ?? g.player.pos.y, z: q.z };
    this.t = 4;
    if (g.goalLine) g.tell(g.goalLine);
    g.fx.ring(at, "#ffe27a", 1.3, 0.25, 0.9);
    g.fx.burst(at, 14, { y: 0.3, tile: [TILE.spark, TILE.star], color: "#ffe27a", size: 0.16, speed: 1.6, g: 1, life: 1.1 });
    g.audio.sfx("stardust_3", { gain: 0.5 });
  }
  show(q, d, close) {
    const g = this.g,
      p = g.player,
      m = g.muffin;
    if (this.t < (close ? 1.5 : 0.4)) return;
    if (close) {
      // On the side where the child can see it
      const l = Math.max(d, 0.01),
        k = Math.min(0.85, l * 0.5);
      this.at.x = q.x + ((p.pos.x - q.x) / l) * k;
      this.at.z = q.z + ((p.pos.z - q.z) / l) * k;
    } else if (m.dist(p.pos) < 2.6) {
      const w = g.crumbs.heading(p.pos, 6);
      if (w) {
        this.at.x = p.pos.x + w.x;
        this.at.z = p.pos.z + w.z;
      }
    }
    if (m.dist(this.at) < 0.9 && g.time > this.hopT) {
      this.hopT = g.time + 0.85;
      m.hop(4.4);
      g.fx.emote(m.actor, close ? TILE.bang : TILE.paw, { color: "#ffd84d", y: 0.95 });
      if (!this.told) {
        this.told = true;
        if (close) g.tell("help_2");
      }
    }
    if ((close && d < 1.9) || this.t > (close ? 11 : 16)) {
      this.at = null;
      this.t = 0;
      this.rest = 14;
    }
  }
}
