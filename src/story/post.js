// The post. A gull with a red cap comes over the sea with it, and the flag on the letterbox goes up. Whoever opens the box is
// seen from inside it; the letter is taken home to Mormor, and she reads it aloud in the good chair, with everything that
// happens to be in the envelope. Parcels are for the child to open.
import { CARD, nextPiece, pieceOf } from "../content/mail.js";
import { Letter, W, H } from "../game/letters.js";
import { Parcel } from "../game/parcel.js";
import { flyTo, wing } from "../game/gulls.js";
import { paintGeo, mergeToys, toyMaterial } from "../game/brush.js";
import { drawing } from "../game/crayon.js";
import { sheetMaterial } from "../render/sheet.js";
import { QUIET, strokes } from "./care.js";
import { present } from "./unwrap.js";
import { beat, clamp, ease, flat, lerp, meet, over, pick, smooth, v3, want, yawTo, TAU, THREE, TILE } from "./kit.js";

const FIRST = 26, // seconds before the first one, and between the others
  GAP = [150, 230],
  FLOOR = 0.77, // in the box
  GOLD = ["#ffe27a", "#ffffff", "#ffc52e"],
  FENCE = [[-12, 7.2], [-7, 9.4], [-1.2, 9.6], [1.2, 9.6], [6.5, 9.2], [11.4, 6.2]].map(([x, z]) => ({ x, z })), // round the garden, with the gate in the middle
  UP = v3(0, 1, 0),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  A = v3(),
  B = v3(),
  C = v3();

/** Do the lines a–b and c–d cross each other? */
const side = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x),
  crossed = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

export class Post {
  constructor(story) {
    this.game = story.game;
    this.story = story;
    this.box = story.place.at.mailbox;
    this.left = FIRST;
    this.thing = null; // the letter or the parcel, wherever it is
    this.follow = null; // what moves it every frame
    this.wanted = false; // the child has asked for the way to the box
    this.busy = false;
    this.glint = 0;
  }
  async load() {
    if (!this.box) return;
    const b = await this.game.bring("postgull", { model: "gull", actor: { size: 1.75 }, space: "island", solid: false, radius: 0.2, reach: 140 });
    this.bird = { b, a: b.actor, way: null };
    b.held = b.hidden = true;
    b.actor.shown = false;
    b.always = false;
    b.brain = (_, dt) => this.fly(dt);
    b.place(0, 0, 0, -40, "island");
    this.cap = cap();
    this.game.root.add(this.cap);
    this.game.prop({ update: () => this.dress() });
  }
  /** What lies in the box, and what has been taken out of it. */
  get piece() {
    return pieceOf(this.game.tally("post_box"));
  }
  get held() {
    return pieceOf(this.game.tally("post_hand"));
  }
  /** Mormor is at home, and there is no great adventure going on. */
  get awake() {
    const s = this.story,
      m = s.home.mormor;
    return !!this.box && !!this.up && (s.roaming || this.game.did("after_told")) && !s.locked && m.space === "shop" && !m.hidden;
  }
  /** The button at the side is there while something lies in the box. */
  get waiting() {
    return this.awake && !this.busy && !!this.piece && !this.story.locked && !this.story.hq?.hunt;
  }

