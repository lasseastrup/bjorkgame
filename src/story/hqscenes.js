// The great moments in the headquarters: the password at the hatch, the first visit, the meeting round the map before
// everybody goes out, and the evening when one more lamp is lit in the wall.
import { Stage } from "./stage.js";
import { strokes, QUIET } from "./care.js";
import { slices } from "./cake.js";
import { all, beat, clamp, flat, lerp, over, pick, until, v3, want, yawTo, TILE, THREE } from "./kit.js";
import { LITTLE } from "../content/catchers.js";

const DZ = 2.98; // where the door is, seen from the middle of the muffin

// --- The door ----------------------------------------------------------------------------------------------------------------------
/** A stage outside, in front of the muffin; +z is towards whoever knocks. */
export function porch(hq) {
  const { x, y, z } = hq.prop.root.position,
    turn = hq.prop.root.rotation.y,
    s = Math.sin(turn),
    c = Math.cos(turn),
    P = {
      g: hq.g,
      id: "island",
      outdoors: true,
      turn,
      at: (lx, ly, lz) => v3(x + lx * c + lz * s, ly === undefined ? hq.g.world.ground.heightAt(x + lx * c + lz * s, z - lx * s + lz * c) : y + ly, z - lx * s + lz * c),
    };
  return (P.stage = new Stage(P));
}
export function* password(hq) {
  const { g, prop } = hq,
    s = porch(hq),
    h = g.hero,
    selma = hq.kids.selma,
    eyes = selma.actor,
    at = (x, y, z) => s.at(x, y, z);
  yield* s.play((function* () {
    s.frame({ hero: [0.1, DZ + 0.84, Math.PI + 0.12, 0.06], muffin: [0.95, DZ + 1.1, Math.PI + 0.5, 0.06], cam: [-1.55, 1.12, DZ + 2.75], look: [0.12, 0.72, DZ + 0.1], fov: 40, tall: { cam: [-1.1, 1.25, DZ + 3.1], look: [0.15, 0.78, DZ + 0.1], fov: 40 } });
    s.stays = null;
    let k = 0;
    s.each((dt) => (k = Math.max(0, k - dt * 5)));
    h.lookAt(() => at(0, 0.72, DZ));
    h.hand("R", () => at(0.02, 0.62, DZ + 0.2 - 0.16 * Math.sin(Math.min(1, k) * Math.PI)));
    yield beat(g, 0.4);
    yield* strokes(g, {
      n: 3,
      icon: "hand",
      label: "Bank",
      gap: 0.3,
      back: false,
      stroke: (i) => {
        k = 1;
        g.audio.sfx("knock", { pos: at(0, 0.7, DZ), rate: 1 + i * 0.04, vary: 0.02 });
        prop.knock(1.6);
        g.cam.shake(0.04);
        g.fx.puff(at(0, 0.9, DZ + 0.12), { n: 3, size: 0.12, color: "#fff3e0", y: 0 });
      },
    });
    g.button = QUIET;
    h.hand("R", null);
    yield beat(g, 0.55);
    // A flap opens, and there are two eyes behind it
    const q = at(0, -0.125, DZ - 0.3);
    selma.stop();
    selma.brain = null;
    selma.held = false;
    selma.solid = false;
    selma.hidden = false;
    selma.place(q.x, q.z, hq.prop.root.rotation.y, q.y, "island");
    selma.held = true;
    selma.wasNear = undefined;
    eyes.shown = true;
    eyes.lookAt(() => h.pos);
    prop.peep = 1;
    g.audio.sfx("hatch_open", { pos: at(0, 0.7, DZ), rate: 1.7, gain: 0.8 });
    h.feel("surprised");
    s.frame({ cam: [-0.62, 0.86, DZ + 1.72], look: [0.04, 0.7, DZ - 0.05], fov: 34, blur: 0.3, tall: { cam: [-0.45, 0.95, DZ + 2.0], look: [0.04, 0.72, DZ - 0.05], fov: 34 } });
    yield* g.say("hq_dor_1", { actor: eyes, mood: "sly" });
    yield* g.say("hq_dor_2", { actor: eyes, mood: "sly" });
    let words = [{ icon: "sock", text: "Sok", no: "hq_dor_3" }, { icon: "broccoli", text: "Broccoli", no: "hq_dor_4" }, { icon: "cake", text: "Kage" }];
    for (;;) {
      const w = words[g.fast ? words.length - 1 : yield* g.ui.choose(words)];
      h.gesture("talk1");
      if (!w.no) break;
      yield beat(g, 0.3);
      yield* g.say(w.no, { actor: eyes, mood: w.no === "hq_dor_4" ? "scared" : "happy" });
      words = words.filter((q) => q !== w);
    }
    h.feel("joy");
    yield* g.say("hq_dor_5", { actor: eyes, mood: "joy" });
    prop.peep = 0;
    g.audio.sfx("hatch_close", { pos: at(0, 0.7, DZ), rate: 1.7, gain: 0.8 });
    s.frame({ cam: [-1.3, 1.05, DZ + 2.9], look: [0.05, 0.72, DZ], fov: 40, tall: { cam: [-0.9, 1.2, DZ + 3.2], look: [0.1, 0.78, DZ], fov: 40 } });
    yield beat(g, 0.35);
    prop.open = 1;
    hq.away(selma);
    g.audio.sfx("door_creak", { pos: at(0, 0.7, DZ), gain: 0.8 });
    g.audio.sting("sting_seen", { duck: 0.4 });
    yield beat(g, 0.75);
    // The rest happens while the round window closes
    yield* g.iris(false, 0.55);
  })());
}

