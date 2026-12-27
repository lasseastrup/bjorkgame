// The birds of the island. They belong to the drawing: where there is no colour there are none, and when the
// colours come back they are the first to return. They fly up when somebody runs in among them, each kind sings its
// own song from where it sits (small notes show the way), and whoever stands quite still as a bush soon has guests.
import { Vector3 } from "three";
import { Songbirds } from "../render/songbirds.js";
import { TILE } from "../render/fx.js";
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, TAU } from "../core/math.js";

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  rnd = (a, b) => a + Math.random() * (b - a);

/** kind of bird → how big, its name, its song, the colour of its notes, what a flock of them says to each other. */
export const KINDS = [
  { name: "Gråspurv", size: 0.27, chat: ["chirp_1", "chirp_2", "chirp_3", "chirp_4"] },
  { name: "Solsort", size: 0.36, song: "bird_a", note: "#ff9d2e" },
  { name: "Musvit", size: 0.26, song: "bird_b", note: "#ffd83c" },
  { name: "Bogfinke", size: 0.28, song: "bird_c", note: "#ff9f86" },
  { name: "Rødhals", size: 0.26, song: "bird_e", note: "#ff7a3c" },
  { name: "Sanglærke", size: 0.29, song: "bird_d", note: "#8fd0ff" },
  { name: "Nattergal", size: 0.28, song: "bird_f", note: "#c9a6ff" },
  { name: "Dompap", size: 0.3 },
  { name: "Sandløber", size: 0.27, runs: true, chat: ["pip_1", "pip_2"] },
  { name: "Snespurv", size: 0.28, chat: ["chirp_4", "chirp_1"], pitch: 1.22 },
  { name: "Svale", size: 0.52 },
];
// Where they live. A place is [x, z] (on the ground, or on top of whatever stands there) or a row
// [x, z, x, z] where they sit side by side: a fence, the ridge of a roof.
const FLOCKS = [
  { kind: 0, n: 7, at: [[-3.9, 6.9], [2.4, 9.55, 5.9, 9.27], [6.2, 4.4], [-1.9, -3.95, 1.9, -3.95], [-6.6, 12.2], [3.2, 13.2], [-2.4, 9.58, -6.2, 9.44], [-10.6, 6.2]] },
  { kind: 0, n: 8, at: [[57, 92], [26, 84.8, 33, 80.9], [49, 88], [66, 80], [38, 90], [31.5, 112.6, 39, 115], [60, 128], [76, 102]] },
  { kind: 3, n: 5, at: [[-108, 35], [-125, 19], [-117, 33], [-134, 33], [-100, 41], [-96, 52]] },
  { kind: 8, n: 7, at: [[202.5, 23], [203.5, 33], [201, 41], [203, -14], [204, 16]] },
  { kind: 9, n: 6, at: [[-88, -108], [-99, -100], [-84, -101], [-100, -111], [-76, -110]] },
  // On Christmas Eve the bullfinches come to the garden, as they do on every Christmas card
  { kind: 7, n: 5, winter: true, at: [[1.9, 7.2], [2.4, 9.55, 5.2, 9.33], [-3.4, 3.2], [-2.2, 9.58, -5.0, 9.48], [7.4, 5.6]] },
];
// Singers sit alone, high up and easy to see: the very tops of posts, bells, roofs and one scarecrow.
const SINGERS = [
  { kind: 1, at: [[2.98, -4.07], [0.65, 9.6], [-14.6, -2.4], [12, -4.4], [-13, 11]] },
  { kind: 2, at: [[10.2, -13.4], [3.04, 5.34], [6, 21], [-9.2, 3.6], [-0.68, 9.6]] },
  { kind: 4, at: [[-37, -36], [-36, 60], [-34.42, 65.58], [3.4, 44], [10.5, 66]] },
  { kind: 3, at: [[-100, 34], [-94, 47], [-100.91, 51.58]] },
  { kind: 4, at: [[-137.5, 9.5], [-138.1, 37.5]] },
  { kind: 5, sky: true, at: [[96, 116], [84, 126], [108, 122], [40, 100]] },
  { kind: 1, at: [[48.24, 98], [59.79, 104.05], [54.2, 129.82], [100.01, 143.01]] },
  { kind: 6, at: [[88.17, -78.07], [127.4, -83.6]] },
  { kind: 2, at: [[160, 26], [163, -2], [170, 22], [152, -52]] },
  { kind: 4, at: [[16.4, -8.4], [-18.6, 11.6], [-20.2, 0.6]] },
];
// Who drops in for a song where nobody lives near by
const CALLERS = { hill: [2, 4, 3, 1], meadow: [2, 3, 1, 4], forest: [3, 4, 2, 1], beach: [2, 4], bog: [6, 4], mountain: [4, 2] };