  wake() {
    const g = this.game,
      b = this.box,
      home = this.story.home;
    if (!b || this.up) return;
    this.up = true;
    this.yaw = b.root.rotation.y;
    const s = this.at(0, 0, 0.62);
    this.stand = v3(s.x, g.world.ground.heightAt(s.x, s.z), s.z);
    g.act({ space: "island", pos: b.root.position, r: 1.7, h: 1.45, icon: "postkasse", label: "Åbn", when: () => !this.busy && !this.held && this.awake, run: () => this.touch() });
    this.lid = g.actions.at(-1);
    g.act({ space: "shop", pos: home.mormor.pos, r: 1.95, prio: 1, h: 1.35, icon: "brev", label: "Giv", when: () => !!this.held && !this.busy && !g.talking, run: () => this.give() });
    this.gift = g.actions.at(-1);
    g.prop({ update: (dt) => this.update(dt) });
    // A new day has new post
    const d = new Date(),
      day = d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
    if (g.stats.mail && g.stats.mail_day === day) this.left = pick(GAP) * 0.6;
    g.stats.mail_day = day;
    if (this.held) this.make(this.held), this.carry();
    else if (this.piece) this.make(this.piece), this.lay(), (b.mail = 1);
  }
  /** A place as the letterbox sees it: z out through its door. */
  at(x, y, z, out = v3()) {
    const o = this.box.root.position,
      [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return out.set(o.x + c * x + s * z, o.y + y, o.z - s * x + c * z);
  }

  // --- Every frame ---------------------------------------------------------------------------------------------
  update(dt) {
    const g = this.game;
    if (this.thing && !this.thing.gone) this.follow?.(dt);
    this.lid.prio = this.piece ? 0.5 : -0.4;
    this.lid.label = this.piece ? "Åbn" : "Kig";
    if (this.held) this.gift.icon = this.held.icon;
    if (!this.awake) return;
    if (!this.story.roaming) this.calls(); // while the adventures last, the story asks by itself
    if (this.piece || this.held) {
      // Something is waiting: a glint now and then, and a parcel cannot lie still
      if (this.busy || this.held || !g.space.outside || (this.glint -= dt) > 0) return;
      this.glint = 1.1 + Math.random();
      const p = this.at(0.17, 1.0, 0.06, A);
      g.fx.burst(p, 3, { y: 0, tile: [TILE.star, TILE.spark], colors: GOLD, size: 0.12, speed: 0.5, up: 0.5, life: 0.9, add: 1, twinkle: 0.4 });
      if (this.piece.parcel) this.wobble = 1;
      return;
    }
    if (g.cutscene || !this.story.calm() || (this.left -= dt * g.rush) > 0) return;
    const q = nextPiece(g) ?? this.card();
    this.left = pick(GAP) * (0.85 + Math.random() * 0.3);
    if (!q) return;
    const near = g.space.outside && flat(g.player.pos, this.stand) < 46;
    if (near && this.bird && !g.fast) g.sched.run(this.bring(q));
    else {
      this.make(q);
      this.lay();
      this.box.mail = 1;
      this.arrived(q, false);
    }
  }
  /** Postcards for ever after, with pictures that the child has taken. */
  card() {
    const l = this.game.ui.album?.list ?? [];
    return l.length ? CARD : null;
  }
  /** Where to go with it, or where it is: asked by the story when there is nothing more important. */
  calls() {
    if (this.story.locked || this.story.hq?.hunt) return false; // the story has the word, or the monster catchers
    const g = this.game,
      home = this.story.home,
      here = g.space.id,
      hand = this.held,
      q = hand ?? (this.wanted || (g.fast && this.piece?.n < 3) ? this.piece : null);
    if (!q || !this.awake || this.busy) {
      if (g.goal?.post && !g.cutscene) this.story.resume();
      return false;
    }
    const key = `${q.id} ${hand ? "hand" : "box"} ${here}`;
    if (g.cutscene || (g.goal?.post === key && g.want)) return true;
    const at = hand ? (here === "shop" ? home.shop.spot("mormorTalk") : home.way("shop")) : here === "island" ? this.stand : home.way("island");
    g.goalLine = null;
    g.setGoal({ icon: hand ? q.icon : "postkasse", x: at.x, z: at.z, space: here, post: key, text: hand ? "Mormor" : "Postkassen" });
    want(g, { pos: at, press: "act", r: here === "island" && hand ? 1.6 : 1.1, space: here });
    return true;
  }

  // --- The letter and the parcel ----------------------------------------------------------------------------------
  make(q) {
    const g = this.game;
    this.drop();
    if (q.parcel) this.thing = new Parcel(g, { size: 0.86, wrap: q.parcel });
    else {
      this.thing = new Letter(g, q);
      // The drawing takes a moment: do it now, while nobody is waiting for it
      if (q === CARD) this.photo();
    }
    this.thing.piece = q;
    return this.thing;
  }
  drop() {
    this.follow = null;
    this.thing?.remove();
    this.thing = null;
  }
  /** One of the child's own photographs, as large as the card. */
  photo() {
    const l = this.game.ui.album.list,
      p = l[(this.game.stats.cards = (this.game.stats.cards ?? 0) + 1) % l.length],
      img = new Image(),
      t = (this.thing.o.picture = drawing(1024, 768, (k) => k.heart(930, 700, 34, "#e8405a", 0.2), { paper: "#fffdf6", wax: 0.3 })),
      c = t.image.getContext("2d");
    this.thing.o = { ...this.thing.o, picture: t };
    if (!p) return;
    img.onload = () => {
      const k = Math.max(960 / img.width, 704 / img.height),
        [w, h] = [960 / k, 704 / k];
      c.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 32, 32, 960, 704);
      t.needsUpdate = true;
    };
    img.src = p.url;
  }
  /** Down in the box, with the sticker up and its far edge against the door. */
  lay() {
    const t = this.thing,
      r = t.root,
      tilt = 0.36;
    if (t.piece.parcel) {
      const p = this.at(0, FLOOR + 0.01, 0.0);
      t.at(p.x, p.y, p.z, this.yaw);
      r.scale.setScalar(0.52);
      this.follow = (dt) => this.shiver(dt);
      return;
    }
    this.follow = null;
    M.makeBasis(this.at(-1, 0, 0, A).sub(this.at(0, 0, 0, C)), this.at(0, Math.sin(tilt), Math.cos(tilt), B).sub(C), v3(0, 0, 0).crossVectors(A, B));
    r.quaternion.setFromRotationMatrix(M);
    this.at(0.01, FLOOR + 0.006 + 0.095 * Math.sin(tilt), 0.055, r.position);
    r.scale.setScalar(1);
  }
  /** Something too big in something too small. */
  shiver(dt) {
    const b = this.box,
      k = (this.wobble = Math.max(0, (this.wobble ?? 0) - dt * 1.4)),
      w = Math.sin(this.game.time * 34) * 0.05 * k;
    if (Math.abs(w - (this.w0 ?? 0)) < 1e-4) return;
    this.w0 = w;
    b.root.rotation.z = w;
    b.root.scale.set(1 + 0.06 * k, 1 - 0.04 * k, 1 + 0.06 * k);
    b.dirty();
  }
  still() {
    const b = this.box;
    b.root.rotation.z = this.w0 = this.wobble = 0;
    b.root.scale.setScalar(1);
    b.dirty();
  }
  /** On the way home: a letter in the hand, a parcel in both arms. */
  carry() {
    const g = this.game,
      h = g.hero,
      t = this.thing,
      r = t.root,
      own = () => h.shown && !g.player.bush && (!g.cutscene || this.busy);
    if (t.piece.parcel) {
      const s = t.size;
      r.scale.setScalar(s);
      const side = (k) => (own() ? () => v3(0.2 * k, 0.13, 0).applyMatrix4(r.matrixWorld) : null);
      let was = null;
      this.follow = () => {
        const on = own();
        r.visible = on;
        if (on !== was) h.hand("L", side(1)).hand("R", side(-1)), (was = on);
        r.position.set(0, -0.2, 0.2 + 0.15 * s).applyMatrix4(h.j.chest.matrixWorld);
        r.rotation.set(0, h.yaw, 0);
        r.updateMatrixWorld(true);
      };
      return;
    }
    // High up in the air with it while it is new, when running, and when somebody is to have it; else down along the side
    const up = { k: 0, t: 0, on: false },
      inside = () => !g.space.outside && g.space.id === "shop",
      hand = v3(0, 0, 0);
    this.follow = (dt) => {
      const on = (r.visible = own()),
        near = inside() || (g.space.outside && flat(h.pos, this.story.home.outDoor) < 9);
      up.t += dt;
      up.k += ((on && !g.player.swimming && (near || up.t < 9 || g.player.speed > 1.8) ? 1 : 0) - up.k) * (1 - Math.exp(-7 * dt));
      const high = up.k > 0.02 && on;
      if (high !== up.on) h.hand("L", high ? () => hand : null), (up.on = high);
      h.j.handL.updateWorldMatrix(true, false);
      const a = Math.sin(g.time * 7) * 0.09 * up.k,
        w = h.yaw,
        low = A.set(0.17, -0.1, 0.06).applyMatrix4(h.j.hips.matrixWorld);
      hand.set(0.2 + a * 0.6, 1.13, 0.06).applyAxisAngle(UP, w).add(h.pos).lerp(low, 1 - ease.inOut(clamp(up.k)));
      // It hangs from the hand, or stands in it
      B.set(0, 0, 0).applyMatrix4(h.j.handL.matrixWorld);
      r.rotation.set(lerp(-0.35, 0, up.k), w + Math.PI + lerp(-1.25, 0.25, up.k), a * 1.6 + lerp(0.5, 0, up.k), "YXZ");
      r.position.set(lerp(-0.02, 0.03, up.k), lerp(-0.075, 0.1, up.k), 0).applyEuler(r.rotation).add(B);
      r.scale.setScalar(1);
    };
  }

