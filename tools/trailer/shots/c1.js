// Hr. Grå inspects the shop
F.calm(11); stage(0.2);
go((function* () {
  const s = st.home.shop, O = s.origin, MM = st.home.mormor, m = MM.actor, G2 = st.graa, a = G2.actor, rug = s.spot("hatch"), door = s.spot("doorIn"), k = s.spots.kaptajn, kp = g.cast.kaptajn, plate = s.spots.muffins;
  g.setSpace("shop"); p.place(rug.x + 2.2, rug.z + 1.4, -2.2, door.y); hero.shown = false; mu.actor.shown = false; s.rug?.(0); s.hatch?.(0);
  const at = (o, y = door.y) => round(o.x, y, o.z, 0);
  const graa = (x, z, yaw) => { G2.brain = null; G2.solid = false; G2.held = false; G2.place(x, z, yaw, door.y, "shop"); G2.always = a.shown = true; a.colour = 0; a.feel("angry"); a.yawGoal = null; };
  const mor = (x, z, yaw) => { MM.stop?.(); MM.brain = null; MM.place(x, z, yaw, door.y, "shop"); m.shown = true; m.knitting = 0; };
  F.notes.push(JSON.stringify({ O, rug, door, k, plate, mormor: s.spot("mormor") }));
  graa(rug.x + 0.6, rug.z + 1.7, -2.4); yield* F.skip(3); // his colours run off first
  if (want("c1")) {
    F.free(); graa(door.x, door.z - 0.8, 0); s.door?.(0); a.shown = false;
    F.look((t) => ({ pos: [lerp(O.x + 0.62, O.x + 0.42, F.ease(t / 2.6)), door.y + lerp(0.34, 0.42, t / 3), lerp(O.z + 0.35, O.z + 0.1, F.ease(t / 2.6))], look: [door.x - 0.05, door.y + lerp(1.02, 1.2, F.ease(t / 2.4)), door.z], fov: lerp(56, 50, F.ease(t / 2.6)) }));
    yield* F.skip(0.9);
    yield* F.roll("c1", 3.4, (t, q, i) => {
      if (i === 4) s.door?.(1), S_("door_creak"), S_("bell"); if (i === 7) a.shown = true;
      if (i === 30) G2.go(door.x - 0.12, door.z + 0.75, { speed: 1.15, near: 0.08, timeout: 5 });
      if (i === 62) a.lookAt(() => v3(O.x - 3, 1.4, O.z + 0.6)); if (i === 80) a.lookAt(() => v3(O.x + 4, 1.4, O.z + 0.6)); if (i === 92) a.lookAt(null);
    });
    G2.stop?.(); a.lookAt(null); s.door?.(0);
  }
  if (want("c2")) {
    F.look((t) => ({ pos: [k.x + 0.42 - 0.06 * t, k.y + 0.34, k.z + 1.02 - 0.12 * t], look: [k.x - 0.04, k.y + 0.225, k.z], fov: 36 }));
    kp.next = 99, (kp.fid = null); // nobody preens their feathers while they are telling on somebody
    yield* F.skip(0.8);
    kp.feel("sly");
    yield* F.roll("c2", 2.0, (t, q, i) => {
      if (i === 3) S_("parrot_squawk_1", { pos: k, gain: 0.7 }), kp.feel("surprised");
      if (i === 3 || i === 20 || i === 37) kp.cryT = 0, kp.crestUp.kick(7); // the wings help
      if (i === 8) F.speak(kp, "ins_4", { from: 2.2 });
    });
  }
  if (want("c3")) {
    // Nobody but the bird says anything: a slow turn of the head, and the hat is the first one to understand
    F.free(); graa(rug.x + 1.5, rug.z + 1.7, -2.4); a.lookAt(() => v3(G2.pos.x - 1.2, door.y + 1.5, G2.pos.z - 1.6));
    yield* F.skip(0.6);
    { const f = round(G2.pos.x, door.y, G2.pos.z, -2.4); F.look((t) => ({ pos: f(1.36 - 0.2 * F.ease(t / 2), 0.1, 1.66), look: f(0, -0.04, 1.685 - 0.02 * t), fov: 33 })); }
    yield* F.skip(0.9);
    yield* F.roll("c3", 2.2, (t, q, i) => {
      if (i === 4) a.lookAt(() => v3(G2.pos.x - 2, door.y + 1.62, G2.pos.z + 0.1)), a.feel("surprised"); // the bird looks to the left, so he looks to the right
      if (i === 6) F.speak(a, "ins_5", {});
      if (i === 44) a.feel("angry");
    });
    a.lookAt(null);
  }
  if (want("c4")) {
    muffin(plate.x, plate.z, Math.PI * 0.1, plate.y); mu.held = true; mu.actor.place(plate.x, plate.y, plate.z, Math.PI * 0.1); mu.actor.scaleNow = 0.5; mu.actor.feel("asleep");
    F.look((t) => ({ pos: [plate.x + 0.42 - 0.06 * t, plate.y + 0.42, plate.z + 1.22 - 0.08 * t], look: [plate.x, plate.y + 0.13, plate.z], fov: 32 }));
    yield* F.skip(1);
    yield* F.roll("c4", 2.4, (t, q, i) => {
      mu.actor.scaleNow = 0.5; mu.actor.yawGoal = null;
      if (i === 16) mu.actor.feel("scared"), S_("ui_tap", { gain: 0.5 });
      if (i === 18) mu.actor.lookAt(() => v3(plate.x - 2, plate.y + 0.3, plate.z + 1.5)); if (i === 32) mu.actor.lookAt(() => v3(plate.x + 2.4, plate.y + 0.3, plate.z + 1.2)); if (i === 44) mu.actor.lookAt(lens); if (i === 54) mu.actor.lookAt(null), mu.actor.feel("asleep");
    });
    mu.actor.scaleNow = 1; mu.held = false; mu.actor.shown = false;
  }
  if (want("c5")) {
    F.free(); mor(rug.x - 1.2, rug.z + 0.4, 0.9); m.feel("guilty");
    { const f = round(MM.pos.x, door.y, MM.pos.z, 0.9); F.look((t) => ({ pos: f(1.32 - 0.05 * t, 0.36, 0.98), look: f(0, 0, 0.9), fov: 36 })); }
    yield* F.skip(0.9);
    yield* F.roll("c5", 4.2, (t, q, i) => { if (i === 2) F.speak(m, "ins_6", { from: 2.22, mood: "guilty", gesture: "talk2" }); if (i === 40) m.gesture("shrug"); if (i === 74) m.feel("joy"); });
  }
  if (want("c6")) {
    F.free(); graa(rug.x + 0.75, rug.z + 1.35, -2.75); mor(rug.x - 1.15, rug.z + 0.95, 1.9);
    F.look((t) => ({ pos: [rug.x + 0.7 - 0.1 * t, 1.85, -1.95 + 0.12 * t], look: [rug.x + 0.02, 0.66, rug.z + 0.4], fov: 47 }));
    a.holding = "notes"; a.writing = 1;
    yield* F.skip(0.9);
    yield* F.roll("c6", 2.4, (t, q, i) => { if (i === 6) s.bump?.(1, 1), S_("mos_giggle_2", { pos: rug, gain: 0.8, rate: 1.4 }), m.lookAt(rug); if (i === 24) s.bump?.(1, 0), s.bump?.(3, 1), S_("prut_a", { pos: rug, gain: 0.8 }); if (i === 30) m.feel("scared"), m.lookAt(lens); if (i === 44) s.bump?.(3, 0); });
    a.writing = 0; a.holding = "case";
  }
})());
