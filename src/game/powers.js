// The monster whistle. Every monster from the hunts can do one thing nobody else can, and whoever has the whistle can ask
// for it. One monster: a press of the button is enough. Several: their faces come up, and one is chosen.
import { TILE } from "../render/fx.js";
import { beat, clamp, damp, v3 } from "../story/kit.js";
import { HUNTS } from "../story/hunts/index.js";

const WAIT = 1.2; // seconds before the whistle can be blown again

export class Powers {
  constructor(story) {
    this.story = story;
    this.g = story.game;
    this.on = null; // { id, t, T, stop }
    this.rest = 0;
    this.showing = 0;
    this.veil = 0;
  }
  /** Those who come when one whistles. */
  get list() {
    return HUNTS.filter((H) => H.power && this.g.did(`h_${H.id}`));
  }
  get ready() {
    const g = this.g,
      p = g.player;
    return this.list.length > 0 && !this.story.locked && !g.cutscene && !p.ride && !p.locked && (g.space.outside || g.space.id === "hq" || g.space.id === "house" || g.space.id === "shop");
  }
  /** How much is left of it, 1 .. 0. */
  get left() {
    return this.on ? clamp(1 - this.on.t / this.on.T) : 0;
  }
  /** The button at the side. */
  call() {
    const g = this.g;
    if (this.on) return this.stop();
    if (!this.ready || this.rest > 0 || this.busy) return;
    const l = this.list;
    if (l.length === 1) return this.use(l[0].id);
    g.ui.powers(l.map((H) => ({ id: H.id, img: H.id, text: H.name })), (id) => this.use(id));
  }
  /** Somebody has just moved in: the button is new, and it wants to be tried. */
  offer(id) {
    const g = this.g;
    if (g.fast) return;
    this.fresh = id;
    g.sched.run(function* () {
      yield 1.2;
      g.ui.hint("power");
      let t = 0;
      yield (dt) => this.on || (t += dt) > 14;
      g.ui.hint(null);
      this.fresh = null;
    }.call(this));
  }
  use(id) {
    const H = HUNTS.find((q) => q.id === id);
    if (!H?.power || this.busy || this.on) return;
    this.busy = this.g.sched.run(this.blow(H)).onEnd(() => (this.busy = null));
  }
  /** Blow, somebody jumps out of a cloud, says what they always say, and does what only they can do. */
  *blow(H) {
    const g = this.g,
      p = g.player,
      hq = this.story.hq,
      b = hq.monsters[H.id],
      a = b.actor,
      first = !g.did(`pw_${H.id}`),
      wide = p.stillT > 0.2;
    g.ui.hint(null);
    g.hero.gesture("whistle");
    g.audio.sfx("whistle", { pos: p.pos, gain: 0.9 });
    g.fx.emote(g.hero, TILE.note, { color: "#ffe27a", y: 1.0 });
    yield 0.45;
    const yaw = p.yaw + (wide ? 0.75 : 0.5),
      d = 1.05 + (a.radius ?? 0.3),
      x = p.pos.x + Math.sin(yaw) * d,
      z = p.pos.z + Math.cos(yaw) * d,
      home = b.space === "hq" && g.space.id === "hq";
    if (!home) {
      b.stop();
      b.brain = null;
      b.held = false;
      b.solid = false;
      b.hidden = false;
      b.place(x, z, yaw + Math.PI, g.space.outside ? null : p.pos.y, g.space.id);
      if (g.space.outside && g.space.water(x, z) > b.pos.y) b.pos.y = g.space.water(x, z);
      b.wasNear = undefined;
      a.shown = true;
      a.scaleNow = H.power.size ?? 1;
      a.lookAt(() => p.pos);
      a.feel("joy");
      b.hop(4);
    }
    const air = new Set(g.fx.list);
    g.fx.puff(b.pos, { n: 14, size: 0.5, color: H.colour, y: 0.4 });
    g.fx.burst(b.pos, 16, { y: 0.4, tile: [TILE.star, TILE.spark], color: H.colour, size: 0.18, speed: 2.4 });
    for (const q of g.fx.list) if (!air.has(q)) q.free = true; // its own puff must not hang there when it stops the time
    g.audio.sfx(["bubble_pop_1", "bubble_pop_2"], { pos: b.pos, gain: 0.8 });
    a.gesture("point");
    g.mark(`pw_${H.id}`);
    g.stats.whistles = (g.stats.whistles ?? 0) + 1;
    const line = first || Math.random() < 0.34 ? H.power.line : null;
    if (line && !g.talking) g.tell(line, { prio: 2, actor: a });
    yield beat(g, 0.55);
    const stop = H.effect(g, a, this);
    this.on = { id: H.id, H, t: 0, T: H.power.time, stop, step: stop?.step };
    yield beat(g, line ? 1.6 : 0.8);
    if (!home && b.space !== "none" && !H.power.stays) {
      a.gesture("wave");
      yield beat(g, 0.5);
      g.fx.puff(b.pos, { n: 10, size: 0.45, color: H.colour, y: 0.4 });
      g.audio.sfx("bubble_pop_3", { pos: b.pos, gain: 0.5 });
      hq.away(b);
      if (g.space.id === "hq") hq.nestle(H.id);
    }
  }
  stop() {
    const o = this.on;
    if (!o) return;
    this.on = null;
    this.rest = WAIT;
    o.stop?.();
    this.g.audio.sfx("bubble_pop_2", { pos: this.g.player.pos, gain: 0.7, rate: 0.8 });
  }
  step(dt) {
    this.rest = Math.max(0, this.rest - dt);
    const o = this.on;
    if (!o) return;
    const g = this.g;
    if (g.cutscene || this.story.locked || (o.H.power.outside && !g.space.outside)) return this.stop();
    o.t += dt;
    o.step?.(dt, o);
    const left = Math.ceil(o.T - o.t);
    if (left <= 3 && left !== o.warned && o.t < o.T) (o.warned = left), g.audio.sfx(left % 2 ? "clock_tick" : "clock_tock", { gain: 0.8 });
    if (o.t >= o.T) this.stop();
  }
  present(dt) {
    // What cannot be seen fades from the hood down to the boots, and comes back the same way
    const g = this.g,
      p = g.player,
      to = p.unseen ? 1 : 0;
    if (this.veil === to) return;
    this.veil = Math.abs(this.veil - to) < 0.004 ? to : damp(this.veil, to, 5, dt);
    const u = g.hero.puppet.u.uUnseen;
    if (u) u.value = this.veil;
  }
}
export { v3 };
