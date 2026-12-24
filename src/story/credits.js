// The closing song, played as a music video: every line gets a picture with the one it is about, a
// name for every new bar of the dance, and at the very end somebody who is not quite asleep.
import { beat, yawTo, over, v3, TILE, ease, race, pick } from "./kit.js";
import { Cue, VERSES, ORDER, COLOUR, BAR } from "./song.js";
import { firework } from "./fireworks.js";
import { item, toss } from "../game/items.js";
import { Ride } from "../game/ride.js";

const right = (yaw) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });

/** What is on stage now: tasks, borrowed bodies and lights are all given back at the next cut. */
class Show {
  constructor(F, cue) {
    this.F = F;
    this.g = F.game;
    this.cue = cue;
    this.tasks = [];
    this.undo = [];
  }
  get cast() {
    return this.F.cast;
  }
  run(gen) {
    const t = this.g.sched.run(gen, "credits");
    this.tasks.push(t);
    return t;
  }
  clear() {
    for (const t of this.tasks.splice(0)) t.cancel();
    for (const u of this.undo.splice(0).reverse()) u();
  }
  light(hour) {
    this.g.mood.hour = hour;
    this.g.mood.snapLight = true;
  }
  /** Somebody comes on, wherever that is. */
  put(b, x, z, yaw = 0, { y = null, held = false, stay = false } = {}) {
    if (!b) return null;
    const a = b.actor;
    b.stop();
    b.brain = null;
    b.held = held;
    b.always = true;
    b.on = true;
    b.wasNear = undefined;
    b.place(x, z, yaw, y, "island");
    a.shown = true;
    a.scaleNow = b === this.g.muffin ? this.g.muffin.size : 1;
    a.offset?.set(0, 0, 0);
    if (b === this.cast.horn) a.sit = a.curl = 0;
    a.lookAt(null);
    a.stopGestures?.();
    a.feel("happy");
    if (b === this.g.muffin) b.mode = "scene";
    if (!stay)
      this.undo.push(() => {
        a.stopGestures?.();
        a.tilt.z = 0;
        a.puppet.talk = 0;
        b.always = false;
        b.space = "none";
      });
    return a;
  }
  /** A camera seen from the one it is about. `at` −1..1 is where in the picture he stands. */
  shoot(a, { yaw = 0.3, dist = 3, h = 0, at = -0.32, fov = 34, look = 0.62, push = 0.12, turn = 0.1, time = 6, pal = null } = {}) {
    const g = this.g,
      H = a.headHeight ?? 0.8,
      cam = g.cam,
      tall = cam.portrait,
      p = pal && tall ? a.pos.clone().lerp(pal.pos, 0.5) : a.pos; // on an upright phone two of them share the middle
    if (pal && tall) dist *= 1.35;
    const view = (k, w) => {
      const q = a.yaw + w,
        D = dist * k * (tall ? 1.5 : 1),
        r = right(q),
        off = tall ? 0 : -at * D * Math.tan((fov * Math.PI) / 360) * (g.engine.camera.aspect || 1.7);
      return [
        [p.x + Math.sin(q) * D, Math.max(p.y + H * look + h * k, g.world.ground.heightAt(p.x + Math.sin(q) * D, p.z + Math.cos(q) * D) + 0.55), p.z + Math.cos(q) * D],
        [p.x + r.x * off, p.y + H * look, p.z + r.z * off],
      ];
    };
    const [c0, l0] = view(1, yaw),
      [c1, l1] = view(1 - push, yaw + turn);
    cam.cut(c0, l0, fov);
    cam.faces = true; // whatever stands in between makes way
    cam.wide = H * 0.5 + 0.5;
    cam.film(dist * (tall ? 1.47 : 0.98), 0.5);
    this.run(cam.move(c1, l1, { time, fov }));
  }
  /** The camera flies; the easing is even, because the next cut comes before it arrives. */
  fly(keys, time, fov = 46) {
    this.run(this.g.cam.fly(keys, { time, fov, easing: (t) => t }));
  }
  /** Calls fn(beat, beat in the bar) on every beat of the waltz from t0 on. */
  beats(t0, fn) {
    const cue = this.cue;
    let n = -1;
    this.run(
      (function* () {
        yield () => {
          const k = Math.floor(((cue.now - t0) / BAR) * 3 + 0.02);
          if (k > n && k >= 0) fn((n = k), k % 3);
          return false;
        };
      })(),
    );
  }
  /** Mouth, body and notes of the ones who sing. */
  sing(list, t0, { sway = 0.1, notes = true, hop = 0.45 } = {}) {
    const cue = this.cue,
      g = this.g;
    list = list.filter(Boolean);
    this.beats(t0, (n, k) => {
      list.forEach((a, i) => {
        if ((k + i) % 3 === 0) a.hopStretch?.(hop);
        if (notes && (n + i) % 3 === 0) g.fx.notes(a.pos, (a.headHeight ?? 0.8) + 0.1, 1, a.songColour ?? "#ffe0b0");
      });
    });
    this.run(
      (function* () {
        yield () => {
          const t = ((cue.now - t0) / BAR) * 3;
          list.forEach((a, i) => {
            a.tilt.z = Math.sin((t * Math.PI) / 3 + i * 0.5) * sway;
            a.puppet.talk = 0.2 + 0.65 * Math.pow(Math.abs(Math.sin((t + (i % 2) * 0.15) * Math.PI)), 0.8);
          });
          return false;
        };
      })(),
    );
  }
}

