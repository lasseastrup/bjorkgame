// December on the island, by the clock of the machine the game is played on. The presents under the tree may be
// shaken from the first of the month, but not opened before Christmas Eve. Then there is snow in one of them, and
// everybody dances round the tree. (Add ?jul=24 to the address to see it on any other day.)
import { G } from "../render/globals.js";
import { garland } from "../world/props.js";
import { Train } from "../world/train.js";
import { makeHat, HATS } from "../content/hats.js";
import { beat, clamp, damp, dampAngle, ease, lerp, over, pick, smooth, v3, want, yawTo, TAU, TILE } from "./kit.js";
import { Cue } from "./song.js";
import { firework } from "./fireworks.js";
import { NewYear } from "./newyear.js";

const HALF = Math.PI / 2,
  EVENING = 20.42; // the sun has gone down, the lamps are lit
const BEAT = 60 / 220, // "Jingle Bells", as the village band plays it
  BAR = BEAT * 4,
  R = 2.55; // the ring round the tree
// Presents: x, z, heading, size, ribbon, and what is inside
const GIFTS = [
  { x: -4.5, z: 4.9, yaw: 0.6, scale: 1.15, accent: "#e2453c", hat: "strik" },
  { x: -5.2, z: 3.9, yaw: -0.25, scale: 1, accent: "#4aa85a", hat: "gevir" },
  { x: -4.55, z: 6.15, yaw: 1.2, scale: 1.7, accent: "#ffc52e" },
];

export class Christmas {
  constructor(story) {
    this.story = story;
    this.game = story.game;
    const d = new Date(),
      jan = d.getMonth() === 0,
      day = +(new URLSearchParams(location.search).get("jul") || 0);
    this.day = day || (jan ? 31 + d.getDate() : d.getDate());
    this.year = d.getFullYear() - (jan ? 1 : 0);
    this.eve = this.day >= 24;
    if (this.day === 31 || this.day === 32) this.nyt = new NewYear(this); // the last evening of the year, and the first day of the next
    this.gifts = [];
    this.flakes = 0;
  }
  got(i) {
    return this.game.state.done[`gave_${i + 1}`] === this.year;
  }
  /** Mormor's word that they may be opened: it is only Christmas Eve on Christmas Eve. */
  get word() {
    return this.day > 24 ? "jul_11" : "jul_4";
  }
  /** The next present to open, once Mormor has said that it is time. */
  get next() {
    return this.eve && this.story.giftsTold ? [0, 1, 2].find((n) => this.gifts[n] && !this.got(n)) : undefined;
  }
  /** What December wants just now; undefined when it can wait. */
  get due() {
    return this.nyt?.due ? "nyt" : this.next;
  }
  /** On Christmas Eve nothing is as important as what lies under the tree. True while it is the goal. */
  calls() {
    if (this.nyt?.due) return this.nyt.calls();
    const g = this.game,
      i = this.next;
    if (i === undefined) return false;
    if (g.goal?.gift !== i) {
      const { x, z } = this.gifts[i].root.position;
      g.goalLine = this.word;
      g.setGoal({ icon: "present", gift: i, x, z, count: i, total: 3 });
      want(g, { pos: { x, z }, r: 1.25, press: "act", space: "island" });
    }
    return true;
  }
  async load() {
    const g = this.game,
      st = this.story;
    st.home.shop.christmas?.(true);
    st.home.cellar.christmas?.(true);
    this.gifts = await Promise.all(GIFTS.map((q, i) => st.place.oneOf({ id: "present", name: `present${i}`, ...q, opts: { accent: q.accent, open: this.got(i) ? 1 : 0 } })));
    const y = (x, z) => g.world.ground.heightAt(x, z) + 2.05;
    const hearts = await garland("heart_garland", g.engine, [[-2.6, y(-2.6, 8.6), 8.6], [2.6, y(2.6, 8.6), 8.6]], { sag: 0.42, step: 0.5 }, g.base).catch(() => null);
    if (hearts) hearts.add(g.root), g.props.add(hearts);
    // A railway round the tree, in a bow round the presents
    const T = this.tree;
    this.train = new Train(g, T, (a) => {
      let r = 1.78;
      for (const q of GIFTS) {
        const d = Math.atan2(Math.sin(a - Math.atan2(q.x - T.x, q.z - T.z)), Math.cos(a - Math.atan2(q.x - T.x, q.z - T.z)));
        r = Math.max(r, 1.78 + (Math.hypot(q.x - T.x, q.z - T.z) + 0.27 * q.scale + 0.24 - 1.78) * Math.exp(-((d / 0.62) ** 4)));
      }
      return r;
    });
    if (this.eve) this.crowd = await Promise.all([0, 1, 2, 3].map((i) => g.bring(`julenisse${i}`, { model: "nisse", actor: { groups: [i % 2 ? "braids" : "beard"], tint: i * 5 }, space: "none", radius: 0.18, solid: false, always: true })));
    await this.nyt?.load();
    if (this.got(2)) this.white(1);
    if (this.wide) {
      const gr = g.world.ground;
      gr.yard = gr.yardTo = 64;
      gr.rebuild();
    }
  }
  /** The colours have already run out over the fields: with the snow on Christmas Eve, or when everybody landed in the new year. */
  get wide() {
    return this.got(2) || !!this.nyt?.done;
  }
  /** Snow on everything round the house, and the whole garden in colour under it. */
  white(k, radius = 64) {
    G.uWinter.value.set(this.tree.x, this.tree.z, radius, k);
  }
  get tree() {
    return (this._t ||= this.story.place.at.christmas_tree?.root.position.clone() ?? v3(-5.9, 24, 5.3));
  }
  /** Real candles, and a warm glow on whoever stands near. */
  candles(k) {
    const t = this.story.place.at.christmas_tree;
    this.glow = k;
    if (!t) return;
    t.candles = k || null;
    t.star = k ? 1 : 0.35;
  }
  wake() {
    const g = this.game,
      C = this.tree,
      gr = g.world.ground;
    this.nyt?.wake();
    // The tree stands where the colours of a new game end, and it shall not be half a pencil drawing
    if (!gr.dabs.some((d) => Math.hypot(d[0] - C.x, d[1] - C.z) < 1.5 && d[2] > 3)) gr.dab(C.x, C.z, 4.4);
    this.glow = 0;
    this.shine = 0;
    for (const [x, y, z, r] of [[1.5, 1.1, -0.6, 8.5], [-0.8, 1.5, 0.9, 7.5]]) this.story.place.lights.add({ pos: v3(C.x + x, C.y + y, C.z + z), color: "#ffb765", r, k: () => this.shine * (1.9 + 0.12 * Math.sin(g.time * 7.3 + x)) });
    if (this.got(2)) this.candles(1);
    this.gifts.forEach((p, i) => {
      if (!p) return;
      const off = g.act({ space: "island", pos: p.root.position, r: 1.15 + 0.2 * p.root.scale.x, h: 0.9, prio: 1.5, icon: "present", label: this.eve ? "Åbn" : "Ryst", when: () => !this.got(i) && this.story.calm(), run: () => (this.eve ? this.open(i, off) : this.shake(i)) });
      if (this.got(i)) off();
    });
    if (this.eve) g.act({ space: "island", pos: this.tree, r: 1.9, h: 1.6, prio: 0.8, icon: "music", label: "Dans", when: () => this.got(2) && this.story.calm(), run: () => g.scene(this.dance()) });
    // The biggest one cannot keep still, and snow keeps falling where it has fallen once
    let wait = 3;
    g.prop({
      update: (dt) => {
        const p = this.gifts[2],
          out = g.space.id === "island";
        this.shine = damp(this.shine, this.glow * smooth(0.02, 0.2, G.uNight.value + (g.mood.hour === EVENING ? 0.2 : 0)), 1.5, dt);
        wait -= dt;
        if (wait < 0 && p && !this.got(2)) {
          wait = 3 + Math.random() * 3;
          if (out && p.root.position.distanceTo(g.player.pos) < 9) {
            p.jiggle(1);
            g.audio.sfx(["mos_giggle_1", "mos_giggle_3"], { pos: p.root.position, rate: 1.7, gain: 0.3 });
          }
        }
        if (G.uWinter.value.w > 0.3 && out && !g.fast) this.snow(dt);
      },
    });
  }
  snow(dt, rate = 46) {
    const g = this.game,
      c = g.engine.camera.position,
      q = this.tree;
    if (Math.hypot(c.x - q.x, c.z - q.z) > 70) return;
    this.flakes += dt * rate;
    while (this.flakes > 1) {
      this.flakes--;
      const a = Math.random() * TAU,
        r = 1.6 + 13 * Math.sqrt(Math.random());
      g.fx.add({ x: c.x + Math.cos(a) * r, y: c.y - 1 + Math.random() * 7, z: c.z + Math.sin(a) * r, vx: 0.25, vy: -0.7 - Math.random() * 0.4, sway: 0.6, life: 5.5, size: 0.07 + 0.1 * Math.random() ** 2, tile: Math.random() < 0.5 ? TILE.flake : TILE.dot, color: "#eaf2ff", spin: 0.8, in: 0.18, out: 0.25 });
    }
  }
  *shake(i) {
    const g = this.game,
      p = this.gifts[i];
    g.hero.facePoint(p.root.position);
    g.hero.gesture("pet");
    yield 0.35;
    p.jiggle(1.5);
    g.audio.sfx("cloth_flap", { pos: p.root.position, gain: 0.4, rate: 1.3 });
    g.audio.sfx("sleigh_bells", { pos: p.root.position, gain: 0.25, rate: 1.4 });
    this.shaken = (this.shaken ?? 0) + 1;
    if (this.shaken % 4 === 1) g.tell("jul_3", { prio: 1 });
    else if (i === 2) g.audio.sfx("mos_giggle_2", { pos: p.root.position, rate: 1.7, gain: 0.6 });
    yield 0.5;
  }

