// The mother of the smallest cloud. She lives over the mountain, and there she has been lying all the time without anybody giving
// it a thought. When he has moved in with the monster catchers she looks in whenever it rains, just as she has promised.
import { beat, clamp, damp, ease, v3, wrapAngle as wrap, THREE, TILE } from "./kit.js";
import { Rainbow } from "../render/rain.js";
import { SEVEN } from "../game/weather.js";

export const PEAK = { x: -88, y: 60, z: -112 }, // her place over the mountain
  OVERHEAD = { x: 12.0, up: 10.4, z: -8.2, yaw: 0.46 }; // and above the roof of the muffin
const SEAT = { x: 22.5, y: 22.35, z: 9, yaw: -1.86 }, // where the lawn ends she lies down, half in the grass and half in the air
  // How high her lap is, from her tummy (z 1.4) and forward in steps of 0.4 m; from the middle and out in steps of 1 m
  LAP = [
    [2.4, 2.5, 2.8, 2.9, 2.8, 3.5, 3.2, 2.6, 1.6],
    [2.3, 2.3, 2.5, 2.7, 2.5, 3.3, 3.2, 2.5, 1.5],
    [2.1, 2.2, 2.4, 2.5, 2.5, 3.0, 3.1, 2.4, 1.4],
    [2.1, 2.1, 2.2, 2.4, 2.4, 2.5, 3.0, 2.6, 1.4],
    [2.0, 2.1, 2.1, 2.3, 2.2, 2.1, 2.8, 2.6, 1.4],
    [2.0, 2.0, 2.0, 2.1, 2.0, 1.7, 2.6, 2.6, 1.3],
    [2.0, 2.0, 1.8, 1.6, 1.5, 1.4, 2.4, 2.3, 1.2],
    [1.7, 1.6, 1.3, 1.1, 1.0, 1.0, 1.7, 1.6, 0.8],
    [1.0, 0.9, 0.7, 0.5, 0.4, 0.4, 0.7, 0.7, 0.2],
  ],
  GIGGLE = ["mos_giggle_1", "mos_giggle_2", "mos_giggle_3", "mos_giggle_4"],
  TMP = v3(),
  E = new THREE.Euler();

