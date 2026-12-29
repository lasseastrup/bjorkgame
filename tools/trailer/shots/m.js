// Half a second of everything else: the post, the bath, apples, a present, the slide, a pancake and a tongue
const { pieceOf } = await import("/src/content/mail.js"), { Parcel } = await import("/src/game/parcel.js"), { unwrap } = await import("/src/story/unwrap.js"), { strokes } = await import("/src/story/care.js");
F.calm(10.6); stage(0.2); g.setSpace("island"); paint(1); sky(1); clear();
g.ui.choose = function* () { return 1; };
g.say = function* () { yield 0.7; }; g.tell = () => {}; g.cutscene = 1; mu.beside = () => {};
const press = () => (g.input.rub += 0.4), heard = (re) => F.log.filter((x) => re.test(x.id)).length;
const tidy = () => { F.free(); F.onFrame = null; F.speed = 1; e.post.dim = 1; hero.hand("L", null).hand("R", null); hero.stoop = 0; hero.stopGestures(); hero.lookAt(null); mu.actor.lookAt(null); mu.held = false; mu.up = 0; g.button = null; F.log.length = F.log.length; };
go((function* () {
  if (want("m1")) {
    const P = st.post; P.make(pieceOf(1)); P.busy = true; hour(10.4);
    const job = g.sched.run(P.open(pieceOf(1)));
    yield* F.skip(0.5);
    yield* F.roll("m1", 1.4, (t, k, i) => { if (i === 30) press(); });
    job?.cancel?.(); P.drop(); P.box.open = P.box.openNow = 0; tidy();
  }
  if (want("m3")) {
    hour(8.5); const f = st.fruit.from.filter((q) => q.kind === "apple")[0];
    const a = 1.4, u = (d, s) => [f.x + Math.sin(a) * d + Math.cos(a) * s, f.z + Math.cos(a) * d - Math.sin(a) * s], [cx, cz] = u(0.75, 0.72), [mx, mz] = u(1.5, -0.42), y = hgt(mx, mz);
    child(cx, cz, yawTo({ x: cx, z: cz }, f)); muffin(mx, mz, a - 0.1); mu.actor.feel("happy"); g.stats.fr_bonk = 0; g.brush.away = true;
    F.look((t) => { const [x, z] = u(4.35 - 0.2 * t, 0.1), [lx, lz] = u(0.9, 0.12); return { pos: [x, y + 0.72, z], look: [lx, y + 0.86, lz], fov: 38 }; });
    yield* F.skip(1.0);
    g.sched.run(st.fruit.shake(f));
    yield* F.skip(0.5);
    yield* F.roll("m3", 1.6, (t, k, i) => { if (i === 21) hero.stopGestures(), hero.lookAt(() => mu.actor.j.tip.getWorldPosition(v3(0, 0, 0))), hero.facePoint(mu.pos), hero.feel("joy"), hero.gesture("laugh"); });
    tidy();
  }
  if (want("m2a", "m2b")) {
    const C = st.home.pets.care; tidy(); g.setSpace("shop"); hour(10.6); hero.shown = true; muffin(st.home.shop.origin.x, st.home.shop.origin.z, 0); for (const [i, n] of ["pip", "pop"].entries()) { const b = C.b[n], q = C.at(3.6 + 0.3 * i, 0, 1.2); b.place(q.x, q.z, 0, null, "shop"); b.always = b.actor.shown = true; } g.sched.run(C.wash());
    let armed = false; F.onFrame = () => { if (heard(/^splash_big/) >= 2 && !armed) press(); };
    yield* F.until(() => heard(/^splash_big/) >= 1, 6);
    yield* F.roll("m2a", 1.0);
    yield* F.until(() => heard(/^scrub_/) >= 2, 9); F.speed = 1.7;
    yield* F.roll("m2b", 1.4);
    F.onFrame = null; F.speed = 1;
  }
  if (want("m7")) {
    const C = st.home.pets.care, b = C.b.boelle, a = b.actor, L = e.post.lens; g.setSpace("shop"); tidy(); L.dry(); goneB(mu); mu.actor.shown = false; hero.shown = false;
    b.brain = null; b.stop(); b.held = false; const s = C.at(0.06, 0, 1.95), n = C.at(0.09, 0, 2.47); b.place(s.x, s.z, 0, null, "shop"); b.always = a.shown = true; a.facePoint(C.at(0.1, 0.44, 3.05)); a.wag = 1; a.feel("surprised"); C.see(a);
    F.look(() => ({ pos: C.at(0.1, 0.44, 3.05).toArray(), look: C.at(0.08, 0.41, 1.85).toArray(), fov: 46 }));
    yield* F.skip(0.8);
    a.sniff = 1; b.go(n.x, n.z, { speed: 1.1, near: 0.06, timeout: 1.4, snap: false });
    yield* F.skip(0.35);
    yield* F.roll("m7", 1.7, (t, k, i) => { if (i === 5) a.sniff = 0, a.feel("love"); if (i === 9) L.lick(), S_("lick_1"), S_("lick_2", { delay: 0.52 }); });
    L.dry(); tidy();
  }
  if (want("m4", "m5", "m5b", "m6")) {
    const H = st.house, K = H.kitchen, o = H.room.origin; hero.shown = true; g.setSpace("house"); hour(10.8); muffin(o.x + 1, o.z + 1, 0, o.y);
    if (want("m4")) {
      goneB(mu); mu.actor.shown = false; g.sched.run(H.whee());
      yield* F.skip(0.2);
      yield* F.roll("m4", 1.6);
      yield* F.skip(1.2); tidy();
    }
    if (want("m5", "m5b")) {
      const t = new Parcel(g, { size: 1.15, wrap: "red" }), x = 0.4, z = 1.0; muffin(o.x, o.z, 0, o.y); t.at(o.x + x, o.y, o.z + z, 0); t.floor = () => o.y; let k = 0;
      g.sched.run(unwrap(g, t, { light: true })); F.onFrame = press;
      yield* F.until(() => heard(/^paper_rip_1/) >= 1, 9); F.speed = 1.3;
      yield* F.roll("m5", 1.0); F.speed = 1;
      yield* F.until(() => heard(/^box_peek/) >= 1, 9); F.onFrame = null;
      yield* F.skip(1.0); press(); F.speed = 1.35;
      yield* F.roll("m5b", 1.2); F.speed = 1;
      yield* F.skip(1.0); t.remove?.(); tidy();
    }
    if (want("m6")) {
      let peel = 0, squish = 0; const s0 = K.sfx; K.sfx = (id, q) => { if (id === "pan_peel") peel++; if (/^squish/.test(id)) squish++; return s0.call(K, id, q); };
      muffin(o.x, o.z, 0, o.y); g.sched.run(H.stage.play(K.pancakes())); F.onFrame = press; g.stats.sp_mad = 5;
      yield* F.until(() => peel >= 1, 40); F.onFrame = null;
      yield* F.skip(1.05); F.speed = 1.25;
      yield* F.roll("m6", 1.6);
    }
  }
})());
