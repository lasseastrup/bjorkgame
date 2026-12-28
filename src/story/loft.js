// Under the roof. One's own room: a bed in a tree, a telescope that sees the whole island, and a board with every letter that
// has come. And next door, at the foot of Mormor's bed, an old trunk.
import * as THREE from "three";
import { item, foldedCape } from "../game/items.js";
import { toyMaterial, paintGeo as P, mergeToys } from "../game/brush.js";
import { sheetMaterial, printed, SHAPE } from "../render/sheet.js";
import { Letter, tinyLetter, W, H } from "../game/letters.js";
import { MAIL } from "../content/mail.js";
import { CAPES, capeIcon } from "../content/capes.js";
import { PLACES as PL } from "../world/map.js";
import { strokes } from "./care.js";
import { beat, over, until, v3, lerp, smooth, ease, pick, yawTo, flat, TILE, TAU } from "./kit.js";
import { rng } from "../core/math.js";

const UP = 2.95, // the floor up here
  DECK = 4.27; // and the bed
/** What the telescope is turned to: a place, where one sees it from, how high up it is, how much of it there is (degrees). */
const SIGHTS = {
  mill: { at: PL.windmill, from: [-12, 8, -24], up: 6.4, wide: 30 },
  light: { at: PL.lighthouse, from: [-34, 9, 18], up: 8.6, wide: 30 },
  toes: { at: PL.toes, from: [-22, 7, -13], up: 1.3, wide: 22 },
  factory: { at: PL.factory, from: [-96, 26, 24], up: 25, wide: 34 },
};
/** Letters on the board: how many beside each other, how big (half the width), how far apart. The more, the smaller. */
export const hung = (n) => (n < 4 ? [3, 0.1, 0.235, 0.2] : n < 9 ? [4, 0.078, 0.178, 0.205] : [5, 0.068, 0.15, 0.162]);

/** A patchwork quilt that lies over somebody: from the foot of the bed (u 0) to the chin (u 1), and down at both sides. */
class Quilt {
  constructor() {
    const nx = (this.nx = 40),
      nz = (this.nz = 26),
      n = (nx + 1) * (nz + 1),
      idx = [],
      uv = new Float32Array(n * 2);
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i;
        uv.set([i / nx, j / nz], k * 2);
        if (i < nx && j < nz) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
      }
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setIndex(idx);
    this.tex = printed(
      768,
      (d, S) => {
        const R = rng(8),
          C = ["#3f7fb8", "#e8574e", "#f0b53c", "#5fae5a", "#8a63b8", "#f08fae", "#57b8c8"],
          [a, b] = [7, 5];
        for (let y = 0; y < b; y++)
          for (let x = 0; x < a; x++) {
            const [w, h] = [S / a, S / b],
              c = C[(x * 3 + y * 5) % C.length];
            d.save();
            d.beginPath();
            d.rect(x * w, y * h, w, h);
            d.clip();
            d.translate(x * w, y * h);
            d.fillStyle = c;
            d.fillRect(0, 0, w, h);
            d.fillStyle = "rgba(255,250,235,0.85)";
            const kind = (x + y * 2) % 4;
            if (kind === 0) for (let k = -4; k < 9; k++) d.beginPath(), d.moveTo(0, k * 26), d.lineTo(w / 2, k * 26 + 34), d.lineTo(w, k * 26), d.lineTo(w, k * 26 + 11), d.lineTo(w / 2, k * 26 + 45), d.lineTo(0, k * 26 + 11), d.fill();
            if (kind === 1) SHAPE.star(d, w / 2, h / 2, w * 0.3, 0.2), d.fill();
            if (kind === 3) for (let k = 0; k < 12; k++) SHAPE.dot(d, ((k % 3) + 0.5 + (Math.floor(k / 3) % 2 ? 0.25 : -0.2)) * (w / 3), (Math.floor(k / 3) + 0.5) * (h / 4), 7), d.fill();
            // Puffy in the middle, and stitches at the edges
            const s = d.createRadialGradient(w * 0.45, h * 0.4, w * 0.1, w / 2, h / 2, w * 0.78);
            s.addColorStop(0, "rgba(255,255,255,0.12)");
            s.addColorStop(0.55, "rgba(255,255,255,0)");
            s.addColorStop(1, "rgba(40,20,40,0.42)");
            d.fillStyle = s;
            d.fillRect(0, 0, w, h);
            d.strokeStyle = "rgba(255,248,230,0.8)";
            d.lineWidth = 2.6;
            d.setLineDash([9 + R() * 2, 7]);
            d.strokeRect(6, 6, w - 12, h - 12);
            d.restore();
          }
        // Turned down at the chin
        d.fillStyle = "#fbf3e2";
        d.fillRect(S * 0.925, 0, S * 0.075, S);
      },
      { repeat: false },
    );
    this.mesh = new THREE.Mesh(g, sheetMaterial({ print: this.tex, back: "#fbf3e2", through: 0, gloss: 0.08, trans: 0.12 }));
    this.mesh.renderOrder = 30;
    this.mesh.frustumCulled = false;
    const s = new THREE.Mesh(g, this.mesh.material);
    s.layers.set(2);
    s.castShadow = true;
    s.frustumCulled = false;
    this.mesh.add(s);
  }
  /** `k` 0: at the feet, 1: up to the chin. Everything as seen from the middle of the house. */
  lay(o, k, time) {
    const { nx, nz } = this,
      p = this.geo.attributes.position,
      x0 = 4.83,
      len = lerp(0.98, 1.44, k),
      mid = -0.1, // where somebody lies …
      flat = 4.272;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = (j / nz) * 2 - 1,
          x = x0 + u * len,
          z = -0.245 + v * 0.455,
          dz = Math.abs(z - mid),
          // … toes, a wide coat, a chest that breathes
          top = smooth(5.6, 5.76, x) * lerp(0.31, 0.27 + 0.012 * Math.sin(time * 1.7), smooth(5.85, 6.15, x)),
          w = lerp(0.13, 0.225, smooth(5.72, 5.98, x)) - 0.03 * smooth(6.05, 6.25, x),
          body = top * (smooth(w + 0.15, w - 0.05, dz) - 0.1 * (dz / 0.3) ** 2),
          puff = 0.011 * Math.abs(Math.sin(u * 7 * Math.PI) * Math.sin(((v + 1) / 2) * 5 * Math.PI)) ** 0.6,
          side = smooth(0.9, 1, Math.abs(v)),
          fold = 0.02 * smooth(0.9, 0.96, u);
        p.setXYZ(j * (nx + 1) + i, o.x + x, o.y + flat + Math.max(0, body) + puff + fold - 0.07 * side - 0.05 * smooth(0.97, 1, u) * (1 - k * 0.6), o.z + z);
      }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