export class CloudMother {
  constructor(story) {
    this.story = story;
    this.g = story.game;
    this.body = null;
    this.wait = 4;
    this.visit = null;
    this.bowK = 0;
  }
  /** She is only fetched when somebody needs her: she is rather large. */
  *fetch() {
    const g = this.g;
    if (!this.body && !this.coming) {
      this.coming = true;
      g.bring("skymor", { model: "skymor", space: "none", solid: false, always: true, radius: 0.1 }).then((b) => {
        b.held = true;
        b.hover = 0;
        this.body = b;
        this.hide();
        g.prop(this);
      });
    }
    yield () => this.body;
    this.leaving?.cancel();
    this.leaving = null;
    return this.body;
  }
  hide() {
    const b = this.body;
    if (!b) return;
    b.space = "none";
    b.actor.shown = false;
    b.hidden = true;
    this.bowOn = false;
  }
  /** Nobody needs her any more. If she is on her way home already she may get there. */
  release() {
    if (!this.leaving || this.leaving.done) this.hide();
  }
  at(p, yaw, size = 1) {
    const b = this.body,
      a = b.actor;
    b.space = "island";
    b.pos.set(p.x, p.y, p.z);
    a.yaw = yaw;
    a.yawGoal = null;
    a.tilt.set(0, 0, 0);
    a.scaleNow = size;
    b.hidden = false;
    b.wasNear = undefined;
    a.shown = true;
    a.glad = a.s.glad = 1;
    a.shine = a.s.shine = size > 1 ? 0.75 : 0.3;
  }
  /** A place on her, out in the world. */
  on(x, y, z, out = v3()) {
    const b = this.body,
      a = b.actor,
      s = a.scaleNow;
    return out.set(x * s, y * s, z * s).applyEuler(E.set(a.tilt.x, a.yaw, a.tilt.z, "YXZ")).add(b.pos);
  }
  /** A rainbow from her one hand to the other. */
  arch(seconds = 1.2) {
    this.bow ??= new Rainbow(this.g.world.scene, true);
    this.bowT = Math.max(0.01, seconds);
    this.bowOn = true;
    this.g.audio.sfx("stardust_7", { gain: 0.6 });
  }
  update(dt) {
    if (!this.bow) return;
    const a = this.body.actor;
    this.bowK = clamp(this.bowK + (this.bowOn ? dt / this.bowT : -dt / 1.2));
    if (this.bowK <= 0 || !a.shown) return void (this.bow.mesh.visible = false);
    this.bow.stand(this.on(-6.35, 2.5, 3.0, TMP), 6.35 * a.scaleNow, a.yaw + Math.PI / 2, 0, this.bowOn ? this.bowK : 1, 0.9 * (this.bowOn ? 1 : this.bowK));
  }
  /** Higher and higher, and off over the roofs, back to where the large clouds are. */
  leave() {
    const g = this.g,
      b = this.body,
      a = b.actor,
      s = b.pos.clone(),
      to = v3(PEAK.x, PEAK.y, PEAK.z),
      // First straight up, like something that weighs nothing, and only then away
      high = Math.max(s.y + 19, to.y - 12),
      way = new THREE.CubicBezierCurve3(s, v3(s.x, high, s.z), v3(s.x * 0.6 + to.x * 0.4, high + 9, s.z * 0.6 + to.z * 0.4), to),
      long = way.getLength();
    let v = 0,
      far = 0;
    this.leaving?.cancel();
    this.leaving = g.sched.run(
      function* () {
        yield (dt) => {
          v = Math.min(11, v + 1.6 * dt);
          far += v * dt;
          if (far >= long - 1 || g.fast) return true;
          way.getPointAt(far / long, b.pos);
          if (v > 3.4) a.tilt.x = damp(a.tilt.x, 0, 1.2, dt);
          a.yaw += wrap((far > 9 ? Math.atan2(to.x - b.pos.x, to.z - b.pos.z) : a.yaw) - a.yaw) * (1 - Math.exp(-0.7 * dt));
          return false;
        };
        this.hide();
      }.call(this),
    );
  }