/** All pictures: when, for how long, what. */
function* pictures(S, k, end) {
  const F = S.F,
    g = S.g,
    st = F.story,
    cam = g.cam,
    ui = g.ui,
    gr = g.world.ground,
    pets = st.home.pets.b,
    M = st.home.mormor,
    G2 = st.graa,
    P = g.player,
    hero = g.hero;
  const v1 = k.verse1 ?? 5.55,
    v2 = k.verse2 ?? 27.37,
    dance = k.dance ?? 49.19,
    v3t = k.verse3 ?? 60.1,
    tag = k.tag ?? 81.92;
  const name = (big, id, o = {}) => ui.bill({ big, color: COLOUR[id] ?? o.color ?? "#ffffff", ...o });
  for (const id of ORDER) if (S.cast[id]) S.cast[id].actor.songColour = COLOUR[id];
  const childAt = (x, z, yaw) => {
    P.place(x, z, yaw);
    hero.shown = true;
    hero.stopGestures();
    hero.feel("joy");
    S.undo.push(() => (hero.shown = false));
  };

  yield [0, () => {
    S.light(7.5);
    S.fly([[[-60, 26, 236], [6, 22, 0]], [[-34, 40, 190], [4, 20, 0]], [[6, 46, 146], [2, 20, 0]]], v1 + 0.5, 44);
    ui.bill({ at: "middle", big: "Pote & Magi", lines: ["Et eventyr om at give verden sine farver tilbage"], color: "#ffb3d4" });
  }];
  // --- Verse 1 ---
  yield [v1, () => {
    // Red as an apple. The apple tree has one too many.
    S.light(9.2);
    const a = S.put(g.muffin, 7.6, -8.6, 0.5),
      t0 = v1;
    S.shoot(a, { yaw: 0.22, dist: 2.7, h: 0.12, at: -0.36, time: 4 });
    name("Muffin", "muffin");
    S.sing([a], t0);
    const ap = item("apple", 1.5);
    S.undo.push(() => ap.removeFromParent());
    a.lookAt(() => ap.position);
    ap.position.set(7.8, a.pos.y + 3, -8.5);
    S.run(
      (function* () {
        yield 0.35;
        yield* toss(g, ap, ap.position.clone(), () => v3(a.pos.x + 0.1, a.pos.y + a.headHeight * 0.72, a.pos.z + 0.1), { time: 0.85, height: 0.1, spin: 4 });
        g.audio.sfx("muffin_munch", { gain: 0.6 });
        a.hopStretch(1);
        a.feel("love");
        for (let i = 0; i < 14; i++) g.fx.add({ x: a.pos.x + 0.1, y: a.pos.y + a.headHeight * 0.7, z: a.pos.z + 0.1, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 2, g: 7, life: 0.9, size: 0.1, tile: TILE.crumb, color: pick(["#e8303c", "#fff2d0", "#ff8a7a"]), add: 0, spin: 6 });
      })(),
    );
  }];
  yield [v1 + 2 * BAR, () => {
    // Blue as a lake: she skips across it like a flat stone
    S.light(10.4);
    const b = S.cast.boble,
      a = S.put(b, -47, 103, 0.35, { y: 3, held: true }),
      t0 = v1 + 2 * BAR;
    name("Boble", "boble", { at: "left" });
    cam.cut([-37, 4.1, 113.5], [-39.5, 4.3, 101], 42);
    S.run(cam.move([-38.2, 3.8, 112.4], [-37, 4.3, 101], { time: 3.4, fov: 40 }));
    if (!a) return;
    S.sing([a], t0, { hop: 0 });
    let last = 0;
    S.run(
      (function* () {
        yield () => {
          const t = Math.max(0, (S.cue.now - t0) / BAR),
            u = t % 1;
          a.pos.set(-46 + t * 5.4, 3 + 1.9 * 4 * u * (1 - u), 103.4);
          if (Math.floor(t) > last) {
            last = Math.floor(t);
            g.fx.splash?.({ x: a.pos.x, y: 3.02, z: a.pos.z }, 1.4);
            g.fx.ring({ x: a.pos.x, y: 3.03, z: a.pos.z }, "#e8fbff", 2.6, 0.06, 1.2);
            g.audio.sfx("boble_blub_2", { gain: 0.3 });
          }
          return false;
        };
      })(),
    );
  }];
  yield [v1 + 4 * BAR, () => {
    // Green as a forest on a little island: which of these is somebody?
    S.light(10.6);
    const t0 = v1 + 4 * BAR,
      a = S.put(S.cast.mos, -126, 26, 0.5);
    name("Mos", "mos");
    if (!a) return;
    const hills = (st.quests.forest.hills ?? []).slice(0, 5).map((h, i) => S.put(h, -126 + Math.sin(0.5 + Math.PI + (i - 2) * 0.62) * 1.9, 26 + Math.cos(0.5 + Math.PI + (i - 2) * 0.62) * 1.9, i));
    a.hide = 1;
    S.shoot(a, { yaw: 0.12, dist: 4, h: 0.35, at: -0.3, time: 7, push: 0.25 });
    S.beats(t0, (n) => {
      hills[(n * 2) % 5]?.wiggle?.(1);
      if (n === 4) {
        a.hide = 0;
        S.cast.mos.hop(4.6);
        a.feel("joy");
        a.gesture("cheer");
        g.audio.sfx("mos_giggle_2", { gain: 0.5 });
        g.fx.burst(a.pos, 30, { y: 0.5, tile: TILE.leaf, colors: ["#7fc04a", "#b8dc6a", "#4f9a3a"], size: 0.22, speed: 2.6, add: 0, g: 3, life: 1.6 });
      }
    });
    S.sing([a], t0, { notes: false });
  }];
  yield [v1 + 8 * BAR, () => {
    // Yellow as a sun that gets up again
    S.light(6.35);
    const t0 = v1 + 8 * BAR,
      d = g.world.sky.sunAt(6.35),
      n = Math.hypot(d.x, d.z) || 1,
      s = { x: d.x / n, z: d.z / n },
      x = 88,
      z = 116,
      seat = item("stump", 1.7),
      y = gr.heightAt(x, z),
      a = S.put(S.cast.sol, x, z, Math.atan2(-s.x, -s.z), { y: y + 0.78, held: true });
    seat.position.set(x, y, z);
    g.root.add(seat);
    S.undo.push(() => seat.removeFromParent());
    name("Sol", "sol", { at: "left" });
    if (!a) return;
    a.sit = 1;
    a.feel("sleepy");
    S.undo.push(() => (a.sit = 0));
    S.shoot(a, { yaw: -0.2, dist: 3.4, h: 0.02, at: 0.3, time: 7, push: 0.1, look: 0.6, fov: 38 });
    S.beats(t0, (k) => {
      if (k === 6) {
        a.sit = 0;
        a.feel("joy");
        a.flare = 1;
        a.hopStretch(1.2);
        a.gesture("cheer");
        g.audio.sfx("sol_dash_1", { gain: 0.45 });
        g.fx.burst(a.pos, 34, { y: 0.8, tile: [TILE.spark, TILE.star], colors: ["#ffe27a", "#fff2c0", "#ffb03c"], size: 0.3, speed: 4, add: 0.9, life: 1.2 });
      }
    });
    S.sing([a], t0);
  }];
  const everybody = (yaw = null) => {
    F.yard();
    for (const id of ORDER) {
      const b = S.cast[id];
      if (!b) continue;
      if (yaw !== null) b.actor.yaw = yaw;
      S.undo.push(() => {
        b.always = false;
        b.space = "none";
        b.actor.tilt.z = 0;
        b.actor.puppet.talk = 0;
        b.actor.stopGestures?.();
      });
    }
    S.undo.push(() => {
      M.always = false;
      M.space = "none";
      M.actor.stopGestures();
    });
    return ORDER.map((id) => S.cast[id]?.actor).filter(Boolean);
  };
  yield [v1 + 12 * BAR, () => {
    // The colours come when I get a friend
    S.light(9.6);
    g.world.sky.rainbow = 1;
    const t0 = v1 + 12 * BAR,
      all = everybody();
    childAt(7.5, 7.0, Math.PI / 2 + 0.1);
    name(g.state.name || "Dig", null, { over: "… og", color: "#ffb3d4", at: "sky" });
    cam.cut([10.6, 25.35, 7.9], [7.4, 24.8, 5.8], 42);
    cam.faces = true;
    S.run(cam.move([19.5, 28.6, 9.6], [6.5, 25.6, 3.2], { time: 5.6, fov: 44 }));
    hero.gesture("cheer");
    S.beats(t0, (n, b) => {
      if (n % 6 === 3) hero.gesture(pick(["cheer", "wave"]));
      if (b === 0) hero.hopStretch(0.5);
    });
    S.sing(all, t0);
  }];
  // --- Verse 2 ---
  yield [v2, () => {
    // White as the snow that falls so softly
    g.world.sky.rainbow = 0;
    S.light(12.8);
    const a = S.put(S.cast.fnug, -92, -108, 0.9);
    name("Fnug", "fnug");
    if (!a) return;
    a.shy = 0;
    S.shoot(a, { yaw: 0.1, dist: 6.6, h: 0.1, at: -0.32, time: 7, push: 0.18 });
    const flake = v3(a.pos.x + 0.5, a.pos.y + 5, a.pos.z + 2.4);
    a.lookAt(() => flake);
    S.beats(v2, () => {
      for (let i = 0; i < 16; i++) g.fx.add({ x: a.pos.x + (Math.random() - 0.5) * 12, y: a.pos.y + 4.5 + Math.random() * 2, z: a.pos.z + (Math.random() - 0.3) * 9, vy: -1.1, sway: 0.9, life: 6, size: 0.1 + Math.random() * 0.16, tile: TILE.flake, color: "#ffffff", spin: 1 });
    });
    S.run(
      (function* () {
        let t = 0;
        yield (dt) => {
          t += dt;
          flake.y = a.pos.y + 5 - t * 0.95;
          flake.x = a.pos.x + 0.5 + Math.sin(t * 1.7) * 0.5;
          if (t > 3.4) return true;
          return false;
        };
        a.lookAt(null);
        a.feel("love");
        a.gesture("wave");
        g.audio.sfx("stardust_5", { gain: 0.25 });
      })(),
    );
    S.sing([a], v2, { hop: 0.3 });
  }];
  yield [v2 + 4 * BAR, () => {
    // Funny as a carrot, round as a bun
    S.light(18.6);
    const t0 = v2 + 4 * BAR,
      q = st.quests.bog.stage ?? { x: 122, y: 1.5, z: -102 },
      a = S.put(S.cast.prut, q.x, q.z, yawTo(q, st.quests.bog.start ?? { x: 122, z: -90 }));
    name("Prut", "prut", { at: "left" });
    if (!a) return;
    S.shoot(a, { yaw: -0.16, dist: 3.9, h: 0.1, at: 0.32, time: 7, push: 0.12 });
    S.beats(t0, (n, b) => {
      if (n === 1 || n === 7) a.tipHat?.();
      if (b === 0 && n > 0) {
        a.toot?.(1);
        g.audio.sfx(["prut_1", "prut_2", "prut_3"], { gain: 0.35 });
        g.fx.puff(a.pos, { color: pick(["#ffb066", "#ffd89a", "#c8e88a"]), n: 9, size: 0.45, y: 0.3, speed: 1.4, up: 0.7 });
      }
      if (n === 6) g.fx.confetti(v3(a.pos.x, a.pos.y, a.pos.z), 50, 2.4, 4);
    });
    S.sing([a], t0, { sway: 0.16 });
  }];
  yield [v2 + 8 * BAR, () => {
    // Purple as the night, where the stars live
    S.light(21.3);
    const b = S.cast.horn;
    name("Skyggehorn", "horn");
    if (!b) return;
    const y0 = 0.7,
      dir = { x: Math.sin(y0), z: Math.cos(y0) },
      from = v3(-40, 66, -30);
    const a = S.put(b, from.x, from.z, y0, { y: from.y, held: true });
    P.place(from.x, from.z, y0, from.y);
    hero.shown = true;
    const ride = new Ride(g, b, { yaw: y0 });
    ride.pos.copy(from);
    let t = 0,
      flapped = 0;
    ride.auto = (r, dt) => {
      t += dt;
      r.pos.set(from.x + dir.x * t * 9, from.y + Math.sin(t * 1.1) * 1.4, from.z + dir.z * t * 9);
      r.yaw = y0 + Math.sin(t * 0.7) * 0.08;
      r.pitch = Math.cos(t * 1.1) * 0.12;
      r.bank = Math.sin(t * 0.7) * 0.16;
      r.v = 12;
      if (t > flapped + 1.36) (flapped = t), a.flapNow?.(1);
    };
    ride.begin();
    S.undo.push(() => {
      ride.end();
      a.fly = 0;
      a.pitch = a.bank = 0;
      hero.shown = false;
      hero.tilt.x = hero.tilt.z = 0;
    });
    // Alongside, a little in front: the moon and all the stars behind them
    const side = right(y0);
    const view = (k) => [
      [ride.pos.x + dir.x * (6.4 - k) + side.x * (7.6 - k), ride.pos.y - 0.9 + k * 0.6, ride.pos.z + dir.z * (6.4 - k) + side.z * (7.6 - k)],
      [ride.pos.x + dir.x * 1.4 + side.x * 0.4, ride.pos.y + 1.7, ride.pos.z + dir.z * 1.4 + side.z * 0.4],
    ];
    cam.cut(...view(0), 46);
    cam.film(10, 0.12);
    const shot = cam.shot;
    S.run(
      (function* () {
        yield () => {
          if (cam.shot !== shot) return true;
          const [p, l] = view(t * 0.28);
          shot.pos.set(...p);
          shot.look.set(...l);
          return false;
        };
      })(),
    );
  }];
  yield [v2 + 12 * BAR, () => {
    // The world is bigger than anybody thinks: these stones have toenails
    S.light(8.3);
    const t0 = v2 + 12 * BAR,
      toes = st.place.at.toes;
    name("Holger", null, { color: "#ffe9a8", at: "left" });
    S.fly([[[201.5, 3.0, 61], [192.6, 1.7, 53.4]], [[210, 12, 70], [180, 2, 46]], [[244, 52, 92], [96, 6, 20]]], 4 * BAR + 0.7, 48);
    S.beats(t0, (n, b) => {
      if (b === 0) toes?.wiggle?.(undefined, 6);
    });
  }];
  // --- The dance: a bar for each ---
  const party = [
    ["Mormor", M, [2.4, 3.3, 0.5], "#ff9d8c", {}],
    ["Georg", G2, [5.4, 1.6, 1.0], "#ffb066", { over: "før: Hr. Grå" }],
    ["Bølle", pets.boelle, [-2.2, 3.5, 0.15], "#e8b070", {}],
    ["Nulle", pets.nulle, [-6.2, 1.4, -0.3], "#fff0dc", {}],
    ["Pip og Pop", pets.pip, [7.4, 0.4, 1.0], "#ffd0a0", {}],
    ["Frumis", pets.frumis, [0.4, 2.6, 0.1], "#ffc27a", {}],
    ["Kaptajn Klo", pets.kaptajn, [3.1, 5.4, 0.25, 1.32], "#8fe0a0", {}],
    ["Snuserne", null, [0, 0, 0], "#c9b6ff", { over: "nu med maling" }],
  ];
  for (const [i, [big, b, at, color, o]] of party.entries())
    yield [dance + i * BAR, () => {
      if (!i) S.light(10.2);
      ui.bill({ big, color, at: i % 2 ? "left" : "right", ...o });
      const t0 = dance + i * BAR;
      if (!b) {
        // Three small vacuum cleaners who have found out what the other end of the hose is for
        const list = (g.drones?.list ?? []).slice(0, 3),
          home0 = list.map((d) => [d.pos.x, d.pos.z]);
        list.forEach((d, j) => {
          d.befriend();
          const on = d.on,
            a = S.put(d, 2.6 + j * 1.25, 4.4 - Math.abs(j - 1) * 0.5, 0.35, { y: 25.1 + (j % 2) * 0.35, held: true, stay: true });
          S.undo.push(() => {
            d.held = d.always = false;
            d.on = on;
            d.place(home0[j][0], home0[j][1], 0, null, "island");
          });
          S.beats(t0, () => {
            const c = g.fx.next();
            for (let q = 0; q < 9; q++) g.fx.add({ x: a.pos.x, y: a.pos.y + 0.2, z: a.pos.z, vx: (Math.random() - 0.5) * 3.4, vy: 1.4 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 3.4, g: 5, life: 1.2, size: 0.3, tile: TILE.splat, r: c.r, gg: c.g, b: c.b, add: 0.15 });
          });
        });
        if (list[1]) S.shoot(list[1].actor, { yaw: -0.2, dist: 5, h: 0.05, at: 0.3, time: 2, look: 0.3 });
        return;
      }
      const a = S.put(b, at[0], at[1], at[2], at[3] ? { y: gr.heightAt(at[0], at[1]) + at[3], held: true } : {});
      a.knitting = 0;
      a.lying = 0;
      if (b === G2) (a.colour = 1), (a.holding = null);
      const pair = [a];
      if (b === pets.pip) pair.push(S.put(pets.pop, at[0] - 0.42, at[1] + 0.34, at[2] + 0.3));
      // They hop on every beat: from the floor to the top of the hop, with a little air
      const H = a.headHeight ?? 0.6,
        top = Math.min(H * 1.45, H + 0.38) + (b === pets.kaptajn ? 0.1 : b === G2 ? 0.16 : 0.32);
      S.shoot(a, { yaw: i % 2 ? -0.24 : 0.24, dist: Math.max(1.5, H * 2.9, (top + 0.26) / 0.65), at: i % 2 ? 0.3 : -0.3, h: 0.02, time: 2, look: top / 2 / H, fov: 36, pal: pair[1] });
      a.feel("joy");
      if (b === M || b === G2) a.gesture(b === M ? "cheer" : "laugh");
      if (b === pets.kaptajn) a.squawk?.();
      S.beats(t0, (n) => {
        for (const w of pair) w.hopStretch?.(0.9);
        if (n < 3 && b !== pets.kaptajn) b.hop(b === M || b === G2 ? 2.2 : 3);
      });
    }];
  // --- Verse 3: over the island, and who made it ---
  const views = [
    [0, 4, 10.6, [[[-60, 13, 152], [-34, 5, 96]], [[-30, 11, 138], [30, 9, 118]], [[8, 14, 142], [70, 8, 124]]], { over: "Idéen", big: "Bjørk", color: "#ffb3d4", lines: ["Hjælp dyrene. Få magi.", "Fang mærkelige monstre.", "Og pas på kælderen,", "når dronerne kommer!"] }],
    [4, 4, 14.2, [[[252, 12, 44], [200, 3, 4]], [[234, 9, 10], [194, 7, -34]], [[214, 15, -14], [190, 13, -46]]], { over: "Farvesangen", big: "synges af alle, der vil", small: true, color: "#ffe27a", at: "left" }],
    [8, 4, 13.2, [[[40, 52, -152], [-70, 46, -112]], [[-20, 74, -84], [-104, 54, -126]], [[-66, 84, -60], [-108, 58, -130]]], { over: "Musikken", big: "er spillet på rigtige instrumenter", small: true, color: "#bfe6ff", lines: ["fra Versilian Community Sample Library"] }],
    [12, 4, 22.7, [[[25, 12.4, -158], [9, 11, -177]], [[12, 12.8, -155], [9.5, 11, -177]], [[-3, 13.4, -159], [11, 11, -178]]], { over: "Stemmerne", big: "er lavet på en computer", small: true, color: "#c9f0a8", at: "left", lines: ["med ElevenLabs", "Bygget med three.js og Blender"] }],
  ];
  for (const [bar, n, hour, keys, bill] of views)
    yield [v3t + bar * BAR, () => {
      S.light(hour);
      S.fly(keys, n * BAR + 0.6);
      ui.bill(bill);
    }];
  // --- The end ---
  yield [tag, () => {
    S.light(17.6);
    cam.cut([58, 13, 14], [39, 13.4, 5.6], 44);
    S.run(cam.move([54, 12, 12], [38.6, 12.8, 5.2], { time: 7, fov: 42 }));
    ui.bill({ big: "Ingen monstre kom til skade", small: true, color: "#c9f0a8", lines: ["En bakke fik ondt i næsen"] });
    g.audio.sfx("snore_in", { gain: 0.35, delay: 0.6 });
    g.audio.sfx("snore_out", { gain: 0.35, delay: 2.6 });
    for (let i = 0; i < 4; i++) g.fx.add({ x: 41, y: 13, z: 5, vy: 0.8, vx: 0.4, sway: 0.7, life: 3.6, size: 1.2, tile: TILE.zed, color: "#fff2d0", add: 0.2, delay: 2.4 + i * 0.6 });
  }];
  yield [tag + 4 * BAR, () => {
    S.light(20.15);
    const t0 = tag + 4 * BAR,
      list = everybody();
    childAt(7.5, 7.0, Math.PI / 2 + 0.05);
    const gm = S.put(G2, 5.4, 6.1, Math.PI / 2);
    G2.actor.colour = 1;
    G2.actor.holding = null;
    list.push(M.actor, gm);
    cam.cut([11.6, 25.4, 7.4], [6.6, 25.2, 5.4], 48);
    cam.faces = true;
    S.run(cam.move([22.5, 27.4, 9.4], [5.4, 26.6, 4.2], { time: 8, fov: 46 }));
    ui.bill({ over: "Tak", big: "til dig, der malede det hele", small: true, color: "#ffb3d4", at: "sky" });
    for (const a of [...list, hero]) a.lookAt(() => cam.pos), a.feel("joy");
    let next = 0;
    S.beats(t0, (n) => {
      if (n % 4 === 0) for (const a of [...list, hero]) if (Math.random() < 0.6) a.gesture?.(pick(["wave", "cheer"]));
      if (n >= next) {
        next = n + 1 + Math.floor(Math.random() * 2);
        firework(g, v3(-28 - Math.random() * 40, 46 + Math.random() * 14, -34 + Math.random() * 62), 1.7);
      }
    });
    S.sing(list, t0, { notes: false, hop: 0.4 });
  }];
  yield [end - 9.4, () => {
    S.light(22.6);
    hero.shown = false;
    cam.cut([92, 17, 40], [14, 26, 2], 40);
    S.run(cam.move([84, 16, 36], [14, 26, 2], { time: 10, fov: 39 }));
    ui.bill({ big: "Slut", color: "#ffffff", at: "left" });
    const H = F.hill,
      T = F.giant?.actor;
    if (!T) return;
    // … or what?
    H.begin();
    H.rise = 0;
    T.awake = 0;
    S.undo.push(() => {
      H.rise = 0;
      H.end();
      T.awake = 0;
    });
    S.run(
      (function* () {
        yield beat(g, 2.6);
        g.audio.sfx("rumble_loop", { gain: 0.25 });
        g.sched.run(over(beat(g, 1.6), (t) => (H.quake = 0.25 * Math.sin(t * Math.PI))));
        yield* over(beat(g, 1.6), (t) => (H.rise = 15 * t), ease.out);
        T.awake = 0.75;
        yield beat(g, 0.75);
        T.wink.t = 0;
        g.audio.sfx("stardust_7", { gain: 0.5 });
        ui.bill({ big: "… eller hvad?", color: "#ffe27a", at: "left" });
        yield beat(g, 1.5);
        T.awake = 0;
        yield* over(beat(g, 1.4), (t) => (H.rise = 15 * (1 - t)), ease.inOut);
      })(),
    );
  }];
}