export class Loft {
  constructor(house) {
    this.house = house;
    this.g = house.g;
    this.stage = house.stage;
    house.add("bed", { r: 0.62, icon: "seng", label: "Sov", when: () => this.g.player.pos.y > house.room.origin.y + 3.9, run: () => this.stage.play(this.sleep()) });
    house.add(house.at(4.12, UP, -0.92), { r: 0.62, icon: "kikkert", label: "Kikkert", when: () => this.g.player.pos.y < house.room.origin.y + 3.6, run: () => this.stage.play(this.gaze()) });
    house.add(house.at(4.98, UP, -1.5), { r: 0.6, icon: "brev", label: "Mine breve", when: () => this.g.player.pos.y < house.room.origin.y + 3.6, run: () => this.stage.play(this.letters()) });
    house.add("trunk", { r: 0.8, icon: "kiste", label: "Kisten", when: () => !house.asleep, run: () => this.stage.play(this.trunk()) });
  }
  sfx(id, o) {
    return this.g.audio.sfx(id, o);
  }
  get mail() {
    return MAIL.filter((q) => !q.parcel && this.g.state.done[`mail_${q.id}`]);
  }
  // --- To bed ----------------------------------------------------------------------------------------------------------------------
  *sleep() {
    const { g, house, stage: s } = this,
      room = s.room,
      o = room.origin,
      h = g.hero,
      m = g.muffin,
      p = g.player,
      at = (x, y, z) => s.at(x, y, z),
      M = house.mormor,
      up = !house.night; // she is still awake
    // In under the quilt, boots and all
    s.frame({ hero: [5.42, -0.1, Math.PI / 2, DECK], muffin: [6.28, -0.5, -0.6, DECK + 0.02, true], cam: [4.55, 5.35, 1.9], look: [5.75, 4.5, -0.2], fov: 44, blur: 0.1, tall: { cam: [4.6, 5.6, 2.7], look: [5.85, 4.5, -0.2], fov: 42 } });
    h.feel("sleepy");
    p.aloft = "still";
    yield beat(g, 0.45);
    this.sfx("jump_1", { gain: 0.5 });
    const from = p.pos.clone(),
      lie = at(5.77, 4.36, -0.1),
      quilt = s.put((this.quilt ??= new Quilt()).mesh),
      warm = s.glide(0, 5);
    room.want.bed = 1; // the one that was painted there makes room for one that moves
    s.off.push(() => (room.want.bed = 0));
    s.each(() => this.quilt.lay(o, warm.v, g.time));
    this.quilt.lay(o, 0, 0);
    quilt.visible = true;
    yield* over(beat(g, 0.5), (k) => {
      p.pos.lerpVectors(from, lie, k);
      p.pos.y += Math.sin(Math.PI * k) * 0.3;
      p.yaw = lerp(Math.PI / 2, -Math.PI / 2, smooth(0, 0.7, k));
      h.tilt.x = (-Math.PI / 2 + 0.1) * ease.in(k);
    });
    s.moved = true;
    this.sfx("fluff_2");
    warm.to = 1;
    g.fx.puff(at(6.2, 4.6, -0.2), { color: "#fff6ea", n: 5, size: 0.2, speed: 0.5, up: 0.3 });
    h.hand("L", () => at(4.86 + 1.42 * warm.v, 4.58, 0.02)).hand("R", () => at(4.86 + 1.42 * warm.v, 4.58, -0.22));
    m.actor.feel("sleepy");
    yield beat(g, 0.7);

    // Evening outside, and there she comes up the ladder
    if (up) {
      if (house.hour < 19.4 || house.hour > 20.4) yield* house.pass(20.1, beat(g, 1.5));
      M.stop();
      M.held = true;
      M.actor.knitting = 0;
      M.place(o.x + 5.24, o.z + 0.56, 2.35, o.y + 3.62, "house");
      s.off.push(() => house.settle());
      h.feel("happy");
      if (m.on) m.place(o.x + 5.6, o.z - 0.5, 1.2, o.y + DECK + 0.02, "house");
      const eye = at(5.24, 4.7, 0.5);
      h.lookAt(() => eye);
      m.actor.lookAt(() => eye);
      M.actor.lookAt(() => at(6.4, 4.5, -0.1));
      M.actor.feel("love");
      this.sfx("step_wood_2", { gain: 0.6 });
      g.cam.cut(...this.view([6.62, 5.12, -0.98], [5.62, 4.6, 0.16], 46, [6.66, 5.3, -1.12], [5.66, 4.62, 0.12], 52));
      g.cam.film(1.6, 0.25);
      yield* g.say("hus_se_1", { actor: M.actor, mood: "love" });
      this.sfx("stardust_2", { gain: 0.5 });
      g.fx.hearts(at(5.6, 4.7, 0.3), 5, 0.1);
      yield beat(g, 0.7);
    }
    // Out with the lamp, on with the stars
    h.lookAt(null);
    m.actor.lookAt(null);
    this.sfx("lantern", { gain: 0.5, rate: 0.8 });
    const lamp = room.on.mine,
      star = room.want.star;
    room.on.mine = 0;
    room.want.star = 1;
    s.off.push(() => ((room.on.mine = lamp), (room.want.star = star)));
    g.mood.tune = { set: "night", house: true, fade: 1 };
    s.off.push(() => (g.mood.tune = null));
    house.setHour(21);
    if (up) M.space = "none";
    if (m.on) m.place(o.x + 6.28, o.z - 0.5, -0.6, o.y + DECK + 0.02, "house");
    g.cam.cut(...this.view([5.12, 5.02, 0.42], [6.32, 4.5, -0.34], 40, [4.95, 5.2, 0.7], [6.3, 4.52, -0.3], 44));
    g.cam.film(1.5, 0.3);
    g.sched.run(g.cam.move(...this.view([5.3, 4.96, 0.3], [6.34, 4.5, -0.34], 38, [5.1, 5.12, 0.6], [6.32, 4.52, -0.3], 42, { time: beat(g, 5) })));
    h.feel("sleepy");
    yield beat(g, 0.7);
    yield* g.say("hus_se_2", { actor: m.actor, mood: "sleepy" });
    h.feel("asleep");
    m.actor.feel("asleep");
    h.hand("L", null).hand("R", null);
    if (g.did("h_gab") && g.story.hq?.monsters.gab) {
      yield* this.under(g.story.hq.monsters.gab);
      g.cam.cut(...this.view([5.3, 4.96, 0.3], [6.34, 4.5, -0.34], 38, [5.1, 5.12, 0.6], [6.32, 4.52, -0.3], 42));
    }
    // Whoever dreams of cake gets cake
    const dream = ["muffin", "cookie", "strawberry", "muffin", "hjerte", "cookie", "cherry"].map((id, i) => {
        const q = s.put(item(id, 0.01), 6.1, 5, -0.4);
        q.userData.i = i;
        return q;
      }),
      grow = s.glide(0, 2);
    let t = 0,
      zz = 0;
    s.each((dt) => {
      t += dt;
      dream.forEach((q, i) => {
        const a = (i / dream.length) * TAU + t * 0.55,
          c = at(6.02 + Math.cos(a) * 0.62, 5.12 + 0.1 * Math.sin(t * 1.3 + i * 2), -0.42 + Math.sin(a) * 0.34);
        q.position.copy(c);
        q.rotation.set(0.3 * Math.sin(t + i), a * 1.4, 0.2 * Math.cos(t * 0.8 + i));
        q.scale.setScalar(Math.max(0.001, grow.v * (i % 3 ? 1.7 : 2.1)));
      });
      if (grow.to && (zz -= dt) < 0) {
        zz = 0.9;
        for (const [x, z] of [[6.36, -0.1], [6.28, -0.5]]) g.fx.add({ x: o.x + x, y: o.y + 4.75, z: o.z + z, vx: -0.08, vy: 0.3, vz: 0.1, g: 0, life: 1.8, size: 0.12, tile: TILE.zed, color: "#dfe9ff", out: 0.7 });
      }
    });
    grow.to = 1;
    this.sfx("snore_in", { gain: 0.3, rate: 1.6 });
    this.sfx("stardust_4", { gain: 0.35 });
    yield beat(g, 1.3);
    // The moon goes by the round window, then the sun
    g.cam.cut(...this.view([4.7, 5.0, 2.9], [4.7, 4.74, -0.9], 48, [4.0, 5.05, 4.0], [3.7, 4.9, -0.9], 44));
    if (g.cam.portrait) g.sched.run(g.cam.move(...this.view([], [], 0, [5.3, 5.05, 3.6], [5.75, 4.86, -0.9], 40, { time: beat(g, 4.4) })));
    yield* house.pass(4.6, beat(g, 2.6));
    this.sfx("bird_b", { gain: 0.5 });
    yield* house.pass(9.6, beat(g, 2.4));
    this.sfx("hen_2", { gain: 0.35, rate: 0.9 });
    grow.to = 0;
    for (const q of dream) g.fx.burst(q.position, 3, { y: 0, tile: TILE.star, color: "#ffe9a0", size: 0.1, speed: 0.6, life: 0.6, add: 0.8 }), (q.visible = false);
    // Good morning!
    room.on.mine = lamp;
    room.want.star = 0;
    g.mood.tune = null;
    g.cam.cut(...this.view([4.92, 5.12, 1.15], [5.94, 4.82, -0.26], 47, [4.72, 5.2, 1.75], [5.96, 4.82, -0.26], 44));
    g.cam.film(1.6, 0.25);
    m.actor.feel("happy");
    m.hop?.(3);
    warm.to = 0;
    this.sfx("fluff_1");
    h.feel("joy");
    h.tilt.set(0, 0, 0);
    p.place(o.x + 5.72, o.z - 0.16, -0.75, o.y + DECK);
    p.aloft = "still";
    h.hopStretch(1.3);
    h.gesture("cheer");
    this.sfx("chirp_2", { gain: 0.6 });
    yield* g.say("hus_se_3", { mood: "joy" });
    yield beat(g, 0.4);
    g.stats.nights = (g.stats.nights ?? 0) + 1;
    s.moved = -Math.PI / 2;
    s.stays = [6.25, -0.42, -0.9, DECK];
  }
  /** One floor down somebody is on guard. He has been there all the time, and now he may say good night himself. */
  *under(b) {
    const { g, stage: s } = this,
      room = s.room,
      o = room.origin,
      a = b.actor,
      star = (room.lamps.lygte ??= room.lamps.add("lygte", 0, 1, 0, 3.6, "#ffb45e", 1.6)),
      shine = s.glide(0, 4);
    b.stop();
    b.brain = null;
    b.held = b.always = true;
    b.solid = false;
    b.place(o.x + 5.86, o.z - 0.3, 0.05, o.y + UP, "house");
    b.wasNear = undefined;
    a.shown = true;
    a.scaleNow = 1;
    a.feel("asleep");
    s.off.push(() => {
      star.power = 0;
      b.held = b.always = false;
      g.story.hq.away(b);
    });
    s.each(() => {
      const q = a.star();
      star.pos.set(q.x - o.x, q.y - o.y, q.z - o.z + 0.12);
      star.power = 0.9 * shine.v;
      a.shine = shine.v;
    });
    g.cam.cut(...this.view([5.66, 4.22, 2.45], [5.86, 3.6, -0.3], 42, [5.62, 4.35, 3.0], [5.86, 3.62, -0.3], 46));
    g.cam.film(2.4, 0.2);
    g.sched.run(g.cam.move(...this.view([5.72, 4.08, 2.15], [5.86, 3.62, -0.3], 38, [5.68, 4.22, 2.7], [5.86, 3.64, -0.3], 42, { time: beat(g, 5) })));
    yield beat(g, 0.7);
    this.sfx("stardust_3", { gain: 0.5 });
    shine.to = 1;
    a.feel("sleepy");
    // (his ceiling is somebody's bed)
    a.lookAt(() => s.at(5.8, 4.4, 0.5));
    yield beat(g, 0.8);
    yield* g.say("gab_16", { actor: a, mood: "happy", gesture: "talk1" });
    yield beat(g, 0.2);
    a.lookAt(null);
    a.yawn({ k: 0.5, hold: 0.6 });
    this.sfx("gab", { gain: 0.35, delay: 0.5 });
    yield beat(g, 2.1);
    a.feel("asleep");
    shine.to = 0.25;
    yield beat(g, 0.6);
  }
  /** Lens, target and angle in one go: wide, and for a phone held upright. */
  view(cam, look, fov, tallCam, tallLook, tallFov, move) {
    const up = this.g.cam.portrait,
      a = this.stage.at(...(up ? tallCam : cam)),
      b = this.stage.at(...(up ? tallLook : look)),
      f = up ? tallFov : fov;
    return move ? [a, b, { fov: f, ...move }] : [a, b, f];
  }

