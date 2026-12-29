// Everybody, on the lawn in front of the house; then up into the sky, where the name of the game will stand
F.calm(9.9); stage(0.12); clear(); g.setSpace("island"); paint(1); sky(1); circle(0);
const STAND = { hero: [-0.5, 8.1], muffin: [0.36, 7.8], mos: [-1.55, 8.4], prut: [1.45, 8.3], sol: [-2.45, 7.9], boble: [2.5, 8.1], fnug: [-5.4, 12.4], horn: [7.6, 12.4], mormor: [-0.1, 9.6] },
  WALL = { nogen: [-3.5, 7.7], bette: [-1.0, 7.1], tik: [0.98, 7.2], magne: [4.1, 9.7], hulda: [-4.7, 7.9], ogsaa: [3.05, 7.3], tot: [3.15, 9.4, 2.4], bum: [4.1, 7.9], gab: [5.6, 8.8] },
  KIDS = { karla: [-2.05, 9.6], selma: [-3.0, 9.4], viggo: [1.0, 9.7], bo: [2.05, 9.8], noor: [-3.95, 9.0], fie: [3.1, 10.3], anton: [-5.7, 9.2], malle: [6.6, 8.6], ib: [-1.1, 9.5] };
go((function* () {
  const A = 0.5, R = 26, P = { x: Math.sin(A) * R, z: Math.cos(A) * R }, C = { x: Math.cos(A) * 2.1, z: -Math.sin(A) * 2.1 }, D = Math.hypot(C.x - P.x, C.z - P.z), f = { x: (C.x - P.x) / D, z: (C.z - P.z) / D }, y0 = st.home.outside.y ?? 24.1;
  g.brush.owned = g.brush.inHand = true; g.brush.away = false;
  const all = [], at = (side, far) => ({ x: P.x + f.x * far - f.z * side, z: P.z + f.z * far + f.x * side });
  for (const [id, [side, far, high = 0]] of Object.entries({ ...STAND, ...WALL, ...KIDS })) {
    const q = at(side, far), yaw = yawTo(q, P) + clamp(-side * 0.05, -0.3, 0.3);
    if (id === "hero") { child(q.x, q.z, yaw); all.push({ id, a: hero, x: q.x, z: q.z, side, high, y: hgt(q.x, q.z), p: true }); continue; }
    let b; if (id === "muffin") { muffin(q.x, q.z, yaw); b = mu; mu.held = true; } else if (st.hq.kids[id]) { b = st.hq.kids[id]; b.stop?.(); b.brain = null; b.place(q.x, q.z, yaw, null, "island"); b.always = b.actor.shown = true; } else b = here(id, q.x, q.z, yaw);
    b.held = true; b.actor.lookAt(null); b.actor.stopGestures?.(); if (WALL[id]) b.actor.scaleNow = 1; if (id === "horn") b.actor.curl = 0, b.actor.sit = 1; if (id === "mormor") b.actor.knitting = 0;
    all.push({ id, a: b.actor, b, x: q.x, z: q.z, side, high, y: hgt(q.x, q.z) + high });
  }
  for (const m of all) m.a.feel(["muffin"].includes(m.id) ? "happy" : "joy"), (m.late = Math.random() * 0.1);
  const at0 = v3(P.x, 0, P.z), fw = (d, side, u) => [P.x + f.x * d - f.z * side, y0 + u, P.z + f.z * d + f.x * side];
  // At last Muffin wants to see what is written up there
  const cd = v3(0, 0, 0), cr = v3(0, 0, 0), cu = v3(0, 0, 0), peek = (t) => { const c = e.camera; c.getWorldDirection(cd); cr.crossVectors(cd, v3(0, 1, 0)).normalize(); cu.crossVectors(cr, cd); const up = lerp(-1.75, -0.93, clamp(t / 0.22) * (1 - F.ease(clamp((t - 1.75) / 0.25)))) + 0.07 * Math.exp(-6 * Math.max(0, t - 0.2)) * Math.sin(Math.max(0, t - 0.2) * 22); mu.pos.copy(c.position).addScaledVector(cd, 1.95).addScaledVector(cr, -0.86).addScaledVector(cu, up); mu.actor.yaw = yawTo(mu.pos, c.position); mu.actor.yawGoal = null; };
  let T = -9; const J = [0.0, 0.62];
  F.onFrame = () => { for (const m of all) { let up = 0; for (const j of J) { const s = clamp((T - j - m.late) / 0.56); up = Math.max(up, (m.id === "horn" || m.id === "fnug" ? 0.35 : 0.62) * 4 * s * (1 - s)); } const y = m.y + up; if (m.p) p.pos.set(m.x, y, m.z), p.vel.set(0, 0, 0); else if (m.id === "muffin" && T > 4.2) peek(T - 4.7); else m.b.pos.set(m.x, y, m.z); } };
  // From the two of them back to everybody, and at last up over the roof into the sky
  F.look((t) => { const k = F.ease(clamp((t - 0.25) / 1.7)), u = F.ease(clamp((t - 2.6) / 2.6)), a = fw(5.3, -0.05, 0.05), b = fw(0, 0, 1.75), c = fw(-1.5, 0, 3.4), pos = [0, 1, 2].map((i) => lerp(lerp(a[i], b[i], k), c[i], u)), l0 = fw(8, -0.05, -0.05), l1 = fw(26, 0.0, 1.9), l2 = fw(26, 0, 17.5); return { pos, look: [0, 1, 2].map((i) => lerp(lerp(l0[i], l1[i], k), l2[i], u)), fov: lerp(34, 48, k) }; });
  yield* F.skip(1.4);
  yield* F.roll("e4", 7.6, (t, k, i) => {
    T = t - 0.3;
    if (i === 6) { for (const m of all) if (m.id !== "horn") m.a.gesture?.("cheer"); hero.gesture("cheer"); }
    if (i === 26) for (const m of all) if (!["horn", "fnug", "muffin"].includes(m.id)) m.a.gesture?.("cheer");
    if (i === 12 || i === 34) { const q = at(0, 7.4); g.fx.confetti(v3(q.x, y0 + 0.6, q.z), 160, 3.2, 3.2); g.fx.confetti(v3(at(-3, 7.6).x, y0 + 0.6, at(-3, 7.6).z), 90, 2.6, 2.6); g.fx.confetti(v3(at(3, 7.6).x, y0 + 0.6, at(3, 7.6).z), 90, 2.6, 2.6); }
    if (i === 146) S_("muffin_chirp_2", { gain: 0.8 }), mu.actor.stopGestures?.(), mu.actor.feel("happy"), mu.actor.lookAt(lens); if (i === 170) mu.actor.lookAt(() => v3(0, 0, 0).copy(e.camera.position).addScaledVector(cd, 3).addScaledVector(cu, 1.4)), mu.actor.feel("surprised"); if (i === 186) mu.actor.lookAt(lens), mu.actor.feel("love");
    if (i === 60) for (const m of all) if (!["horn", "fnug", "muffin"].includes(m.id)) m.a.gesture?.("wave");
  });
})());
