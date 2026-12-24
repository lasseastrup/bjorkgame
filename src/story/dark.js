// Mørkeskoven: a gate that knows your friends, light in the palms of your hands, and a terrible
// monster who is afraid of the dark. And then: home, through the air.
import * as THREE from "three";
import { want, reach, use, beat, flat, yawTo, until, over, v3, TILE, lerp, clamp, damp, ease, all, arrive, meet, walk, TAU, smooth, heard } from "./kit.js";
import { freeSpot } from "./quest.js";
import { Rings } from "../game/ride.js";
import { mount, land } from "./flying.js";
import { PLACES as P, REGIONS } from "../world/map.js";
import { G, GLSL_COMMON } from "../render/globals.js";
import { FX_BLEND } from "../render/fx.js";

const D = REGIONS.dark;
export const FRIENDS5 = [["mos", "#8fdc4a"], ["boble", "#58d8e8"], ["sol", "#ffd23c"], ["prut", "#ff9a3c"], ["fnug", "#cfe8ff"]];

/** A little cloud of fireflies that can follow somebody. */
export class Flies {
  constructor(g, at, n = 9) {
    this.g = g;
    this.home = v3(at.x, at.y + 1, at.z);
    this.at = this.home.clone();
    this.n = n;
    this.k = 1;
    this.t = Math.random() * 20;
    const geo = (this.geo = new THREE.BufferGeometry());
    this.p = new Float32Array(n * 3);
    this.q = Array.from({ length: n }, () => ({ p: this.home.clone(), a: Math.random() * TAU, r: 0.4 + Math.random() * 1.1, h: Math.random() * 1.4 - 0.4, s: 0.7 + Math.random() * 0.9 }));
    geo.setAttribute("position", new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(this.q.map((o) => o.a)), 1));
    this.u = { ...G, uK: { value: 1 } };
    this.mesh = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: GLSL_COMMON + `attribute float aS; uniform vec2 uResolution; varying float vB; void main(){ vB = 0.55 + 0.45 * sin(uTime * 2.6 + aS * 5.0); vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(0.62 * uResolution.y / -p.z * projectionMatrix[1][1] * 0.5, 2.0, 90.0) * (0.75 + 0.35 * vB); }`,
        fragmentShader: GLSL_COMMON + `varying float vB; uniform float uK; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); float core = smoothstep(0.22, 0.08, d), glow = exp(-d * d * 5.5) * smoothstep(1.0, 0.7, d); float a = (core + glow * 0.5) * vB * uK; if (a < 0.004) discard; gl_FragColor = vec4((vec3(1.0, 0.98, 0.7) * core * 2.4 + vec3(0.85, 1.0, 0.35) * glow * 1.5) * vB * uK, a); }`,
        ...FX_BLEND,
      }),
    );
    this.mesh.renderOrder = 70;
    this.mesh.frustumCulled = false;
    g.world.scene.add(this.mesh);
    g.props.add(this);
    this.follow = null;
    this.light = g.story.place.lights.add({ pos: this.at, color: "#dcff8a", r: 7.5, k: () => 0.95 * this.k });
  }
  update(dt) {
    this.t += dt;
    const f = typeof this.follow === "function" ? this.follow() : this.follow,
      to = f ?? this.home;
    this.at.x = damp(this.at.x, to.x, f ? 4 : 1.4, dt);
    this.at.y = damp(this.at.y, to.y + (f ? 1.0 : 0), f ? 4 : 1.4, dt);
    this.at.z = damp(this.at.z, to.z, f ? 4 : 1.4, dt);
    this.q.forEach((o, i) => {
      const w = o.a + this.t * o.s * (f ? 1.5 : 0.7),
        r = o.r * (this.tight ?? 1);
      const x = this.at.x + Math.cos(w) * r,
        y = this.at.y + o.h * (this.tight ?? 1) + Math.sin(this.t * 1.7 * o.s + o.a) * 0.25,
        z = this.at.z + Math.sin(w * 1.13) * r;
      o.p.x = damp(o.p.x, x, 5, dt);
      o.p.y = damp(o.p.y, y, 5, dt);
      o.p.z = damp(o.p.z, z, 5, dt);
      this.p.set([o.p.x, o.p.y, o.p.z], i * 3);
    });
    this.geo.attributes.position.needsUpdate = true;
    this.u.uK.value = this.k;
  }
  remove() {
    this.mesh.removeFromParent();
    this.g.props.delete(this);
    this.light.remove();
    this.geo.dispose();
  }
}

