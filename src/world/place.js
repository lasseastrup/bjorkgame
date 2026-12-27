// Everything that stands about on the island: houses, landmarks, toys to play with, animals,
// secrets. A prop that has not been built (or fails to load) is simply left out.
import * as THREE from "three";
import { prop, props, along, PROP_SHARED } from "./props.js";
import { PLACES as P, REGIONS, HQ_WAY } from "./map.js";
import { Lights } from "../game/lights.js";
import { Birds } from "../game/birds.js";
import { Gulls } from "../game/gulls.js";
import { Cave } from "../game/cave.js";
import { Nature } from "../game/nature.js";
import { wander } from "../game/body.js";
import { TILE } from "../render/fx.js";
import { G } from "../render/globals.js";
import { clamp, damp, lerp, smooth, TAU, Spring, wrapAngle, ease } from "../core/math.js";

const SWARM = import.meta.glob("../render/swarm.js");
const LAMPS5 = ["#8fdc4a", "#58d8e8", "#ffd23c", "#ff9a3c", "#cfe8ff"]; // Mos, Boble, Sol, Prut, Fnug
const HALF = Math.PI / 2,
  v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** One of a kind: id, x, z, heading, options. The place is looked up later as `name ?? id`. */
const ONE = [
  { id: "shop", x: 0, z: -4, yaw: 0, y: 24 },
  { id: "hq", ...P.hq, y: 24 },
  { id: "flagpole", x: 16.4, z: -3.0, yaw: -0.4 },
  { id: "mailbox", x: 3.1, z: 5.4, yaw: 0.25 },
  { id: "well", x: -9.2, z: 3.6, yaw: 0.4 },
  { id: "strawberry_bed", x: 8.3, z: 3.7, yaw: -0.32 },
  { id: "gate_small", x: 0, z: 9.6, yaw: 0 },
  { id: "nose_cave", x: 38, z: 4, yaw: HALF },
  { id: "windmill", x: P.windmill.x, z: P.windmill.z, yaw: 2.6 },
  { id: "farm", x: P.farm.x, z: P.farm.z, yaw: 1.9 },
  { id: "henhouse", x: 62, z: 78, yaw: 0.7 },
  { id: "cart", x: 60, z: 104, yaw: 2.2 },
  { id: "trough", x: 38, z: 86, yaw: 0.4 },
  { id: "scarecrow", x: 100, z: 143, yaw: Math.PI },
  { id: "lighthouse", x: P.lighthouse.x, z: P.lighthouse.z, yaw: -2.6 },
  { id: "jetty", x: 199, z: 9, yaw: HALF },
  { id: "rowboat", x: 186, z: -13, yaw: 0.9 },
  { id: "sandcastle", x: 184, z: 38, yaw: -1.2 },
  { id: "net_rack", x: 176, z: -20, yaw: 1.2 },
  { id: "icecream_cart", x: 170, z: 22, yaw: 1.1 },
  { id: "toes", x: P.toes.x, z: P.toes.z, yaw: HALF },
  { id: "bog_hut", x: P.bogHut.x, z: P.bogHut.z, yaw: 0.9 },
  { id: "bog_stage", x: P.bogStage.x, z: P.bogStage.z, yaw: 0.1 },
  { id: "cairn", x: P.peak.x, z: P.peak.z, yaw: 0 },
  { id: "snow_gate", x: -110, z: -101, yaw: 1.9 },
  { id: "sled", x: -88, z: -98, yaw: 0.8 },
  { id: "ski_sign", x: -64, z: -112, yaw: 1.2 },
  { id: "campfire", x: -90, z: -103, yaw: 0 },
  { id: "echo_horn", x: -82, z: -116, yaw: 1.1 },
  { id: "spring_basin", x: P.spring.x, z: P.spring.z, yaw: 0.5 },
  { id: "gate", x: P.gate.x, z: P.gate.z, yaw: 0 },
  { id: "ruin", x: P.ruin.x, z: P.ruin.z, yaw: 0 },
  { id: "swing", x: P.swing.x, z: P.swing.z, yaw: 0.5 },
  { id: "seesaw", x: -94, z: 47, yaw: 1.4 },
  { id: "picnic", x: -34, z: 66, yaw: 0.3 },
  { id: "bell", x: -13, z: 11, yaw: 0.6 },
  { id: "kite", x: 172, z: 48, yaw: 0.2 },
  { id: "storsuger", x: P.factory.x, z: P.factory.z, yaw: -HALF, y: 0 },
];
/** Many of the same: id → list of [x, z, yaw, scale, tint]. */
const MANY = {
  signpost: [[10.5, 66, 0.2], [82, 100, 0.5], [-34, -86, 0.2], [-100, 34, 0]],
  lantern: [[2.6, 8.6, 0], [-2.6, 8.6, 0], [6, 21, 0], [3.4, 44, 0], [-14, -11, 0], [-37, -36, 0], [-36, 60, 0], [52, 84, 0], [116, 84, 0], [160, 26, 0], [152, -52, 0], [60, -111, 0]],
  haybale: [[33, 102, 0.3], [35.5, 104, 1.2], [34, 107.5, 0.7], [72, 88, 0.1], [64, 146, 1.9], [130, 104, 0.8]],
  beehive: [[118, 98, -2.2], [120, 100.5, -2.0], [122.4, 98.6, -2.4]],
  beach_hut: [[163, -2, HALF, 1, "#e0736f"], [162.4, -6.6, HALF, 1, "#4f97cf"], [161.6, -11.2, HALF, 1, "#f0b429"], [163.6, 34, HALF, 1, "#5fa862"], [163.2, 38.6, HALF, 1, "#8f76d6"]],
  parasol: [[184, 20, 0.2, 1, "#e0736f"], [181, 28, 1.1, 1, "#4f97cf"], [188, -4, 2.1, 1, "#f0b429"]],
  buoy: [[222, -8, 0], [232, 48, 1], [240, 2, 2]],
  crate: [[196, 4.4, 0.3], [197.2, 5.2, 0.8], [58, 126, 0.2], [44, 104, 1]],
  barrel: [[-5.6, 1.4, 0], [-6.5, 0.8, 0], [195, 12, 0], [85, -74, 0]],
  cookie: HQ_WAY.flatMap(([x, z], i, w) => (i ? [0.2, 0.52, 0.84].map((t, k) => { const [a, b] = w[i - 1], s = (i * 3 + k) % 2 ? 0.17 : -0.17; return [a + (x - a) * t + s, b + (z - b) * t + s, i * 2.1 + k * 1.3, 0.86 + 0.09 * ((i + k) % 3)]; }) : [])),
  lantern_post: [[4, -128, 0], [-2, -141, 0], [18, -146, 0], [20, -160, 0], [2, -160, 0]],
};
const FENCE = [
  // [from, to] runs of garden fence round the top of the hill
  [[1.2, 9.6], [6.5, 9.2], [11.4, 6.2]],
  [[-1.2, 9.6], [-7, 9.4], [-12, 7.2]],
  [[24, 86], [36, 79], [46, 78]],
  [[30, 112], [42, 116], [48, 122]],
];

