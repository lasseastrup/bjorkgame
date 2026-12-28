// The game: who is where, what can be done, who is talking, and what the brush does.
// Stories (src/story) are coroutines that use the small vocabulary defined here.
import * as THREE from "three";
import { G } from "../render/globals.js";
import { Fx, BlobShadows, TILE } from "../render/fx.js";
import { Prints, Blots } from "../render/prints.js";
import { Scheduler, Task, all, over } from "../core/co.js";
import { clamp, damp, lerp, smooth, wrapAngle, ease } from "../core/math.js";
import { REGIONS, REGION_IDS } from "../world/map.js";
import { IslandSpace, RoomSpace } from "./space.js";
import { Player } from "./player.js";
import { CameraRig } from "./camera.js";
import { Body } from "./body.js";
import { Nav } from "./nav.js";
import { Holes } from "./holes.js";
import { Copies } from "./copies.js";
import { Crumbs } from "./crumbs.js";
import { Companion } from "./companion.js";
import { Help } from "./help.js";
import { Brush } from "./brush.js";
import { cast } from "../actors/cast.js";
import { Actor } from "../actors/actor.js";
import { LINES, VOICES } from "../content/lines.js";
import { Mood } from "./mood.js";
import { Flow } from "./flow.js";
import { Dance } from "./dance.js";
import { Lids } from "./lids.js";
import { Yawns } from "./yawns.js";
import { Dreams } from "./dreams.js";
import { aerial } from "./aerial.js";

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export class Game {
  constructor({ engine, world, audio, input, ui, save, base = "/" }) {
    Object.assign(this, { engine, world, audio, input, ui, save, base });
    this.root = engine.scene;
    this.sched = new Scheduler();
    this.bodies = new Set();
    this.props = new Set(); // things with update(dt)
    this.actions = [];
    this.swats = new Set(); // things that react to paint: { pos, r, hit(pos, dir) }
    this.spaces = {};
    this.space = null;
    this.cast = {}; // named people and monsters that exist right now
    this.time = 0;
    this.paused = false;
    this.cutscene = 0;
    this.sceneEnd = -9;
    this.fast = false; // tests: lines and waits take no time
    this.rush = 1;
    this.dents = new Set(); // see tread()
    this.still = 1; // 0 stops everybody in the middle of a jump, as in a photograph
    this.flow = new Flow(this); // how time runs for everybody but the child
    this.dance = new Dance(this); // and when it is music, how everything dances
    this.lids = new Lids(this); // whoever is tired looks out between two eyelids
    this.yawns = new Yawns(this);
    this.dreams = new Dreams(this);
    this.goal = null;
    this.button = null; // a story can take over the big button: { icon, label }
    this.rideAct = null; // what it does up in the air
    this.brushFull = 0; // 0..1 stardust collected for the next bubble
    this.circle = 0;
    this.circleBonus = 0;
    this.region = null;
    this.hooks = {}; // story listeners: land, step, jump, paint, region, bush …
    this.lineQueue = [];
    this.focus = v3(0, 24, 0);
  }
  get state() {
    return this.save.state;
  }
  get stats() {
    return this.save.state.stats;
  }
  async load(progress = () => {}) {
    this.fx = new Fx(this.root);
    this.shadows = new BlobShadows(this.root);
    this.prints = new Prints(this.root, this.world.ground);
    this.blots = new Blots(this.root);
    this.spaces.island = new IslandSpace(this.world);
    this.space = this.spaces.island;
    this.nav = new Nav(this.spaces.island);
    progress(0.2);
    const hero = await cast("hero", this.engine.q, { look: this.state.look }, this.base);
    hero.add(this.root);
    this.hero = this.cast.hero = hero;
    this.player = new Player(this, hero);
    this.cam = new CameraRig(this, this.engine.camera);
    this.brush = new Brush(this);
    this.crumbs = new Crumbs(this);
    this.holes = new Holes(this);
    this.copies = new Copies(this);
    this.mood = new Mood(this);
    const m = await cast("muffin", this.engine.q, {}, this.base);
    this.muffin = new Companion(this, m);
    this.cast.muffin = m;
    this.help = new Help(this);
    m.shown = false;
    this.muffin.on = false;
    progress(1);
  }
  addRoom(id, room) {
    this.spaces[id] = new RoomSpace(room);
    this.root.add(room.group);
    room.group.visible = false;
    return room;
  }
  /** Bring somebody into the world and remember them by name. */
  async bring(name, o = {}) {
    const q = this.engine.q,
      a = await cast(o.model ?? name, q, o.actor ?? {}, this.base).catch((e) => {
        // One missing figure must not stop the fairy tale
        console.error(`${name}:`, e);
        return cast("moshill", q, {}, this.base);
      });
    const b = new Body(this, a, o);
    this.cast[name] = a;
    a.body = b;
    b.model = o.model ?? name;
    return b;
  }
  prop(p) {
    this.props.add(p);
    return p;
  }

  // --- The loop --------------------------------------------------------------------------
  frame(dt) {
    dt = Math.min(dt, 0.1);
    this.input.poll(dt);
    if (this.input.pressed.has("pause")) this.ui.togglePause?.();
    if (this.input.pressed.has("book") && !this.cutscene && !this.paused) this.ui.toggleBook?.();
    if (!this.paused) {
      const n = Math.max(1, Math.ceil(dt / 0.0168)),
        h = dt / n;
      for (let i = 0; i < n; i++) {
        this.step(h);
        this.input.pressed.clear();
      }
    }
    this.present(this.paused ? 0 : dt, dt);
    this.input.flush();
  }
  step(dt) {
    Actor.onStage = this.cutscene > 0;
    this.time += dt;
    const out = this.flow.step(dt); // what the rest of the world gets of it
    this.state.seconds += dt;
    this.player.step(dt, this.input);
    this.controls();
    for (const b of this.bodies) {
      if (b.space !== this.space.id && !b.always) continue;
      if (!b.always && b.dist(this.player.pos) > b.reach) continue;
      const h = b.timeless ? dt : out;
      if (h > 0) b.step(h);
    }
    this.stepWorld?.(dt);
    this.dance.step(out);
    this.lids.step(dt);
    this.yawns.step(out);
    this.help.update(dt);
    const rush = this.rush;
    this.sched.step(dt * rush);
    this.brush.step(dt);
    this.speech(dt);
  }
  present(dt, real) {
    const p = this.player,
      cam = this.engine.camera,
      indoors = !this.space.outside,
      move = dt * this.still,
      flow = this.flow.now;
    this.dance.present();
    p.present(move);
    this.brush.update(dt);
    for (const b of this.bodies) {
      const here = b.space === this.space.id && b.on !== false,
        near = here && (b.always || b.dist(this.cam.target) < b.reach || (!!this.cam.shot && b.dist(cam.position) < b.reach));
      if (b.wasNear !== near) {
        b.wasNear = near;
        if (!b.hidden) b.actor.shown = near;
      }
      if (near && !b.hidden) b.present(b.timeless ? move : move * flow, cam);
    }
    if (p.ride?.seat) {
      p.ride.seat(dt);
      // Sitting still in the saddle, however fast it goes
      this.hero.fresh = true;
      this.hero.grounded = true;
      this.hero.update(dt);
    }
    for (const q of this.props) if (q.near === undefined || q.near(this.cam.target)) q.update(flow === 1 ? dt : this.flow.of(q, dt), this.flow.clock, this.cam.target);
    this.fx.update(move, flow);
    this.cam.update(dt, this.input);
    cam.updateMatrixWorld(); // so that a new shot shows the right pieces of ground at once
    this.crumbs.update(dt);
    this.colour(dt);
    this.focus.copy(this.cam.shot && this.cam.mix > 0.5 ? this.cam.shot.look : p.pos);
    this.engine.focus.copy(this.focus);
    this.mood.update(dt);
    this.flow.present(dt);
    this.lids.present(dt);
    this.yawns.present();
    this.dreams.present(dt);
    if (indoors) {
      G.uTime.value = this.flow.clock;
      this.space.room.light(dt, this.world.sky.hour, this.space.night);
      this.space.room.update(dt * flow, this.flow.clock, this.focus);
      this.world.ground.step(dt);
    } else this.world.update(dt, this.flow.clock, this.focus);
    this.portrait(dt);
    this.prints.update(this.space.outside);
    this.footShadows();
    this.tread();
    this.loops();
    this.audio.update(real, cam);
    this.ui.update?.(real, this);
    this.engine.render(real);
  }
  /** The island seen from the sky right now: the map in the book. */
  aerial(shape) {
    return aerial(this, shape);
  }
  /** A soft lamp beside the camera, as on a film set: faces can always be read, however dark it is. */
  portrait(dt) {
    const e = this.engine.camera.matrixWorld.elements,
      lum = (c) => c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
    G.uPortraitDir.value.set(e[8] * 0.62 + e[4] * 0.55 - e[0] * 0.6, e[9] * 0.62 + e[5] * 0.55 - e[1] * 0.6, e[10] * 0.62 + e[6] * 0.55 - e[2] * 0.6).normalize();
    const have = (lum(G.uSkyCol.value) + lum(G.uGroundCol.value)) * 0.5 + lum(G.uSunCol.value) * (this.space.outside ? 0.35 : 0.1),
      scene = this.cam.shot ? this.cam.mix : 0,
      k = clamp((lerp(0.36, 0.72, scene) - have * this.engine.post.exposure * this.engine.post.dim) * 1.15, 0, 0.75);
    this.lamp = damp(this.lamp ?? k, k, 5, dt);
    G.uPortrait.value.setRGB(this.lamp, this.lamp * 0.88, this.lamp * 0.76);
    // Leaves make way for whoever the camera is looking at
    const cam = this.cam,
      p = this.player.pos,
      see = cam.shot && cam.mix > 0.5 ? cam.shot.look : null;
    if (see) G.uPeek.value.set(see.x, see.y, see.z, this.engine.camera.position.distanceTo(see) < 16 ? (cam.wide ?? 0.9) : 0);
    else G.uPeek.value.set(p.x, p.y + 0.75 * this.player.size, p.z, 1.25 * this.player.size);
    G.uThrough.value = this.space.outside && (see ? cam.faces : !cam.preset?.at) ? 1 : 0;
  }
  /** The circle of colour that follows the child. */
  colour(dt) {
    const p = this.player,
      n = Object.keys(this.state.friends).length;
    const want = this.circleOff ? 0 : (this.circleSize ?? 5.2 + 0.85 * n + (this.brushFull >= 1 ? 2 : 0)) * (p.drawnNow > 0.5 ? 0.25 : 1);
    this.circle = this.circleSnap ? want : damp(this.circle, want, 2.2, dt);
    this.circleSnap = false;
    this.circleBonus = damp(this.circleBonus, 0, 2.5, dt);
    const s = this.spot; // the story may let another place glow for a moment
    if (s) G.uPlayer.value.set(s.x, s.y, s.z, s.r);
    else G.uPlayer.value.set(p.pos.x, p.pos.y + 0.4, p.pos.z, this.circle + this.circleBonus);
    // The sky remembers how much of the island is painted.
    const own = this.world.ground.owned,
      sky = this.engine.post.u.uSkyMask;
    sky.value = damp(sky.value, this.skyColour ?? smooth(0.15, 1, own.reduce((a, b) => a + b, 0) / own.length), 1.2, dt || 1);
    const all = this.engine.post.u.uAllColour;
    all.value = this.space.outside ? damp(all.value, this.allColour ?? 0, this.allRate ?? 6, dt || 1) : 1;
  }
  footShadows() {
    const s = this.shadows,
      sp = this.space;
    s.begin();
    const put = (a, r, k = 1) => {
      if (!a.shown) return;
      const x = a.pos.x,
        z = a.pos.z,
        f = Math.max(sp.floor(x, z, a.pos.y + 0.1), sp.water(x, z)),
        h = a.pos.y + (a.offset?.y ?? 0) + (a.raise ?? 0) - f;
      if (h < -0.3 || h > 14) return;
      let nx = 0,
        ny = 1,
        nz = 0;
      if (sp.outside) {
        const n = sp.ground.normalAt(x, z, (this._n ||= v3(0, 1, 0)));
        nx = n.x;
        ny = n.y;
        nz = n.z;
      }
      s.add(x, f + 0.02, z, r * Math.max(1, a.scaleNow) * (1 + h * 0.06), 0.5 * k * (h < 0.3 ? 0.75 : 1) * (1 - smooth(5, 14, h) * 0.6), nx, ny, nz);
    };
    put(this.hero, 0.34, 1);
    for (const b of this.bodies) if (b.wasNear && !b.hidden && b.dist(this.player.pos) < 30) put(b.actor, (b.actor.radius ?? b.r ?? 0.3) * 1.15, 0.9);
    s.end();
  }

  /** Whoever walks through the grass presses it down; `dents` are what a story has put there: {x, y, z, r}. */
  tread() {
    const list = G.uPush.value,
      p = this.player,
      o = p.pos;
    let i = 0;
    const put = (x, y, z, r) => i < list.length && list[i++].set(x, y, z, r);
    if (this.space.outside) {
      if (this.hero.shown && p.grounded) put(o.x, o.y, o.z, 0.46 * p.size);
      for (const d of this.dents) put(d.x, d.y, d.z, d.r);
      for (const b of this.bodies) {
        if (i >= list.length) break;
        if (b.wasNear && !b.hidden && b.grounded && b.actor.shown && b.dist(o) < 11) put(b.pos.x, b.pos.y, b.pos.z, 0.2 + (b.actor.radius ?? 0.3) * 0.8 * Math.max(1, b.actor.scaleNow));
      }
    }
    while (i < list.length) list[i++].set(0, -999, 0, 0);
  }

  // --- What the big button does ------------------------------------------------------------
  /** Something you can do here. Returns a function that takes it away again. */
  act(o) {
    const a = { r: 1.7, prio: 0, icon: "hand", label: "", space: this.space.id, ...o };
    this.actions.push(a);
    return () => {
      const i = this.actions.indexOf(a);
      if (i >= 0) this.actions.splice(i, 1);
      if (this.near === a) this.near = null;
    };
  }
  findAction() {
    const p = this.player.pos;
    let best = null,
      bs = 1e9;
    if (this.player.free && !this.player.bush && !this.cutscene)
      for (const a of this.actions) {
        if (a.space !== this.space.id || a.busy) continue;
        const q = typeof a.pos === "function" ? a.pos() : a.pos;
        if (!q) continue;
        const dx = q.x - p.x,
          dz = q.z - p.z,
          d = Math.hypot(dx, dz);
        if (d > a.r || Math.abs((q.y ?? p.y) - p.y) > 2.4) continue;
        if (a.when && !a.when()) continue;
        const face = d > 0.4 ? Math.abs(wrapAngle(Math.atan2(dx, dz) - this.player.yaw)) : 0;
        const s = d + face * 0.45 - a.prio * 2 - (a === this.near ? 0.35 : 0);
        if (s < bs) {
          bs = s;
          best = a;
        }
      }
    this.near = best;
    return best;
  }
  controls() {
    const i = this.input,
      p = this.player;
    this.findAction();
    if (this.cutscene || p.locked) {
      if (!this.button && (i.pressed.has("act") || i.pressed.has("jump"))) this.skipLine(); // with a button of its own in the picture, a press is for that
      return;
    }
    if (p.ride) {
      if (i.pressed.has("act") && !this.button) this.rideAct?.run();
      return;
    }
    if (this.button) return;
    if (i.pressed.has("act")) {
      if (p.bush && this.booTarget) this.hook("boo");
      else if (this.near) this.doAction(this.near);
      else if (p.powers.snow && this.snowTarget?.()) this.throwSnow?.();
      else if (this.brush.owned && !p.bush) this.brush.swing();
      else this.emptyAct?.();
    }
    if (i.pressed.has("bush") && this.canBush) p.setBush(!p.bush);
    if (p.bush && i.pressed.has("jump")) p.setBush(false);
    if (i.pressed.has("shell") && this.shell) this.ringHome();
    if (i.pressed.has("post")) this.story.post?.call();
    if (i.pressed.has("hq")) this.story.hq?.call();
    if (i.pressed.has("power")) this.story.powers?.call();
  }
  doAction(a) {
    if (a.busy) return;
    a.busy = true;
    a.count = (a.count ?? 0) + 1;
    this.flow.touched(typeof a.pos === "function" ? a.pos() : a.pos);
    const g = a.run?.(a);
    if (g?.next) this.sched.run(g, a.label).onEnd(() => (a.busy = false));
    else a.busy = false;
  }

  // --- Speech ---------------------------------------------------------------------------------
  who(name) {
    const a = this.cast[name];
    return a?.shown && a.body?.on !== false ? a : null;
  }
  /** Say a line and wait for it. */
  *say(id, o = {}) {
    const line = LINES[id];
    if (!line) throw new Error(`No such line: ${id}`);
    const [who, text] = line,
      a = o.actor ?? this.who(who),
      far = !a || (a.pos && this.player && a.pos.distanceTo(this.player.pos) > (o.reach ?? 45));
    if (o.mood && a) a.feel(o.mood);
    if (o.gesture && a) a.gesture(o.gesture);
    const talk = this.story?.talk;
    if (!o.mute) talk?.close(); // whoever asked something has waited long enough
    if (this.fast || this.rush > 1) {
      this.said?.push(id);
      yield 0.02;
      return;
    }
    this.said?.push(id);
    this.talking?.stop();
    talk?.prepare(id);
    const v = this.audio.voice(id, { pos: far ? null : a?.pos });
    const h = (this.talking = { id, who, actor: a, v, t: 0, stopped: false, stop: () => ((h.stopped = true), v.stop()) });
    const words = text.split(/\s+/),
      guess = 0.7 + text.length * 0.062,
      dur = v.duration || guess;
    h.dur = dur;
    h.n = words.length;
    const red = who === "graa" && (this.did("finale") || a?.colour > 0.5); // he is himself again
    const me = who === "hero";
    this.ui.line?.({ id, who: red ? "georg" : who, text, words, voice: red ? { ...VOICES.graa, name: "Georg", color: "#f2a65a" } : me ? { ...VOICES.hero, name: this.state.name || VOICES.hero.name } : VOICES[who], times: v.words, duration: dur, far, face: me ? talk?.likeness.take(o.mood) : null });
    let t = 0,
      wait = 0;
    try {
      yield (dt) => {
        if (h.stopped) return true;
        if (!v.started) {
          wait += dt;
          if (wait < 1.6) return false;
          v.stop();
          v.started = v.failed = true;
        }
        t += dt;
        // The voice's own clock rules, as long as it goes (a phone call stops it, but not the story).
        if (v.at && this.audio.ctx?.state === "running") {
          const c = this.audio.ctx.currentTime - v.at;
          if (Math.abs(c - t) > 0.12) t = c;
        }
        h.t = t;
        this.ui.lineTime?.(t);
        if (a) a.puppet.talk = v.env && !v.failed ? +(v.env[Math.max(0, Math.floor((t + 0.03) * 20))] ?? 0) / 9 : t < dur - 0.25 ? 0.35 + 0.4 * Math.abs(Math.sin(t * 9.1) * Math.sin(t * 5.3)) : 0;
        if (this.skip && t > 0.15) return true;
        return t >= dur + (o.pause ?? 0.22);
      };
    } finally {
      this.skip = false;
      if (a) a.puppet.talk = 0;
      if (h.t < dur - 0.1) v.stop();
      if (this.talking === h) this.talking = null;
      this.ui.lineEnd?.(id);
    }
    if (talk?.wants(id, o)) yield* talk.ask(id, a);
  }
  /** Say it without waiting; `prio` 0 is dropped when somebody else is speaking. */
  tell(id, o = {}) {
    if (this.fast) {
      this.said?.push(id);
      return;
    }
    if (!o.prio && (this.talking || this.lineQueue.length || this.cutscene || this.story?.talk?.open)) return;
    if (o.prio > 2) this.story?.talk?.close(); // this cannot wait
    if (this.lineQueue.some((q) => q.id === id)) return;
    this.lineQueue.push({ id, o, t: 0 });
    this.lineQueue.sort((a, b) => (b.o.prio ?? 0) - (a.o.prio ?? 0));
  }
  speech(dt) {
    if (this.speaker && !this.speaker.done) {
      this.speaker.step(dt);
      return;
    }
    this.speaker = null;
    if (!this.lineQueue.length || this.talking || this.cutscene || this.story?.talk?.open) {
      for (const q of this.lineQueue) q.t += dt;
      this.lineQueue = this.lineQueue.filter((q) => q.t < (q.o.keep ?? 9));
      return;
    }
    const q = this.lineQueue.shift();
    this.speaker = new Task(this.say(q.id, q.o), q.id);
  }
  skipLine() {
    if (this.talking && this.talking.t > 0.25) this.skip = true;
  }
  hush() {
    this.lineQueue.length = 0;
    this.speaker?.cancel();
    this.speaker = null;
    this.talking?.stop();
  }

  // --- Scenes ------------------------------------------------------------------------------------
  /** Wrap a story moment: the hero stands still, the picture gets its frame, no buttons. */
  *scene(gen, { frame = true, skip = true } = {}) {
    if (this.photo) this.ui.close(true);
    this.hush();
    const p = this.player;
    this.cutscene++;
    const free = p.lock();
    p.setBush(false);
    p.vel.x = p.vel.z = 0;
    this.ui.scene?.(true, { frame, skip });
    try {
      yield* gen;
    } finally {
      this.cutscene--;
      free();
      this.rush = this.still = 1;
      if (!this.cutscene) {
        this.cam.release(this.fast ? 0 : 1.1);
        this.cam.focusOn(6, 0);
        this.ui.scene?.(false, {});
        this.sceneEnd = this.time;
        this.lookAhead();
      }
      this.hero.lookAt(null);
      this.hero.stopGestures();
    }
  }
  /** The "spring over" button: run the rest of the scene at high speed behind a wipe. */
  skipScene() {
    if (!this.cutscene || this.rush > 1) return;
    this.rush = 40;
    this.talking?.stop();
    this.audio.sfx("ui_page_1");
  }
  *fade(to, seconds = 0.6, colour = null) {
    const u = this.engine.post.u;
    if (colour) u.uFadeCol.value.set(colour);
    const a = u.uFade.value;
    yield* over(this.fast ? 0.01 : seconds, (t) => (u.uFade.value = lerp(a, to, t)), ease.sine);
  }
  /** A round window that closes on somebody and opens again. */
  *iris(open, seconds = 0.7, at = null) {
    const u = this.engine.post.u.uIris.value,
      a = open ? 0 : 1.25,
      b = open ? 1.25 : 0;
    const where = () => {
      const p = (this._i ||= v3()).copy(at?.pos ?? this.player.pos);
      p.y += at?.headHeight ?? 0.7;
      p.project(this.engine.camera);
      u.x = clamp(p.x * 0.5 + 0.5, 0.05, 0.95);
      u.y = clamp(p.y * 0.5 + 0.5, 0.05, 0.95);
    };
    if (!open) this.audio.sfx("ui_page_2");
    yield* over(this.fast ? 0.01 : seconds, (t) => {
      where();
      u.z = lerp(a, b, t);
      u.w = 1;
    }, open ? ease.in : ease.out);
    if (open) u.w = 0;
  }
  /** Move everybody to another place, behind an iris. */
  *enter(id, spot, { yaw = null, iris = true, y = null, before = null, alone = false } = {}) {
    const p = this.player,
      free = p.lock();
    try {
      if (iris) yield* this.iris(false, 0.55);
      this.setSpace(id);
      p.place(spot.x, spot.z, yaw ?? spot.yaw ?? p.yaw, y ?? spot.y ?? null);
      if (!alone) this.muffin.beside();
      before?.();
      this.cam.manual = 0;
      if (this.space.outside) this.cam.behind(p.yaw);
      else this.cam.yaw = this.cam.preset?.yaw ?? this.cam.yaw;
      this.cam.snap();
      yield 0.08;
      if (iris) yield* this.iris(true, 0.65);
    } finally {
      this.engine.post.u.uIris.value.w = 0;
      free();
    }
  }
  setSpace(id) {
    const s = this.spaces[id];
    if (!s) throw new Error(`No such place: ${id}`);
    // First out of the one, then into the other: a room gives back the light and the shadows it has borrowed
    for (const k in this.spaces) {
      const r = this.spaces[k].room;
      if (!r || k === id) continue;
      if (r.group.visible) r.leave?.();
      r.group.visible = false;
    }
    if (s.room) {
      s.room.group.visible = true;
      s.room.enter?.();
    }
    this.world.shown = !!s.outside;
    this.space = s;
    this.near = null;
    this.cam.preset = s.room?.camera ?? null;
    this.cam.turn = this.cam.peek = null;
    if (s.room?.camera) {
      this.cam.pitch = s.room.camera.pitch;
      this.cam.yaw = s.room.camera.yaw;
    }
    this.player.speedScale = s.outside ? 1 : 0.62;
    this.audio.setRoom(s.outside ? "outside" : id);
    this.engine.farDirty = true;
    this.hook("space", id);
  }

  // --- Listening and remembering --------------------------------------------------------------------
  hook(name, ...a) {
    for (const f of this.hooks[name] ?? []) f(...a);
  }
  on(name, fn) {
    (this.hooks[name] ||= []).push(fn);
    return () => (this.hooks[name] = this.hooks[name].filter((f) => f !== fn));
  }
  did(key) {
    return !!this.state.done[key];
  }
  /** How many of something are done (nuts, stones): survives a reload, unlike a bare yes. */
  tally(key) {
    return Math.max(0, Number(this.state.done[key]) || 0);
  }
  mark(key, v = true) {
    this.state.done[key] = v;
    this.keep();
  }
  keep() {
    if (this.space?.outside && this.player && !this.player.ride && this.player.grounded) this.state.where = { x: +this.player.lastSafe.x.toFixed(1), z: +this.player.lastSafe.z.toFixed(1), yaw: +this.player.yaw.toFixed(2) };
    this.state.dabs = this.world.ground.dabs.map((d) => d.map((n) => +n.toFixed(1)));
    this.save.write();
  }
  setGoal(o) {
    this.goal = o;
    this.crumbs.set(o?.island ?? (o && (o.space ?? "island") === "island" ? { x: o.x, z: o.z } : null));
    this.ui.goal?.(o);
    this.lookAhead();
  }
  /** Just after a scene the view turns towards what comes next, unless the scene has chosen a view itself. */
  lookAhead() {
    const o = this.goal,
      at = o && ((o.space ?? "island") === this.space.id ? o : this.space.id === "island" ? o.island : null);
    if (!at || this.cutscene || this.time > this.sceneEnd + 1.6 || this.cam.aimed > this.sceneEnd - 0.5) return;
    this.cam.toward(at);
  }

  // --- Magic -----------------------------------------------------------------------------------------
  /** Stardust flies from someone happy into the brush. `amount` of 1 fills it. */
  stardust(from, amount = 0.34, n = 14) {
    this.fx.stardust(from, this.player.pos, n, (i) => {
      this.audio.sfx(`stardust_${1 + (i % 8)}`, { gain: 0.55, vary: 0, limit: 0.02 });
      this.brushFull = Math.min(1, this.brushFull + amount / n);
      if (this.brushFull > 0.995 && !this.fullSaid) {
        this.brushFull = 1;
        this.fullSaid = true;
        this.audio.sfx("brush_full");
        this.fx.ring(this.player.pos, "#ffe27a", 1.6, 0.3, 0.9);
        this.hook("full");
      }
      this.circleBonus = Math.min(3, this.circleBonus + 0.12);
    });
  }
  emptyBrush() {
    this.brushFull = 0;
    this.fullSaid = false;
  }
  /** The colours come home to a region: a wave of paint from a point. */
  restore(region, from, { speed = 26, radius = 130, silent = false, onDone } = {}) {
    if (!silent) {
      this.audio.sfx("color_wave", { gain: 1 });
      this.audio.sting("sting_wave", { duck: 0.3 });
    }
    return this.world.ground.startWave(from.x, from.z, { regions: [region], radius, speed: this.fast ? 400 : speed, onDone });
  }
  friend(id) {
    this.state.friends[id] = true;
    this.keep();
    this.ui.friends?.(this.state.friends, id);
    this.hook("friend", id);
  }
  hasFriend(id) {
    return !!this.state.friends[id];
  }
  get friendCount() {
    return ["mos", "sol", "boble", "prut", "fnug", "horn"].filter((f) => this.state.friends[f]).length;
  }

  // --- Feelings under the feet ----------------------------------------------------------------------
  onStep(surface, speed, side) {
    const n = { grass: 5, wood: 5, stone: 4, sand: 4, snow: 5, water: 4 }[surface] ?? 5;
    this.audio.sfx(Array.from({ length: n }, (_, i) => `step_${surface}_${i + 1}`), { pos: this.player.pos, gain: 0.32 + speed * 0.045, vary: 0.09, wet: 0.6 });
    if ((surface === "sand" || surface === "snow") && this.space.outside) {
      const q = this.player.pos,
        w = this.player.yaw;
      this.prints.add(q.x + Math.cos(w) * 0.075 * side, q.z - Math.sin(w) * 0.075 * side, w, side);
    }
    if (speed > 4 || surface === "water") this.fx.dust(this.player.pos, speed > 8 ? 5 : 2, surface, clamp(speed / 7, 0.4, 1.4));
    this.hook("step", surface, speed, side);
  }
  onLand(force, surface) {
    const p = this.player.pos;
    this.audio.sfx(force > 0.75 ? "land_hard" : ["land_soft_1", "land_soft_2"], { pos: p, gain: 0.4 + force * 0.5 });
    this.fx.dust(p, 4 + Math.round(force * 8), surface, 0.7 + force);
    if (force > 0.9) this.cam.shake(0.25);
    this.hook("land", force, surface);
  }
  onBush(on) {
    const p = this.player.pos;
    this.audio.sfx(["bush_rustle_1", "bush_rustle_2", "bush_rustle_3"], { pos: p, gain: 0.8 });
    this.fx.burst(p, on ? 16 : 22, { tile: TILE.leaf, colors: ["#6fae48", "#8fc65a", "#4f8a3c"], size: 0.17, add: 0, speed: on ? 2 : 3.4, g: 5, spin: 8 });
    this.hero.hopStretch(on ? 1.2 : 1);
    if (on) this.stats.bush++;
    this.hook("bush", on);
  }
  onSuper() {
    this.audio.sfx(["sol_dash_1", "sol_dash_2"], { pos: this.player.pos });
    this.superLoop ??= this.audio.sfx("superrun_loop", { loop: true, gain: 0.5 });
    this.fx.ring(this.player.pos, "#ffe27a", 1.8, 0.3, 0.6);
    this.cam.shake(0.12);
    this.hook("super");
  }
  /** A little help from below. */
  onPrutJump() {
    const p = this.player.pos;
    this.audio.sfx(["prut_a", "prut_b", "prut_d", "prut_e", "prut_fs"], { pos: p, gain: 0.95, vary: 0.1 });
    this.fx.puff(p, { color: "#ffb066", n: 14, size: 0.42, y: 0.1, speed: 2.2, up: -0.6 });
    this.fx.ring(p, "#ffb066", 1.1, 0.05, 0.45);
    this.stats.farts++;
    this.hook("prut", p);
  }
  onGlide(on) {
    if (on) {
      this.audio.sfx("bubble_wobble", { pos: this.player.pos });
      this.glideLoop ??= this.audio.sfx("glide_loop", { loop: true, gain: 0.55 });
      this.tell("muf_8");
    } else {
      this.audio.sfx(["bubble_pop_1", "bubble_pop_2", "bubble_pop_3"], { pos: this.player.pos });
      this.fx.burst(this.player.pos, 10, { tile: TILE.drop, size: 0.12, speed: 2.5 });
    }
    this.hook("glide", on);
  }
  /** The conch: Mormor tells what we were doing, and will fetch you if you want. */
  ringHome() {
    if (this.ringing) return;
    this.ringing = true;
    this.audio.sfx("conch");
    this.hero.gesture("talk1");
    this.sched.run(this.shellTalk(), "shell").onEnd(() => (this.ringing = false));
  }
  *shellTalk() {
    this.hush();
    yield 0.7;
    const again = this.time - (this.lastRing ?? -99) < 40;
    this.lastRing = this.time;
    const line = this.goal?.say ?? this.goalLine;
    if ((!again && !this.player.powers.fly) || !this.space.outside) {
      yield* this.say(line ?? (this.space.outside ? "hint_go" : "mor_5"));
      return;
    }
    const free = this.player.lock();
    try {
      this.sched.run(this.say("hint_home"));
      const fly = this.player.powers.fly && !this.story?.locked;
      const k = yield* this.ui.choose([{ icon: "home", text: "Ja, hent mig!" }, ...(fly ? [{ icon: "fly", text: "Jeg vil flyve!" }] : []), { icon: "map", text: "Nej, jeg leger" }]);
      this.lastRing = -99;
      if (k === 0) this.hook("home");
      else if (fly && k === 1) this.hook("fly");
    } finally {
      free();
    }
  }
  /** Loops that belong to how the hero moves. */
  loops() {
    const p = this.player;
    if (this.superLoop && p.superNow < 0.2) {
      this.superLoop.stop(0.4);
      this.superLoop = null;
    }
    if (this.glideLoop && !p.gliding) {
      this.glideLoop.stop(0.3);
      this.glideLoop = null;
    }
  }
  onSwim(on) {
    if (on) {
      this.fx.splash(this.player.pos, 0.7, this.space.water(this.player.pos.x, this.player.pos.z));
      this.swimLoop = this.audio.sfx("swim_loop", { loop: true, gain: 0.5, pos: this.player.pos });
    } else {
      this.swimLoop?.stop();
      this.fx.splash(this.player.pos, 0.4, this.space.water(this.player.pos.x, this.player.pos.z));
    }
    this.brush.ring(on);
    this.hook("swim", on);
  }
  onStroke(speed) {
    const p = this.player.pos,
      w = this.space.water(p.x, p.z);
    this.fx.ring({ x: p.x, y: w, z: p.z }, "#f2fbff", 0.6 + speed * 0.1, 0.03, 1.1);
  }
  onFarOut() {
    if (this.time - (this.farT ?? -99) > 25) {
      this.farT = this.time;
      this.tell("hint_swim");
    }
  }
}
export { all, over, Task, clamp, REGIONS, REGION_IDS, TILE, v3 };