export class Birds {
  constructor(game, place) {
    this.game = game;
    this.place = place;
    this.view = new Songbirds(game.world.scene, 64);
    this.flocks = [];
    this.t = 0;
    this.quiet = 3; // seconds until somebody sings
    this.shown = [];
    this.guests = [];
    let id = 0;
    const make = (o, n) => {
      const f = { ...o, n, id: id++, spot: null, birds: [], wait: rnd(20, 60), song: 0, away: true };
      f.places = o.at.map((a) => {
        if (a.length > 2) return { x: (a[0] + a[2]) / 2, z: (a[1] + a[3]) / 2, row: a };
        const [x, z] = o.singer ? a : this.bare(...a);
        return { x, z, row: null };
      });
      for (let i = 0; i < n; i++) f.birds.push({ f, i, pos: new Vector3(0, -99, 0), yaw: Math.random() * TAU, kind: o.kind, size: KINDS[o.kind].size * rnd(0.92, 1.08), seed: Math.random(), fly: 0, pitch: 0, roll: 0, beat: 0, look: 0, down: 0, beak: 0, tail: 0, run: 0, wantLook: 0, next: Math.random(), hop: 0, on: false, way: null, sing: 0 });
      this.flocks.push(f);
    };
    for (const o of FLOCKS) if (!o.winter || place.xmas) make(o, o.n);
    for (const o of SINGERS) make({ ...o, singer: true }, 1);
    make({ kind: 2, singer: true, at: [], calls: true }, 1);
    this.caller = this.flocks.at(-1);
    this.callIn = 9;
    // Swallows, for company in the air
    this.escort = { kind: 10, n: 6, id: 99, birds: [], at: 0 };
    for (let i = 0; i < 6; i++) this.escort.birds.push({ f: this.escort, i, pos: new Vector3(), vel: new Vector3(), yaw: 0, kind: 10, size: KINDS[10].size * rnd(0.94, 1.1), seed: Math.random(), fly: 1, pitch: 0, roll: 0, beat: 1, look: 0, down: 0, beak: 0, tail: 0, run: 0, on: false });
    game.props.add(this);
  }
  /** While the game loads: find the exact height of every seat, so that nobody has to look for it later. */
  prepare() {
    for (const f of this.flocks) for (const s of f.places) if (s.row || f.singer) for (const b of f.birds) this.seat(f, s, b);
  }
  /** The height of whatever a bird would sit on here. Worked out once for every place. */
  top(x, z) {
    const key = `${x.toFixed(2)},${z.toFixed(2)}`,
      had = (this.tops ||= new Map()).get(key);
    if (had !== undefined) return had;
    const g = this.game.world.ground;
    let y = Math.max(g.heightAt(x, z), g.waterAt(x, z) - 0.02);
    for (const p of [...Object.values(this.place.at), ...Object.values(this.place.set).flatMap((q) => q.list ?? [])]) {
      const r = p.root?.position;
      if (!p.top || !r || flat(r, { x, z }) > p.size + 1 || p.name === "storsuger") continue;
      const h = p.top(x, z);
      if (h !== null && h > y) y = h;
    }
    for (const set of Object.values(this.place.set)) {
      const h = set.items && set.top ? set.top(x, z) : null;
      if (h !== null && h > y) y = h;
    }
    // The topmost twig of a tree, a log, a stone
    for (const k of this.game.world.kinds) {
      const tree = /^(beech|oak|birch|apple|pear|plum|cherry|spruce|willow)/.test(k.name);
      if (tree || /^(stump|log|stone|mossy)/.test(k.name))
        for (const q of this.game.world.items[k.name] ?? [])
          if (Math.hypot(q[0] - x, q[2] - z) < (tree ? 0.9 : 0.5)) {
            const geo = k.lods[0].geo;
            if (!geo.boundingBox) geo.computeBoundingBox();
            y = Math.max(y, q[1] + geo.boundingBox.max.y * q[3] - (tree ? 0.22 : 0.02));
          }
    }
    this.tops.set(key, y);
    return y;
  }
  /** The nearest bit of path: that is where the crumbs are, and where small birds can be seen. */
  bare(x, z) {
    const g = this.game.world.ground;
    let best = [x, z],
      score = g.path(x, z) - 0.15;
    for (let i = 1; i < 60; i++) {
      const a = i * 2.39996,
        r = 0.95 * Math.sqrt(i),
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r,
        s = g.path(X, Z) - r * 0.04;
      if (s > score && g.waterAt(X, Z) < g.heightAt(X, Z)) (score = s), (best = [X, Z]);
    }
    return best;
  }
  coloured(q) {
    return this.game.world.ground.restoredAt(q.x, q.z) > 0.5;
  }
  /** Where bird number i of a flock stands when they are all at this place. */
  seat(f, s, b) {
    if (s.row) {
      const [x0, z0, x1, z1] = s.row,
        k = f.n > 1 ? (b.i + 0.5 + (b.seed - 0.5) * 0.5) / f.n : 0.5,
        x = lerp(x0, x1, k),
        z = lerp(z0, z1, k);
      return { x, y: this.top(x, z) - 0.12 * b.size, z, row: true, yaw: Math.atan2(z1 - z0, -(x1 - x0)) + (b.seed > 0.5 ? Math.PI : 0) + (b.seed - 0.5) * 0.7 };
    }
    if (f.singer) return { x: s.x, y: this.top(s.x, s.z) - 0.1 * b.size, z: s.z, row: true, yaw: b.yaw };
    const a = b.i * 2.4 + f.id,
      r = 0.5 + 0.42 * Math.sqrt(b.i) + b.seed * 0.3,
      x = s.x + Math.cos(a) * r,
      z = s.z + Math.sin(a) * r;
    return { x, y: this.floor(x, z), z, row: false, yaw: b.yaw };
  }
  floor(x, z) {
    const g = this.game.world.ground;
    return Math.max(g.heightAt(x, z), g.waterAt(x, z) - 0.03);
  }
  /** What frightens them: { x, z, r }. */
  dangers() {
    const g = this.game,
      p = g.player,
      list = (this.list ||= []);
    list.length = 0;
    const v = Math.hypot(p.vel.x, p.vel.z);
    if (p.ride) list.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: 7 });
    else if (!(p.bush && v < 0.4)) list.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.superNow > 0.3 ? 6 : v < 0.4 ? 1.3 : v < 2.4 ? 2.3 : 3.4 });
    const m = g.muffin;
    if (m?.on && !p.bush) list.push({ x: m.pos.x, y: m.pos.y, z: m.pos.z, r: 1 });
    for (const d of g.drones?.list ?? []) if (d.on !== false && flat(d.pos, p.pos) < 60) list.push({ x: d.pos.x, y: d.pos.y, z: d.pos.z, r: d.friend ? 1.4 : 5 });
    return list;
  }
  update(dt) {
    const g = this.game,
      p = g.player;
    if (!g.space?.outside) {
      this.shown.length = 0;
      this.view.show(this.shown);
      return;
    }
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const danger = this.dangers(),
      eye = g.cam.target ?? p.pos;
    this.bush(dt);
    this.shown.length = 0;
    for (const f of this.flocks) {
      if (f.away && !f.calls) this.arrive(f, danger);
      const s = f.spot;
      if (!s) continue;
      const near = flat(s, p.pos),
        watched = near < 75 || flat(s, eye) < 75;
      if (!watched && !f.birds.some((b) => b.way)) continue; // nobody looks: they wait where they are
      if (!f.hosting && !f.birds.some((b) => b.way)) {
        const bad = f.singer || this.coloured(s) ? danger.find((d) => f.birds.some((b) => Math.hypot(b.pos.x - d.x, b.pos.z - d.z) < d.r && Math.abs(b.pos.y - d.y) < 2.6 + d.r)) : { x: s.x, z: s.z, r: 0, gone: true };
        f.wait -= dt;
        if (bad) this.scare(f, bad);
        else if (f.wait < 0 && !f.song) f.calls ? this.leave(f) : this.move(f, danger);
        else if (KINDS[f.kind].chat && near < 24) this.chat(f, dt);
      }
      if (f.song) this.sing(f, dt);
      for (const b of f.birds) {
        if (!b.on) continue;
        b.tint = damp(b.tint ?? 0, b.sing ? 1 : 0, b.sing ? 5 : 0.9, dt);
        if (b.tint < 0.01) b.tint = 0;
        if (b.way) this.fly(b, dt);
        else this.sit(b, dt);
        if (b.on) this.shown.push(b);
      }
    }
    this.choir(dt);
    this.company(dt);
    this.view.show(this.shown);
  }
  // --- Swallows that fly along ------------------------------------------------------------------------------
  company(dt) {
    const g = this.game,
      r = g.player.ride,
      e = this.escort,
      c = Math.cos(r?.yaw ?? 0),
      s = Math.sin(r?.yaw ?? 0);
    const wish = r && r.t > 4 && this.coloured(r.pos) && (e.at += dt) > 0;
    if (wish && !e.on) {
      e.on = true;
      e.left = rnd(16, 26);
      for (const b of e.birds) {
        // Up from below and behind, one after the other
        b.on = true;
        b.pos.set(r.pos.x - s * (9 + b.i * 2) + c * rnd(-7, 7), r.pos.y - 6 - b.i, r.pos.z - c * (9 + b.i * 2) - s * rnd(-7, 7));
        b.vel.set(s * 14, 5, c * 14);
        b.yaw = r.yaw;
        b.out = null;
      }
    }
    if (!e.on) return;
    if (!wish || (e.left -= dt) < 0) {
      if (!e.birds[0].out) {
        const a = Math.random() < 0.5 ? 1 : -1;
        for (const b of e.birds) b.out = { x: b.vel.x * 0.7 + c * a * 11 + rnd(-2, 2), y: rnd(2, 6), z: b.vel.z * 0.7 - s * a * 11 + rnd(-2, 2), t: 0 };
        e.at = -rnd(8, 16); // they come back
      }
    }
    let any = false;
    for (const b of e.birds) {
      if (!b.on) continue;
      any = true;
      const k = b.i,
        t = this.t * 0.8 + k * 1.7,
        side = (k % 2 ? 1 : -1) * (2.3 + (k >> 1) * 1.25) + Math.sin(t * 0.9) * 0.8,
        up = (k % 2 ? 0.1 : 1.7) + Math.sin(t * 1.3 + k) * 0.8 + (k % 2 ? -0.35 : 0.25) * (k >> 1), // half of them over the wings
        ahead = 3.6 - (k >> 1) * 2.1 + Math.sin(t * 0.6 + 2 * k) * 1.1;
      const was = b.yaw;
      if (b.out) {
        b.out.t += dt;
        const q = 1.6 * dt;
        b.vel.x += (b.out.x - b.vel.x) * q;
        b.vel.y += (b.out.y - b.vel.y) * q;
        b.vel.z += (b.out.z - b.vel.z) * q;
        if (b.out.t > 5) b.on = false;
      } else {
        const x = r.pos.x + s * ahead + c * side,
          y = r.pos.y + up,
          z = r.pos.z + c * ahead - s * side,
          rv = r.v ?? 12,
          q = 1 - Math.exp(-3.2 * dt);
        b.vel.x += (s * rv + (x - b.pos.x) * 1.9 - b.vel.x) * q;
        b.vel.y += ((r.vy ?? 0) * 0.6 + (y - b.pos.y) * 1.9 - b.vel.y) * q;
        b.vel.z += (c * rv + (z - b.pos.z) * 1.9 - b.vel.z) * q;
      }
      b.pos.addScaledVector(b.vel, dt);
      b.yaw = dampAngle(b.yaw, Math.atan2(b.vel.x, b.vel.z), 9, dt);
      b.roll = damp(b.roll, clamp((-wrapAngle(b.yaw - was) / Math.max(dt, 1e-3)) * 0.4 - Math.cos(t * 0.9) * 0.18, -1.1, 1.1), 5, dt);
      b.pitch = damp(b.pitch, Math.atan2(b.vel.y, Math.hypot(b.vel.x, b.vel.z)) * 0.8, 6, dt);
      b.beat = damp(b.beat, Math.sin(t * 2.1 + b.seed * 9) > -0.1 || b.pitch > 0.25 ? 0.9 : 0.04, 9, dt);
      this.shown.push(b);
    }
    e.on = any;
  }
  // --- Coming and going ----------------------------------------------------------------------------------
  free(f, danger, from = null) {
    const p = this.game.player.pos;
    // A song cannot be sucked up: the singers sit there in the drawing as well. The rest come back with the colours
    const l = f.places.filter((s) => s !== f.spot && (f.singer || this.coloured(s)) && danger.every((d) => flat(s, d) > d.r + 3) && !this.flocks.some((o) => o !== f && o.spot && !f.singer && !o.singer && flat(o.spot, s) < 3));
    if (!l.length) return null;
    // Not far, so that the child sees where they went
    const c = from ?? p;
    l.sort((a, b) => flat(a, c) - flat(b, c));
    return l[(Math.random() * Math.min(3, l.length)) | 0];
  }
  /** Out of the sky, the first time or when the colours have come. */
  arrive(f, danger) {
    if ((f.pause = (f.pause ?? Math.random()) - 0.016) > 0) return;
    f.pause = 1.2;
    const p = this.game.player.pos;
    if (Math.min(...f.places.map((s) => flat(s, p))) > 90) return;
    const s = this.free(f, danger);
    if (!s) return;
    f.away = false;
    f.spot = s;
    f.wait = rnd(25, 70);
    const calm = this.t < 2 || flat(s, p) > 45, // already there
      a = Math.random() * TAU,
      from = new Vector3(s.x + Math.cos(a) * 42, this.floor(s.x, s.z) + 19, s.z + Math.sin(a) * 42);
    for (const b of f.birds) {
      const to = this.seat(f, s, b);
      b.on = true;
      if (calm) this.settle(b, to);
      else {
        b.pos.set(from.x + rnd(-3, 3), from.y + rnd(-2, 2), from.z + rnd(-3, 3));
        this.go(b, to, b.i * 0.09 + Math.random() * 0.3);
      }
    }
  }
  scare(f, d) {
    const g = this.game,
      s = d.gone ? null : this.free(f, this.dangers(), f.spot);
    f.song = 0;
    f.voice?.stop?.(0.12);
    f.voice = null;
    const at = f.birds[0].pos;
    // A flutter of small wings, and somebody complains
    for (let i = 0; i < Math.min(3, f.n); i++) g.audio.sfx(["wing_1", "wing_2", "wing_3", "wing_4"], { pos: at, gain: 0.26, rate: 1.9 + i * 0.25, delay: i * 0.07, reach: 12, vary: 0.12 });
    g.fx.burst?.(at, Math.min(7, f.n + 1), { tile: TILE.feather, color: "#ffffff", size: 0.09, add: 0.1, y: 0.3, up: 1.1, v: 0.9, life: 1.5, g: 0.7 });
    if (KINDS[f.kind].chat) g.audio.sfx(KINDS[f.kind].chat, { pos: at.clone(), gain: 0.75, rate: 1.14 * (KINDS[f.kind].pitch ?? 1), reach: 26, bus: g.audio.songBus });
    if (s) {
      f.spot = s;
      f.wait = rnd(25, 70);
      for (const b of f.birds) this.go(b, this.seat(f, s, b), clamp(Math.hypot(b.pos.x - d.x, b.pos.z - d.z) * 0.07 + Math.random() * 0.1, 0, 0.6));
    } else this.leave(f);
  }
  leave(f) {
    const a = Math.random() * TAU;
    for (const b of f.birds) if (b.on) this.go(b, { x: b.pos.x + Math.cos(a) * 55 + rnd(-4, 4), y: b.pos.y + 24, z: b.pos.z + Math.sin(a) * 55 + rnd(-4, 4), out: true }, Math.random() * 0.3);
    f.away = true;
    f.pause = 9;
    f.spot ??= f.places[0];
  }
  move(f, danger) {
    f.wait = rnd(25, 70);
    const s = this.free(f, danger, f.spot);
    if (!s) return;
    f.spot = s;
    for (const b of f.birds) this.go(b, this.seat(f, s, b), Math.random() * 1.1);
  }
  go(b, to, delay = 0) {
    const d = Math.hypot(to.x - b.pos.x, to.z - b.pos.z);
    let up = 1.1 + d * 0.13 + b.seed * 0.7;
    // Over the house, not through it
    const w = this.game.spaces.island.solids;
    for (let i = 1; i < 6; i++) {
      const k = i / 6,
        x = lerp(b.pos.x, to.x, k),
        z = lerp(b.pos.z, to.z, k),
        y = lerp(b.pos.y, to.y, k);
      if (w.wall(x, y + Math.sin(Math.PI * k) * up, z, 0.6)) up += 2.2;
      up = Math.max(up, this.game.world.ground.heightAt(x, z) + 1 - y);
    }
    b.way = { from: b.pos.clone(), to, t: -delay, time: Math.max(0.9, d / (to.out ? 9 : 7.2)), up, side: (b.seed - 0.5) * Math.min(6, d * 0.3) };
    b.beak = 0;
  }
  settle(b, to) {
    b.pos.set(to.x, to.y, to.z);
    b.yaw = to.yaw ?? b.yaw;
    b.way = null;
    b.row = !!to.row;
    b.home = to;
    b.fly = b.beat = b.pitch = b.roll = 0;
  }
  fly(b, dt) {
    const w = b.way,
      was = (this.was ||= new Vector3()).copy(b.pos);
    w.t += dt;
    if (w.t < 0) return b.home && this.sit(b, dt); // not yet
    const k = clamp(w.t / w.time),
      s = k < 0.5 ? lerp(k, 2 * k * k, 0.35) : lerp(k, 1 - 2 * (1 - k) ** 2, 0.55),
      arc = Math.sin(Math.PI * Math.min(1, s * 1.02)) ** 0.8;
    const dx = w.to.x - w.from.x,
      dz = w.to.z - w.from.z,
      l = Math.hypot(dx, dz) || 1,
      wave = Math.sin(w.t * 7 + b.seed * 9);
    b.pos.set(lerp(w.from.x, w.to.x, s) + (-dz / l) * w.side * arc, w.to.out ? lerp(w.from.y, w.to.y, s) : lerp(w.from.y, w.to.y, smooth(0, 1, s)) + arc * w.up + wave * 0.14 * arc, lerp(w.from.z, w.to.z, s) + (dx / l) * w.side * arc);
    const vx = b.pos.x - was.x,
      vy = b.pos.y - was.y,
      vz = b.pos.z - was.z,
      v = Math.hypot(vx, vz);
    if (v > 1e-4) {
      const y = Math.atan2(vx, vz),
        e = wrapAngle(y - b.yaw);
      b.yaw = dampAngle(b.yaw, y, 11, dt);
      b.roll = damp(b.roll, clamp(-e * 1.4, -0.7, 0.7), 8, dt);
    }
    const land = w.to.out ? 0 : smooth(0.8, 1, k);
    b.fly = damp(b.fly, 1 - smooth(0.93, 1, k) * (w.to.out ? 0 : 1), 16, dt);
    b.pitch = damp(b.pitch, clamp(Math.atan2(vy, Math.max(v, 1e-4)) * 0.6, -0.5, 0.75) + land * 0.75, 12, dt);
    b.beat = damp(b.beat, k < 0.25 || land > 0.1 || wave > -0.35 ? 1 : 0.06, 14, dt);
    b.look = damp(b.look, 0, 10, dt);
    b.down = damp(b.down, 0, 10, dt);
    b.tail = damp(b.tail, land * -0.7, 10, dt);
    b.run = 0;
    if (k >= 1) {
      if (w.to.out) b.on = false;
      else this.settle(b, { ...w.to, yaw: b.yaw });
    }
  }
  // --- On the ground, on a fence, on a roof ----------------------------------------------------------------
  sit(b, dt) {
    const wag = KINDS[b.kind].runs;
    b.fly = damp(b.fly, 0, 14, dt);
    b.beat = damp(b.beat, 0, 10, dt);
    b.pitch = damp(b.pitch, b.sing ? -0.28 : 0, 9, dt);
    b.roll = damp(b.roll, 0, 9, dt);
    b.tail = damp(b.tail, b.flick ?? 0, 18, dt);
    b.flick = damp(b.flick ?? 0, 0, 7, dt);
    b.look = damp(b.look, b.wantLook, 22, dt); // birds do not look round, they look, and look
    b.next -= dt;
    if (b.hop > 0) {
      // A hop, or a quick run along the edge of the waves
      b.hop -= dt;
      const sp = wag ? 1.5 : 1.15,
        x = b.pos.x + Math.sin(b.yaw) * sp * dt,
        z = b.pos.z + Math.cos(b.yaw) * sp * dt;
      if (Math.hypot(x - b.home.x, z - b.home.z) < 2.4) b.pos.x = x, b.pos.z = z;
      b.pos.y = this.floor(b.pos.x, b.pos.z) + (wag ? 0 : Math.sin(clamp(b.hop / b.hopFor) * Math.PI) * 0.07);
      b.run = damp(b.run, wag ? 1 : 0, 20, dt);
    } else b.run = damp(b.run, 0, 16, dt);
    if (b.peck > 0) {
      b.peck -= dt * 4.6;
      const k = Math.max(0, Math.sin(b.peck * Math.PI)) ** 0.7;
      b.down = 1.15 * k;
      b.pitch = 0.62 * k;
      return;
    }
    if (b.open > 0) (b.open -= dt), (b.beak = b.open > 0 ? 0.3 + 0.7 * Math.abs(Math.sin(b.open * 19)) : 0);
    b.down = damp(b.down, b.sing ? -0.32 : 0, 14, dt);
    if (b.next > 0 || b.sing) return;
    const r = Math.random();
    b.next = rnd(0.25, 1.3);
    if (r < 0.5 || b.row) b.wantLook = rnd(-1.15, 1.15);
    else if (r < 0.74) b.peck = 1 + ((Math.random() * 3) | 0);
    else {
      const back = Math.atan2(b.home.x - b.pos.x, b.home.z - b.pos.z);
      b.yaw = Math.hypot(b.home.x - b.pos.x, b.home.z - b.pos.z) > 1.4 ? back : b.yaw + rnd(-1.3, 1.3);
      b.hop = b.hopFor = wag ? rnd(0.4, 1.1) : 0.19;
      b.wantLook = 0;
      if (Math.random() < 0.55 && !wag) b.next = 0.2;
    }
    if (Math.random() < 0.35) b.flick = 0.5;
  }
  // --- Song ------------------------------------------------------------------------------------------------
  /** In the rain they mostly sit with their shoulders up. */
  get pace() {
    return this.game.weather?.raining ? 0.2 : 1;
  }
  /** It has stopped! Everybody has something to say about that. */
  after() {
    this.quiet = 1;
    this.callIn = 3;
    for (const f of this.flocks) f.say = rnd(0.5, 3);
  }
  choir(dt) {
    const g = this.game,
      p = g.player.pos;
    this.quiet -= dt * this.pace;
    this.callIn -= dt * this.pace;
    if (this.quiet > 0) return;
    this.quiet = 1;
    if (g.space.id !== "island") return;
    if (g.talking || g.cutscene || (g.danger ?? 0) > 0.2) return;
    const near = this.flocks.filter((f) => f.singer && f.spot && !f.away && !f.song && !f.birds[0].way && f.birds[0].on).map((f) => ({ f, d: flat(f.birds[0].pos, p) }));
    // Nobody lives close by: somebody comes past
    if (this.callIn < 0 && !near.some((q) => q.d < 24)) return this.call();
    // Rather the one that sits close, and rather not the same one again
    const free = near.filter((q) => q.d < 42).sort((a, b) => a.d + (a.f === this.last ? 16 : 0) + Math.random() * 9 - b.d - (b.f === this.last ? 16 : 0));
    if (!free.length) return;
    const { f, d } = free[0],
      b = f.birds[0],
      k = KINDS[f.kind],
      m = g.audio.man?.sfx?.[k.song];
    this.last = f;
    f.song = m?.duration ?? 3.5;
    f.sung = 0;
    f.noteT = 0.1;
    b.sing = 1;
    f.voice = g.audio.sfx(k.song, { pos: b.pos, gain: 1.15, reach: 46, vary: 0.045, wet: 0.7, bus: g.audio.songBus });
    if (d < 30) g.audio.listen(f.song);
    f.songs = (f.songs ?? 0) + 1;
    this.quiet = f.song + (f.calls && f.songs < 2 ? 1.6 : rnd(6, 16));
    if (f.calls) f.wait = f.songs < 2 ? 12 : f.song + 2.5;
    if (!(g.stats.birdsong > 0) && g.muffin?.on && g.did("hill") && !this.coloured(p)) {
      g.stats.birdsong = 1;
      g.sched.run(
        (function* () {
          yield f.song + 0.4;
          g.tell("fug_1", { prio: 1, actor: g.muffin.actor });
        })(),
      );
    }
    if (f.sky) {
      // The lark climbs into the blue and hangs there, singing
      const s = f.spot;
      this.go(b, { x: s.x + rnd(-5, 5), y: this.floor(s.x, s.z) + 11, z: s.z + rnd(-5, 5), hang: true }, 0);
    }
  }
  /** A small guest. It comes down out of the sky, sits where it can be seen, sings twice, and has to be on its way. */
  call() {
    const g = this.game,
      p = g.player.pos,
      f = this.caller,
      b = f.birds[0],
      kinds = CALLERS[g.region];
    this.callIn = rnd(14, 26);
    if (b.on && flat(b.pos, p) > 60) {
      // It is still sitting where somebody ran away from it
      f.song = b.sing = b.beak = 0;
      b.on = false;
      b.way = null;
      f.away = true;
    }
    if (!kinds || !f.away || b.on || g.player.ride || g.player.swimming) return;
    const seat = this.perch(p);
    if (!seat) return;
    f.kind = b.kind = kinds[(Math.random() * kinds.length) | 0];
    b.size = KINDS[f.kind].size * rnd(1.02, 1.14);
    f.spot = seat;
    f.away = false;
    f.songs = 0;
    f.wait = 26;
    const a = Math.atan2(seat.x - p.x, seat.z - p.z) + rnd(-0.7, 0.7);
    b.on = true;
    b.yaw = Math.atan2(p.x - seat.x, p.z - seat.z);
    b.pos.set(seat.x + Math.sin(a) * 26, seat.y + 12, seat.z + Math.cos(a) * 26);
    this.go(b, { x: seat.x, y: seat.y - 0.1 * b.size, z: seat.z, row: true, yaw: b.yaw }, 0);
    this.quiet = 4.6;
  }
  /** Somewhere to sit in front of whoever walks here: a post, a bush, a stone, not too high and not too near. */
  perch(p) {
    const g = this.game,
      e = g.engine.camera.matrixWorld.elements,
      l = [];
    const ask = (x, z, size) => {
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 5.5 || d > 17) return;
      const front = (-e[8] * dx - e[10] * dz) / d;
      if (front > 0.35) l.push({ x, z, s: Math.abs(d - 9) * 0.25 - front * 3 + size + Math.random() });
    };
    for (const q of [...Object.values(this.place.at), ...Object.values(this.place.set).flatMap((o) => o.list ?? [])]) if (q.root && q.top && q.size < 3 && !q.def?.moves) ask(q.root.position.x, q.root.position.z, 0);
    for (const k of g.world.kinds) {
      const high = /^(beech|oak|birch|apple|pear|plum|cherry|spruce|willow)/.test(k.name);
      if (high || /^(stump|log|stone|mossy)/.test(k.name)) for (const q of g.world.items[k.name] ?? []) if (Math.abs(q[0] - p.x) < 17 && Math.abs(q[2] - p.z) < 17) ask(q[0], q[2], high ? 1.6 : 0.4);
    }
    l.sort((a, b) => a.s - b.s);
    for (const s of l.slice(0, 4)) {
      const y = this.top(s.x, s.z);
      if (y > p.y + 0.35 && y < p.y + 8) return { x: s.x, z: s.z, y };
    }
    // Snow, or sand, as far as one can see: then it has to be the ground
    for (let i = 0; i < 6; i++) {
      const a = Math.atan2(-e[8], -e[10]) + rnd(-0.45, 0.45),
        x = p.x + Math.sin(a) * 6.5,
        z = p.z + Math.cos(a) * 6.5,
        y = this.floor(x, z);
      if (Math.abs(y - p.y) < 2 && g.world.ground.waterAt(x, z) < y - 0.05 && !g.spaces.island.solids.wall(x, y + 0.4, z, 0.4)) return { x, z, y: y + 0.03 };
    }
    return null;
  }
  /** What they say to each other on the fence. */
  chat(f, dt) {
    const g = this.game,
      k = KINDS[f.kind];
    if ((f.say = (f.say ?? rnd(1, 4)) - dt * this.pace) > 0) return;
    f.say = rnd(3.5, 9);
    if (g.talking || g.cutscene) return;
    const b = f.birds[(Math.random() * f.n) | 0];
    if (!b.on || b.way) return;
    b.open = 0.5;
    b.flick = 0.6;
    g.audio.sfx(k.chat, { pos: b.pos, gain: 0.8, rate: k.pitch ?? 1, reach: 27, vary: 0.09, bus: g.audio.songBus });
  }
  sing(f, dt) {
    const g = this.game,
      b = f.birds[0],
      k = KINDS[f.kind];
    f.song -= dt;
    f.sung += dt;
    f.noteT -= dt;
    if (f.calls && !b.way) b.yaw = dampAngle(b.yaw, Math.atan2(g.player.pos.x - b.pos.x, g.player.pos.z - b.pos.z), 5, dt);
    b.beak = f.song > 0.25 ? 0.25 + 0.75 * Math.abs(Math.sin(f.sung * 11 + Math.sin(f.sung * 3.7) * 2)) : 0;
    if (f.noteT < 0 && f.song > 0.4) {
      f.noteT = 0.42;
      const far = flat(b.pos, g.player.pos);
      g.fx.add({ x: b.pos.x + rnd(-0.1, 0.1), y: b.pos.y + b.size * 1.15, z: b.pos.z + rnd(-0.1, 0.1), vx: rnd(-0.35, 0.35), vy: 0.85, vz: rnd(-0.35, 0.35), sway: 0.6, life: 1.7, size: 0.17 + clamp((far - 6) * 0.012, 0, 0.36), tile: Math.random() < 0.5 ? TILE.note : TILE.note2, color: k.note, add: 0.35, out: 0.7, rot: rnd(-0.2, 0.2) });
    }
    if (f.song <= 0) {
      f.song = 0;
      f.voice = null;
      b.sing = b.beak = 0;
      if (f.sky) this.go(b, this.seat(f, f.spot, b));
    }
  }
  // --- Whoever stands quite still as a bush ------------------------------------------------------------------
  bush(dt) {
    const g = this.game,
      p = g.player,
      still = p.bush && !g.cutscene && Math.hypot(p.vel.x, p.vel.z) < 0.2 && p.grounded;
    this.still = still ? (this.still ?? 0) + dt : 0;
    if (!still) {
      if (this.guests.length) {
        // The bush walks! Off they go
        const f = this.guests[0].f;
        this.guests.length = 0;
        f.hosting = false;
        this.scare(f, { x: p.pos.x, z: p.pos.z, r: 1 });
      }
      return;
    }
    if (this.still < 2.6 || this.guests.length) return;
    this.still = 1.4; // ask again in a moment
    const f = this.flocks.filter((q) => !q.singer && q.spot && !q.away && q.birds.every((b) => b.on && !b.way) && flat(q.spot, p.pos) < 45).sort((a, b) => flat(a.spot, p.pos) - flat(b.spot, p.pos))[0];
    if (!f) return;
    f.hosting = true;
    f.wait = 40;
    f.spot = { x: p.pos.x, z: p.pos.z, own: true };
    const top = [[0, 1.02, 0.02], [0.3, 0.84, 0.12], [-0.28, 0.86, -0.08]];
    f.birds.forEach((b, i) => {
      const seat = top[i],
        a = i * 1.1 + 0.4,
        r = 1.0 + 0.24 * i;
      if (seat) {
        this.go(b, { x: p.pos.x + seat[0], y: p.pos.y + seat[1], z: p.pos.z + seat[2], row: true }, 0.3 + i * 0.55);
        this.guests.push(b);
      } else this.go(b, { x: p.pos.x + Math.cos(a) * r, y: this.floor(p.pos.x + Math.cos(a) * r, p.pos.z + Math.sin(a) * r), z: p.pos.z + Math.sin(a) * r }, 0.5 + i * 0.25);
    });
    g.fx.emote(g.hero, TILE.heart, { color: "#ff7fae", y: 1.5 });
    g.stats.birds = (g.stats.birds ?? 0) + 1;
    g.hook("birds");
  }
}
