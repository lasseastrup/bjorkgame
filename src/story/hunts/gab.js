// The ninth hunt. Everybody yawns, and one after the other they fall asleep, until there is only one who is awake. It has to find
// its own way home through a garden that sleeps, up through a house that snores, to its own room, where something large has always
// lived under the bed. And because nobody has ever said good night to him, it ends in a dream that only the two of them are in.
import { Hunt, ALL, strokes } from "../hunt.js";
import { TABLE, around } from "../hqscenes.js";
import { slices } from "../cake.js";
import { QUIET } from "../care.js";
import { beat, clamp, damp, ease, flat, lerp, over, pick, smooth, until, v3, want, yawTo, TAU, THREE, TILE } from "../kit.js";
import { mesh as gear } from "../../actors/kids.js";
import { shader } from "../../render/globals.js";
import { FX_BLEND } from "../../render/fx.js";
import { gaerde, stjerne, seng, dyne } from "./things.js";
import { goodNight } from "./sleep.js";
import { nine } from "./nine.js";
import { item, toss } from "../../game/items.js";
import { Spring } from "../../core/math.js";

const DUSK = 18.4,
  NIGHT = 22.4,
  /** Home over the cookies: from one muffin to the front door is not far, unless one is very tired. */
  WAY = [[9.2, -2.7], [7.0, -0.4], [4.4, 1.5]],
  /** What the animals in the shop dream about. */
  PETS = { nulle: "carrot", boelle: "ball", frumis: "slipper", pip: "nut", pop: "nut", kaptajn: "cookie" },
  /** Round the table with the hands of the clock: that is the way a yawn walks. */
  ROUND = ["viggo", "selma", "ib", "bo", "fie", "anton", "malle", "noor"],
  /** In the dream each of them is one line of the oldest song about somebody who oversleeps. [notes over the key note, beats] */
  SONG = [
    [["selma"], [0, 2, 4, 0], [1, 1, 1, 1]],
    [["viggo"], [0, 2, 4, 0], [1, 1, 1, 1]],
    [["noor"], [4, 5, 7], [1, 1, 2]],
    [["ib", "bo"], [4, 5, 7], [1, 1, 2]],
    [["fie"], [7, 9, 7, 5, 4, 0], [0.5, 0.5, 0.5, 0.5, 1, 1]],
    [["anton"], [7, 9, 7, 5, 4, 0], [0.5, 0.5, 0.5, 0.5, 1, 1]],
    [["malle"], [0, -5, 0], [1, 1, 2]],
    [["karla"], [0, -5, 0], [1, 1, 2]],
  ],
  BEAT = 0.5,
  LIGHT = 0.46, // how heavy one is in a dream
  UP = 2.95, // the floor of the upper rooms
  /** What they dream about. */
  DREAMS = { karla: "whistle", selma: "balloon", viggo: "muffin", ib: "ball", bo: "duck", noor: "lantern", fie: "bamse", anton: "shell", malle: "strawberry" },
  GIRL = { style: "long", outfit: "#c9584e", hair: "#7a4a2a", skin: "#efc09b" }; // Mormor, when she was as small as we are

/** The light in the air round a flame. */
function halo(colour) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    shader({
      uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color(colour) } },
      vertex: `varying vec2 vQ; void main(){ vQ = position.xy; vec4 w = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); w.xy += position.xy * length(modelMatrix[0].xyz); w.z += 0.08; gl_Position = projectionMatrix * w; }`,
      fragment: `uniform float uK; uniform vec3 uC; varying vec2 vQ; void main(){ float d = dot(vQ, vQ), a = max(0.0, exp(-d * 5.0) - 0.0068) + 0.9 * exp(-d * 60.0); gl_FragColor = vec4(uC * a * uK, 0.0); }`,
      ...FX_BLEND,
    }),
  );
  m.renderOrder = 64;
  m.frustumCulled = false;
  return m;
}
/** Noor's lantern. It hangs from the hand, sways a little, and shines wherever the child goes. */
class Lygte {
  constructor(g) {
    Object.assign(this, { g, k: 1, now: 0, t: 0, sway: 0, sv: 0, pos: v3(), mesh: gear("lantern"), glow: halo("#ffb052"), room: null });
    this.mesh.matrixAutoUpdate = true;
    this.mesh.scale.setScalar(1.45);
    this.mesh.rotation.order = "YXZ";
    this.glow.scale.setScalar(0.5);
    g.root.add(this.mesh, this.glow);
    this.lamp = g.story.place.lights.add({ pos: this.pos, color: "#ffb45e", r: 7.5, k: () => this.now * 1.35 });
    this.up();
    g.props.add(this);
  }
  /** Held out in front, so that one can see where one goes. */
  up() {
    const { hero: h } = this.g,
      q = v3();
    h.hand("R", () => {
      const s = Math.sin(h.yaw),
        c = Math.cos(h.yaw);
      return q.set(h.pos.x - c * 0.24 + s * 0.24, h.pos.y + 0.5, h.pos.z + s * 0.24 + c * 0.24);
    });
    this.held = true;
    return this;
  }
  update(dt) {
    const { g, pos } = this,
      h = g.hero,
      r = g.space.room,
      e = h.j.handR.matrixWorld.elements;
    this.t += dt;
    this.now = damp(this.now, this.k, 6, dt);
    const v = g.player.speed;
    this.sv += (-this.sway * 60 - this.sv * 3 + Math.sin(this.t * 7.5) * v * 2.2) * dt;
    this.sway += this.sv * dt;
    this.mesh.visible = h.shown;
    this.mesh.position.set(e[12], e[13] + 0.02, e[14]);
    this.mesh.rotation.set(this.sway * 0.35, h.yaw, 0.12 * Math.sin(this.t * 2.1));
    pos.set(e[12], e[13] - 0.17, e[14]);
    const flame = this.now * (0.92 + 0.08 * Math.sin(this.t * 13) * Math.sin(this.t * 7.1));
    this.glow.position.copy(pos);
    this.glow.visible = h.shown;
    this.glow.material.uniforms.uK.value = 0.75 * flame;
    if (this.room && this.room !== r) this.room.lamps.lygte.power = 0;
    this.room = r?.lamps?.add ? r : null;
    if (!this.room) return;
    const l = (r.lamps.lygte ??= r.lamps.add("lygte", 0, 1, 0, 3.6, "#ffb45e", 1.6));
    l.pos.set(pos.x - r.origin.x, pos.y - r.origin.y + 0.1, pos.z - r.origin.z);
    l.power = 1.15 * flame;
  }
  remove() {
    this.g.props.delete(this);
    this.lamp.remove();
    if (this.room) this.room.lamps.lygte.power = 0;
    this.g.hero.hand("R", null);
    this.mesh.removeFromParent();
    this.glow.removeFromParent();
  }
}
/** Somebody small enough for a soap bubble: a real figure, held somewhere in the air. */
const doll = (b, x, y, z, yaw, size) => {
  b.held = b.always = true;
  b.pos.set(x, y, z);
  b.actor.yaw = yaw;
  b.actor.scaleNow = size;
};

export class GabHunt extends Hunt {
  static id = "gab";
  static name = "Gab";
  static title = "Den, der bor under sengen";
  static icon = "zzz";
  static colour = "#5a5fd0";
  static body = { radius: 0.46, speed: 2.6 };
  static nest = 0.5;
  static lamp = 0.45;
  static visit = ["gab_18"];
  static power = { time: 40, line: "gab_17", icon: "zzz", stays: true };
  static effect = (g, a) => goodNight(g, a, GabHunt.colour, DREAMS);
  static home = (T, a) => nine(T, a, DREAMS);

  constructor(hq) {
    super(hq);
    // Whoever is dreamt about is small, and has to be here before anybody falls asleep
    const g = this.g;
    g.bring("mormor_lille", { model: "kid", space: "none", solid: false, actor: { look: GIRL, shadow: false } }).then((b) => ((this.lille = b), (b.actor.shown = false)));
    g.bring("gab_lille", { model: "gab", space: "none", solid: false, actor: { shadow: false } }).then((b) => ((this.gab2 = b), (b.actor.shown = false)));
    g.bring("maane", { space: "none", solid: false, radius: 0, always: true }).then((b) => ((this.moon = b), (b.actor.shown = false)));
    g.sched.run(hq.weave());
  }