// --- Inside ------------------------------------------------------------------------------------------------------------------------------
/** What every scene in the room uses. Places are seen from the middle of the floor. */
function tools(hq) {
  const { g, stage: s, kids } = hq,
    { cam } = g,
    A = (id) => kids[id].actor,
    P = (q) => hq.at(...q).toArray();
  const T = {
    g,
    s,
    A,
    kids,
    room: hq.room,
    /** One of them stands (or sits) somewhere: [x, z, yaw, y]. */
    put: (id, at, o) => {
      const b = hq.put(kids[id], at, o);
      b.solid = false;
      b.actor.stopGestures();
      b.actor.lookAt(null);
      return b;
    },
    cut: (a, b, fov = 40, k = 1.35) => cam.cut(cam.back(P(a), P(b), k), P(b), fov),
    glide: (a, b, time, fov = 40, k = 1.35) => g.sched.run(cam.move(cam.back(P(a), P(b), k), P(b), { time: beat(g, time), fov })),
    face: (id, to) => {
      const a = A(id),
        q = to.pos ?? to;
      a.yaw = yawTo(a.pos, q);
      return a;
    },
    /** A line, and the one who says it is looked at from close by; closer still on an upright phone, or somebody else stands in between. */
    close: (id, { dist = 1.15, ...o } = {}) => cam.close(A(id), { yaw: 0.3, dist: dist * (cam.portrait ? 0.62 : 1), fov: 34, ...o }),
    /** Whoever lives in one of the holes in the wall. */
    hole: (id, k = 1.6, fov = 36) => {
      const q = hq.room.meta.spots[`nest${hq.nest(id)}`],
        l = 1 - k / Math.hypot(q[0], q[2]),
        high = q[1] > 1.2 ? 0.1 : 1.1, // up there one looks in below the flags
        a = hq.monsters[id].actor,
        tall = (a.headHeight ?? 0.8) * (a.scaleNow ?? 1);
      T.cut([q[0] * l, q[1] + tall * high, q[2] * l], [q[0], q[1] + tall * 0.72, q[2]], fov, 1.2);
      return a;
    },
    say: (id, o = {}) => g.say(id, { mood: "happy", ...o }),
    each: (fn, gap = 0.07, ids = Object.keys(kids)) => ids.forEach((id, i) => g.sched.run((function* () { yield i * gap; fn(A(id), id, kids[id]); })())),
    cheer: (ids) =>
      T.each((a, id, b) => {
        a.feel("joy");
        a.gesture("cheer");
        if (!a.sits) b.hop(3.6 + Math.random());
      }, 0.05, ids),
    look: (at) => T.each((a) => a.lookAt(at), 0.03),
  };
  return T;
}