export class Dark {
  constructor(story) {
    this.story = story;
    this.game = story.game;
  }
  *run() {
    const g = this.game;
    if (!g.did("gate_told")) yield* this.told();
    this.story.barrierOpen = g.did("gate_open");
    if (!g.did("gate_open")) yield* this.gate();
    this.story.barrierOpen = true;
    if (!g.did("horn_met")) {
      yield* this.wood();
      yield* this.cat();
    }
    yield* this.flight();
  }
  /** "Five colours have come home. But one is missing." */
  *told() {
    const g = this.game,
      st = this.story,
      home = st.home,
      s = home.shop,
      m = home.mormor.actor,
      p = g.player;
    g.tell("home_all5", { prio: 2, keep: 30 });
    g.goalLine = "home_all5";
    const o = home.outside;
    if (g.space.id !== "shop") {
      if (g.space.id === "island") {
        g.setGoal({ icon: "home", x: o.x, z: o.z, say: "home_all5" });
        want(g, { pos: home.outDoor, press: "act", r: 1.6, space: "island" });
      }
      yield () => g.space.id === "shop";
    }
    want(g, null);
    g.setGoal(null);
    yield () => !g.talking && p.free;
    yield* g.scene(
      function* () {
        const q = s.spot("mormor");
        p.place(q.x - 1.2, q.z + 1.1, yawTo({ x: q.x - 1.2, z: q.z + 1.1 }, q), s.spot("doorIn").y);
        g.muffin.beside();
        meet(g, m);
        m.knitting = 0;
        g.cam.two(m, g.hero, { side: 1, dist: 1.1, onto: 0.35 });
        yield* g.say("gat_1", { mood: "sad", gesture: "talk1" });
        g.cam.close(m, { yaw: 0.3, dist: 1.05 });
        yield* g.say("gat_2", { mood: "scared", gesture: "shh" });
        // Muffin, very brave, in the middle of the floor
        const w = yawTo(m.pos, p.pos),
          x = p.pos.x + Math.sin(w + 0.7) * 1.1,
          z = p.pos.z + Math.cos(w + 0.7) * 1.1;
        g.muffin.place(x, z, yawTo({ x, z }, m.pos), null, "shop");
        g.muffin.staged = m.pos;
        g.cam.close(g.muffin.actor, { yaw: 0.35, dist: 1.5 });
        g.muffin.actor.feel("proud");
        yield* g.say("gat_3", { mood: "proud" });
        g.muffin.actor.feel("scared");
        yield beat(g, 0.6);
        m.knitting = 1;
      }.call(this),
    );
    g.mark("gate_told");
  }
  *gate() {
    const g = this.game,
      p = g.player,
      st = this.story,
      gate = st.place.at.gate,
      at = v3(P.gate.x, 0, P.gate.z);
    at.y = g.spaces.island.floor(at.x, at.z + 3, 99);
    g.goalLine = "gat_2";
    if (g.space.id !== "island") {
      const d = st.home.shop.spot("doorIn");
      g.setGoal({ icon: "door", x: d.x, z: d.z, space: "shop" });
      want(g, { pos: d, press: "act", r: 1.2, space: "shop" });
      yield () => g.space.id === "island";
    }
    yield* reach(g, { x: at.x, y: at.y, z: at.z + 5 }, 6, { icon: "map" });
    yield* g.scene(
      function* () {
        const S = v3(at.x, 0, at.z + 6.4);
        p.place(S.x, S.z, Math.PI);
        g.muffin.beside();
        g.mood.tune = { set: null };
        g.cam.cut([at.x + 2.2, at.y + 1.3, at.z + 11], [at.x, at.y + 2.4, at.z], 46);
        yield beat(g, 0.9);
        // One lamp for each friend
        for (let i = 0; i < 5; i++) {
          const [id, c] = FRIENDS5[i],
            q = gate?.spot(`lamp${i}`) ?? v3(at.x + (i - 2) * 0.9, at.y + 3.4 - Math.abs(i - 2) * 0.3, at.z);
          gate?.lamp(i, c, 1.5);
          g.audio.sfx("moonstone", { pos: q, rate: 0.85 + i * 0.12 });
          g.audio.sfx(`stardust_${i * 2 + 1 > 8 ? 8 : i * 2 + 1}`, { gain: 0.8 });
          g.fx.burst(q, 18, { y: 0, tile: [TILE.star, TILE.spark], color: c, size: 0.26, speed: 2.4 });
          g.fx.ring(q, c, 1.2, 0, 0.8);
          void id;
          yield beat(g, 0.55);
        }
        g.sched.run(g.say("gat_4", { mood: "surprised" }));
        yield beat(g, 0.6);
        g.audio.sfx("gate_stone", { pos: at });
        g.cam.shake(0.5);
        for (let i = 0; i < 16; i++) g.fx.add({ x: at.x + (Math.random() - 0.5) * 4, y: at.y + Math.random() * 3, z: at.z + 0.4, vx: Math.random() - 0.5, vy: 0.2, vz: 1, life: 2, size: 0.8, grow: 1, tile: TILE.puff, color: "#b8a8d8", a: 0.35, add: 0, delay: i * 0.05 });
        if (gate) {
          if (gate.open !== undefined) gate.open = 1;
          else {
            const L = gate.j.doorL,
              R = gate.j.doorR;
            yield* over(beat(g, 2.2), (t) => {
              if (L) L.rotation.y = -1.7 * t;
              if (R) R.rotation.y = 1.7 * t;
              gate.dirty();
            }, ease.sine);
          }
        }
        yield beat(g, 1.6);
        this.story.barrierOpen = true;
        st.place.gateOpen?.();
      }.call(this),
    );
    g.mood.tune = null;
    g.mark("gate_open");
  }

