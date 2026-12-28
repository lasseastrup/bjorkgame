// The storyteller: decides what happens next. Each chapter is a coroutine in its own file.
import * as THREE from "three";
import { G } from "../render/globals.js";
import { Place } from "../world/place.js";
import { Drones } from "../game/drones.js";
import { Home, YARD } from "./home.js";
import { Title } from "./title.js";
import { Lessons } from "./lessons.js";
import { Forest } from "./forest.js";
import { Beach } from "./beach.js";
import { Meadow } from "./meadow.js";
import { Bog } from "./bog.js";
import { Mountain } from "./mountain.js";
import { Inspection } from "./inspection.js";
import { Dark } from "./dark.js";
import { Finale } from "./finale.js";
import { After } from "./after.js";
import { Christmas, greeting } from "./christmas.js";
import { Post } from "./post.js";
import { Talk } from "./talk.js";
import { Nisser } from "./nisser.js";
import { Gate } from "./gate.js";
import { Fruit } from "./fruit.js";
import { Captive } from "./captive.js";
import { House } from "./house.js";
import { Headquarters } from "./hq.js";
import { CloudMother } from "./skymor.js";
import { Powers } from "../game/powers.js";
import { Weather } from "../game/weather.js";
import { ROUTES } from "./routes.js";
import { makeHat, onHead, HATS } from "../content/hats.js";
import { CAPES } from "../content/capes.js";
import { Cape } from "../game/cape.js";
import { Goggles } from "../content/goggles.js";
import { REGIONS } from "../world/map.js";
import { Task, against, all, over, until, beat, flat, want, clamp, ease, v3, TILE } from "./kit.js";

const FIVE = ["forest", "beach", "meadow", "bog", "mountain"];
export const MONSTER = { forest: "mos", beach: "boble", meadow: "sol", bog: "prut", mountain: "fnug", dark: "horn" };

export class Story {
  constructor(game) {
    this.game = game;
    this.monsters = {};
    this.lessons = new Lessons(this);
    this.locked = false;
    this.routes = ROUTES;
    this.quests = {};
    this.aimed = null;
    game.story = this;
  }
  async load(progress = () => {}) {
    const g = this.game;
    this.place = g.place = new Place(g);
    await this.place.load((k) => progress(k * 0.55));
    this.home = new Home(this);
    await this.home.load();
    this.weather = g.weather = new Weather(this);
    progress(0.8);
    this.title = new Title(this);
    this.drones = new Drones(g);
    g.spaces.island.barrier = (p) => this.barrier(p);
    g.stepWorld = (dt) => this.step(dt);
    // The rest arrives while the front page is open.
    this.rest = this.loadRest();
    if (g.did("prologue")) await this.rest;
    progress(1);
  }
  async loadRest() {
    const g = this.game;
    const M = this.monsters;
    await Promise.all(["mos", "sol", "boble"].map(async (n) => (M[n] = await g.bring(n, { space: "none", solid: false }))));
    this.graa = await g.bring("graa", { space: "none", solid: false });
    this.introDrones = g.did("prologue") ? [] : await Promise.all([0, 1, 2, 3, 4].map((i) => g.bring(`snuser${i}`, { model: "snuser", space: "none", hover: 1.5, solid: false })));
    await Promise.all(["prut", "fnug", "horn"].map(async (n) => (M[n] = await g.bring(n, { space: "none", solid: false }))));
    for (const n in M) M[n].actor.shown = false;
    this.graa.actor.shown = false;
    const Q = { forest: Forest, beach: Beach, meadow: Meadow, bog: Bog, mountain: Mountain };
    for (const r of FIVE) this.quests[r] = new Q[r](this);
    this.nisser = new Nisser(this);
    if (this.place.xmas) this.jul = new Christmas(this);
    this.post = new Post(this);
    this.talk = new Talk(this);
    this.house = new House(this);
    this.hq = new Headquarters(this);
    this.skymor = new CloudMother(this);
    this.powers = new Powers(this);
    g.prop({ update: (dt) => this.powers.present(dt) });
    await Promise.all([...FIVE.map((r) => this.quests[r].load?.()), this.place.swarm(), this.nisser.load(), this.post.load(), this.house.load(), this.hq.load(), this.jul?.load(), ...(g.did("hill") ? this.addDrones() : [])]);
    this.loaded = true;
  }
  addDrones() {
    if (this.dronesIn) return [];
    this.dronesIn = true;
    this.captive = new Captive(this);
    const out = [this.captive.load()];
    for (const r in this.routes)
      for (const path of this.routes[r])
        if (r !== "hill" && r !== "dark")
          out.push(this.drones.add(path, r).then((d) => {
            d.space = "island";
            if (this.game.state.friends[MONSTER[r]]) d.befriend();
          }));
    return out;
  }
  /** Turn a promise into something a story can wait for. */
  *waitFor(promise) {
    let done = false,
      v;
    promise.then((x) => ((v = x), (done = true)), (e) => (console.error(e), (done = true)));
    yield () => done;
    return v;
  }

