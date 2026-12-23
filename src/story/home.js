// The pet shop on the hill and the secret under its floor: the beginning of the story, and the
// place everybody comes back to.
import * as THREE from "three";
import { Room } from "../world/rooms.js";
import { PlainRoom, fillSpots } from "../world/standin.js";
import { wander } from "../game/body.js";
import { item, hold, toss } from "../game/items.js";
import { use, reach, heard, walk, meet, want, beat, flat, yawTo, all, over, until, ease, lerp, damp, TILE, v3, pick } from "./kit.js";
import { Pets } from "./pets.js";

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
    g.act({ space: "shop", pos: this.mormor.pos, r: 1.6, icon: "talk", label: "Mormor", when: () => g.did("brush") && !g.talking, run: () => this.chat() });
    if (s.spots.book) g.act({ space: "shop", pos: s.spot("book"), r: 1.3, icon: "book", label: "Bogen", when: () => g.bookOwned, run: () => g.ui.toggleBook() });
    if (s.spots.wardrobe) g.act({ space: "shop", pos: s.spot("wardrobe"), r: 1.4, icon: "mirror", label: "Tøj", when: () => g.did("brush"), run: () => this.story.dressUp() });
  }
  /** Out through the door: the island opens up in front of you. */
  *goOut() {
    const g = this.game,
      o = this.outDoor,
      s = this.outside,
      sx = Math.sin(o.yaw),
      sz = Math.cos(o.yaw);
    const step = () => {
      g.cam.cut([o.x + sx * 0.55 - sz * 0.75, o.y + 1.75, o.z + sz * 0.55 + sx * 0.75], [o.x + sx * 7, o.y + 0.25, o.z + sz * 7], 50);
      g.player.walkTo(o.x + sx * 5.6, o.z + sz * 5.6, { speed: 2.6, near: 0.3 });
    };
    yield* g.enter("island", s, { yaw: s.yaw, before: g.fast ? null : step });
    if (g.fast) return;
    const free = g.player.lock();
    try {
      yield* until(() => !g.player.auto, 1.6);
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
        const y = g.player.pos.y,
          from = gr.yard;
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
          g.cam.two(g.hero, g.muffin.actor, { side: 1, dist: 1.1, onto: 0.6 });
          yield* g.say("yard_1", { mood: "joy" });
        } else yield beat(g, 0.5);
      }.call(this),
    );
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
  *chat() {
    const g = this.game,
      m = this.mormor.actor;
    meet(g, m);
    this.talkN = (this.talkN ?? (Math.random() * 4) | 0) + 1;
    const id = ["mor_1", "mor_2", "mor_3", "mor_4", "mor_5"][this.talkN % 5];
    m.knitting = 0;
    if (id === "mor_5") {
      g.hero.gesture("hug");
      m.gesture("hug");
      g.fx.hearts(m.pos, 5, 0.9);
    } else m.gesture(pick(["talk1", "talk2"]));
    yield* g.say(id, { mood: id === "mor_5" ? "love" : "happy" });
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
    b.stop();
    meet(g, a);
    g.hero.gesture(id === "fnug" || id === "horn" ? "hug" : "pet");
    a.feel("love");
    a.gesture(id === "fnug" ? "hug" : "cheer");
    g.stats.pets++;
    yield 0.4;
    g.fx.hearts(a.pos, 5, a.headHeight ?? 0.8);
    g.audio.sfx("heart_pop", { pos: a.pos });
    this.said ||= {};
    const n = (this.said[id] = (this.said[id] ?? 0) + 1);
    if (id === "prut") {
      g.audio.sfx(pick(["prut_a", "prut_d", "prut_fs"]), { pos: a.pos });
      a.toot?.(0.6);
    }
    yield* g.say(`c_${id}_${1 + (n % 2)}`, { mood: "happy" });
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
    const g = this.game,
      st = this.story,
      gr = g.world.ground,
      cam = g.cam;
    const saved = [...gr.owned];
    yield* g.scene(
      function* () {
        g.hero.shown = false;
        g.muffin.actor.shown = false;
        g.muffin.on = false;
        g.setSpace("island");
        g.player.place(0, 1, 0);
        g.circleOff = true;
        g.circle = 0;
        gr.owned.fill(1);
        gr.rebuild();
        g.mood.hour = 10.2;
        g.mood.snapLight = true;
        g.mood.tune = { set: "title" };
        g.skyColour = 1;
        yield* all(g.fade(0, 1.2), all(
          g.say("pro_1"),
          cam.fly([[[70, 88, 262], [10, 6, 30]], [[20, 72, 214], [0, 12, 10]], [[-34, 58, 172], [-10, 16, 0]]], { time: beat(g, 7), fov: 42 }),
        ));
        // Three glimpses of three somebodies
        const m = st.monsters;
        yield* all(
          g.say("pro_2"),
          (function* () {
            const mos = m.mos,
              boble = m.boble,
              sol = m.sol;
            if (mos) {
              mos.place(-128.5, 27, 1.0);
              mos.actor.hide = 0;
              mos.actor.gesture("wave");
            }
            cam.cut([-116, 14.2, 38], [-128, 12.9, 27], 40);
            g.sched.run(cam.move([-117.5, 14, 36], [-128, 12.8, 27], { time: 6 }));
            yield* atWord(g, 5);
            mos?.place(0, 0, 0, -50);
            if (boble) boble.place(226, 26, -1.2, 2.2);
            cam.cut([214, 3.2, 34], [228, 3.4, 26], 40);
            g.sched.run(cam.move([215, 3.6, 33], [228, 3.6, 26], { time: 6 }));
            yield* atWord(g, 10);
            boble?.place(0, 0, 0, -50);
            cam.cut([78, 13.5, 146], [100, 6.5, 122], 44);
            if (sol) {
              sol.place(72, 112, 1.5);
              let t = 0;
              const rib = g.fx.ribbon({ points: 40, width: 0.9, life: 0.8, rainbow: false, color: "#ffd23c" });
              yield* until((dt) => {
                t += dt;
                const x = 74 + t * 15,
                  z = 116 + Math.sin(t * 5) * 7;
                sol.place(x, z, Math.PI / 2 - Math.cos(t * 5) * 1.1);
                sol.actor.pos.y += Math.abs(Math.sin(t * 13)) * 0.7 + 0.4;
                rib.push(x, sol.actor.pos.y + 0.5, z, 1);
                return t > 3.2 || !g.talking;
              }, beat(g, 3.4));
              rib.remove?.();
              sol.place(0, 0, 0, -50);
            }
          })(),
        );
        // Hr. Grå does not care for petals
        const gr0 = st.graa;
        gr0.place(26, 45, -2.2);
        gr0.space = "island";
        const a = gr0.actor;
        a.feel("angry");
        cam.close(a, { yaw: 0.5, dist: 1.55, height: 0.02, fov: 34 });
        g.mood.tune = { set: "graa" };
        for (let i = 0; i < 7; i++) g.fx.add({ x: a.pos.x - 1.4 + Math.random(), y: a.pos.y + 1.9 + Math.random() * 0.5, z: a.pos.z + 0.3, vx: 0.45, vy: -0.25, sway: 0.7, life: 4.5, delay: i * 0.35, size: 0.12, tile: TILE.petal, color: pick(["#ff8fb0", "#ffd23c", "#ff6f6f"]), spin: 2 });
        yield beat(g, 0.4);
        a.gesture("no");
        yield* g.say("pro_3");
        a.gesture("point");
        g.audio.sfx("machine_horn", { gain: 0.35 });
        yield beat(g, 0.7);
        // The vacuum cleaners
        const ds = st.introDrones;
        const loop = g.audio.sfx("vacuum_loop", { loop: true, gain: 0.5 });
        let on = true;
        ds.forEach((d, i) => {
          d.space = "island";
          d.held = true;
          d.actor.scan = 1;
          d.brain = null;
          d.t0 = i * 0.7;
        });
        const path = [v3(60, 40, -10), v3(20, 34, 26), v3(-30, 30, 34), v3(-80, 28, 40), v3(-130, 27, 36)];
        const curve = new THREE.CatmullRomCurve3(path);
        g.sched.run(
          (function* () {
            let t = 0;
            yield (dt) => {
              t += dt * 0.11;
              ds.forEach((d, i) => {
                const k = Math.max(0, Math.min(0.999, t - i * 0.035)),
                  q = curve.getPointAt(k),
                  w = curve.getTangentAt(k);
                d.actor.pos.set(q.x + (i - 1) * 2.4, q.y + Math.sin(t * 40 + i) * 0.2, q.z + (i % 2) * 3);
                d.actor.yaw = Math.atan2(w.x, w.z);
              });
              return !on;
            };
          })(),
        );
        yield* all(
          g.say("pro_4"),
          (function* () {
            cam.cut([36, 37, 22], [58, 40, -8], 44);
            g.sched.run(cam.move([4, 35, 40], [22, 33, 24], { time: 3.4 }));
            yield* atWord(g, 5);
            gr.startWave(60, -20, { regions: ["hill", "forest"], radius: 260, speed: 90, to: 0 });
            g.skyColour = 0.4;
            cam.cut([-66, 46, 74], [-112, 14, 26], 48);
            g.audio.sfx("sketch_wipe");
            yield* atWord(g, 9);
            gr.startWave(150, 40, { regions: ["meadow", "beach"], radius: 190, speed: 90, to: 0 });
            cam.cut([120, 34, 176], [92, 6, 112], 48);
            g.audio.sfx("sketch_wipe");
            yield* atWord(g, 13);
            gr.startWave(120, -60, { radius: 330, speed: 120, to: 0 });
            cam.cut([20, 60, -40], [-60, 34, -100], 50);
            g.skyColour = 0;
            g.audio.sfx("sketch_wipe");
          })(),
        );
        yield beat(g, 0.6);
        on = false;
        loop.stop(0.8);
        gr0.place(0, 0, 0, -50);
        for (const d of ds) d.actor.shown = false;
        g.mood.tune = { set: "explore", gains: { explore_pencil: 0.8 } };
        g.mood.quietAmb = true;
        yield* all(g.say("pro_5"), cam.fly([[[-30, 54, 168], [0, 10, 0]], [[0, 74, 214], [0, 4, 0]]], { time: beat(g, 6.5), fov: 42 }));
        // Home
        g.circleOff = false;
        g.circleSize = 15;
        g.mood.quietAmb = false;
        g.mood.tune = { set: "title" };
        yield* all(g.say("pro_6"), cam.fly([[[13, 33, 46], [0, 26.5, 0]], [[7, 27.8, 21], [0, 26.2, -2]]], { time: beat(g, 5.5), fov: 38 }));
        yield* g.fade(1, 0.8, "#f4efe2");
      }.call(this),
      { frame: false },
    );
    // Whatever was skipped: put the world back exactly as it is now.
    gr.waves.length = 0;
    gr.owned.set(saved);
    gr.rebuild();
    st.graa.place(0, 0, 0, -50);
    st.graa.space = "none";
    for (const d of st.introDrones) d.remove();
    for (const id of ["mos", "boble", "sol"]) st.monsters[id]?.place(0, 0, 0, -50);
    g.skyColour = null;
    g.circleSize = null;
    g.mood.hour = null;
    g.mood.tune = null;
    g.mood.quietAmb = false;
    g.hero.shown = true;
    g.engine.post.u.uFade.value = 1;
    g.mark("prologue");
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
    p.place(s.spot("doorIn").x - 0.6, s.spot("doorIn").z - 1.2, Math.PI);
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
        cam.two(m, g.hero, { side: -1, dist: 1.05, onto: 0.3 });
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
    // Nibble, nibble
    const free = p.lock();
    meet(g, nulle.actor);
    g.hero.gesture("give");
    yield 0.5;
    const mouth = v3(nulle.pos.x, nulle.pos.y + 0.22, nulle.pos.z).lerp(p.pos, 0.28);
    mouth.y = nulle.pos.y + 0.24;
    carrot.rotation.set(1.5, 0, yawTo(p.pos, nulle.pos));
    g.sched.run(toss(g, carrot, p.pos.clone().add(v3(0, 0.5, 0)), mouth, { time: 0.4, height: 0.15, spin: 0, keep: true }));
    nulle.actor.eat = 1;
    for (let i = 0; i < 4; i++) {
      yield beat(g, 0.42);
      g.audio.sfx(["rabbit_munch_1", "rabbit_munch_2", "rabbit_munch_3"], { pos: nulle.pos });
      carrot.scale.multiplyScalar(0.78);
      g.fx.burst(mouth, 4, { y: 0, tile: TILE.crumb, color: "#ff8a2b", size: 0.06, speed: 1, g: 6, add: 0 });
    }
    carrot.removeFromParent();
    nulle.actor.eat = 0;
    free();
    g.tell("shop_3", { prio: 2 });
    g.goalLine = "shop_3";
    // Behind the ear: three times
    yield* this.pets.strokes("nulle", 3);
    // Dust that knows where it wants to go
    yield* g.scene(
      function* () {
        const rug = s.spot("hatch");
        cam.two(g.hero, nulle.actor, { side: 1, dist: 1.2 });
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
        if (plate) cam.cut([plate.x + 0.9, plate.y + 0.75, plate.z + 1.5], [plate.x, plate.y, plate.z], 34);
        yield* g.say("shop_6", { mood: "surprised" });
        cam.two(m, g.hero, { side: 1, dist: 1.1, onto: 0.35 });
        m.gesture("point");
        yield* g.say("shop_7", { mood: "sly" });
      }.call(this),
    );
    // The muffin thief left a trail
    g.goalLine = "shop_7";
    yield* this.trail();
    const rug = s.spot("hatch");
    yield* use(g, { pos: rug, icon: "look", label: "Kig", r: 1.4 });
    yield* g.scene(
      function* () {
        cam.two(m, g.hero, { side: 1, dist: 1.25, onto: 0.6 });
        g.hero.gesture("brush", { speed: 0.8 });
        m.facePoint(p.pos);
        m.gesture("gasp");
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
        cam.two(m, g.hero, { side: -1, dist: 1.1, onto: 0.4 });
        yield* g.say("shop_10", { mood: "happy", gesture: "shh" });
      }.call(this),
    );
    g.goalLine = "shop_10";
    yield* use(g, { pos: rug, icon: "hatch", label: "Ned", r: 1.4 });
    yield* this.down();
  }
  /** Eat your way along the crumbs. */
  *trail() {
    const g = this.game,
      s = this.shop,
      pts = [1, 2, 3, 4, 5, 6, 7].map((i) => s.spots[`crumb${i}`]).filter(Boolean),
      meshes = pts.map((q) => {
        const c = item("cookie", 0.6);
        c.position.set(q.x, q.y + 0.03, q.z);
        g.root.add(c);
        return c;
      });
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
        const walk = p.walkTo(o.x + 2.2, o.z + 4.4, { speed: 1.5 });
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
        // He bounces over and inspects the boots
        cam.two(g.hero, f, { side: 1, dist: 1.25 });
        const at = v3(p.pos.x + Math.sin(p.yaw) * 0.75, 0, p.pos.z + Math.cos(p.yaw) * 0.75);
        yield mu.go(at.x, at.z, { speed: 2.4, near: 0.2, timeout: g.fast ? 0.02 : 4 });
        f.facePoint(p.pos);
        g.hero.gesture("gasp");
        g.hero.lookAt(() => f.pos);
        yield beat(g, 0.5);
        f.gesture("nod");
        cam.cut([p.pos.x + Math.cos(p.yaw) * 1.3 + Math.sin(p.yaw) * 0.8, p.pos.y + 0.35, p.pos.z - Math.sin(p.yaw) * 1.3 + Math.cos(p.yaw) * 0.8], [p.pos.x + Math.sin(p.yaw) * 0.35, p.pos.y + 0.28, p.pos.z + Math.cos(p.yaw) * 0.35], 34);
        yield* g.say("cel_2", { mood: "happy" });
        g.audio.sfx("muffin_munch", { pos: f.pos });
        yield beat(g, 0.4);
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
        g.muffin.beside();
        g.hero.gesture("gasp");
        cam.fly && cam.cut([o.x + 1.6, p.pos.y + 1.2, o.z + 3.4], [o.x, p.pos.y + 0.7, o.z], 40);
        yield beat(g, 1.1);
        cam.cut([o.x - 1.5, p.pos.y + 1.6, o.z - 3.4], [o.x + 6, p.pos.y - 2.2, o.z + 40], 50);
        yield beat(g, 1.7);
        cam.cut([o.x + 3.6, p.pos.y + 2.3, o.z + 5.6], [o.x, p.pos.y + 0.45, o.z], 40);
        yield* walk(g, o.x + 0.2, o.z + 1.6, { speed: 1.5 });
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
/** Wait until a certain word of the present line is being said. */
export function* atWord(g, i) {
  if (g.fast) return;
  let heard = !!g.talking,
    quiet = 0;
  yield* until((dt) => {
    const t = g.talking;
    if (!t) return heard || (quiet += dt) > 0.4; // a line that was just sent off begins in a moment
    heard = true;
    const w = t.v?.words,
      dur = t.dur ?? 4;
    const at = w?.[i]?.[0] ?? (dur * i) / Math.max(1, t.n ?? 12);
    return t.t >= at - 0.05;
  }, 12);
}
export { reach };