  // --- The gull ------------------------------------------------------------------------------------------------------
  fly(dt) {
    const o = this.bird;
    if (o.way) return wing(o, dt);
    if (o.hover) o.a.fly = 1;
  }
  /** The cap sits where the head is. */
  dress() {
    const { b, a } = this.bird,
      on = !b.hidden && a.shown;
    this.cap.visible = on;
    if (!on) return;
    M.makeRotationX(-0.12).setPosition(0, 0.055, 0.025).premultiply(a.j.head.matrixWorld);
    M.decompose(this.cap.position, this.cap.quaternion, this.cap.scale);
  }
  beak(z = 0.2, y = -0.05, out = A) {
    return out.set(0, y, z).applyMatrix4(this.bird.a.j.head.matrixWorld);
  }
  *bring(q) {
    const g = this.game,
      o = this.bird,
      { b, a } = o,
      box = this.box,
      t = this.make(q),
      r = t.root,
      big = !!q.parcel,
      cry = () => (a.cry?.(), g.audio.sfx(["gull_1", "gull_2", "gull_3"], { pos: b.pos, gain: 0.55, reach: 60, vary: 0.08 })),
      from = this.at(20, 15, 34),
      hover = this.at(0, big ? 1.62 : 1.14, big ? 0.3 : 0.72);
    let there = false,
      done = false;
    this.busy = true;
    try {
      b.hidden = false;
      b.wasNear = null;
      b.pos.copy(from);
      a.yaw = yawTo(from, hover);
      a.fresh = true;
      // A letter in the beak, a parcel under the belly
      this.follow = () => {
        r.visible = a.shown;
        if (big) r.position.set(b.pos.x, b.pos.y - 0.2, b.pos.z), r.rotation.set(0, a.yaw, 0.08 * Math.sin(g.time * 9)), r.scale.setScalar(0.62);
        else r.position.copy(this.beak(0.22, -0.1)), r.rotation.set(0.25, a.yaw + Math.PI / 2, 0.12 * Math.sin(g.time * 11)), r.scale.setScalar(0.9);
      };
      flyTo(g, o, hover, { time: big ? 6 : 4.6, up: 3, side: 4, then: () => ((there = true), (o.hover = true)) });
      cry();
      let c = 1.6;
      yield (dt) => {
        if ((c -= dt) < 0) cry(), (c = 2.2);
        return there || !g.space.outside || !!g.cutscene;
      };
      if (!there) return;
      a.yaw = this.yaw + Math.PI;
      a.face(a.yaw);
      box.open = 1;
      g.audio.sfx("mail_open", { pos: box.root.position });
      yield 0.4;
      const p = r.position.clone(),
        u = r.quaternion.clone(),
        n = r.scale.x;
      this.follow = null;
      this.lay();
      const still = this.follow,
        end = r.position.clone(),
        w = r.quaternion.clone(),
        m = r.scale.x;
      this.follow = null;
      yield* over(big ? 0.75 : 0.45, (k) => {
        const e = ease.inOut(k);
        r.position.lerpVectors(p, end, e);
        r.position.y += Math.sin(k * Math.PI) * 0.12;
        r.quaternion.slerpQuaternions(u, w, e);
        r.scale.setScalar(lerp(n, m, e));
      });
      this.follow = still;
      if (big) (this.wobble = 1.3), g.audio.sfx("mail_plop", { pos: box.root.position, gain: 0.8 });
      box.open = 0;
      yield 0.16;
      g.audio.sfx("mail_close", { pos: box.root.position });
      yield 0.3;
      done = true;
    } finally {
      if (!done) this.lay(), (box.open = 0);
      o.hover = false;
      this.busy = false;
      box.mail = 1;
      this.arrived(q, done);
      if (done) cry(), flyTo(g, o, this.at(-34, 17, -8), { time: 5.5, up: 2, side: -5, then: () => ((b.hidden = true), (a.shown = false)) });
      else (o.way = null), (b.hidden = true), (a.shown = false);
    }
  }
  /** The flag is up. Somebody has seen it. */
  arrived(q, seen) {
    const g = this.game,
      n = g.stats.mails ?? 0;
    g.stats.mails = n + 1;
    g.mark("post_box", q.n);
    this.wanted = false;
    this.glint = 0;
    g.audio.sfx("mail_flag", seen || (g.space.outside && flat(g.player.pos, this.stand) < 40) ? { pos: this.box.root.position, gain: 1 } : { gain: 0.5 });
    if (seen) {
      g.fx.burst(this.at(0.2, 1.05, 0.05), 14, { y: 0, tile: [TILE.star, TILE.spark], colors: GOLD, size: 0.14, speed: 1.4, life: 0.8, add: 1 });
      if (g.muffin.on) g.muffin.hop(3), g.tell("post_1", { prio: 1, mood: "joy" });
      if (!n) g.tell("post_3", { prio: 1, mood: "happy" });
    } else if (!n || g.space.id === "shop") g.tell("post_2", { prio: 1, mood: "happy" });
    else if (g.muffin.on) g.tell("post_1", { mood: "joy" });
  }