/** The whole song. `from` starts somewhere in the middle (to look at one picture while building it). */
export function* credits(F, from = 0) {
  const g = F.game,
    st = F.story,
    cam = g.cam,
    p = g.player;
  yield* g.scene(
    (function* () {
      g.hero.shown = false;
      g.muffin.actor.shown = false;
      g.mood.tune = { set: null, fade: 0.8 };
      const cue = new Cue(g, "credits");
      cue.t = from;
      const k = cue.s.markers ?? {},
        end = cue.s.duration || 105.6,
        S = new Show(F, cue);
      const words = g.sched.run(
        (function* () {
          for (const [list, t0] of [[VERSES[0], k.verse1 ?? 5.55], [VERSES[1], k.verse2 ?? 27.37], [VERSES[0], k.verse3 ?? 60.1]])
            for (const [bar, n, text, c] of list) {
              if (t0 + (bar + n) * BAR < from) continue;
              yield* cue.at(t0 + bar * BAR - 0.1);
              g.ui.lyric(text, c, n * BAR);
              if (bar + n >= 16) {
                yield* cue.at(t0 + (bar + n) * BAR);
                g.ui.lyric(null);
              }
            }
        })(),
        "lyrics",
      );
      try {
        const list = [...pictures(S, k, end)];
        yield* race(
          (function* () {
            for (const [i, [t, show]] of list.entries()) {
              if ((list[i + 1]?.[0] ?? end) <= from) continue;
              yield* cue.at(t);
              S.clear();
              show();
            }
            yield* cue.at(end - 0.8);
          })(),
          (function* () {
            // Only somebody who has heard it before is in a hurry
            yield () => g.fast || g.rush > 1;
          })(),
        );
        g.ui.lyric(null);
        yield* g.fade(1, beat(g, 1.2));
        cue.s.stop(1);
      } finally {
        words.cancel();
        S.clear();
        g.ui.bill(null);
        g.ui.lyric(null);
      }
    })(),
  );
  g.hero.shown = true;
  g.muffin.actor.shown = true;
  g.world.sky.rainbow = 0;
  g.mood.hour = null;
  g.mood.snapLight = true;
  g.mood.tune = null;
  // Everybody back where they live
  const home = st.home;
  for (const n of Object.keys(home.pets.b)) home.pets.settle(n);
  home.mormor.always = false;
  home.mormor.at(home.shop.spot("mormor"));
  home.mormor.space = "shop";
  home.mormor.wasNear = undefined;
  home.residents();
  const o = home.outside;
  p.place(o.x, o.z, 0);
  g.muffin.mode = "follow";
  g.muffin.beside();
  cam.behind(0);
  cam.release(0);
  cam.snap();
  yield* g.fade(0, 1.2);
}
