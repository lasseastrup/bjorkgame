// The front page: the living drawing, and the first surprise. You can touch it.
// Whoever has become a friend stands in the picture, looks at your finger and answers a poke.
import { Bubble, TILE, V, clamp, damp, flat, lerp, yawTo } from "./kit.js";
import { LOOK } from "../actors/cast.js";
import { HATS, hatIcon } from "../content/hats.js";
import { CAPES, capeIcon } from "../content/capes.js";

// Where the photographer stands: angle round the hill, distance from the middle, height over the
// lawn. The group always stands just above the buttons. `aside`: the middle of the picture lies so
// many metres to the right of the house. The lens opens until the house can be seen from the door to
// the smoke: held upright below the name of the game, otherwise beside it.
const A = 0.5,
  VIEW = { wide: { R: 26, up: 1.6, aside: 2.1 }, tall: { R: 26, up: 4.4, aside: 1.2 } };
// Everybody's place: metres to the right of the middle, metres from the camera
const STAND = {
  wide: { hero: [-0.5, 8.1], muffin: [0.36, 7.8], mos: [-1.55, 8.4], prut: [1.45, 8.3], sol: [-2.45, 7.9], boble: [2.5, 8.1], fnug: [-5.0, 11.4], horn: [7.15, 11.4] },
  tall: { hero: [-0.5, 11.0], muffin: [0.42, 10.7], mos: [-1.4, 11.4], prut: [1.25, 11.2], sol: [-0.95, 10.1], boble: [2.2, 10.9], fnug: [-1.9, 13.6], horn: [2.0, 13.2] },
};
// ... and those who live in the wall of the headquarters, once they have been caught. Whoever has a third number floats so
// high over the grass in a soap bubble; the cloud needs none.
const WALL = {
  wide: { nogen: [-3.5, 7.7], bette: [-1.0, 7.1], tik: [0.98, 7.2], magne: [4.1, 9.7], hulda: [-4.7, 7.9], ogsaa: [3.05, 7.3], tot: [3.15, 9.4, 3.1], bum: [4.1, 7.9], gab: [5.5, 8.7] },
  tall: { nogen: [0.3, 13], bette: [-0.1, 9.7], tik: [0.75, 9.8], magne: [-1.8, 12, 4.3], hulda: [2.7, 11.5, 6.6], ogsaa: [1.5, 10], tot: [-1.55, 11, 5.8], bum: [2.35, 9.9], gab: [-1.56, 10.1] },
};
const POKE = {
  hero: { do: ["wave", "cheer", "laugh"] },
  muffin: { sfx: ["muffin_chirp_1", "muffin_chirp_2", "muffin_chirp_3", "muffin_chirp_5"], up: 0.5, tile: TILE.heart, color: "#ff8fc4" },
  mos: { sfx: ["mos_giggle_1", "mos_giggle_2", "mos_giggle_3", "mos_giggle_4"], up: 0.25, tile: TILE.leaf, color: "#8fc65a" },
  sol: { sfx: ["sol_dash_1", "sol_dash_2"], up: 1.1, spin: 1, tile: TILE.star, color: "#ffd23c" },
  boble: { sfx: ["boble_blub_1", "boble_blub_2", "boble_blub_3", "boble_blub_4"], up: 0.5, tile: TILE.bubble, color: "#a8ecf0" },
  prut: { sfx: ["prut_1", "prut_2", "prut_3", "prut_4", "prut_5", "prut_6"], up: 0.9, do: ["bow"], tile: TILE.puff, color: "#ffb36b" },
  fnug: { sfx: ["fnug_sniff"], up: 0.2, do: ["hug", "wave"], tile: TILE.flake, color: "#eef6ff" },
  horn: { sfx: ["cat_meow_2"], rate: 0.5, up: 0.3, tile: TILE.star, color: "#b88cf5" },
  // Each of these does a little of what nobody else can
  nogen: { sfx: ["mos_giggle_1", "mos_giggle_3"], rate: 1.5, up: 0.2, tile: TILE.puff, color: "#bdf0e2", act: (T, m) => m.a.vanish(true, false) && (m.back = 1.5) },
  bette: { sfx: ["stardust_6"], up: 0.3, do: ["crown", "command"], tile: TILE.star, color: "#ff5c9a", act: (T, m) => (m.grow = 1) },
  tik: { sfx: ["clock_tick"], up: 0.35, do: ["listen", "cheer"], tile: TILE.star, color: "#ffd35c" },
  magne: { sfx: ["clatter"], up: 0.25, do: ["clank"], tile: TILE.spark, color: "#ff8a6b" },
  hulda: { sfx: ["hole_pop"], up: 0.3, do: ["specs", "wave"], tile: TILE.star, color: "#ffe066" },
  ogsaa: { sfx: ["shift_1", "shift_2", "shift_3"], up: 0.5, spin: 1, do: ["ears"], tile: TILE.star, color: "#c99bff" },
  tot: { sfx: ["skypuf"], up: 0.3, do: ["kick"], tile: TILE.drop, color: "#9fd8ff", act: (T, m) => (m.rain = 1.6) },
  bum: { sfx: ["bum_1", "bum_2"], up: 0.2, do: ["tummy"], tile: TILE.spark, color: "#6fe0cf", act: (T, m) => T.others(m, (n, d) => ((n.t = -0.07 * d), (n.up = 0.4), (n.spin = 0))) },
  gab: { sfx: ["gaab_2"], up: 0.05, do: ["stretch"], tile: TILE.star, color: "#8fa4ff", act: (T, m) => T.others(m, (n, d) => (n.a.feel("sleepy"), (n.glad = 1.4 + 0.25 * d))) },
};