  // --- To the box ----------------------------------------------------------------------------------------------------
  /** The picture of the letterbox has been pressed. Close by the hero runs there; from far away the crumbs show the way. */
  call() {
    const g = this.game,
      p = g.player;
    if (!this.waiting || g.cutscene || !p.free) return;
    g.audio.sfx("ui_tap");
    const way = g.space.outside && !p.swimming ? this.way() : null;
    if (way) return void g.sched.run(this.run(way));
    this.wanted = true;
    g.audio.sfx("ui_star", { gain: 0.6 });
    this.calls();
  }
  /** The road to the box, if it is not a long one. Through the garden fence it goes by way of the gate. */
  way() {
    const g = this.game,
      p = g.player.pos,
      s = this.stand,
      gate = this.story.gate?.at,
      road = (a, b) => g.nav.path(a.x, a.z, b.x, b.z)?.map(([x, z]) => ({ x, z })) ?? [a, b],
      over = (l) => l.some((b, i) => i && FENCE.some((d, k) => k && crossed(l[i - 1], b, FENCE[k - 1], d)));
    if (flat(p, s) > 30) return null;
    let l = flat(p, s) < 3 ? [p, s] : road(p, s);
    if (gate && over(l)) l = [...road(p, { x: gate.x, z: gate.z + 1.1 }).slice(0, -1), { x: gate.x, z: gate.z + 1.1, gate: true }, { x: gate.x + 0.08, z: gate.z - 1.25 }, s];
    return l.reduce((d, c, i) => (i ? d + flat(c, l[i - 1]) : 0), 0) < 42 ? [...l.slice(1, -1), s] : null;
  }
  *run(way) {
    const g = this.game,
      p = g.player,
      gate = this.story.gate,
      turned = () => Math.hypot(g.input.move.x, g.input.move.y) > 0.4 || g.input.pressed.has("jump") || !!g.cutscene;
    if (p.bush) p.setBush(false);
    this.busy = true;
    try {
      yield 0.12;
      for (const s of way) {
        const a = p.walkTo(s.x, s.z, { speed: 4.7, near: s === this.stand || s.gate ? 0.2 : 0.4 }),
          was = p.pos.clone();
        let t = 0,
          stuck = false;
        yield (dt) => {
          if ((t += dt) > 0.8) (stuck = flat(was, p.pos) < 0.25), was.copy(p.pos), (t = 0);
          return a.done || p.auto !== a || stuck || turned();
        };
        if (turned() || stuck) {
          if (p.auto === a) p.auto = null;
          if (stuck) (this.wanted = true), this.calls(); // then the crumbs must do it
          return; // or she would rather go somewhere else
        }
        if (s.gate && !gate.open) yield* gate.touch(-1);
      }
    } finally {
      this.busy = false;
    }
    if (this.piece && p.free) yield* this.touch();
  }
  *touch() {
    const q = this.piece;
    if (!q) return yield* this.empty();
    this.busy = true;
    this.wanted = false;
    try {
      yield* this.game.scene(q.parcel ? this.pull(q) : this.open(q), { frame: false });
    } finally {
      const g = this.game,
        b = this.box;
      delete g.state.done.post_box;
      g.mark("post_hand", q.n);
      this.still();
      b.mail = b.open = 0;
      g.hero.stoop = 0;
      g.hero.hand("L", null).hand("R", null);
      g.hero.feel("happy");
      g.muffin.mode = "follow";
      this.busy = false;
      this.carry();
    }
    const g = this.game;
    g.player.yaw = yawTo(g.player.pos, this.story.home.outDoor);
    g.cam.behind(this.yaw + Math.PI - 0.65, 0.24); // over the garden path: there is most room for the lens
  }
  /** Nothing in there but echo. */
  *empty() {
    const g = this.game,
      b = this.box,
      h = g.hero;
    this.busy = true;
    try {
      g.player.yaw = yawTo(g.player.pos, b.root.position);
      b.open = 1;
      g.audio.sfx("mail_open", { pos: b.root.position });
      yield 0.5;
      h.gesture("shrug");
      g.tell("post_9", { prio: 1 });
      yield 1.1;
      b.open = 0;
      yield 0.2;
      g.audio.sfx("mail_close", { pos: b.root.position });
    } finally {
      b.open = 0;
      this.busy = false;
    }
  }
  /** Seen from inside: it is dark, then the door falls open, and there is a face. */
  *open(q) {
    const g = this.game,
      b = this.box,
      h = g.hero,
      m = g.muffin,
      r = this.thing.root,
      post = g.engine.post,
      tall = g.cam.portrait,
      s = this.stand,
      f = this.at(0.42, 0, 1.3),
      eye = this.at(0.012, 1.02, tall ? -0.16 : -0.14),
      see = this.at(0, tall ? 0.87 : 0.85, 0.42);
    this.lay();
    this.thing.write();
    g.player.place(s.x, s.z, this.yaw + Math.PI);
    m.mode = "scene";
    m.place(f.x, f.z, yawTo(f, this.at(0, 0, 0)));
    b.openNow = 0;
    g.cam.cut(eye, see, tall ? 84 : 72);
    g.cam.nearest = 0.02;
    g.button = QUIET;
    post.dim = 0.06;
    try {
      h.lookAt(() => r.position);
      g.audio.sfx("knock", { gain: 0.4, rate: 1.3 });
      yield beat(g, 0.6);
      b.open = 1;
      g.audio.sfx("mail_open", { gain: 0.9 });
      g.sched.run(over(beat(g, 0.5), (k) => (post.dim = lerp(0.06, 1, ease.inOut(k)))));
      h.feel("surprised");
      h.stoop = 0.16;
      yield beat(g, 0.55);
      g.audio.sting("sting_nisse", { duck: 0.3 });
      h.feel("joy");
      m.hop(3.4);
      if ((g.stats.mail ?? 0) === 1) g.sched.run(g.say("post_4", { mood: "happy" }));
      yield* strokes(g, { n: 1, icon: q.icon, label: "Tag", nudge: 7, back: false, stroke: () => m.hop(3) });
      // In comes a hand
      const end = this.at(0.02, 1.0, 0.44),
        from = r.position.clone(),
        u = r.quaternion.clone(),
        w = Q.setFromAxisAngle(UP, this.yaw + Math.PI).clone();
      let hold = 0;
      h.hand("R", () => v3(-0.07, 0.085, 0.004).applyMatrix4(r.matrixWorld));
      h.stoop = 0.34;
      yield beat(g, 0.36);
      g.audio.sfx("ui_page_1", { gain: 0.8 });
      this.follow = () => {
        const e = ease.inOut(clamp(hold));
        r.position.lerpVectors(from, end, e);
        r.position.y += Math.sin(clamp(hold) * Math.PI) * 0.06;
        r.quaternion.slerpQuaternions(u, w, e);
        r.updateMatrixWorld(true);
      };
      yield* over(beat(g, 0.5), (k) => (hold = k));
      h.stoop = 0;
      // Look what I have got! The side with the address and the stamp is for the lens
      const me = this.at(0, 0, 0.72),
        c = this.at(tall ? -1.5 : -1.3, 1.0, tall ? 2.7 : 2.0),
        f2 = this.at(0.66, 0, 1.02),
        by = (k) => () => v3(-0.115 * k, -0.055, 0).applyMatrix4(r.matrixWorld);
      g.player.place(me.x, me.z, yawTo(me, c));
      h.fresh = true;
      m.place(f2.x, f2.z, yawTo(f2, c));
      this.follow = (dt) => {
        hold += dt;
        const e = ease.outBack(clamp((hold - 1) / 0.35));
        r.position.copy(v3(0, lerp(-0.16, 0.03, e), 0.25).applyMatrix4(h.j.chest.matrixWorld));
        r.rotation.set(0.2, h.yaw + Math.PI, 0.05 * Math.sin(g.time * 5), "YXZ");
        r.scale.setScalar(1.12);
        r.updateMatrixWorld(true);
      };
      h.hand("L", by(1)).hand("R", by(-1));
      const v = g.cam.fit([c.x, c.y, c.z], [[me.x, me.y + 0.16, me.z, 0.3], [me.x, me.y + 1.22, me.z, 0.36], [f2.x, f2.y + 0.42, f2.z, 0.3], [...this.at(0, 1.08, 0).toArray(), 0.12]]);
      g.cam.cut(c, v.look, v.fov);
      g.cam.faces = true;
      h.lookAt(() => c);
      h.hopStretch(0.8);
      m.cheer();
      g.audio.sfx("ui_star");
      yield beat(g, 0.2);
      g.fx.burst(r.position, 22, { y: 0, tile: [TILE.star, TILE.spark], colors: [...GOLD, q.paper], size: 0.13, speed: 2, life: 0.9, add: 1 });
      b.mail = 0;
      yield beat(g, 0.4);
      b.open = 0;
      yield beat(g, 0.16);
      g.audio.sfx("mail_close", { pos: b.root.position, gain: 0.8 });
      yield beat(g, 0.9);
    } finally {
      post.dim = 1;
      g.button = null;
      h.lookAt(null);
    }
  }
  /** The parcel does not want to come out. Pull! */
  *pull(q) {
    const g = this.game,
      b = this.box,
      h = g.hero,
      m = g.muffin,
      t = this.thing,
      r = t.root,
      tall = g.cam.portrait,
      s = this.at(0, 0, 0.68),
      f = this.at(0.64, 0, 0.2),
      f2 = this.at(0.76, 0, 1.55),
      shot = (e, pts) => {
        const c = this.at(...e),
          v = g.cam.fit([c.x, c.y, c.z], pts.map(([x, y, z, w]) => [...this.at(x, y, z).toArray(), w]));
        g.cam.cut(c, v.look, Math.max(v.fov, 26));
        return c;
      };
    this.lay();
    g.player.place(s.x, s.z, this.yaw + Math.PI);
    m.mode = "scene";
    m.place(f.x, f.z, yawTo(f, this.at(0, 0, 0.2)));
    shot([-2.1, 0.95, tall ? 0.6 : 0.42], [[0, 1.16, 0, 0.24], [0, 0.4, 0, 0.2], [0, 1.2, 0.8, 0.3], [0, 0.12, 0.8, 0.2]]);
    g.button = QUIET;
    let out = 0,
      now = 0,
      jerk = 0;
    // The box leans after it, and lets go of a little more each time
    this.follow = (dt) => {
      now += (out - now) * (1 - Math.exp(-14 * dt));
      jerk = Math.max(0, jerk - dt * 3.2);
      const w = Math.sin(g.time * 30) * 0.03 * jerk,
        z = 0.03 + 0.19 * now + 0.05 * Math.sin(jerk * Math.PI),
        p = this.at(0, FLOOR + 0.01, z, A);
      r.position.copy(p);
      r.rotation.set(0, this.yaw, w);
      r.scale.setScalar(0.5 + 0.06 * now);
      b.root.rotation.set(0.09 * Math.sin(jerk * Math.PI), this.yaw, w);
      b.root.scale.set(1 + 0.07 * now + 0.05 * jerk, 1 + 0.05 * now, 1 + 0.1 * Math.sin(jerk * Math.PI));
      b.dirty();
      r.updateMatrixWorld(true);
    };
    try {
      h.lookAt(() => r.position);
      yield beat(g, 0.35);
      b.open = 1;
      g.audio.sfx("mail_open", { pos: s });
      h.feel("surprised");
      m.hop(2.4);
      yield beat(g, 0.55);
      const side = (k) => () => v3(0.17 * k, 0.16, 0.16).applyMatrix4(r.matrixWorld);
      h.hand("L", side(-1)).hand("R", side(1));
      h.stoop = 0.12;
      yield* strokes(g, {
        n: 3, icon: q.icon, label: "Træk", gap: 0.5, nudge: 5, back: false,
        stroke: (i) => {
          out = (i + 1) * 0.5;
          jerk = 1;
          h.stoop = -0.16;
          h.feel(i ? "angry" : "surprised");
          h.hopStretch(-0.5);
          g.audio.sfx("bubble_wobble", { pos: s, gain: 0.7, rate: 0.85 + i * 0.16 });
          g.audio.sfx(["door_creak"], { pos: s, gain: 0.3, rate: 1.5 + i * 0.2 });
          m.hop(2 + i);
          g.sched.run((function* () { yield 0.3; h.stoop = 0.12; })()); // prettier-ignore
        },
      }); // prettier-ignore
      yield beat(g, 0.34);
      // Plop! It is out, and it is as big as she is
      h.hand("L", null).hand("R", null);
      h.stoop = 0;
      this.still();
      b.root.rotation.set(0, this.yaw, 0);
      this.wobble = 1.4;
      const from = r.position.clone(),
        end = this.at(0, 0, 1.66);
      this.follow = (dt) => this.shiver(dt);
      g.audio.sfx("mail_plop", { pos: s });
      g.cam.shake(0.12);
      g.fx.burst(from, 34, { y: 0.1, tile: [TILE.star, TILE.spark, TILE.paper], colors: [...GOLD, t.wrap.paper], size: 0.17, speed: 3, life: 0.9, add: 0.6 });
      h.feel("surprised");
      h.gesture("gasp");
      b.mail = 0;
      const p0 = g.player.pos.clone(),
        back = this.at(0, 0, 1.3);
      back.y = g.world.ground.heightAt(back.x, back.z);
      end.y = g.world.ground.heightAt(end.x, end.z);
      shot([-2.5, 1.05, tall ? 1.3 : 0.9], [[0, 1.9, 0.9, 0.2], [0, 0.1, 1.3, 0.4], [0, 1.1, -0.05, 0.2]]);
      yield* over(beat(g, 0.7), (k) => {
        g.player.pos.lerpVectors(p0, back, ease.out(k)).setY(lerp(p0.y, back.y, k) + Math.sin(k * Math.PI) * 0.16);
        r.position.lerpVectors(from, v3(0, 0.42, 0.36).applyMatrix4(h.j.root?.matrixWorld ?? h.j.hips.matrixWorld), ease.inOut(k));
        r.position.y += Math.sin(k * Math.PI) * 0.55;
        r.rotation.set(k * TAU, this.yaw + k * Math.PI, 0);
        r.scale.setScalar(lerp(0.6, t.size, ease.out(k)));
      });
      h.stopGestures();
      h.land(1);
      g.audio.sfx("land_soft_2", { gain: 0.7 });
      this.carry();
      h.feel("joy");
      b.open = 0;
      const c = shot([-1.5, 1.05, tall ? 3.4 : 2.7], [[0, 1.24, 1.3, 0.4], [0, 0.06, 1.3, 0.4], [0, 1.1, 0, 0.2], [0.76, 0.6, 1.55, 0.2]]);
      g.player.yaw = yawTo(back, c);
      h.lookAt(() => c);
      m.place(f2.x, f2.z, yawTo(f2, c));
      m.cheer();
      yield beat(g, 0.2);
      g.audio.sfx("mail_close", { pos: s, gain: 0.8 });
      yield* g.say("post_5", { mood: "surprised" });
      yield beat(g, 0.4);
    } finally {
      g.button = null;
      h.lookAt(null);
      b.root.rotation.set(0, this.yaw, 0);
      this.still();
    }
  }