  // --- In the dark ----------------------------------------------------------------------------------
  *wood() {
    const g = this.game,
      p = g.player,
      st = this.story,
      lights = st.place.lights;
    const start = { x: 11, z: -128 };
    g.goalLine = "dar_2";
    yield* reach(g, start, 7, { icon: "map" });
    arrive(g, "dark", "dar_title");
    g.circleSize = 2.5;
    g.noDrones = false;
    for (const path of st.routes.dark) g.sched.run(st.waitFor(st.drones.add(path, "dark").then((d) => (d.space = "island"))));
    g.tell("dar_1", { prio: 1, keep: 14 });
    g.tell("dar_2", { prio: 1, keep: 24 });
    // Three stones that have forgotten how to shine
    const S = [[-4, -138], [25, -147], [-4, -160]].map(([x, z]) => freeSpot(g, x, z, 0.8, { max: 5 })),
      F = [[14, -134], [12, -150], [18, -163]].map(([x, z]) => freeSpot(g, x, z, 0.4, { max: 4 }));
    const make = yield* st.waitFor(st.place.manyOf("moonstone", S.map((q, i) => ({ ...q, yaw: i * 2, scale: 1, lit: 0 })), "moonstone"));
    this.stones = S;
    const flies = F.map((q) => new Flies(g, q));
    const lit = S.map((q) => ({ k: 0, l: lights.add({ pos: q, color: "#b8a0ff", r: 15, y: 1.4, k: () => 0 }) }));
    const bonus = () => flies.filter((f) => f.follow && f.k > 0.5).length;
    const eyes = new Eyes(g, v3(P.ruin.x, 0, P.ruin.z + 4));
    let n = Math.min(3, g.tally("stones"));
    for (let i = 0; i < n; i++) this.shine(make, lit, S, i, true), flies[i].remove();
    try {
      for (; n < 3; n++) {
        const f = flies[n],
          s = S[n];
        g.setGoal({ icon: "light", x: f.home.x, z: f.home.z, count: n, total: 3, say: "dar_2" });
        want(g, { pos: f.home, r: 1, space: "island" });
        yield () => flat(p.pos, f.at) < 2.1;
        f.follow = () => p.pos;
        g.audio.sfx("glow_loop", { gain: 0.5 });
        for (let i = 0; i < 4; i++) g.audio.sfx(`stardust_${3 + i}`, { delay: i * 0.09, gain: 0.6 });
        g.circleSize = 4.6;
        g.fx.ring(p.pos, "#dcff8a", 2.2, 0.4, 0.9);
        g.hero.feel("joy");
        g.muffin.cheer();
        g.setGoal({ icon: "star", x: s.x, z: s.z, count: n, total: 3, say: "dar_2" });
        want(g, { pos: s, r: 1, space: "island" });
        yield () => flat(p.pos, s) < 2.3;
        // Into the stone they go
        f.follow = { x: s.x, y: s.y + 0.4, z: s.z };
        f.tight = 0.3;
        const free = p.lock();
        p.yaw = yawTo(p.pos, s);
        g.hero.gesture("give");
        yield beat(g, 0.9);
        yield* over(beat(g, 0.4), (t) => (f.k = 1 - t));
        f.remove();
        this.shine(make, lit, S, n);
        g.circleSize = 3 + n * 0.8;
        g.mark("stones", n + 1);
        g.tell(`num_${n + 1}`, { prio: 3 });
        yield beat(g, 1.4);
        free();
        // The terrible voice
        const at = v3(P.ruin.x, p.pos.y + 3, P.ruin.z + 4),
          roar = [["dar_3", 1], ["dar_5", 0.8], ["dar_6", 0.55]][n];
        eyes.show(true);
        g.audio.sfx("horn_roar", { pos: at, reach: 90, gain: roar[1] });
        g.cam.shake(0.8 * roar[1]);
        g.muffin.startle();
        g.hero.feel("scared");
        g.hero.gesture("gasp");
        yield* g.say(roar[0], { reach: 200, actor: null });
        eyes.show(false);
        if (n === 0) yield* g.say("dar_4", { mood: "scared" });
      }
    } finally {
      want(g, null);
      g.setGoal(null);
      g.sched.run((function* () {
        yield 1.5;
        eyes.remove();
      })());
      void bonus;
    }
  }
  shine(set, lit, S, i, quiet = false) {
    const g = this.game;
    const s = S[i],
      l = lit[i];
    l.on = true;
    l.l.k = () => l.k;
    set?.set(i, { lit: 1 });
    g.sched.run(over(quiet ? 0.05 : 1.4, (t) => (l.k = 1.8 * t), ease.out));
    g.world.ground.dab(s.x, s.z, 6.5);
    if (quiet) return;
    g.audio.sfx("moonstone", { pos: s });
    g.audio.sfx("color_wave", { gain: 0.35 });
    g.fx.burst(s, 40, { y: 1, tile: [TILE.star, TILE.spark], colors: ["#b8a0ff", "#ffffff", "#e8c8ff"], size: 0.3, speed: 4 });
    g.fx.ring(s, "#c9a6ff", 6, 0.2, 1.5);
  }

