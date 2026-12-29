// Hands in the middle at the headquarters: En! To! Tre! KAGE!
F.calm(11); stage(0.15); clear();
go((function* () {
  const hq = st.hq, kids = hq.kids, r = hq.room ?? g.spaces.hq, h = hero;
  g.setSpace("hq");
  const o = r.origin ?? hq.at(0, 0, 0), C = [0.05, 3.15], order = ["me", "selma", "viggo", "bo", "ib", "karla", "malle", "anton", "fie", "noor"];
  F.notes.push("kids " + Object.keys(kids).join(",") + " origin " + JSON.stringify(o));
  let k = 1, up = 0; const hands = [];
  order.forEach((id, i) => {
    const a = (i / order.length) * TAU + 0.25, A = id === "me" ? h : kids[id].actor, R = id === "karla" ? 0.98 : id !== "me" && A.size < 0.8 ? 0.72 : 0.8, x = C[0] + Math.sin(a) * R, z = C[1] + Math.cos(a) * R, yaw = a + Math.PI, w = hq.at(x, 0, z);
    if (id === "me") child(w.x, w.z, yaw, o.y); else { const b = kids[id]; b.brain = null; b.stop?.(); b.held = false; b.place(w.x, w.z, yaw, o.y, "hq"); A.shown = true; b.always = true; }
    A.lookAt(() => hq.at(C[0], 0.5 + up, C[1])); A.stopGestures();
    const s = Math.sin(a), c = Math.cos(a);
    A.hand("R", () => hq.at(C[0] + s * lerp(0.42, 0.13, k) + c * 0.03, 0.46 + i * 0.012 + up, C[1] + c * lerp(0.42, 0.13, k) - s * 0.03));
    hands.push(A);
  });
  const lean = (v) => hands.forEach((a) => (a.stoop = v * (a.sits ? 0.5 : 1)));
  const m = hq.at(C[0], 0, C[1]); muffin(m.x, m.z, 0.4, o.y); mu.held = true; mu.actor.lookAt(lens); g.brush.away = true;
  if (want("d0a")) {
    F.look((t) => ({ pos: [m.x + 0.25 * t, o.y + 2.75 - 0.25 * t, m.z + 0.35], look: hq.at(C[0], 0.45, C[1]).toArray(), fov: 46 }));
    k = 0; yield* F.skip(1.2);
    yield* F.roll("d0a", 1.6, (t) => { k = F.ease(t / 0.55); lean(0.28 * k); });
  }
  if (want("d0b")) {
    // All ten where one can see who they are, one hand each on the one in the middle, who is not a cake
    const cam = [C[0], C[1] + 2.45], stand = { me: [0, -0.86], bo: [-0.45, -0.88], viggo: [0.44, -0.86], selma: [-0.8, -0.74], noor: [0.82, -0.76], karla: [-1.42, -0.3], ib: [1.43, -0.52], anton: [-0.9, 0.0], malle: [0.86, 0.02], fie: [1.32, 0.2] };
    order.forEach((id, n) => {
      const [x, z] = stand[id], A = id === "me" ? h : kids[id].actor, d = Math.hypot(x, z), s = x / d, c = z / d, w = hq.at(C[0] + x, 0, C[1] + z);
      const q = z > -0.5 ? 0.55 : 0.3, yaw = Math.atan2(lerp(-x, cam[0] - C[0] - x, q), lerp(-z, cam[1] - C[1] - z, q));
      if (id === "me") child(w.x, w.z, yaw, o.y); else kids[id].place(w.x, w.z, yaw, o.y, "hq");
      A.hand("R", () => hq.at(C[0] + s * 0.15, 0.5 + n * 0.008 + up, C[1] + c * 0.15)); A.feel("happy");
    });
    k = 1; lean(0.16); muffin(m.x, m.z, 0, o.y); mu.held = true; mu.actor.shown = true; mu.actor.feel("happy"); mu.actor.lookAt(null);
    F.look((t) => ({ pos: hq.at(cam[0], 1.4 - 0.06 * t, cam[1] - 0.1 * t).toArray(), look: hq.at(C[0], 0.57, C[1]).toArray(), fov: 43.5, nearest: 0.1 }));
    yield* F.skip(1);
    yield* F.roll("d0b", 2.6, (t, q, i) => {
      if (i === 0) F.speak(null, "hq_ha_2", { from: 0.21 });
      const b = t / 0.5; up = b < 3 ? 0.07 * Math.sin(Math.PI * clamp((b % 1) / 0.75)) : 0.62 * F.out((b - 3) / 0.4); lean(b < 3 ? 0.16 : 0.16 * (1 - F.out((b - 3) / 0.4)));
      if (i === 12 || i === 28) mu.actor.lookAt(() => hq.at(C[0] + (i < 28 ? -1.6 : 1.6), 0.7, C[1] + 1.2)); // a suspicion
      if (i === 45) {
        g.fx.confetti(hq.at(C[0], 0.6, C[1]), 110, 1.7, 1.5); g.fx.burst(hq.at(C[0], 0.6, C[1]), 40, { tile: [TILE.star, TILE.heart], speed: 3, size: 0.2, life: 1.2 });
        for (const a of hands) a.feel("joy"), a.hopStretch?.(1); mu.held = false; mu.hop(4); mu.actor.feel("surprised"); mu.actor.lookAt(lens);
      }
      if (i >= 45 && i < 48) order.forEach((id, n) => { if (id !== "me" && n % 3 === i - 45 && !kids[id].actor.sits) kids[id].hop?.(2.3); });
    });
    for (const a of hands) a.hand("R", null), (a.stoop = 0), a.lookAt(null);
  }
  if (want("d0c")) {
    // The whole team, straight at us, the house and the headquarters behind them
    clear(); g.setSpace("island"); hour(17.4); const x = 0.9, z = 14.9, y = hgt(x, z), W = 0.1, f = round(x, y, z, W), V = 1.3; g.brush.away = false;
    const line = [["me", 0.3, 0], ["karla", 0.08, -0.74], ["viggo", 0.08, 0.74], ["selma", -0.12, -1.42], ["bo", -0.12, 1.42], ["noor", -0.34, -2.1], ["fie", -0.34, 2.1], ["ib", -0.5, 2.85], ["malle", -0.5, -2.75], ["anton", -0.95, 0.4]];
    for (const [id, a, s] of line) { const w = f(a, s, 0); if (id === "me") { child(w[0], w[2], W); continue; } const b = kids[id]; b.brain = null; b.place(w[0], w[2], W, null, "island"); b.actor.shown = b.always = true; b.solid = false; b.actor.stopGestures(); b.actor.lookAt(null); b.actor.feel(["karla", "bo", "anton", "noor"].includes(id) ? "proud" : "sly"); }
    const m = f(0.62, -0.42, 0); muffin(m[0], m[2], W); mu.actor.feel("happy"); hero.feel("sly"); const sup = p.powers.super; p.powers.super = false; for (const a of hands) a.hand("R", null), (a.stoop = 0), a.lookAt(null);
    const walk = () => { for (const [id, a, s] of line) { const to = f(a + 9, s, 0); if (id === "me") p.walkTo(to[0], to[2], { speed: V }); else kids[id].go(to[0], to[2], { speed: V, near: 0.05, timeout: 30 }); } };
    let d0 = 0; const far = () => (hero.pos.x - x) * Math.sin(W) + (hero.pos.z - z) * Math.cos(W);
    F.look((t) => { d0 = lerp(d0, far(), 0.2); return { pos: f(d0 + 4.35 + 0.1 * t, 0.12 - 0.1 * t, 0.42), look: f(d0 - 1, 0.02, 1.02), fov: 50 }; });
    yield* F.skip(0.3); walk(); yield* F.skip(0.9, () => { const k = f(far() + 0.36, -0.42, 0); mu.pos.x = k[0]; mu.pos.z = k[2]; });
    F.speed = 0.55;
    yield* F.roll("d0c", 3.4, (t, q, i) => { const k = f(far() + 0.36, -0.42, 0); mu.pos.x = k[0]; mu.pos.z = k[2]; if (i % 36 === 0) mu.hop(3.4); });
    F.speed = 1; F.notes.push("walk " + line.map(([id, a]) => id + ":" + (((id === "me" ? hero : kids[id]).pos.x - x) * Math.sin(W) + ((id === "me" ? hero : kids[id]).pos.z - z) * Math.cos(W) - a).toFixed(2)).join(" ")); p.auto = null; p.powers.super = sup;
  }
})());