  // --- To Mormor -------------------------------------------------------------------------------------------------------
  *give() {
    const g = this.game,
      q = this.held,
      mm = this.story.home.mormor.actor;
    if (!q) return;
    this.busy = true;
    g.hero.hand("L", null);
    try {
      yield* g.scene(q.parcel ? this.unwrap(q) : new Reading(this, q).run());
    } finally {
      delete g.state.done.post_hand;
      g.stats.mail = (g.stats.mail ?? 0) + 1;
      g.mark(`mail_${q.id}`);
      this.drop();
      mm.hand("L", null).hand("R", null);
      mm.lookAt(null);
      mm.stopGestures?.();
      mm.knitting = 1;
      mm.feel("neutral");
      g.hero.hand("L", null).hand("R", null);
      g.hero.stoop = 0;
      g.hero.feel("happy");
      g.muffin.mode = "follow";
      g.button = null;
      this.busy = false;
      this.left = Math.max(this.left, GAP[0]);
      if (g.goal?.post) this.story.resume();
    }
  }
  /** "And it is for you!" Down on the floor with it, in front of the stove. */
  *unwrap(q) {
    const g = this.game,
      home = this.story.home,
      o = home.shop.origin,
      t = this.thing,
      m = home.mormor.actor,
      s = home.shop.spot("mormorTalk");
    g.player.place(s.x, s.z, yawTo(s, home.mormor.pos), o.y);
    g.muffin.beside();
    meet(g, m);
    m.knitting = 0;
    g.cam.two(m, g.hero, { side: 1, dist: 1, onto: 0.4 });
    m.feel("joy");
    yield* g.say("post_8", { mood: "joy", gesture: "talk1" });
    this.follow = null;
    g.hero.hand("L", null).hand("R", null);
    t.at(o.x - 1.42, o.y, o.z - 1.02, 0);
    t.root.scale.setScalar(t.size);
    t.root.visible = true;
    t.floor = () => o.y;
    m.lookAt(() => g.hero);
    yield* present(this.story, t, q.id, { words: pick([[1, 3], [2, 3], [2], [3, 4]]) });
    g.player.place(o.x - 1.5, o.z - 0.7, 0.4, o.y);
  }
}

/** A postman's cap: red, with a yellow band and a small shade. */
function cap() {
  const L = (pts, c) => paintGeo(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 20), c),
    shade = new THREE.CircleGeometry(0.066, 18, Math.PI, Math.PI).rotateX(-Math.PI / 2 + 0.22).translate(0, 0.006, 0.026),
    under = shade.clone();
  under.index.array.reverse();
  const m = new THREE.Mesh(
      mergeToys([
        L([[0.052, 0], [0.054, 0.004], [0.055, 0.02], [0.052, 0.022]], "#ffd23c"),
        L([[0.053, 0.02], [0.066, 0.036], [0.064, 0.046], [0.04, 0.056], [0.001, 0.058]], "#e2392e"),
        paintGeo(shade, "#8f1f1a"),
        paintGeo(under, "#5c1512"),
        paintGeo(new THREE.SphereGeometry(0.011, 10, 8).translate(0, 0.034, 0.063), "#ffe27a"),
      ]),
      toyMaterial(),
    );
  m.renderOrder = 30;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

