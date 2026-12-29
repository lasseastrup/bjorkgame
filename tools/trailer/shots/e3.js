// December: round the tree on Christmas Eve, and fireworks on New Year's Eve (film with --date 2026-12-24)
F.calm(21); stage(0.12); clear(); g.setSpace("island"); paint(1); sky(1); circle(0);
const did = g.did.bind(g); g.did = (k, ...r) => (/^epilogue|^rig_/.test(k) ? false : did(k, ...r));
const J = st.jul, C = J.tree, fw = await import("/src/story/fireworks.js");
go((function* () {
  g.brush.away = true;
  if (want("e3a")) {
    const T = yield* J.gather(); J.train?.show?.(false); J.evening?.(); J.white(1); J.candles(1); g.mood.snapLight = true; F.notes.push("ring " + T.map((m) => m.who).join(","));
    for (const m of T) if (m.big) { const [x, z] = m.who === "fnug" ? [C.x - 5.4, C.z - 2.6] : [C.x + 6.4, C.z - 0.6]; m.x = x; m.z = z; m.b.place(x, z, yawTo({ x, z }, { x: C.x - 2, z: C.z + 9 }), null, "island"); }
    let t0 = 0, phi = 0, last = -1;
    F.onFrame = () => {
      const dt = F.speed / F.fps; t0 += dt; phi += 1.0 * dt; const pulse = t0 / 0.6, n = Math.floor(pulse);
      for (const m of T) {
        const a = m.b.actor, hop = Math.abs(Math.sin((pulse + (m.i % 2) * 0.5) * Math.PI));
        if (m.big) { a.tilt.z = Math.sin(pulse * Math.PI * 0.5) * 0.09; m.b.pos.y = hgt(m.x, m.z) + hop * 0.14; continue; }
        const an = m.a + phi, R = 2.55 + (m.up ? 0.2 : 0), x = C.x + Math.sin(an) * R, z = C.z + Math.cos(an) * R, y = hgt(x, z) + (m.up ?? 0) + hop * 0.12, yaw = an + Math.PI - 0.95;
        if (m.hero) p.pos.set(x, y, z), p.vel.set(0, 0, 0), (p.yaw = yaw); else m.b.pos.set(x, y, z), (a.yaw = yaw), (a.yawGoal = null);
        if (n !== last && (n + m.i) % 2 === 0) a.hopStretch?.(0.35);
      }
      last = n;
    };
    F.look((t) => { const k = F.ease(clamp((t + 0.2) / 3)); return { pos: [C.x + 0.9 - 2.2 * k, C.y + lerp(0.6, 2.7, k), C.z + lerp(4.7, 6.7, k)], look: [C.x + 0.35, C.y + lerp(1.35, 1.75, k), C.z - 0.4], fov: 54 }; });
    yield* F.skip(2.2);
    yield* F.roll("e3a", 3.0);
    F.onFrame = null; for (const m of T) m.b.actor.stopGestures?.(), (m.b.actor.tilt.z = 0);
    clear();
  }
  if (want("e3b")) {
    hour(23.7); g.mood.night = 1; J.white(0.0); const y = hgt(0, 16.5), W = 0, f = round(0, y, 16.5, W);
    const put = (n, a, s) => { const q = f(a, s, 0); return here(n, q[0], q[2], 0); };
    child(...(([x, , z]) => [x, z])(f(0, 0.05, 0)), 0); muffin(...(([x, , z]) => [x, z])(f(0.05, -0.75, 0)), 0);
    const L = [put("mormor", 0.35, 1.15), put("mos", 0.5, -1.75), put("sol", 0.0, 2.1), put("prut", 0.2, -2.65), put("fnug", 2.6, -4.4), put("horn", 5.5, 7.4)]; mu.held = false;
    M.horn.actor.curl = 0; M.horn.actor.sit = 1;
    for (const b of [...L, mu]) b.actor.lookAt(() => v3(0, y + 9, 40)), b.actor.feel("joy"); hero.lookAt(() => v3(0, y + 9, 40)); hero.feel("joy");
    F.look((t) => ({ pos: [0.2, y + 0.62 + 0.1 * t, 11.4 + 0.12 * t], look: [0, y + 3.1, 24], fov: 62 }));
    yield* F.skip(1.0);
    const B = fw.board(g, 52), at = (x, u) => B.at(x, u), up = (x, u, wait, then, size = 1.6) => g.sched.run((function* () { const to = at(x, u), from = v3(to.x * 0.9, y - 6, to.z); yield wait; yield* fw.rocket(g, from, to, { time: 0.9, size: 1.3 }); then ? then(to) : fw.firework(g, to, size); st.jul.nyt?.light?.(["#ffd27a", "#ff9ecb", "#8fd8ff"][(Math.random() * 3) | 0], 1.6); })());
    up(-0.52, 0.55, 0.1, null, 1.9); up(0.5, 0.68, 0.45, null, 2.1); up(0.0, 0.5, 0.95, (to) => fw.picture(g, "heart", to, B, { h: 0.62, life: 2.4 })); up(-0.7, 0.8, 1.3, null, 1.7); up(0.74, 0.4, 1.5, null, 1.8); up(-0.28, 0.86, 1.75, null, 1.7); up(0.33, 0.86, 1.95, null, 1.9); up(-0.5, 0.36, 2.15, null, 1.9); up(0.62, 0.8, 2.4, null, 1.9);
    yield* F.skip(1.55);
    yield* F.roll("e3b", 3.0, (t, k, i) => { if (i === 26) { hero.gesture("cheer"); mu.hop(3.8); for (const b of L) if (b !== M.horn) b.actor.gesture?.("cheer"); } if (i === 56) hero.gesture("cheer"), mu.hop(3.4); });
  }
})());