  // --- The telescope ---------------------------------------------------------------------------------------------------------------
  /** Nobody goes anywhere, only the lens is out on the island for a moment. */
  outside(on) {
    const g = this.g,
      r = this.house.room;
    if (on === !!this.out) return;
    this.out = on;
    if (on) {
      r.leave?.();
      r.group.visible = false;
      g.space = g.spaces.island;
      g.cam.preset = null;
      g.engine.post.u.uAllColour.value = g.allColour ?? 0;
    } else {
      r.group.visible = true;
      r.enter?.();
      g.space = g.spaces.house;
      g.cam.preset = r.camera;
    }
    g.world.shown = on;
    g.engine.farDirty = true;
    g.mood.snapLight = true;
  }
  /** `wide`: degrees from one edge of the round picture to the other. */
  point(pos, look, wide, seconds = 0) {
    const g = this.g,
      { clientWidth: w, clientHeight: hh } = g.ui.root,
      f = 2 * Math.atan((Math.tan((wide * Math.PI) / 360) * hh) / (0.84 * Math.min(w, hh))),
      fov = (2 * Math.atan(Math.tan(f / 2) / (g.cam.portrait ? 1.32 : 1)) * 180) / Math.PI;
    if (seconds) return g.cam.move(pos, look, { fov, time: seconds });
    g.cam.cut(pos, look, fov);
  }
  *gaze() {
    const { g, house, stage: s } = this,
      h = g.hero,
      m = g.muffin,
      p = g.player,
      F = UP,
      eye = s.at(4.2, F + 0.72, -1.21);
    s.frame({ hero: [4.38, -1.0, -2.42, F], muffin: [4.95, -0.86, -2.2, F], cam: [2.95, F + 0.82, -0.78], look: [4.24, F + 0.62, -1.13], fov: 40, blur: 0.25, still: true, tall: { cam: [2.72, F + 0.86, -0.8], look: [4.3, F + 0.6, -1.1], fov: 38 } });
    h.lookAt(() => eye);
    h.stoop = 0.3;
    h.hand("L", () => s.at(4.14, F + 0.6, -1.2)).hand("R", () => s.at(4.05, F + 0.8, -1.4));
    m.actor.lookAt(() => h.pos);
    this.sfx("scope", { gain: 0.8 });
    yield beat(g, 1.1);
    const ring = document.createElement("div");
    ring.className = "scope";
    g.ui.root.prepend(ring);
    s.off.push(() => (ring.remove(), this.outside(false)));
    const turn = function* (show) {
        ring.classList.add("turn");
        yield beat(g, 0.24);
        show();
        yield beat(g, 0.12);
        ring.classList.remove("turn");
      },
      sight = (q, away = 1) => {
        const y = Math.max(g.world.ground.heightAt(q.at.x, q.at.z), g.spaces.island.water(q.at.x, q.at.z)),
          a = [q.at.x + q.from[0] * away, y + q.from[1], q.at.z + q.from[2] * away],
          b = [q.at.x, y + q.up, q.at.z];
        this.point(a, b, q.wide);
        g.sched.run(this.point([lerp(a[0], b[0], 0.12), a[1], lerp(a[2], b[2], 0.12)], b, q.wide * 0.94, 9));
      },
      say = (id, actor) => g.sched.run(g.say(id, { actor })),
      told = g.did("epilogue");
    p.aloft = true;
    // The whole island, as one sees it from the roof
    this.outside(true);
    this.point([0, 60, -30], [60, 0, 42], 62);
    g.sched.run(this.point([0, 60, -30], [104, 0, 4], 58, 7));
    say("hus_ki_1");
    const list = [
      () => (sight(SIGHTS.mill), say("hus_ki_4", m.actor)),
      () => sight(SIGHTS.light),
      () => {
        sight(SIGHTS.toes);
        g.sched.run(function* () { yield 1; g.place?.at.toes?.wiggle?.(); g.audio.sfx("mos_giggle_3", { rate: 0.5, gain: 0.5 }); yield 0.9; g.place?.at.toes?.wiggle?.(); }.call(this)); // prettier-ignore
        say(told ? "hus_ki_3" : "hus_ki_2", told ? null : m.actor);
      },
      () => (sight(SIGHTS.factory), say(told ? "hus_ki_7" : "hus_ki_6", told ? null : m.actor)),
    ];
    const spy = this.nisse();
    if (spy) list.push(spy);
    let i = 0;
    yield* strokes(g, {
      n: list.length,
      icon: "kikkert",
      label: "Drej",
      gap: 1.3,
      back: false,
      nudge: 7,
      stroke: () => {
        const show = list[i++];
        this.sfx("scope", { gain: 0.6, rate: 0.95 + 0.1 * Math.random() });
        g.hush?.();
        g.sched.run(turn(show));
      },
    });
    yield beat(g, 3.4);
    yield* until(() => !g.talking, 4);
    ring.classList.add("turn");
    yield beat(g, 0.25);
    this.outside(false);
    ring.remove();
    s.frame({ cam: [2.95, F + 0.82, -0.78], look: [4.4, F + 0.58, -1.0], fov: 40, blur: 0.25, tall: { cam: [2.72, F + 0.86, -0.8], look: [4.4, F + 0.56, -1.0], fov: 38 } });
    h.hand("L", null).hand("R", null);
    h.stoop = 0;
    h.lookAt(() => m.pos);
    h.feel("joy");
    m.cheer?.();
    g.stats.gazes = (g.stats.gazes ?? 0) + 1;
    yield beat(g, 1);
  }
  /** Somebody small who believes that nobody can see him: one that has not been found yet. */
  nisse() {
    const g = this.g,
      s = this.stage,
      free = (g.story.nisser?.list ?? []).filter((b) => b && !b.caught && b.space === "island" && flat(b.pos, v3(0, 0, 0)) > 45);
    if (!free.length) return null;
    const b = pick(free);
    return () => {
      const q = b.pos,
        places = Array.from({ length: 8 }, (_, i) => [[q.x + Math.sin((i / 8) * TAU) * 5, q.y + 1.25, q.z + Math.cos((i / 8) * TAU) * 5], 0]),
        a = g.cam.best(places, [v3(q.x, q.y + 0.5, q.z)], [b.actor]);
      this.point(a, [q.x, q.y + 0.34, q.z], 15);
      let t = 0;
      s.each((dt) => {
        t += dt;
        // Up he comes, looks round, has a fright, and is gone
        const up = smooth(0.7, 1.2, t) * (1 - smooth(3.0, 3.2, t));
        b.actor.hide = 1 - up;
        b.actor.yaw = yawTo(q, v3(a[0], 0, a[2])) + (t < 2.4 ? 0.9 * Math.sin(t * 2.2) : 0);
        if (t > 2.5 && !b.seen) (b.seen = true), b.actor.feel?.("surprised"), g.audio.sfx("mos_giggle_2", { rate: 1.75, gain: 0.5 });
      });
      s.off.push(() => ((b.seen = false), b.actor.feel?.("happy")));
      g.sched.run(g.say("hus_ki_5", { actor: g.muffin.actor }));
    };
  }