  // --- The beginning ------------------------------------------------------------------------------
  start(params = new URLSearchParams()) {
    const g = this.game;
    this.apply();
    const own = g.world.ground.owned;
    for (const r of [...FIVE, "dark"]) own[Object.keys(REGIONS).indexOf(r)] = g.state.friends[MONSTER[r]] ? 1 : 0;
    own[0] = g.did("sneeze") ? 1 : 0;
    g.world.ground.yard = g.world.ground.yardTo = this.jul?.wide ? 64 : (YARD[g.tally("yard")] ?? 0);
    g.world.ground.dabs = (g.state.dabs ?? []).map((d) => [...d]);
    g.world.ground.rebuild();
    this.home.setup();
    if (params.has("play")) return this.begin();
    this.title.open();
  }
  /** What the hero has and can do follows from the saved story. */
  apply() {
    const g = this.game,
      d = g.state.done,
      P = g.player.powers;
    g.brush.owned = !!d.brush;
    g.shell = g.bookOwned = !!d.brush;
    g.canBush = !!d.bush_told;
    P.prut = !!d.power_prut;
    P.glide = !!d.power_glide;
    P.super = !!d.power_super;
    P.snow = !!d.power_snow;
    P.fly = !!d.sneeze;
    g.muffin.on = !!g.state.friends.muffin;
    g.muffin.actor.shown = g.muffin.on;
    g.chatty = !!d.hill;
    g.allColour = 0;
    this.wearHat(g.state.look.hat);
    this.wearCape(g.state.look.cape);
  }
  /** A cape on the back; null takes it off. */
  wearCape(id) {
    const g = this.game;
    this.cape?.remove();
    this.cape = null;
    if (!CAPES[id]) return;
    const c = (this.cape = new Cape(g, g.hero, id, { held: () => g.brush.mesh.visible && g.brush.t >= 0.62 && !g.brush.inHand }));
    c.drawn = () => g.player.drawnNow;
    this.capeProp ??= g.prop({
      update: (dt) => {
        const c = this.cape;
        if (!c) return;
        c.away = g.player.bush || g.player.unseen;
        c.update(dt);
      },
    });
    return c;
  }
  wearHat(id) {
    const g = this.game;
    this.hat?.removeFromParent();
    this.hat = null;
    g.hero.tuck = HATS[id]?.tuck ?? 0;
    if (!id) return;
    if (HATS[id].eyes) return void (this.hat = new Goggles(g.hero.puppet));
    const m = (this.hat = makeHat(id));
    m.matrixAutoUpdate = false;
    g.root.add(m);
    this.hatProp ??= g.prop({
      update: () => {
        const h = this.hat;
        if (!h?.matrix) return;
        const j = g.hero.j.head;
        h.visible = g.hero.shown && !g.player.bush && !g.player.unseen;
        h.matrix.multiplyMatrices(j.matrixWorld, onHead);
        h.matrixWorldNeedsUpdate = true;
        if (this.hatLight) this.hatLight.pos.set(...HATS[g.state.look.hat]?.light ?? [0, 0, 0]).applyMatrix4(h.matrix);
      },
    });
    if (HATS[id].light && this.place && !this.hatLight) {
      const pos = new THREE.Vector3();
      this.hatLight = { pos, lamp: this.place.lights.add({ pos, color: "#ffdf96", r: 8.5, k: () => (this.hat?.visible && HATS[g.state.look.hat]?.light ? G.uNight.value * 1.25 : 0) }) };
    }
  }
  dressUp() {
    const g = this.game;
    g.sched.run(
      g.scene(
        function* () {
          let done = false;
          g.hush();
          this.title.dress(() => (done = true));
          yield () => done;
          if (g.space.id === "shop") yield* this.inTheGlass();
          else g.cam.behind();
        }.call(this),
        { frame: false, skip: false },
      ),
    );
  }
  /** New clothes on, the doors of the wardrobe close, and in the looking glass stands … oneself. And behind oneself somebody hops. */
  *inTheGlass() {
    const g = this.game,
      p = g.player,
      m = g.muffin,
      n = (this.glasses = (this.glasses ?? 0) + 1),
      at = (x, y, z) => [this.home.shop.origin.x + x, this.home.shop.origin.y + y, this.home.shop.origin.z + z],
      look = at(-4.36, 0.98, 1.69),
      cam = g.cam.back(at(-2.76, 1.25, 1.1), look, 1.25),
      us = { x: 2 * look[0] - cam[0], y: cam[1], z: cam[2] }; // where the lens is, as seen in the glass
    p.place(at(-3.46, 0, 0)[0], at(0, 0, 2.02)[2], -1.9);
    if (m.on) m.place(at(-2.45, 0, 0)[0], at(0, 0, 2.3)[2], -1.6, null, "shop"), (m.mode = "stay");
    g.cam.cut(cam, look, 31);
    const back = against(g, 0.92, 0.12); // the big window is in there as well
    g.hero.lookAt(() => us);
    m.actor?.lookAt(() => us);
    try {
      yield beat(g, 0.7);
      g.hero.gesture(["wave", "cheer", "bow"][n % 3]);
      g.hero.feel("joy");
      yield beat(g, 0.7);
      if (m.on && n < 3) {
        for (let i = 0; i < 2; i++) m.hop(6.3), yield beat(g, 0.95);
        m.hop(6.3);
        yield* g.say(n === 1 ? "muf_18" : "muf_19", { mood: "joy", actor: m.actor });
        g.hero.gesture("laugh");
        yield beat(g, 0.9);
      } else yield beat(g, 0.8);
    } finally {
      back();
      g.hero.lookAt(null);
      m.actor?.lookAt(null);
      // … and out from behind the bathtub
      p.place(at(-2.95, 0, 0)[0], at(0, 0, 1.15)[2], 0.9);
      if (m.on) m.place(at(-2.3, 0, 0)[0], at(0, 0, 1.35)[2], -0.4, null, "shop"), (m.mode = "follow");
    }
  }
  /** Let go of everything a scene may have been holding. */
  tidyUp() {
    const g = this.game,
      p = g.player;
    this.captive?.on?.cancel();
    g.hush();
    p.locked = 0;
    p.rail = p.ride = null;
    p.aloft = false;
    p.weight = 1;
    g.hero.hang = 0;
    g.hero.tilt.set(0, 0, 0);
    p.noControl = 0;
    g.cutscene = 0;
    g.rush = 1;
    g.spot = g.button = g.rideAct = null;
    g.circleOff = false;
    g.mood.tune = null;
    g.flow.reset();
    g.dance.clear();
    g.lids.clear();
    g.yawns.clear();
    g.dreams.clear();
    g.holes.clear();
    want(g, null);
    g.setGoal(null);
    g.ui.scene?.(false, {});
    g.engine.post.u.uFade.value = 0;
    g.engine.post.u.uIris.value.w = 0;
    g.hero.stopGestures();
    g.hero.shown = true;
    g.muffin.mode = "follow";
    this.locked = false;
    g.cam.release(0.6);
  }
  /** Close the front page and go on from where the story was. */
  begin() {
    const g = this.game;
    g.ui.show(true);
    g.sched.onError = (e, t) => {
      console.error(e);
      if (t !== this.main || (this.mends = (this.mends ?? 0) + 1) > 6) return;
      // Pick up the tale from the last thing that was saved
      this.tidyUp();
      this.main = g.sched.run(this.tell(), "story");
    };
    this.main = g.sched.run(this.tell(), "story");
  }
  *tell() {
    const g = this.game,
      s = g.state;
    if (!this.loaded) {
      g.ui.e.load.classList.remove("gone");
      g.ui.e.load.hidden = false;
      yield () => this.loaded;
      g.ui.loading(1);
    }
    g.on("home", () => g.sched.run(this.goHome()));
    this.home.shop.muffins?.(!g.did("rug") || g.did("outside")); // somebody has been at the plate
    if (!g.did("prologue")) {
      yield* this.home.prologue();
    }
    if (!g.did("brush")) {
      g.engine.post.u.uFade.value = 1;
      yield* this.home.morning();
      yield* this.home.firstCellar();
    } else if (!g.did("hill")) {
      yield* g.enter("shop", this.home.shop.spot("mormor") && this.home.shop.spot("doorIn"), { yaw: Math.PI });
    } else {
      const w = s.where ?? { x: this.home.outside.x, z: this.home.outside.z, yaw: 0 };
      g.setSpace("island");
      g.mood.snapLight = true;
      g.player.place(w.x, w.z, w.yaw ?? 0);
      g.muffin.beside();
      g.cam.behind();
      g.cam.release(0);
      g.cam.snap();
      g.sched.run(g.iris(true, 0.9));
    }
    if (!g.did("hill")) yield* this.home.firstHill();
    if (!this.dronesIn) this.addDrones();
    this.island();
    g.sched.run(greeting(this));
    if (!g.did("free_told")) {
      yield* this.panorama();
      g.mark("free_told");
    }
    // Five friends, in any order the child likes
    if (g.friendCount < 5 || !g.did("inspected")) {
      this.roaming = true;
      yield () => g.friendCount >= 3 && this.calm();
      if (!g.did("inspected")) {
        yield beat(g, 5);
        yield () => this.calm();
        yield* new Inspection(this).run();
      }
      yield () => g.friendCount >= 5 && this.calm();
      this.roaming = false;
    }
    if (!g.did("horn_home_flown")) yield* (this.dark = new Dark(this)).run();
    if (!g.did("sneeze") || !g.did("epilogue")) yield* (this.finale = new Finale(this)).run();
    yield* (this.after = new After(this)).run();
  }
  /** Up from the two small friends, and round to see how big the drawing is. Five places glow for a moment. */
  *panorama() {
    const g = this.game,
      p = g.player.pos.clone(),
      y = p.y,
      list = ["forest", "mountain", "bog", "beach", "meadow"].map((id) => ({ id, x: REGIONS[id].x, z: REGIONS[id].z, r: REGIONS[id].r }));
    const from = (r) => {
      const l = Math.hypot(r.x, r.z);
      return [(-r.x / l) * 13, y + 27, (-r.z / l) * 13 - 2];
    };
    const at = (r) => [r.x, r.id === "mountain" ? 26 : 5, r.z];
    yield* g.scene(
      function* () {
        g.muffin.beside();
        g.hero.gesture("wave");
        g.sched.run(g.cam.fly([[[p.x + 2.4, y + 1.5, p.z + 5], [p.x, y + 0.7, p.z]], [[p.x + 5, y + 7, p.z + 13], [p.x, y + 2, p.z]], [from(list[0]), at(list[0])]], { time: beat(g, 7), fov: 48 }));
        yield* all(g.say("hill_8", { far: true }), beat(g, 7));
        let last = -1;
        g.sched.run(g.say("hill_9", { far: true }));
        g.sched.run(g.cam.fly(list.map((r) => [from(r), at(r)]), { time: beat(g, 11), fov: 48, easing: (t) => clamp((t * 5 - 0.5) / 4) }));
        yield* over(beat(g, 11), (t) => {
          const f = t * list.length,
            i = Math.min(list.length - 1, Math.floor(f)),
            r = list[i];
          g.spot = { x: r.x, y: 0, z: r.z, r: r.r * 1.4 * Math.sin(clamp(f - i) * Math.PI) ** 0.5 };
          if (i !== last) {
            last = i;
            g.audio.sfx(`stardust_${1 + i}`);
            g.fx.burst(v3(r.x, g.world.ground.heightAt(r.x, r.z), r.z), 40, { y: 12, spread: 24, speed: 9, size: 3.2, tile: [TILE.star, TILE.spark], life: 1.8, g: -1 });
          }
        });
        g.spot = null;
        g.cam.two(g.hero, g.muffin.actor, { side: 1, dist: 1.15 });
        g.hero.gesture("cheer");
        g.muffin.cheer();
        yield beat(g, 1.5);
      }.call(this),
    );
    g.spot = null;
    g.cam.behind();
  }
  /** Things that live on the island all the time. */
  island() {
    if (this.alive) return;
    this.alive = true;
    const g = this.game;
    this.place.wake();
    this.gate = new Gate(this);
    this.fruit = new Fruit(this);
    // Boots with lamps in them
    const lamps = (side, n, size) => {
      const c = this.game.hero.flash(side),
        { pos: p, yaw: w } = this.game.player;
      if (c && !this.game.fast) this.game.fx.burst({ x: p.x + Math.cos(w) * 0.075 * side, y: p.y, z: p.z - Math.sin(w) * 0.075 * side }, n, { y: 0.04, tile: [TILE.star, TILE.spark], colors: [c, "#ffffff"], size, speed: 1.2, life: 0.45, spread: 0.05, add: 1 });
    };
    this.game.on("step", (_, speed, side) => lamps(side, 2, 0.09));
    this.game.on("land", (force) => lamps(0, 5 + Math.round(force * 6), 0.13));
    this.weather.wake();
    this.nisser.wake();
    this.jul?.wake();
    this.post.wake();
    for (const r of FIVE) this.quests[r].setup?.();
    g.on("cellar", () => {
      if (this.home.newHere?.length && !this.locked) g.sched.run(this.home.housewarming());
    });
    g.on("caught", () => {
      const n = (this.caught = (this.caught ?? 0) + 1);
      g.tell(n % 2 ? "hit_1" : "hit_3", { prio: 2 });
      g.sched.run(
        (function* () {
          yield () => g.player.drawn <= 0;
          g.audio.sfx("ui_paint");
          g.fx.burst(g.player.pos, 26, { y: 0.6, tile: [TILE_SPLAT, 1], size: 0.24, speed: 3 });
          if (n % 2) g.tell("hit_2", { prio: 1 });
        })(),
      );
    });
    g.on("region", (now) => {
      if (this.quests[now]) this.quests[now].enter?.();
    });
  }
  /** After three quarters of an hour somebody asks whether it is time to look up from the screen. */
  pause(dt) {
    const g = this.game;
    this.played = (this.played ?? 0) + dt;
    if (this.played < 45 * 60 || g.fast || !g.did("hill") || !this.calm()) return;
    if (g.want && this.played < 55 * 60) return; // rather between two adventures
    this.played = 0;
    const late = new Date().getHours() >= 19;
    g.sched.run(
      (function* () {
        yield* g.say("hint_stop", { far: true });
        g.keep();
        g.ui.toast({ ic: "save", text: "Øen er gemt", sub: "Den venter på dig", seconds: 6 });
        if (late && g.muffin.on) yield* g.say("muf_13", { actor: g.muffin.actor, mood: "sleepy" });
      })(),
    );
  }
  /** Nothing else is going on just now. */
  calm() {
    const g = this.game,
      p = g.player;
    return !g.cutscene && !g.talking && p.free && !this.active?.busy && p.drawn <= 0 && !this.locked && !this.hq?.hunt && !this.hq?.busy;
  }

