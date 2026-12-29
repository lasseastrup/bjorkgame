// The flight home: over the sea, through the rainbow, past the waterfall and the windmill
F.calm(6.6); stage(0.15); clear(); g.setSpace("island"); paint(1); sky(1); circle(0);
const { Ride } = await import("/src/game/ride.js"), { Rainbow } = await import("/src/render/rain.js");
const PL = (await import("/src/content/world.js").catch(() => ({}))).PLACES ?? st.place.PLACES ?? {};
F.notes.push("places " + Object.keys(st.place.at ?? {}).slice(0, 60).join(","));
go((function* () {
  const horn = M.horn, a = horn.actor; here("horn", 0, 60, 0); a.curl = a.tremble = a.nuzzle = 0; a.feel("joy"); hero.feel("joy"); g.brush.away = true;
  let ride = null;
  const v = v3(0, 0, 0), v2 = v3(0, 0, 0);
  /** Fly along a way: points, seconds for all of it. He leans into the turns. */
  const fly = (pts, T, t0 = 0) => {
    const c = new THREE.CatmullRomCurve3(pts.map((q) => v3(...q)), false, "centripetal"); c.arcLengthDivisions = 400; const L = c.getLength();
    if (!ride) { horn.place(pts[0][0], pts[0][2], 0, pts[0][1], "island"); ride = new Ride(g, horn, { yaw: 0 }); ride.begin(); }
    const st8 = { t: -t0, T }; let last = null;
    ride.auto = (r, dt) => { const k = clamp((st8.t + t0) / (T + t0)); c.getPointAt(k, v); c.getTangentAt(k, v2); r.pos.copy(v); const yaw = Math.atan2(v2.x, v2.z), d = last === null || dt === 0 ? 0 : Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)) / dt; last = yaw; r.yaw = yaw; r.pitch = 0.75 * Math.asin(clamp(v2.y, -1, 1)); r.bank = lerp(r.bank, clamp(d * 0.75, -0.9, 0.9), 0.12); r.v = L / (T + t0); r.vy = v2.y * r.v; };
    return st8;
  };
  const beatWings = (i, every = 17) => { if (i % every === 3) (ride.flapT = 0), ride.flap(0.8); };
  const side = (f, s, u) => { const c = Math.cos(ride.yaw), n = Math.sin(ride.yaw), q = ride.pos; return [q.x + n * f + c * s, q.y + u, q.z + c * f - n * s]; };
  mu.on = mu.actor.shown = true; mu.mode = "follow"; mu.actor.feel("joy"); // he sits on the child's head
  if (want("e2a")) {
    // Low over the sea at sunrise, and there is the island
    hour(8.3); const s = fly([[-40, 6, 330], [-10, 3.2, 285], [10, 4.5, 235], [6, 16, 190], [-6, 30, 150], [-10, 36, 110]], 4.9, 0.7);
    // From his happy face, up over the wings where one sees who is riding him, and down behind them with the island ahead
    F.look((t) => { const k = F.ease(clamp(t / 4.1)), A = side(11.5, 5.4, 1.2), O = side(3.5, 6.2, 13), B = side(-12, 1.6, 3.2), m = side(lerp(2.6, 12, k * k), 0, lerp(1.5, 1.2, k)), u = 1 - k; return { pos: [0, 1, 2].map((i) => u * u * A[i] + 2 * u * k * O[i] + k * k * B[i]), look: m, fov: lerp(48, 58, k) }; });
    const ring = g.fx.ring; g.fx.ring = () => {}; a.feel("happy"); // seen from above the rings on the water are hard white hoops
    yield* F.skip(0.7, (t) => (s.t = t - 0.7));
    yield* F.roll("e2a", 4.8, (t, k, i) => { s.t = t; beatWings(i); if (i === 30) hero.gesture("cheer"), a.feel("joy"); });
    g.fx.ring = ring;
  }
  if (want("e2b")) {
    // Through the rainbow
    hour(9.4); const s = fly([[62, 24, 96], [40, 25, 74], [16, 27, 52], [-8, 25, 34], [-34, 21, 20]], 3, 0.6), R = 20, bow = new Rainbow(g.world.scene, true, 0.16), at = v3(16, 0, 52), W = Math.atan2(-24, -20) + Math.PI / 2; at.y = 9; bow.stand({ x: at.x - Math.sin(W) * R, y: at.y, z: at.z - Math.cos(W) * R }, R, W, 0, 1, 1);
    F.look((t) => ({ pos: [2, 24.5, 31], look: side(0, 0, 1.4), fov: lerp(34, 60, F.ease(t / 2.0)) }));
    yield* F.skip(0.6, (t) => (s.t = t - 0.6));
    yield* F.roll("e2b", 2.6, (t, k, i) => { s.t = t; beatWings(i, 15); if (i === 26) g.fx.burst(ride.pos.clone(), 50, { speed: 7, tile: [TILE.star, TILE.spark], size: 0.5, life: 1.2 }); });
    bow.mesh.removeFromParent();
  }
  if (want("e2c")) {
    // Over the field of flowers and the windmill, seen from above
    hour(17.6); const s = fly([[118, 30, 178], [92, 25, 156], [70, 22, 138], [46, 20, 118], [20, 24, 96]], 3, 0.6);
    F.look((t) => ({ pos: side(-7.5 + 1.2 * t, 5.5 - 3 * t, 4.6 - 0.6 * t), look: side(7, 0, -1.2), fov: 60 }));
    yield* F.skip(0.6, (t) => (s.t = t - 0.6));
    yield* F.roll("e2c", 2.6, (t, k, i) => { s.t = t; beatWings(i, 15); if (i === 6) F.speak(mu.actor, "fly_2", { mood: "joy" }); if (i === 20) hero.gesture("cheer"); });
  }
  if (want("e2d")) {
    // Face to face, with the snowy mountain behind them
    hour(15.2); const s = fly([[-128, 70, -168], [-118, 69, -140], [-104, 66, -112], [-88, 62, -86], [-70, 58, -62]], 3.2, 0.6);
    st.place.birds.escort.birds[1].size = 1e-4; // this swallow would fly right in front of his eye
    a.feel("happy"); F.look((t) => ({ pos: side(16.5 - 1.2 * t, lerp(-6.5, 3.0, F.ease(t / 2.6)), 3.1), look: side(2.2, 0, 1.7), fov: 40 }));
    yield* F.skip(0.6, (t) => (s.t = t - 0.6));
    yield* F.roll("e2d", 2.8, (t, k, i) => { s.t = t; beatWings(i, 15); if (i === 24) hero.gesture("cheer"); });
  }
  if (ride) ride.auto = null, ride.end();
})());