  // --- At the table ---------------------------------------------------------------------------------------------------------------
  /** Somebody is asleep: the face, the breath, and what is being dreamt about. */
  sleeps(a, thing = null, o = {}) {
    a.feel("asleep");
    a.lookAt(null);
    if (thing) return this.g.dreams.of(a, thing, o);
  }
  /** The alarm itself is tired. A yawn goes round the table, and then there is only one who is awake. */
  *opening(T) {
    const { g, hq, kids } = this,
      hunt = this,
      { A, cut, glide, close, say, room: r } = T,
      h = g.hero,
      p = g.player,
      m = g.muffin,
      me = around(hq, 13.4, 1.6),
      mid = () => hq.at(0, 0.5, 0.1),
      cake = slices(8);
    hq.home = false;
    this.choice = 0;
    for (const id in kids) hq.stand(kids[id]);
    yield* hq.stage.play((function* () {
      hq.stage.moved = true;
      yield* g.scene((function* () {
        // It rings, but only just
        r.alarm = 0.4;
        g.audio.sfx("bell", { gain: 0.7, rate: 0.62, vary: 0 });
        for (const id in TABLE) {
          const at = around(hq, TABLE[id], id === "karla" ? 1.72 : 1.6),
            far = around(hq, TABLE[id], 2.6),
            q = hq.at(at[0], 0, at[1]);
          T.put(id, id === "karla" ? at : far);
          kids[id].actor.feel("sleepy");
          if (id !== "karla") kids[id].go(q.x, q.z, { speed: 1.15, near: 0.1, face: at[2], timeout: beat(g, 2.6) });
        }
        const q = hq.at(me[0], 0, me[1]);
        p.place(hq.at(me[0] * 1.5, 0, 0).x, hq.at(0, 0, me[1] * 1.5).z, me[2], r.origin.y);
        p.walkTo(q.x, q.z, { speed: 2.6, near: 0.14, face: me[2] });
        const s = around(hq, 16, 1.7),
          w = hq.at(s[0], 0, s[1]);
        m.held = false;
        m.place(w.x, w.z, s[2], r.origin.y, "hq");
        cut([-3.3, 1.9, 2.9], [-0.1, 0.5, -0.4], 50, 1.15);
        glide([-2.7, 1.7, 2.6], [-0.2, 0.55, -0.2], 3, 47, 1.15);
        g.mood.hour = DUSK;
        yield beat(g, 1.7);
        A("karla").shouting = true;
        const { eye, aim } = hunt.lens();
        g.engine.camera.near = 0.05;
        g.cam.cut(eye, aim(TABLE.karla), g.cam.portrait ? 36 : 40);
        const call = g.sched.run(say("gab_b_1", { mood: "sleepy" }));
        yield beat(g, 1.25);
        A("karla").shouting = false;
        A("karla").feel("yawn");
        A("karla").gesture("yawn");
        yield* until(() => call.done, 5);
        p.auto = null;
        p.place(q.x, q.z, me[2], r.origin.y);
        for (const id in TABLE) T.put(id, around(hq, TABLE[id], id === "karla" ? 1.72 : 1.6)).actor.feel("sleepy");
        T.look(mid);
        h.lookAt(() => A("karla").pos);
        r.alarm = 0;
        // Yawns are catching: the lens stands on the table and follows this one from face to face
        yield* hunt.round(T);
        hunt.sleeps(A("karla"));
        A("karla").gesture("doze", { hold: true });
        // The lamps in the wall go out as well
        cut([0.05, 1.55, 0.4], [0, 1.45, -4.6], 52, 1.1);
        glide([0.05, 1.5, -0.5], [0, 1.4, -4.6], 3.2, 48, 1.1);
        for (const [i, id] of hq.living.entries()) {
          const n = hq.nest(id);
          hq.monsters[id].actor.feel("asleep");
          r.home[n] = 0;
          g.audio.sfx("lantern", { gain: 0.35, rate: 1.25 - i * 0.07, vary: 0 });
          yield beat(g, 0.27);
        }
        yield beat(g, 0.5);
        close("selma", { yaw: 0.3, dist: 1.05 });
        A("selma").feel("sleepy");
        yield* say("gab_b_2", { mood: "sleepy", gesture: "hands" });
        A("selma").feel("asleep");
        A("selma").gesture("doze", { hold: true });
        hunt.snore(A("selma"), 1.45);
        yield beat(g, 1.1);
        yield* hunt.cushion(T, cake);
        // One after the other they slide down along the foot of the table
        for (const [i, id] of ["anton", "malle", "fie", "ib", "bo"].entries()) {
          const [x, z, yaw] = around(hq, TABLE[id], 1.44);
          T.put(id, [x, z, yaw + Math.PI]).actor.feel("sleepy");
          g.sched.run((function* () {
            yield beat(g, 0.5 + i * 0.32);
            hunt.sleeps(A(id));
            A(id).gesture("nap", { hold: true });
            yield beat(g, 0.45);
            g.audio.sfx("land_soft_1", { pos: A(id).pos, gain: 0.35, rate: 1.1 });
          })());
        }
        cut([0.55, 0.85, 3.9], [0.02, 0.36, 1.45], 40, 1.2);
        glide([0.3, 0.7, 3.5], [0.02, 0.34, 1.45], 3.2, 38, 1.2);
        m.actor.feel("asleep");
        yield beat(g, 2.3);
        // The last one knows who it is
        const n = around(hq, TABLE.noor, 1.6);
        T.put("noor", [n[0], n[1], yawTo(A("noor").pos, p.pos) - 0.35]);
        A("noor").feel("sleepy");
        A("noor").lookAt(h);
        cut([-0.42, 0.98, -0.12], [n[0], 0.68, n[1]], 38, 1.1);
        yield* say("gab_b_4", { mood: "sleepy", gesture: "point" });
        if (hq.living.includes("nogen")) {
          T.hole("nogen", 1.45);
          yield* g.say("gab_b_5", { actor: hq.monsters.nogen.actor, mood: "asleep", far: true });
        }
        hunt.sleeps(A("noor"));
        A("noor").gesture("nap", { hold: true });
      })());
      yield* hunt.lesson(T);
    })());
    cake.removeFromParent();
  }
  /** From Karla round to Noor. Whoever the lens looks at has just begun. */
  *round(T) {
    const { g, hq, kids } = this,
      { A, room: r } = T,
      { cam } = g,
      from = TABLE.karla,
      to = TABLE.noor + 16.15,
      time = beat(g, 8.2),
      { eye, aim } = this.lens();
    cam.cut(eye, aim(from), cam.portrait ? 36 : 40);
    const mine = cam.shot;
    g.mood.hour = NIGHT; // he takes the daylight as well
    ROUND.forEach((id, i) => {
      const hour = TABLE[id] + (TABLE[id] < 12 ? 16 : 0),
        at = ((hour - from) / (to - from)) * time;
      g.sched.run((function* () {
        yield Math.max(0, at - 0.95);
        A(id).feel("yawn");
        A(id).gesture("yawn");
        g.audio.sfx(`gaab_${1 + (i % 4)}`, { pos: A(id).pos, gain: 0.7, rate: kids[id].actor.size < 0.8 ? 1.22 : 1.0 + 0.05 * (i % 3), delay: 0.25 });
        yield 2.5;
        A(id).feel("sleepy");
      })());
    });
    const h = g.hero;
    g.sched.run((function* () {
      yield time * 0.05;
      h.feel("surprised");
      h.gesture("shrug");
      h.lookAt(() => A("viggo").pos);
      yield time * 0.12;
      g.muffin.actor.feel("sleepy");
      g.audio.sfx("muffin_chirp_4", { pos: g.muffin.pos, gain: 0.6, rate: 0.75 });
    })());
    yield* over(time, (k) => {
      if (cam.shot === mine) mine.look.copy(aim(lerp(from, to, k)));
      r.hush = 0.6 * k; // and it gets darker with every one of them
    });
    g.engine.camera.near = 0.12;
  }
  /** A lens in the middle of the table that looks at whoever stands at this hour. */
  lens() {
    const { g, hq } = this,
      eye = hq.at(0, 1.02, 0.1),
      half = Math.PI / 8,
      see = v3();
    return { eye, aim: (hour) => see.set(eye.x + Math.sin(hour * half) * 2, hq.room.origin.y + (g.cam.portrait ? 0.62 : 0.66), eye.z - Math.cos(hour * half) * 2) };
  }
  /** Cake is the softest pillow there is. */
  *cushion(T, cake) {
    const { g, hq, kids } = this,
      { A, say } = T,
      v = around(hq, TABLE.viggo, 1.6),
      c = around(hq, TABLE.viggo, 0.86),
      at = hq.at(c[0], 0.482, c[1]);
    cake.scale.setScalar(0.92);
    cake.position.copy(at);
    g.root.add(cake);
    this.later(() => cake.removeFromParent());
    const side = around(hq, 16.6, 0.42);
    T.cut([0.05, 1.0, 0.12], [v[0], 0.7, v[1]], 40, 1.05);
    A("viggo").feel("sleepy");
    A("viggo").lookAt(() => at);
    yield* say("gab_b_3", { mood: "sleepy", gesture: "hands" });
    A("viggo").lookAt(null);
    T.cut([side[0], 0.98, side[1]], [(v[0] + c[0]) / 2, 0.62, (v[1] + c[1]) / 2], 44, 1.1);
    // He leans over it, and further, and then he lets go
    const n = around(hq, TABLE.viggo, 1.34);
    kids.viggo.go(hq.at(n[0], 0, 0).x, hq.at(0, 0, n[1]).z, { speed: 1.2, near: 0.03, face: v[2], timeout: beat(g, 0.6) });
    A("viggo").stoop = 0.5;
    yield beat(g, 0.75);
    A("viggo").feel("asleep");
    A("viggo").stoop = 1.18;
    yield beat(g, 0.3);
    g.audio.sfx("squish_1", { pos: at, gain: 1 });
    g.audio.sfx("fluff_2", { pos: at, gain: 0.8 });
    g.fx.burst(at, 26, { y: 0.12, tile: [TILE.crumb, TILE.dot], colors: ["#ffffff", "#ff9cc2", "#fff3da", "#f2c27a"], size: 0.09, add: 0, up: 1.7, speed: 1.4, g: 7, spread: 0.2 });
    g.sched.run(over(beat(g, 0.35), (k) => cake.scale.set(0.92 * (1 + 0.16 * k), 0.92 * (1 - 0.42 * k), 0.92 * (1 + 0.16 * k)), ease.outBack));
    yield beat(g, 0.55);
    this.snore(A("viggo"), 1.3);
    this.later(() => (A("viggo").stoop = 0));
    yield beat(g, 1.0);
  }
  /** One breath out, with a Z in it. */
  snore(a, rate = 1.2, o = {}) {
    const g = this.g;
    g.audio.sfx("snore_out", { pos: a.pos, gain: 0.55, rate, ...o });
    g.fx.emote(a, TILE.zed, { color: "#aeb6ff", y: 0.15 });
  }
  /** The eyes fall shut, and whoever presses is awake again. That is all one has to know to get through this night. */
  *lesson(T) {
    const { g, hq } = this,
      { A, cut, glide, room: r } = T,
      h = g.hero,
      p = g.player,
      m = g.muffin,
      hunt = this;
    yield* g.scene((function* () {
      // Seen from above: nine who sleep, each with a dream over the head, and one who does not
      r.hush = 1;
      for (const id of ALL) hunt.sleeps(A(id), DREAMS[id], { r: 0.2, up: 0.34, side: id === "viggo" ? -0.2 : 0.16 });
      hunt.sleeps(m.actor, "cookie", { r: 0.15, up: 0.26, side: 0.12 });
      A("karla").gesture("doze", { hold: true });
      h.lookAt(null);
      h.feel("surprised");
      cut([0.9, 3.0, 3.7], [0, 0.35, -0.1], 48, 1.12);
      glide([0.3, 2.6, 3.1], [-0.05, 0.4, -0.2], 5, 46, 1.12);
      yield beat(g, 1.1);
      hunt.snore(A("karla"), 0.95, { gain: 0.8 });
      h.lookAt(() => A("viggo").pos);
      yield beat(g, 0.9);
      h.lookAt(() => A("noor").pos);
      yield beat(g, 0.7);
      // … and somewhere far away something large
      g.audio.sfx("snore_in", { gain: 0.7, rate: 0.5, vary: 0 });
      yield beat(g, 1.5);
      g.audio.sfx("snore_out", { gain: 0.9, rate: 0.46, vary: 0 });
      g.cam.shake(0.12);
      h.gesture("gasp");
      for (const id of ALL) A(id).squash.kick(-0.7);
      yield beat(g, 1.2);
    })());
    // Now it is the child's turn
    const q = hq.at(-2.42, 0, -1.5);
    p.place(q.x, q.z, 0.85, r.origin.y);
    this.light();
    cut([-1.42, 0.92, -0.62], [-2.4, 0.6, -1.48], 42, 1.3);
    h.lookAt(() => g.engine.camera.position);
    h.feel("yawn");
    h.gesture("yawn");
    g.audio.sfx("gaab_2", { pos: h.pos, gain: 0.7, rate: 1.1, delay: 0.3 });
    yield beat(g, 1.6);
    h.feel("sleepy");
    g.lids.tired = 0.3;
    const wake = this.every(() => {
      if (g.lids.shut) g.lids.k = 0.9; // here they do not get any further
      h.feel(g.lids.k > 0.45 ? "sleepy" : "surprised");
    });
    try {
      yield beat(g, 1.4);
      yield* strokes(g, {
        n: 3,
        icon: "eye",
        label: "Vågn op",
        gap: 0.5,
        nudge: 7,
        back: false,
        stroke: (i) => {
          g.lids.open();
          h.stopGestures();
          h.gesture("no");
          h.squash.kick(2.2);
          g.audio.sfx(`stardust_${3 + i * 2}`, { gain: 0.8 });
          g.audio.sfx("jump_1", { pos: h.pos, gain: 0.5, rate: 1.2 });
          g.fx.emote(h, TILE.bang, { color: "#ffe27a", y: 0.2 });
        },
      });
    } finally {
      g.button = QUIET;
      wake();
      g.lids.tired = 0;
    }
    yield beat(g, 0.7);
    // Out on tiptoe
    h.lookAt(null);
    h.stopGestures();
    h.feel("neutral");
    h.gesture("shh");
    const d = r.meta.spots.doorIn,
      e = hq.at(d[0], 0, d[2]);
    yield beat(g, 1.1);
    glide([-1.25, 1.12, -0.42], [-2.7, 0.55, -1.8], 2.4, 44, 1.2);
    p.walkTo(e.x, e.z, { speed: 1.5, near: 0.2 });
    yield beat(g, 1.1);
    g.audio.sfx("door_creak", { pos: e, gain: 0.4, rate: 0.9 });
    g.lids.hold(1, 4);
    yield* until(() => g.lids.shut, 1.6);
    p.auto = null;
  }
  /** Noor has no use for her lantern just now. */
  light() {
    if (this.lygte) return this.lygte;
    const { g, kids } = this,
      P = kids.noor.gear.parts,
      hers = P.lantern;
    delete P.lantern;
    if (hers) hers.visible = false;
    this.lygte = new Lygte(g);
    this.later(() => {
      this.lygte.remove();
      this.lygte = null;
      if (hers) P.lantern = hers;
    });
    return this.lygte;
  }

  // --- The whole night ----------------------------------------------------------------------------------------------------------------
  *run() {
    const { g, hq, story, body: b, m } = this,
      p = g.player,
      house = story.house,
      pets = story.home.pets;
    // Doors, stairs and buttons do nothing by themselves tonight
    story.locked = house.busy = pets.busy = true;
    house.nap = true;
    g.mood.hour = DUSK;
    g.mood.snapLight = true;
    b.stop();
    b.brain = null;
    b.solid = false;
    this.later(() => {
      story.locked = house.busy = pets.busy = false;
      house.nap = false;
      g.mood.hour = null;
      g.lids.clear();
      g.yawns.clear();
      g.dreams.clear();
      hq.room.hush = 0;
      p.speedScale = g.space.outside ? 1 : 0.62;
      g.brush.away = false;
      g.hero.feel("neutral");
      b.held = b.always = false;
      m.stopGestures();
      m.lookAt(null);
      for (const id of hq.living) hq.room.home[hq.nest(id)] = 1;
      this.rouse();
    });
    g.noDrones = true;
    this.later(() => (g.noDrones = false));
    this.later(g.on("yawn", (ring, jumped) => this.passed(jumped)));
    for (const id of ["gab", "gaab_1", "gaab_2", "gaab_3", "gaab_4", "klokke", "hane"]) g.audio.load("sfx", id);
    this.lulla(0, 0.5, 4);
    g.sched.run(this.flock());
    yield* this.yard();
    yield* this.shop();
    yield* this.house();
    g.story.powers.offer("gab");
  }
  /** The lullaby (music/tracks/vugge.py): a box that plays, and the sky behind it. */
  lulla(box, sky, fade = 2.5) {
    this.g.mood.tune = { set: "vugge", gains: { vugge_boks: box, vugge_himmel: sky }, fade };
  }
  /** Whoever has slept is awake again. */
  rouse() {
    const { g, kids } = this;
    for (const id of ALL) {
      const a = kids[id].actor;
      a.stopGestures();
      a.stoop = 0;
      a.lookAt(null);
      a.feel("happy");
    }
    const c = g.muffin;
    c.held = false;
    if (c.mode !== "follow") c.mode = "follow";
    c.actor.feel("neutral");
  }
  step(dt) {
    this.t += dt;
    if (this.flight) this.drift(dt);
    else this.act(dt);
  }

  // --- Tired eyes, and yawns that come rolling -------------------------------------------------------------------------------
  /** Where the yawns come from just now; null: nowhere. */
  mouth = null;
  act(dt) {
    const { g } = this,
      p = g.player,
      L = g.lids;
    if (!this.walking || g.cutscene || p.locked || this.nodding) return void (this.walking && !this.nodding && (L.tired = 0));
    // Whoever stands still gets tired sooner
    L.tired = p.speed > 0.7 ? 0.065 : 0.13;
    if (g.input.pressed.has("jump") || g.input.pressed.has("act")) L.open();
    if (L.shut) return this.nod();
    const M = this.mouth;
    if (!M) return;
    if ((M.wait -= dt) < 0) (M.wait = M.every), this.gape();
    const c = g.yawns.coming(p.pos);
    if (c && c.t < 0.7 && (this.over ?? 0) < 2 && p.grounded) g.ui.hint("jump"), (this.told = true);
    else if (this.told && (!c || !p.grounded)) g.ui.hint(null), (this.told = false);
  }
  /** One more: it rolls out, and takes some of the daylight with it. */
  gape() {
    const { g, mouth: M } = this;
    g.audio.sfx("gab", { pos: M, gain: 1, reach: 34, vary: 0.04 });
    this.dusk = Math.min(NIGHT, (this.dusk ?? DUSK) + 1.05);
    g.mood.hour = this.dusk;
    M.open?.();
    g.sched.run((function* () {
      yield 0.3;
      if (this.mouth !== M) return;
      g.yawns.send(M, { speed: M.speed ?? 4.2, far: M.far ?? 20, box: M.box ?? null });
    }).call(this));
  }
  /** A ring has come by. Did it get us? */
  passed(jumped) {
    const { g } = this,
      p = g.player,
      h = g.hero;
    if (!this.walking || this.nodding) return;
    if (jumped) {
      this.over = (this.over ?? 0) + 1;
      g.audio.sfx(`stardust_${1 + (this.over % 8)}`, { gain: 0.9, vary: 0 });
      g.fx.burst(p.pos, 12, { y: 0, tile: TILE.spark, colors: ["#fff3b0", "#c9b8ff"], size: 0.12, speed: 1.6, up: 1, life: 0.7 });
      h.feel("joy");
      return;
    }
    g.lids.sink(0.38);
    h.feel("yawn");
    h.gesture("yawn");
    g.audio.sfx("gaab_2", { pos: p.pos, gain: 0.8, rate: 1.1 });
    g.sched.run((function* () {
      yield 1.6;
      if (h.mood === "yawn") h.feel("sleepy");
    })());
  }
  /** Fast asleep, standing up. Three sheep later one is awake again: nobody can lose this one. */
  nod() {
    const { g } = this,
      h = g.hero;
    this.nodding = true;
    g.sched.run((function* () {
      const free = g.player.lock();
      g.lids.hold(1);
      try {
        h.feel("asleep");
        h.gesture("doze", { hold: true });
        yield 0.5;
        for (let i = 0; i < 3; i++) {
          g.ui.herd(i);
          yield 0.9;
          g.audio.sfx(`sheep_${1 + i}`, { gain: 0.75, rate: 1.05 + 0.06 * i, vary: 0 });
          yield 0.2;
        }
        yield 0.75;
      } finally {
        g.ui.herd(null);
        h.stopGestures();
        g.lids.hold(null);
        g.lids.open();
        free();
        this.nodding = false;
      }
      h.feel("surprised");
      h.gesture("gasp");
      h.squash.kick(3);
      g.fx.emote(h, TILE.bang, { color: "#ffe27a", y: 0.2 });
      g.audio.sfx("stardust_6", { gain: 0.8 });
    }).call(this));
  }
  /** From one place to the next, in the blink of an eye. */
  *through(space, spot, o = {}) {
    const { g } = this,
      free = g.player.lock(),
      L = g.lids;
    this.mouth = null;
    g.yawns.clear();
    g.ui.hint(null);
    L.tired = 0;
    L.hold(1, 9);
    try {
      yield* until(() => L.shut, 1);
      yield* g.enter(space, spot, { iris: false, alone: true, ...o });
      L.hold(0, 4);
      yield beat(g, 0.55);
    } finally {
      L.hold(null);
      L.k = 0;
      free();
    }
  }