/** Mormor reads a letter aloud. We see it with her eyes, and over its edge the one who listens. */
export class Reading {
  constructor(post, q) {
    const g = (this.game = post.game),
      home = post.story.home;
    Object.assign(this, { post, q, story: post.story, L: post.thing, shop: home.shop, M: home.mormor, m: home.mormor.actor, k: 0, tall: g.cam.portrait, sway: 0 });
    this.yaw = this.M.actor.seatYaw ?? this.M.actor.yaw;
  }
  /** A place as she sees it from her chair: x to her left, z forward. */
  at(x, y, z, out = v3()) {
    const p = this.M.pos,
      [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return out.set(p.x + c * x + s * z, p.y + y, p.z - s * x + c * z);
  }
  get eye() {
    return this.at(0.0, 0.83, 0.2);
  }
  /** In front of her eyes (k 0), or down in her lap, so that one can look over it (k 1). */
  spot(k, out = {}) {
    const d = this.tall ? 0.46 : 0.4,
      w = lerp(-0.5, -1.04, k),
      e = this.eye,
      p = this.at(0, 0.83 + Math.sin(w) * d, 0.2 + Math.cos(w) * d);
    M.lookAt(e, p, UP);
    out.position = p;
    out.quaternion = new THREE.Quaternion().setFromRotationMatrix(M);
    out.scale = this.tall ? 1.02 : 1.3;
    return out;
  }
  /** What she holds. The hands go with it. */
  hold(obj, w, h, y = -0.5) {
    const m = this.m,
      side = (s) => () => v3(s * w * 0.5, y * h * 0.5, 0.004).applyMatrix4(obj.matrixWorld);
    m.hand("L", side(-1)).hand("R", side(1));
    m.lookAt(() => obj.position);
  }
  look(k = 0, seconds = 0) {
    const g = this.game,
      s = this.spot(k),
      e = this.eye,
      n = new THREE.Object3D(),
      pts = [];
    n.position.copy(s.position);
    n.quaternion.copy(s.quaternion);
    n.scale.setScalar(s.scale);
    n.updateMatrixWorld();
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) pts.push([...v3(x * 0.128, (k ? 0.5 * y + 0.5 : y) * 0.098, 0).applyMatrix4(n.matrixWorld).toArray(), 0]);
    if (k) for (const y of [0.7, 1.12]) pts.push([...this.kid(y).toArray(), 0.16]);
    const f = g.cam.fit([e.x, e.y, e.z], pts, 0.03);
    g.cam.cut(e, f.look, clamp(f.need, 30, 84), seconds);
    g.cam.nearest = 0.2; // neither her nose nor her glasses
  }
  /** The one on the red pouf in front of her. */
  kid(y = 0) {
    const o = this.shop.origin;
    return v3(o.x - 3.18, o.y + y, o.z - 0.6);
  }
  /** Down on the pouf with the child, and Muffin beside it. */
  sit() {
    const g = this.game,
      s = this.kid(0.2),
      f = this.at(-0.72, 0, 1.18),
      o = this.shop.origin;
    g.player.place(s.x, s.z, this.yaw + Math.PI, s.y);
    g.hero.gesture("sit", { hold: true });
    g.hero.fresh = true;
    g.hero.lookAt(() => this.eye);
    g.muffin.mode = "scene";
    g.muffin.place(f.x, f.z, yawTo(f, this.M.pos), o.y, "shop");
    g.muffin.actor.lookAt?.(() => this.eye);
  }
  *run() {
    const g = this.game,
      h = g.hero,
      { m, q, L } = this,
      r = L.root,
      s = this.shop.spot("mormorTalk"),
      o = this.shop.origin;
    g.player.place(s.x, s.z, yawTo(s, this.M.pos), o.y);
    g.muffin.beside();
    meet(g, m);
    L.write();
    r.visible = true;
    m.knitting = 0;
    // "A letter!" One hand holds it out, the other takes it
    let give = 0;
    this.post.follow = () => {
      h.j.chest.updateWorldMatrix(true, false);
      const a = v3(-0.1, 0.02, 0.36).applyMatrix4(h.j.chest.matrixWorld),
        b = this.at(-0.05, 0.42, 0.36),
        e = ease.inOut(clamp(give));
      r.position.lerpVectors(a, b, e);
      r.position.y += Math.sin(e * Math.PI) * 0.05;
      r.rotation.set(-0.35, this.yaw + 0.25, 0.1 * Math.sin(g.time * 3));
      r.scale.setScalar(1);
      r.updateMatrixWorld(true);
    };
    h.hand("R", () => v3(-0.1, -0.03, 0).applyMatrix4(r.matrixWorld));
    g.cam.two(m, h, { side: 1, dist: 0.95, onto: 0.42 });
    h.feel("joy");
    m.lookAt(() => r.position);
    const said = g.sched.run(g.say((g.stats.mail ?? 0) % 2 ? "post_7" : "post_6", { mood: "joy" }));
    yield beat(g, 0.9);
    m.hand("R", () => v3(0.11, -0.02, 0).applyMatrix4(r.matrixWorld));
    yield beat(g, 0.35);
    yield* over(beat(g, 0.55), (k) => (give = k));
    h.hand("R", null);
    yield said;
    // Now with her eyes
    this.sit();
    const inHand = (obj) => (dt) => {
      const p = this.spot((this.kNow = lerp(this.kNow ?? this.k, this.k, 1 - Math.exp(-7 * dt))));
      obj.position.copy(p.position);
      obj.quaternion.copy(p.quaternion);
      return p;
    };
    const env = inHand(r);
    this.post.follow = (dt) => (env(dt), r.scale.setScalar(this.tall ? 0.94 : 1.12), r.updateMatrixWorld(true));
    this.hold(r, W, H, -0.9);
    this.look(0);
    yield* strokes(g, { n: 1, icon: q.icon, label: "Åbn", nudge: 6, back: false, stroke: () => g.audio.sfx("paper_rip_2", { gain: 0.5, rate: 1.5 }) });
    g.button = QUIET;
    m.hand("R", () => v3(0, 0.02, 0.012).applyMatrix4(L.seal.matrixWorld));
    yield beat(g, 0.18);
    g.fx.burst(L.seal.getWorldPosition(v3()), 8, { y: 0, tile: [TILE.star, TILE.spark], colors: GOLD, size: 0.03, speed: 0.4, life: 0.5, add: 1 });
    yield* L.open(beat(g, 0.45));
    this.hold(r, W, H, -0.9);
    g.audio.sfx("ui_page_2", { gain: 0.8 });
    this.post.follow = null;
    const S = L.write();
    yield* L.out(this.spot(0), beat(g, 0.75));
    this.k = this.kNow = 0;
    const paper = inHand(S.mesh);
    this.size = 1;
    this.fall = 0;
    this.post.follow = (dt) => {
      const p = paper(dt);
      this.sway = Math.max(0, this.sway - dt * 0.9);
      S.mesh.scale.setScalar(p.scale * this.size);
      S.pose(0, 0.008 + 0.012 * this.sway * Math.sin(g.time * 23) - 0.075 * this.fall, g.time);
      if (this.fall) S.mesh.position.lerp(this.at(0, 0.8, 0.5, A), this.fall), S.mesh.quaternion.slerp(this.onHer, this.fall);
      S.mesh.updateMatrixWorld(true);
    };
    this.hold(S.mesh, S.w, S.h, -0.92);
    g.button = null;
    yield* this[q.does]();
    for (const [id, mood] of q.then ?? []) yield* this.answer(id, mood);
    yield beat(g, 0.35);
    // Kept for ever
    g.ui.toast({ ic: q.icon, text: q.name, sub: "Mormor gemmer det" });
    g.audio.sfx("stardust_5", { gain: 0.6 });
    g.fx.burst(S.at(0, 0), 16, { y: 0, tile: [TILE.star, TILE.spark], colors: GOLD, size: 0.12, speed: 1.2, life: 0.8, add: 1 });
    S.mesh.visible = false;
    g.player.place(s.x, s.z, yawTo(s, this.M.pos), o.y);
    h.stopGestures();
  }
  /** The letter itself, in the voice of whoever wrote it. */
  say(id = `brev_${this.q.id}`, o = {}) {
    return this.game.say(id, { reach: 0, ...o });
  }
  /** What they say about it, seen from the room. */
  *answer(id, mood = "happy") {
    const g = this.game;
    this.k = 1;
    if (!this.out) {
      this.out = true;
      g.hero.feel("joy");
      g.hero.hopStretch(0.5);
      g.cam.two(this.m, g.hero, { side: 1, dist: 0.95, onto: 0.45 });
    }
    yield* g.say(id, { mood });
  }
  /** Look over the edge of it, at the one who listens. */
  over(mood = "surprised") {
    this.k = 1;
    this.game.hero.feel(mood);
    this.look(1, 0.6);
  }
  /** Something comes out of the paper. */
  spill(n, o) {
    this.game.fx.burst(this.L.sheet.at(0, 0.1, 0.02, v3()), n, { y: 0, spread: 0.12, speed: 0.6, up: 0.5, size: 0.05, life: 1.8, g: 0.6, add: 0, ...o });
  }

