// The weather. Mostly the sun shines. Now and then it rains, and sometimes it does both at once: then a rainbow stands on
// the land, the puddles catch its colours, and whoever is quick can reach the place where it ends.
import { Vector3 } from "three";
import { G } from "../render/globals.js";
import { Rain, Rainbow } from "../render/rain.js";
import { TILE } from "../render/fx.js";
import { hold, item } from "./items.js";
import { over } from "../core/co.js";
import { clamp, damp, dampAngle, lerp, smooth, TAU } from "../core/math.js";

const rnd = (a, b) => a + Math.random() * (b - a),
  flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SUN = { rain: 0, over: 0, open: 0, bow: 0 },
  RAIN = { rain: 1, over: 1, open: 0, bow: 0 },
  BOTH = { rain: 0.55, over: 0.85, open: 1, bow: 1 },
  LATE = { rain: 0, over: 0.35, open: 1, bow: 1 },
  SNOW = { rain: 0.9, over: 0.5, open: 0.3, bow: 0 };
/** What one can wish for, if one knows a small cloud. */
const WISH = { sol: SUN, regn: RAIN, sne: SNOW, regnbue: BOTH };
const WHITE = 62; // as far as the snow reaches that somebody has wished for
/** What a shower is made of: [how it is, seconds from, to]. */
export const SHOWERS = {
  regn: [[RAIN, 50, 80]],
  begge: [[BOTH, 60, 80], [LATE, 24, 30]],
  skift: [[RAIN, 30, 42], [BOTH, 55, 70], [LATE, 24, 30]],
};
export const SEVEN = ["#ff4d4d", "#ff9a2e", "#ffe14a", "#5fd35f", "#43c5ff", "#5b7cff", "#b06bff"];
const REACH = 40; // the radius of the rainbow

