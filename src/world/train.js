// The little railway round the Christmas tree. It puffs along behind the presents and in front of them, whistles when
// somebody stands in the way, and waits politely until they have moved.
import * as THREE from "three";
import { toyMaterial, paintGeo as P, mergeToys } from "../game/brush.js";
import { TILE } from "../render/fx.js";
import { clamp, damp, TAU } from "../core/math.js";

const box = (w, h, d, x, y, z, c) => P(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c),
  ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => P(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), c),
  tube = (r, l, x, y, z, c, r2 = r) => P(new THREE.CylinderGeometry(r2, r, l, 18).rotateX(Math.PI / 2).translate(x, y, z), c),
  hoop = (r, t, x, y, z, c) => P(new THREE.TorusGeometry(r, t, 6, 20).translate(x, y, z), c),
  turned = (pts, x, y, z, c) => P(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 16).translate(x, y, z), c);
const RED = "#d2382f",
  GREEN = "#2f7d57",
  DARK = "#33323c",
  GOLD = "#e8b23a",
  CREAM = "#fff3d8";

const gift = (s, x, y, z, c, r) => [box(s, s * 0.8, s, x, y + s * 0.4, z, c), box(s * 1.03, s * 0.83, s * 0.2, x, y + s * 0.4, z, r), box(s * 0.2, s * 0.83, s * 1.03, x, y + s * 0.4, z, r), ball(s * 0.16, x - s * 0.14, y + s * 0.9, z, r, 1, 0.7, 0.8), ball(s * 0.16, x + s * 0.14, y + s * 0.9, z, r, 1, 0.7, 0.8)];
const wagon = (c) => [box(0.2, 0.1, 0.34, 0, 0.15, 0, c), box(0.215, 0.018, 0.355, 0, 0.2, 0, GOLD), box(0.215, 0.018, 0.355, 0, 0.1, 0, DARK), box(0.03, 0.02, 0.14, 0, 0.09, 0.22, DARK)];
const CARS = [
  () => [
    box(0.17, 0.045, 0.46, 0, 0.09, 0.0, DARK),
    tube(0.082, 0.3, 0, 0.195, 0.07, RED),
    tube(0.086, 0.022, 0, 0.195, 0.225, DARK),
    ...[0.2, 0.09, -0.02].map((z) => hoop(0.083, 0.007, 0, 0.195, z, GOLD)),
    ball(0.03, 0, 0.275, 0.225, "#fff2b0"),
    hoop(0.03, 0.007, 0, 0.275, 0.235, GOLD),
    turned([[0.02, 0], [0.026, 0.08], [0.05, 0.135], [0.052, 0.15], [0.042, 0.152], [0.001, 0.13]], 0, 0.265, 0.155, DARK),
    turned([[0.054, 0.132], [0.057, 0.142], [0.053, 0.15]], 0, 0.265, 0.155, GOLD),
    ball(0.038, 0, 0.275, 0.035, GOLD),
    box(0.2, 0.2, 0.15, 0, 0.215, -0.145, GREEN),
    box(0.206, 0.07, 0.075, 0, 0.255, -0.145, "#ffe9a0"),
    box(0.09, 0.07, 0.156, 0, 0.255, -0.145, "#ffe9a0"),
    box(0.25, 0.022, 0.2, 0, 0.328, -0.145, DARK),
    box(0.22, 0.02, 0.17, 0, 0.345, -0.145, RED),
    // The plough: seven bars that meet in front
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => P(new THREE.BoxGeometry(0.013, 0.085, 0.013).rotateX(-0.75).translate(i * 0.027, 0.062, 0.285 - Math.abs(i) * 0.012), RED)),
    box(0.185, 0.016, 0.02, 0, 0.094, 0.247, DARK),
  ],
  () => [...wagon(GREEN), ...gift(0.12, -0.03, 0.2, 0.08, "#ffcf3f", RED), ...gift(0.1, 0.035, 0.2, -0.05, "#5fa8e0", CREAM), ...gift(0.085, -0.045, 0.2, -0.11, RED, GOLD), ...gift(0.075, 0.0, 0.295, 0.06, "#b478e0", GOLD)],
  () => [
    ...wagon(RED),
    ...[[-0.05, 0.09], [0.045, 0.1], [-0.045, 0], [0.05, 0.01], [0, -0.09], [-0.06, -0.09], [0.06, -0.085], [0, 0.05]].map(([x, z], i) => ball(0.043, x, i === 7 ? 0.275 : 0.215, z, ["#ff9a2e", "#ffab3c"][i % 2])),
    ball(0.012, 0, 0.32, 0.05, "#5a9a3c", 2, 0.5, 1),
  ],
  // The conductor
  () => [
    ...wagon("#3d6fb0"),
    ball(0.07, 0, 0.25, 0, "#8b8f9c", 1, 1.05, 0.9),
    ball(0.052, 0, 0.345, 0.008, "#f2c39a"),
    ball(0.045, 0, 0.312, 0.03, CREAM, 1.05, 1.2, 0.75),
    ball(0.014, 0, 0.35, 0.062, "#e88f78"),
    ball(0.008, -0.02, 0.366, 0.053, "#2a2024"),
    ball(0.008, 0.02, 0.366, 0.053, "#2a2024"),
    turned([[0.058, 0], [0.05, 0.02], [0.026, 0.09], [0.001, 0.15]], 0, 0.368, 0, RED),
    ball(0.02, 0, 0.52, 0, CREAM),
    ball(0.022, -0.075, 0.265, 0.03, "#f2c39a"),
    ball(0.022, 0.08, 0.31, 0.03, "#f2c39a"),
  ],
];
/** Two wheels with spokes on one axle. */
const axle = () => [
  P(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 6).rotateZ(Math.PI / 2), DARK),
  ...[-1, 1].flatMap((s) => [
    P(new THREE.TorusGeometry(0.043, 0.0095, 6, 18).rotateY(Math.PI / 2).translate(s * 0.082, 0, 0), GOLD),
    P(new THREE.BoxGeometry(0.012, 0.08, 0.012).translate(s * 0.082, 0, 0), RED),
    P(new THREE.BoxGeometry(0.012, 0.012, 0.08).translate(s * 0.082, 0, 0), RED),
  ]),
];
const GAP = [0, 0.47, 0.87, 1.27]; // how far each of them is behind the engine
const SPEED = 0.95;