/** The first time: it is dark, and then it is not. */
export function* tour(hq) {
  const T = tools(hq),
    { g, room: r, A, put, cut, glide, close, say } = T,
    h = g.hero,
    me = () => h.pos;
  hq.home = false;
  yield* hq.stage.play((function* () {
    // Everybody stands in a half circle and holds their breath
    put("karla", [-1.25, -1.0, 4.12]);
    put("selma", [-0.62, -1.95, -1.62]);
    put("viggo", [-1.95, -0.12, -2.75]);
    put("ib", [-0.2, -2.55, -1.45]);
    put("bo", [-0.35, -3.1, -1.25]);
    put("noor", [-4.42, 0.68, 2.1, 0.7], { sits: 1, swing: 1 });
    put("fie", [-2.7, 0.35, 3.05]);
    put("anton", [-2.25, 0.75, 3.0]);
    put("malle", [-3.05, 0.85, 3.1]);
    hq.stage.frame({ hero: [-2.62, -1.92, 1.02], muffin: [-2.95, -1.42, 1.1], cam: [-3.72, 1.42, -2.75], look: [-1.1, 0.55, -1.0], fov: 52, blur: 0 });
    yield* g.scene((function* () {
      const post = g.engine.post;
      hq.stage.off.push(() => (post.dim = 1));
      post.dim = 0.13;
      h.feel("surprised");
      cut([-3.4, 1.38, -3.0], [-1.1, 0.6, -1.0], 52, 1.12);
      g.sched.run(g.iris(true, 0.8));
      yield beat(g, 1.4);
      g.audio.sfx("lantern", { gain: 1 });
      g.sched.run(over(beat(g, 0.18), (t) => (post.dim = lerp(0.13, 1, t))));
      g.audio.sting("sting_title", { duck: 0.6 });
      const all_ = ["selma", "viggo", "ib", "bo", "fie", "anton", "malle"];
      T.cheer(all_);
      A("karla").shouting = true;
      A("karla").feel("joy");
      for (let i = 0; i < 4; i++) g.fx.confetti(hq.at(-0.9 - i * 0.5, 1.2, -1.6 + i * 0.4), 34, 1.6, 2.4);
      g.audio.sting("sting_friend", { duck: 0.3 });
      h.gesture("gasp");
      glide([-3.3, 1.62, -3.05], [-1.1, 0.62, -0.9], 3.4, 54, 1.12);
      yield* say("hq_ind_1", { mood: "joy" });
      A("karla").shouting = false;
      yield beat(g, 0.5);
      T.look(me);
      close("karla", { yaw: -0.35, dist: 1.3 });
      A("karla").gesture("wave");
      yield* say("hq_ind_2", { mood: "proud" });
      // How large it is in here
      cut([-1.5, 1.35, 2.5], [0.1, 1.7, -1.8], 60, 1.0);
      glide([0.2, 1.9, 3.7], [0, 2.3, -1.6], 3.6, 60, 1.0);
      h.lookAt(() => hq.at(0, 3.4, 0));
      yield beat(g, 1.2);
      yield* say("hq_ind_3", { mood: "neutral", far: true });
      yield beat(g, 0.3);
      T.face("ib", h);
      close("ib", { yaw: 0.3 });
      yield* say("hq_ind_4", { mood: "neutral", gesture: "nod" });
      close("selma", { yaw: -0.4, dist: 1.05 });
      A("selma").gesture("cheer");
      yield* say("hq_ind_5", { mood: "proud" });
      close("viggo", { yaw: 0.6, dist: 1.05 });
      A("viggo").gesture("wave");
      yield* say("hq_ind_6", { mood: "scared" });
      // The twins
      put("ib", [-1.1, -1.75, 4.3]);
      put("bo", [-1.35, -1.3, 4.3]);
      put("selma", [-0.2, -2.6, -1.6]);
      g.cam.two(A("ib"), A("bo"), { side: -1, dist: 1.0, fov: 34, open: 0.5 });
      A("ib").lookAt(me);
      A("bo").lookAt(me);
      yield* say("hq_ind_7");
      yield* say("hq_ind_8");
      A("ib").lookAt(A("bo"));
      A("ib").gesture("think");
      yield* say("hq_ind_9", { mood: "surprised" });
      A("bo").lookAt(A("ib"));
      yield* say("hq_ind_10", { gesture: "pet" });
      yield beat(g, 0.35);
      // Somebody up on the shelf
      cut([-3.0, 1.25, -0.35], [-4.35, 1.2, 0.72], 40, 1.2);
      glide([-3.25, 1.3, -0.1], [-4.35, 1.2, 0.72], 3.4, 36, 1.2);
      yield beat(g, 0.4);
      yield* say("hq_ind_11", { mood: "neutral", gesture: "shh" });
      // … and down on the floor
      put("fie", [-2.45, -0.5, 3.75]);
      put("anton", [-2.2, -0.95, 3.95]);
      put("malle", [-2.8, -0.2, 3.6]);
      put("ib", [-0.2, -2.55, -1.45]);
      put("bo", [-0.35, -3.1, -1.25]);
      cut([-3.85, 0.72, -1.55], [-2.45, 0.47, -0.55], 42, 1.3);
      T.each((a, id, b) => (a.gesture("wave"), b.hop(3)), 0.12, ["fie", "anton", "malle"]);
      yield* say("hq_ind_12", { mood: "joy" });
      close("malle", { yaw: 0.2, dist: 0.95 });
      A("malle").gesture("cower");
      yield* say("hq_ind_13", { mood: "angry" });
      h.feel("joy");
      h.gesture("laugh");
      // What they do
      put("selma", [-0.75, -2.05, -1.55]);
      put("karla", [-1.5, -1.25, 4.18]);
      put("fie", [-2.75, 0.4, 3.0]);
      put("anton", [-2.3, 0.8, 2.95]);
      put("malle", [-3.15, 0.8, 3.1]);
      close("karla", { yaw: 0.3, dist: 1.25 });
      yield* say("hq_ind_14", { mood: "neutral", gesture: "no" });
      close("selma", { yaw: -0.4, dist: 1.0 });
      yield* say("hq_ind_15", { mood: "joy", gesture: "cheer" });
      cut([0.4, 1.3, 1.6], [0, 1.75, -4.8], 56, 1.12);
      glide([0, 1.65, 0.6], [0, 1.85, -4.8], 6, 52, 1.12);
      for (let i = 0; i < r.home.length; i++) g.sched.run((function* () {
        yield beat(g, 0.3 + i * 0.16);
        r.home[i] = 1;
        g.audio.sfx("lantern", { gain: 0.35, rate: 1.3 + i * 0.05 });
        yield beat(g, 3.2);
        r.home[i] = 0;
      })());
      yield* say("hq_ind_16", { far: true });
      yield* say("hq_ind_17", { mood: "sad", far: true });
      // And you?
      T.look(me);
      A("karla").yaw = yawTo(A("karla").pos, h.pos);
      cut([-3.4, 1.2, -2.95], [-1.45, 0.68, -1.2], 44, 1.12);
      yield* say("hq_ind_18", { gesture: "hands" });
    })(), { frame: true });
    cut([-1.05, 0.95, -1.85], [-2.62, 0.6, -1.92], 42, 1.0);
    h.lookAt(() => A("karla").pos);
    const n = yield* g.ui.choose([{ icon: "heart", text: "Ja!" }, { icon: "star", text: "JA!" }, { icon: "cake", text: "Er der kage?" }]);
    yield* g.scene((function* () {
      h.feel("joy");
      h.gesture(n === 2 ? "talk1" : "cheer");
      if (n === 2) {
        close("viggo", { yaw: 0.3, dist: 1.05 });
        T.face("viggo", h);
        yield* say("hq_kag_1", { gesture: "give" });
      } else yield beat(g, 0.5);
      cut([-3.35, 1.55, -3.05], [-1.2, 0.6, -1.0], 54, 1.12);
      T.cheer(["selma", "viggo", "ib", "bo", "fie", "anton", "malle"]);
      A("karla").gesture("cheer");
      h.gesture("cheer");
      g.muffin.cheer();
      g.fx.confetti(h.pos, 70, 2, 3);
      g.audio.sting("sting_friend", { duck: 0.3 });
      yield* say("hq_ind_19", { far: true });
      yield beat(g, 0.5);
      // The whistle
      cut([-1.12, 1.0, -3.3], [-2.05, 0.66, -1.58], 40, 1.3);
      A("karla").gesture("give");
      const w = hq.whistle(),
        a = hq.at(-1.5, 0.75, -1.25),
        b = hq.at(-2.42, 0.62, -1.76);
      hq.stage.put(w);
      g.sched.run((function* () {
        yield* over(beat(g, 1.3), (t) => (w.position.lerpVectors(a, b, t), (w.position.y += Math.sin(t * Math.PI) * 0.25), (w.rotation.y = t * 7)));
        g.audio.sfx("whistle", { pos: b });
        g.fx.burst(b, 14, { y: 0, tile: TILE.star, color: "#ffe27a", size: 0.12, speed: 1, spread: 0.08 });
        h.gesture("cheer");
        yield beat(g, 1.6);
        w.visible = false;
      })());
      yield* say("hq_ind_20", { mood: "proud" });
      yield beat(g, 0.4);
      yield* nobody(hq, T);
    })());
  })());
  g.mark("hq_in");
}
/** There is a cake on the table, and nobody is eating it. */
function* nobody(hq, T) {
  const { g, A, put, cut, glide, close, say, room: r } = T,
    h = g.hero,
    cake = slices(8);
  cake.position.copy(hq.at(0.55, 0.49, -0.62));
  hq.stage.put(cake);
  hq.stage.moved = true;
  put("karla", [-1.35, -1.05, 1.1]);
  put("viggo", [-0.62, -1.62, 0.55]);
  put("selma", [0.35, -1.95, 0.1]);
  put("ib", [1.35, -1.7, -0.75]);
  put("bo", [1.85, -1.2, -1.1]);
  put("fie", [-1.75, -0.35, 1.5]);
  put("anton", [-1.8, 0.2, 1.7]);
  put("malle", [-2.15, -0.75, 1.3]);
  g.player.place(hq.at(-0.15, 0, 0).x, hq.at(0, 0, -1.62).z, 0.3, r.origin.y);
  h.lookAt(() => cake.position);
  g.muffin.held = false;
  g.muffin.place(hq.at(0.95, 0, 0).x, hq.at(0, 0, -1.92).z, -0.4, r.origin.y, "hq");
  g.muffin.actor.lookAt(() => cake.position);
  T.look(() => cake.position);
  close("viggo", { yaw: 0.5, dist: 1.05 });
  yield* say("hq_ka_1", { mood: "joy" });
  // One piece after the other goes up in the air …
  cut([0.95, 1.25, 1.15], [0.5, 0.62, -0.95], 44, 1.35);
  glide([0.8, 1.05, 0.75], [0.52, 0.66, -0.85], 7, 40, 1.35);
  yield beat(g, 0.5);
  g.sched.run(eating(hq, cake, 5));
  yield beat(g, 1.6);
  T.each((a) => a.feel("surprised"), 0.05);
  yield* say("hq_ka_2", { mood: "surprised", gesture: "point" });
  yield beat(g, 0.4);
  yield* say("hq_ka_3", { far: true });
  yield beat(g, 0.4);
  close("viggo", { yaw: 0.45, dist: 1.05 });
  yield* say("hq_ka_4", { mood: "happy", gesture: "nod" });
  yield beat(g, 0.5);
  close("selma", { yaw: 0.3, dist: 1.0 });
  yield* say("hq_ka_5", { mood: "sly", gesture: "think" });
  cut([1.25, 0.95, 0.35], [0.55, 0.66, -0.62], 36, 1.4);
  yield* say("hq_ka_6", { far: true });
  A("selma").gesture("point");
  T.each((a, id, b) => ((a.lookAt(null), a.feel("surprised"), a.gesture("gasp")), !a.sits && b.hop(3.4)), 0.04);
  h.gesture("gasp");
  cut([1.4, 1.5, 1.75], [0.1, 0.62, -1.3], 50, 1.3);
  yield* say("hq_ka_7", { mood: "joy" });
  hq.crumbs = { x: 0.55, z: -0.62 };
  r.alarm = 1;
  r.ring();
  g.audio.sfx("bell", { gain: 1 });
  A("karla").shouting = true;
  close("karla", { yaw: -0.3, dist: 1.3, height: 0.12 });
  yield* say("hq_ka_8", { mood: "joy" });
  A("karla").shouting = false;
}
/** Pieces of cake that float, and get smaller. */
function* eating(hq, cake, n) {
  const g = hq.g;
  for (let i = 0; i < n; i++) {
    const c = cake.children[i],
      from = c.position.clone(),
      up = v3(0.05, 0.42, 0.18),
      q = v3();
    yield* over(beat(g, 0.55), (t) => {
      c.position.lerpVectors(from, up, t);
      c.rotation.set(0.5 * t, c.rotation.y, 0.25 * Math.sin(t * 9) * t);
    });
    for (let k = 1; k <= 3; k++) {
      g.audio.sfx(`bite_${k}`, { pos: cake.position, gain: 0.9 });
      c.bite(k);
      g.fx.burst(c.getWorldPosition(q), 9, { y: 0, spread: 0.05, tile: TILE.crumb, colors: ["#ff9cc2", "#f2c27a", "#fff3da"], size: 0.05, add: 0, up: 0.9, speed: 0.9, g: 6 });
      yield beat(g, 0.24);
    }
    if (i === n - 1) g.audio.sfx("nogen_burp", { pos: cake.position, gain: 0.7 });
  }
}