  // --- Christmas Eve ------------------------------------------------------------------------------
  /** Mormor gives the word, and the presents can hardly wait either. */
  *invite() {
    const g = this.game,
      C = this.tree,
      p = g.player,
      m = g.muffin,
      near = Math.hypot(p.pos.x - C.x, p.pos.z - C.z) < 16;
    yield* g.scene(
      function* () {
        m.mode = "scene";
        if (near) {
          // Whoever is at home has already run out on the lawn
          const by = g.cam.portrait ? 0.4 : 0.6;
          p.place(C.x + 5.4, C.z - 0.2 - by, yawTo({ x: 5.4, z: -0.2 - by }, { x: 0, z: 0 }));
          m.place(C.x + 5.1, C.z - 0.2 + by, yawTo({ x: 5.1, z: by - 0.2 }, { x: 0, z: 0 }), null, "island");
        }
        const see = (k) => {
          const q = [C.x + 4.7 * k, C.y + 1.45, C.z + 1.5 * k];
          return [q, g.cam.fit(q, [[C.x, C.y + 4.4, C.z, 0.4], ...this.gifts.map(({ root: { position: o, scale: s } }) => [o.x, C.y + 0.02, o.z, 0.5 * s.x])])];
        },
          [a, A] = see(g.cam.portrait ? 1.35 : 1.12),
          [b, B] = see(g.cam.portrait ? 1.2 : 1);
        g.cam.cut(a, A.look, A.fov);
        g.cam.faces = true;
        g.sched.run(g.cam.move(b, B.look, { time: beat(g, 6), fov: B.fov }));
        const hop = g.sched.run(
          function* () {
            for (let n = 0; ; n++) {
              const q = this.gifts[n % 3];
              q.jiggle(1.3);
              g.audio.sfx(["mos_giggle_1", "mos_giggle_3", "mos_giggle_2"][n % 3], { rate: 1.7, gain: 0.35 });
              g.fx.burst(q.root.position, 5, { y: 0.5 * q.root.scale.x, spread: 0.2, speed: 1.2, size: 0.12, tile: [TILE.star, TILE.spark], colors: ["#ffe27a", "#ffffff"], life: 0.8 });
              yield beat(g, 0.62);
            }
          }.call(this),
        );
        try {
          yield* g.say(this.word, { actor: null });
        } finally {
          hop.cancel();
        }
        if (near) {
          // The two of them, as the tree sees them, with air for the hops
          const e = [C.x + 2.75, C.y + 0.8, C.z - 0.1],
            { look, fov } = g.cam.fit(e, [[p.pos.x, C.y + 1.05, p.pos.z, 0.36], [p.pos.x, C.y + 0.05, p.pos.z, 0.3], [m.pos.x, C.y + 1.15, m.pos.z, 0.36]]);
          g.cam.cut(e, look, fov);
          g.sched.run(g.cam.move([e[0] + 0.18, e[1], e[2] + 0.05], look, { time: beat(g, 3), fov }));
        } else g.cam.close(m.actor, { yaw: 0.35, dist: 1.5 });
        m.actor.feel("joy");
        g.hero.feel("joy");
        g.sched.run(
          (function* () {
            for (let n = 0; n < 4; n++) {
              m.hop(3 + n * 0.5);
              yield beat(g, 0.62);
            }
          })(),
        );
        yield* g.say("jul_5", { mood: "joy" });
      }.call(this),
    );
    g.cam.faces = false;
    m.mode = "follow";
    if (near) this.view();
  }
  *open(i, off) {
    const g = this.game,
      p = this.gifts[i],
      q = GIFTS[i],
      at = p.root.position,
      w = yawTo(this.tree, at),
      k = p.root.scale.x;
    if (this.got(i)) return;
    g.mark(`gave_${i + 1}`, this.year);
    off();
    yield* g.scene(
      function* () {
        const tall = g.cam.portrait,
          d = 0.62 + 0.42 * k,
          t = i === 2 ? -1 : 1, // the side where there is room beside it
          // `out` from the tree, `by` its side
          spot = (out, by) => ({ x: at.x + Math.sin(w) * out + Math.cos(w) * by * t, z: at.z + Math.cos(w) * out - Math.sin(w) * by * t }),
          h = tall ? spot(0.12, 0.36 + 0.24 * k) : spot(d, 0),
          mq = tall ? spot(0.62 + 0.1 * k, 0.3 + 0.2 * k) : { x: at.x + Math.sin(w + 1.25) * (d + 0.1), z: at.z + Math.cos(w + 1.25) * (d + 0.1) };
        g.player.place(h.x, h.z, yawTo(h, at));
        g.muffin.mode = "scene";
        g.muffin.place(mq.x, mq.z, yawTo(mq, at) + (tall ? 0.5 * t : 0), null, "island");
        if (tall) {
          // A Christmas card: she stands beside it, Muffin in front of her, and the tree fills the rest
          const from = (far) => { const q = spot(far, -0.32 * far); return [q.x, at.y + 1.25, q.z]; }, // prettier-ignore
            see = (far, up) => { const q = from(far); return [q, g.cam.fit(q, [[h.x, at.y + 0.02, h.z, 0.3], [at.x, at.y + 0.3 * k, at.z, 0.27 * k], [at.x, at.y + up, at.z, 0.2]])]; }, // prettier-ignore
            [a, A] = see(3.5 + 0.35 * k, 1.9),
            [b, B] = see(3.05 + 0.35 * k, 1.8);
          g.cam.cut(a, A.look, A.fov);
          g.sched.run(g.cam.move(b, B.look, { time: 4, fov: B.fov }));
        } else {
          const side = w - 1.05;
          g.cam.cut([at.x + Math.sin(side) * (1.7 + k * 0.7), at.y + 0.85 + k * 0.2, at.z + Math.cos(side) * (1.7 + k * 0.7)], [at.x + Math.sin(w) * 0.42, at.y + 0.5 + k * 0.12, at.z + Math.cos(w) * 0.42], 42);
          g.sched.run(g.cam.move([at.x + Math.sin(side + 0.15) * (1.55 + k * 0.6), at.y + 0.75 + k * 0.2, at.z + Math.cos(side + 0.15) * (1.55 + k * 0.6)], [at.x + Math.sin(w) * 0.4, at.y + 0.68 + k * 0.12, at.z + Math.cos(w) * 0.4], { time: 5, fov: 42 }));
        }
        g.cam.faces = true;
        g.hero.feel("surprised");
        g.muffin.actor.feel("happy");
        yield beat(g, 0.4);
        g.hero.gesture("pet");
        p.jiggle(1.6);
        g.audio.sfx("cloth_flap", { gain: 0.6, rate: 1.2 });
        g.audio.sfx("sleigh_bells", { gain: 0.4, rate: 1.3 });
        yield beat(g, 1.1);
        p.open = 1;
        for (let n = 0; n < 6; n++) g.audio.sfx(`stardust_${1 + n}`, { gain: 0.5, delay: n * 0.07 });
        g.fx.burst(at, 46, { y: 0.35 * k, spread: 0.25 * k, speed: 3, size: 0.17, tile: [TILE.star, TILE.spark, TILE.flake], colors: ["#ffe27a", "#ffffff", q.accent], life: 1.3, g: 1.2, add: 1 });
        g.hero.feel("joy");
        g.hero.gesture("gasp");
        if (q.hat) yield* this.hat(i, q.hat, w);
        else yield* this.big(p, at);
      }.call(this),
    );
    g.cam.faces = false;
    g.muffin.mode = "follow";
    this.view();
    if (q.hat) return;
    // Whatever was skipped
    this.white(1);
    g.world.ground.growYard(64);
  }
  /** Afterwards one looks at the tree, not out through it. */
  view() {
    this.game.cam.behind(yawTo(this.game.player.pos, this.tree));
  }
  /** Out of the box, a turn in the air, and down on the head it was made for. */
  *hat(i, id, w) {
    const g = this.game,
      at = this.gifts[i].root.position,
      h = g.hero,
      m = makeHat(id),
      glint = (n) => {
        for (let j = 0; j < n; j++) g.fx.add({ x: m.position.x + (Math.random() - 0.5) * 0.3, y: m.position.y + Math.random() * 0.3, z: m.position.z + (Math.random() - 0.5) * 0.3, vy: 0.3, life: 0.8, size: 0.12, tile: TILE.star, color: "#ffe27a", add: 1, spin: 4 });
      };
    g.root.add(m);
    try {
      g.audio.sting("sting_nisse", { duck: 0.4 });
      yield* over(beat(g, 1), (t) => {
        m.position.set(at.x, at.y + 0.2 + 0.85 * ease.out(t), at.z);
        m.scale.setScalar(0.3 + 0.7 * t);
        m.rotation.y = t * 5;
        glint(1);
      });
      const said = g.sched.run(g.say(id === "strik" ? "jul_7" : "jul_6", { actor: null, far: true }));
      yield* over(beat(g, 1.5), (t) => ((m.rotation.y = 5 + t * 6), (m.position.y = at.y + 1.05 + 0.04 * Math.sin(t * 9))));
      const a = m.position.clone();
      yield* over(beat(g, 0.7), (t) => {
        m.position.lerpVectors(a, h.pos, ease.inOut(t));
        m.position.y = lerp(a.y, h.pos.y + 1.06, t) + Math.sin(t * Math.PI) * 0.35;
        m.rotation.y = 11 * (1 - t);
        glint(1);
      });
      m.removeFromParent();
      g.state.look.hat = id;
      if (!g.state.hats.includes(id)) g.state.hats.push(id);
      this.story.wearHat(id);
      g.keep();
      h.hopStretch(1);
      // She turns round to show it, and there is the tree behind her
      g.player.yaw = h.yaw = w + 0.1;
      h.yawGoal = null;
      h.fresh = true;
      const near = (out, by) => ({ x: h.pos.x + Math.sin(w) * out + Math.cos(w) * by, z: h.pos.z + Math.cos(w) * out - Math.sin(w) * by }),
        y = h.pos.y;
      if (g.cam.portrait) {
        // Muffin at her knee
        const q = near(0.42, 0.34),
          e = near(3.5, -0.5),
          { look, fov } = g.cam.fit([e.x, y + 0.95, e.z], [[h.pos.x, y, h.pos.z, 0.3], [h.pos.x, y + 1.35, h.pos.z, 0.3], [q.x, y, q.z, 0.27]]); // prettier-ignore
        g.muffin.place(q.x, q.z, w - 0.15, null, "island");
        g.cam.cut([e.x, y + 0.95, e.z], look, fov);
        g.cam.faces = true;
        g.cam.film(3.5, 0.7);
      } else {
        const m = g.muffin.actor;
        m.yaw = w - 0.4;
        m.yawGoal = null;
        m.fresh = true;
        g.cam.close(h, { yaw: 0.25, dist: 1.1 });
      }
      g.muffin.actor.feel("joy");
      h.gesture("cheer");
      h.feel("love");
      g.audio.sfx("ui_star");
      g.fx.confetti(h.pos, 40, 1.4, 2.4);
      g.ui.toast({ ic: "hat", text: HATS[id].name, sub: "Glædelig jul!" });
      yield said;
      yield beat(g, 1.2);
    } finally {
      m.removeFromParent();
      g.state.look.hat = id;
      if (!g.state.hats.includes(id)) g.state.hats.push(id);
      this.story.wearHat(id);
    }
  }
  /** What can be in the biggest one? */
  *big(p, at) {
    const g = this.game,
      C = this.tree,
      tall = g.cam.portrait,
      top = v3(at.x, at.y + 26, at.z + 8),
      lift = { t: 0 };
    g.audio.sfx("color_wave", { gain: 0.7 });
    this.evening();
    g.mood.rate = 3;
    // A fountain of light, straight up
    const jet = g.sched.run(
      (function* () {
        while (lift.t < 1) {
          for (let j = 0; j < 5; j++) g.fx.add({ x: at.x + (Math.random() - 0.5) * 0.3, y: at.y + 0.5, z: at.z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 1.4, vy: 9 + Math.random() * 5, vz: (Math.random() - 0.5) * 1.4, g: 2, life: 1.7, size: 0.16 + Math.random() * 0.16, tile: pick([TILE.star, TILE.flake, TILE.spark]), color: pick(["#ffe27a", "#ffffff", "#bfe4ff", "#ffd1e6"]), add: 1, spin: 3 });
          yield 0.03;
        }
      })(),
    );
    g.hero.lookAt(() => top);
    g.muffin.actor.lookAt?.(() => top);
    yield beat(g, 0.9);
    g.skyColour = 1; // in a new game the sky is still only paper: the light paints it on its way up
    g.cam.cut([at.x + 2.6, at.y + 0.55, at.z - 3.4], [at.x - 0.6, at.y + (tall ? 1.7 : 1.95), at.z + 0.6], 50);
    g.sched.run(g.cam.move([at.x + 2.9, at.y + 0.6, at.z - 3.9], tall ? [at.x - 0.4, at.y + 2.9, at.z + 1.2] : [at.x + 0.1, at.y + 4.6, at.z + 2.2], { time: 2.6, fov: tall ? 60 : 54 }));
    yield beat(g, 1.8);
    lift.t = 1;
    jet.cancel?.();
    for (let j = 0; j < 3; j++) {
      firework(g, { x: top.x + (j - 1) * 9, y: top.y + (j % 2) * 5, z: top.z + 10 }, 1.3);
      yield beat(g, 0.28);
    }
    yield beat(g, 0.9);
    // The first flake of all
    const Y = C.y,
      m = g.muffin.actor,
      q = tall ? { x: -2.45, z: 5.0 } : { x: -2.95, z: 4.5 }; // Muffin
    this.candles(1);
    g.player.place(tall ? -2.95 : -2.75, 5.6, HALF);
    g.muffin.place(q.x, q.z, HALF, null, "island");
    if (tall) {
      g.cam.cut([0.75, Y + 0.8, 5.1], [-2.7, Y + 1.12, 5.3], 44);
      g.sched.run(g.cam.move([0.35, Y + 0.76, 5.1], [-2.7, Y + 1.02, 5.3], { time: 7, fov: 42 }));
    } else {
      g.cam.cut([-0.3, Y + 0.62, 4.75], [-2.9, Y + 1.0, 5.1], 40);
      g.sched.run(g.cam.move([-0.6, Y + 0.6, 4.75], [-2.9, Y + 0.92, 5.05], { time: 7, fov: 38 }));
    }
    g.hero.feel("surprised");
    m.feel("surprised");
    const flake = g.fx.add({ x: q.x + 0.4, y: Y + 2.3, z: q.z + 0.05, vy: -0.78, sway: 0.16, life: 2.25, size: 0.17, tile: TILE.flake, color: "#ffffff", spin: 1.2, in: 0.1, out: 0.05 });
    m.lookAt?.(() => flake);
    g.hero.lookAt(() => flake);
    yield beat(g, 2.2);
    g.muffin.hop?.(2);
    m.hopStretch?.(0.8);
    m.feel("joy");
    g.hero.feel("joy");
    g.audio.sfx("stardust_8", { gain: 0.5 });
    this.snow(1.4, 90);
    const told = g.sched.run(g.say("jul_9", { mood: "joy" }));
    const fall = g.sched.run(over(beat(g, 5), () => this.snow(1 / 60, 60)));
    yield told;
    fall.cancel();
    // ... and all the others: white spreads from the tree
    const y = g.world.ground.heightAt(0, 0);
    g.cam.cut([14, y + 9.5, 25], [-3, y + 0.6, 1], 50);
    g.sched.run(g.cam.move([12, y + 11.5, 29], [-2, y + 0.4, 0], { time: 4.6, fov: 52 }));
    g.audio.sting("sting_wave", { duck: 0.5 });
    g.world.ground.growYard(64, 17);
    yield* over(beat(g, 3.4), (t) => {
      this.white(1, 2 + 62 * t);
      this.snow(0.03, 130);
      const a = Math.random() * TAU,
        r = Math.max(0.5, 62 * t - 4),
        x = C.x + Math.sin(a) * r,
        z = C.z + Math.cos(a) * r;
      if (t < 0.7) g.fx.burst(v3(x, g.world.ground.heightAt(x, z), z), 3, { y: 0.3, tile: [TILE.flake, TILE.puff], color: "#ffffff", size: 0.4, speed: 2 });
    });
    this.white(1);
    const by = tall ? 0.72 : -0.25; // past the child on an upright phone
    g.cam.cut([q.x + (tall ? 2.05 : 1.65), Y + 0.55, q.z + by], [q.x, Y + 0.46, q.z + 0.02], 38);
    g.sched.run(g.cam.move([q.x + (tall ? 1.85 : 1.5), Y + 0.52, q.z + by], [q.x, Y + 0.48, q.z + 0.02], { time: 3, fov: 36 }));
    g.muffin.cheer();
    yield* g.say("jul_8", { mood: "joy" });
    yield* this.dance();
  }

