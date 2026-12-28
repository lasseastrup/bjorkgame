// Caught! One of Hr. Grå's vacuum cleaners takes the child by the hood, carries it over the sea to Storsugeren and drops it
// down the chimney, into the hall of Gråriget. There everything is forbidden, and that is exactly the way out: whoever
// teases the king three times is thrown out again, up through the pipe, and lands where it all began. Softly.
//
// The hall itself is src/world/greyroom.js, and what can be done there is src/story/pranks.js.
import * as THREE from "three";
import { Room } from "../world/rooms.js";
import { GreyRoom } from "../world/greyroom.js";
import { GRIP } from "../actors/cast.js";
import { makeHat } from "../content/hats.js";
import { SHEETS, SIGNS } from "../content/pranks.js";
import { Swing } from "../game/swing.js";
import { Pranks } from "./pranks.js";
import { beat, want, over, yawTo, flat, v3, V, lerp, smooth, damp, ease, TILE, TAU } from "./kit.js";

const REST = 45, // seconds before a vacuum cleaner may take the child along again
  HOOD = [0, 0.67, -0.145], // what the child hangs by. Muffin holds on to a boot
  BANDS = ["#ff5c6c", "#ffb03c", "#ffe14a", "#6fd06a", "#4db4ff", "#b07cff"],
  UP = new V(0, 1, 0);
const dirOf = (yaw) => v3(Math.sin(yaw), 0, Math.cos(yaw));
/** How much higher than its place a body is drawn: hops, hovering and dangling. */
const rise = (a) => a.lift + a.offset.y + a.raise;
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/** Even speed, and then a soft stop. */
const glide = (t, a = 0.8) => (2 / (1 + a)) * (t < a ? t : t - (t - a) ** 2 / (2 * (1 - a)));