export class Place {
  constructor(game) {
    this.game = game;
    this.at = {};
    this.set = {};
    this.lights = new Lights(game);
    this.toys = [];
    this.month = new Date().getMonth();
    const d = new Date();
    // The whole of December, and until Helligtrekonger
    this.xmas = new URLSearchParams(location.search).has("jul") || d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
  }
  async load(progress = () => {}) {
    const g = this.game,
      sp = g.spaces.island,
      scene = g.world.scene;
    let n = 0;
    const total = ONE.length + Object.keys(MANY).length + 4,
      tick = () => progress(++n / total);
    const y = (x, z) => sp.ground.heightAt(x, z);
    const one = async ({ id, name = id, x, z, yaw = 0, y: at = null, scale = 1, opts = {} }) => {
      try {
        const p = await prop(id, g.engine, opts, g.base);
        const h = at ?? this.level(id, x, z);
        p.place(x, h, z, yaw, scale).add(scene);
        this.keep(name, p);
        return p;
      } catch (e) {
        this.missing ??= [];
        this.missing.push(id);
        void e;
        return null;
      } finally {
        tick();
      }
    };
    const many = async (id, list, name = id) => {
      try {
        const items = Array.isArray(list[0]) ? list.map(([x, z, yaw = 0, scale = 1, tint]) => ({ x, y: this.level(id, x, z), z, yaw, scale, tint })) : list;
        const p = await props(id, g.engine, items, {}, g.base);
        p.add(scene);
        this.set[name] = p;
        g.props.add(p);
        this.solids(name, p.solids);
        return p;
      } catch (e) {
        this.missing ??= [];
        this.missing.push(id);
        void e;
        return null;
      } finally {
        tick();
      }
    };
    this.oneOf = one;
    this.manyOf = many;
    const xm = this.xmas ? [{ id: "christmas_tree", x: -5.9, z: 5.3, yaw: 0.4 }, { id: "snowman", x: 4.7, z: 7.5, yaw: 3.5 }] : [];
    const ball = await prop("ball", g.engine, {}, g.base).catch(() => null);
    await Promise.all([...ONE, ...xm].map(one));
    await Promise.all([...Object.entries(MANY).map(([id, l]) => many(id, l)), many("fence", FENCE.flatMap((l) => along(l, 1.95, y)))]);
    if (ball) this.ball = ball;
    this.finish();
  }
  /** Things over water or with a level floor of their own. */
  level(id, x, z) {
    const sp = this.game.spaces.island,
      h = sp.ground.heightAt(x, z),
      w = sp.ground.waterAt(x, z);
    if (id === "buoy" || id === "rowboat") return Math.max(h, w);
    if (id === "jetty") return 0;
    if (id === "bog_stage") return Math.max(h, w - 0.1);
    return h;
  }
  keep(name, p) {
    this.at[name] = p;
    this.game.props.add(p);
    this.solids(name, p.solids);
  }
  solids(name, list) {
    const s = this.game.spaces.island.solids,
      old = this.had?.[name] ?? [];
    s.remove(old);
    (this.had ||= {})[name] = list;
    s.add(list);
    // The way round it, too
    for (const o of [...old, ...list]) this.game.nav.refresh(o.x, o.z, (o.r ?? Math.hypot(o.hx, o.hz)) + 1);
  }
  spot(name, spot) {
    const p = this.at[name]?.spot(spot);
    return p ? { x: p.x, y: p.y, z: p.z, yaw: p.yaw } : null;
  }
  // --- After loading: who shines, and small settings --------------------------------------------
  finish() {
    const g = this.game,
      L = this.lights,
      night = () => smooth(0.15, 0.6, G.uNight.value);
    // Muffin's lamp: a small warm light in the dark
    L.add({ pos: () => g.muffin.pos, color: "#ffd9a0", r: 6.5, y: 0.5, k: () => (g.muffin.actor.shown ? night() * 1.5 : 0) });
    for (const q of this.set.lantern?.spots?.("lamp") ?? []) if (q) L.add({ pos: q, color: "#ffb45e", r: 7, k: () => night() * 1.3 });
    for (const q of this.set.lantern_post?.spots?.("lamp") ?? []) if (q) L.add({ pos: q, color: "#b79cff", r: 8, k: () => (this.darkLit ? 1.2 : 0) });
    const door = this.spot("shop", "door");
    if (door) L.add({ pos: door, color: "#ffb45e", r: 8, y: 1.6, k: () => night() * 1.5 });
    // The muffin next door: sprinkles over the door, and a cherry that calls everybody together
    const muffin = this.at.hq,
      mat = this.spot("hq", "mat"),
      cherry = this.spot("hq", "cherry");
    if (mat) L.add({ pos: mat, color: "#ffb0c8", r: 7.5, y: 1.9, k: () => night() * 1.3 });
    if (cherry) L.add({ pos: cherry, color: "#ff3048", r: 13, k: () => (muffin.flash ?? 0) * 1.5 });
    if (this.at.lighthouse && !g.did("lighthouse")) this.at.lighthouse.on = 0;
    if (g.did("gate_open")) this.gateOpen(); // what has been opened stays open, also tomorrow
    if (this.at.storsuger && g.did("sneeze")) this.at.storsuger.happy = 1; // flowers in the chimneys
    PROP_SHARED.uSnow.value = 0;
    if (this.at.toes) this.toes();
    this.hearth();
  }
  /** Somebody lives over the shop, and somebody bakes in the muffin: there is always a little smoke from the chimneys. */
  hearth() {
    this.smoke(this.spot("shop", "chimney"));
    this.smoke(this.spot("hq", "chimney"), 0.6, "#fff0f4");
  }
  smoke(from, size = 1, color = "#fbf6ec") {
    const g = this.game,
      at = v3();
    if (!from) return;
    let left = 0;
    g.prop({
      near: (q) => flat(q, from) < 95,
      update: (dt) => {
        if (g.space.id !== "island" || (left -= dt) > 0) return;
        left = 0.34 + Math.random() * 0.22;
        at.set(from.x, from.y, from.z);
        if (G.uHillOn.value) at.applyMatrix4(G.uHill.value);
        const w = G.uWind.value,
          big = (0.8 + Math.random() * 0.4) * size;
        g.fx.add({ x: at.x, y: at.y, z: at.z, vx: w.x * 0.42, vy: 0.72, vz: w.y * 0.42, sway: 0.24, spin: (Math.random() - 0.5) * 0.7, rot: Math.random() * 6, life: 5.2 * (0.4 + 0.6 * size), in: 0.35, out: 3 * size, size: 0.46 * big, grow: 3.3, tile: TILE.puff, color, a: 0.78 });
      },
    });
  }