  // --- The dance ------------------------------------------------------------------------------------
  /** Whoever is there today; `who` is also the last part of the names of their lines. */
  cast() {
    const g = this.game,
      st = this.story,
      M = [],
      yard = st.home.pets.b,
      add = (who, b, o = {}) => b && M.push({ who, b, a: 0, low: o.hero || o.muffin || who === "nisse" || who === "dyr", ...o });
    add("hero", { actor: g.hero, pos: g.player.pos }, { hero: true });
    add("muffin", g.muffin, { muffin: true });
    add("nisse", this.crowd?.[0]);
    add("mormor", st.home.mormor);
    add("mos", this.friend("mos"));
    add("dyr", yard.nulle);
    add("nisse", this.crowd?.[1]);
    add("sol", this.friend("sol"));
    add("prut", this.friend("prut"));
    add("nisse", this.crowd?.[2]);
    if (g.did("epilogue")) add("graa", st.graa);
    add("boble", this.friend("boble"), { up: 0.12 });
    add("nisse", this.crowd?.[3]);
    // On the very first Christmas there are not many friends yet, but the animals would love to
    for (const n of ["boelle", "frumis"]) if (M.length < 11) add("dyr", yard[n]);
    return M;
  }
  friend(id) {
    return this.story.home.lives?.[id]?.b;
  }
  /** The two who are too big for a ring or a chair. */
  giants() {
    return ["fnug", "horn"].filter((id) => this.friend(id)).map((who) => ({ who, b: this.friend(who), big: true, late: 0.05 }));
  }
  /** Out of their everyday life for a while: they stand where the story puts them. */
  hold(b, x, z, yaw) {
    b.stop();
    b.wasHeld = b.brain;
    b.brain = null;
    b.held = true;
    b.always = true;
    b.place(x, z, yaw, null, "island");
    b.actor.shown = true;
    b.actor.hide = b.actor.knitting = b.actor.lying = 0;
    if (b === this.friend("horn")) b.actor.curl = b.actor.sit = 0;
  }
  /** The small ones in the ring, the two big ones behind the fence. */
  *gather() {
    const g = this.game,
      M = this.cast(),
      C = this.tree;
    M.forEach((m, i) => {
      m.a = 2.2 - (i / M.length) * TAU;
      m.i = i;
      const b = m.b;
      if (!m.hero && !m.muffin) this.hold(b, C.x + Math.sin(m.a) * R, C.z + Math.cos(m.a) * R, m.a + Math.PI);
      m.late = Math.random() * 0.09;
      b.actor.feel?.("joy");
      b.actor.gesture?.("hands", { hold: true });
    });
    g.muffin.mode = "scene";
    g.muffin.held = true;
    g.muffin.place(C.x, C.z + R, 0, null, "island");
    for (const m of this.giants()) {
      const [x, z] = m.who === "fnug" ? [-10.3, 11.4] : g.cam.portrait ? [-6.7, 13.2] : [-4.1, 12.6];
      this.hold(m.b, x, z, yawTo({ x, z }, C));
      m.b.actor.feel("joy");
      M.push({ ...m, i: M.length, x, z });
    }
    return M;
  }
  /** The family photograph: the small ones in front, the tall ones behind them, the two giants behind it all. */
  pose(M) {
    const C = this.tree,
      lives = this.story.home.lives ?? {},
      tall = this.game.cam.portrait && this.steps(M),
      eye = tall?.eye ?? v3(0.7, C.y + 1.55, 8.1),
      f = tall ? { x: -1, z: 0 } : { x: -0.66, z: -0.751 },
      n = [0, 0];
    for (const m of M) {
      let far, side;
      m.pup = m.up ?? 0;
      if (tall) [far, side, m.pup] = tall.at(m);
      else if (m.big) [far, side] = m.b === lives.fnug?.b ? [11, -2.45] : [14.4, 0.3]; // the snow giant between the tree and the dragon
      else if (m.b === this.story.graa) [far, side] = [5.9, 0.1]; // he is so tall that he has to stand at the back
      else {
        const row = m.low ? 0 : 1,
          k = n[row]++;
        side = (k % 2 ? 1 : -1) * (row ? 0.95 + 0.98 * (k >> 1) : 0.33 + 0.62 * (k >> 1)) + 0.15;
        far = row ? 4.75 : 3.55 + 0.1 * (k >> 1);
        if (row && side < -2.4) m.pup += 0.95; // floats above the biggest present
      }
      m.px = eye.x + f.x * far - f.z * side;
      m.pz = eye.z + f.z * far + f.x * side;
      m.pyaw = yawTo({ x: m.px, z: m.pz }, eye) + side * 0.03;
      m.b.actor.fresh = true;
      m.b.actor.stopGestures?.();
      m.b.actor.tilt?.set?.(0, 0, 0);
      m.b.actor.lookAt?.(() => eye);
    }
    // The picture of a tablet is narrower: a wider lens, for one step back hangs the garland
    const wide = clamp((Math.atan(0.84 / this.game.cam.cam.aspect) * 360) / Math.PI, 52, 66);
    const up = M.some((m) => m.big) ? 1.28 : 1.12; // room for the horns
    return { eye, look: tall?.look ?? v3(eye.x + f.x * 4, C.y + up, eye.z + f.z * 4), f, fov: tall ? 56 : wide };
  }
  /** On an upright phone they stand as if on stairs, from the smallest to the two giants, and above it all the star. */
  steps(M) {
    const C = this.tree,
      lives = this.story.home.lives ?? {},
      is = (m, ...ids) => ids.some((id) => lives[id]?.b === m.b),
      big = M.some((m) => m.big),
      rank = (m) => (m.muffin || this.crowd?.includes(m.b) ? 1 : m.low && !m.hero ? 0 : is(m, "sol", "prut") ? 2 : is(m, "boble") || m.b === this.story.graa ? 4 : 3),
      two = M.some((m) => !m.big && rank(m) === 2),
      far = two ? [3.4, 3.95, 4.6, 5.6, 6.5] : [3.5, 4.1, 0, 5, 6],
      gap = [0.5, 0.41, 1.1, 0.82, 1],
      n = [0, 0, 0, 0, 0],
      eye = v3(C.x + 8.6, C.y + 2.4, C.z + (big ? 1 : 0.1));
    return {
      eye,
      look: v3(eye.x - 4, C.y + 1.72, eye.z),
      at: (m) => {
        if (m.big) return is(m, "fnug") ? [12.2, -1.6, 0] : [15.8, -1.3, 0];
        const r = rank(m),
          k = n[r]++;
        if (r === 4) return is(m, "boble") ? [far[4], 1, 0.95] : [far[4], -0.4, 0];
        // From the middle and out; the two round ones leave the middle to the child
        const side = r === 2 ? (k ? 0.5 : -0.5) : r === 3 && k === 2 ? -1.28 : (k % 2 ? 1 : -1) * ((k + 1) >> 1);
        return [far[r], side * gap[r], 0];
      },
    };
  }
  *dance() {
    const g = this.game,
      C = this.tree,
      gr = g.world.ground;
    if (g.fast) return;
    const M = yield* this.gather();
    this.train?.show(false); // boots everywhere
    g.mood.tune = { set: null, fade: 0.5 };
    this.evening();
    g.skyColour = 1;
    this.candles(1);
    g.cam.faces = true;
    const cue = new Cue(g, "jul"),
      mark = (k, bar) => cue.s.markers?.[k] ?? (bar - 1) * BAR;
    let phi = 0,
      w = 0,
      last = -1,
      follow = null,
      cut = false, // a new picture: everybody has already turned round
      photo = null; // seconds since everybody jumped
    const pos = v3(),
      look = v3();
    const round = g.sched.run(
      function* () {
        yield (dt) => {
          const t = cue.now,
            bar = t / BAR + 1,
            verse = bar >= 19 && bar < 27,
            go = bar < 2.6 ? 0 : bar < 11 ? 1 : bar < 19 ? -1 : verse ? 0 : bar < 35.4 ? 1.45 : 0,
            pulse = t / (BEAT * 2),
            n = Math.floor(pulse);
          if (photo !== null) {
            photo += dt * g.still;
            for (const m of M) {
              const s = clamp((photo - m.late) / 0.62),
                up = (m.big ? 0.3 : 0.6) * 4 * s * (1 - s) + (photo > 1 ? 0.07 * Math.abs(Math.sin((photo + m.i * 0.13) * 5.2)) : 0),
                y = gr.heightAt(m.px, m.pz) + m.pup + up;
              if (m.hero) g.player.pos.set(m.px, y, m.pz), g.player.vel.set(0, 0, 0), (g.player.yaw = m.pyaw);
              else m.b.pos.set(m.px, y, m.pz), (m.b.actor.yaw = m.pyaw), (m.b.actor.yawGoal = null);
            }
            return false;
          }
          w = damp(w, go * 0.66, 4, dt);
          phi += w * dt;
          for (const m of M) {
            const b = m.b,
              a = b.actor,
              hop = Math.abs(Math.sin((pulse + (m.i % 2) * 0.5) * Math.PI));
            if (m.big) {
              a.tilt.z = Math.sin(pulse * Math.PI * 0.5) * 0.09;
              b.pos.y = gr.heightAt(m.x, m.z) + hop * 0.12;
              continue;
            }
            // In the verse the ring goes in to the tree and out again, and then everybody turns round
            const turned = bar >= 22.7 && bar < 26.7,
              r = R + (m.up ? 0.2 : 0) - (verse ? (turned ? -0.35 : 0.55) * smooth(0, 1, Math.abs(Math.sin((bar - 19) * 0.25 * Math.PI))) : 0),
              an = m.a + phi,
              x = C.x + Math.sin(an) * r,
              z = C.z + Math.cos(an) * r,
              y = gr.heightAt(x, z) + (m.up ?? 0) + hop * (verse ? 0.16 : 0.07),
              yaw = turned ? an : an + Math.PI - clamp(w * 1.7, -1, 1) * 0.95;
            if (m.hero) {
              const p = g.player;
              p.pos.set(x, y, z);
              p.vel.set(0, 0, 0);
              p.yaw = dampAngle(p.yaw, yaw, cut ? 1e9 : 9, dt);
              p.lastSafe.copy(p.pos);
            } else {
              b.pos.set(x, y, z);
              a.yaw = dampAngle(a.yaw, yaw, cut ? 1e9 : 9, dt);
              a.yawGoal = null;
            }
            if (n !== last && (n + m.i) % 2 === 0) a.hopStretch?.(0.35);
          }
          if (n !== last && n % 2 === 0) g.audio.sfx("step_snow_" + (1 + (n % 5)), { gain: 0.25 });
          last = n;
          cut = false;
          if (follow) {
            const m = M[follow.i],
              an = m.a + phi + follow.dir * follow.lead;
            pos.set(C.x + Math.sin(an) * follow.r, C.y + follow.h, C.z + Math.cos(an) * follow.r);
            look.copy(m.b.actor.pos);
            look.y = C.y + follow.y;
            if (follow.fresh) (follow.fresh = false), g.cam.cut(pos.toArray(), look.toArray(), follow.fov), g.cam.film(2.8, 0.3);
            else if (g.cam.shot) g.cam.shot.pos.copy(pos), g.cam.shot.look.lerp(look, 1 - Math.exp(-8 * dt));
          }
          return false;
        };
      }.call(this),
    );
    /** The camera runs backwards in front of one of the dancers. At a cut nobody sees that the ring has moved on. */
    const pass = (f, bars, o = {}) => {
      follow = { i: Math.max(0, M.findIndex(f)), dir: -1, lead: 0.74, r: 4.2, h: 0.95, y: 0.72, fov: 40, fresh: true, ...o };
      w = (o.still ? 0 : 0.66) * follow.dir;
      phi = 1.72 - follow.dir * follow.lead - 0.5 * w * bars * BAR - M[follow.i].a;
      cut = true;
      for (const m of M) m.b.actor.fresh = true;
    };
    const orbit = (r, h, a0, a1, y, time, fov = 46) => {
      follow = null;
      const at = (a, k = 1) => [C.x + Math.sin(a) * r * k, C.y + h, C.z + Math.cos(a) * r * k];
      g.cam.cut(at(a0), [C.x, C.y + y, C.z], fov);
      g.sched.run(g.cam.fly([0, 1, 2, 3].map((n) => [at(lerp(a0, a1, n / 3)), [C.x, C.y + y, C.z]]), { time, fov, easing: ease.sine }));
    };
    const friends = M.filter((m) => ["mos", "sol", "prut", "boble"].some((id) => this.story.home.lives?.[id]?.b === m.b)),
      second = mark("second", 11),
      verse = mark("verse", 19);
    try {
      // Boots in the snow
      if (g.cam.portrait) {
        g.cam.cut([C.x + 4.7, C.y + 0.42, C.z - 2.3], [C.x + 1.95, C.y + 0.55, C.z - 1.2], 42);
        g.sched.run(g.cam.move([C.x + 4.3, C.y + 0.5, C.z - 2.0], [C.x + 1.75, C.y + 0.72, C.z - 1.1], { time: 2.4, fov: 44 }));
      } else {
        g.cam.cut([C.x + 4.1, C.y + 0.42, C.z - 1.9], [C.x + 0.8, C.y + 0.55, C.z + 0.3], 40);
        g.sched.run(g.cam.move([C.x + 3.5, C.y + 0.5, C.z - 1.5], [C.x + 0.6, C.y + 0.75, C.z + 0.3], { time: 2.4, fov: 42 }));
      }
      yield* cue.at(mark("chorus", 3));
      orbit(7.2, 2.2, 2.02, 1.2, 1.25, BAR * 8 + 0.4);
      yield* cue.at(second);
      pass((m) => m.hero, 2);
      yield* cue.at(second + BAR * 2);
      pass((m) => m.b === this.story.home.mormor, 2, { h: 1.2, y: 0.9, r: 4.5 });
      yield* cue.at(second + BAR * 4);
      pass((m) => m === friends[0] || (!friends[0] && m.b === this.crowd?.[0]), 2, { h: 0.8, y: 0.6 });
      yield* cue.at(second + BAR * 6);
      pass((m) => m === friends[1] || (!friends[1] && m.muffin), 2, { h: 0.7, y: 0.5 });
      yield* cue.at(verse);
      follow = null;
      const big = M.some((m) => m.big);
      if (big) {
        const by = g.cam.portrait ? 0.7 : 0;
        g.cam.cut([C.x + 5.9, C.y + 1.5, C.z - 3.0], [C.x - 1.4 + by, C.y + 2.6, C.z + 4.4 + by], 50);
        g.sched.run(g.cam.move([C.x + 5.0, C.y + 1.2, C.z - 2.5], [C.x - 1.2 + by, C.y + 2.7, C.z + 4.4 + by], { time: 4.6, fov: 48 }));
      } else orbit(5.6, 0.8, 1.9, 1.3, 0.8, 4.6, 44);
      yield* cue.at(verse + BAR * 4);
      pass((m) => m.b === this.crowd?.[1], 4, { still: true, lead: 0.16, r: 4.7, h: 0.5, y: 0.42, fov: 36 });
      yield* cue.at(mark("last", 27));
      // Up past the star
      follow = null;
      g.cam.cut([C.x + 5.6, C.y + 1.1, C.z - 2.6], [C.x, C.y + 1.1, C.z], 46);
      g.sched.run(g.cam.fly([[[C.x + 5.6, C.y + 1.1, C.z - 2.6], [C.x, C.y + 1.1, C.z]], [[C.x + 7, C.y + 3.6, C.z - 1.4], [C.x, C.y + 1.2, C.z]], [[C.x + 8.6, C.y + 7.4, C.z + 1.2], [C.x + 0.2, C.y + 0.8, C.z]]], { time: BAR * 8.4, fov: 48 }));
      yield* cue.at(mark("last", 27) + BAR * 4);
      yield* cue.at(mark("end", 36));
      // Hey! Everybody into the picture
      follow = null;
      const { eye, look: mid, f, fov } = this.pose(M);
      photo = 0;
      for (const m of M) m.b.actor.gesture?.("cheer", { hold: true }), m.b.actor.feel?.("joy");
      g.cam.cut(eye.toArray(), mid.toArray(), fov);
      g.sched.run(g.cam.move([eye.x + f.x * 0.35, eye.y, eye.z + f.z * 0.35], mid.toArray(), { time: 8, fov: fov - 1 }));
      g.fx.confetti(v3(mid.x, C.y, mid.z), 120, 2.2, 5);
      yield* over(0.33, () => {});
      g.still = 0;
      g.ui.polaroid(`Glædelig jul${g.state.name ? `, ${g.state.name}` : ""}!`);
      yield 0.95;
      g.still = 1;
      yield 0.6;
      for (const m of M) m.b.actor.release?.("cheer");
      yield* g.say("jul_1", { mood: "love" });
      if (g.did("epilogue")) {
        // Under the snow somebody wants to join in
        g.audio.sfx("giant_step", { gain: 0.5 });
        g.cam.shake(0.5);
        const ho = g.sched.run(g.say("jul_10", { actor: null, far: true, loud: true }));
        yield 0.2;
        photo = 0;
        for (const m of M) m.b.actor.feel?.("surprised");
        yield 0.7;
        for (const m of M) m.b.actor.feel?.("joy");
        yield ho;
      }
      yield beat(g, 1);
    } finally {
      round.cancel();
      cue.s.stop?.();
      g.still = 1;
      g.ui.polaroid(null);
      g.cam.faces = false;
      g.mood.tune = null;
      this.train?.show(true);
      this.off(M);
    }
  }
  /** Everybody goes in for rice pudding. */
  off(M, view = true) {
    const g = this.game,
      home = this.story.home;
    for (const m of M) {
      const b = m.b,
        a = b.actor;
      a.tilt?.set?.(0, 0, 0);
      a.stopGestures?.();
      a.lookAt?.(null);
      if (m.hero || m.muffin) continue;
      b.held = false;
      if (b === home.mormor) (b.always = false), b.at(home.shop.spot("mormor")), (b.space = "shop"), (a.knitting = 1);
      else if (this.crowd?.includes(b)) (b.space = "none"), (a.shown = false);
      else if (b === this.story.graa) (b.always = false), this.story.after?.neighbours?.(true);
      else if (Object.values(home.pets.b).includes(b)) home.pets.settle(Object.keys(home.pets.b).find((k) => home.pets.b[k] === b));
      else {
        const id = Object.keys(home.lives ?? {}).find((k) => home.lives[k].b === b);
        b.always = false;
        if (id) home.settle(id);
      }
    }
    g.muffin.held = false;
    g.muffin.mode = "follow";
    g.muffin.beside();
    if (view) this.view();
  }
  /** It lasts until the child walks away. */
  evening() {
    const g = this.game;
    g.mood.hour = EVENING;
    this.over ??= g.on("region", () => {
      this.over();
      this.over = null;
      g.mood.hour = null;
      g.mood.rate = 0.35;
      g.skyColour = null;
    });
  }
}