// --- Before we go out ---------------------------------------------------------------------------------------------------------
/** Where everybody stands round the map: [place at the table, how high above the floor]. */
export const TABLE = { karla: 12, selma: 1.1, viggo: 14.9, ib: 3.5, bo: 4.7, noor: 10.4, fie: 6.2, anton: 7.4, malle: 8.6 };
export const around = (hq, k, r = 1.62) => {
  const a = (k / 16) * Math.PI * 2;
  return [Math.sin(a) * r, 0.1 - Math.cos(a) * r, Math.atan2(-Math.sin(a), Math.cos(a))];
};
export function* briefing(hq, hunt) {
  const T = tools(hq),
    { g, room: r, A, kids, cut, glide, close, say } = T,
    h = g.hero,
    first = !!hq.crumbs;
  if (hunt.opening) return void (yield* hunt.opening(T)); // this time the table is told something else
  hq.home = false;
  for (const id in kids) hq.stand(kids[id]);
  yield* hq.stage.play((function* () {
    hq.stage.moved = true;
    yield* g.scene((function* () {
      const p = g.player,
        me = around(hq, 13.4, 1.6),
        m = around(hq, 16.0, 1.7);
      if (!first) {
        A("karla").shouting = true;
        cut([-3.3, 1.9, 2.9], [-0.1, 0.5, -0.4], 50, 1.15);
        glide([-2.6, 1.75, 3.1], [0, 0.55, -0.2], 4, 48, 1.15);
      } else cut([2.4, 2.0, 3.0], [-0.1, 0.5, -0.3], 48, 1.15);
      for (const id in TABLE) {
        const [x, z, yaw] = around(hq, TABLE[id], id === "karla" ? 1.72 : 1.6),
          q = hq.at(x, 0, z);
        if (first) kids[id].actor.stopGestures();
        kids[id].go(q.x, q.z, { speed: 3.6, near: 0.12, face: yaw, timeout: beat(g, 1.9) });
      }
      const q = hq.at(me[0], 0, me[1]);
      p.walkTo(q.x, q.z, { speed: 3.2, near: 0.14, face: me[2] });
      if (first) g.audio.sfx("bell", { gain: 0.8, rate: 1.02 });
      else yield* say("hq_al_1", { mood: "surprised" });
      A("karla").shouting = false;
      yield beat(g, first ? 1.7 : 0.5);
      p.auto = null;
      p.place(q.x, q.z, me[2], r.origin.y);
      g.muffin.held = false;
      g.muffin.place(hq.at(m[0], 0, 0).x, hq.at(0, 0, m[1]).z, m[2], r.origin.y, "hq");
      for (const id in TABLE) T.put(id, around(hq, TABLE[id], id === "karla" ? 1.72 : 1.6));
      const mid = () => hq.at(0, 0.5, 0.1);
      T.look(mid);
      h.lookAt(mid);
      yield* hunt.brief(T);
      // Where was it seen last? A candle on the map
      const w = hunt.seen;
      if (w) {
        r.map.mark(0, w, hunt.constructor.colour ?? "#ff8fbf");
        const f = r.map.where(w.x, w.z, 0.1);
        cut([f.x - r.origin.x + 0.25, 1.5, f.z - r.origin.z + 1.35], [f.x - r.origin.x, 0.55, f.z - r.origin.z], 40, 1.35);
        glide([f.x - r.origin.x + 0.1, 1.15, f.z - r.origin.z + 0.85], [f.x - r.origin.x, 0.55, f.z - r.origin.z], 3, 36, 1.35);
        g.audio.sfx("lantern", { gain: 0.9, rate: 1.2 });
        g.fx.burst(v3(f.x, f.y, f.z), 12, { y: 0.05, tile: TILE.spark, color: "#ffe27a", size: 0.08, speed: 0.6, spread: 0.03 });
        A("karla").gesture("point");
        if (hunt.where) yield* say(hunt.where, { far: true });
        else yield beat(g, 1.6);
      }
      // Some alone, some two and two, and some in a large group
      if (g.cam.portrait) close("karla", { yaw: 0.3, dist: 1.15 });
      else cut([1.7, 1.45, 2.65], [-0.5, 0.62, -0.35], 46, 1.2);
      A("karla").lookAt(h);
      yield* say("hq_al_2", { mood: "proud", gesture: "point" });
      const n = hq.living.length % 3;
      if (first || n === 1) {
        A("noor").lookAt(h);
        close("noor", { yaw: -0.3 });
        yield* say("hq_al_3", { mood: "neutral", gesture: "shh" });
      }
      if (first || n === 2) {
        g.cam.two(A("ib"), A("bo"), { side: -1, dist: 1.0, fov: 34, open: 0.5 });
        A("ib").lookAt(h);
        yield* say("hq_al_4", { gesture: "talk1" });
        A("bo").lookAt(A("ib"));
        yield* say("hq_al_5", { mood: "surprised", gesture: "shrug" });
      }
      if (first || n === 0) {
        // The small ones turn round to us, all at once
        cut([-0.75, 0.95, 3.55], [0.12, 0.42, 1.62], 44, 1.25);
        for (const id of LITTLE) (A(id).yaw = 0.35 * (LITTLE.indexOf(id) - 1) - 0.2), A(id).lookAt(() => g.engine.camera.position);
        T.cheer(LITTLE);
        yield* say("hq_al_6", { mood: "proud", far: true });
      }
      A("karla").lookAt(h);
      A("karla").yaw = yawTo(A("karla").pos, h.pos);
      p.yaw = yawTo(p.pos, A("karla").pos);
      close("karla", { yaw: 0.35, dist: 1.2 });
      yield* say("hq_al_7", { gesture: "hands" });
    })());
    // With whom?
    cut([0.35, 1.05, 0.55], [around(hq, 13.4)[0], 0.62, around(hq, 13.4)[1]], 40, 1.2);
    h.lookAt(() => A("karla").pos);
    const n = g.fast ? hq.robot ?? 1 : yield* g.ui.choose([{ img: "muffin", text: "Alene" }, { img: "selma", text: "Os tre" }, { img: "karla", text: "Alle" }]);
    hunt.choice = n;
    g.tally(`hq_with_${n}`);
    g.mark(`hq_with_${n}`, g.tally(`hq_with_${n}`) + 1);
    yield* g.scene((function* () {
      h.feel("joy");
      h.gesture("point");
      if (n === 1) {
        g.cam.two(A("selma"), A("viggo"), { side: 1, dist: 1.05, fov: 34, open: 0.5 });
        T.cheer(["selma"]);
        yield* say("hq_va_2", { mood: "joy" });
        A("viggo").lookAt(g.muffin.actor);
        yield* say("hq_va_3", { gesture: "nod" });
        g.muffin.cheer();
      } else {
        close("karla", { yaw: 0.35, dist: 1.25 });
        if (n === 2) T.cheer();
        else g.muffin.cheer();
        yield* say(n ? "hq_va_4" : "hq_va_1", { mood: "joy" });
      }
      yield* huddle(hq, T);
    })());
  })());
}
/** Hands in the middle. Seen from above it is a star, and from below a ring of faces. */
function* huddle(hq, T) {
  const { g, A, put, cut, glide, say, kids, room: r } = T,
    h = g.hero,
    C = [0.05, 3.15],
    order = ["me", "selma", "viggo", "bo", "ib", "karla", "malle", "anton", "fie", "noor"];
  let k = 0,
    up = 0;
  const hands = [];
  order.forEach((id, i) => {
    const a = (i / order.length) * Math.PI * 2 + 0.25,
      R = id === "karla" ? 0.98 : kids[id] && A(id).size < 0.8 ? 0.72 : 0.8,
      x = C[0] + Math.sin(a) * R,
      z = C[1] + Math.cos(a) * R,
      yaw = a + Math.PI,
      who = id === "me" ? h : A(id);
    if (id === "me") g.player.place(hq.at(x, 0, 0).x, hq.at(0, 0, z).z, yaw, r.origin.y);
    else put(id, [x, z, yaw]);
    who.lookAt(() => hq.at(C[0], 0.5 + up, C[1]));
    who.stopGestures();
    const s = Math.sin(a),
      c = Math.cos(a);
    who.hand("R", () => hq.at(C[0] + s * lerp(0.42, 0.13, k) + c * 0.03, 0.46 + i * 0.012 + up, C[1] + c * lerp(0.42, 0.13, k) - s * 0.03));
    hands.push(who);
  });
  g.muffin.held = false;
  g.muffin.place(hq.at(C[0], 0, 0).x, hq.at(0, 0, C[1]).z, 0.4, r.origin.y, "hq");
  g.muffin.held = true;
  g.muffin.actor.lookAt(() => g.engine.camera.position);
  const lean = (v) => hands.forEach((a) => (a.stoop = v * (a.sits ? 0.5 : 1)));
  g.cam.cut([hq.at(C[0], 0, 0).x, r.origin.y + (g.cam.portrait ? 3.5 : 2.75), hq.at(0, 0, C[1] + 0.35).z], hq.at(C[0], 0.45, C[1]).toArray(), g.cam.portrait ? 40 : 46);
  g.sched.run(over(beat(g, 1), (t) => ((k = t), lean(0.28 * t))));
  yield* say("hq_ha_1", { mood: "joy", far: true });
  // From the floor: all the faces round the edge of the picture
  g.cam.cut([hq.at(C[0], 0, 0).x + 0.16, r.origin.y + 0.13, hq.at(0, 0, C[1] + 0.2).z], hq.at(C[0], 0.9, C[1] - 0.02).toArray(), g.cam.portrait ? 74 : 82);
  g.muffin.actor.shown = false;
  T.each((a) => a.feel("joy"), 0.02);
  h.feel("joy");
  g.sched.run((function* () {
    for (let i = 0; i < 3; i++) {
      yield* over(beat(g, 0.3), (t) => (up = 0.05 * Math.sin(t * Math.PI)));
      yield beat(g, 0.24);
    }
  })());
  yield* all(say("hq_ha_2", { far: true, mood: null }), (function* () {
    yield beat(g, 1.75);
    g.audio.sting("sting_seen", { duck: 0.4 });
    g.fx.confetti(hq.at(C[0], 0.6, C[1]), 90, 1.6, 1.4);
    yield* over(beat(g, 0.35), (t) => ((up = 0.42 * t), lean(0.28 * (1 - t))));
  })());
  for (const a of hands) a.hand("R", null), (a.stoop = 0), a.lookAt(null);
  g.muffin.actor.shown = true;
  g.muffin.held = false;
  g.muffin.actor.lookAt(null);
  cut([0.4, 1.35, 5.1], [0.05, 0.6, 2.9], 50, 1.1);
  T.cheer();
  h.gesture("cheer");
  A("karla").shouting = true;
  yield* say("hq_ud_1", { mood: "joy" });
  A("karla").shouting = false;
  yield* g.iris(false, 0.5);
}