  // --- When the adventure begins ----------------------------------------------------------------
  wake() {
    if (this.awake) return;
    this.awake = true;
    this.playthings();
    this.critters().then(() => this.game.warm?.rest());
    this.clues();
    this.mushrooms(this.game.did("mushrooms"));
    this.fire(this.game.did("fire_lit"));
  }

  // --- Bouncy mushrooms: a present from Mos -----------------------------------------------------
  mushrooms(on) {
    if (!on || this.shroomsUp) return;
    this.shroomsUp = true;
    const g = this.game,
      at = [[-112, 38], [-131, 34], [-120, 12], [-96, 24], [-72, 38], [-140, 6], [-107, 62], [-50, 48], [-18, 62], [16, 64], [40, 88], [70, 100], [104, 92], [140, 40], [150, 24], [-30, -34], [-56, -100], [-72, -140], [60, -106], [100, -88], [-14, 8], [13, -6]];
    at.forEach(([x, z], i) => {
      const y = g.spaces.island.floor(x, z, 99);
      this.toys.push(new Shroom(g, v3(x, y, z), { size: 0.95 + (i % 3) * 0.18, color: ["#e2453c", "#ffb03c", "#c86ad8", "#5fb4e8"][i % 4], delay: flat({ x, z }, g.player.pos) * 0.03 }));
    });
    return this.toys.slice(-at.length);
  }
  /** The five that play notes stand on the bog stage from the beginning. */
  shroom(i, x, y, z, yaw, color) {
    const s = new Shroom(this.game, v3(x, y, z), { size: 0.86, color, bouncy: false, always: true });
    this.toys.push(s);
    return { press: (k) => s.press(k), glow: (k) => (s.glow = Math.max(s.glow, k)), shroom: s };
  }
  fire(on) {
    if (!on || this.burning) return;
    this.burning = true;
    const g = this.game,
      p = this.at.campfire,
      at = this.spot("campfire", "fire") ?? { x: -90, y: g.spaces.island.floor(-90, -103, 99), z: -103 };
    if (p) p.burn = 1;
    this.lights.add({ pos: at, color: "#ff9a40", r: 9, y: 0.5, k: () => 0.9 + 0.2 * Math.sin(g.time * 13) + 0.12 * Math.sin(g.time * 31) });
    let loop = null;
    g.prop({
      near: (q) => flat(q, at) < 60,
      update: (dt) => {
        const d = flat(g.player.pos, at);
        if (d < 24 && !loop) loop = g.audio.sfx("fire_loop", { loop: true, pos: at, gain: 0.7 });
        else if (d > 30 && loop) loop = loop.stop() ?? null;
        if (Math.random() < dt * 22) g.fx.add({ x: at.x + (Math.random() - 0.5) * 0.4, y: at.y + 0.15, z: at.z + (Math.random() - 0.5) * 0.4, vy: 1 + Math.random(), life: 0.65, size: 0.42, tile: TILE.puff, color: Math.random() < 0.5 ? "#ffb040" : "#ff6a20", add: 0.9, grow: -0.5 });
        if (Math.random() < dt * 5) g.fx.add({ x: at.x, y: at.y + 0.5, z: at.z, vx: (Math.random() - 0.5) * 0.6, vy: 1.6, vz: (Math.random() - 0.5) * 0.6, sway: 0.6, life: 1.8, size: 0.05, tile: TILE.dot, color: "#ffd060", add: 1 });
      },
    });
  }