  // --- Home through the garden ---------------------------------------------------------------------------------------------------
  /** The house breathes: in, and out with a Z from the chimney as large as a bed. */
  breathe() {
    const { g, story } = this,
      house = story.place.at.shop,
      up = story.place.spot("shop", "chimney"),
      R = house.root;
    let t = 1,
      out = false;
    const end = this.every((dt) => {
      t += dt;
      const z = (t * 0.24) % 1,
        air = z < 0.45 ? smooth(0, 0.45, z) : 1 - smooth(0.47, 0.95, z);
      this.air = air;
      if (g.space.id !== "island") return;
      R.scale.set(1 + 0.012 * air, 1 + 0.03 * air, 1 + 0.012 * air);
      house.dirty();
      if (z > 0.47 !== out) {
        out = !out;
        g.audio.sfx(out ? "snore_out" : "snore_in", { pos: up, gain: 1, rate: 0.52, reach: 40, vary: 0 });
        if (out && up)
          for (let i = 0; i < 3; i++)
            g.fx.add({ x: up.x, y: up.y + 0.2, z: up.z, vx: 0.5, vy: 1.15, vz: 0.5, sway: 0.6, rot: -0.1, spin: 0.06, drag: 0.05, delay: i * 0.42, life: 5, size: 0.55 + 0.35 * i, grow: 0.28, tile: TILE.zed, color: "#aab2ff", add: 0.35, in: 0.3, out: 1.6, free: true });
      }
    });
    /** Nobody in there sleeps any longer. */
    this.still = () => (end(), R.scale.setScalar(1), house.dirty());
    this.later(() => this.still());
  }
  /** Three sheep in the grass. They dream of children who jump over a fence, one, two, three. */
  *flock() {
    const { g } = this,
      at = [[7.6, 2.5, 2.2], [6.5, 3.3, 2.7], [8.5, 3.6, 1.7]],
      list = yield* all_(at.map((_, i) => g.bring(`faar_${i}`, { model: "sheep", space: "none", solid: true, radius: 0.5 })));
    this.sheep = list;
    list.forEach((b, i) => {
      const [x, z, yaw] = at[i];
      b.stop();
      b.brain = null;
      b.place(x, z, yaw, null, "island");
      b.wasNear = undefined;
      b.actor.shown = true;
      b.actor.feel("asleep");
      this.later(() => ((b.space = "none"), (b.actor.shown = false)));
    });
    // … and the child is one we know
    yield* g.copies.fill(1);
    const who = g.copies.take()?.as("hero"),
      D = (this.wool = g.dreams.of(list[0].actor, gaerde(), { r: 0.78, up: 1.15, side: -0.1, turn: 0, fit: 1.05, space: "island" }));
    let k = 0;
    this.hop = 0;
    D.tick = (dt) => {
      k += dt / 1.45;
      if (k >= 1) (k -= 1), this.hop++, list[this.hop % 3].actor.squash?.kick?.(1.2);
      const s = D.size * D.r,
        x = (k - 0.5) * 1.7,
        j = Math.sin(Math.PI * clamp((k - 0.22) / 0.56, 0, 1));
      if (who) doll(who.body, D.pos.x + x * s, D.pos.y + (-0.6 + 0.72 * j) * s, D.pos.z + 0.12 * s, Math.PI / 2, 0.56 * s * (1 - smooth(0.4, 0.5, Math.abs(k - 0.5))));
    };
    if (who) who.put(D.pos.x, D.pos.z, 0, D.pos.y, "island"), who.a.feel("joy");
    this.later(() => {
      D.remove();
      if (who) (who.body.always = false), g.copies.give(who);
    });
  }
  /** What do sheep count, when they want to fall asleep? */
  *counting() {
    const { g, wool: D } = this,
      h = g.hero,
      p = g.player;
    if (!D) return;
    const free = p.lock();
    this.mouth.wait += 3;
    try {
      yield* g.scene((function* () {
        const q = D.pos.clone();
        g.lids.open();
        h.lookAt(() => D.pos);
        h.feel("surprised");
        g.cam.cut(g.cam.back([q.x + 1.9, q.y - 0.5, q.z - 3.3], [q.x, q.y - 0.42, q.z], 1.3), [q.x, q.y - 0.42, q.z], 42);
        g.sched.run(g.cam.move(g.cam.back([q.x + 1.2, q.y - 0.35, q.z - 2.9], [q.x, q.y - 0.34, q.z], 1.3), [q.x, q.y - 0.34, q.z], { time: beat(g, 3.4), fov: 40 }));
        for (let i = 0; i < 2; i++) {
          yield beat(g, 1.3);
          g.audio.sfx(`sheep_${1 + (i % 3)}`, { pos: q, gain: 0.5, rate: 0.86, vary: 0.02 });
        }
        yield beat(g, 0.7);
        h.feel("joy");
      })());
    } finally {
      free();
      h.lookAt(null);
    }
  }
  *yard() {
    const { g, hq, story } = this,
      hunt = this,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      at = hq.outside,
      D = story.home.outDoor,
      s = Math.sin(at.yaw),
      c = Math.cos(at.yaw),
      spot = (x, z) => ({ x: at.x + c * x + s * z, z: at.z - s * x + c * z }),
      free = p.lock();
    try {
      // Muffin stays where she is: asleep under the table, with everybody else
      const w = hq.at(-0.9, 0, 1.9);
      m.mode = "stay";
      m.held = true;
      m.pos.set(w.x, w.y, w.z);
      m.actor.feel("asleep");
      g.brush.away = true;
      g.setSpace("island");
      hq.prop.open = 1;
      this.light().up(); // whoever ends a scene lets go of everything
      this.breathe();
      const q = spot(0.1, 0.4),
        to = spot(0.05, 1.9),
        y = g.world.ground.heightAt(q.x, q.z);
      p.place(q.x, q.z, at.yaw);
      yield* g.scene((function* () {
        const e = spot(-1.5, 4.4);
        g.cam.cut(g.cam.back([e.x, y + 0.75, e.z], [to.x, y + 0.72, to.z], 1.35), [to.x, y + 0.72, to.z], 42);
        g.lids.hold(0, 1.8);
        g.audio.sfx("owl", { pos: at, gain: 0.8 });
        h.feel("neutral");
        p.walkTo(to.x, to.z, { speed: 1.3, near: 0.12 });
        yield beat(g, 1.1);
        hq.prop.open = 0;
        g.audio.sfx("door_creak", { pos: q, gain: 0.35 });
        const radio = g.sched.run(g.say("gab_1", { far: true, mood: null }));
        yield beat(g, 1.6);
        h.lookAt(() => ({ x: 0, y: y + 4, z: -3 }));
        h.feel("surprised");
        yield beat(g, 0.9);
        // Somebody lives in there who is very large, and he is asleep
        const tall = g.cam.portrait;
        g.cam.cut(tall ? [15.2, y + 1.5, -3.4] : [16.2, y + 1.6, 3.2], tall ? [3.4, y + 4.6, -3.4] : [3.2, y + 4.5, -3.2], tall ? 60 : 50);
        g.sched.run(g.cam.move(tall ? [14.2, y + 1.7, -2.2] : [15.0, y + 1.9, 3.6], tall ? [3.0, y + 4.7, -3.2] : [2.6, y + 4.6, -3.2], { time: beat(g, 6), fov: tall ? 58 : 48 }));
        yield* until(() => radio.done, 5);
        yield beat(g, 0.8);
        hunt.mouth = { x: D.x, y: D.y, z: D.z + 0.4, wait: 2.7, every: 2.7, far: 19, speed: 4.3 };
        hunt.gape();
        yield beat(g, 1.5);
        h.gesture("gasp");
      })());
    } finally {
      free();
    }
    h.lookAt(null);
    g.cam.behind(yawTo(p.pos, { x: WAY[1][0], z: WAY[1][1] }), 0.24);
    p.speedScale = 0.62;
    g.lids.hold(null);
    this.walking = true;
    let told = false;
    for (const [x, z] of [...WAY, [D.x, D.z + 1.3]]) {
      g.setGoal({ icon: "zzz", x: D.x, z: D.z + 1.2 });
      want(g, { pos: { x, z }, r: 1.1, space: "island" });
      yield () => flat(p.pos, { x, z }) < 1.5 || flat(p.pos, { x: D.x, z: D.z + 1.3 }) < 1.4;
      if (!told) {
        told = true;
        this.radio("gab_3");
        yield* this.counting();
        g.cam.behind(yawTo(p.pos, { x: WAY[1][0], z: WAY[1][1] }), 0.24);
      }
    }
  }

  // --- Through the shop, where everybody dreams ---------------------------------------------------------------------------------
  *shop() {
    const { g, story } = this,
      home = story.home,
      S = home.shop,
      p = g.player,
      o = S.origin,
      foot = S.spot("stairFoot"),
      near = S.spot("stairs");
    S.lamp = 0.06;
    this.later(() => (S.lamp = null));
    this.dusk = NIGHT;
    g.setGoal(null);
    want(g, null);
    yield* this.through("shop", S.spot("doorIn"), {
      yaw: 0.9,
      before: () => {
        for (const n in PETS) {
          const b = home.pets.b[n];
          if (!b) continue;
          b.stop();
          b.brain = null;
          this.sleeps(b.actor, PETS[n], { r: 0.17, up: 0.3, side: n === "pop" ? -0.2 : 0.14 });
          if (n === "boelle" || n === "frumis") b.actor.lying = 1;
          this.later(() => (b.actor.feel("neutral"), n === "boelle" && (b.actor.lying = 0), home.pets.settle(n)));
        }
      },
    });
    this.mouth = { x: foot.x, y: o.y, z: foot.z + 0.7, wait: 0.5, every: 3.0, far: 11, speed: 3.6, box: [o.x - 4.4, o.x + 7.9, o.z - 4.4, o.z + 6] };
    g.setGoal({ icon: "up", x: near.x, z: near.z, space: "shop", way: "shop" });
    want(g, { pos: near, r: 0.7, space: "shop" });
    yield () => flat(p.pos, near) < 0.95 || S.stepAt(p.pos) >= 0;
    g.setGoal(null);
    want(g, null);
  }

  // --- Up through the house ---------------------------------------------------------------------------------------------------------
  /** Up the stairs from the shop, half asleep. */
  *upstairs() {
    const { g, story } = this,
      p = g.player,
      S = story.home.shop,
      R = story.house.room,
      top = S.spot("stairUp"),
      foot = S.spot("stairFoot"),
      from = R.spot("from"),
      to = R.spot("arrive"),
      free = p.lock();
    this.mouth = null;
    try {
      const a = p.walkTo(foot.x - 0.1, foot.z, { speed: 2.4, near: 0.14 });
      yield* until(() => a.done, 2);
      p.walkTo(top.x + 1.4, top.z, { speed: 2.3 });
      yield* until(() => p.pos.y > top.y - 0.75, 3);
      let way = null;
      yield* this.through("house", from, { yaw: Math.PI / 2, before: () => (way = p.walkTo(to.x, to.z, { speed: 2.4, near: 0.12, face: 0.5 })) });
      yield* until(() => way.done, 2.5);
      p.auto = null;
    } finally {
      free();
    }
  }
  *house() {
    const { g, story } = this,
      H = story.house,
      R = H.room;
    for (const n of ["kitchen", "living", "bath", "mormor", "landing", "mine"]) R.on[n] = 0;
    const star = R.want.star;
    R.want.star = 0;
    this.later(() => {
      for (const n in R.on) R.on[n] = 1;
      R.want.star = star;
      R.hush = 0;
      if (g.space.id === "house") H.settle();
    });
    yield* this.upstairs();
    yield* this.rocker();
    {
      const p = g.player,
        o = R.origin,
        steps = [{ x: o.x - 1.95, y: o.y, z: o.z - 1.98 }, R.spot("upTop"), { x: o.x + 2.35, y: o.y + UP, z: o.z + 0.35 }], // (right in front of the first step)
        climb = { pos: v3(), r: 0.12, space: "house" };
      let up = false,
        onIt = false;
      this.mouth = { x: steps[0].x, y: o.y, z: steps[0].z, wait: 0.4, every: 3.1, far: 7.5, speed: 3.2, box: [o.x - 2.6, o.x + 3.6, o.z - 2.6, o.z + 2.4] };
      for (const [i, q] of steps.entries()) {
        const next = i < 2 ? steps[0] : q;
        g.setGoal({ icon: i < 2 ? "up" : "zzz", x: next.x, z: next.z, space: "house", way: "house" });
        want(g, { pos: q, r: 0.4, space: "house" });
        if (i === 1) want(g, climb);
        yield () => {
          const y = p.pos.y - o.y;
          if (y > 0.6 || p.pos.z - o.z < -1.98) onIt = true;
          else if (y < 0.05) onIt = false;
          climb.pos.set(onIt ? Math.min(q.x, p.pos.x + 0.7) : o.x - 2.05, p.pos.y, q.z); // (step by step, and not through the banister)
          if (y > 2.4 && !up) {
            // Up here they come from under the bed
            up = true;
            this.mouth = { x: o.x + 5.9, y: o.y + UP, z: o.z - 0.2, wait: 0.2, every: 3.2, far: 9, speed: 3.4, box: [o.x - 2.3, o.x + 6.7, o.z - 2.6, o.z + 2.4] };
          }
          return i < 2 ? flat(p.pos, q) < 0.5 && (i === 0 || y > 2.6) : y > 2.4 && R.roomAt(p.pos) === "mine";
        };
      }
      g.setGoal(null);
      want(g, null);
    }
    yield* this.underTheBed();
  }
  /** Mormor has fallen asleep in her rocking chair. She dreams about something she has never told. */
  *rocker() {
    const { g, story, lille, gab2 } = this,
      H = story.house,
      M = H.mormor.actor,
      h = g.hero,
      p = g.player,
      at = (x, y, z) => H.at(x, y, z),
      D = g.dreams.of(M, null, { r: 0.46, up: 0.5, side: -0.42, toward: 0.24, high: 0.66, space: "house" });
    this.later(() => D.remove());
    let t = 0;
    for (const b of [lille, gab2]) {
      if (!b) continue;
      b.space = "house";
      b.wasNear = undefined;
      b.actor.shown = true;
      b.actor.feel("joy");
    }
    gab2?.actor.lookAt(() => lille.pos);
    lille?.actor.lookAt(() => gab2.actor.star());
    this.lulla(0.75, 0.55);
    this.later(() => (g.mood.tune = null));
    D.tick = (dt) => {
      t += dt;
      const s = D.size * D.r,
        turn = -0.5 + 0.35 * Math.sin(t * 0.55),
        put = (b, side, size, beat_) => {
          if (!b) return;
          const c = Math.cos(turn),
            n = Math.sin(turn);
          doll(b, D.pos.x + side * c * s, D.pos.y - 0.66 * s + Math.abs(Math.sin(t * 3.4 + beat_)) * 0.09 * s, D.pos.z - side * n * s, turn + side * -0.5, size * s);
        };
      put(lille, -0.44, 0.92, 0);
      put(gab2, 0.3, 0.86, 1.2);
    };
    if (lille && gab2) {
      const hand = v3();
      lille.actor.hand("L", () => hand.copy(gab2.actor.j.handR.getWorldPosition(hand)));
    }
    this.mouth = null;
    const free = p.lock();
    try {
      yield* g.scene((function* () {
        h.lookAt(() => M.pos);
        const cut = (a, b, fov, tall = 1.3) => g.cam.cut(g.cam.back(at(...a).toArray(), at(...b).toArray(), tall), at(...b).toArray(), fov);
        cut([0.35, 1.45, 2.75], [2.0, 0.95, -0.3], 44, 1.25);
        g.sched.run(g.cam.move(g.cam.back(at(0.9, 1.5, 2.3).toArray(), at(1.98, 1.12, -0.2).toArray(), 1.25), at(1.98, 1.12, -0.2).toArray(), { time: beat(g, 3), fov: 42 }));
        g.audio.sfx("snore_in", { pos: M.pos, gain: 0.5, rate: 1.16 });
        yield beat(g, 1.1);
        g.audio.sfx("snore_out", { pos: M.pos, gain: 0.5, rate: 1.16 });
        h.feel("surprised");
        yield beat(g, 1.3);
        // Closer: a girl with long hair and a red coat, hand in hand with somebody who is very blue
        const q = D.pos.clone();
        g.cam.cut(g.cam.back([q.x - 0.5, q.y + 0.12, q.z + 1.55], [q.x, q.y, q.z], 1.25), [q.x, q.y, q.z], 38);
        g.sched.run(g.cam.move(g.cam.back([q.x - 0.32, q.y + 0.06, q.z + 1.18], [q.x, q.y - 0.02, q.z], 1.25), [q.x, q.y - 0.02, q.z], { time: beat(g, 3.6), fov: 36 }));
        g.audio.sting("sting_friend", { duck: 0.5, gain: 0.4 });
        yield beat(g, 1.6);
        lille?.actor.gesture("wave");
        gab2?.actor.gesture("wave");
        yield beat(g, 1.9);
        cut([2.3, 0.98, -1.0], [1.25, 0.76, -1.86], 42, 1.2); // (from the fire: neither the banister nor the lamp is in the way)
        h.feel("joy");
        h.gesture("gasp");
        yield beat(g, 0.9);
        // … and right over our heads there is somebody who snores
        h.lookAt(() => at(3.4, 3.4, 0));
        h.feel("surprised");
        g.audio.sfx("snore_out", { gain: 1, rate: 0.5, vary: 0 });
        g.cam.shake(0.14);
        for (let i = 0; i < 9; i++) g.fx.add({ ...xyz(at(0.2 + Math.random() * 2.4, 2.55, -1.6 + Math.random() * 1.4)), vy: -0.2, g: 0.5, drag: 1.4, life: 2.4, size: 0.12, grow: 0.12, tile: TILE.puff, color: "#cbb79a", a: 0.5, in: 0.05, out: 1.2, delay: Math.random() * 0.4 });
        yield beat(g, 1.6);
      })());
    } finally {
      free();
      h.lookAt(null);
    }
  }

