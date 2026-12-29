// The first stroke of the brush: from the child's face, backwards over the whole island, while the colours come running after us
F.calm(10.4); stage(0.25);
g.setSpace("island"); paint(0); sky(0); circle(0);
const C = { x: 0.35, z: 13.0 }, Y = hgt(C.x, C.z), yaw = 0.42;
child(C.x, C.z, yaw); { const q = [C.x + Math.sin(yaw) * -0.35 + Math.cos(yaw) * 1.05, C.z + Math.cos(yaw) * -0.35 - Math.sin(yaw) * 1.05]; muffin(...q, yaw - 0.15); }
const at = (f, s, u) => [C.x + Math.sin(yaw) * f + Math.cos(yaw) * s, Y + u, C.z + Math.cos(yaw) * f - Math.sin(yaw) * s];
const P = way([at(2.55, 0.3, 0.42), at(3.6, 0.5, 0.7), at(8, 1.4, 2.6), [13, 29.5, 38], [38, 33, 74], [84, 31, 114], [134, 27, 138], [186, 23, 148], [232, 20, 154]]);
const L = way([at(0, -0.24, 0.86), at(0, -0.15, 0.82), [C.x, Y + 0.95, C.z - 0.5], [0, 25, 2], [0, 22, 6], [2, 16, 10], [2, 12, 14], [0, 12, 12], [-4, 13, 8]]);
let wave = null, T = -1;
const hit = 0.2; // seconds of the game from the start of the swing until the paint flies
go((function* () {
  g.brush.owned = g.brush.inHand = true; g.brushFull = 1; hero.feel("happy");
  const way0 = (t) => ({ pos: at(2.35 + 0.1 * t, 0.2 + 0.05 * t, 0.42), look: at(0, -0.24, 0.86), fov: 40 });
  F.look(way0);
  yield* F.skip(0.4);
  yield* F.roll("b0p", 0.8);
  yield* F.roll("b0a", 1.2, (t) => { if (t === 0) hero.feel("sly"); });
  // slowly up …
  F.speed = 0.22;
  g.brush.swing();
  const n = Math.round(hit / (F.speed / F.fps));
  yield* F.roll("b0b", (n - 1) / F.fps);
  // … and down
  F.speed = 1;
  const t0 = F.t;
  g.circleOff = false; g.circleSize = 0.5; g.circle = 1; g.circleBonus = 5;
  wave = gr.startWave(C.x, C.z, { radius: 420, speed: 0, from: 0.5, to: 1 });
  g.fx.ring(p.pos, "#ffe27a", 5, 0.1, 1.2);
  g.fx.burst(p.pos, 90, { y: 0.5, speed: 7, up: 1.4, tile: [TILE.splat, TILE.star, TILE.drop, TILE.petal], size: 0.3, life: 1.5, add: 0.3, g: 6 });
  hero.feel("joy");
  F.look((t) => { const k = clamp(t / 4.4), s = k < 0.04 ? 0 : F.ease((k - 0.04) / 0.96) ** 1.15; return { pos: P(s), look: L(s), fov: mix(40, 52, F.ease(t / 1.6)) }; });
  yield* F.roll("b0c", 5.0, (t) => {
    const c = g.cam.shot.pos, d = Math.hypot(c.x - C.x, c.z - C.z);
    wave.r = Math.max(wave.r, Math.min(2 + 9 * t, 7) + d * mix(mix(0.4, 0.5, clamp(t / 2.6)), 1.3, F.smooth(2.6, 4.2, t)));
    g.skyColour = F.smooth(1.2, 3.4, t); e.post.u.uSkyMask.value = g.skyColour;
    if (Math.abs(t - 0.45) < 0.02) hero.gesture("cheer"), mu.cheer?.();
  });
})());
