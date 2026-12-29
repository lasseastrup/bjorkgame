// The friends, one after another. 30 pictures = one bar of the song
F.calm(10.4); stage(0.2); g.setSpace("island"); paint(1); sky(1);
go((function* () {
  if (want("b1")) {
    clear(); hour(10.4); child(20, -20, 0); hero.shown = false;
    const x = 0.5, z = 15.4, y = hgt(x, z), yaw = 0.25, a = mu.actor, at = round(x, y, z, yaw);
    muffin(x, z, yaw, y + 4); mu.held = true; a.feel("happy");
    const hop = (t, a, b, h) => { const k = clamp((t - a) / (b - a)); return 4 * h * k * (1 - k); };
    let h = 3;
    F.look((t) => ({ pos: at(1.95 - 0.2 * F.ease(t / 2), 0.62 - 0.45 * F.ease(t / 2), 0.22), look: at(0, 0.04, 0.5 + 0.3 * Math.min(h, 1)), fov: 42, nearest: 0.3 }));
    yield* F.skip(0.6);
    yield* F.roll("b1", 2.4, (t, k, i) => {
      const fall = clamp(t / 0.3);
      h = t < 0.3 ? 2.4 * (1 - fall * fall) : t < 0.4 ? 0 : t < 1.03 ? hop(t, 0.4, 1.03, 0.72) : t < 1.13 ? 0 : t < 1.6 ? hop(t, 1.13, 1.6, 0.36) : 0;
      mu.pos.set(x, y + h, z);
      a.yaw = yaw + (t < 0.4 ? 0 : TAU * F.ease((t - 0.42) / 0.6)); a.yawGoal = null;
      if (i === 9) { a.hopStretch(-2.4); a.feel("love"); F.speak(mu.actor, "cel_4", { from: 0.33 }); S_("confetti", { pos: mu.pos }); g.fx.confetti(v3(x, y, z), 80, 1.8, 1.6); g.fx.burst(v3(x, y, z), 26, { y: 0.1, speed: 3.8, tile: [TILE.star, TILE.heart, TILE.spark], size: 0.24, life: 1.2, g: 3 }); }
      if (i === 12) a.hopStretch(2);
      if (i === 31) a.hopStretch(-1.8), S_("muffin_chirp_2", { pos: mu.pos });
      if (i === 34) a.hopStretch(1.3);
      if (i === 48) a.hopStretch(-1.5), a.gesture("wave");
    });
  }
  if (want("b2")) {
    clear(); hour(11.3); mu.actor.shown = false;
    let end = 205; while (g.spaces.island.floor(end + 0.1, 9, 99) > 0.6 && end < 240) end += 0.1; F.notes.push('jetty ends ' + end.toFixed(1)); const X = end - 0.75, Y = g.spaces.island.floor(X, 9, 99), A = v3(X + 0.35, 0, 14.6), B = v3(X + 0.35, 0, 3.4), sea = Math.max(hgt(A.x, A.z), g.space.water?.(A.x, A.z) ?? 0), b = here("boble", A.x, A.z, yawTo(A, B), sea - 2.2), a = b.actor;
    child(X, 9, Math.PI / 2, Y); b.held = true; a.feel("joy"); hero.feel("surprised");
    F.look((t) => ({ pos: [end + 2.5 - 0.15 * t, Y + 0.12, 9.75 - 0.5 * t], look: [X, lerp(Y + 1.1, Y + 1.5, F.ease(t / 0.8)), 9.0 - 0.1 * t], fov: 62 }));
    yield* F.skip(0.9);
    const T = 1.7;
    hero.lookAt(() => b.pos);
    yield* F.roll("b2", 2.5, (t, k, i) => {
      const s = clamp((t - 0.05) / T);
      b.pos.set(lerp(A.x, B.x, s), sea - 1.4 + (Y - sea + 3.3) * 4 * s * (1 - s), lerp(A.z, B.z, s)); a.tilt.x = lerp(-0.8, 0.8, s); a.yaw = yawTo(A, B) + 0.55 * Math.sin(Math.PI * s); a.yawGoal = null;
      for (let q = 0; q < 2; q++) g.fx.add({ x: b.pos.x + Math.random() - 0.5, y: b.pos.y - 0.1, z: b.pos.z + Math.random() - 0.5, g: 6, vy: 0.8, vz: -2, life: 0.95, size: 0.1, tile: TILE.drop, color: "#bff0ff", add: 0.5 });
      const splash = (at, k) => { const s = v3(at.x, sea, at.z); g.fx.splash?.(s, k); g.fx.ring?.(s, "#ffffff", 3, 0.6, 1); S_("splash_big", { gain: 0.7, pos: s }); };
      if (i === 7) splash(lerpv(A, B, 0.12), 1.8);
      if (i === 14) S_("boble_blub_2", { gain: 0.9 });
      if (i === 20) hero.gesture("cheer"), hero.feel("joy"), (p.vel.y = 2.6);
      if (i === 47) splash(lerpv(A, B, 0.88), 2.2);
    });
  }
  if (want("b3")) {
    clear(); hour(10.2);
    const x = -128.6, z = 27, y = hgt(x, z), R = [0.75, -0.66], D = [-0.66, -0.75], q = (r, d) => [x + R[0] * r + D[0] * d, z + R[1] * r + D[1] * d];
    const m = here("mos", x, z, yawTo({ x, z }, { x: q(0.35, -3)[0], z: q(0.35, -3)[1] })), a = m.actor;
    a.hide = 1; m.held = true; mu.actor.shown = false;
    const c = q(1.2, -0.1), c0 = q(2.5, -0.1), away = Math.atan2(R[0] - 0.75 * D[0], R[1] - 0.75 * D[1]), back = Math.atan2(-R[0] - 0.5 * D[0], -R[1] - 0.5 * D[1]) - TAU;
    child(...c0, back + 0.4); g.brush.away = true;
    const cam = (r, d, u) => { const w = q(r, d); return [w[0], y + u, w[1]]; };
    F.look((t) => ({ pos: cam(0.62 - 0.1 * F.ease(t / 4), -3.05 + 0.35 * F.ease((t - 1.6) / 0.7), 0.7), look: cam(0.6 - 0.12 * F.ease((t - 1.6) / 0.7), 0, 0.6), fov: 40 }));
    yield* F.skip(1);
    hero.feel("neutral");
    let w = back + 0.4;
    yield* F.roll("b3", 4.4, (t, k, i) => {
      const s = F.out(clamp(t / 0.9)); // backwards into the picture, looking the wrong way
      if (i < 40) { w = lerp(back + 0.4 + TAU, away, 0) ; p.place(lerp(c0[0], c[0], s), lerp(c0[1], c[1], s), away + 0.3 * Math.sin(t * 6)); }
      if (i === 27) { F.speak(m.actor, "mos_1", { from: 0.62, to: 1.72 }); S_("bush_rustle_1", { pos: m.pos }); }
      if (i > 26 && i < 58) a.offset.x = 0.03 * Math.sin(t * 46), a.offset.y = 0.03 * Math.abs(Math.sin(t * 31));
      if (i === 36) hero.feel("surprised");
      if (i >= 40 && i < 53) hero.yaw = p.yaw = lerp(away, away + (((back - away) % TAU) + TAU + Math.PI) % TAU - Math.PI, F.ease((i - 40) / 12));
      if (i === 58) {
        a.offset.x = a.offset.y = 0; a.hide = 0; a.hopStretch(1.8); a.feel("joy"); m.held = false; m.hop?.(3.6);
        g.fx.burst(v3(x, y + 0.5, z), 46, { y: 0.2, spread: 0.5, speed: 3.6, size: 0.22, tile: [TILE.leaf, TILE.spark, TILE.star], colors: ["#7ed957", "#c9f29b", "#ffe27a"], life: 1.4, g: 3 });
        S_("bush_rustle_2", { pos: m.pos }); S_("mos_giggle_2", { gain: 0.95 });
      }
      if (i === 60) (p.vel.y = 3.4), hero.gesture("gasp");
      if (i === 76) a.lookAt(lens), a.gesture("wave"), a.feel("happy");
      if (i === 84) hero.feel("joy"), hero.gesture("laugh");
    });
    g.brush.away = false;
  }
})());
