// The storyteller: decides what happens next. Each chapter is a coroutine in its own file.
import * as THREE from "three";
import { Place } from "../world/place.js";
import { Drones } from "../game/drones.js";
import { Home } from "./home.js";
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
import { After, christmas } from "./after.js";
import { Nisser } from "./nisser.js";
import { ROUTES } from "./routes.js";
import { makeHat } from "../content/hats.js";
import { REGIONS } from "../world/map.js";
import { Task, until, beat, flat, want } from "./kit.js";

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
    this.place = new Place(g);
    await this.place.load((k) => progress(k * 0.55));
    this.home = new Home(this);
    await this.home.load();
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
    this.introDrones = g.did("prologue") ? [] : await Promise.all([0, 1, 2].map((i) => g.bring(`snuser${i}`, { model: "snuser", space: "none", hover: 1.5, solid: false })));
    await Promise.all(["prut", "fnug", "horn"].map(async (n) => (M[n] = await g.bring(n, { space: "none", solid: false }))));
    for (const n in M) M[n].actor.shown = false;
    this.graa.actor.shown = false;
    const Q = { forest: Forest, beach: Beach, meadow: Meadow, bog: Bog, mountain: Mountain };
    for (const r of FIVE) this.quests[r] = new Q[r](this);
    this.nisser = new Nisser(this);
    await Promise.all([...FIVE.map((r) => this.quests[r].load?.()), this.nisser.load(), ...(g.did("hill") ? this.addDrones() : [])]);
    this.loaded = true;
  }
  addDrones() {
    if (this.dronesIn) return [];
    this.dronesIn = true;
    const out = [];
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
    g.world.ground.dabs = (g.state.dabs ?? []).map((d) => [...d]);
    g.world.ground.rebuild();
    this.home.setup();
    g.ui.loading(1);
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
  }
  wearHat(id) {
    const g = this.game;
    this.hat?.removeFromParent();
    this.hat = null;
    if (!id) return;
    const m = (this.hat = makeHat(id));
    m.matrixAutoUpdate = false;
    g.root.add(m);
    this.hatProp ??= g.prop({
      update: () => {
        const h = this.hat;
        if (!h) return;
        const j = g.hero.j.head;
        h.visible = g.hero.shown && !g.player.bush;
        this._hl ||= new THREE.Matrix4();
        const buns = g.hero.look.style === "buns";
        this._hl.compose(new THREE.Vector3(0, buns ? 0.235 : 0.215, -0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, 0, 0)), new THREE.Vector3(1, 1, 1));
        h.matrix.multiplyMatrices(j.matrixWorld, this._hl);
        h.matrixWorldNeedsUpdate = true;
      },
    });
  }
  dressUp() {
    const g = this.game;
    g.sched.run(
      g.scene(
        function* () {
          let done = false;
          this.title.dress(() => (done = true));
          yield () => done;
        }.call(this),
        { frame: false, skip: false },
      ),
    );
  }
  /** Close the front page and go on from where the story was. */
  begin() {
    const g = this.game;
    g.ui.show(true);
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
    g.sched.run(christmas(this));
    if (!g.did("free_told")) {
      yield* g.say("hill_8");
      yield* g.say("hill_9");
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
  /** Things that live on the island all the time. */
  island() {
    if (this.alive) return;
    this.alive = true;
    const g = this.game;
    this.place.wake();
    this.nisser.wake();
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
  /** Nothing else is going on just now. */
  calm() {
    const g = this.game,
      p = g.player;
    return !g.cutscene && !g.talking && p.free && !this.active?.busy && p.drawn <= 0 && !this.locked;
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
    this.drones?.step(dt);
    this.place?.step?.(dt);
    if (!this.roaming) return;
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
      q.task.step(dt * g.rush);
      q.goalNow = g.goal;
      q.want = g.want;
      q.line = g.goalLine;
    } else this.suggest();
  }
  /** Which way the crumbs lead when no adventure has begun. */
  suggest() {
    const g = this.game;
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
  /** At home between two adventures: the door (or the ladder) is the way on. */
  indoors() {
    const g = this.game;
    if (g.cutscene || this.locked) return;
    const cellar = g.space.id === "cellar",
      at = cellar ? this.home.cellar.spot("ladder") : this.home.shop.spot("doorIn");
    if (g.want?.out === g.space.id) return;
    want(g, { pos: at, press: "act", r: 1.1, space: g.space.id, out: g.space.id });
    const r = this.aimed && !g.state.friends[MONSTER[this.aimed]] ? this.aimed : FIVE.find((k) => !g.state.friends[MONSTER[k]]);
    g.setGoal(r ? { icon: "map", x: at.x, z: at.z, space: g.space.id, text: REGIONS[r].title, quest: null } : null);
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
