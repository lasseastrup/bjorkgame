// "Der var engang en ø …" The first film of the game: the island in all its colours, the three who lived in them,
// the man who did not care for any of it, and how everything but one small garden became a drawing.
import * as THREE from "three";
import { TILE, TAU, all, atWord, beat, clamp, ease, lerp, over, pick, smooth, v3, yawTo } from "./kit.js";

// In over the sea, across the sunflowers and up to the shop. Flown twice: first in colours, then without them.
const WAY = [
  [[238, 2.4, 134], [150, 9, 104]],
  [[184, 6, 125], [92, 13, 98]],
  [[131, 14, 128], [52, 19, 84]],
  [[87, 22, 112], [18, 24, 40]],
  [[45, 30, 76], [0, 26, 6]],
  [[13, 28.6, 34], [0, 26, -1]],
  [[4.4, 26.3, 15.2], [-0.6, 25.7, -1]],
];
const FRIENDS = ["#7ed957", "#35b8f2", "#ffd02e"]; // the green one, the blue one and the yellow one
const LANE = { x: 77.2, z: 104.1 }; // the camera's place at the end of the lane through the sunflowers

export function* prologue(home) {
  const g = home.game,
    st = home.story,
    gr = g.world.ground,
    cam = g.cam,
    { mos, boble, sol } = st.monsters,
    graa = st.graa,
    ds = st.introDrones ?? [],
    saved = [...gr.owned],
    y = (x, z, h = 0) => gr.heightAt(x, z) + h,
    here = (b, x, z, yaw, h = null) => {
      if (!b) return;
      b.place(x, z, yaw, h, "island");
      b.always = b.actor.fresh = true;
    },
    away = (b) => {
      if (!b) return;
      b.place(0, 0, 0, -50, "none");
      b.held = b.always = b.actor.shown = false;
    };
  let ribbons = [];
  const loops = [];
  yield* g.scene(
    function* () {
      g.hero.shown = false;
      g.muffin.actor.shown = false;
      g.muffin.on = false;
      g.setSpace("island");
      g.player.place(0, 1, 0);
      g.circleOff = true;
      g.circle = 0;
      gr.owned.fill(1);
      gr.rebuild();
      g.mood.hour = 10.2;
      g.mood.snapLight = true;
      g.mood.tune = { set: "title" };
      g.skyColour = 1;
      here(mos, -128.6, 27, 0.75);
      if (mos) mos.actor.hide = 1;

      // --- An island where the colours lived: three ribbons race the camera home
      const path = new THREE.CatmullRomCurve3(WAY.slice(0, 6).map((k) => v3(...k[0])), false, "centripetal"),
        p = v3(),
        d = v3(),
        up = v3(),
        right = v3();
      ribbons = FRIENDS.map((color) => g.fx.ribbon({ points: 90, width: 1.5, life: 1, rainbow: false, color, solid: true }));
      const fly = beat(g, 7.6);
      const trail = over(fly, (t) => {
        const k = t * (5 / 6) + 0.085,
          s = Math.min(1, k);
        path.getPoint(s, p);
        path.getTangent(s, d);
        right.set(-d.z, 0, d.x).normalize();
        up.crossVectors(right, d).normalize();
        ribbons.forEach((r, i) => {
          const a = t * 26 + (i * TAU) / 3,
            R = 2.7 + 1.1 * Math.sin(t * 9 + i * 2),
            o = v3().addScaledVector(right, Math.cos(a)).addScaledVector(up, Math.sin(a));
          r.push(p.x + o.x * R, p.y - 0.6 + o.y * R, p.z + o.z * R, smooth(0, 0.1, t), o);
        });
      });
      const flight = (keys, time, easing) => cam.fly(keys, { time, fov: 50, easing });
      yield* all(g.fade(0, 1.2), g.say("pro_1"), trail, flight(WAY.slice(0, 5), fly, (t) => t));

      // --- Three glimpses of three somebodies
      const told = g.sched.run(g.say("pro_2"));
      yield* green();
      yield* atWord(g, 5);
      away(mos);
      yield* blue();
      yield* atWord(g, 10);
      away(boble);
      yield* yellow();
      yield told;
      yield beat(g, 0.3);
      away(sol);
      yield* grey();
      yield* vacuum();
      yield* drawing();
    }.call(home),
    { frame: false },
  );
  // Whatever was skipped: put the world back exactly as it is now.
  for (const r of ribbons) r.remove?.();
  for (const l of loops) l.stop?.(0.3);
  gr.waves.length = 0;
  gr.owned.set(saved);
  gr.rebuild();
  for (const d of ds) d.remove();
  for (const b of [graa, mos, boble, sol]) away(b);
  if (mos) mos.actor.hide = 0;
  if (sol) sol.actor.sit = 0;
  g.skyColour = null;
  g.circleSize = null;
  g.circleOff = false;
  g.mood.hour = null;
  g.mood.tune = null;
  g.mood.quietAmb = false;
  g.hero.shown = true;
  g.engine.post.u.uFade.value = 1;
  g.mark("prologue");

  /** A stroke of paint comes down out of the sky, once round the place where its owner lives, and in. */
  function* dive(i, x, h, z, time = 0.6) {
    const r = ribbons[i],
      { pos, look } = cam.shot,
      f = v3(look.x - pos.x, 0, look.z - pos.z).normalize(); // away from us; to our right is (-f.z, f.x)
    let last = 0;
    r.width = 0.55;
    r.trail.length = 0;
    r.eye = () => g.engine.camera.position;
    yield* over(beat(g, time), (t) => {
      for (let k = 1; k <= 3; k++) {
        const u = 1 - lerp(last, t, k / 3),
          a = 1.1 + (1 - u) * TAU * 1.15,
          side = Math.cos(a) * 2.6 * u ** 1.1,
          deep = Math.sin(a) * 2.3 * u ** 1.1 + 1.2 * u;
        r.push(x - f.z * side + f.x * deep, h + 3.2 * u ** 1.7, z + f.x * side + f.z * deep, 1);
      }
      last = t;
    });
  }
  function* green() {
    const x = -128.6,
      z = 27,
      h = y(x, z);
    cam.cut([-126.35, h + 0.95, 29.5], [x, h + 0.82, z], 36);
    g.sched.run(cam.move([-126.75, h + 0.85, 29.05], [x, h + 0.86, z], { time: 2.6, fov: 34 }));
    yield* dive(0, x, h + 0.4, z);
    if (!mos) return;
    const a = mos.actor;
    a.hide = 0;
    a.hopStretch(1.6);
    a.feel("joy");
    mos.hop?.(3.4);
    a.lookAt(() => g.engine.camera.position);
    g.fx.burst(v3(x, h + 0.5, z), 30, { y: 0.2, spread: 0.4, speed: 3, size: 0.2, tile: [TILE.leaf, TILE.spark, TILE.star], colors: ["#7ed957", "#c9f29b", "#ffe27a"], life: 1.1, g: 3 });
    g.audio.sfx(["bush_rustle_1", "bush_rustle_2"]);
    g.audio.sfx("mos_giggle_2", { gain: 0.9 });
    yield beat(g, 0.45);
    a.gesture("wave");
  }
  function* blue() {
    if (!boble) return;
    const A = v3(250.5, 0, 28.5),
      B = v3(241.2, 0, 31),
      a = boble.actor,
      h = y(A.x, A.z);
    const sea = Math.max(h, g.space.water?.(A.x, A.z) ?? 0);
    here(boble, A.x, A.z, yawTo(A, B), sea - 2);
    boble.held = true;
    a.feel("joy");
    a.lookAt(null);
    cam.cut([244.2, sea + 0.8, 34.6], [249, sea + 0.8, 29], 40);
    const shot = cam.shot;
    g.sched.run(dive(1, A.x - 0.4, sea, A.z + 0.2, 0.5));
    yield beat(g, 0.42);
    ribbons[1].width = 0.8;
    const splash = (q) => {
      const s = v3(q.x, sea, q.z);
      g.fx.splash?.(s, 1.5);
      g.fx.ring?.(s, { size: 2.6, color: "#ffffff" });
      g.audio.sfx("splash_big", { gain: 0.6 });
    };
    splash(A);
    g.audio.sfx("boble_blub_2", { gain: 0.8 });
    g.sched.run(
      (function* () {
        yield* over(beat(g, 1.55), (t) => {
          boble.pos.set(lerp(A.x, B.x, t), sea - 1.5 + 4.1 * 4 * t * (1 - t) * 0.92, lerp(A.z, B.z, t));
          a.tilt.x = lerp(-0.6, 0.6, t);
          if (cam.shot === shot) shot.look.set(boble.pos.x, Math.max(sea + 0.5, boble.pos.y * 0.7 + (sea + 1) * 0.3 + 0.2), boble.pos.z);
          ribbons[1].push(boble.pos.x, boble.pos.y + 0.3, boble.pos.z, 0.8);
          if (Math.random() < 0.6) g.fx.add({ x: boble.pos.x + Math.random() - 0.5, y: boble.pos.y + 0.2, z: boble.pos.z + Math.random() - 0.5, g: 5, vy: 0.6, life: 0.9, size: 0.14, tile: TILE.drop, color: "#bff0ff", add: 0.5 });
        });
        splash(B);
        a.tilt.x = 0;
      })(),
    );
  }
  function* yellow() {
    const C = LANE,
      h = y(C.x, C.z);
    cam.cut([C.x, h + 1.02, C.z], [C.x + 14.3, h + 1.02, C.z + 10], 40);
    cam.wide = 0;
    if (!sol) return;
    ribbons[2].width = 0.8;
    ribbons[2].eye = () => g.engine.camera.position;
    const a = sol.actor,
      u = v3(14.3, 0, 10).normalize(),
      go = (far, side = 0) => {
        const x = C.x + u.x * far - u.z * side,
          z = C.z + u.z * far + u.x * side;
        return { x, z, y: y(x, z) };
      },
      run = function* (from, to, time, zig = 0) {
        const q = go(from);
        here(sol, q.x, q.z, Math.atan2(-u.x, -u.z));
        sol.held = true;
        let last = q;
        yield* over(beat(g, time), (t) => {
          const e = zig ? 1 - (1 - t) ** 1.35 : t,
            n = go(lerp(from, to, e), Math.sin(t * 17) * zig * (1 - t));
          sol.pos.set(n.x, n.y + Math.abs(Math.sin(t * time * 13)) * 0.32, n.z);
          a.yaw = Math.atan2(n.x - last.x, n.z - last.z);
          a.yawGoal = null;
          last = n;
          ribbons[2].push(n.x, sol.pos.y + 0.5, n.z, 1);
          for (let i = 0; i < 2; i++) g.fx.add({ x: n.x, y: n.y + 0.2 + Math.random() * 0.6, z: n.z, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, g: 1.5, drag: 1, life: 1.5, size: 0.16, tile: pick([TILE.petal, TILE.leaf, TILE.dot]), color: pick(["#ffd02e", "#ffe88a", "#f2a922"]), spin: 4, sway: 0.6 });
        });
      };
    a.lookAt(() => g.engine.camera.position);
    g.audio.sfx("sol_dash_1", { gain: 0.9 });
    yield* run(30, 3.1, 1.55, 1.7);
    // Stops, sits down, really tries ...
    a.yaw = Math.atan2(-u.x, -u.z);
    a.hopStretch(1.2);
    a.sit = 1;
    a.feel("happy");
    g.fx.puff(sol.pos, { color: "#f3e9b8", n: 5, size: 0.28 });
    g.sched.run(cam.move([C.x + 0.5, h + 0.86, C.z + 0.35], [C.x + 14.3, h + 0.6, C.z + 10], { time: 2.4, fov: 36 }));
    yield beat(g, 0.7);
    for (const w of [14, 15, 16]) {
      yield* atWord(g, w);
      a.hopStretch(0.9);
      a.offset.x = (w - 15) * 0.05;
    }
    // ... and is gone
    yield* atWord(g, 17);
    a.sit = 0;
    a.offset.x = 0;
    a.feel("joy");
    g.audio.sfx("sol_dash_2", { gain: 0.9 });
    g.sched.run(
      (function* () {
        yield* run(3.1, 31, 1.05, 0);
        away(sol);
      })(),
    );
    g.fx.puff(sol.pos, { color: "#f3e9b8", n: 7, size: 0.3 });
  }
  /** In the same place, a moment later: a pair of black shoes. */
  function* grey() {
    if (!graa) return;
    const C = LANE,
      u = v3(14.3, 0, 10).normalize(),
      S = { x: C.x + u.x * 3.3, z: C.z + u.z * 3.3 },
      from = { x: S.x + u.z * 1.9, z: S.z - u.x * 1.9 },
      h = y(S.x, S.z),
      a = graa.actor,
      face = (a.headHeight ?? 1.6) + h;
    a.colour = 0;
    g.mood.tune = { set: "graa" };
    here(graa, from.x, from.z, yawTo(from, S));
    a.feel("angry");
    // Shoes ...
    cam.cut([C.x + u.x * 1.3, h + 0.44, C.z + u.z * 1.3], [S.x, h + 0.36, S.z], 40);
    graa.go(S.x, S.z, { speed: 1.5, near: 0.08, face: yawTo(S, C), snap: true });
    yield beat(g, 1.35);
    // ... and all the way up to the hat
    const eye = [S.x - u.x * 1.75, face - 0.3, S.z - u.z * 1.75];
    g.sched.run(cam.move(eye, [S.x, face - 0.03, S.z], { time: 1.9, fov: 33, easing: ease.inOut }));
    const said = g.sched.run(g.say("pro_3"));
    yield* atWord(g, 4);
    // A petal lands on his nose
    a.lookAt(() => g.engine.camera.position);
    const petal = g.fx.add({ x: S.x, y: face + 1, z: S.z, life: 5, size: 0.13, tile: TILE.petal, color: "#ffd02e", spin: 0, out: 0.02 }),
      nose = (k) => v3(S.x - u.x * k, face - 0.02, S.z - u.z * k);
    yield* over(beat(g, 1.25), (t) => {
      const n = nose(0.34);
      petal.x = n.x + Math.sin(t * 7) * 0.22 * (1 - t) * u.z;
      petal.z = n.z - Math.sin(t * 7) * 0.22 * (1 - t) * u.x;
      petal.y = n.y + 0.75 * (1 - t);
      petal.rot = Math.sin(t * 7) * 0.8;
    });
    a.feel("surprised");
    yield* atWord(g, 8);
    a.feel("angry");
    a.gesture("no");
    yield beat(g, 0.32);
    // ... and is snorted away
    petal.vx = -u.x * 0.6 + u.z * 1.6;
    petal.vz = -u.z * 0.6 - u.x * 1.6;
    petal.vy = 1.1;
    petal.g = 2;
    petal.spin = 9;
    petal.x0 = petal.x;
    yield said;
    a.gesture("point");
    g.audio.sfx("machine_horn", { gain: 0.45 });
    cam.shake(0.35);
    yield beat(g, 0.9);
  }
  function* vacuum() {
    const loop = g.audio.sfx("vacuum_loop", { loop: true, gain: 0.55 });
    loops.push(loop);
    away(graa);
    g.mood.tune = { set: "threat" };
    const told = g.sched.run(g.say("pro_4"));
    // --- They come over the sea, and the colours go where they have been
    const n = ds.length;
    for (const d of ds) {
      here(d, 0, 0, 0, -40);
      d.held = true;
      d.brain = null;
      d.actor.scan = 1;
      d.actor.alarm = 0;
    }
    const E = { x: 190, z: 24 }, // here we stand on the beach and look out
      f = v3(35, 0, -30).normalize(),
      e = y(E.x, E.z, 1.5),
      far = (t) => (t < 0.83 ? 78 * (1 - t / 0.83) ** 1.75 : -140 * (t - 0.83)),
      place = (s, side, rise = 0) => v3(E.x + f.x * s - f.z * side, e + rise + (s > 0 ? 1.25 + 0.17 * s : 1.25 - 0.3 * s), E.z + f.z * s + f.x * side);
    const swarm = Array.from({ length: 26 }, (_, i) => ({ s: 14 + ((i * 11) % 17) * 3, side: (((i * 7) % 13) - 6) * 3.4, up: 4 + ((i * 5) % 7) * 1.6 }));
    const dots = swarm.map(() => g.fx.add({ x: 0, y: -60, z: 0, life: 4, size: 0.8, tile: TILE.dot, color: "#3b3f4c", a: 0.85, in: 0.01, out: 0.01 }));
    cam.cut([E.x, e, E.z], [E.x + f.x * 30, e + 5.5, E.z + f.z * 30], 46);
    let sucked = false;
    yield* over(beat(g, 2.8), (t) => {
      const s = far(t);
      ds.forEach((d, i) => {
        const rank = (i + 1) >> 1,
          p = place(s + rank * 3.4, (i % 2 ? 1 : -1) * (rank ? 0.6 + 1.35 * rank : 0.45), Math.sin(t * 30 + i * 2) * 0.1 + (rank ? 0.3 * rank : -0.25));
        d.pos.copy(p);
        d.actor.yaw = Math.atan2(-f.x, -f.z);
        d.actor.yawGoal = null;
        d.actor.tilt.x = 0.3;
      });
      dots.forEach((o, i) => {
        const q = swarm[i],
          p = place(s + q.s, q.side, q.up);
        o.x = o.x0 = p.x;
        o.y = p.y;
        o.z = p.z;
      });
      if (cam.shot && s > 3) {
        const p = place(s, 0);
        cam.shot.look.lerp(v3(p.x, lerp(p.y, e + 4, clamp(s / 60)), p.z), 0.12);
        cam.shot.fov = lerp(56, 44, clamp(s / 40));
      }
      if (!sucked && t > 0.34) {
        sucked = true;
        gr.startWave(E.x + f.x * 62, E.z + f.z * 62, { regions: ["beach"], radius: 240, speed: 58, to: 0 });
        g.skyColour = 0.5;
        g.audio.sfx("sketch_wipe", { gain: 0.8 });
      }
      if (t > 0.8 && t < 0.9) cam.shake(0.3);
    });
    for (const o of dots) o.life = 0;
    gr.waves.length = 0;
    gr.setRegion("beach", 0);
    // --- "Og de sugede": the same lane, the same sunflowers
    yield* atWord(g, 5);
    const C = LANE,
      u = v3(14.3, 0, 10).normalize(),
      D = { x: C.x + u.x * 4.6, z: C.z + u.z * 4.6 },
      h = y(D.x, D.z),
      mouth = v3(D.x, h + 1.05, D.z);
    ds.forEach((d, i) => (d.actor.shown = i < 3));
    cam.cut([C.x, h + 1.25, C.z], [C.x + 14.3, h + 1.3, C.z + 10], 42);
    cam.wide = 0;
    g.sched.run(cam.move([C.x - 0.9, h + 1.35, C.z - 0.63], [C.x + 14.3, h + 1.3, C.z + 10], { time: 2, fov: 44 }));
    g.audio.sfx("drone_scan", { gain: 0.6 });
    const wave = gr.startWave(D.x, D.z, { regions: ["meadow"], radius: 190, speed: 15, to: 0 });
    const off = [[0, 1.0, 0], [4.4, 1.5, 2.6], [8, 1.7, -2.8]];
    const hang = g.sched.run(
      (function* () {
        let t = 0;
        yield (dt) => {
          t += dt;
          ds.slice(0, 3).forEach((d, i) => {
            const [f, e, s] = off[i],
              x = D.x + u.x * f - u.z * s,
              z = D.z + u.z * f + u.x * s;
            d.pos.set(x, y(x, z) + e + 2.4 * Math.exp(-t * 5) + Math.sin(t * 5 + i) * 0.07, z);
            d.actor.yaw = Math.atan2(-u.x, -u.z) + 0.5 * Math.sin(t * 2.6 + i * 2);
            d.actor.tilt.x = 0.12;
          });
          for (let i = 0; i < 5; i++) {
            const a = Math.random() * TAU,
              r = 1.6 + Math.random() * 4.5;
            g.fx.add({ x: D.x + Math.cos(a) * r, y: h + 0.5 + Math.random() * 1.7, z: D.z + Math.sin(a) * r, vx: Math.random() - 0.5, vy: 0.6, vz: Math.random() - 0.5, life: 0.75, size: 0.17, tile: pick([TILE.dot, TILE.petal, TILE.splat]), color: pick(["#ffd02e", "#ffb020", "#7ed957", "#ffe88a"]), home: mouth, homeY: 0, spin: 3, out: 0.1 });
          }
          return false;
        };
      })(),
    );
    yield* atWord(g, 9);
    // --- "... og de sugede": seen from high above
    wave.speed = 54;
    wave.r = Math.max(wave.r, 16);
    g.skyColour = 0.2;
    g.audio.sfx("sketch_wipe");
    cam.cut([122, 46, 164], [84, 2, 104], 46);
    g.sched.run(cam.move([112, 50, 160], [74, 2, 98], { time: 2.6, fov: 46 }));
    yield* atWord(g, 13);
    hang.cancel();
    for (const d of ds) d.actor.shown = false;
    // --- "... og de sugede": up the hill, right to the garden gate
    gr.waves.length = 0;
    for (const id of ["beach", "meadow"]) gr.setRegion(id, 0);
    g.skyColour = 0;
    g.circleOff = false;
    g.circleSize = 13;
    g.circleSnap = true;
    gr.startWave(-14, 330, { from: 190, radius: 470, speed: 98, to: 0 });
    g.audio.sfx("sketch_wipe");
    cam.cut([8, 43, -17], [-3, 14, 38], 52);
    g.sched.run(cam.move([7, 40, -15], [-2, 16, 34], { time: 2.6, fov: 50 }));
    yield told;
    yield* over(beat(g, 1.15), () => {});
    loop.stop(0.9);
  }
  /** The same flight again, over an island that nobody has coloured in. */
  function* drawing() {
    for (const d of ds) away(d);
    gr.waves.length = 0;
    gr.owned.fill(0);
    gr.rebuild();
    g.skyColour = 0;
    g.circleSize = 15;
    g.mood.tune = { set: "explore", gains: { explore_pencil: 0.8 } };
    g.mood.quietAmb = true;
    const time = beat(g, 11.4);
    yield* all(
      cam.fly(WAY.slice(1), { time, fov: 48, easing: (t) => 1 - (1 - t) ** 1.55 }),
      (function* () {
        yield beat(g, 0.35);
        yield* g.say("pro_5");
        yield beat(g, 0.25);
        g.mood.quietAmb = false;
        g.mood.tune = { set: "title" };
        yield* g.say("pro_6");
      })(),
      (function* () {
        yield time - 0.75;
        yield* g.fade(1, 0.8, "#f4efe2");
      })(),
    );
  }
}
