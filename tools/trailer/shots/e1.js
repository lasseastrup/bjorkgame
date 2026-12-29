// The dark wood: two eyes, a terrible voice, and a very big, very shy cat
F.calm(22.9); stage(0.2); clear(); g.setSpace("island"); paint({ all: 1, dark: 0 }); st.place.darkLit = false;
const src = (await (await fetch("/src/story/dark.js")).text()).replace(/from "\//g, `from "${location.origin}/`) + "\nexport { Eyes };";
const { Eyes } = await import(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
const { Ride } = await import("/src/game/ride.js");
go((function* () {
  const P = st.place.PLACES?.ruin ?? { x: 10, z: -174 }, R = v3(P.x, 0, P.z); R.y = g.spaces.island.floor(R.x, R.z, 99);
  g.region = "dark"; circle(3.4); g.brush.owned = g.brush.inHand = true; g.brush.away = false; g.brush.mat.uniforms.uGlowA.value = 1;
  const horn = here("horn", R.x, R.z - 2, 0), a = horn.actor; a.curl = 1; a.tremble = 1; horn.place(R.x + 60, R.z - 60, 0, null, "island"); a.shown = false;
  const x = R.x + 0.6, z = R.z + 11, y = hgt(x, z);
  let glow = 0.0; const lamp = st.place.lights.add({ pos: () => a.pos, color: "#a98cff", r: 13, y: 2.5, k: () => glow });
  const torch = st.place.lights.add({ pos: () => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z - 0.4 }), color: "#ffc9ea", r: 5, y: 1.1, k: () => 1.3 });
  if (want("e1a")) {
    child(x, z, Math.PI); hero.feel("surprised"); muffin(x + 0.75, z + 0.1, Math.PI); hero.lookAt(() => v3(R.x, R.y + 5, R.z)); hero.gesture("hold", { hold: true });
    const eyes = new Eyes(g, v3(R.x, 0, R.z + 3));
    F.look((t) => ({ pos: [x + 0.5, y + 0.55, z + 2.9 - 0.12 * t], look: [lerp(x, R.x, 0.6), y + 2.1, z - 6], fov: 52 }));
    yield* F.skip(1.2);
    yield* F.roll("e1a", 3.2, (t, k, i) => { if (i === 16) eyes.show(true); if (i === 22) F.speak(a, "dar_3", { mood: null, room: "grand" }), g.cam.shake(0.9), mu.startle?.(), hero.gesture("gasp"), S_("horn_roar", { gain: 0.6 }); });
    eyes.show(false); eyes.remove();
  }
  if (want("e1b")) {
    // What it really is
    a.shown = true; horn.place(R.x, R.z - 2, 0, null, "island"); a.curl = 1; a.tremble = 1; glow = 0.75; child(R.x + 1.2, R.z + 3.6, Math.PI + 0.3); muffin(R.x + 2.1, R.z + 3.9, Math.PI + 0.4); mu.actor.stopGestures(); hero.stopGestures(); hero.lookAt(() => a.pos.clone().setY(R.y + 1)); a.lookAt(null); a.feel("scared");
    F.look((t) => ({ pos: [R.x + 3.6 - 0.1 * t, R.y + 1.3, R.z + 6.3 - 0.12 * t], look: [R.x + 0.1, R.y + 1.0, R.z - 1.6], fov: lerp(42, 30, F.ease(clamp((t - 1.1) / 2.1))) })); // closer, when he dares to look
    yield* F.skip(1.4);
    yield* F.roll("e1b", 3.4, (t, k, i) => { if (i === 0) F.speak(a, "dar_5", { from: 1.2, mood: null }); if (i === 42) a.lookAt(() => hero.pos.clone().setY(hero.pos.y + 0.7)), a.feel("sad"), (a.tremble = 0.3); if (i === 60) hero.feel("happy"); });
  }
  if (want("e1c")) {
    // Colour, stars, and a big head in small arms
    paint(1); st.place.darkLit = true; circle(0); g.world.sky.starBoost = 1; glow = 1.2; a.shown = true; a.curl = 0; a.tremble = 0; a.feel("love"); a.lookAt(null); horn.place(R.x, R.z - 2, 0, null, "island");
    child(R.x, R.z - 0.7, Math.PI); hero.lookAt(null); hero.stopGestures(); hero.feel("love"); muffin(R.x - 1.25, R.z + 0.4, Math.PI - 0.4); g.brush.away = true; a.nuzzle = 1; hero.gesture("hug", { hold: true });
    F.look((t) => ({ pos: [R.x + 3.3 - 0.2 * t, R.y + 1.0, R.z + 1.9 - 0.1 * t], look: [R.x + 0.1, R.y + 1.05, R.z - 1.1], fov: 42 }));
    yield* F.skip(1.6);
    yield* F.roll("e1c", 2.6, (t, k, i) => { if (i === 8) F.speak(a, "dar_14", { mood: "happy" }); if (i === 4) g.fx.hearts?.(v3(R.x, R.y + 1.2, R.z - 0.9), 5, 1); if (i === 50) hero.feel("joy"); });
    a.nuzzle = 0; hero.stopGestures();
  }
  if (want("e1d")) {
    // Up!
    paint(1); st.place.darkLit = true; circle(0); g.world.sky.starBoost = 1; glow = 0.6; a.curl = a.tremble = a.nuzzle = 0; a.feel("happy"); const s = v3(R.x, R.y + 0.4, R.z - 4); horn.place(s.x, s.z, 0.2, null, "island"); a.shown = true;
    const ride = new Ride(g, horn, { yaw: 0.1 }); ride.begin(); hero.feel("joy"); mu.actor.shown = false;
    let T = -1; ride.auto = (r) => { const t = Math.max(0, T), u = Math.max(0, t - 0.6); r.yaw = lerp(0.1, 0.75, F.ease(u / 1.1)); r.pos.set(s.x + 2.2 * u * u, s.y + 0.25 * Math.min(1, t) + 2.5 * u * u, s.z + 0.9 * u + 1.9 * u * u); r.pitch = lerp(0, 0.62, F.ease(u / 0.9)); r.bank = -0.18 * F.ease(u / 1.2); r.v = 6 + 10 * u; r.vy = 6 * u; };
    // A quarter from the front: his whole face, and who sits behind the horns. Then right over the lens, which never turns round
    const lens = [R.x + 7.8, R.y + 1.5, R.z + 3.4]; F.look((t) => ({ pos: lens, look: ((q) => [Math.min(q.x + 0.9, lens[0] - 0.9), q.y + 2.1, Math.min(q.z + 1.6, lens[2] - 1.2)])(ride.pos), fov: lerp(46, 58, F.ease((t - 0.6) / 1.4)) }));
    yield* F.skip(1);
    yield* F.roll("e1d", 2.6, (t, k, i) => { T = t; if (i === 2) F.speak(a, "fly_1", { mood: null }); if (i === 12) ride.flap(1), g.fx.puff?.(ride.pos, { n: 14, size: 0.8, color: "#d9ccff", y: 0.1 }); if (i === 28 || i === 44 || i === 60) (ride.flapT = 0), ride.flap(1); });
    ride.auto = null; ride.end();
  }
})());