  // --- When it rains ------------------------------------------------------------------------------------------------------------------
  step(dt) {
    const { g, story: st } = this,
      p = g.player.pos;
    if (this.visit || g.fast || !g.did("h_tot") || st.hq.hunt || (this.leaving && !this.leaving.done)) return;
    this.wait -= dt;
    if (st.weather.wished === "regn") this.wait = Math.min(this.wait, 0); // somebody has asked for rain, so she is not far away
    if (this.wait > 0 || !g.space.outside || g.cutscene || st.weather.now.rain < 0.4 || st.weather.frost > 0.5) return;
    if (Math.hypot(p.x - SEAT.x, p.z - SEAT.z) > 50) return;
    this.visit = g.sched.run(this.come());
    this.visit.onEnd(() => {
      this.visit = null;
      this.wait = 150;
    });
  }
  /** How high she is under a point that is given seen from her: her lap, her arms, and a wall where her tummy begins. */
  height(x, z) {
    const u = Math.abs(x),
      w = (z - 1.4) / 0.4;
    if (w <= 0) return (u / 8.3) ** 2 + (z / 4.9) ** 2 < 1 ? 9 : -9;
    if (u >= 8 || w >= LAP.length) return -9;
    const i = Math.min(LAP.length - 2, Math.floor(w)),
      j = Math.min(7, Math.floor(u)),
      f = Math.min(1, w - i),
      e = u - j,
      row = (r) => r[j] + (r[j + 1] - r[j]) * e;
    return row(LAP[i]) + (row(LAP[i + 1]) - row(LAP[i])) * f + (w < 1 && u < 5 ? 5 * (1 - w) : 0);
  }
  /** Whoever comes by may walk about in her lap. */
  solid() {
    const b = this.body,
      s = Math.sin(b.actor.yaw),
      c = Math.cos(b.actor.yaw),
      o = b.pos.clone(),
      from = (x, z) => [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c],
      top = (x, z) => o.y + this.height(...from(x, z));
    return {
      x: o.x, z: o.z, r: 8.6, y0: o.y, y1: o.y + 9, surface: "snow",
      shape: {
        top,
        inside: (x, y, z) => y > o.y && y < top(x, z),
        // Soft all over: one slides off her, downhill
        push: (p) => {
          let hit = false;
          for (let i = 0; i < 5; i++) {
            const y = top(p.x, p.z);
            if (p.y >= y - 0.45) break;
            const dx = top(p.x + 0.3, p.z) - top(p.x - 0.3, p.z),
              dz = top(p.x, p.z + 0.3) - top(p.x, p.z - 0.3),
              d = Math.hypot(dx, dz);
            hit = true;
            if (d < 0.05) (p.x += (p.x - o.x) * 0.05), (p.z += (p.z - o.z) * 0.05);
            else (p.x -= (dx / d) * 0.07), (p.z -= (dz / d) * 0.07);
          }
          return hit;
        },
      },
    };
  }
  /** She lies there, and the child is so near that it has to look up. */
  get towers() {
    const p = this.g.player.pos;
    return !!this.lies && Math.hypot(p.x - SEAT.x, p.z - SEAT.z) < 26;
  }
  /** Is this somebody in her lap? */
  holds(p) {
    const b = this.body;
    if (!b || !this.lies || !this.g.space.outside) return false;
    const h = this.height(...this.from(p.x, p.z));
    return h > 0 && p.y > b.pos.y + h - 0.35;
  }
  from(x, z) {
    const { pos: o, actor: a } = this.body,
      s = Math.sin(a.yaw),
      c = Math.cos(a.yaw);
    return [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
  }
  *come() {
    const { g, story: st } = this,
      hq = st.hq,
      p = g.player,
      b = yield* this.fetch(),
      a = b.actor,
      tot = hq.monsters.tot,
      t = tot.actor,
      top = v3(SEAT.x, SEAT.y, SEAT.z),
      from = v3(-44, 56, -72),
      way = new THREE.CatmullRomCurve3([from, v3(-8, 45, -46), v3(17, 36, -18), v3(23, 29, 3), top], false, "centripetal"),
      // For as long as nobody else has a use for him, he may sit with her
      spot = v3(),
      own = () => mine && (mine = tot.space === "island" && spot.distanceTo(tot.pos) < 1.5 && st.powers.on?.id !== "tot"),
      busy = () => !!hq.hunt || g.space.id === "hq",
      free = () => !g.talking && !g.cutscene && g.space.outside,
      off = [];
    let mine = false,
      wall = null,
      k = 0,
      dry = 0,
      time = 0,
      hops = 0,
      spring = 0,
      hopped = false,
      last = -9;
    this.at(from, Math.atan2(36, 26));
    a.feel("happy");
    a.lie = 0;
    a.lookAt(() => p.pos);
    g.audio.sfx("skypuf", { pos: b.pos, gain: 0.5, reach: 90, rate: 0.8 });
    try {
      // Over the wood she comes, and past the cherry of the muffin
      yield (dt) => {
        k = Math.min(1, k + dt / 11);
        const u = ease.sine(k);
        way.getPointAt(u, b.pos);
        way.getTangentAt(Math.min(0.999, u + 0.02), TMP);
        const to = k > 0.6 ? SEAT.yaw : Math.atan2(TMP.x, TMP.z);
        a.yaw += wrap(to - a.yaw) * (1 - Math.exp(-1.3 * dt));
        a.tilt.z = damp(a.tilt.z, clamp(-wrap(to - a.yaw) * 0.25, -0.14, 0.14), 2, dt);
        a.lie = k > 0.8 ? 1 : 0;
        return k >= 1 || busy();
      };
      if (busy()) return;
      a.tilt.set(0, 0, 0);
      a.yaw = SEAT.yaw;
      a.sag.kick(-1.1);
      g.audio.sfx("skypuf", { pos: b.pos, gain: 1, reach: 60 });
      for (let i = 0; i < 13; i++) {
        const q = this.on(-6 + i, 0, 4.4);
        g.fx.puff(q.setY(g.world.ground.heightAt(q.x, q.z)), { n: 2, size: 0.8, color: "#ffffff", y: 0.1 });
        g.world.ground.dab(q.x, q.z, 4);
      }
      // Whoever happens to stand there is lifted into her lap
      if (this.height(...this.from(p.pos.x, p.pos.z)) > 0 && p.free) {
        const q = this.on(clamp(this.from(p.pos.x, p.pos.z)[0], -4, 4), 2.2, 3.2);
        if (Math.abs(p.pos.y - q.y) < 4) p.pos.copy(q), p.bounce(6, { sound: "bounce_1" });
      }
      wall = this.solid();
      g.spaces.island.solids.add(wall);
      this.lies = true;
      a.gesture("wave");
      if (free()) g.cam.toward(b.pos), g.muffin.actor.lookAt(() => b.pos);
      // Somebody in there has seen her
      if (st.powers.on?.id !== "tot" && !st.powers.blowing) {
        const up = hq.prop.root.position.clone().setY(hq.prop.root.position.y + 4.6);
        mine = true;
        tot.stop();
        tot.brain = null;
        tot.held = tot.always = true;
        tot.hidden = false;
        tot.space = "island";
        tot.wasNear = undefined;
        spot.copy(up);
        tot.pos.copy(up);
        t.shown = true;
        t.scaleNow = 1;
        t.glad = t.high = 1;
        t.lookAt(() => a.pos);
        t.feel("joy");
        t.gesture("fly", { hold: true });
        g.fx.puff(up, { n: 9, size: 0.4, color: "#ffffff", y: 0 });
        g.audio.sfx("bubble_pop_2", { pos: up, reach: 60 });
        if (free()) g.tell("tot_9", { actor: t, mood: "joy", keep: 4 });
        let f = 0;
        const c = this.on(0.9, 2.45, 2.9);
        yield (dt) => {
          if (!own()) return true;
          f = Math.min(1, f + dt / 2.6);
          const e = ease.inOut(f);
          spot.lerpVectors(up, c, e);
          spot.y += Math.sin(e * Math.PI) * 2;
          tot.pos.copy(spot);
          t.face(Math.atan2(c.x - up.x, c.z - up.z));
          return f >= 1;
        };
        t.stopGestures();
        if (own()) {
          a.sag.kick(-0.5);
          a.feel("love");
          a.gesture("hug", { hold: true });
          g.fx.hearts(spot, 9, 0.6);
          if (free()) g.tell("tot_10", { actor: a, mood: "love", keep: 4 });
        }
      } else if (free()) g.tell("tot_9", { actor: t, mood: "joy", keep: 4 });
      let hug = 2.4;
      const sit = (dt) => {
        time += dt;
        if (own()) {
          this.on(0.9, 2.4 + 0.05 * Math.sin(time * 2) + Math.max(0, a.sag.x) * 3, 2.9, spot);
          tot.pos.copy(spot);
          t.face(a.yaw);
        }
        if (hug > 0 && (hug -= dt) <= 0) a.stopGestures(), a.feel("happy"), t.lookAt(() => p.pos), own() && t.gesture("wave");
      };
      // Her lap is the softest there is, and each hop goes higher than the one before. Whoever does not hop comes to rest
      off.push(g.on("land", (force) => {
        if (force < 0.3 || !this.holds(p.pos) || g.cutscene) return;
        const more = hopped || g.input.down.has("jump");
        hopped = false;
        hops = g.time - last > 2.6 ? 0 : more ? Math.min(5, hops + 1) : Math.min(1, hops - 2);
        last = g.time;
        if (hops < 0) return void a.sag.kick(-0.3);
        spring = 8.4 + 1.25 * hops; // in a moment, when the feet have landed
        a.sag.kick(-0.35 - 0.1 * hops);
        g.audio.sfx("skypuf", { pos: p.pos, gain: 0.45, rate: 1.3 + 0.08 * hops });
        g.fx.puff(p.pos, { n: 6, size: 0.4, color: "#ffffff", y: 0.05 });
        g.stats.cloudhops = (g.stats.cloudhops ?? 0) + 1;
        a.feel("joy");
        if (own()) t.gesture("cheer"), t.squash.kick(4);
        if (hops === 3) this.arch(1.2), (shown = 0), g.audio.sfx(GIGGLE, { pos: spot, gain: 0.7, rate: 1.42 });
        if (hops >= 3) g.fx.burst(p.pos, 14, { y: 0.4, tile: [TILE.star, TILE.spark], colors: SEVEN, size: 0.2, speed: 3, add: 0.3 });
      }));
      // Whoever waves at her gets a rainbow, and whoever sits with her gets a hug
      const near = v3();
      off.push(g.act({
        space: "island", r: 9.5, h: 60, icon: "hand", label: "Vink",
        pos: () => this.on(0, 0, 4.5, near).setY(p.pos.y),
        when: () => hug <= 0 && !this.bowOn && !g.talking && !this.holds(p.pos),
        run: function* () {
          g.hero.face(Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
          g.hero.lookAt(() => b.pos);
          g.hero.gesture("wave");
          yield beat(g, 0.5);
          a.feel("joy");
          a.gesture("wave");
          if (own()) t.gesture("cheer"), t.feel("joy");
          yield beat(g, 0.9);
          a.gesture("open", { hold: true });
          this.arch(1.4);
          shown = 0;
          yield beat(g, 1.2);
          g.hero.lookAt(null);
        }.bind(this),
      }));
      off.push(g.act({
        space: "island", r: 3, h: 60, icon: "heart", label: "Kram", pos: () => p.pos,
        when: () => hug <= 0 && !g.talking && p.grounded && this.holds(p.pos),
        run: function* () {
          const q = p.pos;
          g.hero.face(Math.atan2(b.pos.x - q.x, b.pos.z - q.z));
          g.hero.gesture("hug");
          a.feel("love");
          a.gesture("hug", { hold: true });
          a.sag.kick(-0.25);
          g.audio.sfx("skypuf", { pos: q, gain: 0.5 });
          g.fx.hearts(q, 12, 0.7);
          yield beat(g, 1.8);
          a.stopGestures();
          a.feel("happy");
        },
      }));
      let shown = 0;
      yield (dt) => {
        sit(dt);
        if (g.input.pressed.has("jump")) hopped = true;
        if (spring && p.grounded && p.free) p.bounce(spring, { sound: ["bounce_1", "bounce_2", "bounce_3"][hops % 3] }), (spring = 0);
        if (this.bowOn && (shown += dt) > 9) (this.bowOn = false), (shown = 0), a.stopGestures(), a.feel("happy");
        dry = st.weather.now.rain < 0.12 ? dry + dt : 0;
        const far = Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) > 95;
        return busy() || far || ((dry > 4 || time > 140) && !this.bowOn && !this.holds(p.pos) && p.grounded);
      };
      this.lies = false;
      g.spaces.island.solids.remove(wall);
      wall = null;
      this.bowOn = false;
      if (busy()) return;
      // Home before dinner
      a.stopGestures();
      a.gesture("wave");
      if (own()) {
        t.gesture("wave");
        yield beat(g, 1.2);
        const down = hq.prop.root.position.clone().setY(hq.prop.root.position.y + 4.4),
          s = spot.clone();
        let f = 0;
        t.gesture("fly", { hold: true });
        t.lookAt(null);
        t.face(Math.atan2(down.x - s.x, down.z - s.z));
        yield (dt) => {
          if (!own()) return true;
          f = Math.min(1, f + dt / 2.6);
          const e = ease.inOut(f);
          spot.lerpVectors(s, down, e);
          spot.y += Math.sin(e * Math.PI) * 1.6;
          tot.pos.copy(spot);
          return f >= 1;
        };
        if (own()) g.fx.puff(spot, { n: 8, size: 0.4, color: "#ffffff", y: 0 }), g.audio.sfx("bubble_pop_1", { pos: spot, gain: 0.5, reach: 50 });
      } else yield beat(g, 1.4);
    } finally {
      for (const f of off) f();
      if (wall) g.spaces.island.solids.remove(wall);
      this.lies = this.bowOn = false;
      a.lie = 0.5;
      a.stopGestures();
      t.stopGestures();
      if (own()) (tot.held = tot.always = false), hq.away(tot);
      g.muffin.actor.lookAt(null);
      // In the sight of the child she sails home; otherwise she just is there again
      if (busy()) this.hide();
      else this.leave();
    }
  }
}