export class Weather {
  constructor(story) {
    const g = (this.game = story.game);
    this.story = story;
    this.view = new Rain(g.world.scene);
    this.bow = new Rainbow(g.world.scene, true);
    this.now = { ...SUN };
    this.want = SUN;
    this.steps = [];
    this.kind = null;
    this.left = rnd(55, 80); // seconds in the open until something happens
    this.wet = 0; // the ground
    this.colours = 0; // of the rainbow, in the puddles
    this.foot = null;
    this.high = this.arch = 0; // the one in the sky, where there is nowhere to stand
    this.loops = {};
    this.at = new Vector3();
    // For whoever wants to look at one kind of weather: ?vejr=sol, regn, begge or skift
    this.only = new URLSearchParams(location.search).get("vejr");
    if (this.only) this.left = 1.5;
  }
  wake() {
    const g = this.game;
    this.awake = true;
    g.props.add(this);
    g.on("land", (force) => this.splash(0.55 + 0.6 * force, true));
    g.on("step", (surface, speed) => this.splash(0.12 + 0.03 * speed, false));
    g.on("space", (now) => now === "shop" && this.indoors());
  }
  /** Somebody has asked for it: "sol", "regn", "sne" or "regnbue". `null`: it may be as it likes again. */
  wish(kind) {
    const g = this.game,
      was = this.wished;
    this.line = null;
    this.wished = kind;
    if (kind) {
      this.steps = [];
      this.want = WISH[kind];
      this.left = 999;
      if (this.foot && kind !== "regnbue") this.gone();
      if (kind === "regnbue" && !this.foot) this.sun(true), (this.line = null);
      // The snow lies down round whoever stands there, unless it is Christmas and there is snow already
      if (kind === "sne" && !this.white && G.uWinter.value.w < 0.05) this.white = { x: g.player.pos.x, z: g.player.pos.z, r: 3, k: 0 };
    } else if (was === "regnbue" && this.foot) (this.want = LATE), (this.left = 14);
    else if (was) (this.want = SUN), (this.left = rnd(45, 80));
  }
  /** Is it raining right now, here? */
  get raining() {
    return this.now.rain * this.shown > 0.3;
  }
  /** A story may hold the sky, and in the dark forest there is no weather. */
  get held() {
    const g = this.game;
    return this.only === "sol" || (!g.did("free_told") && !this.only) || (g.mood.hour ?? null) !== null || g.region === "dark" || !!this.off;
  }
  get cold() {
    return this.game.mood.w.mountain ?? 0;
  }
  next() {
    const g = this.game;
    if (!this.steps.length) {
      if (this.want !== SUN) return this.clear(rnd(120, 200));
      if (this.held || g.cutscene || g.danger > 0.3 || g.player.ride || !g.space?.outside) return void (this.left = 3);
      const n = g.stats.showers ?? 0,
        list = Object.keys(SHOWERS).filter((k) => k !== this.kind);
      // The very first one shows everything that can happen
      this.kind = SHOWERS[this.only] ? this.only : n ? list[Math.floor(Math.random() * list.length)] : "skift";
      this.steps = SHOWERS[this.kind].slice();
      g.stats.showers = n + 1;
    }
    const was = this.want,
      [want, a, b] = this.steps.shift();
    this.want = want;
    this.left = rnd(a, b);
    if (want === RAIN) this.say(rnd(4, 6), g.stats.showers < 2 ? "regn_1" : ["regn_2", "regn_3", "regn_1"][g.stats.showers % 3]);
    if (want === BOTH) this.sun(was === RAIN);
  }
  clear(left = 60) {
    const wet = this.want === RAIN;
    this.want = SUN;
    this.steps.length = 0;
    this.left = left;
    if (wet) this.say(6, "regn_4");
    this.dawn = 5;
  }
  /** Muffin has something to say about it, if nobody else is talking. */
  say(after, id, more = {}) {
    const g = this.game;
    this.line = { t: after, id, more, keep: 9 };
    if (!g.muffin?.on) this.line = null;
  }
  update(dt) {
    const g = this.game,
      out = !!g.space?.outside,
      held = this.held && !this.wished,
      n = this.now,
      sky = g.world.sky,
      q = held || this.wished ? 3 : 1;
    if (held && (this.want !== SUN || this.steps.length)) this.clear(40), (this.line = null);
    if (!held && (out || this.want !== SUN) && (this.left -= dt) <= 0) this.next();
    const w = this.want,
      step = dt * q;
    n.rain += clamp(w.rain - n.rain, -step / 6, step / 7);
    n.over = damp(n.over, w.over, 0.42 * q, dt);
    n.open = damp(n.open, w.open, w.open > n.open ? 0.5 * q : 0.8, dt);
    const drops = n.rain * (1 - (this.frost ?? 0));
    this.wet = damp(this.wet, drops > 0.05 ? 1 : 0, drops > 0.05 ? (this.wished ? 0.35 : 0.05 + 0.05 * n.rain) : 0.022, dt);
    this.snowfall(dt, w === SNOW);
    // Here: not in the dark forest, and on the mountain it falls as snow
    const here = (this.shown = 1 - smooth(0.05, 0.5, g.mood.w.dark ?? 0)),
      cold = Math.max(smooth(0.35, 0.7, this.cold), this.frost),
      scene = g.cutscene ? 0.6 : 1;
    this.scene = damp(this.scene ?? 1, scene, 2, dt);
    sky.over = out ? n.over * here : 0;
    sky.open = n.open;
    g.engine.grey = G.uClouded.value = sky.over * (1 - n.open);
    this.colours = damp(this.colours, this.foot && w.bow ? this.foot.much : 0, 0.7, dt);
    G.uRain.value.set(n.rain * here * this.scene, this.wet * here, cold, this.colours);
    this.view.update(g.engine.camera, g.engine.tier, out && G.uRain.value.x > 0.01);
    this.sounds(out, n.rain * here, cold);
    if (this.high || this.arch > 0) {
      if (held) {
        // The story takes over the sky, and it has a rainbow of its own
        if (this.arch > 0) sky.rainbow = 0;
        this.high = this.arch = 0;
      } else {
        sky.rainbow = this.arch = clamp(this.arch + (this.high && w.bow && n.open > 0.4 ? dt : -dt) / 5);
        if (!w.bow && !this.arch) this.high = 0;
      }
    }
    this.stand(dt, out);
    // While a rainbow stands there the picture shows a little more of the sky; not under a tree, for there it would only show leaves.
    // The same when somebody lies on the lawn who is as tall as a house
    if ((this.look = (this.look ?? 0) - dt) < 0 && out) {
      const p = g.player.pos;
      this.look = 0.4;
      this.under = false;
      g.space.solids.near(p.x, p.z, 5, (s) => (this.under ||= s.noTop && s.r < 1.5 && Math.hypot(s.x - p.x, s.z - p.z) < 5));
    }
    const up = out && this.story.skymor?.towers ? 0.24 : this.foot?.go && w.bow && out && !this.under ? 0.17 : 0;
    g.cam.sky = damp(g.cam.sky ?? 0, up, 0.8, dt);
    this.leaf(dt, out, cold);
    this.thunder(dt, out);
    if (this.dawn && (this.dawn -= dt) < 0) (this.dawn = 0), this.story.place.birds?.after();
    if (this.line) this.talk(dt);
  }
  /** Snow somebody has wished for: it spreads from where they stand, goes with them, and melts. */
  snowfall(dt, on) {
    this.frost = clamp((this.frost ?? 0) + (on ? dt / 1.2 : -dt / 2.5));
    const s = this.white;
    if (!s) return;
    const p = this.game.player.pos,
      d = Math.hypot(p.x - s.x, p.z - s.z) || 1;
    s.k = clamp(s.k + (on ? dt / 2.4 : -dt / 4));
    s.r = on ? Math.min(WHITE, s.r + 13 * dt) : s.r;
    if (d > 22) (s.x += ((p.x - s.x) / d) * (d - 22)), (s.z += ((p.z - s.z) / d) * (d - 22));
    G.uWinter.value.set(s.x, s.z, s.r, s.k);
    if (!on && s.k <= 0) (this.white = null), G.uWinter.value.set(0, 0, 0, 0);
  }
  talk(dt) {
    const g = this.game,
      l = this.line;
    if ((l.t -= dt) > 0) return;
    if (g.space?.outside && !g.talking && !g.cutscene && !g.lineQueue.length && g.muffin.on) {
      this.line = null;
      g.tell(l.id, { actor: g.muffin.actor, mood: "joy", ...l.more });
    } else if ((l.keep -= dt) < 0) this.line = null; // too late now
  }
  sounds(out, rain, cold) {
    const g = this.game,
      set = (id, k) => {
        const had = this.loops[id];
        if (k > 0.01) had ? had.setGain(k) : (this.loops[id] = g.audio.sfx(id, { loop: true, gain: k, vary: 0, wet: 0, bus: g.audio.ambBus }));
        else if (had) had.stop(1.5), (this.loops[id] = null);
      };
    if ((this.ear = (this.ear ?? 0) - 1) > 0) return;
    this.ear = 8;
    set("rain_loop", out ? 0.75 * rain ** 0.7 * (1 - cold) : 0);
    set("rain_roof_loop", out || g.space?.id !== "shop" ? 0 : 0.6 * rain ** 0.7);
  }
  /** Far away, now and then, when it is quite grey. The clouds glow for a moment; nothing flashes. */
  thunder(dt, out) {
    const g = this.game,
      sky = g.world.sky;
    this.glow = Math.max(0, (this.glow ?? 0) - dt * 1.1);
    if (this.glow > 0 || this.lit) sky.lightning = this.lit = Math.sin(this.glow * Math.PI) * 0.3 * (out ? 1 : 0);
    if (this.want !== RAIN || this.now.rain < 0.9 || !out || g.cutscene) return void (this.bang = rnd(9, 22));
    if ((this.bang -= dt) > 0) return;
    this.bang = rnd(28, 50);
    this.glow = 1;
    const first = !this.heard;
    this.heard = true;
    g.sched.run(
      (function* () {
        yield 1.6;
        g.audio.sfx(["thunder_1", "thunder_2"], { gain: 0.7 });
        yield 2.6;
        if (first && g.muffin.on && !g.talking && !g.cutscene) g.tell("regn_7", { actor: g.muffin.actor, mood: "surprised" });
      })(),
    );
  }