export class Captive {
  constructor(story) {
    this.story = story;
    this.g = story.game;
    this.ready = false;
    this.on = null; // the journey that is going on
    this.rest = 0;
    this.hood = new Swing(HOOD, { drag: 0.016 });
    this.boot = new Swing(GRIP, { len: 0.3, drag: 0.02, c: 1.7, lean: -0.38 });
  }
  async load() {
    const g = this.g;
    const [room, king, ...guards] = await Promise.all([
      Room.load("grey", g.engine, g.base, GreyRoom),
      g.bring("konge", { model: "graa", space: "none", solid: false }),
      ...[0, 1].map((i) => g.bring(`vagt${i}`, { model: "snuser", space: "none", hover: 1.5, solid: false })),
      globalThis.document?.fonts?.load("800 40px Grandstander").catch(() => {}), // for the numbers on the tickets
    ]);
    guards.length = 2;
    this.room = g.addRoom("grey", room);
    this.king = king;
    this.guards = guards;
    for (const b of [king, ...guards]) b.actor.shown = false;
    king.actor.holding = null;
    king.actor.colour = king.actor.tint = 0;
    guards.forEach((b, i) => b.actor.tint?.(["#ff9ec7", "#7ccdf0"][i]));
    this.wear();
    this.pranks = new Pranks(this);
    // Those that have been painted would like to play it: "Skal vi lege, at jeg fanger dig?"
    const d = g.drones;
    d.list.forEach((x) => this.invite(x));
    d.born = (x) => this.invite(x);
    g.capture = (x) => this.take(x);
    this.ready = true;
    if (this.story.loaded) g.warm?.rest();
  }
  /** When he believes that he is alone, he wears a crown. */
  wear() {
    const a = this.king.actor,
      c = makeHat("crown"),
      fit = new THREE.Matrix4().compose(v3(0, -0.03, 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, 0, 0)), v3(0.6, 0.72, 0.6));
    c.matrixAutoUpdate = c.visible = false;
    this.g.root.add(c);
    this.g.prop({
      update: () => {
        c.visible = !!this.crowned && a.shown;
        if (!c.visible) return;
        c.matrix.multiplyMatrices(a.j.hat.matrixWorld, fit);
        c.matrixWorldNeedsUpdate = true;
      },
    });
  }
  crown(on) {
    this.crowned = on;
    this.king.actor.hatOn = !on;
  }

  // --- When? ------------------------------------------------------------------------------------------------------
  /** Nothing else is going on that a journey would spoil. */
  get may() {
    const g = this.g,
      p = g.player,
      st = this.story;
    return this.ready && !this.on && !g.cutscene && !st.locked && !st.active?.busy && !st.post?.held && g.space.id === "island" && p.free && !p.carrying && !p.swimming && p.drawn <= 0;
  }
  /** A vacuum cleaner has caught the child. Does it take it along? If not, it only sucks the colours off, as they always did. */
  take(d) {
    if (!this.may || !this.story.roaming || this.g.time < this.rest) return false;
    this.go(d);
    return true;
  }
  invite(d) {
    const g = this.g;
    d.invite = () => d.friend && !d.party && this.may && (this.story.roaming || g.did("epilogue"));
    g.act({ space: "island", pos: () => (d.friend ? { x: d.pos.x, y: g.player.pos.y, z: d.pos.z } : null), r: 2.4, h: 1.6, prio: -0.4, icon: "snuser", label: "Leg fange", when: d.invite, run: () => this.go(d, true) });
  }
  go(d, asked = false) {
    this.on = this.g.sched.run(this.trip(d, asked), "captive");
    this.on.onEnd(() => (this.on = null));
  }
  *trip(d, asked) {
    const g = this.g,
      st = this.story,
      p = g.player,
      before = [g.goal, g.want, g.goalLine],
      n = (g.stats.captured = (g.stats.captured ?? 0) + 1);
    // `make`: after the end of the story it is only make-believe, and he is Georg who plays the king
    Object.assign(this, { d, asked, n, brief: n > 1, make: g.did("epilogue"), home: { x: p.pos.x, z: p.pos.z, yaw: p.yaw }, landed: null });
    st.locked = true;
    g.noDrones = true;
    g.setGoal(null);
    want(g, null);
    const follow = g.sched.run(this.follow(), "hood");
    try {
      yield* g.scene(this.away());
      yield* this.pranks.run();
      yield* g.scene(this.out());
    } finally {
      follow.cancel();
      this.restore();
      st.locked = false;
      g.setGoal(before[0]);
      want(g, before[1]);
      g.goalLine = before[2];
    }
    if (this.make || g.did("rig_told")) return;
    // "Du lugter af papirkurv!"
    g.mark("rig_told");
    yield beat(g, 1.2);
    yield () => st.calm();
    yield* g.say("rig_hjem", { far: true });
  }
  /** After the story has moved the vacuum cleaner in a step, whoever hangs below it moves along at once. */
  *follow() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      hook = v3(0, 0, 0),
      foot = v3(0, 0, 0),
      from = v3(0, 0, 0);
    yield (dt) => {
      const { d } = this;
      if (this.hung) {
        // Both as they were in the last picture: what counts is how far the hose is from the rest of it
        hook.setFromMatrixPosition(d.actor.j.nozzle.matrixWorld).sub(from.setFromMatrixPosition(d.actor.root.matrixWorld)).add(d.pos);
        hook.y += rise(d.actor) - 0.05;
        const s = this.hood.step(Math.max(dt, 1e-3), hook, p.yaw);
        foot.setFromMatrixPosition(h.j.footL.matrixWorld).sub(from.setFromMatrixPosition(h.root.matrixWorld)).add(s.pos);
        p.pos.copy(s.pos).y -= rise(h);
        h.tilt.set(s.turn.x, 0, s.turn.z);
        if (this.clings) {
          const k = this.clings,
            b = this.boot.step(Math.max(dt, 1e-3), foot, p.yaw, m.size);
          m.pos.copy(b.pos);
          if (k < 1) m.pos.lerp(this.leapt, 1 - k);
          m.pos.y += Math.sin(Math.PI * k) * 0.3 - rise(m.actor) * k;
          m.actor.yaw = lerpAngle(m.actor.yaw, p.yaw, k);
          m.actor.tilt.set(b.turn.x * k, 0, b.turn.z * k);
        }
      }
      this.track?.(dt);
      return false;
    };
  }

  // --- Away with you ------------------------------------------------------------------------------------------------
  papers(p, n = 24, o = {}) {
    this.g.fx.burst(p, n, { y: 0, tile: TILE.paper, colors: SHEETS, size: 0.17, speed: 2.4, up: 1.6, lift: 1.4, g: 3.2, drag: 1.5, life: 1.9, spin: 8, add: 0, sway: 0.7, spread: 0.5, ...o });
  }
  /** The machine holds its breath while somebody is on the way down its chimney, or up. */
  chimney(hold = false) {
    const s = this.story.place.at.storsuger,
      c = s.spot("chimneyL");
    s.hold = hold;
    return v3(c.x, c.y, c.z);
  }
  *away() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      cam = g.cam,
      { d, asked, brief } = this,
      a = d.actor;
    this.brain = d.brain;
    d.endSuck();
    d.stop();
    d.brain = null;
    d.held = true;
    a.scan = a.dizzy = a.alarm = 0;
    a.yawGoal = null;
    // It is right behind the child, who has just turned to run
    if (!asked) p.yaw = yawTo(d.pos, p.pos);
    p.vel.set(0, 0, 0);
    h.feel(asked ? "joy" : "surprised");
    h.gesture(asked ? "cheer" : "gasp");
    const f = dirOf(p.yaw),
      eye = p.pos.clone().add(v3(0, 0.95, 0)),
      far = cam.portrait ? 5.6 : 4.1,
      spots = [0.62, -0.62, 0.3, -0.3, 1, -1].flatMap((t, i) => [0.9, 1.5].map((y, k) => [[p.pos.x + Math.sin(p.yaw + t) * far, p.pos.y + y, p.pos.z + Math.cos(p.yaw + t) * far], i * 0.15 + k * 0.2]));
    cam.cut(cam.best(spots, [eye, eye.clone().add(v3(0, 0.6, 0))], [h, a]), [p.pos.x, p.pos.y + 1.05, p.pos.z], 44);
    cam.faces = true;
    cam.film(far, 0.35);
    if (m.on) {
      // Beside the child and a little further away, so that one can see his face as well
      const l = v3(p.pos.x - cam.shot.pos.x, 0, p.pos.z - cam.shot.pos.z).normalize(),
        q = p.pos.clone().add(v3(-l.z, 0, l.x).multiplyScalar(1.2)).addScaledVector(l, 0.3);
      m.mode = "scene";
      m.held = false;
      m.up = 0;
      m.from = null;
      m.actor.scaleNow = m.size;
      m.place(q.x, q.z, Math.atan2(-l.x, -l.z) - 0.5, null, "island");
      m.actor.lookAt(() => h);
    }
    // Zzzup: the hose has the hood
    const from = d.pos.clone(),
      yaw0 = a.yaw,
      hood = v3(0, HOOD[1], HOOD[2]).applyAxisAngle(UP, p.yaw).add(p.pos),
      above = hood.clone().addScaledVector(f, -0.338).setY(hood.y - 0.1);
    g.audio.sfx("drone_scan", { pos: d.pos });
    yield* over(beat(g, 0.42), (t) => {
      d.pos.lerpVectors(from, above, t);
      d.pos.y += Math.sin(Math.PI * t) * 0.5;
      a.yaw = lerpAngle(yaw0, p.yaw, t);
    }, ease.inOut);
    g.audio.sfx("grey_slurp", { pos: d.pos });
    g.fx.ring(hood, "#d8f4ff", 0.5, 0, 0.35);
    p.aloft = true;
    h.stopGestures();
    h.hang = 1;
    h.hopStretch(1.6);
    this.hood.reset();
    this.hung = true;
    yield* over(beat(g, 0.4), (t) => (d.pos.y = above.y + 0.36 * t), ease.outBack);
    this.hood.vz += 2.2;
    const low = d.pos.clone();
    this.track = (dt) => d.pos.set(low.x + Math.sin(g.time * 1.3) * 0.05, damp(d.pos.y, low.y + Math.sin(g.time * 2.1) * 0.06, 6, dt), low.z);
    if (m.on) m.actor.feel(asked ? "joy" : "angry");
    yield* g.say(brief ? "rig_fang2" : "rig_fang", { actor: a });
    h.feel("joy");
    if (m.on && !brief && !asked) {
      m.hop(4.4);
      yield* g.say("rig_muf1", { mood: "angry", actor: m.actor });
    }
    // Up! And somebody comes along
    g.mood.tune = { set: "flight", fade: 0.8 };
    const start = d.pos.clone(),
      lens = cam.shot,
      look = lens.look.clone();
    this.track = () => cam.shot === lens && lens.look.lerpVectors(look, p.pos, smooth(0, 1.6, d.pos.y - start.y));
    let bit = !m.on;
    yield* over(beat(g, brief ? 1.5 : 2.1), (t) => {
      const up = 0.5 * t + 13 * t ** 3;
      d.pos.copy(start).addScaledVector(f, 3.4 * t ** 3).setY(start.y + up);
      if (!bit && up > 0.45) (bit = true), g.sched.run(this.grab());
    });
    yield* this.sea();
    yield* this.arrive();
  }
  /** Muffin leaps for a boot and will not let go. */
  *grab() {
    const g = this.g,
      m = g.muffin;
    m.stop();
    m.held = true;
    this.leapt = m.pos.clone();
    this.boot.reset();
    this.clings = 0.01;
    m.actor.cling = true;
    m.actor.hopStretch?.(1.2);
    g.audio.sfx("muffin_chirp_3", { pos: m.pos });
    yield* over(beat(g, 0.3), (t) => (this.clings = this.hung ? Math.max(0.01, t) : 0), ease.out);
    g.audio.sfx("grey_slurp", { pos: m.pos, rate: 1.9, gain: 0.5 });
    this.hood.vx += 1.4;
    m.actor.feel("surprised");
    m.actor.lookAt(null);
  }
  /** Over the sea to Storsugeren, and down the chimney. */
  *sea() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      cam = g.cam,
      { d, brief } = this,
      a = d.actor,
      top = this.chimney(),
      dir = v3(top.x, 0, top.z).normalize(),
      side = v3(dir.z, 0, -dir.x),
      T = beat(g, brief ? 3 : 7.6),
      L = brief ? 46 : 110,
      way = (s) => v3(top.x, top.y + 3.35 + 5.5 * smooth(0, 60, s) + Math.sin(s * 0.11) * 0.8, top.z).addScaledVector(dir, -s).addScaledVector(side, Math.sin(s * 0.05) * 3 * smooth(0, 30, s));
    a.yaw = p.yaw = Math.atan2(dir.x, dir.z);
    d.pos.copy(way(L));
    this.hood.reset();
    this.boot.reset();
    if (m.on) this.clings = 1;
    // A picture that flies along: where the lens is and where it looks, seen from the child (ahead, to the side, up)
    const along = (q, l, fov) => {
      const k = cam.portrait ? 1.45 : 1;
      cam.cut([0, 0, 0], [0, 0, 1], fov);
      const s = cam.shot,
        put = () => {
          s.pos.copy(p.pos).addScaledVector(dir, q[0] * k).addScaledVector(side, q[1] * k).setY(p.pos.y + q[2] * k);
          s.look.copy(p.pos).addScaledVector(dir, l[0]).addScaledVector(side, l[1]).setY(p.pos.y + l[2]);
        };
      put();
      this.track = () => cam.shot === s && put();
    };
    // From the front: two faces, and behind them the whole island
    along([3.5, 1.7, -0.3], [0, 0, 0.3], 46);
    h.lookAt(() => (this.hung ? cam.shot?.pos : null));
    if (m.on) {
      m.actor.feel("joy");
      if (!brief) g.sched.run(g.say("rig_fly1", { mood: "joy", actor: m.actor }));
    }
    let cut = false;
    yield* over(T, (t) => {
      d.pos.copy(way(L * (1 - glide(t))));
      if (cut || t < 0.46) return;
      cut = true;
      // From behind: there it is
      along([-5.4, 1.7, 1.7], [9, 0, 0.4], 50);
      if (!brief) g.sched.run(g.say("rig_fly2", { actor: a }));
    });
    this.track = null;
    yield () => !g.talking || g.rush > 1;
    // Right above the chimney
    h.lookAt(null);
    this.chimney(true);
    const look = [top.x, top.y + 2.15, top.z];
    cam.cut(cam.back([top.x + dir.x * 6.3 + side.x * 4, top.y + 2.7, top.z + dir.z * 6.3 + side.z * 4], look, 1.4), look, 48);
    this.hood.vx += 2;
    if (brief) yield beat(g, 0.35);
    else yield* g.say("rig_ned", { actor: a });
    g.audio.sfx("grey_slurp", { pos: d.pos, rate: 0.8 });
    g.audio.sfx("grey_whoosh", { gain: 0.8 });
    h.feel("surprised");
    this.hung = false;
    this.clings = 0;
    const p0 = p.pos.clone(),
      m0 = m.pos.clone(),
      drop = (q, o, deep, t) => q.set(lerp(o.x, top.x, Math.min(1, t * 1.8)), lerp(o.y, top.y - deep, t * t), lerp(o.z, top.z, Math.min(1, t * 1.8)));
    yield* over(beat(g, 0.62), (t) => {
      drop(p.pos, p0, 2.2, t);
      h.tilt.set(h.tilt.x * 0.9, 0, h.tilt.z * 0.9);
      if (m.on) drop(m.pos, m0, 3, t);
      d.pos.y += 0.02;
    });
    h.shown = false;
    // Now that everything is well again, flowers grow up there
    if (this.make) g.fx.burst(top, 26, { y: 1.6, tile: TILE.petal, colors: BANDS, size: 0.3, speed: 2.4, up: 1.8, g: 2.2, drag: 1.2, life: 1.8, spin: 6, add: 0.1, sway: 0.8, spread: 0.9 });
    else this.papers(top, 14, { y: 0.1, size: 0.3, up: 2 });
    yield beat(g, 0.3);
    yield* g.fade(1, 0.3, "#0c0d10");
    this.dismiss();
  }
  /** The vacuum cleaner has done what it was told to, and goes back to its round. */
  dismiss() {
    const d = this.d;
    this.hung = false;
    this.clings = 0;
    this.g.muffin.actor.cling = false;
    this.track = null;
    if (!d) return;
    this.d = null;
    d.held = false;
    d.brain = this.brain ?? d.brain;
    d.actor.alarm = d.actor.scan = 0;
    d.place(d.route[0][0], d.route[0][1], 0, null, "island");
    d.state = "patrol";
    d.t = d.doubt = 0;
    d.asked = false;
    d.calmFor = 60;
  }

  // --- The hall ---------------------------------------------------------------------------------------------------
  at(x, y, z) {
    const o = this.room.origin;
    return v3(o.x + x, o.y + y, o.z + z);
  }
  /** Where the lens is, given in the hall's own coordinates. An upright phone sees it from further away. */
  lens(pos, look, back = 1.45) {
    const p = this.g.cam.back(this.at(...pos).toArray(), this.at(...look), back);
    return v3(...p);
  }
  shot(pos, look, fov = 42, { back = 1.45, seconds = 0, blur = 0 } = {}) {
    const a = this.lens(pos, look, back),
      b = this.at(...look);
    this.g.cam.cut(a, b, fov, seconds);
    if (blur) this.g.cam.film(a.distanceTo(b), blur);
  }
  /** Behind his bench, on a pile of law books. */
  seat() {
    const K = this.king,
      b = this.room.spot("boss");
    K.stop();
    K.held = true;
    K.brain = null;
    K.actor.chair = false;
    K.actor.release("sit");
    K.actor.tilt.set(0, 0, 0);
    K.place(b.x, b.z, 0, b.y, "grey");
    return K.actor;
  }
  stage() {
    const g = this.g,
      R = this.room,
      { make } = this;
    g.setSpace("grey");
    R.tidy();
    R.windy = 0;
    R.want.flow = 1;
    R.colour = R.now.colour = make ? 1 : 0;
    SIGNS.forEach((id, i) => R.sign(i, g.did(`rig_${id}`), true));
    const a = this.seat();
    a.colour = a.tint = make ? 1 : 0;
    a.shown = true;
    for (const [i, b] of this.guards.entries()) {
      const q = R.spot(i ? "vagtR" : "vagtL");
      b.held = false;
      b.hover = 1.5;
      b.place(q.x, q.z, q.yaw, null, "grey");
      b.actor.shown = true;
      b.actor.happy = make ? 1 : 0;
      b.actor.alarm = b.actor.scan = b.actor.dizzy = 0;
    }
  }
  *arrive() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      R = this.room,
      { brief, make } = this,
      K = this.king.actor,
      king = (id, o = {}) => g.say(id, { actor: K, ...o }),
      heap = R.spot("arrive"),
      hole = R.spot("hole");
    this.stage();
    this.crown(!make);
    p.aloft = true;
    p.pos.copy(hole).setY(hole.y + 3);
    h.shown = false;
    h.hang = 0;
    h.tilt.set(0, 0, 0);
    m.held = true;
    m.space = "grey";
    m.pos.copy(p.pos);
    m.actor.shown = false;
    m.actor.tilt.set(0, 0, 0);
    g.mood.tune = { set: "graa", gains: { graa: 0.35 }, fade: 0.6 };
    K.feel(make ? "happy" : "proud");
    K.lookAt(null);
    this.pranks.stamping = true;
    // All alone, and so important. He sways to his own tune
    this.shot([1.25, 2.65, 0.6], [0.05, 2.3, -3.7], 38, { blur: 0.4 });
    this.track = () => (K.tilt.z = 0.045 * Math.sin(g.time * Math.PI * 1.6));
    yield* g.fade(0, 0.4);
    if (brief || make) yield beat(g, 0.7);
    else {
      const push = g.sched.run(g.cam.move(this.lens([0.5, 2.45, -1.0], [0.05, 2.4, -3.7]), this.at(0.05, 2.4, -3.7), { time: beat(g, 6.5), fov: 36 }));
      yield* king("rig_hum");
      push.cancel();
    }
    this.track = null;
    K.tilt.z = 0;
    // Something rumbles in the pipe
    g.audio.sfx("grey_whoosh", { gain: 0.9, rate: 0.8 });
    g.cam.shake(0.25);
    this.pranks.stamping = false;
    K.lookAt(() => hole);
    K.feel("surprised");
    yield beat(g, brief ? 0.45 : 0.8);
    this.crown(false);
    K.popHat(0.7);
    this.shot([0.9, 1.9, 6.4], [2.75, 1.35, 2.3], 46);
    const poof = (q, k) => {
      g.audio.sfx("tissue_1", { pos: q, rate: 0.7 });
      g.audio.sfx("land_soft_1", { pos: q, gain: 0.8 });
      this.papers(v3(heap.x, heap.y, heap.z), 30 * k, { speed: 2.8, up: 2.6, lift: 2.4, size: 0.2, life: 2.2 });
      g.cam.shake(0.18 * k);
    };
    this.papers(v3(hole.x, hole.y - 0.2, hole.z), 16, { speed: 0.8, up: 0.1, down: 1, lift: -1 });
    h.shown = true;
    h.hang = 0.6;
    h.feel("surprised");
    const deep = v3(heap.x - 0.1, R.origin.y - 0.12, heap.z + 0.15);
    p.yaw = 3.6;
    yield* over(beat(g, 0.5), (t) => {
      p.pos.set(lerp(hole.x, deep.x, t), lerp(hole.y, deep.y, t * t), lerp(hole.z, deep.z, t));
      h.tilt.set(0.5 * (1 - t), 0, 0);
    });
    h.hang = 0;
    p.aloft = "still";
    poof(p.pos, 1.2);
    if (m.on) {
      const q = v3(heap.x - 0.95, R.origin.y + 0.1, heap.z + 0.35);
      yield beat(g, 0.1);
      m.actor.shown = true;
      yield* over(beat(g, 0.42), (t) => {
        m.pos.set(lerp(hole.x, q.x, t), lerp(hole.y, q.y, t * t), lerp(hole.z, q.z, t));
        m.actor.tilt.x = t * TAU;
      });
      m.actor.tilt.set(0, 0, 0);
      m.actor.yaw = 3.5;
      poof(q, 0.6);
      m.actor.feel("happy");
    }
    // Two heads come up
    h.lookAt(() => K);
    m.actor.lookAt(() => K);
    yield beat(g, 0.35);
    h.hopStretch(1.2);
    yield* over(beat(g, 0.35), (t) => (p.pos.y = lerp(deep.y, R.origin.y + 0.3, t)), ease.outBack);
    this.papers(p.pos, 8, { y: 0.8, speed: 1.2 });
    K.lookAt(() => h);
    if (make) yield* this.pretend(king, K);
    else if (brief) {
      this.shot([0.35, 2.45, -0.4], [0.05, 2.45, -3.7], 38, { blur: 0.4 });
      yield* king(`rig_igen${1 + ((this.n - 2) % 3)}`, { mood: "surprised", gesture: "gasp" });
    } else yield* this.welcome(king, K);
    // Down from the heap, and off we go
    const e = R.spot("heapEdge"),
      q0 = p.pos.clone();
    h.lookAt(null);
    h.gesture("cheer");
    p.aloft = true;
    yield* over(beat(g, 0.5), (t) => {
      p.pos.set(lerp(q0.x, e.x, t), lerp(q0.y, R.origin.y, t) + Math.sin(Math.PI * t) * 0.6, lerp(q0.z, e.z, t));
      p.yaw = lerp(3.6, 3.9, t);
    });
    p.aloft = false;
    p.place(e.x, e.z, 3.9, R.origin.y);
    m.held = false;
    m.actor.lookAt(null);
    m.place(e.x - 0.75, e.z + 0.35, 3.4, R.origin.y, "grey");
    m.mode = "follow";
    this.papers(p.pos, 8);
  }
  /** The first time he explains how things are here. */
  *welcome(king, K) {
    const g = this.g,
      h = g.hero,
      m = g.muffin,
      o = this.room.origin,
      [A, B] = this.guards;
    this.shot([0.35, 2.4, -0.7], [0.05, 2.42, -3.7], 38, { blur: 0.4 });
    g.fx.emote(K, TILE.bang, { color: "#ffffff" });
    yield* king("rig_1", { mood: "angry", gesture: "gasp" });
    A.actor.alarm = B.actor.alarm = 1;
    A.go(o.x + 1.5, o.z + 3.7, { speed: 4.5, near: 0.2 });
    B.go(o.x + 3.9, o.z + 1.1, { speed: 4.5, near: 0.2 });
    for (const b of [A, B]) b.brain = () => !b.target && b.actor.facePoint(h.pos);
    this.shot([0.15, 1.35, 0.5], [2.6, 0.85, 2.65], 46);
    g.audio.sfx("drone_scan", { pos: B.pos });
    yield* g.say("rig_2", { actor: B.actor });
    h.gesture("wave");
    A.actor.alarm = B.actor.alarm = 0;
    // The whole of Gråriget: from the pipes with the stolen colours to the portrait of himself
    K.lookAt(null);
    this.shot([2.2, 3.1, 8.6], [2.2, 1.6, -1.2], 42);
    const pan = g.sched.run(g.cam.move(this.lens([-1.6, 2.5, 7.4], [-1.4, 1.7, -2]), this.at(-1.4, 1.7, -2), { time: beat(g, 6.4), fov: 40 }));
    yield* king("rig_3", { mood: "proud", gesture: "hands" });
    pan.cancel();
    this.shot([0.35, 2.35, -0.9], [0.05, 2.42, -3.7], 36, { blur: 0.4 });
    K.lookAt(() => h);
    yield* king("rig_4", { mood: "angry", gesture: "point" });
    if (m.on) {
      // Down in the paper somebody has an idea
      this.shot([1.0, 1.0, 1.05], [2.4, 0.62, 2.75], 40, { blur: 0.4 });
      m.actor.lookAt(null);
      m.actor.yaw = 3.85;
      h.lookAt(() => m.actor);
      m.actor.hopStretch?.(0.8);
      yield* g.say("rig_5", { mood: "sly", actor: m.actor });
      h.feel("joy");
      h.gesture("laugh");
      yield beat(g, 0.7);
    }
    g.sched.run(g.say("rig_goal", { far: true, mute: true }));
    yield beat(g, 1.4);
    this.guards.forEach((b) => this.pranks.watch(b));
  }
  /** After the end of the story: Georg plays that he is still the king. */
  *pretend(king, K) {
    const g = this.g;
    this.shot([0.35, 2.45, -0.4], [0.05, 2.45, -3.7], 38, { blur: 0.4 });
    yield* king("rig_g1", { mood: "happy", gesture: "wave" });
    yield* king("rig_g2", { mood: "happy", gesture: "think" });
    // He rubs his face, and everything is as grey as it used to be
    g.audio.sfx("sketch_wipe", { gain: 0.8 });
    this.room.colour = K.colour = 0;
    for (const b of this.guards) b.actor.happy = 0;
    K.feel("angry");
    K.gesture("stamp");
    yield beat(g, 1.3);
  }

  // --- Out with you ------------------------------------------------------------------------------------------------
  *out() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      R = this.room,
      o = R.origin,
      K = this.king.actor,
      hole = R.spot("hole"),
      [A, B] = this.guards;
    this.pranks.stamping = false;
    this.seat();
    p.place(o.x - 0.1, o.z + 1.15, 0, o.y);
    m.mode = "scene";
    m.held = false;
    if (m.on) m.place(o.x + 0.95, o.z + 1.35, 0, o.y, "grey");
    for (const [i, b] of this.guards.entries()) {
      const q = R.spot(i ? "vagtR" : "vagtL");
      b.brain = null;
      b.stop();
      b.place(q.x, q.z, q.yaw, null, "grey");
    }
    K.lookAt(() => h);
    // The needle can go no further, and he goes off like a kettle
    R.anger = 1;
    this.shot([0.2, 2.2, 0.9], [0, 3.05, -3.7], 46);
    const steam = g.audio.sfx("grey_steam", { gain: 0.8 }),
      push = g.sched.run(g.cam.move(this.lens([0.1, 2.35, -1.35], [0, 2.55, -3.7]), this.at(0, 2.55, -3.7), { time: beat(g, 4.4), fov: 40, easing: ease.in }));
    this.pranks.boil = 1;
    g.cam.shake(0.3);
    this.track = (dt) => (K.tilt.z = 0.035 * Math.sin(g.time * 31)) && Math.random() < dt * 5 && g.cam.shake(0.12);
    yield* g.say("rig_ud", { actor: K, mood: "angry", gesture: "stamp" });
    push.cancel();
    steam.stop(0.4);
    this.track = null;
    K.tilt.z = 0;
    K.popHat(1.8);
    // And all the colours he has collected burst out
    this.shot([0.2, 3.0, 8.8], [0.2, 1.5, -0.6], 44);
    g.audio.sfx("color_wave", { gain: 1 });
    g.audio.sting("sting_wave", { duck: 0.4 });
    R.colour = 1;
    if (this.make) {
      K.colour = 1;
      for (const b of this.guards) b.actor.happy = 1;
    }
    R.boxes(1);
    g.cam.shake(0.35);
    for (const q of [[4.4, 2, -4.2], [5.4, 2.4, -1.2], [0, 2.6, -3.6], [-4.4, 2.4, -4.3]]) g.fx.burst(this.at(...q), 26, { y: 0, tile: [TILE.star, TILE.paper, TILE.note], colors: BANDS, size: 0.26, speed: 3.4, life: 1.8, g: 2.4, add: 0.3, spread: 0.8 });
    h.feel("joy");
    h.gesture("cheer");
    m.cheer();
    yield beat(g, 1.5);
    // "Skifter til … pust."
    A.brain = B.brain = null;
    A.go(p.pos.x - 1.5, p.pos.z + 0.4, { speed: 5, near: 0.15, face: 1.6 });
    B.go(p.pos.x + 1.9, p.pos.z - 0.5, { speed: 5, near: 0.15, face: -1.3 });
    yield beat(g, 0.45);
    yield* g.say("rig_pust", { actor: B.actor });
    A.actor.alarm = B.actor.alarm = 1;
    g.audio.sfx("grey_whoosh", { gain: 1 });
    R.windy = 1;
    this.shot([-0.3, 1.6, 6.6], [1.7, 1.95, 0.8], 52);
    h.stopGestures();
    p.aloft = true;
    h.hang = 0.75;
    m.held = true;
    const p0 = p.pos.clone(),
      m0 = m.pos.clone(),
      yaw = p.yaw,
      whirl = (t, off, wide) => {
        // Round and round, over to the pipe and up
        const k = ease.inOut(Math.min(1, t * 1.25)),
          a = off + t * TAU * 2.6,
          r = wide * Math.sin(Math.PI * Math.min(1, t * 0.98)) ** 0.7;
        return v3(lerp(p0.x, hole.x, k) + Math.cos(a) * r, o.y + lerp(0, hole.y - o.y + 0.9, t ** 1.7), lerp(p0.z, hole.z, k) + Math.sin(a) * r);
      };
    let next = 0;
    yield* over(beat(g, 2.1), (t) => {
      p.pos.copy(whirl(t, 0.4, 1.05));
      p.yaw = yaw + t * 14;
      h.tilt.set(0.7 * Math.sin(t * 9), 0, 0.6 * Math.cos(t * 7));
      m.pos.lerpVectors(m0, whirl(Math.min(1, t * 1.06), 3.4, 0.9), smooth(0, 0.2, t));
      m.actor.yaw = -t * 17;
      m.actor.tilt.set(t * 8, 0, 0);
      if (t < next) return;
      next += 0.045;
      this.papers(whirl(Math.random() * t, Math.random() * TAU, 1.3), 4, { speed: 1.6, up: 2.8, lift: 3.4, g: -0.6, life: 1.1, size: 0.2 });
    });
    h.shown = m.actor.shown = false;
    g.audio.sfx("grey_pop", { gain: 0.5, rate: 0.7 });
    g.cam.shake(0.25);
    A.actor.alarm = B.actor.alarm = 0;
    yield beat(g, 0.5);
    this.pranks.boil = 0;
    if (!this.brief || this.make || this.n % 2) yield* this.alone(K);
    yield* g.fade(1, 0.2, "#ffffff");
    yield* this.fly();
  }
  /** Nobody is looking. He takes his chair for a ride. */
  *alone(K) {
    const g = this.g,
      R = this.room,
      o = R.origin,
      { make } = this,
      b = this.king,
      c = R.chair;
    R.windy = 0;
    R.anger = 0.1;
    g.mood.tune = { set: "graa", gains: { graa: 0.4 } };
    Object.assign(c, { x: 0.1, z: 0.35, yaw: 0, tilt: 0 });
    this.crown(!make);
    if (make) K.colour = K.tint = 1;
    K.chair = true;
    b.place(o.x + c.x, o.z + c.z, 0, o.y, "grey");
    K.gesture("sit", { hold: true });
    K.lookAt(null);
    K.feel(make ? "happy" : "neutral");
    this.shot([0.7, 1.75, 4.3], [0.1, 1.15, 0.2], 42, { blur: 0.3 });
    // He looks to the left, he looks to the right …
    yield beat(g, 0.5);
    K.lookAt(() => this.at(-3, 1.6, 2));
    yield beat(g, 0.55);
    K.lookAt(() => this.at(3, 1.6, 2));
    yield beat(g, 0.55);
    K.lookAt(null);
    // … and there he goes
    const roll = g.audio.sfx("grey_chair", { loop: true, gain: 0.35, pos: b.pos });
    let v = 0,
      goal = 6.6;
    this.track = (dt) => {
      v = damp(v, goal, 3, dt);
      K.yaw = c.yaw += v * dt;
    };
    g.audio.sfx("grey_squeak_1", { pos: b.pos });
    K.feel("joy");
    yield beat(g, 1.9);
    goal = 0;
    if (make) yield* g.say("rig_g3", { actor: K, mood: "happy" });
    else {
      const ups = g.sched.run(g.say("rig_ups", { actor: K, mood: "joy" }));
      yield beat(g, 1.3);
      K.feel("surprised"); // … somebody might have heard that
      yield beat(g, 0.4);
      K.feel("proud");
      yield ups;
    }
    roll.stop(0.3);
    this.track = null;
    K.chair = false;
    K.release("sit");
  }
  /** Out of the chimney like a cork, and home in a high curve. */
  *fly() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      cam = g.cam,
      { home } = this,
      top = this.chimney(true),
      sp = g.spaces.island,
      end = v3(home.x, sp.floor(home.x, home.z, 999), home.z),
      dir = v3(home.x - top.x, 0, home.z - top.z).normalize(),
      side = v3(dir.z, 0, -dir.x),
      k = cam.portrait ? 1.5 : 1;
    this.leaveHall();
    g.setSpace("island");
    p.aloft = true;
    h.hang = 0.75;
    h.shown = false;
    p.pos.copy(top);
    p.yaw = Math.atan2(dir.x, dir.z);
    m.held = true;
    m.mode = "scene";
    m.space = "island";
    m.pos.copy(top);
    m.actor.shown = false;
    g.mood.tune = { set: "flight", fade: 0.5 };
    const at = [top.x, top.y + 2.2, top.z];
    cam.cut(cam.back([top.x + dir.x * 5.5 + side.x * 7, top.y + 0.6, top.z + dir.z * 5.5 + side.z * 7], at, 1.35), at, 50);
    yield* g.fade(0, 0.25, "#ffffff");
    // The machine swallows … hiccups …
    cam.shake(0.3);
    g.audio.sfx("grey_whoosh", { gain: 0.6, rate: 1.4 });
    this.papers(top, 10, { up: 2.4, size: 0.3 });
    yield beat(g, 0.45);
    g.audio.sfx("grey_pop", { gain: 1 });
    this.papers(top, 60, { speed: 5, up: 3.2, lift: 3, size: 0.34, life: 2.6 });
    g.fx.burst(top, 40, { y: 0.4, tile: [TILE.star, TILE.spark], colors: BANDS, size: 0.4, speed: 6, up: 3, life: 1.3, add: 0.7 });
    g.fx.puff(top, { color: "#ffffff", n: 12, size: 1.1, speed: 3, up: 2 });
    h.shown = true;
    m.actor.shown = m.on;
    h.feel("joy");
    m.actor.feel("joy");
    const lens = cam.shot,
      look = lens.look.clone(),
      arc = (t) => v3(top.x, top.y + 0.6 + 30 * t - 10 * t * t, top.z).addScaledVector(dir, 46 * t),
      trail = (q) => Math.random() < 0.3 && g.fx.add({ x: q.x, y: q.y + 0.4, z: q.z, vx: -dir.x * 2, vy: -0.4, vz: -dir.z * 2, life: 1.3, size: 0.24, tile: Math.random() < 0.5 ? TILE.paper : TILE.star, color: BANDS[(Math.random() * 6) | 0], add: 0.2, spin: 6, drag: 1 });
    yield* over(beat(g, 1.15), (t) => {
      p.pos.copy(arc(t));
      h.tilt.set(t * (TAU + 1.2), 0, 0);
      m.pos.copy(arc(Math.max(0, t - 0.07))).addScaledVector(side, 0.9 * t);
      m.actor.tilt.set(-t * TAU * 2, 0, 0);
      m.actor.yaw = p.yaw;
      if (cam.shot === lens) lens.look.lerpVectors(look, p.pos, smooth(0, 0.25, t));
      trail(p.pos);
    });
    // … until they are nothing but a twinkle
    h.shown = m.actor.shown = false;
    for (const [size, rot, delay, color] of [[8, 0, 0, "#ffc21a"], [4.6, 0.6, 0.06, "#fff3b8"]]) g.fx.add({ x: p.pos.x, y: p.pos.y + 0.5, z: p.pos.z, life: 0.55, size, rot, delay, grow: 0.25, in: 0.2, out: 0.35, spin: 2.4, tile: TILE.star, color, add: 0.15 });
    g.audio.sfx("stardust_7", { gain: 0.9 });
    yield beat(g, 0.55);
    h.shown = true;
    m.actor.shown = m.on;
    // Like two kites above the sea: first their faces, then the island that lies ahead
    const far = Math.min(300, top.distanceTo(end) * 0.6),
      T = beat(g, this.brief ? 1.6 : 3.4),
      turnAt = this.brief ? 0 : 0.52;
    cam.cut([0, 0, 0], [0, 0, 1], 48);
    let s = cam.shot,
      ahead = true;
    h.lookAt(() => (ahead && cam.shot === s ? s.pos : null));
    m.actor.lookAt(() => (ahead && cam.shot === s ? s.pos : null));
    yield* over(T, (t) => {
      p.pos.set(end.x, lerp(44, 38, t) + Math.sin(t * 7) * 0.6, end.z).addScaledVector(dir, 15 * T * t - far);
      // With their chests up for as long as one sees their faces
      const flatter = smooth(turnAt - 0.02, turnAt + 0.1, t);
      h.tilt.set(lerp(0.72, 1.2, flatter) + 0.08 * Math.sin(t * 13), 0, 0.16 * Math.sin(t * 8));
      m.pos.copy(p.pos).addScaledVector(side, 1.15).add(v3(0, 0.25 + Math.sin(t * 11) * 0.12, 0));
      m.actor.yaw = p.yaw;
      m.actor.tilt.set(lerp(0.45, 1.1, flatter), 0, 0.3 * Math.sin(t * 9));
      if (ahead && t >= turnAt) {
        ahead = false;
        cam.cut([0, 0, 0], [0, 0, 1], 50);
        s = cam.shot;
      }
      if (cam.shot === s)
        if (ahead) {
          s.pos.copy(p.pos).addScaledVector(dir, 3.5 * k).addScaledVector(side, 0.1 * k).setY(p.pos.y - 0.55 * k);
          s.look.copy(p.pos).addScaledVector(side, 0.5).setY(p.pos.y + 0.5);
        } else {
          s.pos.copy(p.pos).addScaledVector(dir, -4.2 * k).addScaledVector(side, -1.3 * k).setY(p.pos.y + 2.1 * k);
          s.look.copy(p.pos).addScaledVector(dir, 5).setY(p.pos.y - 0.1);
        }
      trail(p.pos);
    });
    h.lookAt(null);
    m.actor.lookAt(null);
    // Home. Muffin first, then the child on top of him
    const f = dirOf(home.yaw),
      eye = end.clone().add(v3(0, 0.9, 0)),
      r = cam.portrait ? 6.4 : 4.9,
      spots = [0.5, -0.5, 0.9, -0.9, 0.1, 1.5, -1.5].flatMap((t, i) => [1.0, 1.9].map((y, n) => [[end.x + Math.sin(home.yaw + t) * r, end.y + y, end.z + Math.cos(home.yaw + t) * r], i * 0.15 + n * 0.2])),
      fall = (t, high) => end.clone().addScaledVector(f, -5 * (1 - t)).setY(end.y + high * (1 - t * t)),
      pop = m.on ? 0.42 : 0;
    cam.cut(cam.best(spots, [eye], [h, m.actor]), [end.x, end.y + 1.15, end.z], 46);
    cam.faces = true;
    p.yaw = home.yaw;
    p.pos.copy(fall(0, 9));
    if (m.on) {
      yield* over(beat(g, 0.45), (t) => {
        m.pos.copy(fall(t, 5));
        m.actor.yaw = home.yaw + 0.3;
        m.actor.tilt.set((1 - t) * 5, 0, 0);
      });
      m.actor.tilt.set(0, 0, 0);
      m.actor.land?.(1.4);
      g.audio.sfx("land_soft_2", { pos: end });
      g.fx.dust(end, 10, "grass", 1.4);
    }
    yield* over(beat(g, 0.45), (t) => {
      p.pos.copy(fall(t, 6)).setY(lerp(end.y + 6, end.y + pop, t * t));
      h.tilt.set(1.1 * (1 - t), 0, 0);
    });
    // Boing
    h.tilt.set(0, 0, 0);
    h.hang = 0;
    m.actor.land?.(1.8);
    g.audio.sfx("bounce_2", { pos: end });
    g.audio.sfx("muffin_chirp_2", { pos: end });
    this.papers(end, 18, { y: 0.6, up: 2.2 });
    const q0 = p.pos.clone(),
      q1 = end.clone().addScaledVector(f, 0.95);
    q1.y = sp.floor(q1.x, q1.z, end.y + 0.8);
    if (Math.abs(q1.y - end.y) > 0.7 || sp.water(q1.x, q1.z) > q1.y) q1.copy(end);
    h.gesture("cheer");
    yield* over(beat(g, 0.55), (t) => {
      p.pos.lerpVectors(q0, q1, t);
      p.pos.y += Math.sin(Math.PI * t) * 1.1;
    });
    h.land(1);
    g.audio.sfx("land_soft_1", { pos: q1 });
    p.aloft = false;
    p.place(q1.x, q1.z, home.yaw);
    this.landed = { x: q1.x, z: q1.z, yaw: home.yaw };
    m.held = false;
    if (m.on) m.place(end.x, end.z, home.yaw + 0.2, null, "island");
    h.feel("joy");
    if (m.on) {
      m.hop(4);
      yield* g.say("rig_juhu", { mood: "joy", actor: m.actor });
    } else yield beat(g, 0.6);
  }
  leaveHall() {
    for (const b of [this.king, ...this.guards]) {
      b.stop();
      b.brain = null;
      b.held = false;
      b.space = "none";
      b.actor.shown = false;
      b.actor.lookAt(null);
      b.actor.tilt.set(0, 0, 0);
      b.actor.alarm = b.actor.dizzy = 0;
    }
    this.crowned = false;
    this.track = null;
    this.room.windy = 0;
  }
  /** Everything as it was, however the journey has ended. */
  restore() {
    const g = this.g,
      p = g.player,
      h = g.hero,
      m = g.muffin,
      at = this.landed ?? this.home;
    this.pranks.clear();
    this.chimney();
    this.leaveHall();
    this.dismiss();
    h.hang = 0;
    h.tilt.set(0, 0, 0);
    h.shown = true;
    h.hand("L", null).hand("R", null);
    p.aloft = false;
    if (g.space.id !== "island") g.setSpace("island");
    if (!this.landed || flat(p.pos, at) > 1) p.place(at.x, at.z, at.yaw);
    p.lastSafe?.copy(p.pos);
    m.held = false;
    m.up = 0;
    m.from = null;
    m.actor.tilt.set(0, 0, 0);
    m.actor.scaleNow = m.size;
    m.actor.shown = m.on;
    m.mode = "follow";
    if (m.on && (m.space !== "island" || flat(m.pos, p.pos) > 6)) m.beside();
    g.cam.behind(p.yaw);
    g.mood.tune = null;
    g.noDrones = false;
    for (const d of g.drones.list) d.calmFor = Math.max(d.calmFor, 25);
    this.rest = g.time + REST;
    g.engine.post.u.uFade.value = 0;
  }
}