  // --- The board --------------------------------------------------------------------------------------------------------------------
  /** Everything that has been read hangs there. All of it is one mesh with one picture. */
  pin() {
    const g = this.g,
      list = this.mail,
      key = list.map((q) => q.id).join();
    if (key === this.pinned) return;
    this.pinned = key;
    this.board?.removeFromParent();
    this.boardTex?.dispose();
    this.board = null;
    if (!list.length) return;
    const [bx, by, bz] = this.house.room.meta.board,
      c = Object.assign(document.createElement("canvas"), { width: 1024, height: 768 }),
      d = c.getContext("2d"),
      R = rng(5),
      pos = new Float32Array(list.length * 12),
      uv = new Float32Array(list.length * 8),
      nor = new Float32Array(list.length * 12),
      idx = [],
      pins = [],
      [cols, w, dx, dy] = hung(list.length),
      rows = Math.ceil(list.length / cols),
      h = (w * H) / W;
    this.spots = list.map((q, i) => {
      const u = (i % 4) * 256,
        v = Math.floor(i / 4) * 192;
      tinyLetter(d, q, u + 4, v + 4, 248);
      const row = Math.floor(i / cols),
        x = ((i % cols) - (cols - 1) / 2) * dx + (R() - 0.5) * 0.02 + (row % 2 ? 0.01 : -0.01),
        y = ((rows - 1) / 2 - row) * dy + (R() - 0.5) * 0.016,
        a = (R() - 0.5) * 0.24;
      uv.set([u + 4, v + 4, u + 252, v + 4, u + 252, v + 4 + (248 * H) / W, u + 4, v + 4 + (248 * H) / W].map((k, j) => (j % 2 ? 1 - k / 768 : k / 1024)), i * 8);
      for (let j = 0; j < 4; j++) nor[(i * 4 + j) * 3 + 2] = 1;
      idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
      pins.push(P(new THREE.SphereGeometry(0.0085, 10, 8).translate(x - Math.sin(a) * h * 0.8, y + h * 0.8, 0.026), ["#e8574e", "#3f8fd6", "#ffd23c", "#63b04a"][i % 4]));
      return { x, y, a, w, h };
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array(list.length * 4), 1));
    geo.setIndex(idx);
    this.boardTex = new THREE.CanvasTexture(c);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;
    this.boardTex.anisotropy = 8;
    const m = new THREE.Mesh(geo, sheetMaterial({ print: this.boardTex, back: "#fffaf0", through: 0, gloss: 0.1, trans: 0.1 })),
      dots = new THREE.Mesh(mergeToys(pins), toyMaterial());
    m.renderOrder = dots.renderOrder = 30;
    m.frustumCulled = false;
    m.add(dots);
    m.position.copy(this.house.at(bx, by, bz));
    m.rotation.x = Math.PI / 4;
    g.root.add(m);
    this.board = m;
    list.forEach((_, i) => this.hang(i, 1));
    // It is only there while the house is
    if (!this.watching) this.watching = g.prop({ update: () => this.board && (this.board.visible = g.space.id === "house") });
  }
  /** One of them hangs there (1), or somebody has it in the hand (0). */
  hang(i, k) {
    const { x, y, a, w, h } = this.spots[i],
      p = this.board.geometry.attributes.position,
      [c, s] = [Math.cos(a) * k, Math.sin(a) * k];
    [[-w, h], [w, h], [w, -h], [-w, -h]].forEach(([u, v], j) => p.setXYZ(i * 4 + j, x + u * c - v * s, y + u * s + v * c, 0.016 + 0.004 * (v < 0 ? 1.6 : 0) + 0.0012 * (i % 3)));
    p.needsUpdate = true;
  }
  *letters() {
    const { g, stage: s } = this,
      h = g.hero,
      m = g.muffin,
      list = this.mail,
      F = UP;
    this.pin();
    s.frame({ hero: [4.76, -1.66, -2.6, F], muffin: [3.72, -1.66, 2.6, F], cam: [4.56, F + 0.98, -0.5], look: [4.29, F + 1.27, -1.95], fov: 50, blur: 0.08, tall: { cam: [4.36, F + 1.0, -0.47], look: [4.27, F + 1.4, -1.95], fov: 45 } });
    const mid = s.at(4.26, F + 1.6, -1.9);
    h.lookAt(() => mid);
    m.actor.lookAt(() => mid);
    h.feel("happy");
    yield beat(g, 0.35);
    if (!list.length) {
      h.gesture("think");
      yield* g.say("hus_br_2", { mood: "happy" });
      yield beat(g, 0.4);
      return;
    }
    yield* g.say("hus_br_1", { mood: "joy" });
    for (let n = 0, more = true; more; ) {
      const three = Array.from({ length: Math.min(3, list.length) }, (_, k) => (n + k) % list.length),
        k = yield* g.ui.choose([...three.map((i) => ({ icon: list[i].icon, text: list[i].name.replace(/^Brev /, "") })), { icon: "ok", text: "Færdig" }]);
      if (k >= three.length || g.fast) more = false;
      if (k < three.length) yield* this.read(three[k]);
      n = (n + three.length) % list.length;
    }
  }
  /** Down from the board, open, and there is the voice again. */
  *read(i) {
    const { g, stage: s } = this,
      q = this.mail[i],
      cam = g.cam,
      L = new Letter(g, q),
      r = L.root,
      e = this.spots[i],
      home = this.board.localToWorld(v3(e.x, e.y, 0.03)),
      off = () => (L.remove(), this.board && this.hang(i, 1));
    s.off.push(off);
    r.position.copy(home);
    r.rotation.set(Math.PI / 4, 0, e.a, "XYZ");
    r.scale.setScalar((e.w * 2) / W);
    this.hang(i, 0);
    this.sfx("ui_page_1", { gain: 0.7 });
    // In front of the lens
    const pose = (d, y) => {
        const c = g.engine.camera,
          n = new THREE.Object3D();
        n.position.copy(c.position).addScaledVector(v3(0, 0, -1).applyQuaternion(c.quaternion), d).addScaledVector(v3(0, 1, 0).applyQuaternion(c.quaternion), y);
        n.quaternion.copy(c.quaternion);
        return n;
      },
      up = cam.portrait,
      near = pose(up ? 0.72 : 0.62, up ? 0.05 : 0.03),
      a = r.quaternion.clone(),
      z = r.scale.x;
    yield* over(beat(g, 0.5), (k) => {
      const t = ease.inOut(k);
      r.position.lerpVectors(home, near.position, t);
      r.position.y += Math.sin(Math.PI * t) * 0.06;
      r.quaternion.slerpQuaternions(a, near.quaternion, t);
      r.scale.setScalar(lerp(z, 1, t));
    });
    yield* L.open(beat(g, 0.35));
    this.sfx("ui_page_2", { gain: 0.8 });
    const to = pose(up ? 0.72 : 0.6, up ? 0.09 : 0.045);
    yield* L.out({ position: to.position, quaternion: to.quaternion, scale: up ? 1.02 : 1.32 }, beat(g, 0.6));
    let t = 0;
    const S = L.sheet,
      sway = s.each((dt) => S.pose(0, 0.008, (t += dt)));
    g.hero.feel("joy");
    g.fx.burst(S.at(0, 0), 10, { y: 0, tile: [TILE.star, TILE.spark], colors: ["#ffe27a", "#fff6c8", q.paper], size: 0.05, speed: 0.6, life: 0.7, add: 1 });
    yield* g.say(`brev_${q.id}`, { reach: 0 });
    yield beat(g, 0.3);
    sway();
    // And up again
    const m = S.mesh,
      f = m.position.clone(),
      b = m.quaternion.clone(),
      y = m.scale.x;
    this.sfx("ui_page_3", { gain: 0.6 });
    yield* over(beat(g, 0.4), (k) => {
      const w = ease.inOut(k);
      S.pose(w, 0);
      m.position.lerpVectors(f, home, w);
      m.quaternion.slerpQuaternions(b, a, w);
      m.scale.setScalar(lerp(y, (e.w * 2) / W, w));
    });
    this.sfx("ui_star", { gain: 0.4 });
    s.off.splice(s.off.indexOf(off), 1);
    off();
  }