  // --- Puddles --------------------------------------------------------------------------------------
  splash(power, both) {
    const g = this.game,
      p = g.player.pos,
      land = g.world.ground;
    if (!g.space?.outside || this.wet < 0.05 || p.y > land.heightAt(p.x, p.z) + 0.25 || land.puddleAt(p.x, p.z) < 0.3) return;
    const y = p.y + 0.03,
      gay = this.colours > 0.4;
    g.audio.sfx(both ? ["puddle_1", "puddle_2", "puddle_3"] : ["step_water_1", "step_water_2", "step_water_3", "step_water_4"], { pos: p, gain: both ? 0.7 + 0.3 * power : 0.3, vary: 0.1 });
    g.fx.splash(p, both ? 0.35 + 0.5 * power : 0.15, y);
    if (!both) return;
    for (let i = 0; i < 14 + 10 * power; i++) {
      const a = (i / (14 + 10 * power)) * TAU + rnd(-0.1, 0.1),
        v = rnd(1.3, 2.1) * (0.7 + 0.5 * power);
      g.fx.add({ x: p.x + Math.cos(a) * 0.18, y, z: p.z + Math.sin(a) * 0.18, vx: Math.cos(a) * v, vy: rnd(2.2, 3.4) * (0.7 + 0.4 * power), vz: Math.sin(a) * v, g: 10, life: 0.8, size: rnd(0.09, 0.17), tile: TILE.drop, color: gay ? SEVEN[i % 7] : "#d9f0ff", add: gay ? 0.15 : 0.3, floor: y });
    }
    g.hero.hopStretch(0.8);
    const n = (g.stats.puddles = (g.stats.puddles ?? 0) + 1);
    if (gay) this.paint(p, power);
    const m = g.muffin;
    if (m?.on && !g.talking && !g.cutscene && !this.line) {
      if (n === 1) this.say(0.5, "pyt_1");
      else if (n === 4 || (n % 9 === 0 && Math.random() < 0.5)) this.say(0.5, "pyt_2");
    }
    if (n === 10 || n === 50 || n === 100) g.ui.toast({ ic: "puddle", text: `${n} vandpytter!`, sub: n === 10 ? "Du er en ægte pytte-hopper" : "Du er helt gennemblødt", seconds: 5 });
  }
  /** The puddles are full of rainbow: jump, and it lands on the drawing. */
  paint(p, power) {
    const g = this.game,
      land = g.world.ground;
    g.audio.sfx("ui_paint", { gain: 0.6 });
    for (let i = 0; i < 5; i++) {
      const a = rnd(0, TAU),
        d = i ? rnd(1.0, 2.2) : 0,
        x = p.x + Math.cos(a) * d,
        z = p.z + Math.sin(a) * d;
      if (land.restoredAt(x, z) < 0.6) land.dab(x, z, i ? rnd(0.9, 1.4) : 1.6 + 0.7 * power);
      g.fx.splat(this.at.set(x, land.heightAt(x, z) + 0.02, z), rnd(0.5, 0.9), g.fx.next());
    }
    g.brushFull = Math.min(1, g.brushFull + 0.08);
  }