  // --- Things to play with ------------------------------------------------------------------------
  playthings() {
    const g = this.game,
      p = g.player,
      act = (o) => g.act({ space: "island", prio: -0.2, ...o });
    // The swing
    const seat = this.spot("swing", "seat");
    if (seat) act({ pos: seat, r: 1.7, icon: "sit", label: "Gynge", h: 1.6, run: () => this.swinging() });
    // The bell on the hill
    const bell = this.at.bell;
    if (bell) act({ pos: { x: bell.root.position.x, y: bell.root.position.y, z: bell.root.position.z }, r: 1.8, icon: "bell", label: "Ring", h: 2, run: () => (bell.push?.(4), g.audio.sfx("bell", { pos: bell.root.position }), g.hero.gesture("cheer"), g.fx.notes(bell.root.position, 1.8, 4, "#ffd23c")) });
    // The lighthouse
    const lh = this.at.lighthouse,
      door = this.spot("lighthouse", "door") ?? (lh ? { x: lh.root.position.x - 3, y: lh.root.position.y, z: lh.root.position.z + 3 } : null);
    if (lh) act({ pos: door, r: 2, icon: "light", label: "Tænd", h: 2, when: () => !lh.on, run: () => this.beacon(true) });
    if (g.did("lighthouse")) this.beacon(false);
    // The alphorn on the mountain answers
    const horn = this.at.echo_horn;
    if (horn) {
      const at = horn.root.position;
      act({ pos: { x: at.x, y: at.y, z: at.z }, r: 2, icon: "sound", label: "Blæs", h: 1.8, run: function* () {
        g.hero.gesture("cheer");
        for (let i = 0; i < 3; i++) {
          g.audio.sfx("giant_groan", { pos: at, rate: 1.7 - i * 0.12, gain: 0.8 / (i * 1.6 + 1), wet: 1 });
          g.fx.notes(at, 1.4, 3, "#cfe8ff");
          yield 0.95;
        }
      } });
    }
    this.nose();
    this.balls();
    this.rail();
  }
  *swinging() {
    const g = this.game,
      p = g.player,
      s = this.at.swing,
      free = p.lock();
    let t = 0,
      amp = 0.15;
    p.rail = { curve: { getLength: () => 1, getPointAt: () => p.pos, getTangentAt: () => v3(0, 0, 1) }, speed: 0, t: 0 };
    g.hero.gesture("sit", { hold: true });
    g.input.clear();
    let sound = 0,
      out = false;
    const yaw = s.root.rotation.y;
    g.cam.cut([s.root.position.x + Math.sin(yaw + 1.1) * 6, s.root.position.y + 2, s.root.position.z + Math.cos(yaw + 1.1) * 6], [s.root.position.x, s.root.position.y + 1.4, s.root.position.z], 46, 1);
    yield (dt) => {
      t += dt;
      amp = Math.min(1.0, amp + dt * 0.12);
      if (s.swing !== undefined) s.swing = Math.sin(t * 2.1) * amp * 0.8;
      const q = s.spot("seat");
      p.pos.set(q.x, q.y - 0.42, q.z);
      p.yaw = yaw;
      if ((sound -= dt) < 0) {
        sound = 1.5;
        g.audio.sfx(["swing_1", "swing_2"], { pos: q, gain: 0.5 });
      }
      if (t > 1 && (Math.hypot(g.input.move.x, g.input.move.y) > 0.5 || g.input.pressed.has("jump") || g.input.pressed.has("act"))) out = true;
      return out || t > 26;
    };
    p.rail = null;
    g.hero.stopGestures();
    free();
    g.cam.release(1);
    // Fly off at the top of the swing
    p.grounded = false;
    p.vel.set(Math.sin(yaw) * 3 * amp, 6.5 + 4 * amp, Math.cos(yaw) * 3 * amp);
    p.airTime = 0.2;
    g.tell("muf_8");
    if (s.swing !== undefined) s.swing = 0;
  }
  beacon(sound = true) {
    const g = this.game,
      lh = this.at.lighthouse;
    if (!lh) return;
    lh.on = 1;
    if (sound) {
      g.mark("lighthouse");
      g.audio.sfx("lighthouse_on", { pos: lh.root.position });
      g.hero.gesture("cheer");
      g.muffin.cheer();
      g.fx.confetti(g.player.pos, 40, 2, 3);
    }
  }
  /** The nose: warm air blows out, and whoever tickles it is sneezed right across the beach. */
  nose() {
    const g = this.game,
      p = g.player,
      c = this.spot("nose_cave", "inside") ?? { x: P.noseCave.x - 1, y: g.spaces.island.floor(P.noseCave.x, P.noseCave.z, 99), z: P.noseCave.z };
    let puff = 0,
      busy = false;
    g.prop({
      near: (q) => flat(q, c) < 60,
      update: (dt) => {
        if (busy || g.space.id !== "island" || g.world.gone) return;
        puff -= dt;
        if (puff < 0) {
          // He breathes
          puff = 4.6;
          g.audio.sfx("snore_out", { pos: c, gain: 0.9, reach: 26 });
          g.audio.sfx("snore_in", { pos: c, gain: 0.7, reach: 26, delay: 2.3 });
          for (let i = 0; i < 12; i++) g.fx.add({ x: c.x + 1 + Math.random(), y: c.y + 0.4 + Math.random() * 1.2, z: c.z + (Math.random() - 0.5) * 2, vx: 2.4 + Math.random(), vy: 0.3, drag: 0.8, life: 2.6, delay: i * 0.05, size: 0.7, grow: 1.2, tile: TILE.puff, color: "#fff4e4", a: 0.28, add: 0 });
        }
        if (flat(p.pos, c) < 1.9 && p.free && p.grounded) {
          busy = true;
          g.sched.run(this.sneezed(c)).onEnd(() => (busy = false));
        }
      },
    });
  }
  *sneezed(c) {
    const g = this.game,
      p = g.player;
    if (!g.did("clue_nose")) {
      g.mark("clue_nose");
      g.tell("muf_11", { prio: 1 });
    }
    const free = p.lock();
    p.auto = null;
    for (let i = 1; i <= 3; i++) {
      g.audio.sfx(`sneeze_up_${i}`, { pos: c, gain: 0.8, rate: 1.1 });
      g.cam.shake(0.12 * i);
      g.fx.burst(c, 6, { y: 0.8, tile: TILE.puff, color: "#fff4e4", size: 0.5, add: 0, speed: 1 });
      yield 0.55;
    }
    free();
    g.audio.sfx("sneeze_blast", { pos: c, gain: 0.9 });
    g.cam.shake(0.8);
    p.pos.x = c.x + 2.4;
    p.grounded = false;
    p.airTime = 0.2;
    p.noControl = 0.9;
    p.vel.set(17, 15, 2);
    p.jumps = 1;
    g.hero.hopStretch(1.6);
    g.fx.burst(c, 60, { y: 0.9, tile: [TILE.puff, TILE.splat, TILE.star], size: 0.5, speed: 9, up: 0.4, add: 0.2, life: 1.4 });
    g.tell("muf_8");
    g.stats.sneezes = (g.stats.sneezes ?? 0) + 1;
    yield 2.6;
    if (g.stats.sneezes === 1) g.tell("clue_cave", { prio: 1 });
  }
  /** The toe stones laugh when somebody walks on them. */
  toes() {
    const g = this.game,
      p = g.player,
      t = this.at.toes;
    let cool = 0;
    g.prop({
      near: (q) => flat(q, P.toes) < 50,
      update: (dt) => {
        cool -= dt;
        if (cool > 0 || g.space.id !== "island" || flat(p.pos, P.toes) > 9 || !p.grounded) return;
        if (p.pos.y > g.world.ground.heightAt(p.pos.x, p.pos.z) + 0.35) {
          cool = 3.4;
          t.wiggle?.(p.pos);
          g.audio.sfx("giant_groan", { pos: p.pos, rate: 2.1, gain: 0.5 });
          g.audio.sfx(["mos_giggle_3", "mos_giggle_4"], { pos: p.pos, rate: 0.5, gain: 0.9 });
          p.bounce(9, { sound: "bounce_3" });
          g.cam.shake(0.3);
          if (!g.did("clue_giggle")) {
            g.mark("clue_giggle");
            g.tell("muf_10", { prio: 1 });
          }
        }
      },
    });
  }
  /** The stone gate, with one lamp burning for each of the five friends. */
  gateOpen() {
    const gate = this.at.gate;
    if (!gate) return;
    LAMPS5.forEach((c, i) => gate.lamp(i, c, 1.5));
    gate.open = 1;
  }
  /** Footballs that roll down the hill, as they should. */
  balls() {
    if (!this.ball) return;
    const g = this.game;
    this.ball.add(g.world.scene);
    g.prop(new Ball(g, this.ball, v3(-4.4, 24.2, 9.2)));
  }
  /** Down from the windmill to the lake on nothing but your boots? That is what super run is for. */
  rail() {}