export class Title {
  constructor(story) {
    this.story = story;
    this.game = story.game;
  }
  /** Show the front page. */
  open() {
    const g = this.game,
      p = g.player,
      post = g.engine.post,
      has = g.save.exists;
    this.on = true;
    g.titleOn = true;
    g.setSpace("island");
    this.free = p.lock();
    g.cutscene++;
    g.hero.shown = true;
    g.muffin.on = !!g.state.friends.muffin;
    g.circleOff = !has;
    g.circle = 0;
    // Whoever has a story already finds the island at the same time of day as at home
    const h = new Date().getHours();
    this.hour = !has ? 9.9 : h >= 20 || h < 6 ? 22.3 : h >= 16 ? 18.4 : 9.9;
    g.mood.hour = this.hour;
    g.mood.snapLight = true;
    g.mood.tune = { set: "title" };
    post.paintOn = true;
    post.paintFade = 0.045;
    post.clearPaint();
    post.u.uInk.value = 1.3;
    this.t = 0;
    this.strokes = 0;
    this.finger = new V();
    this.eyes = 0; // how much there is to look at
    g.cam.handheld = 0.6;
    g.cam.faces = true;
    this.stage();
    this.look();
    this.prop = g.prop({ update: (dt) => this.update(dt) });
    const cv = g.engine.canvas;
    this.move = (e) => this.paint(e);
    this.down = (e) => ((this.last = null), this.paint(e, true));
    cv.addEventListener("pointermove", this.move);
    cv.addEventListener("pointerdown", this.down);
    g.ui.titleScreen(this.handlers());
    g.sched.run(g.fade(0, 1.4));
  }
  get view() {
    return this.game.cam.portrait ? "tall" : "wide";
  }
  /** What lies in the middle of the picture, on the lawn. */
  middle(v) {
    return { x: Math.cos(A) * v.aside, z: -Math.sin(A) * v.aside };
  }
  /** Everybody to their places. */
  stage() {
    const g = this.game,
      gr = g.world.ground,
      home = this.story.home,
      hq = this.story.hq,
      caught = hq?.monsters?.gab ? hq.living : [],
      S = { ...STAND[(this.staged = this.view)], ...Object.fromEntries(caught.map((id) => [id, WALL[this.staged][id]])) },
      R = VIEW[this.staged].R,
      P = { x: Math.sin(A) * R, z: Math.cos(A) * R },
      M = this.middle(VIEW[this.staged]),
      D = Math.hypot(M.x - P.x, M.z - P.z),
      f = { x: (M.x - P.x) / D, z: (M.z - P.z) / D };
    this.cast = [];
    this.steep = 0;
    for (const id in S) {
      const wall = caught.includes(id),
        b = id === "hero" ? null : wall ? hq.monsters[id] : id === "muffin" ? (g.muffin.on ? g.muffin : null) : g.state.friends[id] ? home.lives?.[id]?.b : null;
      if (id !== "hero" && !b) continue;
      const [side, far, high = 0] = S[id],
        x = P.x + f.x * far - f.z * side,
        z = P.z + f.z * far + f.x * side,
        yaw = yawTo({ x, z }, P) + clamp(-side * 0.05, -0.3, 0.3),
        a = b?.actor ?? g.hero,
        m = { id, b, a, x, z, yaw, y: gr.heightAt(x, z) + high, t: 9, next: 2 + Math.random() * 7, big: id === "fnug" || id === "horn" || high > 0, wall, high };
      if (!b) g.player.place(x, z, yaw);
      else {
        b.stop();
        if (id === "muffin") g.muffin.mode = "scene";
        else b.brain = null;
        b.held = b.always = true;
        b.place(x, z, yaw, null, "island");
        a.shown = true;
        if (id === "horn") (a.curl = this.staged === "wide" ? 1 : 0), (a.sit = 0); // he lies down, so that one can see what is behind him
        if (wall) (a.scaleNow = 1), (b.hidden = false);
        if (high && id !== "tot") m.bubble = new Bubble(g, a, (a.headHeight ?? 0.5) * 1.05);
      }
      // How steeply the lens has to look down to see everybody's feet
      if (!m.big) this.steep = Math.max(this.steep, ((home.outside.y ?? 24.1) + VIEW[this.staged].up - m.y) / far);
      a.feel("happy");
      a.lookAt(() => (this.eyes > 0.02 ? this.finger : null));
      this.cast.push(m);
    }
  }
  /** Home again: the picture is over. */
  strike() {
    const g = this.game;
    for (const { id, b, a, wall, bubble } of this.cast ?? []) {
      a.lookAt(null);
      a.stopGestures?.();
      if (!b) continue;
      b.held = b.always = false;
      if (wall) {
        bubble?.remove();
        a.vanish?.(false, true);
        a.scaleNow = 1;
        this.story.hq.away(b);
        continue;
      }
      if (id === "muffin") (g.muffin.mode = "follow"), g.muffin.beside();
      else this.story.home.settle(id);
    }
    this.cast = [];
  }
  /** The house on its hill against sea and sky. The camera sways a little, so that one can see it is real. */
  look() {
    const g = this.game;
    if (this.dressing) return;
    if (this.staged !== this.view) this.strike(), this.stage(); // somebody turned the tablet
    const v = VIEW[this.staged],
      a = A + Math.sin(this.t * 0.13) * 0.045,
      y = this.story.home.outside.y ?? 24.1,
      R = v.R + 1.4 * Math.exp(-this.t * 0.35),
      up = v.up + Math.sin(this.t * 0.17) * 0.2;
    // Tilt until the feet of the group stand on the row of buttons
    const id = `${innerWidth}x${innerHeight}`;
    if (this.floorOf !== id && g.ui.front) {
      this.floorOf = id;
      this.floor = 1 - 2 * (g.ui.front.querySelector(".acts").offsetTop / innerHeight - 0.035);
      const name = g.ui.front.querySelector(".logo");
      this.sky = this.staged === "tall" ? 0.92 - (2 * (name.offsetTop + name.offsetHeight)) / innerHeight : 0.93;
    }
    const floor = this.floor ?? -0.6,
      roof = (this.roof ??= this.story.place.spot("shop", "chimney")),
      rise = roof ? (roof.y - y - v.up) / Math.hypot(roof.x - Math.sin(A) * v.R, roof.z - Math.cos(A) * v.R) : 0.3,
      open = this.staged === "tall" ? 1.32 : 1, // the camera opens every lens that much on an upright screen
      // ... and so wide that the house, the headquarters and everybody in front of them are in it on a square tablet, too
      broad = this.staged === "tall" ? 0 : 0.655 / (innerWidth / innerHeight),
      half = clamp(Math.max((this.steep + rise) / ((this.sky ?? 0.9) - floor) / open, broad), 0.36, 0.54) * open,
      fov = (Math.atan(half / open) * 360) / Math.PI,
      tilt = -Math.atan(this.steep) - Math.atan(floor * half),
      pos = [Math.sin(a) * R, y + up, Math.cos(a) * R],
      M = this.middle(v),
      look = [M.x, y + v.up + Math.tan(tilt) * Math.hypot(v.R, v.aside), M.z];
    if (!g.cam.shot) g.cam.cut(pos, look, fov);
    else {
      g.cam.shot.pos.set(...pos);
      g.cam.shot.look.set(...look);
      g.cam.shot.fov = fov;
    }
  }
  /** A point in the picture, some metres in front of the camera. */
  into(x, y, far, out) {
    const c = this.game.engine.camera;
    return out.set(x * 2 - 1, y * 2 - 1, 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(far).add(c.position);
  }
  paint(e, start) {
    if (this.dressing) return;
    const g = this.game,
      x = e.clientX / innerWidth,
      y = 1 - e.clientY / innerHeight,
      l = this.last ?? { x, y };
    const d = Math.hypot(x - l.x, y - l.y);
    if (!start && d < 0.004) return;
    g.engine.post.stroke(l.x, l.y, x, y, e.pointerType === "touch" ? 0.105 : 0.085);
    this.last = { x, y };
    if (++this.strokes === 40) g.ui.painted();
    this.see(x, y);
    // Sparks where the finger is
    const v = this.into(x, y, 6, (this._v ||= new V()));
    for (let i = 0; i < 2; i++) {
      const c = g.fx.next();
      g.fx.add({ x: v.x, y: v.y, z: v.z, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.3) * 0.8, vz: (Math.random() - 0.5) * 0.8, g: 0.8, life: 0.7 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.06, tile: Math.random() < 0.5 ? TILE.star : TILE.spark, add: 1, r: c.r, gg: c.g, b: c.b, spin: 5 });
    }
    if (g.audio.ctx && (this.soundT ?? 0) <= 0) {
      this.soundT = 0.13;
      g.audio.sfx(`stardust_${1 + (Math.floor(x * 8) % 8)}`, { gain: 0.35, vary: 0 });
    }
    // Did it tickle somebody?
    for (const m of this.cast) {
      if (m.t < 1.1) continue;
      const h = m.a.headHeight ?? 1,
        q = (this._q ||= new V()).set(m.a.pos.x, m.a.pos.y + h * 0.7, m.a.pos.z).project(g.engine.camera),
        size = (h * 0.62) / g.engine.camera.position.distanceTo(m.a.pos) / Math.tan((g.cam.shot.fov * Math.PI) / 360),
        asp = innerWidth / innerHeight;
      if (Math.hypot((x * 2 - 1 - q.x) * asp, y * 2 - 1 - q.y) < size) this.poke(m, true);
    }
  }
  see(x, y) {
    this.into(x, y, 5.5, this.finger);
    this.eyes = 1;
  }
  /** Somebody in the picture jumps, says hello, or farts. */
  poke(m, touched = false) {
    const g = this.game,
      k = POKE[m.id];
    m.t = 0;
    m.up = (k.up ?? 0.3) * (touched ? 1 : 0.5);
    m.spin = touched ? (k.spin ?? 0) : 0;
    m.a.hopStretch?.(0.7);
    if (touched) m.a.feel("joy"), (m.glad = 1.6);
    if (k.do) m.a.gesture?.(pickOne(k.do));
    if (!touched) return;
    k.act?.(this, m);
    if (k.sfx) g.audio.sfx(k.sfx, { gain: 0.7, rate: k.rate ?? 1, pos: m.a.pos });
    if (k.tile !== undefined) g.fx.burst(m.a.pos, 9, { y: (m.a.headHeight ?? 1) * 0.8, tile: k.tile, color: k.color, size: 0.2, speed: 1.8, life: 1.1 });
  }
  /** What one does with everybody else, and how far away they are. */
  others(m, fn) {
    for (const n of this.cast) if (n !== m) fn(n, flat(n.a.pos, m.a.pos));
  }
  /** What goes on for a while after somebody has been poked. */
  tricks(m, dt) {
    const g = this.game,
      p = m.a.pos;
    if (m.back > 0 && (m.back -= dt) <= 0) m.a.vanish(false);
    if (m.grow > 0) {
      m.grow = Math.max(0, m.grow - dt / 2);
      const k = clamp(Math.sin((1 - m.grow) * Math.PI) * 1.6);
      m.a.scaleNow = 1 + 2.2 * k * k * (3 - 2 * k);
    }
    if (m.rain > 0) {
      m.rain -= dt;
      for (let i = 0; i < 2; i++) {
        const q = Math.random() * Math.PI * 2,
          r = 0.42 * Math.sqrt(Math.random());
        g.fx.add({ x: p.x + Math.cos(q) * r, y: p.y + 0.05, z: p.z + Math.sin(q) * r, vy: -1.4, g: 9, life: 0.35 + 0.17 * m.high, size: 0.2, tile: TILE.drop, color: "#8fd0ff", a: 1 });
      }
    }
  }
  update(dt) {
    const g = this.game;
    this.t += dt;
    this.soundT = (this.soundT ?? 0) - dt;
    this.look();
    this.eyes = Math.max(0, this.eyes - dt * 0.28);
    // Nobody has touched it yet: an invisible finger shows that it can be done.
    if (this.strokes < 3 && this.t > 1.6 && !this.dressing) {
      const k = (this.t - 1.6) * 0.6,
        at = (t) => ({ x: 0.5 + 0.36 * Math.sin(t * 1.7), y: 0.47 + 0.16 * Math.sin(t * 2.9 + 1) });
      const p = at(k - dt * 0.6),
        q = at(k);
      if (k % 9 < 5.2) g.engine.post.stroke(p.x, p.y, q.x, q.y, 0.085), this.see(q.x, q.y);
    }
    if (!this.dressing)
      for (const m of this.cast) {
        m.t += dt;
        if (m.wall) this.tricks(m, dt);
        if (m.glad > 0 && (m.glad -= dt) <= 0) m.a.feel("happy");
        const T = 0.32 + (m.up ?? 0) * 0.32,
          s = clamp(m.t / T),
          y = m.y + 4 * s * (1 - s) * (m.up ?? 0),
          yaw = m.yaw + (m.spin ? s * Math.PI * 2 : 0);
        const bob = m.id === "boble" ? 0.25 : m.high ? 0.12 * Math.sin(this.t * 1.1 + m.x) : 0;
        if (m.b) m.b.pos.set(m.x, y + bob, m.z), (m.a.yaw = yaw), (m.a.yawGoal = null);
        else g.player.pos.set(m.x, y, m.z), g.player.vel.set(0, 0, 0), (g.player.yaw = yaw);
        // They cannot stand quite still
        if ((m.next -= dt) < 0) (m.next = 4 + Math.random() * 8), m.t > 1.5 && this.poke(m);
      }
    if (this.t > 5 && !this.told && g.audio.ctx?.state === "running") {
      this.told = true;
      g.sched.run(g.say("title_paint", { actor: null }));
    }
  }
  /** "Who are you?" The hero stands in the part of the picture that is free. */
  dress(onDone = null) {
    const g = this.game,
      p = g.player,
      o = this.story.home.outside;
    this.dressing = true;
    g.circleOff = false;
    g.ui.closeFront();
    g.cam.handheld = 0.5;
    if (this.on) {
      this.strike();
      g.mood.hour = 9.9;
      g.mood.snapLight = true;
      p.place(o.x + 0.35, o.z + 1.35, -0.28); // from here nothing stands between the camera and the hero
      if (g.muffin.on) g.muffin.place(p.pos.x - 0.72, p.pos.z - 0.55, -0.1, null, "island"), (g.muffin.mode = "stay");
    } else if (g.space.id === "shop") {
      // In front of the open wardrobe, with the whole room to look from
      const shop = this.story.home.shop,
        w = shop.spot("wardrobe");
      shop.wardrobe(1);
      p.place(w.x + 0.25, w.z - 0.02, Math.PI / 2);
      if (g.muffin.on) g.muffin.place(w.x + 0.35, w.z + 0.78, Math.PI / 2 + 0.2, null, "shop"), (g.muffin.mode = "stay");
    }
    g.hero.gesture("wave");
    g.hero.feel("happy");
    const s = g.state;
    g.ui.dressUp({
      look: s.look, name: s.name, first: !g.did("prologue"),
      hats: s.hats.filter((h) => HATS[h]).map((h) => ({ id: h, name: HATS[h].name, svg: hatIcon(h) })),
      capes: s.capes.filter((c) => CAPES[c]).map((c) => ({ id: c, name: CAPES[c].name, svg: capeIcon(c) })),
      blink: g.did("blink"),
      onChange: (l, k) => {
        g.hero.setLook(l);
        if (k === "cape") this.story.wearCape(l.cape);
        else this.story.wearHat(l.hat);
        if (k === "shoes") return this.boots(l.shoes);
        g.hero.hopStretch(0.8);
        g.hero.gesture(k === "style" ? "nod" : pickOne(["cheer", "nod", "wave"]), { speed: 1.3 });
        g.fx.burst(p.pos, 16, { y: 0.6, tile: [TILE.splat, TILE.star], size: 0.2, speed: 2.4, add: 0.3 });
      },
      onDone: (l, name) => {
        Object.assign(s.look, l);
        s.name = name;
        g.save.write();
        g.hero.setLook(s.look);
        this.dressing = false;
        this.dressed = true;
        g.props.delete(mirror);
        this.story.home.shop?.wardrobe(0);
        if (!this.on) g.muffin.mode = "follow";
        if (onDone) return onDone();
        g.cam.shot = null;
        g.mood.hour = this.hour;
        g.mood.snapLight = true;
        this.stage();
        this.look();
        g.ui.titleScreen(this.handlers());
      },
    });
    const sheet = g.ui.paper.querySelector(".side"),
      now = this.mirrorShot(sheet);
    g.cam.cut(now.pos, now.look, now.fov);
    const mirror = g.prop({
      update: (dt) => {
        const q = this.mirrorShot(sheet),
          c = g.cam.shot;
        if (!c) return;
        for (const [v, to] of [[c.pos, q.pos], [c.look, q.look]]) v.set(damp(v.x, to[0], 6, dt), damp(v.y, to[1], 6, dt), damp(v.z, to[2], 6, dt));
        c.fov = q.fov;
      },
    });
  }
  /** New boots have to be tried: one held up, thump, and the other, thump. The colour splashes about. */
  boots(color) {
    const g = this.game,
      p = g.player.pos,
      out = g.space.outside;
    g.hero.stopGestures().gesture("stamp", { speed: 1.15 });
    this.stamping?.cancel();
    this.stamping = g.sched.run(
      (function* () {
        for (const [wait, side] of [[0.62, -1], [0.49, 1]]) {
          yield wait;
          const at = { x: p.x + Math.cos(g.player.yaw) * 0.08 * side, y: p.y, z: p.z - Math.sin(g.player.yaw) * 0.08 * side };
          g.audio.sfx([out ? "step_grass_1" : "step_wood_1", out ? "step_grass_3" : "step_wood_3"], { gain: 0.8 });
          g.audio.sfx("land_soft_1", { gain: 0.5, rate: 1.25 });
          const light = g.hero.flash(side) ?? color;
          g.fx.burst(at, 14, { y: 0.05, tile: light === color ? [TILE.splat, TILE.drop] : [TILE.star, TILE.spark], colors: [light, light, "#ffffff"], size: 0.15, speed: 2.2, add: 0, spread: 0.12, g: 7, life: 0.7 });
          g.fx.ring(at, light, 0.7, 0.03, 0.45);
        }
      })(),
    );
  }
  /** Where the camera must be for the whole hero to fill the space beside (or above) the sheet. */
  mirrorShot(sheet) {
    const p = this.game.player,
      W = innerWidth,
      H = innerHeight,
      r = sheet.getBoundingClientRect(),
      beside = W > H,
      freeW = beside ? Math.max(W * 0.3, W - r.width - (W - r.right)) : W,
      freeH = beside ? H : Math.max(H * 0.25, H - r.height - (H - r.bottom)),
      fov = 32,
      t = Math.tan((fov * Math.PI) / 360) * (beside ? 1 : 1.32),
      tall = 1.62, // from the soles to the top of the buns, with a hat on
      room = this.game.space.outside ? 7 : 6, // no further away than the wall
      d = Math.min(room, Math.max(tall / (2 * t * (freeH / H) * 0.8), 1.2 / (2 * t * (W / H) * (freeW / W) * 0.8))),
      side = (1 - freeW / W) * t * (W / H) * d,
      yaw = p.yaw + 0.12,
      x = p.pos.x + Math.cos(yaw) * side,
      z = p.pos.z - Math.sin(yaw) * side,
      // Seen from a grown-up's knee; tilted until the hero is in the middle of the free part
      up = beside ? 0.95 : 1.35,
      mid = tall * 0.47,
      tilt = -Math.atan((up - mid) / d) - Math.atan((1 - freeH / H) * t);
    return { pos: [x + Math.sin(yaw) * d, p.pos.y + up, z + Math.cos(yaw) * d], look: [x, p.pos.y + up + Math.tan(tilt) * d, z], fov };
  }
  handlers() {
    const g = this.game;
    return {
      onPlay: () => this.play(!g.did("prologue")),
      onNew: () => {
        g.save.reset();
        location.reload();
      },
      onLook: () => this.dress(),
    };
  }
  play(fresh) {
    const go = () => {
      this.close();
      this.story.begin();
    };
    if (fresh && !this.dressed) this.dress(go);
    else go();
  }
  close() {
    const g = this.game,
      cv = g.engine.canvas;
    this.on = false;
    g.titleOn = false;
    this.strike();
    g.props.delete(this.prop);
    cv.removeEventListener("pointermove", this.move);
    cv.removeEventListener("pointerdown", this.down);
    g.ui.closeFront();
    g.engine.post.paintFade = 2;
    g.engine.post.u.uInk.value = 1;
    g.sched.run(
      (function* () {
        yield 3;
        if (!g.titleOn) g.engine.post.paintOn = false;
      })(),
    );
    g.cutscene = Math.max(0, g.cutscene - 1);
    this.free?.();
    g.circleOff = false;
    g.cam.handheld = 1;
    g.cam.faces = false;
    g.mood.tune = null;
    g.mood.hour = null;
  }
}
const pickOne = (l) => l[(Math.random() * l.length) | 0];
export { LOOK, clamp, lerp };