/** Once a day in December and the first days of January somebody says it. */
export function* greeting(story) {
  const g = story.game,
    d = new Date(),
    day = d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); // (only numbers survive in a save)
  if (!story.place.xmas) return;
  const again = g.state.done.jul === day && !new URLSearchParams(location.search).has("jul");
  if (again) story.giftsTold = true;
  if (again && !(story.jul?.nyt && !story.jul.nyt.done)) return;
  yield () => story.jul && g.did("hill") && story.calm();
  const c = story.jul;
  g.mark("jul", day);
  yield beat(g, 3);
  yield () => story.calm();
  if (c.nyt) {
    story.giftsTold = true; // a present that nobody has opened yet waits until everybody has jumped
    if (c.nyt.done) yield* g.say("nyt_1");
    else yield* c.nyt.invite();
    return;
  }
  yield* g.say("jul_1");
  g.audio.sfx("sleigh_bells", { gain: 0.8 });
  c.snow(1, 50);
  yield 0.4;
  if (c.eve && !c.got(2)) {
    if (g.space.id === "island" && story.calm()) yield* c.invite();
    else {
      yield* g.say(c.word);
      yield* g.say("jul_5", { mood: "joy" });
    }
    story.giftsTold = true;
  } else yield* g.say("jul_2", { actor: null });
}