  // --- What is in the envelope --------------------------------------------------------------------------------------
  *leaves() {
    const g = this.game,
      said = g.sched.run(this.say());
    yield beat(g, 1.2);
    this.spill(16, { tile: TILE.leaf, colors: ["#7cc653", "#4f9d3a", "#b9e07a"], sway: 1.2, size: 0.06, life: 3, g: 0.5 });
    g.audio.sfx("leaves_2", { gain: 0.6 });
    yield beat(g, 2.6);
    this.over("happy");
    g.audio.sfx(["mos_giggle_1", "mos_giggle_2"], { gain: 0.7 });
    this.sway = 1;
    yield said;
  }
  *gulls() {
    const g = this.game;
    yield beat(g, 0.6);
    g.audio.sfx("gull_2", { gain: 0.4 });
    this.spill(7, { tile: TILE.feather, colors: ["#ffffff", "#e8edf4"], sway: 1.4, size: 0.09, life: 3.4, g: 0.35 });
    const said = g.sched.run(g.say("brev_maager", { mood: "happy" }));
    yield beat(g, 2.6);
    this.over("joy");
    g.audio.sfx("gull_1", { gain: 0.4 });
    yield said;
    this.out = true;
    g.hero.feel("joy");
    g.hero.hopStretch(0.5);
    g.cam.two(this.m, g.hero, { side: 1, dist: 0.95, onto: 0.45 });
    this.m.gesture("laugh");
    yield beat(g, 1.3);
  }
  *sun() {
    const g = this.game,
      u = this.L.sheet.mat.uniforms.uBright;
    // So much of it that the paper shines
    g.audio.sfx("color_wave", { gain: 0.5, rate: 1.3 });
    const glow = g.prop({
      update: () => {
        const p = this.L.sheet.at(0.15, 0.05, 0.012, A);
        if (Math.random() < 0.7) g.fx.add({ x: p.x, y: p.y, z: p.z, life: 0.3, size: 0.5 * u.value + 0.05, tile: TILE.soft, color: "#ffd24a", alpha: 0.09 * u.value, add: 1 });
        if (Math.random() < 0.35 * u.value) g.fx.add({ x: p.x + (Math.random() - 0.5) * 0.3, y: p.y + (Math.random() - 0.5) * 0.24, z: p.z + (Math.random() - 0.5) * 0.2, vy: 0.16, life: 1, size: 0.04 + 0.05 * Math.random(), tile: TILE.star, color: "#ffe27a", add: 1, twinkle: 0.4 });
      },
    });
    const said = g.sched.run(this.say());
    try {
      yield* over(beat(g, 1.4), (k) => (u.value = 1.05 * ease.inOut(k)));
      yield beat(g, 1.4);
      this.over("joy");
      this.sway = 0.6;
      yield said;
      yield* this.answer(...this.q.then[0]);
      this.said = true;
    } finally {
      g.props.delete(glow);
      u.value = 0;
    }
    this.q = { ...this.q, then: [] };
  }
  *robot() {
    const g = this.game;
    g.audio.sfx("drone_beep_2", { gain: 0.5 });
    const said = g.sched.run(this.say());
    yield beat(g, 3.2);
    this.spill(9, { tile: TILE.heart, colors: ["#e8405a", "#ff8fa0"], size: 0.06, life: 1.8, g: -0.3 });
    g.audio.sfx("drone_beep_4", { gain: 0.5 });
    this.over("happy");
    yield said;
  }
  *bubble() {
    const g = this.game,
      said = g.sched.run(this.say()),
      p = this.L.sheet.at(-0.5, -0.1, 0.03, v3()),
      nose = this.kid(1.02).lerp(this.eye, 0.14);
    yield beat(g, 1.6);
    g.audio.sfx("bubble_wobble", { gain: 0.6 });
    // It has been in there all the way over the sea, and now it wants to look at the shop
    const T = beat(g, 3.6);
    let t = 0;
    this.over("surprised");
    yield (dt) => {
      const k = clamp((t += dt) / T),
        q = B.lerpVectors(p, nose, ease.inOut(k));
      g.fx.add({ x: q.x + Math.sin(t * 2.1) * 0.03, y: q.y + Math.sin(k * Math.PI) * 0.14, z: q.z, life: 0.05, size: 0.05 + 0.13 * smooth(0, 0.5, k), tile: TILE.bubble, color: "#dff6ff", alpha: 0.9, add: 0.25 });
      return k >= 1;
    };
    g.audio.sfx("bubble_pop_2", { gain: 0.8 });
    g.fx.burst(nose, 9, { y: 0, tile: TILE.drop, colors: ["#bfeaf5", "#ffffff"], size: 0.04, speed: 0.8, life: 0.5 });
    g.hero.hopStretch(0.5);
    g.hero.feel("joy");
    yield said;
  }
  *music() {
    const g = this.game;
    yield* this.say();
    this.over("happy");
    yield beat(g, 0.35);
    // The melody
    const p = this.L.sheet.at(0, 0.5, 0.03, v3());
    this.sway = 1.6;
    g.audio.sfx("prut_6", { gain: 0.9 });
    g.hero.feel("surprised");
    for (let i = 0; i < 9; i++) {
      g.fx.puff(p, { color: i % 2 ? "#c9dc6a" : "#a8c23e", n: 2, size: 0.16 });
      if (i % 3 === 0) g.fx.notes(p, 0.1, 1, "#8a6a1e");
      if (i === 5) g.audio.sfx("prut_3", { gain: 0.8, rate: 1.25 }), (this.sway = 1.2);
      yield beat(g, 0.13);
    }
    g.hero.hopStretch(0.6);
    yield beat(g, 0.4);
  }
  *snow() {
    const g = this.game,
      said = g.sched.run(this.say());
    yield beat(g, 2.6);
    this.over("surprised");
    g.audio.sfx("snow_poof", { gain: 0.6 });
    for (let i = 0; i < 12; i++) {
      this.spill(5, { tile: TILE.flake, colors: ["#ffffff", "#e3f2ff"], size: 0.07, sway: 0.9, life: 4, g: 0.25, up: 0.9, spread: 0.2, speed: 0.7, add: 0.3 });
      yield beat(g, 0.16);
    }
    g.hero.feel("joy");
    yield said;
  }
  *hearts() {
    const g = this.game,
      said = g.sched.run(this.say());
    yield beat(g, 1.4);
    this.spill(8, { tile: TILE.heart, colors: ["#ff6a9f", "#ffb0d0"], size: 0.06, life: 1.8, g: -0.3 });
    this.over("happy");
    g.muffin.hop(3);
    g.muffin.actor.feel("love");
    yield said;
  }
  *dot() {
    const g = this.game,
      said = g.sched.run(this.say());
    yield beat(g, 2.9);
    // It is only one dot. But it is red
    const p = this.L.sheet.at(0, 0.16, 0.01, v3());
    g.audio.sfx("stardust_4", { gain: 0.8 });
    g.fx.burst(p, 12, { y: 0, tile: [TILE.heart, TILE.star], colors: ["#e8322e", "#ff8a7a"], size: 0.05, speed: 0.5, up: 0.5, life: 1.4, g: -0.2, add: 0.3 });
    yield beat(g, 1.6);
    this.over("love");
    yield said;
  }
  *shake() {
    const g = this.game,
      said = g.sched.run(this.say());
    for (let i = 0; i < 3; i++) {
      yield beat(g, 1.2);
      g.cam.shake(0.1 + 0.05 * i);
      this.sway = 1;
      g.audio.sfx("giant_step", { gain: 0.4, rate: 0.9 });
      if (i === 1) this.over("surprised");
      g.fx.dust?.(this.kid(0.02));
    }
    yield said;
  }
  /** Written by somebody as high as a mug. */
  *tiny() {
    const g = this.game;
    this.size = 0.24;
    this.m.hand("L", null).hand("R", () => v3(0.03, -0.235, -0.03).applyMatrix4(this.L.sheet.mesh.matrixWorld)); // on the tips of her fingers
    this.over("happy");
    yield* g.say("brev_nisser_m", { mood: "surprised" });
    g.muffin.hop(3);
    yield* g.say("brev_nisser_2", { mood: "joy" });
    this.k = 0;
    const s = this.spot(0),
      e = v3().lerpVectors(s.position, this.eye, this.tall ? 0.36 : 0.27);
    this.kNow = 0;
    g.cam.cut(e, s.position, this.tall ? 60 : 38);
    g.cam.nearest = 0.02;
    g.audio.sfx("stardust_7", { gain: 0.6 });
    yield* this.say();
    g.hero.hopStretch(0.6);
    this.k = 1;
    g.cam.two(this.m, g.hero, { side: 1, dist: 0.95, onto: 0.45 });
    this.m.gesture("laugh");
    yield beat(g, 1.1);
  }
  /** It says BIG, and it means it: it grows until there is nothing else to see, and then it falls over her. */
  *big() {
    const g = this.game,
      said = g.sched.run(this.say());
    yield beat(g, 1.4);
    for (const [i, s] of [1.25, 1.7, 3.3].entries()) {
      const a = this.size;
      g.audio.sfx("cloth_flap", { gain: 0.9, rate: 0.9 - i * 0.1 });
      g.audio.sfx("giant_step", { gain: 0.35 });
      this.sway = 1.4;
      g.muffin.hop(2.5 + i);
      if (i === 2) {
        // From the other side: a letter with slippers on
        g.hero.feel("surprised");
        g.cam.cut(this.at(1.45, 1.42, this.tall ? 2.6 : 1.95), this.at(0.02, 0.66, 0.36), this.tall ? 48 : 40);
      }
      yield* over(beat(g, 0.42), (k) => (this.size = lerp(a, s, ease.outBack(k))));
      yield beat(g, 0.5);
    }
    yield said;
    this.out = true;
    this.onHer = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, this.yaw + Math.PI, 0, "YXZ"));
    for (const s of [1, -1]) this.m.hand(s > 0 ? "L" : "R", () => this.at(s * 0.56, 0.72 + 0.1 * Math.sin(g.time * 9 + s), 0.06)); // where is the way out?
    g.audio.sfx("cloth_flap", { gain: 0.9, rate: 0.7 });
    yield* over(beat(g, 0.45), (k) => (this.fall = k * k));
    g.hero.hopStretch(0.5);
    g.muffin.hop(3);
    yield* g.say("brev_horn_m", { mood: "surprised" });
    g.hero.feel("joy");
    g.hero.hopStretch(0.5);
    g.muffin.cheer();
    yield beat(g, 1.1);
  }
  /** Some letters are best with wings on. */
  *plane() {
    const g = this.game,
      { x, y, z } = this.shop.origin,
      at = (a, b, c) => v3(x + a, y + b, z + c),
      S = this.L.sheet;
    g.audio.sfx("drone_confused", { gain: 0.25, rate: 0.7 });
    yield* this.say();
    this.over("sad");
    yield beat(g, 0.6);
    yield* this.answer("brev_graa_m", "sly");
    // Fold, fold, fold
    this.sway = 0;
    for (let i = 0; i < 3; i++) g.audio.sfx(`ui_page_${i + 1}`, { gain: 0.8, delay: i * 0.17 });
    yield* over(beat(g, 0.55), (k) => (this.size = 1 - 0.55 * k));
    const p = dart(S.tex),
      hand = this.at(-0.12, 0.66, 0.42),
      way = new THREE.CatmullRomCurve3([hand, at(-2.2, 1.5, 0.9), at(0.2, 1.95, 1.5), at(2.6, 1.9, 1.3), at(3.5, 1.75, 0), at(2.2, 1.55, -1.0), at(0.4, 1.7, -0.9), at(1.0, 2.0, 0.6), at(3.0, 2.0, 0.5), at(4.33, 1.63, -0.7)]);
    S.mesh.visible = false;
    this.post.follow = null;
    this.m.hand("L", null).hand("R", () => (p.userData.gone ? this.at(-0.3, 0.8, 0.4) : p.position));
    g.root.add(p);
    try {
      p.position.copy(hand);
      p.rotation.set(-0.2, yawTo(hand, way.points[1]), 0, "YXZ");
      yield beat(g, 0.5);
      p.userData.gone = true;
      g.audio.sfx("snowball_throw", { gain: 0.7 });
      const lens = at(-0.4, 1.35, this.tall ? 3.5 : 3.1),
        view = v3().copy(hand);
      g.cam.cut(lens, view, this.tall ? 58 : 42);
      g.hero.lookAt(() => p.position);
      g.muffin.actor.lookAt?.(() => p.position);
      g.hero.feel("joy");
      const T = beat(g, 6.2);
      let t = 0,
        roll = 0;
      yield (dt) => {
        const k = clamp((t += dt) / T),
          e = lerp(k, ease.inOut(k), 0.35),
          a = way.getPointAt(e, A),
          b = way.getPointAt(Math.min(1, e + 0.02), B),
          w = Math.atan2(b.x - a.x, b.z - a.z);
        if (k < 0.97) {
          const turn = Math.atan2(Math.sin(w - p.rotation.y), Math.cos(w - p.rotation.y));
          p.rotation.y += turn * (1 - Math.exp(-8 * dt));
          roll += (clamp(-turn * 2.2, -0.9, 0.9) - roll) * (1 - Math.exp(-6 * dt));
          p.rotation.x = -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z) + 1e-3) * 0.8;
        }
        p.position.copy(a);
        p.rotation.z = roll * smooth(1, 0.9, k);
        view.lerp(a, 1 - Math.exp(-5 * dt));
        g.cam.shot?.look.copy(view);
        if (Math.random() < 0.3) g.fx.add({ x: a.x, y: a.y, z: a.z, life: 0.7, size: 0.06, tile: TILE.spark, color: "#ffffff", add: 1 });
        return k >= 1;
      };
      // … and it lands on somebody who is a bird already
      g.audio.sfx("parrot_squawk_1", { gain: 0.7 });
      const c = at(this.tall ? 3.0 : 3.1, 1.5, this.tall ? 1.6 : 0.75);
      g.cam.cut(c, at(4.36, 1.42, -0.72), this.tall ? 40 : 34);
      yield* g.say("kap_3");
      yield beat(g, 0.3);
    } finally {
      p.removeFromParent();
      p.geometry.dispose();
      p.material.dispose();
    }
  }
}

/** The sheet of paper, folded into a plane. It flies with its nose to +z. */
function dart(tex) {
  const N = [0, 0, 0.15],
    K = [0, -0.042, -0.12],
    l = [0.007, 0.006, -0.12],
    r = [-0.007, 0.006, -0.12],
    L = [0.095, 0.016, -0.12],
    R = [-0.095, 0.016, -0.12],
    f = [N, l, L, N, K, l, N, r, K, N, R, r],
    g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(f.flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(f.flatMap(([x, y, z]) => [0.5 + x * 4 + y * 3, 0.5 + z * 3]), 2));
  g.setAttribute("aTorn", new THREE.Float32BufferAttribute(new Float32Array(f.length), 1));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, sheetMaterial({ print: tex, back: "#f1f0ee", through: 0.4, gloss: 0.05 }));
  m.renderOrder = 30;
  m.frustumCulled = false;
  return m;
}