  /** Nobody goes into the dark alone. The gate opens when five friends are there. */
  barrier(p) {
    if (this.barrierOpen || this.game.did("gate_open")) return;
    const D = REGIONS.dark,
      dx = p.x - D.x,
      dz = p.z - D.z,
      d = Math.hypot(dx, dz),
      R = 49;
    if (d > R + 1) return;
    if (d < R) {
      p.x = D.x + (dx / (d || 1)) * R;
      p.z = D.z + (dz / (d || 1)) * R;
    }
    if (this.game.friendCount < 5 && this.game.time - (this.lockT ?? -99) > 14) {
      this.lockT = this.game.time;
      this.game.tell("dar_lock", { prio: 1 });
    }
  }
  // --- Which adventure is on --------------------------------------------------------------------------
  /** Only the quest of the region the child is in runs; the others hold their breath. */
  step(dt) {
    const g = this.game;
    this.drones?.step(dt * g.flow.now);
    this.place?.step?.(dt);
    if (this.loaded) this.house.step(dt), this.hq.step(dt), this.powers.step(dt), this.skymor.step(dt);
    this.pause(dt);
    if (this.hq?.hunt) return; // the monster catchers are out: everything else can wait
    if (!this.roaming || this.locked) return void (this.hq?.calling && this.hq.calls());
    if (g.space.id !== "island") return this.indoors();
    const p = g.player.pos;
    let now = null;
    for (const r of FIVE) {
      const q = this.quests[r],
        R = REGIONS[r];
      if (!q || q.done) continue;
      const d = Math.hypot(p.x - R.x, p.z - R.z) - R.r;
      if (d < (q === this.active ? 34 : 4)) {
        if (!now || d < now.d) now = { q, d };
      }
    }
    const next = now?.q ?? null;
    if (this.active && this.active !== next && this.active.busy && next === null && !g.cutscene) this.active.leave?.();
    if (next !== this.active) {
      this.active = next;
      g.want = next?.want ?? null;
      if (next) {
        g.setGoal(next.goalNow ?? null);
        g.goalLine = next.line ?? null;
      }
    }
    if (this.active) {
      const q = this.active;
      q.task ??= new Task(q.run(), q.id);
      if (q.task.done) {
        q.done = true;
        this.active = null;
        g.setGoal(null);
        return;
      }
      if (g.sched.strict) q.task.step(dt * g.rush);
      else
        try {
          q.task.step(dt * g.rush);
        } catch (e) {
          console.error(e);
          q.task = null; // begin the chapter again from what is already done
          q.busy = false;
          this.tidyUp();
        }
      // Somebody has asked for the way to the letterbox or to the headquarters: the adventure remembers its own
      if (g.goal?.post || this.hq?.calls()) return;
      q.goalNow = g.goal;
      q.want = g.want;
      q.line = g.goalLine;
    } else this.suggest();
  }
  /** Which way the crumbs lead when no adventure has begun. */
  suggest() {
    const g = this.game;
    if (this.hq?.calls() || this.post?.calls() || this.jul?.calls()) return;
    const open = FIVE.filter((r) => !this.quests[r]?.done && !g.state.friends[MONSTER[r]]);
    if (!open.length) {
      if (g.goal) g.setGoal(null);
      return;
    }
    if (!open.includes(this.aimed)) this.aimed = open[0];
    const q = this.quests[this.aimed],
      at = q.start;
    if (g.goal?.quest === this.aimed) return;
    g.goalLine = "hint_go";
    g.setGoal({ icon: "map", quest: this.aimed, x: at.x, z: at.z, text: REGIONS[this.aimed].title });
    want(g, { pos: at, r: 4, space: "island" });
  }
  /** At home between two adventures: the door (or the ladder, or the stairs) is the way on. */
  indoors() {
    const g = this.game;
    if (g.cutscene || this.locked || this.hq?.calls() || this.post?.calls()) return;
    if (g.want?.out === g.space.id) return;
    const at = this.home.way("island");
    want(g, { pos: at, press: "act", r: 1.1, space: g.space.id, out: g.space.id });
    const r = this.aimed && !g.state.friends[MONSTER[this.aimed]] ? this.aimed : FIVE.find((k) => !g.state.friends[MONSTER[k]]);
    g.setGoal(r ? { icon: "map", x: at.x, z: at.z, space: g.space.id, text: REGIONS[r].title, quest: null } : null);
  }
  /** The way on, as it was before somebody took another. */
  resume() {
    const g = this.game,
      q = this.active;
    g.setGoal(q?.goalNow ?? null);
    want(g, q?.want ?? null);
    g.goalLine = q?.line ?? null;
  }
  aim(region) {
    this.aimed = region;
    this.game.setGoal(null);
  }
  *goHome() {
    const g = this.game;
    if (g.space.id === "shop" || this.locked) return;
    g.audio.sfx("bubble_wobble");
    yield* g.enter("shop", this.home.shop.spot("doorIn"), { yaw: Math.PI });
    this.home.welcome();
  }
  /** Muffin helps when somebody has been stuck for a while. */
  near(p, r) {
    return flat(p, this.game.player.pos) < r;
  }
}
const TILE_SPLAT = 21;
export { until };