  // --- The rainbow ----------------------------------------------------------------------------------
  /** Sun and rain at the same time. */
  sun(again) {
    this.foot = this.find();
    // Nowhere for it to stand: then there is one in the sky, as everywhere else in the world
    this.high = this.foot ? 0 : 1;
    if (this.high) this.say(again ? 6 : 8, "regn_5");
  }
  /** A place in the grass, on the side away from the sun, which one can see and walk to. */
  find() {
    const g = this.game,
      p = g.player.pos,
      land = g.world.ground,
      s = g.world.sky.sunVec,
      away = Math.atan2(-s.x, -s.z);
    let best = null,
      low = 1e9;
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1,
        a = away + side * (0.35 + 0.09 * (i >> 1)),
        d = 26 + ((i * 11) % 27),
        x = p.x + Math.sin(a) * d,
        z = p.z + Math.cos(a) * d,
        h = land.heightAt(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) > 236 || h < Math.max(0.5, land.waterAt(x, z) + 0.3) || land.slopeAt(x, z) > 0.5 || land.regionOf(x, z) === "dark") continue;
      if (flat({ x, z }, { x: 0, z: -4 }) < 13) continue; // not through the roof
      // Can it be seen from here?
      let hid = 0;
      for (let k = 1; k < 8; k++) hid = Math.max(hid, land.heightAt(lerp(p.x, x, k / 8), lerp(p.z, z, k / 8)) - lerp(p.y + 1.6, h + 2.5, k / 8));
      const cost = (i >> 1) * 0.35 + Math.max(0, hid) * 1.6 + land.restoredAt(x, z) * 1.5 + land.slopeAt(x, z) * 3 + (h < p.y - 9 ? 1.5 : 0);
      if (cost >= low) continue;
      const way = g.nav.path(p.x, p.z, x, z, { limit: 9000 });
      if (!way) continue;
      low = cost;
      best = { x, y: h, z, side: -side, yaw: null, from: 0, to: 0, much: 1, t: 0 };
    }
    return best;
  }
  /** It keeps its foot where it is and always goes straight across the picture. */
  stand(dt, out) {
    const f = this.foot,
      g = this.game;
    if (!f) return;
    f.t += dt;
    const c = g.engine.camera.position,
      d = flat(c, f),
      yaw = Math.atan2(f.x - c.x, f.z - c.z) - f.side * (Math.PI / 2) * 0.94;
    f.yaw = f.yaw === null || f.to < 0.02 ? yaw : dampAngle(f.yaw, yaw, 1.3 * smooth(2, 16, d), dt);
    const ready = this.now.open > 0.45 && this.now.rain > 0.1;
    if (f.go || ready) f.go = true;
    if (!f.taken) {
      if (f.go && this.want.bow) f.to = Math.min(1, f.to + dt / 4.2); // the brush goes over the sky
      f.much = damp(f.much, this.want.bow ? 1 : 0, this.want.bow ? 2 : 0.35, dt);
      if (!this.want.bow && f.much < 0.03) return this.gone();
    }
    this.bow.stand(f, REACH, f.yaw, f.from, f.to, out ? f.much : 0);
    if (!out || !f.go) return;
    // Its colours bubble up out of the grass
    if ((f.spark = (f.spark ?? 0) - dt) < 0 && d < 90 && f.much > 0.3) {
      f.spark = 0.07;
      const a = rnd(0, TAU),
        r = Math.sqrt(Math.random()) * 2.6,
        far = 1 + d / 40;
      g.fx.add({ x: f.x + Math.cos(a) * r, y: f.y + 0.1, z: f.z + Math.sin(a) * r, vx: 0, vy: rnd(1, 2.6), vz: 0, sway: 0.5, life: rnd(1.2, 2.2), size: rnd(0.12, 0.26) * far, tile: Math.random() < 0.4 ? TILE.star : TILE.spark, color: SEVEN[Math.floor(Math.random() * 7)], add: 0.6, twinkle: 1 });
    }
    if (!f.told && f.to > 0.12 && this.story.calm() && g.player.grounded) (f.told = true), g.sched.run(this.behold());
    const near = flat(g.player.pos, f);
    if (!f.taken && f.to > 0.5 && near < 3 && Math.abs(g.player.pos.y - f.y) < 3 && !g.cutscene) (f.taken = true), g.sched.run(this.touch());
  }
  gone() {
    this.foot = null;
    this.bow.mesh.visible = false;
  }
  /** The first times the picture leans back until all of it can be seen. */
  *behold() {
    const g = this.game,
      f = this.foot,
      p = g.player.pos,
      n = (g.stats.rainbows = (g.stats.rainbows ?? 0) + 1),
      mid = REACH * (g.cam.portrait ? 0.45 : 0.9), // an upright picture has only room for the half with the end of it
      x = f.x + Math.sin(f.yaw) * mid,
      z = f.z + Math.cos(f.yaw) * mid,
      d = Math.hypot(x - p.x, z - p.z) || 1,
      ux = (x - p.x) / d,
      uz = (z - p.z) / d;
    if (n < 3 && g.region !== "forest" && !g.fast) {
      const up = Math.atan2(REACH, d + 4),
        tall = g.cam.portrait,
        back = tall ? 6.4 : 5.4,
        at = [p.x - ux * back + uz * 0.7, p.y + 0.95, p.z - uz * back - ux * 0.7],
        pitch = up * 0.5 - 0.02;
      yield* g.scene(
        function* () {
          g.hero.lookAt({ x: p.x + ux * 20, y: p.y + 14, z: p.z + uz * 20 });
          g.player.yaw = Math.atan2(ux, uz);
          g.muffin.beside();
          g.cam.cut(at, [at[0] + ux * 20, at[1] + Math.tan(pitch) * 20, at[2] + uz * 20], clamp((up * 180) / Math.PI + 19, 50, 74), 1.1);
          g.sched.run(g.say("regn_5", { actor: g.muffin.actor, mood: "joy" }));
          yield 1.2;
          g.hero.gesture("gasp");
          yield 1.5;
          g.hero.gesture("cheer");
          g.muffin.cheer();
          yield () => !g.talking;
          yield 0.7;
        }.call(this),
      );
      g.cam.toward(f);
    } else g.tell("regn_5", { actor: g.muffin.actor, mood: "joy" });
    yield 2.5;
    if (this.foot === f && !f.taken && (!g.did("bow_first") || n % 3 === 0) && g.space.outside) g.tell("regn_6", { actor: g.muffin.actor, mood: "joy" });
  }
  /** Everybody says it cannot be done. */
  *touch() {
    const g = this.game,
      f = this.foot,
      land = g.world.ground,
      at = new Vector3(f.x, f.y, f.z),
      n = (g.stats.bows = (g.stats.bows ?? 0) + 1);
    g.audio.sfx("color_wave", { gain: 0.9 });
    g.audio.sting("sting_wave", { duck: 0.4 });
    g.hero.gesture("cheer");
    g.stardust(at, 1, 26);
    // All of it comes down into the brush, from the far end, and the colours run out over the land
    const dab = land.dab(f.x, f.z, 2.5);
    let ring = 0;
    yield* over(2.6, (k) => {
      const t = k * 2.6;
      f.to = 1 - smooth(0, 1, k);
      if (land.dabs.includes(dab)) {
        dab[2] = Math.max(dab[2], lerp(2.5, 11, smooth(0, 1, k)));
        land.stamp(dab);
        land.restoreTex.needsUpdate = true;
      }
      const a = t * 9;
      for (let i = 0; i < 2; i++) {
        const b = a + i * Math.PI,
          r = 2.2 * (1 - k) + 0.4;
        g.fx.add({ x: g.player.pos.x + Math.cos(b) * r, y: g.player.pos.y + 0.2 + 1.8 * k, z: g.player.pos.z + Math.sin(b) * r, vx: 0, vy: 0.5, vz: 0, life: 0.9, size: 0.26, tile: TILE.spark, color: SEVEN[Math.floor(t * 20 + i) % 7], add: 0.5 });
      }
      if (t > ring) (ring += 0.32), g.fx.ring(at, SEVEN[Math.floor(ring / 0.32) % 7], 5 + ring * 3, 0.1, 0.9);
    });
    this.gone();
    this.colours = Math.max(this.colours, 0.8);
    g.fx.burst(g.player.pos, 40, { y: 1, tile: [TILE.star, TILE.spark, TILE.dot], colors: SEVEN, size: 0.24, speed: 4.5, add: 0.3, life: 1.6 });
    g.audio.sfx("ui_star");
    g.keep();
    const hat = !g.state.hats.includes("sydvest");
    if (hat) {
      g.state.hats.push("sydvest");
      g.state.look.hat = "sydvest";
      this.story.wearHat("sydvest");
      g.save.write();
    }
    g.mark("bow_first");
    g.ui.toast({ ic: "rainbow", text: n === 1 ? "Enden på regnbuen!" : `Regnbue nummer ${n}`, sub: hat ? "Du har fået en regnhat" : "Penslen er fuld af farver", seconds: 5 });
    if (this.want === BOTH || this.want === LATE) (this.want = LATE), (this.steps.length = 0), (this.left = 8);
    yield 0.6;
    if (g.muffin.on) g.tell("regn_8", { actor: g.muffin.actor, mood: "joy", prio: 1 });
  }

  // --- The others -----------------------------------------------------------------------------------
  /** Muffin does not like to get water in her ears. She has found a leaf. */
  leaf(dt, out, cold) {
    const m = this.game.muffin,
      want = m?.on && out && this.now.rain * this.shown > 0.35 && cold < 0.5 && !m.held && m.up < 0.05;
    this.leafK = damp(this.leafK ?? 0, want ? 1 : 0, want ? 5 : 9, dt);
    if (this.leafK > 0.04 && m?.on) {
      if (!this.blad) {
        this.blad = item("blad");
        this.drop = hold(this.game, this.blad, { joint: "head", actor: m.actor, at: [0, 0.3, 0], rot: [-0.12, 0.5, 0.1] });
      }
      this.blad.children[0].visible = true;
    } else if (this.blad) this.drop(), (this.blad = null);
  }
  /** Mormor has been looking out of the window. */
  indoors() {
    const g = this.game;
    if (this.now.rain < 0.35 || this.asked === g.stats.showers) return;
    this.asked = g.stats.showers;
    g.sched.run(
      (function* () {
        yield 1.4;
        yield () => !g.cutscene && !g.talking;
        if (g.space.id === "shop") g.tell("mor_regn", { prio: 1 });
      })(),
    );
  }
}