  // --- The big cat ------------------------------------------------------------------------------------
  *cat() {
    const g = this.game,
      p = g.player,
      st = this.story,
      R = v3(P.ruin.x, 0, P.ruin.z);
    R.y = g.spaces.island.floor(R.x, R.z, 99);
    const b = st.monsters.horn,
      a = b.actor;
    b.held = false;
    b.solid = false;
    b.brain = null;
    b.space = "island";
    b.place(R.x, R.z - 2, 0, null, "island");
    a.shown = true;
    a.curl = 1;
    a.tremble = 1;
    b.wasNear = undefined;
    g.goalLine = "dar_9";
    const lamp = st.place.lights.add({ pos: () => a.pos, color: "#a98cff", r: 13, y: 2.5, k: () => this.glow ?? 0.25 });
    this.lamp = lamp;
    g.setGoal({ icon: "paw", x: R.x, z: R.z, say: "dar_9" });
    want(g, { pos: { x: R.x, y: R.y, z: R.z + 6 }, r: 1.5, space: "island" });
    let whine = 0;
    yield (dt) => {
      if ((whine -= dt) < 0) {
        whine = 3.6;
        g.audio.sfx(["horn_whimper_1", "horn_whimper_2"], { pos: b.pos, reach: 40, gain: 0.7 });
      }
      return flat(p.pos, b.pos) < 11;
    };
    want(g, null);
    yield* g.scene(
      function* () {
        g.mood.tune = { set: null, fade: 3 };
        p.yaw = yawTo(p.pos, b.pos);
        // Over the child's shoulder, whichever way they came
        const w = yawTo(b.pos, p.pos),
          seen = (q, back, side, up) => [q.x + Math.sin(w) * back + Math.cos(w) * side, up, q.z + Math.cos(w) * back - Math.sin(w) * side];
        g.cam.cut(seen(p.pos, 3.6, 1.4, p.pos.y + 1.7), [b.pos.x, R.y + 1.4, b.pos.z], 42);
        g.sched.run(g.cam.move(seen(b.pos, 6.4, 3.6, R.y + 1.5), [b.pos.x, R.y + 1.2, b.pos.z], { time: beat(g, 5), fov: 42 }));
        yield beat(g, 1.6);
        this.glow = 0.7;
        g.audio.sfx("horn_whimper_1", { pos: b.pos });
        yield* g.say("dar_7", { mood: "scared" });
        yield beat(g, 0.4);
        // The two of them whisper; between them two yellow eyes shine in the dark
        const d = v3(b.pos.x - p.pos.x, 0, b.pos.z - p.pos.z).normalize(),
          [gap, back] = g.cam.portrait ? [0.92, 3.7] : [1.15, 2.9], // upright they put their heads together
          m = { x: p.pos.x - d.z * gap, z: p.pos.z + d.x * gap },
          eye = { x: (p.pos.x + m.x) / 2 - d.x * back - d.z * 0.35, z: (p.pos.z + m.z) / 2 - d.z * back + d.x * 0.35 };
        g.muffin.place(m.x, m.z, yawTo(m, { x: p.pos.x - d.x, z: p.pos.z - d.z }), null, "island");
        g.muffin.staged = { x: p.pos.x - d.x * 0.9, z: p.pos.z - d.z * 0.9 };
        p.yaw = yawTo(p.pos, { x: m.x + d.x * 0.5, z: m.z + d.z * 0.5 });
        g.hero.lookAt(g.muffin.actor.pos);
        g.cam.cut([eye.x, p.pos.y + 1.0, eye.z], [(p.pos.x + m.x) / 2 + d.x, p.pos.y + 0.78, (p.pos.z + m.z) / 2 + d.z], 36);
        g.cam.film(back, 0.55);
        yield* g.say("dar_8", { mood: "surprised", gesture: "talk1" });
        g.hero.lookAt(null);
        p.yaw = yawTo(p.pos, b.pos);
        yield* g.say("dar_9");
      }.call(this),
    );
    // Tiptoe
    p.speedScale = 0.42;
    try {
      let k = 0;
      a.tremble = 1;
      const purr = { l: null };
      while (k < 3) {
        yield* use(g, { pos: () => ({ x: b.pos.x, y: R.y, z: b.pos.z + 1.6 }), icon: "hand", label: "Klap", r: 2.3, h: 2.2, goal: { say: "dar_9", count: k, total: 3 } });
        k++;
        const free = p.lock();
        p.yaw = yawTo(p.pos, b.pos);
        g.hero.gesture("pet");
        yield beat(g, 0.5);
        a.tremble = 1 - k / 3;
        a.feel(k < 2 ? "surprised" : k < 3 ? "neutral" : "happy");
        g.fx.hearts(v3(b.pos.x, R.y + 0.6, b.pos.z + 1), 3 + k, 1.2);
        this.glow = 0.7 + k * 0.25;
        // With every stroke a few more stars dare to come out
        this.stars(k);
        g.audio.sfx(`stardust_${k * 2}`, { gain: 0.8 });
        purr.l ??= g.audio.sfx("horn_purr_loop", { loop: true, pos: b.pos, gain: 0.35 });
        purr.l?.setGain?.(0.3 + k * 0.2);
        yield beat(g, 1.1);
        free();
      }
      this.purr = purr.l;
    } finally {
      p.speedScale = 1;
    }
    yield* g.scene(
      function* () {
        meet(g, a);
        a.curl = 0;
        a.tremble = 0;
        g.mood.tune = { set: "reunion", gains: { reunion: 0.5 } };
        g.cam.two(g.hero, a, { side: 1, dist: 1.08, onto: 0.46, height: -0.5 });
        yield beat(g, 1.3);
        yield* g.say("dar_10", { mood: "sad" });
        // He sits up, and there it hangs: the only thing he has kept
        a.sit = 1;
        yield beat(g, 1.1);
        const tag = v3().setFromMatrixPosition(a.j.tag.matrixWorld),
          f = a.yaw,
          near = (d, side, up) => [tag.x + Math.sin(f) * d + Math.cos(f) * side, tag.y + up, tag.z + Math.cos(f) * d - Math.sin(f) * side],
          words = [tag.x, tag.y - 0.36, tag.z];
        const glint = st.place.lights.add({ pos: () => ({ x: tag.x + Math.sin(f) * 1.1, y: tag.y + 0.2, z: tag.z + Math.cos(f) * 1.1 }), color: "#ffd9a0", r: 3.2, y: 0, k: () => 2.2 });
        g.cam.cut(near(2.3, 0.55, -0.55), words, 28);
        g.sched.run(g.cam.move(near(1.62, 0.2, -0.4), words, { time: beat(g, 4.6), fov: 28 }));
        g.fx.burst(v3(...words), 6, { y: 0, tile: TILE.spark, color: "#ffe27a", size: 0.14, speed: 0.8 });
        yield* g.say("dar_11");
        yield beat(g, 0.7); // time to spell one's way through it
        g.cam.close(a, { yaw: 0.4, dist: 1.1, height: 0 });
        glint.remove();
        yield* g.say("dar_12", { mood: "sad" });
        // The child goes the last steps without being asked, and he lays his big head in their arms
        const w = yawTo(b.pos, p.pos),
          at = (d, side, up) => [b.pos.x + Math.sin(w) * d + Math.cos(w) * side, R.y + up, b.pos.z + Math.cos(w) * d - Math.sin(w) * side],
          put = (who, d, side) => who.place(at(d, side)[0], at(d, side)[2], w + Math.PI, null, "island");
        a.sit = 0;
        a.face(w);
        put(p, 3, 0);
        put(g.muffin, 3.3, -1.5);
        g.muffin.staged = b.pos;
        g.cam.cut(at(3.9, 4.4, 1.5), at(1.2, 0, 1.35), 42);
        g.sched.run(g.cam.move(at(3.1, 2.9, 1.05), at(0.75, 0, 0.92), { time: beat(g, 8), fov: 40 }));
        yield beat(g, 0.5);
        a.nuzzle = 1;
        yield* walk(g, at(1.3, 0)[0], at(1.3, 0)[2], { speed: 0.9 });
        p.yaw = w + Math.PI;
        a.feel("love");
        g.hero.feel("love");
        g.hero.gesture("hug", { hold: true });
        yield beat(g, 1.1);
        g.fx.hearts(v3(...at(1.1, 0, 0.6)), 5, 1);
        yield* g.say("dar_13", { mood: "love" });
        yield beat(g, 0.6);
        // The last colour
        a.gesture("cheer");
        g.audio.sting("sting_friend", { duck: 0.2 });
        g.fx.burst(b.pos, 80, { y: 1.4, speed: 8, tile: [TILE.star, TILE.splat, TILE.petal], colors: ["#b48cff", "#8f7bff", "#ff9ee0", "#ffffff"], size: 0.4, life: 1.6, add: 0.5 });
        let done = false;
        g.cam.cut([R.x + 6, R.y + 25, R.z + 46], [R.x, R.y + 1, R.z + 2], 52);
        g.restore("dark", { x: b.pos.x, z: b.pos.z }, { speed: 20, radius: 100, onDone: () => (done = true) });
        st.place.darkLit = true;
        g.circleSize = null;
        this.glow = 1.3;
        g.sched.run(g.cam.move([R.x - 14, R.y + 30, R.z + 40], [R.x, R.y + 6, R.z - 14], { time: 6, fov: 52 }));
        a.nuzzle = 0;
        g.hero.stopGestures();
        g.muffin.staged = null;
        yield* until(() => done, beat(g, 5.5));
        g.drones?.befriend("dark");
        g.cam.two(g.hero, a, { side: 1, dist: 1.08, onto: 0.46, height: -0.5 });
        a.fly = 0.4;
        yield* g.say("dar_14", { mood: "happy" });
        g.muffin.actor.feel("joy");
        g.hero.gesture("cheer");
        yield beat(g, 0.7);
      }.call(this),
    );
    g.mark("horn_met");
    g.mood.tune = null;
  }
  /** The night sky opens above the ruin. */
  stars(k) {
    const g = this.game;
    g.world.sky.starBoost = k / 3;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * TAU,
        r = 5 + Math.random() * 18;
      g.fx.add({ x: g.player.pos.x + Math.cos(a) * r, y: g.player.pos.y + 9 + Math.random() * 9, z: g.player.pos.z + Math.sin(a) * r - 6, life: 3, size: 0.5, tile: TILE.star, color: "#efe2ff", add: 1, twinkle: 5, delay: Math.random() * 0.8 });
    }
  }

  // --- Home through the air ---------------------------------------------------------------------------------
  *flight() {
    const g = this.game,
      p = g.player,
      st = this.story,
      b = st.monsters.horn,
      a = b.actor,
      R = P.ruin,
      home = st.home;
    st.locked = true;
    if (b.space !== "island" || flat(b.pos, R) > 20) {
      // Coming back to a saved game: he waits by the ruin, or wherever you are
      if (g.space.id !== "island") yield* g.enter("island", home.outside, { yaw: home.outside.yaw });
      const q = flat(p.pos, R) < 60 ? { x: R.x, z: R.z } : freeSpot(g, p.pos.x + 5, p.pos.z + 5, 2.4);
      b.place(q.x, q.z, 0, null, "island");
      a.shown = true;
      b.wasNear = undefined;
      b.held = false;
      b.brain = null;
      a.curl = a.tremble = 0;
      st.place.darkLit = true;
      yield* use(g, { pos: b.pos, icon: "fly", label: "Flyv", r: 3.2, h: 2.6 });
    }
    this.purr?.stop?.(1);
    const way = [[8, 30, -150], [-4, 38, -120], [-28, 42, -94], [-58, 36, -73], [-94, 31, -66], [-126, 38, -36], [-138, 38, 4], [-132, 30, 46], [-98, 24, 74], [-62, 13, 94], [-30, 9, 101], [6, 20, 118], [52, 30, 108], [100, 20, 124], [146, 18, 96], [190, 12, 54], [212, 14, 8], [186, 24, -34], [140, 30, -62], [96, 36, -44], [58, 42, -12], [36, 40, 26]];
    const ride = yield* mount(g, b);
    g.mood.tune = { set: "flight" };
    g.audio.sfx("horn_roar", { pos: b.pos, rate: 1.3, gain: 0.5 });
    const rings = new Rings(g, way, { r: 4.6 });
    this.rings = rings;
    const t0 = 22.6;
    ride.v = 6;
    ride.vy = 7;
    ride.flap(1.2);
    g.tell("fly_1", { prio: 3 });
    g.ui.hint("jump");
    let told = 0;
    const flap = g.on("flap", () => {
      told > 1 && g.ui.hint(null);
    });
    want(g, { fly: rings });
    let t = 0;
    try {
      yield (dt) => {
        t += dt;
        ride.goal = rings.next ?? { x: 0, y: 34, z: 22 };
        ride.help = t < 6 ? 1.4 : 1;
        // Night turns into morning on the way home
        const k = clamp(rings.i / (way.length - 1));
        this.skyK = damp(this.skyK ?? 0, k, 0.5, dt);
        g.mood.hour = (t0 + 11.2 * smooth(0, 1, this.skyK)) % 24;
        g.mood.rate = 2;
        if (told === 0 && t > 3.2) (told = 1), g.tell("fly_4", { prio: 2 });
        if (told === 1 && t > 8) (told = 2), g.ui.hint(null), g.tell("fly_2", { prio: 2 });
        if (told === 2 && t > 13) (told = 3), g.tell("fly_3", { prio: 2 });
        g.setGoal({ icon: "fly", x: 0, z: 0, silent: true, count: rings.i, total: way.length, say: "fly_3" });
        g.crumbs.set(null);
        return rings.done || (g.fast && t > 0.5);
      };
    } finally {
      flap();
      g.ui.hint(null);
      want(g, null);
      g.setGoal(null);
    }
    rings.remove();
    g.stats.rings = rings.got;
    const spot = freeSpot(g, 1.5, 15.5, 1.8, { max: 5 });
    yield* land(g, ride, spot, Math.PI);
    g.mood.hour = 9.6;
    g.friend("horn");
    g.mark("horn_home_flown");
    g.world.sky.starBoost = 0;
    this.lamp?.remove();
  }
}
/** Two great eyes in the dark, much larger than the one they belong to. */
class Eyes {
  constructor(g, at) {
    this.g = g;
    at.y = g.spaces.island.floor(at.x, at.z, 99) + 5.5;
    this.k = 0;
    this.goal = 0;
    this.u = { ...G, uK: { value: 0 }, uBlink: { value: 1 } };
    const q = new THREE.PlaneGeometry(11, 5);
    this.mesh = new THREE.Mesh(
      q,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: GLSL_COMMON + `varying vec2 vQ; void main(){ vQ = position.xy; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + r * position.x + vec3(0.0, position.y, 0.0), 1.0); }`,
        fragmentShader: GLSL_COMMON + `varying vec2 vQ; uniform float uK, uBlink; void main(){ vec2 p = vec2(abs(vQ.x) - 2.7, vQ.y); p = mat2(0.94, 0.34, -0.34, 0.94) * p; p.y /= max(0.04, uBlink); float d = length(p * vec2(0.72, 1.25)); float e = smoothstep(1.12, 1.0, d); float pup = smoothstep(0.24, 0.3, length(p * vec2(1.5, 0.62))); float g = exp(-d * d * 0.7) * 0.4; vec3 c = mix(vec3(0.72, 0.5, 1.0), vec3(1.0, 0.92, 0.6), e); float a = (e * pup + g) * uK; if (a < 0.004) discard; gl_FragColor = vec4(c * (e * pup * 1.7 + g * 0.8) * uK, a); }`,
        ...FX_BLEND,
      }),
    );
    this.mesh.position.copy(at);
    this.mesh.renderOrder = 70;
    this.mesh.frustumCulled = false;
    g.world.scene.add(this.mesh);
    g.props.add(this);
    this.t = 0;
  }
  show(on) {
    this.goal = on ? 1 : 0;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    this.k = damp(this.k, this.goal, 5, dt);
    this.u.uK.value = this.k;
    const b = this.t % 2.3;
    this.u.uBlink.value = b > 2.1 ? Math.abs(Math.cos(((b - 2.1) / 0.2) * Math.PI)) : 1;
    this.mesh.visible = this.k > 0.01;
  }
  remove() {
    this.mesh.removeFromParent();
    this.g.props.delete(this);
  }
}
export { all, lerp, heard, D };