export class Train {
  /** tree: where it goes round. out(angle) → the radius of the track there. */
  constructor(game, tree, out) {
    this.game = game;
    this.tree = tree;
    this.group = new THREE.Group();
    this.mat = toyMaterial();
    this.s = 0;
    this.v = 0;
    this.wait = 0;
    this.puff = 0;
    this.horn = 4;
    this.track(out);
    this.cars = CARS.map((make) => this.mesh(mergeToys(make())));
    const g = mergeToys(axle());
    this.axles = CARS.flatMap((_, c) => [0.115, -0.115].map((z) => ({ c, z, m: this.mesh(g) })));
    game.world.scene.add(this.group);
    game.prop(this);
  }
  mesh(geo) {
    const m = new THREE.Mesh(geo, this.mat);
    m.renderOrder = 30;
    const s = new THREE.Mesh(geo, this.mat);
    s.layers.set(2);
    s.castShadow = true;
    s.raycast = () => {};
    m.add(s);
    this.group.add(m);
    return m;
  }
  track(out) {
    const gr = this.game.world.ground,
      n = 220,
      T = this.tree,
      pts = [];
    // No corners on a railway
    let R = Array.from({ length: n }, (_, i) => out((i / n) * TAU));
    for (let k = 0; k < 4; k++) R = R.map((r, i) => (R[(i + n - 5) % n] + 2 * r + R[(i + 5) % n]) / 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        r = R[i],
        x = T.x + Math.sin(a) * r,
        z = T.z + Math.cos(a) * r;
      pts.push([x, gr.heightAt(x, z) + 0.025, z]);
    }
    let l = 0;
    this.at = pts.map((p, i) => {
      const q = pts[(i + 1) % n],
        d = Math.hypot(q[0] - p[0], q[2] - p[2]),
        o = { x: p[0], y: p[1], z: p[2], s: l, d };
      l += d;
      return o;
    });
    this.length = l;
    // Two rails and the sleepers under them, all one piece
    const list = [],
      o = {};
    for (const side of [-1, 1]) {
      const pos = [],
        nor = [],
        idx = [];
      for (let i = 0; i <= n; i++) {
        this.point((i / n) * l, o);
        const c = Math.cos(o.yaw),
          s = Math.sin(o.yaw);
        for (const [x, y, nx, ny] of [[-0.009, 0, -0.6, 0.3], [-0.007, 0.028, -0.5, 0.85], [0.007, 0.028, 0.5, 0.85], [0.009, 0, 0.6, 0.3]]) {
          const X = side * 0.082 + x;
          pos.push(o.x + c * X, o.y + 0.012 + y, o.z - s * X);
          nor.push(c * nx, ny, -s * nx);
        }
        if (i < n) for (let k = 0; k < 3; k++) idx.push(i * 4 + k, i * 4 + k + 1, i * 4 + k + 4, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      list.push(P(g, "#c9ccd6"));
    }
    const k = Math.round(l / 0.19);
    for (let i = 0; i < k; i++) {
      this.point((i / k) * l, o);
      list.push(P(new THREE.BoxGeometry(0.25, 0.022, 0.05).rotateY(o.yaw).translate(o.x, o.y + 0.004, o.z), i % 2 ? "#9a6a42" : "#8a5c38"));
    }
    this.rails = new THREE.Mesh(mergeToys(list), this.mat);
    this.rails.renderOrder = 11;
    this.group.add(this.rails);
  }
  /** Where the track is after s metres, and which way it goes there. */
  point(s, out) {
    s = ((s % this.length) + this.length) % this.length;
    const L = this.at,
      n = L.length;
    let i = Math.min(n - 1, Math.floor((s / this.length) * n));
    while (i > 0 && L[i].s > s) i--;
    while (i < n - 1 && L[i + 1].s <= s) i++;
    const a = L[i],
      b = L[(i + 1) % n],
      k = clamp((s - a.s) / (a.d || 1));
    out.x = a.x + (b.x - a.x) * k;
    out.y = a.y + (b.y - a.y) * k;
    out.z = a.z + (b.z - a.z) * k;
    const c = L[(i + 2) % n],
      z = L[(i + n - 1) % n];
    out.yaw = Math.atan2((b.x - z.x) * (1 - k) + (c.x - a.x) * k, (b.z - z.z) * (1 - k) + (c.z - a.z) * k);
    out.slope = Math.atan2(b.y - a.y, a.d || 1);
    return out;
  }
  near(q) {
    return Math.hypot(q.x - this.tree.x, q.z - this.tree.z) < 60;
  }
  show(on) {
    this.group.visible = on;
  }
  toot() {
    const g = this.game,
      p = this.cars[0].position;
    g.audio.sfx("train_toy", { pos: p, gain: 0.75, reach: 14, vary: 0.02 });
    for (let i = 0; i < 4; i++) this.steam(i * 0.12, 1.5);
  }
  steam(delay = 0, k = 1) {
    const o = this.head ?? (this.head = {});
    this.point(this.s, o);
    const x = o.x + Math.sin(o.yaw) * 0.155,
      z = o.z + Math.cos(o.yaw) * 0.155;
    this.game.fx.add({ x, y: o.y + 0.47, z, vx: (Math.random() - 0.5) * 0.12, vy: 0.55 * k, vz: (Math.random() - 0.5) * 0.12, drag: 0.8, life: 1.5, delay, size: 0.13 * k, grow: 0.24, tile: TILE.puff, color: "#ffffff", a: 0.75, add: 0, out: 0.7 });
  }
  update(dt) {
    const g = this.game;
    if (!this.group.visible || !dt) return;
    const o = (this.o ||= {}),
      e = this.point(this.s + 0.55, {});
    // Is somebody on the line?
    const on = (p, r) => p && Math.hypot(p.x - e.x, p.z - e.z) < r && Math.abs(p.y - e.y) < 0.5;
    let stop = on(g.player.pos, 0.42) && g.space.id === "island";
    if (!stop && g.muffin?.on) stop = on(g.muffin.pos, 0.36);
    if (stop && this.wait <= 0 && this.v > 0.1) {
      this.toot();
      g.muffin?.hop?.(3);
    }
    this.wait = stop ? 0.7 : this.wait - dt;
    this.v = damp(this.v, this.wait > 0 ? 0 : SPEED, this.wait > 0 ? 9 : 1.6, dt);
    this.s = (this.s + this.v * dt) % this.length;
    this.cars.forEach((m, i) => {
      this.point(this.s - GAP[i], o);
      m.position.set(o.x, o.y + 0.012, o.z);
      m.rotation.set(-o.slope, o.yaw, Math.sin(this.s * 14 + i) * 0.012 * this.v, "YXZ");
    });
    for (const a of this.axles) {
      this.point(this.s - GAP[a.c] + a.z, o);
      a.m.position.set(o.x, o.y + 0.092, o.z);
      a.m.rotation.set((this.s / 0.05) % TAU, o.yaw, 0, "YXZ");
    }
    if ((this.puff -= dt * (0.25 + this.v)) < 0) {
      this.puff = 0.34;
      this.steam();
    }
    // Once a lap it says hello
    if ((this.horn -= dt) < 0 && this.wait <= 0) {
      this.horn = 14 + Math.random() * 8;
      if (Math.hypot(g.player.pos.x - this.tree.x, g.player.pos.z - this.tree.z) < 12 && !g.talking && !g.cutscene) this.toot();
    }
  }
}
