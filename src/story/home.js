// The pet shop on the hill and the secret under its floor: the beginning of the story, and the
// place everybody comes back to.
import * as THREE from "three";
import { Room } from "../world/rooms.js";
import { PlainRoom, fillSpots } from "../world/standin.js";
import { wander } from "../game/body.js";
import { item, hold, toss } from "../game/items.js";
import { use, reach, heard, walk, meet, want, beat, flat, yawTo, all, over, until, ease, lerp, damp, TILE, v3, pick, atWord } from "./kit.js";
import { prologue } from "./prologue.js";
import { Pets } from "./pets.js";
import { Pinned } from "../world/pinned.js";
import { OldPhotos } from "../world/oldphotos.js";
import { answersTo } from "../content/answers.js";

/** How far the garden is in colour, by the number of friends in the cellar. */
export const YARD = [0, 10, 15, 20, 26, 33, 33];

export class Home {
  constructor(story) {
    this.story = story;
    this.game = story.game;
  }
  get g() {
    return this.game;
  }
  async load() {
    const g = this.game,
      load = (n) => Room.load(n, g.engine, g.base);
    const [shop, cellar] = await Promise.all([load("shop"), load("cellar").catch((e) => (console.error(e), new PlainRoom("cellar")))]);
    this.shop = g.addRoom("shop", shop);
    if (shop.meta) {
      this.pinned = new Pinned(shop, g.ui.album, () => g.did("prologue"));
      shop.group.add(this.pinned.group);
      this.old = new OldPhotos(g, shop);
    }
    this.cellar = g.addRoom("cellar", fillSpots(cellar));
    this.mormor = await g.bring("mormor", { space: "shop", actor: { skin: g.state.look.skin }, solid: false });
    this.pets = new Pets(this);
    await this.pets.load();
  }
  /** Everybody where they belong, by how far the story has come. */
  setup() {
    const g = this.game,
      s = this.shop;
    this.mormor.at(s.spot("mormor"));
    this.mormor.actor.knitting = 1;
    this.mormor.actor.setYarn(answersTo("sp_farve")[g.tally("sp_farve") - 1]?.yarn);
    this.pets.setup();
    s.rug?.(g.did("rug") ? 1 : 0);
    s.hatch?.(g.did("rug") ? 0 : 0);
    s.treasures?.(g.friendCount);
    this.doors();
    this.residents();
  }
  /** Ways in and out, always there once the story has opened them. */
  doors() {
    const g = this.game,
      s = this.shop,
      c = this.cellar;
    const out = this.story.place.spot("shop", "door") ?? { x: 0, z: 4.2, yaw: 0 };
    this.outDoor = { x: out.x, y: out.y, z: out.z, yaw: out.yaw ?? 0 };
    this.outside = { x: this.outDoor.x + Math.sin(this.outDoor.yaw) * 1.7, z: this.outDoor.z + Math.cos(this.outDoor.yaw) * 1.7, yaw: this.outDoor.yaw };
    const home = this;
    g.act({
      space: "island", pos: this.outDoor, r: 1.9, icon: "door", label: "Ind", when: () => g.did("outside") && !this.story.locked,
      run: function* () {
        g.audio.sfx("bell");
        yield* g.enter("shop", s.spot("doorIn"), { yaw: Math.PI });
        home.welcome();
      },
    });
    g.act({
      space: "shop", pos: s.spot("doorIn"), r: 1.3, icon: "door", label: "Ud", when: () => g.did("brush") && !this.story.locked,
      run: function* () {
        g.audio.sfx("bell");
        yield* home.goOut();
        g.hook("out");
      },
    });
    g.act({
      space: "shop", pos: s.spot("hatch"), r: 1.3, icon: "hatch", label: "Ned", when: () => g.did("rug") && !this.story.locked,
      run: () => this.down(),
    });
    g.act({
      space: "cellar", pos: c.spot("ladder"), r: 1.4, icon: "up", label: "Op", when: () => g.did("brush") && !this.story.locked,
      run: function* () {
        yield* g.enter("shop", s.spot("hatchDown") ?? s.spot("hatch"), { yaw: 0 });
      },
    });
    // A new photograph? Mormor has already put it up
    g.on("space", (id) => {
      const p = g.ui.album.list[0];
      if (id === "shop" && this.pinned && g.did("prologue")) this.pinned.hang();
      if (id === "shop" && p && p.when > (g.state.done.photo_seen ?? 0) && g.did("prologue") && !this.story.locked) g.sched.run(this.admire(p));
    });
    g.act({ space: "shop", pos: this.mormor.pos, r: 1.6, icon: "talk", label: "Mormor", when: () => g.did("brush") && !g.talking, run: () => this.chat() });
    if (s.spots.book) g.act({ space: "shop", pos: s.spot("book"), r: 1.3, icon: "book", label: "Bogen", when: () => g.bookOwned, run: () => g.ui.toggleBook() });
    if (this.old) g.act({ space: "shop", pos: v3(s.origin.x + 0.62, s.origin.y, s.origin.z + 2.95), r: 0.95, icon: "camera", label: "Billeder", when: () => g.did("brush") && !g.talking && !this.story.locked, run: () => this.photographs() });
    if (s.spots.wardrobe) g.act({ space: "shop", pos: s.spot("wardrobe"), r: 1.4, icon: "mirror", label: "Tøj", when: () => g.did("brush"), run: () => this.story.dressUp() });
  }
  /** Out through the door: the island opens up in front of you. */
  /** Where to go in here to get to another place. */
  way(space) {
    const here = this.game.space.id;
    if (here === "island") return this.outDoor;
    if (here === "house") return this.story.house.room.spot("arrive");
    if (here === "hq") return this.story.hq.room.spot("doorIn");
    if (here === "shop" && space === "house") return this.shop.spot("stairs");
    return here === "cellar" ? this.cellar.spot("ladder") : this.shop.spot(space === "cellar" ? "hatch" : "doorIn");
  }
  *goOut() {
    const g = this.game,
      o = this.outDoor,
      s = this.outside,
      sx = Math.sin(o.yaw),
      sz = Math.cos(o.yaw);
    const out = (d, up) => [o.x + sx * d, o.y + up, o.z + sz * d],
      first = !g.did("outside");
    const step = () => {
      if (first) {
        // Nobody has set foot out here yet: not a blade of grass has any colour. The story goes on from this picture (see `hill`)
        g.circleOff = true;
        g.circle = 0;
        g.cam.cut(out(-0.15, 1.5), out(7, 0.9), 60);
        return;
      }
      // Out through the doorway: the posts, the lanterns and the roses are the frame, and the lens comes along under the beam
      const path = [[-0.15, 1.55, 7], [0.9, 1.6, 8], [1.7, 1.75, 9], [2.4, 2.35, 9.5]].map(([d, up, far]) => [out(d, up), out(far, 0.55)]);
      g.cam.cut(...path[0], 58);
      g.sched.run((function* () {
        yield 0.65;
        yield* g.cam.fly(path, { time: 1.7, fov: 58 });
      })());
      g.player.walkTo(o.x + sx * 7.4, o.z + sz * 7.4, { speed: 3.1, near: 0.3 });
    };
    yield* g.enter("island", s, { yaw: s.yaw, before: g.fast ? null : step });
    this.shop.muffins?.(true); // Mormor has baked some more
    if (g.fast || first) return;
    const free = g.player.lock();
    try {
      yield* until(() => !g.player.auto, 2.2);
    } finally {
      free();
      g.player.auto = null;
    }
    g.cam.behind(s.yaw, 0.26);
    g.cam.release(0.9);
    yield* this.bloom();
  }
  /** Another friend lives in the cellar, so the garden gets another ring of colour. */
  *bloom() {
    const g = this.game,
      gr = g.world.ground,
      n = ["mos", "boble", "sol", "prut", "fnug", "horn"].filter((id) => g.did(`home_${id}`)).length,
      r = YARD[n],
      first = !g.tally("yard");
    if (n <= g.tally("yard") || g.did("sneeze")) return;
    g.mark("yard", n);
    if (r <= gr.yard) return;
    yield* g.scene(
      function* () {
        const y = gr.heightAt(0, 1.6),
          from = gr.yard;
        g.player.place(-0.35, 1.5, 0);
        g.muffin.place(0.78, 1.8, 0);
        g.muffin.mode = "stay";
        g.cam.cut([4.6, y + 3.2, 12.5], [0, y + 1.2, 0.5], 48);
        g.sched.run(g.cam.move([8.5, y + 5.4 + r * 0.14, 17 + r * 0.2], [-0.5, y + 0.6, 0], { time: 4.4, fov: 50 }));
        g.hero.feel("surprised");
        yield beat(g, 0.45);
        g.audio.sting("sting_wave", { duck: 0.6 });
        gr.growYard(r, (r - from) / 2.3);
        g.hero.gesture("cheer");
        g.hero.feel("joy");
        g.muffin.cheer();
        yield* over(beat(g, 2.6), () => {
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * 6.283,
              x = Math.sin(a) * gr.yard,
              z = Math.cos(a) * gr.yard - 1;
            g.fx.add({ x, y: gr.heightAt(x, z) + 0.2, z, vy: 1.6 + Math.random() * 1.6, g: 1, life: 1.1, size: 0.3, tile: pick([TILE.spark, TILE.star, TILE.petal]), color: pick(["#ffe27a", "#ff9ec4", "#9fdc6a", "#8fd4f5"]), add: 1, spin: 3 });
          }
        });
        if (first) {
          const eye = g.cam.shot.pos;
          g.hero.lookAt(eye);
          g.muffin.actor.lookAt(eye);
          g.cam.cut([1.5, y + 1.15, 5.2], [0.1, y + 0.85, 1.5], 38);
          g.sched.run(g.cam.move([1.0, y + 1.0, 4.6], [0.15, y + 0.85, 1.5], { time: 3.4, fov: 36 }));
          yield* g.say("yard_1", { mood: "joy" });
        } else yield beat(g, 0.5);
      }.call(this),
    );
    g.hero.lookAt(null);
    g.muffin.actor.lookAt(null);
    g.muffin.mode = "follow";
    if (gr.yardTo) gr.growYard(r);
    g.cam.behind(this.outside.yaw, 0.26);
  }
  welcome() {
    const g = this.game;
    if (this.story.locked) return;
    this.mormor.actor.feel("happy");
    this.mormor.actor.lookAt(() => g.player.pos);
    if (Math.random() < 0.6) this.mormor.actor.gesture("wave");
  }
  /** "What a lovely picture!" */
  *admire(p) {
    const g = this.game,
      m = this.mormor.actor;
    yield 1.4;
    if (g.space.id !== "shop" || g.cutscene || g.talking) return;
    g.mark("photo_seen", p.when);
    const at = { x: this.shop.origin.x + this.shop.meta.x1 - 0.2, y: 1.9, z: this.shop.origin.z + 0.8 };
    m.lookAt(at);
    g.hero.lookAt(at);
    g.fx.burst(at, 22, { y: 0, tile: [TILE.star, TILE.heart], size: 0.13, speed: 1.4, add: 0.6 });
    g.audio.sfx("ui_star", { pos: at });
    yield* g.say("mor_6", { actor: m, mood: "love" });
    m.lookAt(null);
    if (!g.cutscene) g.hero.lookAt(null);
  }
  /** Mormor's old photographs hang on the wall that is not there. Two of them are not quite still. */
  *photographs() {
    const g = this.game,
      { x, y, z } = this.shop.origin,
      { cam, player: p } = g,
      old = this.old,
      M = this.mormor,
      m = M.actor,
      f = g.muffin,
      aspect = g.engine.camera.aspect;
    // Close enough to fill the picture, on a telephone too; everybody waits behind the lens
    const close = (id, seconds) => {
      const a = old.at(id),
        fov = aspect < 1 ? 56 : 34,
        t = Math.tan((fov * Math.PI) / 360),
        d = Math.max(a.h / 2 / t, a.w / 2 / (t * aspect)) * (aspect < 1 ? 0.84 : 1.1);
      cam.cut([a.x + 0.05, a.y - 0.03, a.z - d], [a.x, a.y - 0.01, a.z], fov);
      g.sched.run(cam.move([a.x - 0.03, a.y, a.z - d * 0.88], [a.x, a.y - 0.005, a.z], { time: seconds, fov }));
    };
    const back = aspect < 1 ? 1.3 : 2.25,
      wide = () => cam.cut([x + 0.2, y + 1.28, z - (aspect < 1 ? 2.2 : 0.35)], [x + 0.62, y + 1.12, z + 3.6], aspect < 1 ? 52 : 42);
    try {
      yield* g.scene(
        function* () {
          p.place(x + 0.62, z + back, 0, y);
          M.place(x + 1.42, z + back - 0.12, -0.12);
          m.knitting = 0;
          f.mode = "scene";
          f.held = true;
          f.actor.place(x - 0.02, y, z + back + 0.02, 0.12);
          f.actor.feel("happy");
          wide();
          yield beat(g, 1.5);
          close("house", 7);
          yield* g.say("foto_1", { mood: "joy" });
          close("boy", 8);
          if (g.did("home_horn")) {
            old.wave(6);
            yield* g.say("foto_6", { mood: "love" });
          } else {
            yield* g.say("foto_2", { mood: "neutral" });
            old.wave(4.4);
            g.audio.sfx("stardust_3", { gain: 0.7 });
            yield beat(g, 0.5);
            yield* g.say("foto_3", { mood: "surprised" });
          }
          close("hill", 9);
          if (g.did("sneeze")) {
            old.peek(true);
            yield* g.say("foto_7", { mood: "joy" });
            old.peek(false);
            yield beat(g, 0.5);
          } else {
            yield* g.say("foto_4", { mood: "happy" });
            yield beat(g, 0.35);
            old.peek(true);
            g.audio.sfx("giant_groan", { gain: 0.22, rate: 1.25 });
            yield beat(g, 1.15);
            old.peek(false);
            yield beat(g, 0.45);
            // Did nobody else see that?
            f.actor.yaw = f.actor.yawGoal = Math.PI - 0.5;
            f.actor.feel("scared");
            cam.cut([x + 0.35, y + 0.72, z + back - 1.75], [x + 0.28, y + 0.62, z + back], 40);
            f.actor.hopStretch?.();
            yield* g.say("foto_5", { mood: "scared" });
          }
        }.call(this),
      );
    } finally {
      old.waving = 0;
      old.peek(false);
      M.at(this.shop.spot("mormor"));
      m.knitting = 1;
      m.feel("neutral");
      f.held = false;
      f.mode = "follow";
      f.actor.feel("happy");
      f.beside();
    }
    if (g.did("old_photos")) return;
    g.mark("old_photos");
    g.stardust(v3(x + 0.62, y + 1.4, z + 3.3), 0.2, 10);
  }
  /** A chat with Mormor: she tells or asks something, and the child has an answer to it (see talk.js). */
  *chat() {
    const g = this.game,
      m = this.mormor.actor,
      p = g.player,
      up = this.mormor.space === "house", // upstairs she sits in her rocking chair
      yaw = (m.seatYaw ?? m.yaw) - 0.58, // … and the child a little to the side, so that we see both faces
      at = up ? v3(m.pos.x + 0.92 * Math.sin(yaw), 0, m.pos.z + 0.92 * Math.cos(yaw)) : this.shop.spot("mormorTalk"),
      id = this.story.talk.next();
    yield* g.scene(
      function* () {
        const way = p.walkTo(at.x, at.z, { speed: 1.8, near: 0.08 });
        g.cam.two(m, g.hero, { side: 1, dist: 0.96, onto: 0.4, seconds: 0.7 });
        yield* until(() => way.done, 1.2);
        p.auto = null;
        meet(g, m);
        m.knitting = id === "mor_1" ? 1 : 0;
        if (id !== "mor_1") m.gesture(pick(["talk1", "talk2"]));
        if (id === "mor_5") g.fx.hearts(m.pos, 5, 0.9);
        yield* g.say(id, { mood: id === "mor_5" ? "love" : "happy" });
      }.call(this),
      { frame: false, skip: false },
    );
    m.knitting = 1;
    m.feel("neutral");
  }
  /** Through the hatch and down the slide. */
  *down() {
    const g = this.game,
      s = this.shop,
      c = this.cellar,
      p = g.player;
    const free = p.lock();
    try {
      g.audio.sfx("hatch_open", { pos: p.pos });
      yield* over(beat(g, 0.5), (t) => s.hatch?.(t));
      yield* g.iris(false, 0.4);
      g.setSpace("cellar");
      p.place(c.spot("slideTop").x, c.spot("slideTop").z, c.spot("slideTop").yaw, c.spot("slideTop").y);
      s.hatch?.(0);
      g.audio.sfx("hatch_close", { gain: 0.5, delay: 0.15 });
      g.muffin.beside();
      g.cam.snap();
      yield* all(g.iris(true, 0.4), this.slide());
    } finally {
      free();
      g.engine.post.u.uIris.value.w = 0;
    }
    g.hook("cellar");
  }
  *slide() {
    const g = this.game,
      p = g.player,
      c = this.cellar;
    if (!c.slide || g.fast) {
      const e = c.spot("slideEnd");
      p.place(e.x, e.z, e.yaw, e.y);
      return;
    }
    const loop = g.audio.sfx("slide_loop", { loop: true, gain: 0.6 });
    let done = false;
    p.rail = { curve: c.slide, speed: 6.5, onDone: () => (done = true) };
    g.hero.gesture("sit", { hold: true });
    if (g.hasFriend("muffin")) g.tell("muf_8");
    // A camera crane in the middle of the cave comes down together with the child
    const top = c.spot("slideTop"),
      o = c.spot("centre");
    g.cam.cut([o.x + 2.6, top.y + 0.7, o.z + 1.6], [top.x, top.y + 0.6, top.z], 46);
    yield (dt) => {
      const s = g.cam.shot;
      if (s) {
        s.pos.y = damp(s.pos.y, Math.max(1.5, p.pos.y + 0.9), 3, dt);
        s.look.x = damp(s.look.x, p.pos.x, 5, dt);
        s.look.y = damp(s.look.y, p.pos.y + 0.5, 6, dt);
        s.look.z = damp(s.look.z, p.pos.z, 5, dt);
      }
      return done;
    };
    g.cam.release(0.9);
    loop.stop(0.2);
    g.hero.stopGestures();
    p.vel.y = 2.6;
    g.fx.puff(p.pos, { color: "#ffe9c0", n: 8, size: 0.3 });
    g.audio.sfx("land_soft_1");
    yield 0.35;
  }

  // --- Monsters at home ----------------------------------------------------------------------
  residents() {
    for (const id of ["mos", "sol", "boble", "prut", "fnug", "horn"]) {
      this.cellar.resident?.(id, this.game.did(`home_${id}`) ? 1 : 0); // their corner wakes up at the housewarming
      if (this.game.state.friends[id]) this.moveIn(id);
    }
  }
  /** Back to its own corner, whatever a scene has done with it. */
  settle(id) {
    const b = this.story.monsters[id],
      a = b.actor,
      spot = this.cellar.spot(id);
    b.stop();
    b.space = "cellar";
    b.held = b.solid = b.always = false;
    a.scaleNow = 1;
    a.offset?.set(0, 0, 0);
    a.stopGestures?.();
    a.lookAt(null);
    a.feel("happy");
    a.tilt.set?.(0, 0, 0);
    if (id === "horn") a.fly = a.pitch = a.bank = 0;
    b.at(spot);
    a.shown = false;
    b.wasNear = undefined;
    if (id === "horn") {
      // Curled up like the cat he is; he sits up when somebody comes to see him
      b.brain = () => {
        const near = b.dist(this.game.player.pos) < 5.2;
        a.curl = near ? 0 : 1;
        a.sit = near ? 1 : 0;
        if (near !== b.nearNow) a.lookAt((b.nearNow = near) ? () => this.game.player.pos : null);
      };
      return b;
    }
    const calm = { mos: 0.7, sol: 1.6, boble: 0.9, prut: 0.5, fnug: 0.5, horn: 0.4 }[id];
    b.brain = wander(spot, calm, { pause: id === "sol" ? [0.4, 1.4] : [3, 8], speed: id === "sol" ? 3 : 0.8, hop: id === "sol" ? 0.3 : 0.05 });
    return b;
  }
  /** A monster lives in the cellar from now on: strolls round its own corner, chats, is petted. */
  moveIn(id) {
    const g = this.game;
    this.lives ||= {};
    if (!this.story.monsters[id]) return;
    const b = this.settle(id);
    if (this.lives[id]) return;
    const off = g.act({
      space: "cellar", pos: () => b.pos, r: 1.3 + (b.actor.radius ?? 0.4), icon: "heart", label: "", h: (b.actor.headHeight ?? 0.8) + 0.5, when: () => !this.story.locked && b.on,
      run: () => this.cuddle(id, b),
    });
    this.lives[id] = { b, off };
    if (!g.did(`home_${id}`)) this.newHere = [...(this.newHere ?? []), id];
  }
  *cuddle(id, b) {
    const g = this.game,
      a = b.actor;
    this.said ||= {};
    const n = (this.said[id] = (this.said[id] ?? 0) + 1),
      line = `c_${id}_${1 + (n % 2)}`;
    b.stop();
    g.stats.pets++;
    if (id === "horn") return void (yield* this.snuggle(b, line));
    meet(g, a);
    g.hero.gesture(id === "fnug" ? "hug" : "pet");
    a.feel("love");
    a.gesture(id === "fnug" ? "hug" : "cheer");
    yield 0.4;
    g.fx.hearts(a.pos, 5, a.headHeight ?? 0.8);
    g.audio.sfx("heart_pop", { pos: a.pos });
    if (id === "prut") {
      g.audio.sfx(pick(["prut_a", "prut_d", "prut_fs"]), { pos: a.pos });
      a.toot?.(0.6);
    }
    yield* g.say(line, { mood: "happy" });
    a.feel("happy");
  }
  /** The big cat comes all the way down, so that somebody who is a metre tall can get their arms round his nose. */
  *snuggle(b, line) {
    const g = this.game,
      a = b.actor,
      p = g.player,
      s = this.cellar.spot("horn"),
      brain = b.brain,
      from = { x: b.pos.x, z: b.pos.z },
      at = (d, side = 0, up = 0) => [s.x + Math.sin(s.yaw) * d + Math.cos(s.yaw) * side, b.pos.y + up, s.z + Math.cos(s.yaw) * d - Math.sin(s.yaw) * side],
      step = (t) => ((b.pos.x = lerp(from.x, at(0.85)[0], t)), (b.pos.z = lerp(from.z, at(0.85)[2], t)));
    yield* g.scene(
      function* () {
        b.brain = null;
        b.held = true;
        a.sit = a.curl = 0;
        a.lookAt(null);
        a.face(s.yaw);
        a.nuzzle = 1;
        g.sched.run(over(beat(g, 1.1), step, ease.inOut));
        g.cam.cut(at(4, 2.9, 1.2), at(1.5, 0, 0.95), 44, 0.8);
        const way = p.walkTo(at(2.36)[0], at(2.36)[2], { speed: 2, near: 0.1, face: s.yaw + Math.PI }); // (in front of the rail)
        yield* until(() => way.done, 3);
        p.auto = null;
        p.yaw = s.yaw + Math.PI;
        g.hero.feel("love");
        g.hero.gesture("hug", { hold: true });
        a.feel("love");
        yield beat(g, 0.7);
        g.fx.hearts(v3(...at(2.1, 0, 0.5)), 5, 1);
        g.audio.sfx("heart_pop", { pos: a.pos });
        const purr = g.audio.sfx("horn_purr_loop", { loop: true, pos: a.pos, gain: 0.5 });
        try {
          yield* g.say(line, { mood: "love" });
          yield beat(g, 0.5);
        } finally {
          purr.stop(1);
        }
        g.hero.release("hug");
        a.nuzzle = 0;
        g.sched.run(over(beat(g, 1.1), (t) => step(1 - t), ease.inOut));
        yield beat(g, 0.5);
      }.call(this),
    );
    b.held = false;
    b.brain = brain;
    g.hero.feel("happy");
    a.feel("happy");
  }
  /** Walking into the cellar with a new friend already there: show them their new home. */
  *housewarming() {
    const g = this.game,
      list = (this.newHere ?? []).splice(0);
    for (const id of list) {
      if (g.did(`home_${id}`)) continue;
      g.mark(`home_${id}`);
      const b = this.lives[id].b,
        a = b.actor,
        c = this.cellar,
        o = c.spot("centre"),
        H = a.headHeight ?? 0.8,
        from = id === "sol" ? (c.spots.solView ?? o) : o, // (the stairs to the stage are in the way)
        brain = b.brain;
      yield* g.scene(
        function* () {
          b.stop();
          b.brain = null;
          if (id === "horn") (a.curl = 0), (a.sit = 1);
          a.facePoint(from);
          // The sheet flies off, the lamps are lit, things pop up out of the floor
          const w = yawTo(a.pos, from),
            at = (d, y) => [a.pos.x + Math.sin(w) * d, a.pos.y + y, a.pos.z + Math.cos(w) * d];
          g.cam.cut(at(7.6 + H * 0.5, 2.9 + H * 0.3), [a.pos.x, a.pos.y + 1.1 + H * 0.15, a.pos.z], 50);
          g.sched.run(g.cam.move(at(6 + H * 0.5, 2.1 + H * 0.3), [a.pos.x, a.pos.y + 0.9 + H * 0.2, a.pos.z], { time: 4.2, fov: 48 }));
          g.audio.sfx("cloth_flap", { gain: 0.7 });
          c.welcome?.(id, beat(g, 4.4));
          a.feel("surprised");
          yield beat(g, 1.3);
          for (let i = 0; i < 4; i++) g.audio.sfx(`stardust_${2 + i * 2}`, { gain: 0.4, delay: i * 0.45 });
          a.feel("joy");
          b.hop(id === "horn" || id === "fnug" ? 1.5 : 3.6);
          yield beat(g, 1.9);
          // Closer along the same line, which is known to be free
          const D = 1.15 + H * 1.55;
          g.cam.cut(at(D, H * 0.78), [a.pos.x, a.pos.y + H * 0.62, a.pos.z], 38);
          g.cam.film(D, 0.45);
          g.sched.run(g.cam.move(at(D * 0.9, H * 0.74), [a.pos.x, a.pos.y + H * 0.64, a.pos.z], { time: 6, fov: 37 }));
          a.gesture("cheer");
          g.audio.sfx("ui_star");
          g.fx.confetti(a.pos, 34, 1.6, 2.4);
          yield beat(g, 0.5);
          yield* g.say(`${id === "boble" ? "bob" : id}_home`, { mood: "joy" });
          yield beat(g, 0.4);
        }.call(this),
      );
      b.brain = brain;
    }
  }

  // --- The beginning ---------------------------------------------------------------------------
  *prologue() {
    yield* prologue(this);
  }
  *morning() {
    const g = this.game,
      s = this.shop,
      p = g.player,
      cam = g.cam,
      M = this.mormor,
      m = M.actor,
      nulle = this.pets.b.nulle;
    g.setSpace("shop");
    g.brush.owned = false;
    const mat = { x: s.origin.x - 0.75, z: s.origin.z - 0.15 };
    p.place(mat.x, mat.z, yawTo(mat, m.pos));
    cam.snap();
    m.knitting = 1;
    // Good morning
    yield* g.scene(
      function* () {
        const q = s.origin;
        cam.cut([q.x + 0.4, 2.5, 7.6], [q.x, 0.9, -1.2], 42);
        g.sched.run(cam.move([q.x + 0.2, 1.9, 5.4], [q.x, 0.8, -1.4], { time: 4.5, fov: 42 }));
        yield* g.fade(0, 1);
        g.audio.sfx("cloth_flap", { gain: 0.4 });
        g.hero.gesture("cheer", { speed: 0.6 });
        yield beat(g, 1.6);
        cam.two(m, g.hero, { side: -1, dist: 1.12, onto: 0.42 });
        m.knitting = 0;
        m.lookAt(() => p.pos);
        m.gesture("wave");
        yield* g.say("shop_1", { mood: "joy" });
      }.call(this),
    );
    g.setGoal({ icon: "carrot", x: s.spot("food").x, z: s.spot("food").z, space: "shop" });
    g.tell("shop_2", { prio: 2 });
    g.goalLine = "shop_2";
    // The carrot
    const later = g.sched.run(
      (function* () {
        g.ui.hint("move");
        yield* until(() => p.speed > 0.8 || g.near, 30);
        yield 0.5;
        g.ui.hint(null);
        yield* helpAct(g);
      })(),
    );
    yield* use(g, { pos: s.spot("food"), icon: "carrot", label: "Tag", r: 1.5 });
    later.cancel();
    g.ui.hint(null);
    const carrot = item("carrot", 1.15);
    const drop = hold(g, carrot, { rot: [0.3, 0, 0.4] });
    g.audio.sfx("rabbit_squeak", { pos: nulle.pos });
    g.fx.ring(p.pos, "#ffb066", 0.7, 0.6, 0.5);
    nulle.actor.hopStretch?.(1);
    nulle.hop(3);
    nulle.brain = null;
    nulle.stop();
    nulle.actor.lookAt(() => p.pos);
    yield* use(g, { pos: () => nulle.pos, icon: "carrot", label: "Giv", r: 1.5, h: 0.8 });
    drop();
    // Bite by bite, and then behind the ear: three times
    const care = this.pets.care;
    yield* care.feed({
      then: function* () {
        g.tell("shop_3", { prio: 2 });
        yield beat(g, 0.4);
        yield* care.scratch(3);
      },
    });
    // Dust that knows where it wants to go
    yield* g.scene(
      function* () {
        const rug = s.spot("hatch");
        cam.two(g.hero, nulle.actor, { side: -1, dist: 1.05, height: 0.6, onto: 0.6 }); // over his fence
        nulle.actor.feel("love");
        nulle.actor.gesture("cheer");
        nulle.hop(4);
        g.fx.hearts(nulle.pos, 6, 0.4);
        for (let i = 0; i < 40; i++) {
          const c = g.fx.next(),
            t = Math.random() * 6.28;
          g.fx.add({ x: nulle.pos.x, y: nulle.pos.y + 0.4, z: nulle.pos.z, vx: Math.cos(t) * 1.2, vy: 1.6 + Math.random(), vz: Math.sin(t) * 1.2, drag: 1.4, life: 2.2 + Math.random(), size: 0.17, tile: i % 3 ? TILE.spark : TILE.star, add: 1, twinkle: 6, r: c.r, gg: c.g, b: c.b, spin: 3, delay: Math.random() * 0.5, home: rug, homeY: 0.02, late: true });
        }
        for (let i = 0; i < 6; i++) g.audio.sfx(`stardust_${i + 1}`, { delay: i * 0.12, gain: 0.6 });
        g.hero.lookAt(() => ({ x: p.pos.x, y: p.pos.y + 1.6, z: p.pos.z + 0.5 }));
        yield* g.say("shop_4", { mood: "love", actor: m });
        // … down through the floor
        cam.cut([rug.x + 1.6, 1.5, rug.z + 2.6], [rug.x, 0.1, rug.z], 38, 0);
        yield beat(g, 1.1);
        g.audio.sfx("heartbeat", { pos: rug });
        g.audio.sfx("mos_giggle_1", { pos: rug, gain: 0.35, rate: 1.7 });
        g.cam.shake(0.25);
        s.muffins?.(false); // … and while everybody looks at the floor
        s.bump?.(1, 0.5);
        yield* over(beat(g, 0.5), (t) => s.bump?.(1, 0.55 * Math.sin(Math.PI * t)));
        g.hero.gesture("gasp");
        cam.close(m, { yaw: 0.35, dist: 1.05 });
        m.facePoint(p.pos);
        m.feel("guilty");
        yield* g.say("shop_5", { mood: "guilty" });
        yield beat(g, 0.3);
        m.feel("surprised");
        m.gesture("gasp");
        const plate = s.spots.muffins;
        if (plate) cam.cut([plate.x - 0.7, plate.y + 0.75, plate.z + 1.75], [plate.x + 0.28, plate.y - 0.02, plate.z + 0.2], 36);
        yield* g.say("shop_6", { mood: "surprised" });
        // A detective in a cardigan
        const trail = this.crumbs();
        cam.close(m, { yaw: 0.35, dist: 1.05 });
        m.gesture("point");
        g.sched.run(g.say("shop_7", { mood: "sly" }));
        yield* atWord(g, 2); // krummer
        if (trail.length) {
          // Down on the floor, where thieves leave their traces
          const [c, , , d] = trail;
          cam.cut([c.x + 0.5, 0.36, c.z - 0.12], [d.x, 0.02, d.z], 40);
          g.sched.run(cam.move([c.x - 0.45, 0.33, c.z + 0.08], [rug.x + 0.6, 0.02, rug.z - 0.9], { time: beat(g, 3.2), fov: 40 }));
          for (const [i, q] of trail.entries()) g.fx.burst(q, 5, { y: 0.1, tile: TILE.spark, color: "#ffd884", size: 0.1, add: 1, speed: 0.6, delay: 0.15 * i });
        }
        yield* atWord(g, 8); // så finder vi …
        cam.close(m, { yaw: 0.35, dist: 0.95 });
        yield* until(() => !g.talking, 4);
        yield beat(g, 0.3);
      }.call(this),
    );
    // The muffin thief left a trail
    g.goalLine = "shop_7";
    yield* this.trail();
    const rug = s.spot("hatch");
    yield* use(g, { pos: rug, icon: "look", label: "Kig", r: 1.4 });
    yield* g.scene(
      function* () {
        g.hero.gesture("brush", { speed: 0.8 });
        m.facePoint(p.pos);
        m.gesture("gasp");
        cam.close(m, { yaw: 0.35, dist: 1.1 });
        g.sched.run(g.say("shop_8", { mood: "scared" }));
        yield* atWord(g, 2);
        g.audio.sfx("rug");
        cam.cut([rug.x + 0.6, 2.6, rug.z + 3.4], [rug.x, 0.2, rug.z - 0.1], 40);
        yield* over(beat(g, 0.9), (t) => s.rug?.(t), ease.inOut);
        yield* until(() => !g.talking, 4);
        g.mark("rug");
        g.audio.sfx("muffin_chirp_2", { pos: rug, gain: 0.35 });
        yield beat(g, 0.8);
        cam.close(m, { yaw: -0.4, dist: 1.05 });
        yield* g.say("shop_9", { mood: "guilty" });
        yield beat(g, 0.4);
        g.hero.gesture("cheer");
        cam.close(m, { yaw: -0.4, dist: 0.88, seconds: 1.4 }); // closer: this is a secret
        yield* g.say("shop_10", { mood: "happy", gesture: "shh" });
      }.call(this),
    );
    g.goalLine = "shop_10";
    yield* use(g, { pos: rug, icon: "hatch", label: "Ned", r: 1.4 });
    yield* this.down();
  }
  /** From an empty plate to the edge of a rug. */
  crumbs() {
    for (const c of this.cookies ?? []) c.removeFromParent();
    const s = this.shop,
      pts = [1, 2, 3, 4, 5, 6, 7].map((i) => s.spots[`crumb${i}`]).filter(Boolean);
    this.cookies = pts.map((q) => {
      const c = item("cookie", 0.6);
      c.position.set(q.x, q.y + 0.03, q.z);
      this.game.root.add(c);
      return c;
    });
    return pts;
  }
  /** Eat your way along the crumbs. */
  *trail() {
    const g = this.game,
      pts = this.crumbs(),
      meshes = this.cookies;
    let i = 0;
    try {
      while (i < pts.length) {
        const q = pts[i],
          c = meshes[i];
        g.setGoal({ icon: "muffin", x: q.x, z: q.z, space: "shop", count: i, total: 0 });
        want(g, { pos: q, r: 0.4, space: "shop" });
        yield (dt) => {
          c.position.y = q.y + 0.07 + 0.05 * Math.sin(g.time * 5);
          c.rotation.y += dt * 2;
          if (Math.random() < dt * 5) g.fx.add({ x: q.x, y: q.y + 0.1, z: q.z, vy: 0.4, life: 0.7, size: 0.1, tile: TILE.spark, color: "#ffd884", add: 1 });
          return flat(q, g.player.pos) < 0.75;
        };
        g.audio.sfx(`stardust_${i + 1}`, { gain: 0.6 });
        g.fx.burst(q, 6, { y: 0.1, tile: TILE.crumb, color: "#d99a50", size: 0.07, add: 0, g: 6, speed: 1.6 });
        c.removeFromParent();
        i++;
      }
    } finally {
      for (const c of meshes) c.removeFromParent();
      want(g, null);
      g.setGoal(null);
    }
  }

  *firstCellar() {
    const g = this.game,
      c = this.cellar,
      p = g.player,
      cam = g.cam,
      mu = g.muffin,
      f = mu.actor,
      M = this.mormor,
      m = M.actor;
    c.muffin?.(true);
    const hide = c.spots.lampHide ?? c.spot("muffin");
    mu.on = true;
    mu.mode = "scene";
    mu.space = "cellar";
    mu.place(hide.x, hide.z, yawTo(hide, p.pos), hide.y, "cellar");
    f.shown = true;
    c.cosy !== undefined && (c.cosy = 0.25);
    const dim = c.dim;
    yield* g.scene(
      function* () {
        const e = p.pos.clone(),
          o = c.spot("centre");
        // The first look at it all: a small person in a very big cave
        g.hero.lookAt(v3(o.x, 4, o.z - 8));
        cam.cut([e.x + 1.2, 2.1, e.z + 1.9], [o.x + 0.6, 2.1, o.z - 7], 54);
        g.sched.run(cam.move([e.x - 0.3, 1.5, e.z + 0.4], [o.x, 2.3, o.z - 8], { time: beat(g, 4.6), fov: 50 }));
        yield beat(g, 0.5);
        // On an upright phone the lens sees a narrow slice of the cave: stay in it
        const z = o.z + 4.4,
          x = cam.portrait ? e.x - 0.3 + ((o.x - e.x + 0.3) * (e.z + 0.4 - z)) / (e.z + 8.4 - o.z) - 0.3 : o.x + 2.2;
        const walk = p.walkTo(x, z, { speed: 1.5 });
        yield () => walk.done || g.fast;
        g.hero.feel("surprised");
        yield beat(g, 1.4);
        g.hero.gesture("think");
        g.audio.sfx("muffin_chirp_1", { pos: hide });
        yield beat(g, 0.9);
        g.hero.lookAt(null);
        p.yaw = yawTo(p.pos, hide);
        cam.close(f, { yaw: 0.2, dist: 1.5, height: 0.0, fov: 32 });
        f.feel("sly");
        yield* g.say("cel_1", { mood: "surprised" });
        // He bounces over and inspects the boots: seen from down there, right beside them
        const sx = Math.sin(p.yaw),
          sz = Math.cos(p.yaw),
          by = (ahead, side, up) => v3(p.pos.x + sx * ahead + sz * side, p.pos.y + up, p.pos.z + sz * ahead - sx * side),
          at = by(0.75, 0, 0);
        cam.cut(by(-1, 0.8, 0.34), by(5, 0, 0.6), 40);
        let coming = true;
        g.sched.run(
          until((dt) => {
            if (coming && cam.shot) cam.shot.look.lerp(v3(f.pos.x, p.pos.y + 0.46, f.pos.z), 1 - Math.exp(-7 * dt));
            return !coming;
          }, 6),
        );
        g.hero.lookAt(() => f.pos);
        yield mu.go(at.x, at.z, { speed: 2.4, near: 0.2, timeout: g.fast ? 0.02 : 4 });
        coming = false;
        f.facePoint(p.pos);
        f.lookAt(() => by(0.1, 0, 0.12));
        g.hero.gesture("gasp");
        yield beat(g, 0.4);
        // Nose to toe
        g.sched.run(cam.portrait ? cam.move(by(-1, 0.85, 0.36), by(0.42, 0, 0.42), { time: beat(g, 1.4), fov: 45 }) : cam.move(by(-0.5, 0.95, 0.38), by(0.42, 0, 0.36), { time: beat(g, 1.4), fov: 38 }));
        f.gesture("nod");
        yield* g.say("cel_2", { mood: "happy" });
        g.audio.sfx("muffin_munch", { pos: f.pos });
        yield beat(g, 0.4);
        f.lookAt(() => g.hero.pos);
        cam.two(f, g.hero, { side: -1, dist: cam.portrait ? 0.82 : 0.95, onto: 0.5 });
        g.hero.gesture("laugh");
        yield* g.say("cel_3", { mood: "sad" });
      }.call(this),
    );
    // One last muffin
    mu.mode = "follow";
    const t = c.spots.table ?? c.spot("centre");
    yield* use(g, { pos: t, icon: "muffin", label: "Tag", r: 1.6 });
    c.muffin?.(false);
    const cake = item("muffin", 1.25),
      drop = hold(g, cake, { rot: [0.2, 0, 0], at: [0, 0.02, 0.07] });
    g.audio.sfx("ui_star");
    f.feel("love");
    mu.hop(4);
    yield* use(g, { pos: () => f.pos, icon: "muffin", label: "Giv", r: 1.7, h: 0.9 });
    yield* g.scene(
      function* () {
        mu.mode = "scene";
        mu.stop();
        meet(g, f);
        cam.two(g.hero, f, { side: 1, dist: 1.1, onto: 0.6 });
        g.hero.gesture("give");
        yield beat(g, 0.5);
        drop();
        yield* toss(g, cake, p.pos.clone().add(v3(0, 0.6, 0)), f.pos.clone().add(v3(0, 0.4, 0)), { time: 0.45, height: 0.7 });
        g.audio.sfx("muffin_munch", { pos: f.pos });
        f.hopStretch(1.6);
        g.fx.burst(f.pos, 18, { y: 0.4, tile: TILE.crumb, color: "#d99a50", size: 0.07, add: 0, g: 6 });
        yield beat(g, 0.6);
        cam.close(f, { yaw: 0.25, dist: 1.25, height: -0.05 });
        f.feel("joy");
        f.gesture("cheer");
        g.fx.confetti(f.pos, 40, 1.4, 2);
        g.audio.sting("sting_friend", { duck: 0.3 });
        yield* g.say("cel_4", { mood: "joy" });
        g.friend("muffin");
        // Mormor comes down the ladder
        const l = c.spot("ladder");
        M.place(l.x, l.z, l.yaw ?? 0, l.y, "cellar");
        m.shown = true;
        m.knitting = 0;
        const to = v3(p.pos.x + 1.5, 0, p.pos.z + 0.4);
        cam.cut([p.pos.x + 0.6, p.pos.y + 1.25, p.pos.z + 4.2], [p.pos.x + 0.7, p.pos.y + 0.7, p.pos.z], 38);
        yield M.go(to.x, to.z, { speed: 1.5, near: 0.3, timeout: g.fast ? 0.02 : 6 });
        m.facePoint(p.pos);
        p.yaw = yawTo(p.pos, m.pos);
        g.hero.lookAt(() => m.pos);
        cam.two(m, g.hero, { side: 1, dist: 1.15, onto: 0.4 });
        yield* g.say("cel_5", { mood: "happy", gesture: "laugh" });
        yield* g.say("cel_6", { mood: "sly", gesture: "shh" });
        // Six empty homes
        if (c.cosy !== undefined) c.cosy = 0.7;
        const k = c.spot("centre"),
          q = (id) => c.spots[id] ?? k;
        g.mood.tune = { set: "cellar", gains: { cellar_base: 0.8 } };
        yield* all(
          g.say("cel_7", { mood: "sad" }),
          cam.fly(["mos", "sol", "boble", "prut", "fnug", "horn"].map((id, i) => [[lerp(k.x, q(id).x, 0.18), 1.7, lerp(k.z, q(id).z, 0.18)], [q(id).x, 0.7, q(id).z]]), { time: beat(g, 8), fov: 48 }),
        );
        cam.close(m, { yaw: 0.3, dist: 1.1 });
        yield* g.say("cel_8", { mood: "sad", gesture: "talk1" });
        cam.close(f, { yaw: -0.3, dist: 1.4 });
        f.gesture("cheer");
        yield* g.say("cel_9", { mood: "joy" });
        cam.two(m, g.hero, { side: -1, dist: 1.1, onto: 0.4 });
        yield* g.say("cel_10", { mood: "happy", gesture: "laugh" });
        // The brush
        g.sched.run(g.say("cel_11", { mood: "love", gesture: "give" }));
        yield beat(g, 1.3);
        cam.close(g.hero, { yaw: 0.3, dist: 1.25, height: -0.12, fov: 36, down: -0.2 });
        g.brush.owned = true;
        g.brush.inHand = true;
        g.hero.feel("joy");
        g.hero.gesture("cheer", { speed: 0.8 });
        g.audio.sting("sting_power", { duck: 0.2 });
        g.fx.burst(v3(p.pos.x, p.pos.y + 1, p.pos.z), 50, { speed: 4, tile: [TILE.star, TILE.spark, TILE.splat], size: 0.26, life: 1.4 });
        g.fx.ring(p.pos, "#ffe27a", 2.4, 0.9, 1);
        yield* until(() => !g.talking, 6);
        yield beat(g, 0.5);
        g.brush.inHand = false;
        g.mark("brush");
        cam.two(m, g.hero, { side: 1, dist: 1.05, onto: 0.35 });
        g.shell = true;
        g.audio.sfx("conch", { gain: 0.6 });
        yield* g.say("cel_12", { mood: "happy", gesture: "give" });
        cam.close(m, { yaw: 0.2, dist: 0.95 });
        yield* g.say("cel_13", { mood: "sly", gesture: "shh" });
        g.mood.tune = null;
      }.call(this),
    );
    c.cosy !== undefined && (c.cosy = 1);
    void dim;
    mu.mode = "follow";
    g.shell = g.bookOwned = true;
    g.ui.toast({ ic: "book", text: "Din bog", sub: "Her bor dine venner" });
    this.story.apply();
    // Home again behind the counter, when nobody looks
    const back = () => {
      M.at(this.shop.spot("mormor"));
      M.space = "shop";
      m.knitting = 1;
      m.wasNear = undefined;
    };
    const off = g.on("space", (id) => {
      if (id !== "cellar") {
        back();
        off();
      }
    });
  }

  /** The first steps into the drawing. */
  *firstHill() {
    const g = this.game,
      p = g.player,
      cam = g.cam,
      o = this.outside;
    g.goalLine = "cel_13";
    if (g.space.id === "cellar") yield* until(() => g.space.id !== "cellar" || flatReach(g, this.cellar.spot("ladder"), "up"), 1e9);
    g.setGoal({ icon: "door", x: this.shop.spot("doorIn").x, z: this.shop.spot("doorIn").z, space: "shop" });
    want(g, { pos: this.shop.spot("doorIn"), press: "act", r: 1.2, space: "shop" });
    this.story.locked = false;
    const leave = heard(g, "out");
    yield* leave;
    want(g, null);
    g.setGoal(null);
    g.mark("outside");
    g.circleOff = true;
    g.circle = 0;
    g.mood.tune = { set: null };
    yield* g.scene(
      function* () {
        p.place(o.x, o.z, o.yaw);
        g.muffin.place(o.x + 1.15, o.z + 1.9, 0);
        g.muffin.mode = "stay";
        // Through the doorway, under the beam and up: a whole island that nobody has coloured in
        const d = this.outDoor,
          view = (z, up, far, to) => [[d.x, d.y + up, d.z + z], [d.x, d.y + to, d.z + far]];
        cam.cut(...view(-0.15, 1.5, 7, 0.9), 60);
        yield beat(g, 0.8);
        g.sched.run(cam.fly([view(-0.15, 1.5, 7, 0.9), view(0.9, 1.6, 8, 0.8), view(1.8, 1.8, 9.5, 0.5), view(2.7, 3.1, 11.5, -0.4)], { time: beat(g, 5.2), fov: 60 }));
        yield* walk(g, o.x, o.z + 3.9, { speed: 1.2 });
        yield beat(g, 1.9);
        // What …?
        p.place(o.x, o.z + 0.5, o.yaw);
        g.muffin.place(o.x + 0.85, o.z + 0.75, 0);
        cam.cut([o.x + 1.5, p.pos.y + 1.1, o.z + 3.7], [o.x + 0.2, p.pos.y + 0.7, o.z + 0.5], 40);
        g.hero.gesture("gasp");
        yield beat(g, 1.2);
        g.muffin.mode = "follow";
        cam.cut([o.x + 3.3, p.pos.y + 2.2, o.z + 5.4], [o.x, p.pos.y + 0.5, o.z + 0.6], 42);
        yield* walk(g, o.x + 0.2, o.z + 1.8, { speed: 1.5 });
        // The first footstep of colour
        g.circleOff = false;
        g.circleBonus = 4;
        g.audio.sfx("color_wave", { gain: 0.7 });
        g.audio.sting("sting_power", { duck: 0.4 });
        g.fx.ring(p.pos, "#ffe27a", 4, 0.1, 1.2);
        g.fx.burst(p.pos, 40, { y: 0.1, speed: 5, tile: [TILE.petal, TILE.star, TILE.splat], size: 0.22, life: 1.4, add: 0.3 });
        g.mood.tune = null;
        g.hero.gesture("cheer");
        g.muffin.cheer();
        yield* g.say("hill_1", { far: true });
        yield beat(g, 0.4);
      }.call(this),
    );
    // Swing it!
    g.goalLine = "hill_2";
    g.tell("hill_2", { prio: 2 });
    g.ui.hint("act");
    let n = 0;
    want(g, { press: "act" });
    while (n < 3) {
      yield* heard(g, "paint");
      n++;
      if (n === 1) g.ui.hint(null);
    }
    want(g, null);
    g.muffin.cheer();
    yield* g.say("hill_3");
    yield beat(g, 1.4);
    yield* this.story.lessons.bush();
    g.mark("hill");
  }
}
function* helpAct(g) {
  yield () => !!g.near;
  g.ui.hint("act");
}
function flatReach(g, spot) {
  want(g, { pos: spot, press: "act", r: 1.2, space: "cellar" });
  if (!g.goal) g.setGoal({ icon: "up", x: spot.x, z: spot.z, space: "cellar" });
  return false;
}
export { reach };