  // --- Mormor's trunk ----------------------------------------------------------------------------------------------------------------
  /** She was not always somebody who knits. */
  *trunk() {
    const { g, house, stage: s } = this,
      room = s.room,
      o = room.origin,
      h = g.hero,
      m = g.muffin,
      p = g.player,
      F = UP,
      M = house.mormor,
      her = M.actor,
      chest = s.at(-4.12, F + 0.42, -0.74),
      told = g.did("hus_kiste");
    s.frame({ hero: [-3.5, -0.42, yawTo({ x: -3.5, z: -0.42 }, { x: -4.12, z: -0.74 }), F], muffin: [-3.36, -1.22, -1.2, F], cam: [-5.35, F + 1.12, 0.62], look: [-3.86, F + 0.52, -0.7], fov: 42, blur: 0.25, tall: { cam: [-5.45, F + 1.35, 1.0], look: [-3.8, F + 0.56, -0.7], fov: 46 } });
    h.lookAt(() => chest);
    m.actor.lookAt(() => chest);
    yield* strokes(g, { n: 1, icon: "kiste", label: "Luk op", nudge: 6, back: false, stroke: () => this.sfx("trunk_open", { pos: chest }) });
    room.want.trunk = 1;
    s.off.push(() => ((room.want.trunk = 0), this.sfx("hatch_close", { pos: chest, gain: 0.4, rate: 1.3 })));
    h.gesture("give");
    yield beat(g, 0.4);
    g.fx.puff(chest, { color: "#d8cbb4", n: 9, size: 0.3, speed: 0.6, up: 0.5 });
    h.feel("surprised");
    yield beat(g, 0.5);
    // Something in it shines, after all these years
    const cape = s.put(foldedCape("fanger"), 0, 0, 0),
      rise = s.glide(0, 3.4),
      reach = s.glide(0, 2.2), // … and then over to the child
      up = s.at(-4.0, F + 0.98, -0.66),
      hand = s.at(-3.3, F + 0.62, -0.06);
    let t = 0;
    s.each((dt) => {
      t += dt;
      cape.position.lerpVectors(chest, up, rise.v).lerp(hand, reach.v);
      cape.position.y += 0.012 * Math.sin(t * 2);
      cape.rotation.set(0.95 * rise.v, 0.55 + 0.1 * Math.sin(t * 1.1), 0);
      cape.scale.setScalar(1.25);
      if (Math.random() < dt * 7) g.fx.burst(cape.position, 1, { y: 0, tile: TILE.spark, color: "#ffe9a0", size: 0.08, speed: 0.6, life: 0.8, spread: 0.2, add: 1 });
    });
    rise.to = 1;
    g.audio.sting("sting_nisse", { duck: 0.3 });
    m.hop(3.2);
    yield beat(g, 0.9);
    // … and there she is in the doorway
    M.stop();
    M.held = true;
    her.knitting = 0;
    M.place(o.x - 2.8, o.z - 0.5, -0.85, o.y + F, "house");
    p.place(o.x - 3.48, o.z - 0.44, 0.75, o.y + F);
    m.place(o.x - 4.12, o.z + 0.06, 0.5, o.y + F, "house");
    m.actor.lookAt(null);
    s.off.push(() => house.settle());
    her.lookAt(() => cape.position);
    her.feel("surprised");
    g.cam.cut(...this.view([-3.62, F + 0.92, 1.32], [-3.34, F + 0.68, -0.5], 46, [-3.66, F + 1.0, 2.0], [-3.36, F + 0.7, -0.5], 46));
    g.cam.film(1.9, 0.2);
    h.lookAt(() => M.actor);
    yield* g.say("hus_kis_1", { actor: her, mood: "love", gesture: "hands" });
    g.cam.cut(...this.view([-3.02, F + 0.8, 1.2], [-3.7, F + 0.56, -0.42], 40, [-3.1, F + 0.88, 1.95], [-3.68, F + 0.58, -0.4], 42));
    g.cam.film(1.5, 0.3);
    m.cheer();
    yield* g.say("hus_kis_5", { actor: m.actor, mood: "joy" });
    h.gesture("gasp");
    her.lookAt(() => h);
    yield* g.say("hus_kis_2", { mood: "surprised" });
    g.cam.cut(...this.view([-3.42, F + 0.98, 0.62], [-2.86, F + 0.84, -0.5], 38, [-3.4, F + 1.04, 1.0], [-2.88, F + 0.84, -0.5], 38));
    g.cam.film(1.3, 0.3);
    yield* g.say("hus_kis_3", { actor: her, mood: "sly", gesture: "shh" });
    // It is lent to whoever has asked
    g.cam.cut(...this.view([-3.62, F + 0.92, 1.32], [-3.34, F + 0.68, -0.5], 44, [-3.66, F + 1.0, 2.0], [-3.36, F + 0.7, -0.5], 45));
    g.cam.film(1.9, 0.2);
    reach.to = 1;
    yield* g.say("hus_kis_4", { actor: her, mood: "love", gesture: "give" });
    const st = g.story;
    if (!g.state.capes.includes("fanger")) g.state.capes.push("fanger");
    this.sfx("cloth_flap", { gain: 0.9 });
    cape.visible = false;
    M.place(o.x - 2.52, o.z - 0.5, -1.2, o.y + F, "house");
    p.place(o.x - 3.5, o.z - 0.42, Math.PI, o.y + F);
    g.state.look.cape = "fanger";
    st.wearCape("fanger");
    g.cam.cut(...this.view([-3.62, F + 0.92, 1.28], [-3.44, F + 0.62, -0.42], 40, [-3.62, F + 1.0, 1.9], [-3.42, F + 0.64, -0.4], 44));
    g.cam.film(1.8, 0.25);
    h.lookAt(null);
    h.feel("joy");
    h.hopStretch(1);
    g.fx.burst(p.pos, 26, { y: 0.6, tile: [TILE.star, TILE.spark], colors: ["#ffe27a", "#fff6c8", CAPES.fanger.cloth], size: 0.13, speed: 1.8, life: 0.9, add: 1 });
    this.sfx("stardust_7");
    yield beat(g, 0.7);
    yield* over(beat(g, 0.9), (k) => (p.yaw = Math.PI + Math.PI * ease.inOut(k)));
    h.gesture("cheer");
    m.cheer();
    if (!told) {
      g.mark("hus_kiste");
      g.ui.toast({ svg: capeIcon("fanger"), text: CAPES.fanger.name, sub: "Den hænger i skabet i butikken" });
      g.audio.sfx("ui_star");
    }
    g.keep();
    yield beat(g, 1.2);
    s.moved = 0;
  }
}
