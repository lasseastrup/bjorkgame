// The bush with the boots, away with the child, and the grey kingdom
F.calm(11.2); stage(0.25); g.setSpace("island"); paint(1); sky(1); clear();
const did0 = g.did.bind(g); g.did = (id) => (/^rig_|^epilogue$/.test(id) ? false : did0(id)); g.stats.captured = 0;
const C = { x: 3.2, z: 21.5 }, d = await g.drones.add([[C.x + 3, C.z], [C.x + 5, C.z]], "hill"), da = d.actor, cap = st.captive;
d.brain = null; d.scripted = true; d.friend = false; g.noDrones = false;
const up0 = g.brush.updateBush.bind(g.brush); let lift = 0.17; g.brush.updateBush = (dt) => (up0(dt), g.brush.bush.visible && (g.brush.bush.position.y += p.speed > 0.4 ? 0.04 : lift));
go((function* () {
  const y = hgt(C.x, C.z), at = round(C.x, y, C.z, 0);
  if (want("c7a", "c7b", "c7c", "c7d")) {
    child(C.x - 0.55, C.z, 0.25); g.brush.away = true; hero.shown = true; mu.actor.shown = false; p.setBush(true); p.bush = true;
    d.held = true; d.place(C.x + 4.2, C.z + 0.6, -1.9, y + 0.3, "island"); da.shown = true; da.scan = 1;
    const spot = (x, z, r) => { d.lampFollow = false; d.spot.x = x; d.spot.z = z; d.spot.r = r; };
    spot(C.x + 1.4, C.z + 0.3, 1);
    if (want("c7a")) {
      F.look((t) => ({ pos: at(4.4 - 0.25 * t, 0.7, 0.75), look: at(0, 0.45, 0.82), fov: 42 }));
      yield* F.skip(1.4);
      yield* F.roll("c7a", 2.9, (t, q, i) => {
        const s = F.ease(t / 0.8); d.pos.set(lerp(C.x + 4.2, C.x + 1.35, s), y + 0.12 + 0.05 * Math.sin(t * 3), lerp(C.z + 0.6, C.z + 0.35, s)); da.yaw = lerp(-1.9, -1.75, s); da.yawGoal = null;
        spot(lerp(C.x + 1.4, C.x - 0.55, F.ease((t - 0.5) / 0.6)), C.z + 0.15, 0.85);
        if (i === 2) S_("drone_beep_2", { pos: d.pos }); if (i === 28) F.speak(da, "dro_6"), S_("drone_scan", { pos: d.pos, gain: 0.7 });
      });
    }
    if (want("c7b")) {
      // The lens is inside the light here, and would see nothing but the light
      F.look((t) => ({ pos: [C.x - 0.38, y + 0.13, C.z + 1.42 - 0.12 * t], look: [C.x - 0.55, y + 0.2, C.z], fov: 33, nearest: 0.2 }));
      yield* F.skip(0.9, () => (d.lampA = 0.22));
      yield* F.roll("c7b", 1.6, (t, q, i) => { d.lampA = 0.22; lift = 0.17 + (i > 14 && i < 30 ? -0.12 * Math.sin(((i - 14) / 16) * Math.PI) : 0); if (i === 14) S_("bush_rustle_1", { pos: p.pos }); });
    }
    d.lampA = 1;
    if (want("c7c")) {
      d.pos.set(C.x + 1.35, y + 0.12, C.z + 0.35); da.yaw = -1.75;
      F.look((t) => ({ pos: [C.x - 0.35, y + 0.72, C.z - 0.75 + 0.04 * t], look: [C.x + 1.35, y + 0.98, C.z + 0.35], fov: 40 }));
      yield* F.skip(0.8);
      yield* F.roll("c7c", 2.6, (t, q, i) => { d.pos.y = y + 0.12 + 0.04 * Math.sin(t * 3); if (i === 4) F.speak(da, "dro_7", { from: 0.25 }); if (i === 20) da.gesture?.("no"); if (i === 58) da.alarm = 1, S_("drone_alarm", { pos: d.pos, gain: 0.8 }); });
    }
    if (want("c7d")) {
      lift = 0.1; da.scan = 0; da.alarm = 1;
      F.look((t) => ({ pos: at(4.6, -0.6, 0.7), look: at(0, -0.9 - 0.5 * F.ease(t / 1.4), 0.75), fov: 46 }));
      yield* F.skip(0.6);
      yield* F.roll("c7d", 2.2, (t, q, i) => {
        if (i === 1) F.speak(da, "dro_5", { from: 0.27, to: 1.2 }); if (i === 8) p.walkTo(C.x - 6, C.z + 2.2, { speed: 4.4 }), S_("bush_rustle_2", { pos: p.pos });
        const s = F.ease((t - 0.45) / 1.7); d.pos.set(lerp(C.x + 1.35, C.x - 3.8, s), y + 0.15 + 0.06 * Math.sin(t * 9), lerp(C.z + 0.35, C.z + 1.4, s)); da.yaw = -1.45; spot(p.pos.x, p.pos.z, 0.9);
      });
    }
    p.setBush(false); p.bush = false; p.auto = null; d.held = false;
  }
  if (want("c8")) {
    child(6, 40, 2.6); muffin(7, 40.6, 2.6); hero.shown = true; d.place(6.5, 38, 2.6, null, "island"); d.lampFollow = undefined; g.brush.away = false; F.free(); lift = 0;
    g.cutscene = 0; st.locked = false;
    cap.go(d);
    yield* F.skip(8.75);
    F.log.length = 0;
    yield* F.roll("c8", 3.4);
  }
  if (want("c9")) {
    cap.make = false; cap.d = d; cap.stage(); cap.crown?.(true); const K = cap.king, ka = K.actor; F.free(); hero.shown = mu.actor.shown = false; p.place(cap.room.spot("arrive").x, cap.room.spot("arrive").z, Math.PI, null);
    const b = cap.room.spot("boss"), f = round(b.x, b.y, b.z, 0); F.notes.push(JSON.stringify({ b, o: cap.room.origin, arrive: cap.room.spot("arrive") }));
    ka.feel("proud");
    F.look((t) => ({ pos: f(2.95 - 0.12 * t, 0.3, 1.38), look: f(0, 0.32, 1.42), fov: 41 }));
    yield* F.skip(1.5);
    child(b.x + 0.8, b.z + 0.1, -0.2, b.y - 1.6); p.held = true; hero.shown = true; g.brush.away = true;
    yield* F.roll("c9", 4.6, (t, q, i) => {
      if (i === 2) F.speak(ka, "rig_3", { from: 3.0, mood: "proud" }), ka.gesture("hands");
      const up = i < 74 ? -1.6 : -1.6 + 2.1 * F.out((i - 74) / 8); p.pos.set(b.x + 0.8, b.y + up, b.z + 0.1); hero.yaw = p.yaw = -0.2; p.vel.set(0, 0, 0);
      if (i === 78) F.speak(hero, "rig_boeh", { mood: "joy" }), hero.gesture("cheer");
      if (i === 80) ka.feel("scared"), ka.gesture("gasp"), ka.hopStretch(2.4), cap.crown?.(false), K.popHat?.(1.6), ka.popHat?.(1.6), g.cam.shake(0.3), S_("drone_confused", { gain: 0.6 });
    });
  }
})());
