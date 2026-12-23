// What the island sounds like close by: the stream where it runs, the mill, the hives, the flag in the wind,
// crickets when the sun is low, and, far out over the sea, the factory. (The birds have a module of their own.)
import { G } from "../render/globals.js";
import { smooth } from "../core/math.js";
import { PLACES as P, STREAM, OUTLET } from "../world/map.js";
import { FALL, BROOK } from "../world/gorge.js";

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Nature {
  constructor(game, place) {
    this.game = game;
    this.place = place;
    this.t = 0;
    this.on = new Map();
    const water = { x: 0, y: 0, z: 0 },
      sea = { x: 0, y: 0, z: 0 },
      sky = () => game.world.sky.hour,
      alive = (q) => smooth(0.2, 0.8, game.world.ground.restoredAt(q.x, q.z)),
      green = () => 1 - game.world.ground.winterAt(game.player.pos.x, game.player.pos.z);
    const height = (o) => (o.y ??= game.world.ground.heightAt(o.x, o.z) + (o.up ?? 0)),
      still = (x, z, up) => {
        const o = { x, z, up };
        return () => (height(o), o);
      };
    /** at() → where it is now, gain() → how loud right there, reach in metres. */
    this.list = [
      { id: "stream_loop", reach: 6, at: () => this.nearest(water), gain: () => 0.55 },
      { id: "waterfall_loop", reach: 17, at: still(FALL.x, FALL.land, 1), gain: () => 0.85 },
      { id: "windmill_loop", reach: 11, at: still(P.windmill.x, P.windmill.z, 6), gain: () => 0.7 * (place.at.windmill?.speedNow ?? 0.5) ** 0.5 },
      { id: "bee_loop", reach: 3.4, at: still(120, 99, 1), gain: () => 0.34 * alive(P.field) * (1 - G.uNight.value) },
      { id: "flag_loop", reach: 5, at: still(12, -4.4, 5.5), gain: () => 0.42 },
      { id: "cricket_loop", reach: 60, at: () => game.player.pos, gain: () => 0.2 * smooth(15.9, 19, sky()) * smooth(24, 22.4, sky()) * alive(game.player.pos) * green() * (game.player.ride ? 0 : 1) },
      // Krrr - dunk - tsss. Always from that side, until the day it stops.
      { id: "factory_loop", reach: 30, at: () => this.toward(P.factory, 16, sea), gain: () => (game.did("sneeze") ? 0 : 0.3 * smooth(330, 225, flat(P.factory, game.player.pos))) },
    ];
    game.props.add(this);
  }
  /** The point of the stream that is nearest to the listener. */
  nearest(out) {
    const L = this.game.audio.listener ?? this.game.player.pos;
    let best = 1e9;
    for (const line of [STREAM, OUTLET, BROOK])
      for (const p of line) {
        const d = (p[0] - L.x) ** 2 + (p[1] - L.z) ** 2;
        if (d < best) (best = d), (out.x = p[0]), (out.y = p[2]), (out.z = p[1]);
      }
    return out;
  }
  toward(q, d, out) {
    const p = this.game.player.pos,
      l = flat(q, p) || 1;
    out.x = p.x + ((q.x - p.x) / l) * d;
    out.y = p.y;
    out.z = p.z + ((q.z - p.z) / l) * d;
    return out;
  }
  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.12;
    const g = this.game,
      here = g.space?.outside,
      L = g.audio.listener;
    for (const s of this.list) {
      const at = here ? s.at() : null,
        k = at ? s.gain() : 0,
        d = at && L ? Math.hypot(at.x - L.x, at.z - L.z) : 1e9,
        had = this.on.get(s.id);
      if (k > 0.01 && d < s.reach * 2.3) {
        if (had) had.setGain(k);
        else this.on.set(s.id, g.audio.sfx(s.id, { loop: true, pos: at, reach: s.reach, gain: k, vary: 0, wet: 0.4, bus: g.audio.ambBus }));
      } else if (had) {
        had.stop(1);
        this.on.delete(s.id);
      }
    }
  }
}