  // --- Under the bed ------------------------------------------------------------------------------------------------------------------
  /** A picture from the upper rooms, in metres from the middle of the house. `time`: how long the lens takes to get there. */
  view(a, b, fov, { tall = 1.3, time = 0, from } = {}) {
    const { g, story } = this,
      at = (q) => story.house.at(q[0], UP + q[1], q[2]).toArray(),
      B = at(b),
      A = g.cam.back(at(a), B, tall);
    if (time) g.sched.run(g.cam.move(A, B, { fov, time: beat(g, time), from }));
    else g.cam.cut(A, B, fov);
  }
  /** Two eyes and a star. Whoever has slept on top of him for years finds out today. */
  *underTheBed() {
    const { g, story, body: b, m } = this,
      hunt = this,
      R = story.house.room,
      h = g.hero,
      p = g.player,
      at = (x, y, z) => story.house.at(x, UP + y, z),
      bed = at(6.0, 0, -0.2),
      gap = at(5.95, 0, 0.75), // between the ladder and the box with the toys
      out = at(4.75, 0, 1.2),
      me = at(3.5, 0, 1.35),
      free = p.lock();
    this.walking = false;
    this.mouth = null;
    g.yawns.clear();
    g.ui.hint(null);
    g.lids.tired = 0;
    g.lids.open();
    b.held = b.always = true;
    b.place(bed.x, bed.z, -0.6, bed.y, "house");
    b.wasNear = undefined;
    m.shown = true;
    m.habits = null;
    m.scaleNow = 1;
    m.lookAt(null);
    m.feel("asleep");
    m.shine = 0.5;
    const breath = (out_) => {
      g.audio.sfx(out_ ? "snore_out" : "snore_in", { pos: bed, gain: 1, rate: 0.55, vary: 0 });
      if (!out_) return;
      hunt.lygte.k = 0.35;
      g.sched.run((function* () {
        yield 0.5;
        if (!hunt.dark) hunt.lygte.k = 1;
      })());
      for (let i = 0; i < 6; i++) g.fx.add({ x: bed.x - 0.7, y: bed.y + 0.1 + Math.random() * 0.4, z: bed.z + 0.4, vx: -2.2 - Math.random(), vy: 0.15, vz: 0.9 * Math.random() + 0.5, drag: 1.1, life: 1.5, size: 0.16, grow: 0.3, tile: TILE.puff, color: "#aab0e8", a: 0.22, in: 0.1, out: 0.9, delay: Math.random() * 0.3 });
    };
    try {
      yield* g.scene((function* () {
        // It is dark in here, and somebody breathes
        this.lulla(0, 0.12, 2);
        R.hush = 0.45;
        this.view([3.3, 1.35, 4.0], [4.5, 0.9, 0], 50);
        this.view([3.9, 1.15, 3.3], [4.9, 0.8, -0.2], 46, { time: 3.6 });
        p.walkTo(me.x, me.z, { speed: 1.35, near: 0.1, face: yawTo(me, bed) });
        h.feel("scared");
        breath(false);
        yield beat(g, 1.4);
        breath(true);
        yield beat(g, 1.6);
        this.view([4.95, 0.62, 1.55], [3.5, 0.66, 1.34], 36, { tall: 1.1 });
        h.lookAt(() => m.star());
        breath(false);
        yield beat(g, 1.1);
        breath(true);
        yield beat(g, 1.0);
        // The snoring stops. Two eyes
        this.view([4.86, 0.62, 0.22], [6.0, 0.7, -0.24], 47, { tall: 1.0 });
        this.view([4.95, 0.62, 0.2], [6.0, 0.74, -0.24], 43, { tall: 1.0, time: 2.6 });
        yield beat(g, 0.9);
        m.feel("sleepy");
        m.shine = 0.9;
        yield beat(g, 0.9);
        m.feel("neutral");
        g.audio.sfx("teeth", { pos: bed, gain: 0.35, rate: 0.7 });
        yield beat(g, 0.8);
        // … and then the largest yawn there has been so far
        g.sched.run(g.say("gab_2", { actor: m, mood: null }));
        m.yawn({
          hold: 1.7,
          out: () => {
            hunt.dark = true;
            hunt.lygte.k = 0;
            R.hush = 1;
            g.yawns.send({ x: bed.x - 0.5, y: bed.y, z: bed.z + 0.3 }, { speed: 5, far: 9, strength: 1, box: [R.origin.x - 2.3, R.origin.x + 6.7, R.origin.z - 2.6, R.origin.z + 2.4] });
            g.audio.sfx(["pust_1", "pust_2"], { gain: 0.9, rate: 0.8 });
            g.cam.shake(0.3);
          },
        });
        yield beat(g, 1.75);
        this.view([5.2, 0.8, 2.5], [3.6, 0.6, 1.3], 42, { tall: 1.15 });
        h.feel("scared");
        h.gesture("cower");
        yield beat(g, 1.6);
        // Nobody can see anything. Something squeezes out from under the bed, and comes nearer
        this.view([3.3, 0.85, 2.7], [4.95, 0.7, 0.75], 46, { tall: 1.2 });
        m.feel("neutral");
        m.lookAt(() => h.pos);
        m.shine = 1;
        g.audio.sfx("cloth_flap", { pos: bed, gain: 0.7, rate: 0.7 });
        yield beat(g, 0.3);
        const from = b.pos.clone(),
          y0 = b.actor.yaw,
          y1 = yawTo(out, me);
        g.audio.sfx("fluff_2", { pos: bed, gain: 0.8, rate: 0.75 });
        yield* over(beat(g, 1.9), (k) => {
          if (k < 0.5) b.pos.lerpVectors(from, gap, k * 2);
          else b.pos.lerpVectors(gap, out, k * 2 - 1);
          b.pos.y = bed.y + 0.06 * Math.abs(Math.sin(k * 13));
          m.yaw = lerp(y0, y1, smooth(0.35, 0.9, k));
          m.scaleNow = 1 - 0.2 * Math.sin(Math.PI * Math.min(1, k * 1.6));
        }, ease.inOut);
        g.audio.sfx("bubble_wobble", { pos: out, gain: 0.5, rate: 0.6 });
        yield* over(beat(g, 0.45), (k) => (m.scaleNow = lerp(1, 1.32, k)), ease.outBack);
        yield* g.say("gab_4", { actor: m, mood: "neutral" });
        yield beat(g, 0.2);
      }).call(this));
      this.view([3.3, 0.85, 2.7], [4.95, 0.7, 0.75], 46, { tall: 1.2 });
      h.stopGestures();
      yield* strokes(g, { n: 1, icon: "light", label: "Tænd lygten", back: false, stroke: () => g.audio.sfx("lantern", { gain: 0.8, rate: 1.05 }) });
      g.button = QUIET;
      this.dark = false;
      this.lygte.k = 1.15;
      R.hush = 0.3;
      yield* g.scene((function* () {
        // Both of them are startled, and he is the one who hides
        this.view([4.55, 1.05, 4.25], [4.15, 0.74, 1.25], 42, { tall: 1.25 });
        g.fx.burst(this.lygte.pos, 14, { y: 0, tile: TILE.spark, color: "#ffd98a", size: 0.1, speed: 1.6, up: 0.4, life: 0.6 });
        g.audio.sfx("stardust_2", { gain: 0.7 });
        h.feel("surprised");
        h.gesture("gasp");
        h.squash.kick(3);
        m.feel("scared");
        m.gesture("gasp");
        m.squash.kick(3.4);
        yield beat(g, 1.0);
        m.gesture("cower");
        yield beat(g, 1.1);
        h.feel("neutral");
        h.gesture("think");
        yield beat(g, 0.6);
        this.view([3.62, 0.98, 2.55], [4.72, 0.92, 1.2], 38, { tall: 1.2 });
        m.stopGestures();
        hunt.lulla(0, 0.5, 3);
        yield* g.say("gab_5", { actor: m, mood: "shy", gesture: "talk2" });
        h.feel("happy");
        yield* hunt.broccoli(at);
        // Nobody ever says good night to somebody who is said not to exist
        this.view([3.72, 0.92, 2.45], [4.72, 0.98, 1.2], 34, { tall: 1.2 });
        this.view([3.84, 0.92, 2.3], [4.72, 1.0, 1.2], 32, { tall: 1.2, time: 3.4 });
        m.lookAt(null);
        m.feel("sad");
        yield beat(g, 0.4);
        hunt.lulla(0.7, 0.3, 1.5);
        yield* g.say("gab_7", { actor: m, mood: "sad" });
        yield beat(g, 0.3);
        this.view([4.48, 0.74, 2.0], [3.5, 0.68, 1.36], 38, { tall: 1.1 });
        h.lookAt(() => m.star());
        h.feel("sad");
        yield beat(g, 1.3);
      }).call(this));
      this.view([4.55, 1.05, 4.25], [4.15, 0.74, 1.25], 42, { tall: 1.25 });
      yield* strokes(g, { n: 1, icon: "heart", label: "Kram", back: false, stroke: () => g.audio.sfx("heart_pop", { gain: 0.8 }) });
      g.button = QUIET;
      yield* this.swallowed(at);
    } finally {
      g.button = null;
      free();
    }
    yield* this.dream();
  }
  /** Every night there is a dream one would rather be without. By morning it is gone, and now we know where it goes. */
  *broccoli(at) {
    const { g, m, body: b } = this,
      h = g.hero,
      from = at(6.1, 1.75, -0.1),
      q = from.clone(),
      grey = new THREE.Color("#474a57");
    if (!this.nasty) {
      let done = false;
      g.bring("ond_drone", { model: "snuser", space: "none", solid: false, radius: 0, actor: { shadow: false } }).then((d) => ((this.nasty = d), (done = true)));
      yield () => done;
    }
    const d = this.nasty,
      a = d.actor,
      D = g.dreams.add({ over: () => q, thing: null, r: 0.5, up: 0, side: 0, dots: false, light: grey, space: "house" });
    d.space = "house";
    d.wasNear = undefined;
    a.shown = true;
    a.alarm = 1;
    a.happy = 0;
    a.hover = 0;
    let t = 0,
      size = 1;
    D.tick = (dt) => {
      t += dt;
      const s = D.size * D.r * size;
      D.bubble.scale.multiplyScalar(size);
      doll(d, D.pos.x, D.pos.y - 0.5 * s, D.pos.z, 0.3 + Math.sin(t * 1.4) * 0.9, 1.02 * s);
      if (Math.random() < dt * 9 * size) g.fx.add({ x: q.x, y: q.y, z: q.z, vx: -0.1, vy: 0.1, drag: 1, life: 1.5, size: 0.2, grow: 0.25, tile: TILE.puff, color: "#565a68", a: 0.55, add: 0, in: 0.2, out: 0.9 });
    };
    this.later(() => {
      D.remove();
      d.space = "none";
      a.shown = false;
    });
    this.view([4.0, 1.2, 4.4], [4.5, 1.0, 0.9], 46, { tall: 1.25 });
    g.audio.sfx("drone_beep_2", { pos: q, gain: 0.5, rate: 0.7 });
    const to = at(4.05, 1.42, 1.3);
    h.lookAt(() => q);
    m.lookAt(() => q);
    g.sched.run((function* () {
      yield beat(g, 1.1);
      h.feel("scared");
      h.gesture("cower");
      g.audio.sfx("drone_beep_3", { pos: q, gain: 0.55, rate: 0.62 });
    })());
    g.sched.run((function* () {
      yield beat(g, 1.15);
      this.view([3.35, 1.0, 3.1], [3.85, 1.12, 1.3], 44, { tall: 1.2 });
    }).call(this));
    yield* over(beat(g, 2.9), (k) => (q.lerpVectors(from, to, k), (q.y += 0.2 * Math.sin(k * 7))), ease.inOut);
    this.view([4.2, 1.1, 3.9], [4.35, 0.95, 1.2], 42, { tall: 1.25 });
    // He opens as wide as a door, and it is gone
    m.feel("neutral");
    m.gesture("gulp");
    g.audio.sfx("sniff", { pos: b.pos, gain: 0.9, rate: 0.6 });
    yield beat(g, 0.3);
    const near = q.clone(),
      mouth = v3();
    yield* over(beat(g, 0.3), (k) => {
      m.j.tongue.getWorldPosition(mouth);
      q.lerpVectors(near, mouth, k);
      size = 1 - 0.75 * k;
    }, ease.in);
    D.remove();
    a.shown = false;
    g.audio.sfx("squish_1", { pos: b.pos, gain: 0.9, rate: 0.8 });
    h.stopGestures();
    h.feel("surprised");
    yield beat(g, 0.9);
    this.view([3.62, 0.98, 2.55], [4.72, 0.95, 1.2], 36, { tall: 1.2 });
    m.lookAt(null);
    m.feel("sick");
    yield beat(g, 0.7);
    g.audio.sfx("burp", { pos: b.pos, gain: 0.9, rate: 0.8 });
    m.squash.kick(2);
    g.fx.burst(m.j.tongue.getWorldPosition(mouth), 12, { y: 0, tile: TILE.puff, colors: ["#8fc46a", "#5f9b45"], size: 0.16, speed: 0.9, up: 0.5, grow: 0.3, life: 1.1, add: 0 });
    yield beat(g, 0.7);
    m.lookAt(() => h.pos);
    yield* g.say("gab_6", { actor: m, mood: "happy", gesture: "talk1" });
    h.feel("joy");
    h.gesture("laugh");
    this.view([4.55, 1.05, 4.25], [4.15, 0.74, 1.25], 42, { tall: 1.25 });
    m.gesture("laugh");
    yield beat(g, 1.3);
    h.stopGestures();
    m.stopGestures();
  }
  /** Somebody gives him a hug, and he is so happy that he has to yawn. Who stands that near is gone. */
  *swallowed(at) {
    const { g, m, body: b } = this,
      h = g.hero,
      p = g.player;
    yield* g.scene((function* () {
      const near = v3(b.pos.x + Math.sin(m.yaw) * 0.62, b.pos.y, b.pos.z + Math.cos(m.yaw) * 0.62);
      this.view([4.0, 0.98, 3.7], [4.35, 0.74, 1.25], 38, { tall: 1.25 });
      h.feel("love");
      const go = p.walkTo(near.x, near.z, { speed: 2.2, near: 0.06, face: yawTo(near, b.pos) });
      yield* until(() => go.done, 1.6);
      h.gesture("hug", { hold: true });
      m.feel("surprised");
      yield beat(g, 0.6);
      m.feel("love");
      m.gesture("hug", { hold: true });
      m.squash.kick(-1.4);
      g.fx.hearts(b.pos, 8, 1.2);
      g.audio.sfx("heart_pop", { gain: 0.6, rate: 0.9 });
      yield beat(g, 2.0);
      // Oh no
      m.stopGestures();
      h.stopGestures();
      m.feel("sleepy");
      this.view([3.3, 1.05, 2.35], [4.6, 0.9, 1.2], 44, { tall: 1.15 });
      yield beat(g, 0.5);
      m.yawn({ hold: 2.6 });
      g.audio.sfx("snore_in", { pos: b.pos, gain: 1, rate: 0.42, vary: 0 });
      h.feel("surprised");
      yield beat(g, 0.85);
      h.gesture("gasp", { hold: true });
      g.audio.sfx("snore_in", { gain: 1, rate: 0.6, vary: 0 });
      // All the air in the room goes in, and everything that is light enough goes with it
      const mouth = v3(),
        start = p.pos.clone();
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * TAU,
          r = 0.8 + Math.random() * 1.2,
          x = b.pos.x + Math.sin(a) * r,
          z = b.pos.z + Math.cos(a) * r,
          y = b.pos.y + 0.2 + Math.random() * 1.6;
        g.fx.add({ x, y, z, vx: (b.pos.x - x) * 1.5, vy: (b.pos.y + 1.0 - y) * 1.5, vz: (b.pos.z - z) * 1.5, life: 0.75, size: 0.12, stretch: 1, tile: pick([TILE.spark, TILE.feather, TILE.star]), color: pick(["#fff3c4", "#c7c2ff", "#ffffff"]), delay: Math.random() * 0.9, in: 0.05, out: 0.2 });
      }
      p.aloft = true;
      g.sched.run((function* () {
        yield beat(g, 0.45);
        this.view([4.2, 1.02, 1.32], [4.75, 1.06, 1.2], 62, { tall: 1.0, time: 0.75 });
      }).call(this));
      yield* over(beat(g, 1.05), (k) => {
        m.j.tongue.getWorldPosition(mouth);
        p.pos.lerpVectors(start, mouth, k * k);
        p.pos.y = lerp(start.y, mouth.y - 0.1, smooth(0, 0.75, k)) + 0.22 * Math.sin(Math.PI * k);
        h.tilt.set(-1.3 * k, 0, 2.2 * k * k);
        h.scaleNow = lerp(1, 0.16, smooth(0.35, 1, k));
      });
      g.lids.hold(1, 14);
      yield* until(() => g.lids.shut, 0.6);
      h.shown = false;
    }).call(this));
    void at;
  }

  // --- The dream ----------------------------------------------------------------------------------------------------------------------
  /** Eight bubbles with children in them, and each is a line of a song. */
  *dream() {
    const { g, hq, kids, m: gab, body } = this,
      hunt = this,
      p = g.player,
      h = g.hero,
      c = g.muffin,
      L = g.lids,
      free = p.lock();
    L.hold(1, 14);
    this.lulla(0, 0.9, 1.5);
    yield* until(() => hq.sky && this.moon, 15);
    const D = hq.dream,
      o = D.origin,
      C = D.clouds,
      F = (this.flight = { D, at: 0, a: 0.3, y: C[0].home.y - o.y, n: 0, t: 0, idle: 0, naps: [], stars: [], tow: null, first: true, cake: v3(), trail: 0, gone: [] }),
      moon = this.moon;
    // Whatever happens, everybody gets their own size back
    this.wakeUp = () => {
      if (!this.flight) return;
      this.flight = null;
      p.weight = 1;
      p.aloft = false;
      h.shown = true;
      h.scaleNow = 1;
      h.tilt.set(0, 0, 0);
      for (const id of ALL) (kids[id].actor.scaleNow = kids[id].actor.size), (kids[id].held = kids[id].always = false);
      for (const s of F.stars) s.mesh.removeFromParent();
      for (const n of F.naps) n.D.remove();
      F.gone.forEach((f) => f());
      for (const b of [moon, this.lille, this.gab2]) if (b) (b.space = "none"), (b.actor.shown = false), (b.actor.scaleNow = 1), b.actor.tilt.set(0, 0, 0), b.actor.stopGestures(), b.actor.lookAt(null);
      D.warmth = 0;
      c.held = false;
      c.actor.feel("neutral");
    };
    this.later(() => this.wakeUp());
    this.lygte.k = 0;
    body.held = true;
    g.setSpace("dream");
    p.speedScale = 0.8;
    p.weight = LIGHT;
    p.aloft = false;
    h.stopGestures();
    h.tilt.set(0, 0, 0);
    h.scaleNow = 1;
    h.shown = true;
    h.feel("surprised");
    h.hand("R", null);
    this.lygte.mesh.removeFromParent();
    this.lygte.glow.removeFromParent();
    D.warmth = 0;
    moon.space = "dream";
    moon.wasNear = undefined;
    moon.held = true;
    moon.actor.shown = true;
    moon.actor.scaleNow = 3.4;
    moon.actor.feel("asleep");
    SONG.forEach(([who], i) => this.nap(who, i));
    this.pillow();
    this.last();
    const f = C[0];
    p.place(f.pos.x, f.pos.z, f.a + 1.9, f.pos.y + 5.5);
    F.cake.set(f.pos.x - 1.4, f.pos.y + 6.5, f.pos.z);
    this.drift(0);
    g.cam.snap?.();
    try {
      g.cam.yaw = F.a;
      yield* g.scene((function* () {
        // Down through the dark, slowly, as one falls in dreams
        const q = p.pos;
        g.cam.cut([f.pos.x + Math.sin(f.a + 0.35) * 4.6, f.pos.y + 1.4, f.pos.z + Math.cos(f.a + 0.35) * 4.6], [q.x, q.y + 0.2, q.z], g.cam.portrait ? 58 : 46);
        const mine = g.cam.shot;
        const follow = hunt.every(() => {
          if (g.cam.shot === mine) mine.look.set(lerp(q.x, o.x, 0.12), Math.max(q.y + 0.3, f.pos.y + 0.85), lerp(q.z, o.z, 0.12));
        });
        L.hold(0, 2.2);
        h.gesture("whee", { hold: true });
        g.audio.sfx("glide_loop", { gain: 0.25, rate: 0.8 })?.stop?.(2.2);
        yield* until(() => F.landed, 5);
        h.stopGestures();
        yield beat(g, 1.6);
        follow();
        c.actor.gesture?.("talk1");
        yield* g.say("hus_se_2", { actor: c.actor, mood: "asleep" });
      })());
    } finally {
      L.hold(null);
      free();
    }
    g.cam.yaw = F.a;
    g.ui.hint("move");
    const goal = v3();
    F.goal = goal;
    want(g, { pos: goal, r: 0.1, space: "dream" });
    this.tell8();
    yield () => F.over;
    g.ui.hint(null);
    g.setGoal(null);
    want(g, null);
    yield* this.herDream();
    void gab;
    yield* this.goodnight();
  }
  tell8() {
    const { g, flight: F } = this;
    g.setGoal({ icon: "star", count: F.n, total: 8, x: F.goal.x, z: F.goal.z, space: "dream" });
  }
  /** Somebody asleep in a bubble over a cloud. */
  nap(who, i) {
    const { g, kids, flight: F } = this,
      cloud = F.D.clouds[i + 1],
      at = v3().copy(cloud.pos).add(v3(0, 1.45, 0)),
      D = g.dreams.add({ over: () => at, thing: null, r: who.length > 1 ? 0.7 : 0.62, up: 0, side: 0, dots: false, space: "dream" }),
      n = { i, who, cloud, at, D, done: false, t: i };
    who.forEach((id) => {
      const b = kids[id],
        a = b.actor;
      b.stop();
      b.brain = null;
      b.space = "dream";
      b.wasNear = undefined;
      b.hidden = false;
      a.shown = true;
      a.stoop = 0;
      a.stopGestures();
      a.lookAt(null);
      a.feel("asleep");
      if (id !== "karla") a.gesture("nap", { hold: true });
    });
    D.tick = (dt) => {
      n.t += dt;
      const s = D.size;
      who.forEach((id, k) => {
        const side = who.length > 1 ? (k ? 0.25 : -0.25) : 0,
          y = cloud.a + 0.35 * Math.sin(n.t * 0.5 + k * 2);
        doll(kids[id], D.pos.x + Math.cos(cloud.a) * side, D.pos.y - (id === "karla" ? 0.36 : 0.24) * s + 0.02 * Math.sin(n.t * 2), D.pos.z - Math.sin(cloud.a) * side, y, 0.62 * kids[id].actor.size * s);
      });
    };
    F.naps.push(n);
  }
  /** Muffin floats along in a bubble of her own. She does not wake up for anything, and there is cake in there. */
  pillow() {
    const { g, flight: F } = this,
      c = g.muffin,
      cake = slices(8),
      D = g.dreams.add({ over: () => F.cake, thing: cake, r: 0.52, up: 0, side: 0, dots: false, turn: 0.4, fit: 0.5, space: "dream" });
    c.mode = "scene";
    c.held = true;
    c.space = "dream";
    c.wasNear = undefined;
    c.actor.feel("asleep");
    let t = 0;
    D.tick = (dt) => {
      t += dt;
      D.inside.position.y -= 0.17;
      D.inside.position.x += Math.cos(F.a) * 0.2;
      D.inside.position.z -= Math.sin(F.a) * 0.2;
      c.pos.set(D.pos.x - Math.cos(F.a) * 0.14, D.pos.y - 0.3 + 0.02 * Math.sin(t * 2), D.pos.z + Math.sin(F.a) * 0.14);
      c.actor.yaw = F.a + 0.3 * Math.sin(t * 0.6);
    };
    F.gone.push(() => D.remove());
  }
  /** The last cloud: what he dreams about himself. */
  last() {
    const { g, flight: F, lille, gab2 } = this,
      cloud = F.D.clouds.at(-1),
      at = v3().copy(cloud.pos).add(v3(0, 1.5, 0)),
      bed = seng(),
      quilt = dyne(0.86, 0.8, { hill: 0.24 }),
      D = (F.his = g.dreams.add({ over: () => at, thing: null, r: 1.28, up: 0, side: 0, dots: false, space: "dream" })),
      put = v3();
    g.root.add(bed, quilt);
    F.gone.push(() => (bed.removeFromParent(), quilt.removeFromParent(), D.remove()));
    for (const b of [lille, gab2]) {
      if (!b) continue;
      b.space = "dream";
      b.wasNear = undefined;
      b.actor.shown = true;
      b.actor.lookAt(null);
      b.actor.hand?.("L", null);
    }
    gab2?.actor.feel("happy");
    lille?.actor.feel("love");
    F.quilt = 0; // how far it has been drawn up
    let t = 0;
    D.tick = (dt) => {
      t += dt;
      const s = D.size,
        w = cloud.a + 0.72, // the foot of the bed points this way
        c = Math.cos(w),
        n = Math.sin(w),
        spot = (x, y, z) => put.set(D.pos.x + (c * x + n * z) * s, D.pos.y + (y - 0.72) * s, D.pos.z + (-n * x + c * z) * s);
      bed.visible = quilt.visible = g.space.id === "dream";
      bed.position.copy(spot(0, 0, 0));
      bed.rotation.y = w;
      bed.scale.setScalar(s * 1.02);
      if (gab2) {
        const q = spot(0, 0.3, -0.34);
        doll(gab2, q.x, q.y, q.z, w, 0.62 * s);
        gab2.actor.tilt.x = -0.62;
      }
      quilt.position.copy(spot(0, 0.33 + 0.02 * Math.sin(t * 1.6), lerp(0.42, 0.2, F.quilt)));
      quilt.rotation.y = w;
      quilt.scale.setScalar(s);
      if (lille) {
        const q = spot(0.64, 0.05, -0.16);
        doll(lille, q.x, q.y, q.z, F.look ?? w - Math.PI / 2 + 0.25, 0.86 * s);
      }
    };
  }
  /** The bells: `i`: which line of the song. */
  sing(i, { gain = 0.8, delay = 0, up = 0, pos = null } = {}) {
    const { g } = this,
      [, notes, beats] = SONG[i];
    let t = delay;
    notes.forEach((n, k) => {
      g.audio.sfx("klokke", { gain, rate: 2 ** ((n + up) / 12), delay: t, vary: 0, limit: 0, pos });
      t += beats[k] * BEAT;
    });
    return t - delay;
  }
  /** Up from cloud to cloud. All one has to do is steer. */
  drift(dt) {
    const { g, flight: F } = this,
      { D } = F,
      C = D.clouds,
      p = g.player,
      q = p.pos,
      v = p.vel,
      o = D.origin;
    F.t += dt;
    if (!g.cutscene) F.idle += dt;
    if (F.first) v.y = Math.max(v.y, -2.7);
    // Wherever one comes down, a cloud has got there first
    if (!p.grounded && v.y < 2) {
      let best = null,
        bx = 0,
        bz = 0;
      for (const c of C) {
        const h = q.y - c.pos.y;
        if (c.shown < 0.5 || h < -0.2 || (best && c.pos.y < best.pos.y)) continue;
        const t = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 54 * LIGHT * h))) / (27 * LIGHT),
          x = q.x + v.x * t - c.home.x,
          z = q.z + v.z * t - c.home.z;
        if (Math.hypot(x, z) < c.R * 0.8 + 1.15) (best = c), (bx = x), (bz = z);
      }
      if (best) {
        const d = Math.hypot(bx, bz) || 1,
          k = clamp(d - best.R * 0.3, 0, 1.15) / d;
        best.want.set(bx * k, bz * k);
      }
    }
    if (F.tow && !p.grounded) {
      const k = 1 - Math.exp(-7 * dt);
      v.x += ((F.tow.pos.x - q.x) * 1.6 - v.x) * k;
      v.z += ((F.tow.pos.z - q.z) * 1.6 - v.z) * k;
    }
    if (p.grounded && !p.aloft && dt) this.leap();
    const c = C[F.at],
      n = C[Math.min(C.length - 1, F.at + 1)],
      mid = F.at === C.length - 1 ? c.a - 0.25 : (c.a + n.a) / 2;
    F.a = damp(F.a, mid, 2.0, dt);
    F.y = damp(F.y, c.home.y - o.y, 1.8, dt);
    D.camera.yaw = F.a;
    if (!g.cutscene) g.cam.yaw = F.a;
    D.camera.at.set(o.x + Math.sin(F.a) * 4.4, o.y + F.y + (n === c ? 1.1 : 0.66), o.z + Math.cos(F.a) * 4.4);
    D.moonY = F.y + 2.0;
    const M = this.moon;
    M.pos.set(o.x, o.y + D.moonY - 1.9, o.z);
    M.actor.yaw = F.a;
    // Bubbles hang over their clouds; one that has been missed comes by itself
    for (const b of F.naps) {
      if (b.done) continue;
      const late = F.at > b.i + 1 || (F.at === b.i + 1 && F.idle > 5);
      if (late) b.at.x = damp(b.at.x, q.x, 2.2, dt), (b.at.y = damp(b.at.y, q.y + 0.6, 2.2, dt)), (b.at.z = damp(b.at.z, q.z, 2.2, dt));
      else b.at.set(b.cloud.pos.x, b.cloud.pos.y + 1.45, b.cloud.pos.z);
      if (Math.hypot(q.x - b.D.pos.x, q.y + 0.5 - b.D.pos.y, q.z - b.D.pos.z) < b.D.r + 0.4) this.wake(b);
    }
    // She keeps to the side that is empty
    const side = F.a - 0.42;
    F.cake.x = damp(F.cake.x, o.x + Math.sin(side) * 5.2, 1.6, dt);
    F.cake.z = damp(F.cake.z, o.z + Math.cos(side) * 5.2, 1.6, dt);
    F.cake.y = damp(F.cake.y, o.y + F.y + 1.15 + 0.12 * Math.sin(F.t * 0.9), 1.6, dt);
    F.stars.forEach((s) => this.orbit(s, dt));
    // Stardust shows the way
    if (F.goal) {
      F.goal.copy(n.pos);
      if ((F.trail += dt / 1.5) >= 1.35) F.trail = 0;
      if (F.trail < 1 && !g.cutscene && n !== c && dt) {
        const k = F.trail;
        g.fx.add({ x: lerp(c.pos.x, n.pos.x, k), y: lerp(c.pos.y, n.pos.y, k) + 0.4 + 1.5 * Math.sin(Math.PI * k), z: lerp(c.pos.z, n.pos.z, k), vy: -0.12, life: 0.75, size: 0.13, tile: TILE.spark, color: "#ffeaa6", out: 0.6, spin: 1 });
      }
    }
  }
  /** Down on a cloud means up again. */
  leap() {
    const { g, flight: F } = this,
      { D } = F,
      C = D.clouds,
      p = g.player,
      c = D.under(p.pos, 0.6);
    let v = 6.3;
    F.tow = null;
    F.first = false;
    F.landed = true;
    if (c) {
      c.dip.kick(5.2);
      if (c.i > F.at) F.idle = 0;
      F.at = c.i;
      g.fx.puff(p.pos, { color: "#efeaff", n: 9, size: 0.42, y: 0.04 });
      if (c.i === C.length - 1) {
        v = 2.6;
        if (F.n >= 8) F.over = true;
      }
    } else {
      // The sea is made of the same stuff, only softer: it throws everybody back up
      F.tow = C[F.at];
      v = Math.sqrt(42 * LIGHT * (F.tow.home.y - p.pos.y + 1.7));
      g.fx.puff(p.pos, { color: "#efeaff", n: 22, size: 0.8, y: 0.1 });
    }
    const next = C[F.at + 1];
    if (!F.tow && next && (F.idle > 9 || g.fast)) (F.tow = next), (v = 6.7);
    if (g.cutscene && c) v = 3.4;
    p.bounce(v, { sound: ["fluff_1", "fluff_2", "fluff_3"], keepJump: false });
    if (F.at > 0) g.ui.hint(null);
  }
  /** One of them wakes up, laughs, and is a star. */
  wake(n) {
    const { g, kids, flight: F } = this,
      hunt = this;
    n.done = true;
    F.n++;
    this.lulla(0.1 * F.n, 0.9, 1); // for everybody one finds, the box dares a little more
    F.idle = 0;
    n.D.tick = null;
    n.D.pop({ sound: "bubble_pop_1", n: 24 });
    this.sing(n.i);
    this.tell8();
    g.hero.feel("joy");
    const k = F.stars.length,
      star = { mesh: stjerne(0.2), k: F.n - 1, on: 0, from: v3(), t: 0 };
    void k;
    n.who.forEach((id, j) => {
      const b = kids[id],
        a = b.actor,
        side = n.who.length > 1 ? (j ? 0.32 : -0.32) : 0;
      a.stopGestures();
      a.feel("surprised");
      g.sched.run((function* () {
        const from = b.pos.clone(),
          size = a.scaleNow,
          c = n.cloud,
          to = v3();
        yield* over(beat(g, 0.45), (t) => {
          to.set(c.pos.x + Math.sin(c.a) * 0.5 + Math.cos(c.a) * side, c.pos.y, c.pos.z + Math.cos(c.a) * 0.5 - Math.sin(c.a) * side);
          b.pos.lerpVectors(from, to, t);
          b.pos.y = lerp(from.y, to.y, t * t) + 0.25 * Math.sin(Math.PI * t);
          a.scaleNow = lerp(size, 0.86 * a.size, t);
        });
        c.dip.kick(2);
        a.feel("joy");
        a.gesture(j ? "wave" : "cheer");
        a.lookAt(() => g.hero.pos);
        yield beat(g, 1.15);
        // … and up
        g.audio.sfx(`stardust_${1 + n.i}`, { pos: b.pos, gain: 0.8, vary: 0 });
        const p0 = b.pos.clone();
        yield* over(beat(g, 0.35), (t) => {
          b.pos.y = p0.y + 0.9 * t;
          a.scaleNow = 0.86 * a.size * (1 - 0.92 * t);
        }, ease.in);
        a.lookAt(null);
        a.shown = false;
        b.space = "none";
        g.fx.burst(b.pos, 16, { y: 0.2, tile: [TILE.star, TILE.spark], colors: ["#fff1b0", "#ffd75e", "#ffffff"], size: 0.16, speed: 2, up: 0.5, life: 0.8 });
        if (j) return;
        star.from.copy(b.pos);
        star.mesh.position.copy(b.pos);
        g.root.add(star.mesh);
        F.stars.push(star);
        void hunt;
      })());
    });
  }
  /** Round and round the moon. */
  orbit(s, dt) {
    const { g, flight: F } = this,
      { D } = F,
      o = D.origin;
    s.t += dt;
    s.on = Math.min(1, s.on + dt / 1.5);
    const a = F.t * 0.55 + (s.k / 8) * TAU,
      r = 2.35 + 0.12 * Math.sin(s.t * 1.7 + s.k),
      k = ease.inOut(s.on),
      m = s.mesh,
      x = o.x + Math.sin(a) * r,
      y = o.y + D.moonY + 0.55 * Math.sin(a * 2 + s.k * 0.4),
      z = o.z + Math.cos(a) * r;
    m.position.set(lerp(s.from.x, x, k), lerp(s.from.y, y, k) + 1.1 * Math.sin(Math.PI * k), lerp(s.from.z, z, k));
    m.rotation.set(0, F.a + 0.5 * Math.sin(s.t * 1.3), 0.25 * Math.sin(s.t * 2 + s.k));
    m.scale.setScalar(1 + 0.12 * Math.sin(s.t * 3 + s.k));
    if (Math.random() < dt * 7) g.fx.add({ x: m.position.x, y: m.position.y, z: m.position.z, vy: -0.15, life: 0.9, size: 0.09, tile: TILE.spark, color: "#ffe9a0", out: 0.7 });
  }
  /** What he dreams about: somebody with long hair and a red coat, who says good night. */
  *herDream() {
    const { g, hq, flight: F, lille, gab2, moon } = this,
      { D } = F,
      c = D.clouds.at(-1),
      h = g.hero,
      p = g.player,
      free = p.lock();
    try {
      const hunt = this;
      yield* g.scene((function* () {
        const w = c.a,
          out = (r, s = 0, y = 0) => [c.pos.x + Math.sin(w) * r + Math.cos(w) * s, c.pos.y + y, c.pos.z + Math.cos(w) * r - Math.sin(w) * s],
          tall = 1.4,
          cut = (a, b, fov) => g.cam.cut(g.cam.back(a, b, tall), b, fov),
          glide = (a, b, fov, time) => g.sched.run(g.cam.move(g.cam.back(a, b, tall), b, { fov, time: beat(g, time) }));
        yield* until(() => p.grounded || p.vel.y < 0, 1);
        const q = out(0.75, -1.72);
        p.aloft = "still";
        p.pos.set(q[0], c.pos.y, q[2]);
        p.yaw = yawTo(p.pos, c.pos);
        h.lookAt(() => lille.pos);
        h.feel("surprised");
        cut(out(5.6, -0.7, 1.5), out(0, -0.35, 1.3), 42);
        glide(out(4.6, -0.5, 1.45), out(0, -0.25, 1.35), 40, 4);
        for (let i = 0; i < 4; i++) hunt.sing(i, { gain: 0.4, delay: i * 4 * BEAT });
        yield beat(g, 1.8);
        // She draws up the quilt, right to his chin
        lille.actor.gesture("pet");
        g.sched.run(over(beat(g, 1.3), (k) => (F.quilt = k), ease.inOut));
        g.audio.sfx("cloth_flap", { gain: 0.4, rate: 0.85 });
        yield beat(g, 1.2);
        cut(out(3.0, 0.5, 1.65), out(0, 0.05, 1.45), 34);
        glide(out(2.6, 0.45, 1.6), out(0, 0.05, 1.45), 32, 3.4);
        gab2.actor.feel("love");
        lille.actor.gesture("pet");
        g.fx.hearts(v3(c.pos.x, c.pos.y + 1.4, c.pos.z), 5, 0.4);
        yield beat(g, 2.0);
        gab2.actor.feel("asleep");
        yield beat(g, 1.2);
        // … and then she sees that somebody is looking
        const look = F.look ?? c.a + 0.72 - Math.PI / 2 + 0.25,
          to = yawTo(lille.pos, p.pos);
        yield* over(beat(g, 0.4), (k) => (F.look = look + Math.atan2(Math.sin(to - look), Math.cos(to - look)) * k), ease.inOut);
        lille.actor.lookAt(() => h.pos);
        lille.actor.feel("joy");
        cut(out(2.2, -2.75, 1.1), out(0.2, -0.75, 1.1), 40);
        lille.actor.gesture("wave");
        yield beat(g, 1.1);
        h.feel("joy");
        h.gesture("wave");
        yield beat(g, 1.4);
        lille.actor.gesture("shh");
        g.audio.sfx("stardust_5", { gain: 0.5 });
        yield beat(g, 1.5);
        // The largest of the stars
        F.his.fade();
        const s = { mesh: stjerne(0.34, "#fff0a8"), k: 8, on: 0, from: v3(c.pos.x, c.pos.y + 1.5, c.pos.z), t: 0 };
        g.root.add(s.mesh);
        F.stars.push(s);
        for (const b of [lille, gab2]) b.actor.shown = false;
        g.fx.burst(s.from, 40, { y: 0, tile: [TILE.star, TILE.spark], colors: ["#fff1b0", "#ffd75e", "#ffffff", "#c7c2ff"], size: 0.2, speed: 3, up: 0.6, life: 1.2 });
        g.audio.sfx("color_wave", { gain: 0.6, rate: 0.9 });
        cut(out(7.4, 1.0, 1.0), [lerp(c.pos.x, D.origin.x, 0.7), c.pos.y + 1.9, lerp(c.pos.z, D.origin.z, 0.7)], 46);
        yield beat(g, 1.4);
        // Even the moon wakes up
        for (let i = 4; i < 8; i++) hunt.sing(i, { gain: 0.55, delay: (i - 4) * 4 * BEAT });
        const light = hunt.every((dt) => (D.warmth = damp(D.warmth, 1, 0.9, dt)));
        moon.actor.feel("sleepy");
        yield beat(g, 0.8);
        moon.actor.feel("joy");
        moon.actor.squash?.kick?.(1.5);
        g.fx.burst(moon.pos, 40, { y: 1.9, spread: 1.8, tile: TILE.spark, colors: ["#fff1b0", "#ffffff"], size: 0.18, speed: 2.4, up: 0.4, life: 1.4 });
        h.lookAt(() => ({ x: D.origin.x, y: D.origin.y + D.moonY, z: D.origin.z }));
        h.gesture("cheer");
        yield beat(g, 3.6);
        h.feel("yawn");
        h.gesture("yawn");
        yield beat(g, 1.2);
        g.lids.hold(1, 2.4);
        yield* until(() => g.lids.shut, 2.5);
        light();
      }).call(this));
    } finally {
      p.aloft = false;
      h.lookAt(null);
      free();
    }
    void hq;
  }

  // --- Good night -----------------------------------------------------------------------------------------------------------------------
  /** The eyes open again in the lap of somebody very large. And then there are steps on the stairs, many of them. */
  *goodnight() {
    const { g, story, kids, lille, m, body: b } = this,
      hunt = this,
      H = story.house,
      R = H.room,
      M = H.mormor,
      h = g.hero,
      p = g.player,
      c = g.muffin,
      L = g.lids,
      at = (x, y, z) => H.at(x, UP + y, z),
      A = (id) => kids[id].actor,
      his = () => m.star(),
      seat = at(4.2, 0, 0.85),
      free = p.lock(),
      stand = (id, x, z, to = b.pos) => {
        const k = kids[id],
          q = at(x, 0, z);
        k.stop();
        k.brain = null;
        k.held = k.solid = k.hidden = false;
        k.busy = true;
        k.place(q.x, q.z, yawTo(q, to), q.y, "house");
        k.wasNear = undefined;
        k.actor.shown = true;
        k.actor.scaleNow = k.actor.size;
        k.actor.stopGestures();
        k.actor.stoop = 0;
        k.actor.tilt.set(0, 0, 0);
        return k;
      },
      // Where they stand in the end: the two who are going to talk to the left of him, and everybody else to the right
      ring = { selma: [3.15, 0.95], viggo: [2.5, 1.5], noor: [5.02, 1.1], malle: [5.45, 1.08], ib: [5.86, 1.06], bo: [6.14, 1.4], fie: [5.5, 1.6], anton: [5.95, 1.74] },
      front = at(4.3, 0, 2.7); // as on a stage: one stands so that the faces can be seen
    L.hold(1, 14);
    yield* until(() => L.shut, 1);
    this.wakeUp?.();
    this.later(() => {
      for (const id of ALL) kids[id].busy = false; // (whoever is still indoors is put away by the headquarters)
      M.held = false;
    });
    this.lulla(0.85, 0.7);
    g.setSpace("house");
    p.speedScale = 0.62;
    g.mood.hour = NIGHT;
    g.mood.snapLight = true;
    R.hush = 0.3;
    try {
      // He sits on the floor, and somebody is asleep with their back against the softest stomach there is
      b.held = b.always = true;
      b.place(seat.x, seat.z, 0.06, seat.y, "house");
      b.wasNear = undefined;
      m.shown = true;
      m.scaleNow = 1.32;
      m.stopGestures();
      m.lookAt(null);
      m.feel("asleep");
      m.shine = 0.5;
      g.root.add(this.lygte.mesh, this.lygte.glow);
      this.lygte.k = 0.9;
      const lap = () => {
        p.pos.set(seat.x, seat.y + 0.1 + 0.035 * (m.breathing ?? 0), seat.z + 0.62 + 0.05 * (m.breathing ?? 0));
      };
      p.place(seat.x, seat.z + 0.62, 0.06, seat.y);
      p.aloft = "still";
      const breathe = this.every(lap);
      h.stopGestures();
      h.lookAt(null);
      h.feel("asleep");
      h.gesture("nap", { hold: true });
      h.tilt.x = -0.2;
      c.mode = "scene";
      c.held = false;
      c.place(seat.x + 0.62, seat.z + 0.72, -0.35, seat.y, "house");
      c.wasNear = undefined;
      c.actor.feel("asleep");
      H.asleep = false;
      H.nap = true;
      yield* g.scene((function* () {
        this.view([4.05, 1.05, 3.5], [4.2, 0.72, 1.0], 40, { tall: 1.15 });
        this.view([4.1, 0.95, 3.1], [4.2, 0.74, 1.0], 38, { tall: 1.15, time: 4.5 });
        L.hold(0, 1.7);
        g.audio.sfx("snore_in", { pos: b.pos, gain: 0.7, rate: 0.55, vary: 0 });
        yield beat(g, 1.3);
        g.audio.sfx("snore_out", { pos: b.pos, gain: 0.7, rate: 0.55, vary: 0 });
        yield beat(g, 1.4);
        h.stopGestures();
        h.gesture("sit", { hold: true });
        h.feel("sleepy");
        yield beat(g, 0.9);
        h.feel("surprised");
        h.lookAt(his);
        yield beat(g, 0.7);
        h.feel("love");
        c.actor.feel("happy");
        g.audio.sfx("muffin_chirp_2", { pos: c.pos, gain: 0.6 });
        yield beat(g, 0.6);
        // Sixteen feet on the stairs
        for (let i = 0; i < 14; i++) g.audio.sfx(["step_wood_1", "step_wood_2", "step_wood_3"], { gain: 0.3 + 0.035 * i, rate: 1 + Math.random() * 0.25, delay: i * 0.1 + Math.random() * 0.05, limit: 0 });
        const door = at(1.6, 0.6, 1.2);
        h.lookAt(() => door);
        c.actor.lookAt(() => door);
        h.feel("surprised");
        m.feel("sleepy");
        yield beat(g, 0.9);
        R.on.landing = 1;
        g.audio.sfx("door_creak", { pos: door, gain: 0.7 });
        this.view([4.7, 1.25, 3.75], [2.75, 0.68, 1.0], 48, { tall: 1.15 });
        m.feel("surprised");
        m.stopGestures();
        m.lookAt(() => A("selma").pos);
        // In they come, one behind the other, and they run right into each other
        const order = ["selma", "noor", "fie", "anton", "malle", "ib", "bo", "viggo"];
        order.forEach((id, i) => {
          const k = stand(id, 0.75 - i * 0.12, 1.0 + 0.22 * (i % 3), door);
          k.actor.feel("sleepy");
          g.sched.run((function* () {
            yield beat(g, 0.24 * i);
            const [x, z] = ring[id],
              q = at(x, 0, z),
              s = x > 4 ? at(3.3 + 0.1 * i, 0, 1.95) : q;
            if (s !== q) {
              const via = k.go(s.x, s.z, { speed: 3.4, near: 0.35, timeout: 2.4, snap: true });
              yield () => via();
            }
            k.actor.feel("surprised");
            const go = k.go(q.x, q.z, { speed: 3, near: 0.12, face: yawTo(q, front), timeout: 2, snap: true });
            yield () => go();
            k.actor.lookAt(() => m.star());
            k.actor.gesture("gasp");
          })());
        });
        yield beat(g, 2.7);
        A("selma").feel("joy");
        A("selma").lookAt(() => h.pos);
        this.view([4.42, 0.95, 2.95], [3.05, 0.66, 1.05], 35, { tall: 1.05 });
        yield* g.say("gab_8", { mood: "joy", gesture: "talk1" });
        this.view([3.72, 0.9, 2.95], [2.55, 0.66, 1.45], 33, { tall: 1.1 });
        A("viggo").lookAt(() => m.star());
        yield* g.say("gab_9", { mood: "scared", gesture: "talk2" });
        this.view([3.25, 1.0, 2.95], [4.2, 0.95, 0.95], 38, { tall: 1.15 });
        m.lookAt(() => A("viggo").pos);
        yield* g.say("gab_10", { actor: m, mood: "happy", gesture: "talk1" });
        A("viggo").feel("surprised");
        this.view([3.5, 0.86, 2.65], [2.55, 0.68, 1.47], 30, { tall: 1.1 });
        yield beat(g, 0.7);
        A("viggo").feel("proud");
        A("viggo").gesture("wave");
        yield beat(g, 1.0);
        yield* hunt.karla(stand, at);
        yield* hunt.girl(at, M, lille, stand);
      }).call(this));
      breathe();
      yield* this.tuckIn(at, M, stand);
    } finally {
      p.aloft = false;
      h.tilt.set(0, 0, 0);
      free();
    }
    yield* this.morning();
  }
  /** There are no stairs for wheels in this house. But there are holes. */
  *karla(stand, at) {
    const { g, kids } = this,
      a = kids.karla.actor,
      h = g.hero,
      q = at(4.86, 0, 1.96),
      to = at(5.02, 0, 1.72),
      H = g.holes.open(q.x, q.z, { r: 0.5, y: q.y + 0.02 });
    this.view([3.75, 1.1, 3.75], [4.85, 0.68, 1.35], 44, { tall: 1.15 });
    h.lookAt(() => a.pos);
    yield beat(g, 0.55);
    const k = stand("karla", 4.86, 1.96, at(3.6, 0, 2.4));
    k.held = true;
    a.feel("joy");
    g.audio.sfx("hole_pop", { pos: q, gain: 0.8 });
    const c = at(4.6, 0, 1.8); // Muffin moves up a little
    g.muffin.place(c.x, c.z, -0.2, c.y, "house");
    yield* over(beat(g, 0.8), (t) => {
      k.pos.set(lerp(q.x, to.x, t), q.y - 1.1 * (1 - t) ** 2 + 0.75 * Math.sin(Math.PI * t), lerp(q.z, to.z, t));
    });
    k.pos.y = q.y;
    k.held = false;
    a.squash.kick(3);
    g.audio.sfx("land_soft_2", { pos: to, gain: 0.7 });
    g.fx.puff(k.pos, { n: 5, size: 0.3, color: "#fff6e4", y: 0.1 });
    a.lookAt(() => this.m.star());
    g.holes.close(H);
    a.gesture("wave");
    yield beat(g, 0.9);
  }
  /** Mormor stands in the door. Those two have met before, once, when she was as small as we are. */
  *girl(at, M, lille, stand) {
    const { g, story, kids, m, body: b } = this,
      h = g.hero,
      a = M.actor,
      door = at(2.12, 0, 1.2),
      eyes = () => ({ x: M.pos.x, y: M.pos.y + 1.1, z: M.pos.z });
    a.stopGestures();
    story.house.visit(M, 2.12, 1.2, yawTo(door, b.pos), UP, 1);
    M.wasNear = undefined;
    a.knitting = 0;
    a.feel("surprised");
    a.lookAt(() => m.star());
    g.audio.sfx("step_wood_2", { pos: door, gain: 0.7, rate: 0.8 });
    // It gets quiet, and those who stand in the way step aside
    for (const [id, x, z] of [["selma", 2.95, 0.6], ["viggo", 2.62, 0.2]]) stand(id, x, z, door);
    m.lookAt(eyes);
    h.lookAt(eyes);
    for (const id of ALL) kids[id].actor.lookAt(eyes);
    this.view([3.4, 1.2, 2.95], [2.2, 0.95, 1.15], 40, { tall: 1.15 });
    yield beat(g, 1.4);
    this.view([3.3, 1.05, 2.8], [4.2, 1.0, 0.95], 36, { tall: 1.15 });
    m.feel("surprised");
    yield beat(g, 0.5);
    const say = g.sched.run(g.say("gab_11", { actor: m, mood: "love", gesture: "talk2" }));
    yield beat(g, 2.0);
    // Long hair and a red coat
    this.view([3.35, 1.05, 2.6], [2.2, 0.84, 1.18], 38, { tall: 1.15 });
    a.feel("love");
    a.gesture("wave");
    yield beat(g, 0.55);
    const swap = (girl) => {
      const q = M.pos;
      g.fx.burst(v3(q.x, q.y, q.z), 26, { y: 0.75, spread: 0.3, tile: [TILE.star, TILE.spark], colors: ["#fff1b0", "#ffd75e", "#ffffff", "#ffb7a8"], size: 0.13, speed: 1.1, up: 0.5, life: 1.1 });
      g.audio.sfx(girl ? "stardust_4" : "stardust_7", { pos: q, gain: 0.8 });
      a.shown = !girl;
      if (!lille) return;
      lille.held = lille.always = true;
      lille.space = girl ? "house" : "none";
      lille.wasNear = undefined;
      lille.pos.set(q.x, q.y, q.z);
      lille.actor.shown = girl;
      lille.actor.scaleNow = 1;
      lille.actor.yaw = a.yaw;
      lille.actor.hand("L", null);
      lille.actor.lookAt(() => m.star());
      lille.actor.feel("joy");
      if (girl) lille.actor.gesture("wave");
    };
    swap(true);
    this.view([3.2, 0.95, 2.4], [2.2, 0.74, 1.18], 36, { tall: 1.15, time: 2.2 });
    yield beat(g, 2.1);
    swap(false);
    a.feel("love");
    a.gesture("hands");
    yield* until(() => say.done, 4);
    yield beat(g, 0.4);
    this.view([3.95, 0.92, 2.95], [5.0, 0.64, 1.7], 36, { tall: 1.1 });
    yield* g.say("gab_12", { mood: "joy", gesture: "point" });
    // The first of all monster catchers, and the first of all monsters
    this.view([4.5, 1.2, 3.75], [3.75, 0.86, 1.05], 42, { tall: 1.2 });
    for (const id of ALL) {
      kids[id].actor.feel("joy");
      if (id !== "karla") kids[id].actor.gesture("gasp");
    }
    h.feel("joy");
    const q = at(3.56, 0, 1.3);
    for (const [id, x, z] of [["selma", 2.72, 1.72], ["viggo", 2.6, 0.7]]) stand(id, x, z).actor.lookAt(() => m.star());
    M.held = false;
    const go = M.go(q.x, q.z, { speed: 1.5, near: 0.1, face: yawTo(q, b.pos), timeout: 2.4, snap: true });
    m.stopGestures();
    yield* until(() => go(), 2.5);
    M.held = true;
    a.gesture("hug", { hold: true });
    m.feel("love");
    m.gesture("hug", { hold: true });
    m.squash.kick(-1.2);
    g.audio.sting("sting_friend", { duck: 0.4, gain: 0.6 });
    g.fx.hearts(b.pos, 12, 1.3);
    this.each((q_, id) => (q_.feel("love"), id !== "karla" && q_.gesture("hug", { hold: true })), ALL, 0.05);
    yield beat(g, 2.6);
    a.stopGestures();
    m.stopGestures();
    this.each((q_) => q_.stopGestures(), ALL, 0);
  }
  /** Somebody has looked after everybody in this room for so many years. Tonight he is the one who is put to bed. */
  *tuckIn(at, M, stand) {
    const { g, story, kids, m, body: b } = this,
      h = g.hero,
      p = g.player,
      c = g.muffin,
      L = g.lids,
      R = story.house.room,
      a = M.actor,
      w = 0.12, // his feet point this way
      bed = at(5.86, 0, -0.45),
      spot = (x, y, z) => v3(bed.x + Math.cos(w) * x + Math.sin(w) * z, bed.y + y, bed.z - Math.sin(w) * x + Math.cos(w) * z),
      quilt = dyne(1.16, 1.15, { hill: 0.3 }),
      teddy = item("bamse", 0.85),
      quiet = () => (g.button = QUIET),
      // Over the shoulder of whoever says good night, and from inside, where nobody has ever looked out before
      over_ = (o = {}) => this.view([5.72, 1.2, 2.35], [5.88, 0.52, -0.3], 43, { tall: 1.12, ...o }),
      inside = (o = {}) => this.view([6.3, 0.92, -0.86], [4.95, 0.62, 1.15], 52, { tall: 1.0, ...o });
    let up = 0; // how far the quilt has been drawn up
    this.later(() => (quilt.removeFromParent(), teddy.removeFromParent()));
    yield* g.scene((function* () {
      this.view([4.0, 1.15, 3.75], [4.15, 0.82, 1.0], 42, { tall: 1.2 });
      m.lookAt(null);
      m.feel("sleepy");
      yield beat(g, 0.3);
      m.yawn({ k: 0.6, hold: 0.7 });
      yield beat(g, 1.5);
      this.each((q, id) => (q.feel("yawn"), id !== "karla" && q.gesture("yawn")), ALL, 0.09);
      for (let i = 0; i < 4; i++) g.audio.sfx(`gaab_${1 + i}`, { gain: 0.6, delay: 0.15 + i * 0.22, limit: 0 });
      h.feel("yawn");
      yield beat(g, 1.3);
      L.hold(1, 8);
      yield* until(() => L.shut, 1);
      // In under the bed again. This time somebody has made it
      R.hush = 0.2;
      b.pos.copy(spot(0, 0.02, -0.12));
      m.yaw = w;
      m.tilt.x = -0.42;
      m.scaleNow = 1;
      m.lookAt(() => h.pos);
      m.feel("shy");
      g.root.add(quilt);
      const stop = this.every(() => {
        quilt.position.copy(spot(0, 0.05 + 0.02 * (m.breathing ?? 0), lerp(0.98, 0.5, up)));
        quilt.rotation.y = w;
      });
      void stop;
      p.aloft = false;
      h.stopGestures();
      h.tilt.set(0, 0, 0);
      h.lookAt(() => m.star());
      h.feel("love");
      const me = at(5.16, 0, 0.98);
      p.place(me.x, me.z, yawTo(me, bed), me.y);
      this.lygte.up();
      for (const [id, x, z] of [["selma", 4.5, 1.2], ["viggo", 4.2, 0.8], ["noor", 3.98, 1.72], ["fie", 4.42, 1.72], ["anton", 3.95, 1.3], ["malle", 3.8, 0.95], ["ib", 3.55, 1.25], ["bo", 3.5, 1.65], ["karla", 4.82, 1.74]]) {
        const k = stand(id, x, z);
        k.actor.lookAt(() => m.star());
        k.actor.feel("happy");
      }
      const by = at(6.46, 0, 0.36);
      M.held = true;
      M.place(by.x, by.z, yawTo(by, bed), by.y, "house");
      a.stopGestures();
      a.feel("love");
      a.lookAt(() => m.star());
      const q = at(4.78, 0, 1.12);
      c.mode = "scene";
      c.place(q.x, q.z, yawTo(q, bed), q.y, "house");
      c.actor.lookAt(() => m.star());
      over_();
      L.hold(0, 4);
      yield beat(g, 1.3);
    }).call(this));
    over_();
    // Everything somebody needs who is going to sleep
    yield* strokes(g, {
      n: 1, icon: "seng", label: "Dyne", back: false,
      stroke: () => {
        h.gesture("pet");
        g.audio.sfx("cloth_flap", { gain: 0.6, rate: 0.85 });
        g.sched.run(over(beat(g, 0.9), (k) => (up = k), ease.inOut));
      },
    });
    quiet();
    yield beat(g, 0.9);
    m.feel("happy");
    m.squash.kick(1.4);
    g.fx.hearts(b.pos, 3, 1.0);
    yield beat(g, 0.5);
    yield* strokes(g, {
      n: 1, icon: "bamse", label: "Bamse", back: false,
      stroke: () => {
        h.gesture("give");
        g.audio.sfx("fluff_1", { gain: 0.7 });
        const from = v3(p.pos.x, p.pos.y + 0.55, p.pos.z - 0.2),
          to = spot(0.33, 0.4, 0.26);
        g.sched.run((function* () {
          yield* toss(g, teddy, from, to, { time: 0.55, height: 0.45, spin: 5, keep: true });
          teddy.position.copy(to);
          teddy.rotation.set(-0.25, w - 0.2, -0.12);
          g.audio.sfx("heart_pop", { pos: to, gain: 0.6 });
          m.squash.kick(1.6);
        })());
      },
    });
    quiet();
    yield beat(g, 0.75);
    m.feel("love");
    yield beat(g, 0.8);
    yield* strokes(g, {
      n: 1, icon: "light", label: "Sluk lyset", back: false,
      stroke: () => {
        g.audio.sfx("lantern", { gain: 0.8, rate: 0.8 });
        this.lygte.k = 0.12;
        R.hush = 0.8;
        m.shine = 1.0;
      },
    });
    quiet();
    yield* g.scene((function* () {
      inside();
      yield beat(g, 0.7);
      this.each((q) => q.feel("happy"), ALL, 0.02);
      yield* g.say("gab_13", { far: true });
      yield beat(g, 0.35);
      // She has said it every night, upstairs. Tonight she says it down here
      this.view([5.5, 0.95, 1.72], [6.1, 0.72, -0.1], 40, { tall: 1.1 });
      a.gesture("pet", { hold: true });
      m.lookAt(() => ({ x: M.pos.x, y: M.pos.y + 1.2, z: M.pos.z }));
      yield* g.say("hus_se_1", { actor: a, mood: "love" });
      m.feel("joy");
      yield beat(g, 0.9);
      a.stopGestures();
      m.lookAt(null);
      m.feel("sleepy");
      yield beat(g, 0.8);
      m.feel("asleep");
      m.shine = 0.35;
      g.audio.sfx("snore_in", { pos: b.pos, gain: 0.3, rate: 0.8 });
      yield beat(g, 1.2);
      g.audio.sfx("snore_out", { pos: b.pos, gain: 0.3, rate: 0.8 });
      inside({ time: 0 });
      c.actor.lookAt(null);
      yield* g.say("muf_13", { actor: c.actor, mood: "love" });
      h.gesture("wave");
      A_(this).forEach((q) => q.gesture("shh"));
      yield beat(g, 1.0);
      L.hold(1, 1.7);
      yield* until(() => L.shut, 3);
      h.stopGestures();
    }).call(this));
    this.bedded = () => {
      m.tilt.set(0, 0, 0);
      quilt.removeFromParent();
      teddy.removeFromParent();
    };
  }

  // --- The next morning -----------------------------------------------------------------------------------------------------------------
  /** Everybody is out on the lawn, and only one is missing: he fills the porch like a cork. So they pull, one behind the other. */
  *morning() {
    const { g, story, kids, m, body: b } = this,
      hunt = this,
      h = g.hero,
      p = g.player,
      c = g.muffin,
      L = g.lids,
      R = story.house.room,
      house = story.place.at.shop,
      D = story.home.outDoor,
      tall = g.cam.portrait,
      A = (id) => kids[id].actor,
      // The queue: it bends a little, so that everybody can be seen
      line = (i) => ({ x: D.x + 0.02 + 0.115 * i + 0.012 * i * i, z: D.z + 2.32 + 0.47 * i }),
      BIG = 1.86,
      free = p.lock(),
      pull = new Spring(0, 60, 6),
      shake = new Spring(0, 160, 7),
      queue = [];
    let out = 0,
      stuck = true;
    L.hold(1, 14);
    yield* until(() => L.shut, 1);
    this.bedded?.();
    this.still?.();
    for (const n in R.on) R.on[n] = 1;
    R.hush = 0;
    this.lygte.k = 0;
    this.lygte.mesh.removeFromParent();
    this.lygte.glow.removeFromParent();
    h.hand("R", null);
    h.stopGestures();
    h.lookAt(null);
    g.mood.hour = 8.3;
    g.mood.snapLight = true;
    g.mood.tune = null;
    g.audio.sfx("hane", { gain: 0.8, delay: 0.3 });
    g.setSpace("island");
    p.speedScale = 1;
    p.aloft = false;
    this.wool?.remove();
    for (const q of this.sheep ?? []) q.actor.feel("happy");
    const at0 = line(0);
    p.place(at0.x, at0.z, Math.PI);
    h.feel("happy");
    // He has eaten a great many dreams this night
    b.held = b.always = true;
    m.stopGestures();
    m.shown = true;
    m.shine = 0.25;
    m.scaleNow = BIG;
    m.feel("surprised");
    m.lookAt(() => h.pos);
    b.place(D.x, D.z + 0.95, 0, D.y, "island");
    b.wasNear = undefined;
    const put = (id, x, z, to = b.pos) => {
        const k = kids[id];
        k.stop();
        k.brain = null;
        k.held = k.solid = k.hidden = false;
        k.busy = true;
        k.place(x, z, yawTo({ x, z }, to), null, "island");
        k.wasNear = undefined;
        k.actor.shown = true;
        k.actor.stoop = 0;
        k.actor.stopGestures();
        k.actor.lookAt(() => m.star());
        k.actor.feel("surprised");
        return k;
      },
      wait = { selma: [-1.9, 3.0], viggo: [-2.6, 3.9], noor: [-3.1, 5.0], ib: [2.6, 3.2], bo: [2.9, 3.9], malle: [2.3, 5.0], fie: [-1.7, 5.4], anton: [-2.3, 6.2], karla: [-1.75, 2.0] };
    for (const id of ALL) put(id, D.x + wait[id][0], D.z + wait[id][1]);
    c.mode = "scene";
    c.held = false;
    c.place(D.x + 1.7, D.z + 6.4, Math.PI, null, "island");
    c.actor.feel("happy");
    c.actor.lookAt(() => m.star());
    const off = this.every((dt) => {
      pull.step(dt, 0);
      shake.step(dt, 0);
      const s = shake.x;
      house.root.scale.set(1 + 0.02 * s, 1 - 0.025 * s, 1 + 0.02 * s);
      house.dirty();
      if (!stuck) return;
      b.pos.z = D.z + 0.95 + out + 0.16 * pull.x;
      m.tilt.z = 0.05 * Math.sin(g.time * 23) * Math.min(1, Math.abs(pull.v) * 0.4);
      queue.forEach((q, i) => (q.tilt.x = -0.12 - 0.34 * clamp(pull.x, -0.3, 1.2) * (1 - 0.03 * i)));
    });
    this.later(() => (off(), house.root.scale.setScalar(1), house.dirty(), m.tilt.set(0, 0, 0)));
    const wide = () => {
      const e = tall ? [D.x + 2.5, D.y + 2.0, D.z + 8.7] : [D.x - 4.3, D.y + 1.75, D.z + 7.6],
        t = tall ? [D.x + 0.35, D.y + 0.95, D.z + 2.6] : [D.x + 0.12, D.y + 0.95, D.z + 2.35];
      g.cam.cut(e, t, tall ? 54 : 44);
    };
    const join = (ids) => {
      for (const id of ids) {
        const k = kids[id],
          i = queue.length,
          q = line(i);
        queue.push(k.actor);
        g.sched.run((function* () {
          const go = k.go(q.x, q.z, { speed: 5, near: 0.12, face: Math.PI, timeout: beat(g, 1.6), snap: true });
          yield () => go();
          k.actor.yaw = Math.PI;
          k.actor.lookAt(null);
          k.actor.feel("happy");
          k.actor.gesture("shake", { hold: true });
        })());
      }
    };
    queue.push(h);
    try {
      yield* g.scene((function* () {
        g.cam.cut(tall ? [D.x + 1.3, D.y + 1.35, D.z + 6.4] : [D.x + 1.25, D.y + 1.2, D.z + 5.2], [D.x, D.y + 1.08, D.z + 0.9], tall ? 46 : 42);
        L.hold(0, 2.4);
        g.audio.sfx("bird_b", { pos: b.pos, gain: 0.6 });
        yield beat(g, 1.1);
        // He would like to come out
        m.gesture("wave");
        pull.kick(4);
        shake.kick(5);
        g.audio.sfx("squish_1", { pos: b.pos, gain: 0.7, rate: 0.6 });
        g.audio.sfx("door_creak", { pos: b.pos, gain: 0.5, rate: 0.6 });
        yield beat(g, 1.0);
        m.feel("shy");
        h.gesture("laugh");
        this.each((q) => (q.feel("joy"), q !== A("karla") && q.gesture("laugh")), ALL, 0.05);
        yield beat(g, 1.3);
        h.stopGestures();
        this.each((q) => (q.stopGestures(), q.feel("happy")), ALL, 0);
      }).call(this));
      wide();
      L.hold(null);
      const straw = () => {
        for (let i = 0; i < 12; i++) g.fx.add({ x: D.x + (Math.random() - 0.5) * 2.2, y: D.y + 2.5 + Math.random() * 0.4, z: D.z + 1.4 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.6, vy: 0.3, vz: 0.4 * Math.random(), g: 1.4, drag: 1.6, life: 1.8, size: 0.09, tile: TILE.feather, color: "#e2c078", add: 0, spin: 2, out: 0.5, delay: Math.random() * 0.2 });
      };
      yield* strokes(g, {
        n: 4, icon: "hand", label: "Træk", back: false, gap: 1.55, nudge: 5,
        stroke: (i) => {
          const k = [0.5, 0.8, 1, 1.25][i];
          h.stopGestures();
          h.gesture("shake", { hold: true });
          pull.kick(7 * k);
          shake.kick(4 + 5 * k);
          out += [0.02, 0.05, 0.09, 0.12][i];
          m.feel(i % 2 ? "scared" : "surprised");
          m.squash.kick(1 + k);
          g.audio.sfx(["squish_1", "squish_2"], { pos: b.pos, gain: 0.8, rate: 0.62 + 0.09 * i });
          g.audio.sfx("door_creak", { pos: b.pos, gain: 0.45, rate: 0.55 + 0.08 * i });
          g.cam.shake(0.06 + 0.06 * i);
          straw();
          if (i === 0) join(["selma", "viggo", "noor"]);
          if (i === 1) join(["ib", "bo", "malle", "fie", "anton"]);
          if (i === 2) {
            // Everybody is there already, and it is still not enough. Who else could there be?
            const q = line(queue.length),
              go = c.go(q.x, q.z, { speed: 4, near: 0.1, face: Math.PI, timeout: beat(g, 1.4), snap: true });
            g.sched.run((function* () {
              yield () => go();
              c.actor.lookAt(null);
              g.audio.sfx("muffin_chirp_4", { pos: c.pos, gain: 0.9 });
              c.actor.squash?.kick?.(2);
            })());
          }
        },
      });
      g.button = QUIET;
      yield* g.scene((function* () {
        yield beat(g, 0.28);
        stuck = false;
        yield* hunt.pop(shake, queue);
      }).call(this));
      off();
      house.root.scale.setScalar(1);
      house.dirty();
    } finally {
      g.button = null;
      L.hold(null);
      free();
    }
    yield* this.breakfast();
  }
  /** … and the smallest of them all is what it takes. */
  *pop(shake, queue) {
    const { g, story, kids, m, body: b } = this,
      D = story.home.outDoor,
      h = g.hero,
      c = g.muffin,
      tall = g.cam.portrait,
      from = b.pos.clone(),
      to = v3(D.x - 2.1, 0, D.z + 4.4);
    to.y = g.world.ground.heightAt(to.x, to.z);
    g.audio.sfx("hole_pop", { pos: from, gain: 1, rate: 0.62, vary: 0 });
    g.audio.sfx("bubble_pop_3", { pos: from, gain: 1, rate: 0.5, vary: 0 });
    g.cam.shake(0.5);
    shake.kick(-22);
    g.fx.burst(v3(from.x, from.y, from.z + 0.6), 26, { y: 1.1, spread: 0.7, tile: [TILE.star, TILE.puff], colors: ["#fff1b0", "#ffffff", "#c7c2ff"], size: 0.24, speed: 4, up: 0.8, life: 0.9 });
    if (!tall) g.cam.cut([D.x - 4.6, D.y + 1.5, D.z + 9.6], [D.x - 0.4, D.y + 1.35, D.z + 2.6], 46);
    m.feel("joy");
    m.gesture("cheer");
    // Whoever pulls that hard sits down in the grass afterwards
    queue.forEach((q, i) =>
      g.sched.run((function* () {
        yield 0.03 * i;
        q.stopGestures();
        q.feel("surprised");
        q.gesture("whee", { hold: true });
        yield* over(0.34, (k) => (q.tilt.x = -0.45 * Math.sin((k * Math.PI) / 2)));
        q.squash.kick(2.4);
        g.audio.sfx(["land_soft_1", "land_soft_2"], { pos: q.pos, gain: 0.35, limit: 0 });
        yield 0.9;
        q.feel("joy");
      })()),
    );
    c.actor.squash?.kick?.(4);
    yield* over(beat(g, 1.15), (k) => {
      b.pos.lerpVectors(from, to, k);
      b.pos.y = lerp(from.y, to.y, k) + 9.2 * k * (1 - k);
      m.scaleNow = lerp(1.86, 1.32, smooth(0.05, 0.6, k));
      m.tilt.x = TAU * ease.inOut(clamp(k * 1.06, 0, 1));
      m.yaw = lerp(0, 0.5, k);
    });
    m.tilt.set(0, 0, 0);
    b.pos.copy(to);
    m.stopGestures();
    m.squash.kick(6);
    m.feel("surprised");
    g.cam.shake(0.55);
    g.audio.sfx("land_hard", { pos: to, gain: 1, rate: 0.7 });
    g.audio.sfx("bum_1", { pos: to, gain: 0.7, rate: 0.9 });
    g.fx.ring(to, "#ffffff", 3.4, 0.08, 0.7);
    g.fx.dust(to, 18, "grass", 1.6);
    for (const id of ALL) kids[id].actor.squash.kick(-2);
    yield beat(g, 0.7);
    // Too many dreams on an empty stomach
    g.cam.cut(tall ? [to.x + 1.4, to.y + 1.2, to.z + 4.2] : [to.x + 1.0, to.y + 1.0, to.z + 3.3], [to.x, to.y + 0.95, to.z], tall ? 44 : 40);
    m.feel("sick");
    yield beat(g, 0.6);
    m.feel("neutral");
    m.wide = 0.55;
    m.squash.kick(3);
    g.audio.sfx("burp", { pos: to, gain: 1, rate: 0.62, vary: 0 });
    const mouth = m.j.tongue.getWorldPosition(v3());
    ["carrot", "bamse", "ball", "shell", "duck", "cherry"].forEach((n, i) => {
      const a = i * 1.05,
        q = mouth.clone(),
        v = v3(Math.sin(a) * 0.55 + 0.25, 0.75 + 0.12 * (i % 3), 0.55 + Math.cos(a) * 0.35);
      g.sched.run((function* () {
        yield i * 0.11;
        const B = g.dreams.add({ over: () => q, thing: n, r: 0.17 + 0.03 * (i % 3), up: 0, side: 0, dots: false, space: "island" });
        g.audio.sfx("bubble_shoot", { pos: q, gain: 0.35, rate: 1 + 0.1 * i, limit: 0 });
        let t = 0;
        yield (dt) => {
          t += dt;
          q.addScaledVector(v, dt);
          v.multiplyScalar(1 - 0.35 * dt);
          return t > 2.1 + 0.28 * i;
        };
        B.pop({ sound: `bubble_pop_${1 + (i % 3)}` });
      })());
    });
    yield beat(g, 0.7);
    m.wide = 0;
    m.feel("shy");
    yield beat(g, 1.0);
    h.feel("joy");
    m.feel("joy");
    m.gesture("laugh");
    for (const q of queue) q.gesture("laugh");
    yield beat(g, 1.5);
    queue.forEach((q) => (q.stopGestures(), q.tilt.set(0, 0, 0)));
  }
  /** Cake for breakfast. Nobody has any objections. */
  *breakfast() {
    const { g, m, body: b } = this,
      h = g.hero,
      p = g.player,
      free = p.lock();
    try {
      yield* g.scene((function* () {
        const me = { x: b.pos.x + 0.75, z: b.pos.z + 1.35 };
        p.place(me.x, me.z, yawTo(me, b.pos));
        h.tilt.set(0, 0, 0);
        m.stopGestures();
        m.yaw = yawTo(b.pos, me);
        m.lookAt(() => ({ x: h.pos.x, y: h.pos.y + 0.7, z: h.pos.z }));
        h.lookAt(() => m.star());
        const wide = (o = {}) => this.shot(0.45, g.cam.portrait ? 4.3 : 4.9, { high: g.cam.portrait ? 2.6 : 1.35, to: 0.85, fov: 44, ...o }),
          both = () => (g.cam.portrait ? this.shot(0.5, 3.2, { high: 1.4, to: 0.8, fov: 42, toward: 0.5, tall: 1.2 }) : this.shot(1.1, 3.0, { high: 1.0, to: 0.78, fov: 42, toward: 0.7 }));
        this.middle(m);
        this.clearing(m, 2.2);
        this.each((q) => (q.feel("happy"), q.lookAt(() => m.star())), ALL, 0);
        both();
        yield* this.cake();
        wide();
        yield* this.friend();
        m.yaw = yawTo(b.pos, p.pos);
        both();
        yield* g.say("gab_14", { actor: m, mood: "happy", gesture: "talk1" });
        yield beat(g, 0.2);
        const his = () => b.pos;
        g.sched.run(this.home());
        wide({ high: 1.1, to: 1.9, fov: 52 });
        this.each((q) => (q.lookAt(his), q.gesture("wave")), ALL, 0.04);
        h.lookAt(his);
        h.gesture("wave");
        yield beat(g, 2.6);
      }).call(this));
    } finally {
      free();
      h.lookAt(null);
    }
  }
}
/** Everybody who came along. */
const A_ = (hunt) => ALL.map((id) => hunt.kids[id].actor);
const xyz = ({ x, y, z }) => ({ x, y, z });
/** Several promises, waited for in the time of the game. */
function* all_(list) {
  let got = null;
  Promise.all(list).then((r) => (got = r));
  yield () => !!got;
  return got;
}
