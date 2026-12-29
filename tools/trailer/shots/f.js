// After the title: night, and the hill makes a sound
F.calm(23.3); stage(0.1); clear(); g.setSpace("island"); paint(1); sky(1); circle(0);
go((function* () {
  const c = st.place.spot("nose_cave", "inside") ?? { x: 37, z: 4 }, X = 38, Z = 4, y = hgt(X + 3.4, Z);
  const mo = here("mormor", X + 3.75, Z + 1.95, 1.05), m = mo.actor; m.knitting = 0; child(X + 3.35, Z + 0.75, -1.75); muffin(X + 3.15, Z - 0.45, -1.35); g.brush.away = true;
  const lamp = st.place.lights.add({ pos: () => ({ x: X + 4.6, y, z: Z + 1.0 }), color: "#ffc27a", r: 6, y: 1.7, k: () => 0.42 }), hot = { k: 0.35 }; st.place.lights.add({ pos: () => ({ x: X + 0.4, y, z: Z }), color: "#ff9a6a", r: 5, y: 0.8, k: () => hot.k });
  const cave = () => v3(X, y + 1.0, Z); hero.lookAt(cave); mu.actor.lookAt(cave); m.lookAt(null); hero.feel("surprised"); mu.actor.feel("surprised"); m.feel("happy");
  F.notes.push("cave " + [c.x, c.y, c.z].map((q) => (q ?? 0).toFixed(1)).join(" ") + " ground " + y.toFixed(1));
  const puff = (n, dir) => { for (let i = 0; i < n; i++) dir > 0 ? g.fx.add({ x: X + 0.6 + Math.random(), y: y + 0.4 + Math.random() * 1.3, z: Z + (Math.random() - 0.5) * 1.8, vx: 4.4 + 2.4 * Math.random(), vy: 0.4, vz: (Math.random() - 0.5) * 1.2, drag: 0.7, life: 1.9, size: 0.3 + 0.35 * Math.random(), tile: TILE.puff, color: "#c9b3a6", add: 0, out: 1.2, in: 0.15, alpha: 0.35 }) : g.fx.add({ x: X + 4.6 + 2.5 * Math.random(), y: y + 0.2 + Math.random() * 1.2, z: Z + (Math.random() - 0.5) * 3.4, vx: -3.6, vy: 0.1, vz: 0, drag: 0.15, life: 1.0, size: 0.12, tile: TILE.leaf, color: ["#8fc65a", "#ffd23c", "#ff9a5a"][(Math.random() * 3) | 0], spin: 4 }); };
  F.look((t) => ({ pos: [X + 8.3 - 0.12 * t, y + 0.8, Z + 0.7], look: [X + 2.2, y + 0.82, Z + 0.72], fov: 38 }));
  yield* F.skip(1.2);
  yield* F.roll("f", 8.2, (t, k, i) => {
    if (i === 2) S_("snore_in", { gain: 0.9 });
    if (i >= 2 && i < 30 && i % 2 === 0) puff(1, -1);
    if (i === 32) F.speak(mu.actor, "muf_12", { mood: "surprised" }), mu.actor.lookAt(() => hero.pos.clone().setY(y + 0.7));
    if (i === 70) S_("snore_out", { gain: 1 }), g.cam.shake(0.5), (hot.k = 1.6); if (i >= 70 && i < 92 && i % 2 === 0) puff(1, 1);
    if (i === 74) { hero.gesture("gasp"); mu.hop(3.2); } if (i >= 74 && i < 90) { const q = 0.055 * (1 - (i - 74) / 16); p.pos.x += q; mu.pos.x += q * 1.3; mo.pos.x += q * 0.4; } if (i === 98) hot.k = 0.35;
    if (i === 98) hero.lookAt(() => mo.pos.clone().setY(y + 1.1)), mu.actor.lookAt(() => mo.pos.clone().setY(y + 1.1)), (p.yaw = 0.3), (mu.actor.yawGoal = 0.35);
    if (i === 104) F.speak(m, "shop_5", { mood: "guilty" }); if (i === 134) m.lookAt(lens); if (i === 176) m.lookAt(() => v3(X + 5, y + 2.4, Z + 5));
    if (i === 206) mu.actor.lookAt(lens), mu.actor.facePoint?.(lens()), mu.actor.feel("happy"); if (i === 214) hero.lookAt(lens);
  });
})());
