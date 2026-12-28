// The ninth lamp. All the holes in the wall are full, and that has to be photographed. It is not easy with somebody in the picture
// who yawns.
import { beat, pick, until, TILE } from "../kit.js";
import { hatIcon } from "../../content/hats.js";

/** Two rows in front of the wall, so that every face looks out between two others: [x, z], and what they do for the photographer. */
const ROWS = {
    ib: [-2.18, -2.86, "cheer"], bo: [-1.38, -3.12, "cheer"], selma: [-0.48, -3.22, "wave"], viggo: [0.48, -3.22, "hands"], noor: [1.34, -3.12, null], fie: [2.14, -2.86, "wave"],
    karla: [-1.34, -1.76, "cheer"], anton: [-0.68, -2.02, "cheer"], malle: [0.68, -2.02, "hands"],
  },
  /** Some of them do not get any further than this. */
  GONE = { anton: "nap", viggo: "doze" };

export function* nine(T, a, dreams) {
  const { g, A, kids, room: r, cut, glide } = T,
    hq = g.story.hq,
    p = g.player,
    h = g.hero,
    c = g.muffin,
    tall = g.cam.portrait,
    all = Object.keys(kids),
    lens = () => g.engine.camera.position,
    homes = hq.living.map((id) => [hq.nest(id), hq.monsters[id].actor]).sort((x, y) => x[0] - y[0]);
  // It has got late, so that one can see how they shine
  const was = g.mood.hour;
  g.mood.hour = 20.6;
  g.mood.snapLight = true;
  // One lamp after the other, and somebody lives in every one of them
  for (const [n] of homes) if (n !== hq.nest("gab")) r.home[n] = 0;
  T.face("karla", a).lookAt(() => a.pos);
  T.close("karla", { yaw: 0.4 });
  const count = g.sched.run(T.say("gab_15", { mood: "joy" }));
  yield beat(g, 1.15);
  r.home[hq.nest("gab")] = 0;
  cut([0.1, 2.0, 1.7], [0, 1.5, -4.4], tall ? 58 : 44, 1.2);
  glide([0, 1.95, 1.2], [0, 1.52, -4.4], 3.4, tall ? 57 : 42, 1.2);
  for (const [n, m] of homes) {
    yield beat(g, 0.2);
    r.home[n] = 1;
    g.audio.sfx(`stardust_${Math.min(8, n + 1)}`, { gain: 0.8, vary: 0 });
    m.feel("joy");
    m.squash.kick(3.5);
    m.gesture("wave");
  }
  yield* until(() => count.done, 3);
  yield beat(g, 0.7);

  // Everybody closer together! And look over here!
  for (const id of all) {
    const [x, z, pose] = ROWS[id],
      b = T.put(id, [x, z, -x * 0.06]);
    b.actor.lookAt(lens);
    b.actor.feel(id === "noor" ? "happy" : "joy");
    if (pose) b.actor.gesture(pose, { hold: true });
  }
  const me = hq.at(0.02, 0, -1.8),
    q = hq.at(1.26, 0, -1.76);
  p.place(me.x, me.z, 0, r.origin.y);
  c.mode = "stay";
  c.place(q.x, q.z, -0.1, q.y, "hq");
  c.actor.lookAt(lens);
  c.actor.feel("joy");
  h.lookAt(lens);
  h.feel("joy");
  h.gesture("cheer", { hold: true });
  for (const [, m] of homes) m.lookAt(lens);
  cut(tall ? [0, 2.45, 4.4] : [0, 2.45, 2.5], [0, 1.12, -3.2], tall ? 52 : 40, 1);
  const film = g.ui.camera.tale();
  try {
    const tick = (n) => g.audio.sfx(n % 2 ? "clock_tick" : "clock_tock", { gain: 0.9, vary: 0 });
    yield beat(g, 0.8);
    tick(1);
    yield beat(g, 0.7);
    tick(0);
    // Oh no
    a.feel("sleepy");
    a.yawn({
      k: 1,
      hold: 2,
      out: () => {
        const R = r.bounds;
        g.yawns.send({ x: a.pos.x, y: r.origin.y, z: a.pos.z + 0.8 }, { speed: 5, far: 10, tall: 0.36, box: [R.minX, R.maxX, R.minZ, R.maxZ] });
        for (const id of all) {
          const k = A(id);
          g.sched.run((function* () {
            yield 0.04 + 0.09 * Math.hypot(k.pos.x - a.pos.x, k.pos.z - a.pos.z) * Math.random();
            k.stopGestures();
            k.feel(GONE[id] ? "asleep" : "yawn");
            k.gesture(GONE[id] ?? "yawn", { hold: !!GONE[id] });
          })());
        }
        homes.forEach(([, m], i) => m !== a && g.sched.run((function* () { yield 0.1 + 0.05 * i; m.stopGestures(); m.feel(i % 3 ? "asleep" : "sleepy"); })()));
        c.actor.feel("yawn");
        h.stopGestures();
        h.feel("surprised");
      },
    });
    g.audio.sfx("gab", { pos: a.pos, gain: 0.9, delay: 0.6 });
    for (let i = 0; i < 4; i++) g.audio.sfx(`gaab_${1 + i}`, { gain: 0.5, delay: 1.25 + 0.17 * i, limit: 0 });
    yield beat(g, 0.7);
    tick(1);
    yield beat(g, 1.5);
    yield* film.click("Alle ni");
    // While the picture gets its colours, they fall asleep one after the other where they stand
    r.hush = 0.6;
    all.forEach((id, i) => {
      const k = A(id);
      g.sched.run((function* () {
        yield beat(g, 0.4 + 0.22 * i);
        k.lookAt(null);
        k.stopGestures();
        k.feel("asleep");
        k.gesture(k.wheels ? "doze" : "nap", { hold: true });
        g.audio.sfx("snore_out", { pos: k.pos, gain: 0.3, rate: 1.1 + 0.1 * (i % 5) });
        g.dreams.of(k, dreams[id], { space: "hq", r: 0.19, up: k.wheels ? 0.34 : 0.1, side: i % 2 ? 0.16 : -0.16 });
      })());
    });
    for (const [, m] of homes) if (m !== a) m.lookAt(null), m.feel("asleep");
    c.actor.lookAt(null);
    c.actor.feel("asleep");
    yield* film.look(3.6);
  } finally {
    film.close();
  }

  // He has seen to all of them
  h.lookAt(() => a.pos);
  h.feel("happy");
  g.mood.tune = { set: "vugge", gains: { vugge_boks: 0.9 }, fade: 1.2 };
  T.hole("gab", 1.35, 38);
  a.lookAt(() => hq.at(-0.2, 0.3, -2));
  a.feel("love");
  yield beat(g, 0.5);
  yield* g.say("gab_16", { actor: a, mood: "sleepy" });
  a.lookAt(null);
  a.feel("asleep");
  yield beat(g, 0.5);
  h.lookAt(null);
  h.feel("asleep");
  h.gesture("nap", { hold: true });
  cut([0.7, 2.75, -3.75], [-0.15, 0.25, -1.75], tall ? 62 : 52, 1.1);
  glide([0.4, 2.95, -3.4], [-0.1, 0.25, -1.8], 5, tall ? 62 : 52, 1.1);
  for (let i = 0; i < 3; i++) g.audio.sfx(i % 2 ? "snore_in" : "snore_out", { gain: 0.4, rate: 0.9 + 0.15 * i, delay: 0.9 * i });
  yield beat(g, 1.9);
  g.lids.hold(1, 1.6);
  yield* until(() => g.lids.shut, 3);
  yield beat(g, 0.7);

  // The next morning somebody has put something on our head
  g.mood.tune = null;
  g.mood.hour = 9.6;
  g.mood.snapLight = true;
  g.dreams.clear();
  r.hush = 0;
  hq.settle();
  for (const [, m] of homes) m.feel("happy");
  a.feel("asleep");
  const w = hq.at(0.9, 0, -2.35);
  p.place(w.x, w.z, -0.3, r.origin.y);
  h.stopGestures();
  h.feel("sleepy");
  c.mode = "follow";
  c.beside();
  c.actor.feel("happy");
  const fresh = !g.state.hats.includes("nathue");
  if (fresh) g.state.hats.push("nathue");
  g.state.look.hat = "nathue";
  g.story.wearHat("nathue");
  g.save.write();
  cut(tall ? [0.2, 1.05, -0.35] : [0.3, 0.98, -0.72], [0.95, 0.98, -2.35], tall ? 46 : 42, 1);
  g.audio.sfx("hane", { gain: 0.5 });
  g.lids.hold(0, 3);
  yield beat(g, 0.9);
  g.mood.hour = was;
  h.gesture("yawn");
  h.feel("yawn");
  yield beat(g, 1.6);
  const star = () => {
    const e = h.j.head.matrixWorld.elements;
    return { x: e[12] - 0.42, y: e[13] + 0.5, z: e[14] + 0.3 };
  };
  h.lookAt(star);
  h.feel("surprised");
  g.audio.sfx("stardust_6", { gain: 0.9 });
  g.fx.burst(star(), 16, { y: 0, tile: [TILE.star, TILE.spark], color: "#ffe27a", size: 0.12, speed: 1.2, life: 0.9 });
  g.ui.toast({ svg: hatIcon("nathue"), text: "Nathue", sub: "Med lys i stjernen" });
  yield beat(g, 0.9);
  h.gesture("laugh");
  h.feel("joy");
  yield beat(g, 1);
  // And he has been awake the whole time
  h.lookAt(() => a.pos);
  T.hole("gab", 1.3, 36);
  g.lids.hold(null);
  g.audio.sfx("snore_out", { pos: a.pos, gain: 0.6, rate: 0.7 });
  yield beat(g, 1.1);
  a.feel("surprised");
  g.fx.emote(a, TILE.bang, { color: "#ffe27a", y: 0.2 });
  yield* g.say("gab_18", { actor: a, mood: "guilty" });
  a.feel("sleepy");
  a.gesture(pick(["scratch", "gulp"]));
  yield beat(g, 0.5);
}
