// The art direction of every place: which hour it is there, how the air is, what is playing.
// Walking from one region to another slowly turns the light.
import { Color } from "three";
import { damp, smooth } from "../core/math.js";
import { REGIONS } from "../world/map.js";

export const LIGHT = {
  hill: { hour: 9.6 },
  forest: { hour: 11.2, shade: [2.6, 1.62, 0.78], bounce: [1.6, 1.6, 1.1] }, // green light under the leaves
  meadow: { hour: 16.7, shade: [1.8, 1.3, 0.85], bounce: [1.5, 1.35, 1.0] },
  beach: { hour: 14.6 },
  bog: { hour: 18.9 },
  mountain: { hour: 12.6 },
  dark: { hour: 22.6 },
};
const AMB = { hill: "amb_hill", forest: "amb_forest", meadow: "amb_meadow", beach: "amb_beach", bog: "amb_bog", mountain: "amb_mountain", dark: "amb_dark" };
const SOLO = { forest: "solo_forest", meadow: "solo_meadow", beach: "solo_beach", bog: "solo_bog", mountain: "solo_mountain", dark: "solo_dark" };

export class Mood {
  constructor(game) {
    this.game = game;
    this.hour = null; // a story can hold the clock: number, or null for the region's own light
    this.rate = 0.35;
    this.tune = null; // a story can hold the music: { set, gains }
    this.w = Object.fromEntries(Object.keys(REGIONS).map((r) => [r, 0]));
    this.colourNow = 0;
    this.alert = 0;
    this.t = 0;
  }
  region(x, z) {
    return this.game.world.ground.regionOf(x, z);
  }
  /** How much each region is "here", soft at the borders. */
  weigh(dt) {
    const p = this.game.player.pos,
      here = this.region(p.x, p.z);
    for (const r in this.w) this.w[r] = damp(this.w[r], r === here ? 1 : 0, 0.8, dt);
    if (here !== this.game.region) {
      this.hereT = (this.hereT ?? 0) + dt;
      if (this.hereT > 0.8 || !this.game.region) {
        const old = this.game.region;
        this.game.region = here;
        this.hereT = 0;
        this.game.hook("region", here, old);
      }
    } else this.hereT = 0;
    return here;
  }
  update(dt) {
    const g = this.game,
      sky = g.world.sky,
      out = g.space.outside;
    if (out) this.weigh(dt);
    // Light
    const want = this.hour ?? (out ? (LIGHT[g.region]?.hour ?? 10) : sky.hour);
    if (this.snapLight) {
      sky.setHour(want);
      this.snapLight = false;
    } else sky.moveTo(want, dt, this.rate);
    sky.shade ??= new Color();
    sky.bounce ??= new Color();
    for (const [into, key] of [[sky.shade, "shade"], [sky.bounce, "bounce"]]) {
      into.setRGB(1, 1, 1);
      if (out)
        for (const r in LIGHT) {
          const c = LIGHT[r][key],
            w = this.w[r] ?? 0;
          if (c && w > 0) into.setRGB(into.r + (c[0] - 1) * w, into.g + (c[1] - 1) * w, into.b + (c[2] - 1) * w);
        }
    }
    // High sun gives full colours. Under the leaves the shade is deep enough already, and lamplight is left alone.
    g.engine.post.u.uDeep.value = out ? sky.depth * (1 - 0.65 * (this.w.forest ?? 0)) : 0;
    // Music
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.12;
    const p = g.player.pos;
    this.colourNow = damp(this.colourNow, out ? g.world.ground.restoredAt(p.x, p.z) : 1, 1.2, 0.12);
    this.alert = damp(this.alert, g.danger ?? 0, (g.danger ?? 0) > this.alert ? 5 : 0.9, 0.12);
    if (this.tune) g.audio.music(this.tune.set, this.tune.gains ?? null, { fade: this.tune.fade ?? 1.4 });
    else if (g.space.id === "shop") g.audio.music("hub");
    else if (g.space.id === "house") g.audio.music(g.story.house?.night ? "night" : "hub");
    else if (g.space.id === "cellar") {
      const gains = { cellar_base: 0.9, cellar_muffin: 0.8 };
      for (const f of ["boble", "mos", "sol", "fnug", "prut", "horn"]) gains[`cellar_${f}`] = g.state.friends[f] ? 0.85 : 0;
      g.audio.music("cellar", gains);
    } else {
      const c = smooth(0.1, 0.9, this.colourNow),
        calm = 1 - this.alert * 0.92,
        gains = { explore_pencil: (1 - c) * 0.85 * calm, explore_color: c * 0.85 * calm };
      for (const r in SOLO) gains[SOLO[r]] = this.w[r] * 0.75 * calm;
      if (this.alert > 0.02) gains.drone = this.alert;
      g.audio.music("explore", gains, { fade: 1.2 });
    }
    // The sound of the place
    const amb = {};
    if (out) {
      // It is quiet in a drawing: wind over paper. Everything else comes back with the colours.
      const c = smooth(0.1, 0.9, this.colourNow);
      for (const r in AMB) if (this.w[r] > 0.02) amb[AMB[r]] = this.w[r] * 0.7 * (0.22 + 0.78 * c);
      amb.amb_mountain = Math.max(amb.amb_mountain ?? 0, 0.24 * (1 - c));
      if (g.player.ride) amb.amb_high = 0.9;
    } else if (g.space.id === "cellar") amb.amb_cellar = 0.8;
    else if (g.space.id === "grey") amb.amb_grey = 0.8;
    else if (g.space.id === "house") (amb.amb_hill = g.story.house?.night ? 0.05 : 0.16), (amb.cricket_loop = g.story.house?.night ? 0.12 : 0);
    g.audio.ambience(this.quietAmb || g.flow.now < 0.1 ? {} : amb);
  }
}