// --- One more lamp in the wall -----------------------------------------------------------------------------------------------
/** Somebody has moved in. It is told over the radio; the scene waits until the child comes to see. */
export function* movedIn(hq, hunt) {
  const g = hq.g,
    id = hunt.id;
  if (!g.did(`h_${id}`)) return;
  hq.fresh = id;
  if (g.space.id === "hq") return void (yield* welcomeHome(hq));
  yield beat(g, 14);
  yield* until(() => hq.story.calm(), 30);
  if (hq.fresh === id) g.tell(hq.living.length === 1 ? "hq_hj_1" : "hq_hj_2", { prio: 1, far: true, keep: 30 });
}
export function* welcomeHome(hq) {
  const id = hq.fresh,
    T = tools(hq),
    { g, room: r, cut, glide } = T;
  if (!id) return;
  hq.fresh = null;
  const n = hq.nest(id),
    s = r.meta.spots[`nest${n}`],
    a = hq.monsters[id].actor,
    H = hq.hunts[n],
    out = 1 / Math.hypot(s[0], s[2]);
  yield* g.scene((function* () {
    const y = s[1] + 0.35,
      from = [s[0] * (1 - 2.6 * out), y + 0.55, s[2] * (1 - 2.6 * out)],
      to = [s[0] * (1 - 1.7 * out), y + 0.22, s[2] * (1 - 1.7 * out)],
      p = g.player,
      c = r.origin;
    // Whoever stands in front of the holes steps aside, or a brush would be in the picture
    if (p.pos.z - c.z < -0.8 && Math.abs(p.pos.x - c.x) < 2.4) p.place(c.x - 2.55, c.z - 2.15, 2.3, c.y), g.muffin.beside();
    r.home[n] = 0;
    cut(from, [s[0], y, s[2]], 40, 1.2);
    yield beat(g, 0.5);
    r.home[n] = 1;
    g.audio.sfx("lantern", { gain: 0.9 });
    glide(to, [s[0], y, s[2]], 3, 38, 1.2);
    a.feel("joy");
    a.gesture("wave");
    yield* H.home(T, a);
    g.fx.confetti(a.pos, 40, 1, 1.5);
    T.cheer();
    yield beat(g, 1);
  })());
}
export { clamp, flat, pick, want, THREE };
