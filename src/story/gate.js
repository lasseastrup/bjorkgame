// The garden gate. It opens away from whoever stands there, stays open, and shuts with a click behind you.
// (One can still jump over it. But who would, when it has a heart on it?)
import { beat, clamp, ease, flat, lerp, v3, TILE } from "./kit.js";

const REACH = 1.25, // how far the gate sweeps when it swings
  LEAF = { x: 0.98, y: 0.62, z: 0 }; // where one takes hold of it, seen from its hinge

export class Gate {
  constructor(story) {
    const g = (this.game = story.game),
      prop = (this.prop = story.place.at.gate_small);
    this.side = 0; // 0 shut, 1 open towards the sea, -1 open towards the house
    if (!prop) return;
    const q = prop.root.position;
    this.at = v3(q.x, q.y, q.z);
    g.act({ space: "island", pos: this.at, r: 2.4, prio: -0.3, h: 1.5, icon: "gate", label: "Åbn", when: () => !this.crossing, run: () => this.use() });
    this.action = g.actions.at(-1);
  }
  get open() {
    return this.side !== 0;
  }
  /** Which side of the fence somebody is on: 1 out, -1 in. */
  out(p) {
    return p.z > this.at.z ? 1 : -1;
  }
  use() {
    const g = this.game;
    g.sched.run(this.touch(this.open ? 0 : -this.out(g.player.pos)));
  }
  /** Open to one side (1 out, -1 in) or shut (0). */
  swing(side) {
    const g = this.game,
      a = this.action;
    if (this.side === side) return;
    this.side = this.prop.open = side;
    a.icon = side ? "gateShut" : "gate";
    a.label = side ? "Luk" : "Åbn";
    g.audio.sfx(side ? "gate_open" : "gate_shut", { pos: this.at, gain: 0.9, vary: 0.04 });
    // Muffin and the crumbs find the way through it
    g.sched.run(
      function* () {
        yield 0.7;
        g.nav.refresh(this.at.x, this.at.z, 2);
      }.call(this),
    );
  }
  /** A hand on the gate, and out of its way. */
  *touch(side) {
    const g = this.game,
      p = g.player,
      out = this.out(p.pos),
      leaf = this.prop.j.gate,
      hold = v3(0, 0, 0),
      room = side === 0 && this.side === out ? REACH + 0.15 : 0.6, // it comes towards you: a step back
      gap = Math.abs(p.pos.z - this.at.z);
    if (g.fast) return this.swing(side);
    g.stats.gate = (g.stats.gate ?? 0) + 1;
    if (gap < room && Math.abs(p.pos.x - this.at.x) < 1.3) p.walkTo(this.at.x + clamp(p.pos.x - this.at.x, -0.4, 0.45), this.at.z + out * (room + 0.12), { speed: 2.4, near: 0.12, face: out > 0 ? Math.PI : 0 });
    else p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z);
    g.hero.hand("R", () => leaf.localToWorld(hold.set(LEAF.x, LEAF.y, LEAF.z)));
    try {
      yield 0.14;
      this.swing(side);
      if (side) g.hero.feel("happy");
      yield side ? 0.45 : 0.6;
    } finally {
      g.hero.hand("R", null);
    }
    if (side === 0) {
      yield 0.12;
      g.cam.shake(0.05);
      g.fx.burst(this.at, 5, { y: 0.75, tile: TILE.heart, color: "#ff8fa0", size: 0.13, speed: 0.7, add: 0.3 });
      yield* this.leap();
    }
  }
  /** Somebody small was still on the other side: up on the gate, a look round, and down again. */
  *leap() {
    const g = this.game,
      m = g.muffin,
      p = g.player.pos;
    if (!m.on || m.space !== "island" || m.mode !== "follow" || m.up > 0 || this.out(m.pos) === this.out(p) || flat(m.pos, this.at) > 5 || this.open) return;
    this.crossing = true;
    const top = v3(this.at.x + 0.12, this.at.y + 0.98, this.at.z),
      a = m.actor,
      from = m.pos.clone(),
      to = v3(this.at.x + 0.35, 0, this.at.z + this.out(p) * 0.95);
    to.y = g.space.floor(to.x, to.z, this.at.y + 0.5);
    const arc = function* (b, seconds, height) {
      const c = m.pos.clone();
      let t = 0;
      a.hopStretch?.(1.2);
      yield (dt) => {
        t = Math.min(1, t + dt / seconds);
        m.pos.set(lerp(c.x, b.x, t), lerp(c.y, b.y, t) + Math.sin(Math.PI * t) * height, lerp(c.z, b.z, t));
        return t >= 1 || m.mode !== "follow";
      };
    };
    void from;
    m.stop();
    m.held = true;
    try {
      a.yaw = Math.atan2(top.x - m.pos.x, top.z - m.pos.z);
      yield* arc(top, 0.42, 0.55);
      if (m.mode !== "follow") return;
      a.land?.(0.6);
      g.audio.sfx("muffin_chirp_2", { pos: m.pos, gain: 0.7 });
      a.facePoint?.(p);
      a.gesture?.("cheer");
      yield beat(g, 0.55);
      yield* arc(to, 0.4, 0.4);
      a.land?.(0.8);
      g.audio.sfx("land_soft_2", { pos: m.pos, gain: 0.3 });
    } finally {
      if (m.mode === "follow") m.held = false;
      m.grounded = true;
      m.vel.set(0, 0, 0);
      this.crossing = false;
    }
  }
}
export { ease };
