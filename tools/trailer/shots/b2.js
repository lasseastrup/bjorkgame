F.calm(10.4); stage(0.2); g.setSpace("island"); paint(1); sky(1);
go((function* () {
  if (want("b4")) {
    clear(); hour(15.2); g.brush.away = true;
    const C = { x: 77.2, z: 104.1 }, u = v3(14.3, 0, 10).normalize(), at = (far, side = 0, up = 0) => { const x = C.x + u.x * far - u.z * side, z = C.z + u.z * far + u.x * side; return [x, hgt(x, z) + up, z]; };
    const a0 = at(25), b = here("sol", a0[0], a0[2], Math.atan2(-u.x, -u.z)), a = b.actor; b.held = true; a.feel("joy");
    const far = (t) => 25 - 5.6 * t, ch = at(28.5); child(ch[0], ch[2], Math.atan2(-u.x, -u.z)); hero.feel("joy"); mu.actor.shown = false;
    let last = a0;
    const run = (t) => {
      const n = at(far(t), Math.sin(t * 5.2) * 0.75), y = n[1] + Math.abs(Math.sin(t * 13)) * 0.3; b.pos.set(n[0], y, n[2]);
      if (Math.hypot(n[0] - last[0], n[2] - last[2]) > 1e-3) a.yaw = Math.atan2(n[0] - last[0], n[2] - last[2]); a.yawGoal = null; last = n;
      const q = at(far(t) + 2.3 + 0.35 * Math.sin(t * 2), Math.sin((t - 0.35) * 5.2) * 0.5); p.place(q[0], q[2], yawTo(p.pos, b.pos), q[1]); p.vel.set((b.pos.x - q[0]) * 2.2, 0, (b.pos.z - q[2]) * 2.2);
      for (let i = 0; i < 2; i++) g.fx.add({ x: n[0], y: n[1] + 0.2 + Math.random() * 0.6, z: n[2], vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, g: 1.5, drag: 1, life: 1.3, size: 0.17, tile: TILE.petal, color: ["#ffd23f", "#ffe98a", "#ffb52e"][i % 3] });
    };
    let t0 = F.t;
    F.look((t) => { const T = F.t - t0; return { pos: at(far(T) - 2.5 + 0.5 * F.ease(T / 3.5), 0.42 * Math.sin(T * 1.7), 0.42), look: at(far(T) + 1.1, 0.12 * Math.sin(T * 5.2), 0.62), fov: 50, roll: 0.03 * Math.sin(T * 2.6) }; });
    yield* F.skip(0.7, () => run(F.t - t0));
    yield* F.roll("b4", 4.4, (t, k, i) => { run(F.t - t0); if (i === 24) F.speak(b.actor, "sol_1", { from: 4.3 }); if (i === 5) S_("sol_dash_1", { gain: 0.8 }); if (i % 10 === 0) hero.lookAt(() => b.pos); });
    g.brush.away = false;
  }
  if (want("b5")) {
    clear(); hour(14.6); g.brush.away = true;
    const D = { x: -94, z: -106 }, y = hgt(D.x, D.z), w = -0.35, b = here("fnug", D.x, D.z, w), a = b.actor, at = round(D.x, y, D.z, w);
    const c = at(2.0, 1.35, 0); child(c[0], c[2], yawTo({ x: c[0], z: c[2] }, D)); hero.feel("surprised"); mu.actor.shown = false;
    a.shy = 1; a.peek = 0; a.hill = 0; a.puppet.dense(60); // his fur is so long that one can count the layers from here
    F.look((t) => ({ pos: at(4.2 - 0.4 * F.ease(t / 3), -0.7 + 0.15 * t, 0.85), look: at(0, 0.42, 1.3), fov: 48 }));
    yield* F.skip(1.6);
    yield* F.roll("b5", 3.6, (t, k, i) => { if (i === 3) F.speak(a, "fnug_1", { mood: "sad" }); if (i === 34) a.peek = 1; if (i === 80) a.peek = 0, S_("fnug_rustle_1", { pos: b.pos }); if (i === 42) hero.feel("love"), hero.gesture("wave"); });
    g.brush.away = false;
  }
  if (want("b6", "b7a", "b7b")) {
    clear(); hour(18.7); g.brush.away = true;
    const B = st.quests.find?.((q) => q.shrooms) ?? st.quests.bog, S0 = B.stage, w = yawTo(S0, B.start), b = here("prut", S0.x, S0.z, w, S0.y), a = b.actor, at = round(S0.x, S0.y, S0.z, w); a.feel("proud");
    g.spot = { x: S0.x, y: S0.y + 1, z: S0.z, r: 11.5 };
    const c = at(1.9, -1.9, 0), m = at(1.7, 1.45, 0); child(c[0], c[2], w + 0.5); muffin(m[0], m[2], w - 0.5); hero.feel("joy");
    if (want("b6")) {
      { const c2 = at(1.35, -1.5, 0), m2 = at(1.25, 1.25, 0); child(c2[0], c2[2], w + 0.5); muffin(m2[0], m2[2], w - 0.5); hero.feel("joy"); }
      F.look((t) => ({ pos: at(7.2 - 1.0 * F.ease(t / 2.4), 0.8 - 0.9 * F.ease(t / 2.4), 2.3 - 0.16 * t), look: at(0.6, -0.08, 0.66), fov: 28 - 1.2 * F.ease(t / 2.4) }));
      yield* F.skip(1.2);
      hero.gesture("cheer", { hold: true });
      const tune = [0, 4, 2, 3, 4, 3]; // A F# D | E F# E | and then the last note
      yield* F.roll("b6", 3.0, (t, k, i) => { if (i % 10 === 0) { const q = i / 10; if (q < 6) { const M5 = B.shrooms[tune[q]]; B.play(M5, "prut"); a.toot?.(0.8); mu.hop(2.6); } } if (i === 60) { S_("prut_giant", { gain: 0.8 }); a.toot?.(1.6); g.fx.confetti(S0, 60, 4, 4); g.cam.shake(0.4); for (const M5 of B.shrooms) B.play(M5, "prut"); } });
      hero.stopGestures();
    }
    if (want("b7a", "b7b")) {
      const n = at(0.75, 1.05, 0); mu.place(n[0], n[2], w - 0.55, S0.y, "island"); mu.actor.feel("surprised"); b.place(S0.x, S0.z, w + 0.45, S0.y, "island"); child(...(([x, , z]) => [x, z])(at(9, 5, 0)), 0); hero.shown = false;
      a.feel("proud");
      const t1 = at(0.55, 0.9, 0);
      F.look((t) => ({ pos: at(3.1 - 0.1 * t, 0.5, 0.55), look: at(0.3, 0.56, 0.46), fov: 40 }));
      yield* F.skip(1.2);
      yield* F.roll("b7a", 2.2, (t, k, i) => { if (i === 0) mu.actor.lookAt(() => b.pos); if (i === 9) mu.actor.lookAt(lens), mu.hop(2.6); if (i === 12) F.speak(mu.actor, "prut_3", { from: 0.8, mood: "happy" }); if (i === 42) mu.actor.feel("joy"); });
      F.look((t) => ({ pos: at(2.45 - 0.08 * t, 0.12, 0.52), look: at(0.1, 0.36, 0.45), fov: 38 }));
      yield* F.roll("b7b", 2.6, (t, k, i) => { if (i === 6) F.speak(a, "prut_4", { mood: "proud" }), mu.actor.feel("surprised"), mu.actor.lookAt(() => b.pos); if (i === 20) a.lookAt(() => mu.pos); if (i === 52) a.lookAt(lens); if (i === 60) mu.actor.lookAt(lens); });
    }
    g.spot = null; g.brush.away = false;
  }
})());