  // --- Animals of the island ----------------------------------------------------------------------
  async critters() {
    const g = this.game,
      calm = async (name, model, o, x, z, r, w = {}) => {
        try {
          const b = await g.bring(name, { model, space: "island", ...o });
          b.place(x, z, Math.random() * 6, o.y ?? null, "island");
          b.brain = wander({ x, z }, r, w);
          return b;
        } catch {
          return null;
        }
      };
    const sheep = await Promise.all([[70, 66], [74, 70], [66, 71], [78, 64], [22, 104]].map(([x, z], i) => calm(`sheep${i}`, "sheep", { radius: 0.42, speed: 0.9 }, x, z, 6, { pause: [3, 10], speed: 0.7, flee: 1.6, fleeSpeed: 2.6 })));
    // Sheep are very soft
    g.prop({
      update: () => {
        const p = g.player;
        if (p.grounded || p.vel.y > -1 || g.space.id !== "island") return;
        for (const s of sheep)
          if (s && flat(s.pos, p.pos) < 0.75 && p.pos.y - s.pos.y < 1.1 && p.pos.y > s.pos.y + 0.3) {
            p.pos.y = s.pos.y + (s.actor.top ?? 0.62) + 0.05;
            p.bounce(10.5, { sound: "bounce_2" });
            s.actor.boing?.();
            s.actor.land?.(1.4);
            g.audio.sfx(["sheep_1", "sheep_2", "sheep_3"], { pos: s.pos });
            g.fx.puff(s.pos, { color: "#ffffff", n: 10, size: 0.3, y: 0.8 });
          }
      },
    });
    for (const s of sheep) if (s) g.act({ space: "island", pos: () => s.pos, r: 1.5, prio: -0.4, icon: "heart", label: "", h: 1.2, run: () => this.stroke(s, ["sheep_1", "sheep_2", "sheep_3"]) });
    const others = [
      ["hedgehog0", "hedgehog", { radius: 0.15, speed: 0.7 }, -90, 38, 5, { pause: [2, 6] }, ["leaves_1", "leaves_2"]],
      ["crab0", "crab", { radius: 0.15, speed: 1.2 }, 196, 30, 5, { pause: [0.5, 2], speed: 1.4, flee: 2.4, fleeSpeed: 3 }, ["fnug_rustle_1"]],
      ["crab1", "crab", { radius: 0.15, speed: 1.2 }, 192, -28, 5, { pause: [0.5, 2], speed: 1.4, flee: 2.4, fleeSpeed: 3 }, ["fnug_rustle_2"]],
      ["frog1", "frog", { radius: 0.15, speed: 1.6 }, -30, 118, 4, { pause: [1, 5], hop: 0.7 }, ["frog_1", "frog_2"]],
      ["duckL0", "duck", { radius: 0.2, speed: 0.8, swims: true, actor: { drake: true } }, -40, 100, 10, { pause: [2, 6], speed: 0.7 }, ["duck_1", "duck_2"]],
      ["duckL1", "duck", { radius: 0.2, speed: 0.8, swims: true }, -34, 95, 10, { pause: [2, 6], speed: 0.7 }, ["duck_1", "duck_3"]],
    ];
    for (const [n, m, o, x, z, r, w, snd] of others) {
      const b = await calm(n, m, o, x, z, r, w);
      if (b) g.act({ space: "island", pos: () => b.pos, r: 1.3, prio: -0.4, icon: "heart", label: "", h: 0.8, run: () => this.stroke(b, snd) });
    }
    // The secret behind the waterfall
    this.cave = new Cave(g);
    this.cave.load();
    // Ice cream, and those who are after it
    this.gulls = new Gulls(g, this);
    await this.gulls.load();
  }
  /** Small things in the air and the water, thousands of them, moved by the graphics card. */
  async swarm() {
    this.birds = new Birds(this.game, this);
    this.birds.prepare();
    this.nature = new Nature(this.game, this);
    const g = this.game,
      sc = g.world.scene,
      gr = g.world.ground,
      S = await SWARM["../render/swarm.js"]?.().catch(() => null);
    this.swarms = [];
    if (!S) return;
    const low = g.engine.q?.name === "low";
    const round = (x, z, r, n, h = 0.5) =>
      Array.from({ length: low ? Math.ceil(n / 2) : n }, (_, i) => {
        const a = i * 2.39996,
          d = r * Math.sqrt((i + 0.5) / n),
          X = x + Math.cos(a) * d,
          Z = z + Math.sin(a) * d;
        return v3(X, Math.max(gr.heightAt(X, Z), gr.waterAt(X, Z)) + h, Z);
      });
    const put = (name, at, reach, ...args) => {
      try {
        const w = new S[name](sc, ...args);
        w.near = (q) => flat(q, at) < reach;
        const up = w.update.bind(w);
        const o = { near: w.near, update: (dt, t, f) => up(dt, f), swarm: w, name };
        g.props.add(o);
        this.swarms.push(o);
        return w;
      } catch (err) {
        console.error(name, err);
        return null;
      }
    };
    put("Butterflies", REGIONS.meadow, 130, gr, [...round(100, 120, 34, 26), ...round(70, 96, 16, 8), ...round(118, 98, 10, 6)], { flowers: g.world.items });
    put("Butterflies", REGIONS.hill, 80, gr, [...round(8, 14, 16, 10), ...round(30, 40, 14, 6)], { flowers: g.world.items });
    put("Butterflies", REGIONS.forest, 90, gr, round(-126, 30, 20, 12), { flowers: g.world.items });
    this.fireflies = put("Fireflies", REGIONS.bog, 90, [...round(P.bogStage.x, P.bogStage.z, 30, 60, 1), ...round(P.bogHut.x, P.bogHut.z, 14, 20, 1)], {});
    put("Fireflies", P.lake, 80, round(P.lake.x, P.lake.z, 36, 30, 0.8), {});
    put("Fish", P.lake, 60, round(P.lake.x, P.lake.z, 16, 26, -0.4), {
      onSplash: (x, y, z, down) => {
        g.world.water?.ripple?.(x, z, down ? 0.8 : 0.4);
        if (down) g.audio.sfx(["step_water_1", "step_water_3"], { pos: v3(x, y, z), gain: 0.5, rate: 0.8 });
      },
    });
    put("Birds", REGIONS.beach, 260, v3(P.lighthouse.x + 6, 34, P.lighthouse.z), {});
    put("Birds", REGIONS.mountain, 260, v3(P.peak.x, 84, P.peak.z), {});
    put("Bees", { x: 120, z: 99 }, 60, round(120, 99, 5, 24, 1), {});
  }
  *stroke(b, sound) {
    const g = this.game,
      a = b.actor;
    b.stop();
    g.player.yaw = Math.atan2(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z);
    g.hero.gesture("pet");
    a.feel?.("love");
    g.audio.sfx(sound, { pos: b.pos });
    g.stats.pets++;
    yield 0.5;
    g.fx.hearts(b.pos, 4, a.headHeight ?? 0.5);
    yield 0.6;
  }

