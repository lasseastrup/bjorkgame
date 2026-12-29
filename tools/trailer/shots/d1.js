// Nine monsters, one after another: each of them does the one thing only they can do
F.calm(10.6); stage(0.2); g.setSpace("island"); paint(1); sky(1);
const { HUNTS } = await import("/src/story/hunts/index.js"), hunt = (id) => HUNTS.find((q) => q.id === id);
let choose = null; g.ui.powers = (l, f) => { choose = f; };
let fx = null, fxT = 0;
const effect = (id, a) => { const H = hunt(id); fxT = 0; fx = H.effect(g, a, st.powers); F.onFrame = () => { fxT += F.speed / F.fps; fx?.step?.(F.speed / F.fps, { T: 99, t: fxT }); }; return fx; };
const end = () => { F.onFrame = null; const f = fx; fx = null; try { f?.(); } catch (q) { F.notes.push("stop: " + q.message); } };
const set = (name, x, z, yaw) => { const b = here(name, x, z, yaw), a = b.actor; a.scaleNow = hunt(name).power.size ?? 1; b.solid = false; a.lookAt(null); a.feel("joy"); return b; };
go((function* () {
  const X = 0.4, Z = 15.6; // the path in front of the house
  if (want("d1")) {
    clear(); hour(10.2); const y = hgt(X, Z), f = round(X, y, Z, 0.35); child(...(([x, , z]) => [x, z])(f(0, -0.55, 0)), 0.35); mu.actor.shown = false;
    const q = f(0, 0.6, 0), b = set("nogen", q[0], q[2], 0.2); b.actor.gesture("wave"); g.brush.away = true;
    F.look((t) => ({ pos: f(3.0 - 0.2 * t, 0.25, 0.75), look: f(0, 0.05, 0.56), fov: 40 }));
    yield* F.skip(1);
    yield* F.roll("d1", 2.6, (t, k, i) => { if (i === 2) F.speak(b.actor, "ing_4", { from: 0.1, to: 1.4 }); if (i === 12) effect("nogen", b.actor); if (i === 14) hero.feel("surprised"), hero.gesture("gasp"); if (i === 44) p.walkTo(...(([x, , z]) => [x, z])(f(0.6, -2.6, 0)), { speed: 2.2 }); });
    end(); p.auto = null;
  }
  if (want("d2")) {
    // The smallest one right in front of the lens, giving orders, and behind her somebody who gets as big as the house
    clear(); hour(11); const x = 0.5, z = 15.2, y = hgt(x, z), L = [2.2, 19.6], ly = hgt(...L); child(x, z, 0.36); mu.actor.shown = false; g.brush.away = true;
    const b = set("bette", 1.42, 18.7, 0.3), puff = g.fx.puff; g.fx.puff = (at, o) => puff.call(g.fx, at, { ...o, n: Math.ceil(o.n / 2), size: o.size * 0.3 }); // the boots are the best of it
    F.look((t) => ({ pos: [L[0], ly + 0.24, L[1]], look: [x - 0.35, y + lerp(0.62, 1.86, F.ease(t / 1.9)), z], fov: lerp(46, 61, F.ease(t / 1.9)), nearest: 0.2 }));
    yield* F.skip(1);
    F.speed = 1.15; hero.feel("joy");
    yield* F.roll("d2", 2.6, (t, k, i) => { if (i === 0) effect("bette", b.actor), hero.gesture("cheer"); if (i === 0 || i === 21 || i === 41) b.actor.gesture("command"); if (i === 40) hero.gesture("cheer"); });
    F.speed = 1; end(); yield* F.skip(1.2); p.size = 1; g.fx.puff = puff;
  }
  if (want("d3")) {
    clear(); hour(11.5); const x = 4.6, z = 16.4, y = hgt(x, z), f = round(x, y, z, 0.1); child(x, z, 0.1); mu.actor.shown = false; g.brush.away = true;
    const q = f(-0.15, 1.35, 0), b = set("magne", q[0], q[2], -0.25);
    F.look((t) => ({ pos: f(3.4 - 0.2 * t, 0.55, 0.85), look: f(0, 0.5, 0.62), fov: 42 }));
    yield* F.skip(0.6); effect("magne", b.actor); yield* F.skip(0.8);
    yield* F.roll("d3", 2.8, (t, k, i) => { if (i === 6) b.actor.gesture("cheer"); if (i === 30) hero.feel("surprised"); if (i === 60) hero.feel("joy"), hero.gesture("laugh"); });
    end(); yield* F.skip(0.5);
  }
  if (want("d5")) {
    clear(); hour(10); const x = -2.5, z = 17.5, y = hgt(x, z), f = round(x, y, z, 0); child(x, z, 0.1); mu.actor.shown = false; g.brush.away = true;
    const q = f(1.25, -0.62, 0), b = set("ogsaa", q[0], q[2], 0.1); g.cam.yaw = 0;
    F.look((t) => ({ pos: f(4.0 - 0.15 * t, 0.15, 0.95), look: f(0, 0.02, 0.62), fov: 46 }));
    yield* F.skip(0.8); hero.feel("surprised"); effect("ogsaa", b.actor);
    yield* F.roll("d5", 3.2, (t, k, i) => { if (i === 30) hero.feel("joy"), hero.gesture("wave"); });
    end(); yield* F.skip(0.6);
  }
  if (want("d4")) {
    clear(); hour(10.9); const x = 9.5, z = 15.5, y = hgt(x, z), f = round(x, y, z, 0.15), H = g.holes; mu.actor.shown = false; g.brush.away = true;
    const q = f(-0.7, 0.1, 0), b = set("hulda", q[0], q[2], 0.15), A = f(0.25, -1.35, 0), B = f(0.3, 1.35, 0), s0 = f(0.1, -2.9, 0), w = f(1.05, 0.05, 0);
    child(s0[0], s0[2], yawTo({ x: s0[0], z: s0[2] }, { x: A[0], z: A[2] })); hero.feel("joy");
    const hA = H.open(A[0], A[2], { r: 0.62, quiet: true, now: true, traps: false }), hB = H.open(B[0], B[2], { r: 0.62, quiet: true, now: true, traps: false });
    const m0 = f(0.2, -4.4, 0); muffin(m0[0], m0[2], 1.6); mu.held = true;
    F.look((t) => ({ pos: f(4.9 - 0.15 * t, 0.1, 1.35), look: f(0, 0.05, 0.85), fov: 46 }));
    yield* F.skip(0.9);
    b.actor.gesture("point");
    const trip = (body, act, t, from, up, land, size = 1) => {
      const flo = (q) => hgt(q[0], q[2]);
      if (t < 0) return;
      if (t < 0.4) { const k = t / 0.4; body.pos.set(lerp(from[0], A[0], k), lerp(flo(from), y, k) + 4 * 0.55 * k * (1 - k), lerp(from[2], A[2], k)); }
      else if (t < 0.72) { const k = (t - 0.4); body.pos.set(A[0], y - 2 * k - 9 * k * k, A[2]); }
      else if (t < 0.84) { body.pos.set(B[0], y - 3, B[2]); act.shown = false; }
      else if (t < 1.72) { act.shown = true; const k = (t - 0.84) / 0.88, u = 0.5, e = F.smooth(0.3, 1, k), pk = y + up; body.pos.set(lerp(B[0], land[0], e), k < u ? lerp(y - 1.1, pk, 1 - (1 - k / u) ** 2) : lerp(pk, flo(land), ((k - u) / (1 - u)) ** 2), lerp(B[2], land[2], e)); }
      else body.pos.set(land[0], flo(land), land[2]);
    };
    const w2 = f(0.75, 2.45, 0);
    yield* F.roll("d4", 3.0, (t, k, i) => {
      p.aloft = t < 1.7; trip(p, hero, t, s0, 1.75, w); p.vel.set(0, 0, 0); if (t > 0.8) p.yaw = hero.yaw = 0.15;
      if (i === 1) hero.gesture("whee"); if (i === 12) S_("hole_fall", { pos: p.pos }); if (i === 25) S_("hole_pop", { pos: hB.pos }), hero.gesture("whee"), g.fx.burst(hB.pos, 14, { y: 0.2, tile: TILE.crumb, color: "#6b4426", size: 0.12, speed: 1.6, up: 4, g: -9, life: 0.8 }); if (i === 52) hero.land?.(1), hero.gesture("cheer"), b.actor.gesture("laugh");
      trip(mu, mu.actor, t - 0.75, m0, 1.5, w2); if (t > 1.6) mu.actor.yaw = 0.1; if (i === 34) S_("hole_fall", { pos: mu.pos, rate: 1.2 }); if (i === 48) S_("hole_pop", { pos: hB.pos, rate: 1.2 }), mu.actor.feel("joy");
    });
    p.aloft = false; mu.held = false; H.clear?.(); yield* F.skip(0.4);
  }
  if (want("d6")) {
    clear(); hour(11.3); const x = -1.5, z = 19, y = hgt(x, z), f = round(x, y, z, 0.2); g.brush.owned = g.brush.inHand = true; g.brush.away = false;
    child(...(([x, , z]) => [x, z])(f(-0.1, 0.75, 0)), 0.2 - 0.9); { const m = f(0.55, 0.15, 0); muffin(m[0], m[2], 0.5); mu.held = true; }
    const up = [["mos", -0.15, -0.75], ["prut", -1.3, -0.35]].map(([n, a, q]) => { const w = f(a, q, 0), c = here(n, w[0], w[2], 0.35); c.actor.feel("joy"); return c; });
    const q = f(0.75, 1.6, 0), b = set("tik", q[0], q[2], -0.6); hero.feel("joy");
    const cam0 = 0.55, orb = (t) => { const w = 0.2 + lerp(cam0, -0.75, F.ease((t - 0.35) / 2.2)); return { pos: [x + Math.sin(w) * 3.5, y + lerp(0.7, 1.0, t / 2.5), z + Math.cos(w) * 3.5], look: [x, y + 0.75, z], fov: 44 }; };
    F.look((t) => orb(t - 1.0));
    const birds = ["hen0", "hen1", "hen2"].map((n, i) => { const h = f([-0.9, -1.2, 0.4][i], [0.1, -1.9, -1.7][i], 0), c = g.cast[n].body; c.stop?.(); c.brain = null; c.place(h[0], h[2], i * 2, null, "island"); c.actor.shown = true; c.always = true; return c; });
    yield* F.skip(1.0);
    yield* F.roll("d6", 2.8, (t, k, i) => {
      if (i === 0) up[0].hop(6.4), up[0].actor.gesture("cheer"), hero.gesture("brush", { speed: 1.8 }), g.audio.sfx("brush_swing_2", { gain: 0.9 }); if (i === 1) birds.forEach((c, j) => c.hop?.(4.2 + j)), up[1].hop(5.6), up[1].actor.gesture("cheer");
      if (i === 5) g.audio.sfx("paint_splash_1", { gain: 0.9 });
      if (i === 5) for (let n = 0; n < 120; n++) { // paint that will hang in the air: up and away, never between the lens and a face
        const w = Math.random() * 6.283, v = 1.2 + 3.4 * Math.random(), m = up[0].pos;
        g.fx.add({ x: m.x + Math.cos(w) * 0.3, y: m.y + 0.7 + 0.6 * Math.random(), z: m.z - 0.2, vx: Math.cos(w) * v * 1.7, vy: 4 * Math.random(), vz: -Math.abs(Math.sin(w)) * v, g: 4, drag: 1.4, life: 9, size: 0.11 + 0.17 * Math.random() ** 2,
          tile: [TILE.splat, TILE.splat, TILE.star, TILE.drop][n % 4], rot: w, spin: 3 * Math.cos(w), add: 0.15, grow: 0.3, color: ["#ff5c7a", "#ff9a3c", "#ffd23c", "#5fd35f", "#4fc3ff", "#8a7bff", "#ff7ad9"][n % 7] });
      }
      if (i === 8) F.speak(b.actor, "tik_4", { from: 0.0, mood: "proud" }), b.actor.gesture("stop"); if (i === 11) effect("tik", b.actor);
      if (i === 30) hero.gesture("think"), hero.feel("surprised"), hero.lookAt(() => up[0].pos.clone().setY(up[0].pos.y + 0.6)), mu.actor.feel("surprised"), mu.actor.lookAt(() => up[0].pos.clone().setY(up[0].pos.y + 0.6));
    });
    end(); mu.held = false; yield* F.skip(1);
  }
  if (want("d7")) {
    clear(); hour(16.4); const x = 7, z = 22, y = hgt(x, z), W0 = +(new URLSearchParams(location.search).get("w") ?? 0.85), f = round(x, y, z, W0), W = g.weather; g.brush.away = true;
    child(x, z, W0 + 0.15); hero.feel("joy"); mu.actor.shown = false; const q = f(0.3, 0.95, 1.4), b = set("tot", q[0], q[2], W0 - 0.1); b.pos.y = q[1];
    // The rainbow is painted across the sky, right behind them
    const R = 25, far = f(-40, 0.3, 0), ax = Math.sin(W0 + Math.PI / 2), az = Math.cos(W0 + Math.PI / 2), foot = { x: far[0] - ax * R, y: hgt(far[0], far[2]) - 2, z: far[2] - az * R };
    let k7 = 0; W.foot = null;
    F.look((t) => ({ pos: f(2.35 + 0.12 * t, 0.42, 0.5), look: f(0, 0.42, 1.12 + 0.03 * t), fov: 58 }));
    yield* F.skip(0.3); effect("tot", b.actor); const step = F.onFrame; choose?.("regnbue"); W.foot = null; W.high = 0;
    let t7 = 0; const near = f(0.95, 0.76, 1.2), eye = f(2.4, 0.42, 0);
    // She looks after the child, and would turn her back on us all the time
    const pose = () => { t7 += 1 / F.fps; b.pos.set(near[0], near[1] + 0.05 * Math.sin(t7 * 1.7), near[2]); b.actor.face(Math.atan2(eye[0] - near[0], eye[2] - near[2]) - 0.1); };
    F.onFrame = () => { step(); pose(); W.foot = null; W.high = 0; W.bow.stand(foot, R, W0 + Math.PI / 2, 0, k7, 1); };
    yield* F.skip(3.2);
    F.notes.push("tot " + [b.pos.x, b.pos.y, b.pos.z, b.actor.shown, b.actor.scaleNow, String(b.space), p.pos.x, p.pos.y, p.pos.z].map((q) => (typeof q === "number" ? q.toFixed(2) : q)).join(" "));
    yield* F.roll("d7", 2.8, (t, k, i) => { k7 = F.ease(clamp((t - 0.12) / 1.3)); if (i === 4) hero.gesture("cheer"); if (i === 40) hero.gesture("wave"), b.actor.gesture("cheer"); });
    end(); W.bow.mesh.visible = false; yield* F.skip(0.6);
  }
  if (want("d8")) {
    clear(); hour(21.0); const x = 1.5, z = 17.5, y = hgt(x, z), f = round(x, y, z, 0.1); g.brush.away = true; g.noDrones = false;
    child(x, z, 0.1); hero.feel("joy"); { const m = f(0.1, -1.05, 0); muffin(m[0], m[2], 0.2); mu.mode = "scene"; }
    const q = f(0.9, 0.95, 0), b = set("bum", q[0], q[2], -0.1);
    const pals = [["mos", -1.0, -2.4], ["sol", -0.6, 2.3], ["prut", 0.5, -2.0], ["fnug", -3.4, 0.6]].map(([n, a, s]) => { const w = f(a, s, 0); return here(n, w[0], w[2], 0.1 - s * 0.1); });
    F.look((t) => ({ pos: f(5.4 - 0.4 * t, lerp(-0.7, 0.5, t / 2.6), 1.0), look: f(-0.4, 0, 1.05), fov: 50 }));
    yield* F.skip(0.3); g.cutscene = 0; effect("bum", b.actor); g.dance.bpm = 120; F.notes.push("dance " + Object.keys(g.dance).join(","));
    yield* F.skip(3);
    yield* F.roll("d8", 3.0);
    end(); g.cutscene = 1; yield* F.skip(0.6);
  }
  if (want("d9")) {
    clear(); hour(18.2); const x = 0.5, z = 16.8, y = hgt(x, z), f = round(x, y, z, 0.1); g.brush.away = true;
    const c = f(-0.35, -1.05, 0), m = f(-0.25, 1.25, 0); child(c[0], c[2], 0.35); muffin(m[0], m[2], -0.2); const b = set("gab", x, z, 0.1); b.actor.feel("sleepy");
    F.look((t) => ({ pos: f(3.7 - 0.5 * F.ease(t / 3), -0.35, 0.85), look: f(0, 0.05, 0.72), fov: 44 }));
    yield* F.skip(0.9);
    const add = g.dreams.add.bind(g.dreams); g.dreams.add = (o) => add(o.dots === false ? { ...o, space: "none" } : o); // no big dream in front of the lens
    effect("gab", b.actor);
    yield* F.roll("d9", 4.6, (t, k, i) => { if (i === 2) S_("gab_yawn", {}); if (i === 70) hero.gesture("yawn"), hero.feel("yawn"); if (i === 74) g.lids.hold(1, 3); });
    end(); g.lids.clear(); g.dreams.add = add;
  }
})());
