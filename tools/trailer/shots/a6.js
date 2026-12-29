// Down in the cellar Mormor hands over the magic brush
F.calm(11); stage(0.2); clear();
go((function* () {
  const c = st.home.cellar, o = c.spot("centre"), x = o.x + 1.2, z = o.z + 3.2, M = here("mormor", x + 1.25, z + 0.35, 0, null, "cellar"), m = M.actor;
  g.setSpace("cellar"); if (c.cosy !== undefined) c.cosy = 0.6;
  const y = g.spaces.cellar.floor(x, z, 99); M.place(x + 1.25, z + 0.35, yawTo({ x: x + 1.25, z: z + 0.35 }, { x, z }), y, "cellar");
  child(x, z, yawTo({ x, z }, M.pos), y); m.knitting = 0; muffin(x - 0.55, z + 0.75, 1.2, y); mu.actor.lookAt(() => hero.pos); g.brush.owned = false; g.brush.inHand = false;
  F.notes.push("cellar " + [o.x, o.z, y].map((q) => q.toFixed(2)).join(" "));
  // The brush itself, on its way from one hand to the other
  const q = g.brush.mesh.clone(); q.visible = true; q.matrixAutoUpdate = true; q.frustumCulled = false; g.root.add(q); g.brush.mat.uniforms.uGlowA.value = 1;
  const A = v3(M.pos.x, y + 0.86, M.pos.z).lerp(v3(x, y + 0.7, z), 0.36), B = v3(x, y + 0.72, z).lerp(v3(M.pos.x, y + 0.7, M.pos.z), 0.24), at = A.clone(), mid = v3((x + M.pos.x) / 2, y, (z + M.pos.z) / 2), W = yawTo({ x, z }, M.pos), f = round(mid.x, y, mid.z, W + Math.PI / 2 + 0.0);
  const lamp = st.place.lights?.add?.({ pos: () => ({ x: at.x, y: at.y, z: at.z }), color: "#ffb0dc", r: 5, y: 0.1, k: () => 1.6 });
  const pose = (t, k) => { at.lerpVectors(A, B, k); at.y += 0.12 * Math.sin(Math.PI * k) + 0.012 * Math.sin(t * 4); q.position.copy(at); q.rotation.set(0.35 * Math.sin(t * 1.3), t * 1.4, 0.5 + 0.25 * Math.sin(t * 2), "YXZ"); if (Math.random() < 0.5) g.fx.add({ x: at.x + (Math.random() - 0.5) * 0.12, y: at.y + 0.2 + Math.random() * 0.25, z: at.z + (Math.random() - 0.5) * 0.12, vx: (Math.random() - 0.5) * 0.3, vy: 0.25, vz: (Math.random() - 0.5) * 0.3, life: 1.1, size: 0.05 + 0.08 * Math.random(), tile: Math.random() < 0.5 ? TILE.star : TILE.spark, r: 0.5 + 0.5 * Math.random(), gg: 0.4 + 0.6 * Math.random(), b: 0.5 + 0.5 * Math.random(), add: 0.8, twinkle: 6 }); };
  hero.lookAt(() => at); m.lookAt(() => hero.pos.clone().setY(y + 0.75)); m.feel("love"); hero.feel("surprised"); pose(0, 0);
  if (want("a6a")) {
    F.look((t) => ({ pos: f(2.55 - 0.18 * t, 0.12, 0.92), look: f(0, 0.06, 0.74), fov: 36 }));
    m.gesture("give", { hold: true }); for (let i = 0; i < 27; i++) pose(i / 30, 0), yield 1 / 30;
    yield* F.roll("a6a", 2.4, (t, k, i) => { if (i === 0) F.speak(m, "cel_11", { from: 0.12, to: 2.2, mood: "love" }); pose(t, F.ease(clamp((t - 0.5) / 1.1))); if (i === 26) hero.gesture("give", { hold: true }), hero.feel("joy"); });
  }
  if (want("a6b")) {
    q.visible = false; m.shown = false; g.brush.owned = g.brush.inHand = true; g.brush.away = false; hero.stopGestures(); hero.lookAt(lens); hero.feel("joy"); at.set(x, y + 1.0, z); const h = round(x, y, z, W + 0.35);
    F.look((t) => ({ pos: h(1.95 + 0.06 * t, 0.12, 0.66), look: h(0, 0.02, 0.84), fov: 38 }));
    yield* F.skip(0.5);
    yield* F.roll("a6b", 2.4, (t, k, i) => { if (i === 0) F.speak(m, "cel_11", { from: 2.2, mood: null }); if (i === 5) hero.gesture("cheer", { speed: 0.7 }); if (i === 14) g.fx.burst(v3(x, y + 1.05, z), 46, { speed: 2.6, tile: [TILE.star, TILE.spark, TILE.splat], size: 0.17, life: 1.6 }); });
  }
})());