  // --- Something is odd about this hill --------------------------------------------------------------
  clues() {
    const g = this.game;
    let beat = 0,
      still = 0;
    g.prop({
      update: (dt) => {
        if (g.space.id !== "island" || g.did("sneeze")) return;
        const p = g.player;
        const d = Math.hypot(p.pos.x, p.pos.z);
        beat -= dt;
        still = p.stillT > 1 && d < 30 ? still + dt : 0;
        // Stand still on the hill and you can feel it
        if (beat < 0 && d < 34) {
          beat = 3.4;
          g.audio.sfx("heartbeat", { gain: 0.16 + 0.3 * smooth(2, 8, still), vary: 0 });
          if (still > 5) g.cam.shake(0.07);
        }
        if (still > 9 && !g.did("clue_heart") && !g.talking && !g.cutscene) {
          g.mark("clue_heart");
          g.tell(G.uNight.value > 0.4 ? "muf_12" : "muf_9", { prio: 1 });
        }
      },
    });
  }
  step() {}
}

/** A mushroom you can jump on. */
let capGeo = null,
  stemGeo = null;
class Shroom {
  constructor(g, pos, { size = 1, color = "#e2453c", bouncy = true, delay = 0, always = false } = {}) {
    Object.assign(this, { g, pos, size, bouncy });
    this.s = new Spring(0, 240, 9);
    this.grow = new Spring(always ? 1 : 0, 70, 7);
    this.wait = delay;
    this.glow = 0;
    this.make(color);
    this.near = (q) => Math.abs(q.x - pos.x) + Math.abs(q.z - pos.z) < 130;
    g.props.add(this);
    this.top = pos.y + 0.78 * size;
  }
  make(color) {
    if (!capGeo) {
      capGeo = new THREE.SphereGeometry(1, 34, 18, 0, TAU, 0, Math.PI * 0.56);
      const p = capGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          r = Math.hypot(p.getX(i), p.getZ(i));
        p.setY(i, y * 0.62 - 0.05 * smooth(0.8, 1, r));
      }
      capGeo.computeVertexNormals();
      stemGeo = new THREE.CylinderGeometry(0.3, 0.42, 1, 18, 5);
      const q = stemGeo.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const k = 1 - 0.22 * Math.sin((q.getY(i) + 0.5) * Math.PI);
        q.setX(i, q.getX(i) * k);
        q.setZ(i, q.getZ(i) * k);
      }
      stemGeo.computeVertexNormals();
      stemGeo.translate(0, 0.5, 0);
    }
    this.mat = shroomMaterial(color);
    const stem = shroomMaterial("#f6e6cf", true);
    this.cap = new THREE.Mesh(capGeo, this.mat);
    this.stem = new THREE.Mesh(stemGeo, stem);
    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.group.rotation.y = Math.random() * 6;
    for (const m of [this.cap, this.stem]) {
      m.renderOrder = 5;
      const s = new THREE.Mesh(m.geometry, m.material);
      s.layers.set(2);
      s.castShadow = true;
      m.add(s);
      this.group.add(m);
    }
    this.stemMat = stem;
    this.g.world.scene.add(this.group);
  }
  press(k = 1) {
    this.s.v += 9 * k;
  }
  /** How high up one stands on it at the moment. */
  get crown() {
    return this.pos.y + (0.62 * (1 - clamp(this.s.x, -0.6, 0.7) * 0.55) + 0.5) * this.grow.x * this.size;
  }
  update(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.g.audio.sfx(["bubble_pop_1", "bubble_pop_3"], { pos: this.pos, rate: 0.7 });
    }
    this.grow.step(dt, this.wait > 0 ? 0 : 1);
    this.s.step(dt, 0);
    this.glow = damp(this.glow, 0, 2.2, dt);
    const k = Math.max(0.001, this.grow.x) * this.size,
      s = clamp(this.s.x, -0.6, 0.7),
      h = 0.62 * (1 - s * 0.55);
    this.group.scale.setScalar(k);
    this.group.visible = this.grow.x > 0.01;
    this.stem.scale.set(0.9 * (1 + s * 0.25), h, 0.9 * (1 + s * 0.25));
    this.cap.position.y = h - 0.03;
    this.cap.scale.set(1 + s * 0.3, 1 - s * 0.5, 1 + s * 0.3);
    this.mat.uniforms.uGlowA.value = this.glow;
    const g = this.g,
      p = g.player;
    if (!this.bouncy || g.space.id !== "island" || p.ride || this.grow.x < 0.6) return;
    const d = flat(p.pos, this.pos),
      y = this.pos.y + (h + 0.5) * k;
    if (d < 0.95 * k + 0.12) {
      if (p.vel.y <= 0.5 && p.pos.y < y + 0.12 && p.pos.y > this.pos.y + 0.32 * k) {
        p.pos.y = y;
        const held = g.input.down.has("jump");
        p.bounce(held ? 15.5 : 12.8, { sound: ["bounce_1", "bounce_2", "bounce_3"][(Math.random() * 3) | 0] });
        this.press(1.2);
        g.fx.burst(v3(this.pos.x, y, this.pos.z), 14, { y: 0, tile: [TILE.star, TILE.dot], size: 0.16, speed: 3 });
        g.stats.bounces = (g.stats.bounces ?? 0) + 1;
        if (g.stats.bounces % 6 === 1) g.tell("muf_8");
      } else if (p.grounded && d < 0.55 * k + 0.2 && p.pos.y < this.pos.y + 0.32 * k) {
        // Walking into it hops you up by itself: small legs need no perfect jump
        const l = d || 1;
        p.pos.x = this.pos.x + ((p.pos.x - this.pos.x) / l) * (0.55 * k + 0.2);
        p.pos.z = this.pos.z + ((p.pos.z - this.pos.z) / l) * (0.55 * k + 0.2);
      }
    }
  }
}
import { shader, GLSL_ASIDE } from "../render/globals.js";
function shroomMaterial(color, stem = false) {
  return shader({
    uniforms: { uTint: { value: new THREE.Color(color) }, uGlowA: { value: 0 } },
    vertex: `varying vec3 vN, vW, vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec3 vN, vW, vO; uniform vec3 uTint; uniform float uGlowA; ${GLSL_ASIDE}
      void main(){ if (stepAside(vW) < 0.5) discard; vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (!gl_FrontFacing) n = -n; vec3 c = uTint;
        ${stem ? `c *= 0.86 + 0.14 * smoothstep(0.0, 0.6, vO.y); c *= 0.95 + 0.05 * sin(atan(vO.z, vO.x) * 16.0);` : `vec2 q = vec2(atan(vO.z, vO.x), vO.y); float a = q.x / 6.2831 * 7.0, row = floor(vO.y * 4.2); vec2 f = vec2(fract(a + row * 0.5) - 0.5, fract(vO.y * 4.2) - 0.5); float R = max(0.12, length(vO.xz)); float d = length(vec2(f.x * R * 0.9, f.y * 0.22)); c = mix(c, vec3(1.0, 0.96, 0.88), smoothstep(0.115, 0.09, d + 0.02 * sin(row * 7.0))); if (!gl_FrontFacing) c = vec3(0.98, 0.9, 0.78) * (0.85 + 0.15 * sin(atan(vO.z, vO.x) * 60.0));`}
        vec3 o = storyLight(c, n, v, vW, ${stem ? "0.8" : "1.0"}, sunShadow(vW, n), 0.4, c * 0.12, 0.4); o += c * uGlowA * 1.6; gl_FragColor = vec4(applyFog(o, vW), uGlowA > 0.05 ? min(1.0, uGlowA * 2.0) : 0.0); }`,
    side: THREE.DoubleSide,
  });
}

/** A ball with honest physics and no respect for fences. */
class Ball {
  constructor(g, p, at) {
    this.g = g;
    this.p = p;
    this.home = at.clone();
    this.pos = at.clone();
    this.v = v3(0, 0, 0);
    this.r = p.meta?.radius ?? 0.22;
    this.q = new THREE.Quaternion();
    g.swats.add(this);
    this.space = "island";
  }
  near(q) {
    return Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 120;
  }
  hit(from, dir) {
    this.v.set(dir.x * 11, 6.5, dir.z * 11);
    this.g.audio.sfx("ball_bounce", { pos: this.pos });
  }
  update(dt) {
    const g = this.g,
      sp = g.spaces.island,
      p = g.player,
      q = this.pos,
      v = this.v;
    dt = Math.min(dt, 0.033);
    if (g.space.id === "island") {
      const dx = q.x - p.pos.x,
        dz = q.z - p.pos.z,
        d = Math.hypot(dx, dz);
      if (d < this.r + 0.3 && Math.abs(q.y - p.pos.y) < 0.9) {
        const s = Math.max(2, p.speed * 1.45);
        v.x = (dx / (d || 1)) * s;
        v.z = (dz / (d || 1)) * s;
        v.y = Math.max(v.y, 1.6 + p.speed * 0.45);
        if (this.g.time - (this.last ?? 0) > 0.2) g.audio.sfx("ball_bounce", { pos: q, gain: 0.7 });
        this.last = g.time;
      }
    }
    v.y -= 16 * dt;
    q.addScaledVector(v, dt);
    const hit = sp.solids.push(q, this.r, 0.4);
    if (hit) {
      v.x *= -0.5;
      v.z *= -0.5;
    }
    const f = Math.max(sp.floor(q.x, q.z, q.y), sp.water(q.x, q.z) - this.r * 0.8) + this.r;
    if (q.y < f) {
      q.y = f;
      if (v.y < -1.6) g.audio.sfx("ball_bounce", { pos: q, gain: Math.min(0.7, -v.y * 0.08) });
      v.y = v.y < -1.2 ? -v.y * 0.58 : 0;
      const e = 0.4,
        gx = (sp.ground.heightAt(q.x + e, q.z) - sp.ground.heightAt(q.x - e, q.z)) / (2 * e),
        gz = (sp.ground.heightAt(q.x, q.z + e) - sp.ground.heightAt(q.x, q.z - e)) / (2 * e);
      v.x -= gx * 11 * dt;
      v.z -= gz * 11 * dt;
      const k = Math.exp(-(0.55 + (Math.abs(gx) + Math.abs(gz) < 0.12 ? 0.7 : 0)) * dt);
      v.x *= k;
      v.z *= k;
    }
    // Lost at sea or far down the valley: Mormor always has another one
    if (Math.hypot(q.x - this.home.x, q.z - this.home.z) > 60 && flat(q, p.pos) > 45) {
      q.copy(this.home);
      v.set(0, 0, 0);
    }
    const s = Math.hypot(v.x, v.z);
    if (s > 0.02) this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(v3(v.z / s, 0, -v.x / s), (s * dt) / this.r));
    const o = this.p.root;
    o.position.copy(q);
    if (this.p.meta?.centred === false) o.position.y -= this.r;
    o.quaternion.copy(this.q);
    this.p.dirty();
  }
}
export { REGIONS, lerp, wrapAngle, ease };
