// Small things that have become far too big (Bette has been here), and a ladybird the size of a dog.
import * as THREE from "three";
import { toyMaterial, mergeToys, paintGeo as P } from "../../game/brush.js";
import { item } from "../../game/items.js";
import { shader } from "../../render/globals.js";
import { clamp, damp, dampAngle, wrapAngle, TAU } from "../kit.js";
import { Spring } from "../../core/math.js";

const V = THREE.Vector3;
let mat = null;
/** A mesh with a shadow, made of painted shapes. */
export function toy(list) {
  const g = Array.isArray(list) ? mergeToys(list) : list,
    m = new THREE.Mesh(g, (mat ??= toyMaterial())),
    s = new THREE.Mesh(g, mat);
  m.renderOrder = 30;
  s.layers.set(2);
  s.castShadow = true;
  s.raycast = () => {};
  m.add(s);
  return m;
}
export const sph = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 18) => new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)).scale(sx, sy, sz).translate(x, y, z);
export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const pipe = (pts, r, seg = 18, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new V(...q))), seg, r, sides);

/** A way over the ground: `at(s)` = the point s metres along it, with the direction it goes in. */
export class Road {
  constructor(points, floor) {
    this.curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new V(x, 0, z)), false, "centripetal");
    this.curve.arcLengthDivisions = 400;
    this.L = this.curve.getLength();
    this.floor = floor;
  }
  /** `side`: metres to the right of somebody who walks along it. */
  at(s, side = 0) {
    const u = clamp(s / this.L),
      q = this.curve.getPointAt(u),
      t = this.curve.getTangentAt(clamp(u, 0.001, 0.999)),
      over = s - clamp(s, 0, this.L),
      x = q.x + t.x * over - t.z * side,
      z = q.z + t.z * over + t.x * side;
    return { x, z, y: this.floor(x, z), dx: t.x, dz: t.z, yaw: Math.atan2(t.x, t.z) };
  }
}

// --- A daisy as high as a door ------------------------------------------------------------------------------------------
/** It turns to whoever comes, bends down to them, and blinks. */
export class Daisy {
  constructor({ height = 1.75, petals = "#fffdf6", eyes = true } = {}) {
    this.root = new THREE.Group();
    this.stem = new THREE.Group();
    this.head = new THREE.Group();
    this.root.add(this.stem);
    this.stem.add(this.head);
    this.h = height;
    this.head.position.set(0, height, 0.05);
    const leaf = (a, l, y) => P(sph(0.5, 0, 0, 0.5, 0.3, 0.05, 1).scale(l, l, l).rotateX(-0.5).rotateY(a).translate(0, y, 0), a % 2 > 1 ? "#5fa83c" : "#79c24a");
    this.stem.add(toy([P(pipe([[0, -0.1, 0], [0.05, height * 0.35, 0.02], [-0.03, height * 0.7, -0.03], [0, height, 0.03]], 0.05), "#6fb045"), leaf(0.4, 0.8, 0.12), leaf(2.5, 0.65, 0.3), leaf(4.6, 0.72, 0.05), P(sph(0.13, 0, height, 0.0, 1.2, 1, 0.8), "#5fa83c")]));
    const l = [];
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * TAU,
        k = i % 2 ? 0.0 : 0.03;
      l.push(P(sph(0.5, 0, 0.62, 0, 0.21, 0.7, 0.07, 14).rotateX(0.16 + k).rotateZ(-a).translate(0, 0, 0.02 + k), petals));
    }
    l.push(P(sph(0.29, 0, 0, 0.06, 1, 1, 0.55, 26), "#ffc928"));
    for (let i = 0; i < 70; i++) {
      const r = 0.265 * Math.sqrt((i + 0.5) / 70),
        a = i * 2.39996;
      l.push(P(sph(0.022, Math.cos(a) * r, Math.sin(a) * r, 0.06 + 0.157 * Math.sqrt(Math.max(0, 1 - (r / 0.29) ** 2)), 1, 1, 0.8, 7), i % 3 ? "#f5a81c" : "#ffdf62"));
    }
    this.head.add(toy(l));
    if (eyes) {
      this.eyes = new THREE.Group();
      this.eyes.add(toy([-1, 1].flatMap((s) => [P(sph(0.05, s * 0.095, 0.045, 0.205, 0.8, 1.25, 0.6, 16), "#2a1a20"), P(sph(0.016, s * 0.095 + 0.014, 0.075, 0.236, 1, 1, 0.6, 9), "#ffffff")])));
      this.head.add(this.eyes);
    }
    this.lean = this.leanTo = 0; // 1: it bends right down to whoever stands there
    this.up = new Spring(1, 60, 5);
    this.flat = 0;
    this.blink = 2;
    this.yaw = 0;
    this.pitch = 0;
  }
  update(dt, at, t) {
    const o = this.root.position,
      yaw = Math.atan2(at.x - o.x, at.z - o.z),
      d = Math.hypot(at.x - o.x, at.z - o.z);
    this.yaw = dampAngle(this.yaw, yaw, 3, dt);
    this.lean = damp(this.lean, this.leanTo, 4.5, dt);
    this.up.step(dt, 1 - this.flat);
    const l = this.lean * 0.62 + Math.sin(t * 1.3) * 0.025;
    this.root.rotation.y = this.yaw;
    this.stem.rotation.x = l;
    this.stem.scale.set(1, clamp(this.up.x, 0.06, 1.4), 1);
    const high = Math.cos(l) * this.h,
      to = Math.atan2(high - (at.y - o.y) - 0.7, Math.max(0.3, d - Math.sin(l) * this.h));
    this.pitch = damp(this.pitch, clamp(to - l, -0.7, 1.1), 4, dt);
    this.head.rotation.set(this.pitch, 0, Math.sin(t * 0.9) * 0.05 + this.lean * 0.12 * Math.sin(t * 9));
    this.head.scale.y = 1 / Math.max(0.35, this.stem.scale.y);
    if (!this.eyes) return;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.6 + Math.random() * 3;
    this.eyes.scale.y = this.blink < 0.13 ? 0.12 : 1;
    this.eyes.position.y = this.blink < 0.13 ? 0.035 : 0;
  }
}
/** A toadstool one could stand under. `cap` is a child, so that it can bounce. */
export function toadstool(red = "#e2382f") {
  const g = new THREE.Group(),
    dot = (a, b, r) => {
      const x = Math.sin(b) * Math.cos(a),
        y = Math.cos(b),
        z = Math.sin(b) * Math.sin(a);
      return P(sph(r, 0, 0, 0, 1, 1, 0.45, 12).lookAt(new V(x, y * 1.6, z)).translate(x * 1.03, y * 0.63, z * 1.03), "#fff7ea");
    },
    cap = toy([
      P(lathe([[0.95, -0.06], [1.01, -0.02], [0.99, 0.08], [0.86, 0.29], [0.62, 0.475], [0.32, 0.585], [0.0, 0.62]], 36), red), // a line that goes up looks outwards
      P(lathe([[0.1, 0.03], [0.24, 0.04], [0.6, 0.0], [0.95, -0.06]], 36), "#f6e3c4"),
      ...Array.from({ length: 26 }, (_, i) => P(new THREE.BoxGeometry(0.72, 0.05, 0.012).translate(0.58, -0.02, 0).rotateY((i / 26) * TAU), "#e2c69c")),
      dot(0, 0.02, 0.15), dot(0.4, 0.62, 0.13), dot(1.6, 0.75, 0.16), dot(2.8, 0.6, 0.11), dot(4.0, 0.8, 0.15), dot(5.2, 0.66, 0.12), dot(1.0, 1.15, 0.09), dot(2.2, 1.2, 0.11), dot(3.4, 1.1, 0.09), dot(4.7, 1.22, 0.1), dot(5.9, 1.12, 0.1),
    ]);
  g.add(toy([P(lathe([[0.0, -0.1], [0.34, -0.08], [0.37, 0.1], [0.27, 0.42], [0.22, 0.9], [0.21, 1.4], [0.0, 1.42]]), "#fff1dc"), P(lathe([[0.22, 1.02], [0.4, 0.9], [0.43, 0.84], [0.38, 0.86], [0.21, 0.96]]), "#f3dfbd")]), cap);
  cap.position.y = 1.36;
  g.cap = cap;
  return g;
}
/** An acorn like a barrel; the lid comes off. */
export function acorn() {
  const g = new THREE.Group(),
    lid = new THREE.Group(),
    scale = [];
  g.add(toy([P(lathe([[0.0, -0.02], [0.12, 0.02], [0.36, 0.16], [0.53, 0.42], [0.58, 0.7], [0.56, 0.86], [0.5, 0.86], [0.5, 0.72], [0.0, 0.7]], 32), "#c98a45"), P(sph(0.07, 0, -0.01, 0), "#8a5a2a")]));
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < 20 - k * 3; i++) {
      const a = ((i + (k % 2) * 0.5) / (20 - k * 3)) * TAU,
        b = 1.42 - k * 0.235;
      scale.push(P(sph(0.105, 0, 0, 0, 1, 1, 0.5, 9).lookAt(new V(Math.sin(b) * Math.cos(a), Math.cos(b) * 1.3, Math.sin(b) * Math.sin(a))).translate(Math.sin(b) * Math.cos(a) * 0.63, Math.cos(b) * 0.4, Math.sin(b) * Math.sin(a) * 0.63), k % 2 ? "#7a4c26" : "#8f5d30"));
    }
  lid.add(toy([P(lathe([[0.0, 0.42], [0.3, 0.37], [0.52, 0.22], [0.64, 0.02], [0.62, -0.05], [0.5, -0.03], [0.0, 0.1]], 32), "#7a4c26"), ...scale, P(pipe([[0, 0.38, 0], [0.02, 0.5, 0], [0.09, 0.62, 0.02]], 0.045), "#6a4526")]));
  lid.position.y = 0.88;
  g.add(lid);
  g.lid = lid;
  return g;
}

/** A bluebell with room for a child under it. `bell` swings. */
export function bluebell(blue = "#6f7df0") {
  const g = new THREE.Group(),
    b = new THREE.Group(),
    side = [[0.0, 0.7], [0.17, 0.67], [0.29, 0.5], [0.32, 0.26], [0.37, 0.08], [0.53, -0.06]],
    blade = (a, l) => P(sph(0.5, 0, 0, 0.5, 0.2, 0.04, 1).scale(l, l, l).rotateX(-0.95).rotateY(a), "#5f9c40");
  g.add(toy([P(pipe([[0, -0.1, 0], [-0.1, 0.8, 0], [0.02, 1.62, 0], [0.42, 1.98, 0], [0.74, 1.86, 0]], 0.05, 26), "#6fb045"), blade(0.5, 1.0), blade(2.7, 0.8), blade(4.5, 0.9)]));
  b.add(toy([
    P(lathe([...side].reverse(), 30).translate(0, -0.72, 0), blue), P(lathe(side, 30).scale(0.97, 0.97, 0.97).translate(0, -0.71, 0), "#4a55c4"),
    ...Array.from({ length: 6 }, (_, i) => P(sph(0.17, 0, 0, 0, 1, 0.12, 0.8, 12).rotateX(0.45).translate(0, -0.79, 0.53).rotateY((i / 6) * TAU), i % 2 ? "#8a97fa" : blue)),
    P(pipe([[0, -0.1, 0], [0, -0.78, 0]], 0.03, 4), "#fff1c9"), P(sph(0.075, 0, -0.8, 0), "#ffd23c"), P(sph(0.12, 0, 0.0, 0, 1, 0.7, 1), "#5f9c40"),
  ]));
  b.position.set(0.74, 1.86, 0);
  g.add(b);
  g.bell = b;
  return g;
}
/** What is left of a white fence after a large boot. */
export const planks = () => toy([[-0.22, 0.05, 0.2, 0.5], [0.02, 0.035, -0.12, -0.35], [0.26, 0.05, 0.1, 1.2], [0.1, 0.085, 0.2, 0.1], [-0.1, 0.08, -0.24, 2.3]].flatMap(([x, y, z, a], i) => [
  P(new THREE.BoxGeometry(0.09, 0.03, 0.52).rotateX((i % 3) * 0.09).rotateY(a).translate(x, y, z), i % 2 ? "#f4ede0" : "#fffaf0"),
  P(new THREE.CylinderGeometry(0.0, 0.064, 0.07, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1, 0.33, 1).translate(0, 0, 0.29).rotateY(a).translate(x, y, z), "#fffaf0"),
]));

// --- The strawberry ---------------------------------------------------------------------------------------------------------
/** It lies on its side and rolls: move it with roll(). */
export class Berry {
  constructor(k = 20) {
    this.R = 0.0615 * k;
    this.root = new THREE.Group();
    this.spin = new THREE.Group();
    const m = item("strawberry", k);
    m.rotation.z = Math.PI / 2;
    this.spin.add(m);
    this.root.add(this.spin);
    this.a = 0;
    this.squash = new Spring(1, 220, 9);
  }
  place({ x, y, z, yaw }, up = 0) {
    this.root.position.set(x, y + this.R * 0.97 * this.squash.x + up, z);
    this.root.rotation.y = yaw;
  }
  roll(d) {
    this.a += d / this.R;
    this.spin.rotation.x = this.a;
    // It is no ball: it wobbles a little
    this.root.rotation.z = Math.sin(this.a) * 0.05;
  }
  step(dt) {
    const k = clamp(this.squash.step(dt, 1), 0.6, 1.3);
    this.root.scale.set(1.5 - k * 0.5, k, 1.5 - k * 0.5);
  }
}
/** Six leaves in a star: from the top of a strawberry, or on somebody's head. */
export const crown = (r = 0.2) => toy(Array.from({ length: 6 }, (_, i) => P(sph(r * 0.55, 0, 0, r * 0.5, 0.55, 0.14, 1.15, 10).rotateX(0.3).rotateY((i / 6) * TAU), i % 2 ? "#5fa83c" : "#79c24a")).concat(P(new THREE.CylinderGeometry(r * 0.07, r * 0.09, r * 0.6, 7).translate(0, r * 0.3, 0), "#6fa345")));
/** Jam: a few drops that stay where they land. */
export const jam = (r = 0.05) => toy([P(sph(r, 0, 0, 0, 1.2, 0.62, 1.05, 12), "#c8142c"), P(sph(r * 0.55, r * 0.9, -r * 0.1, r * 0.2, 1, 0.7, 1, 9), "#d8203a"), P(sph(r * 0.36, -r * 0.7, -r * 0.15, r * 0.6, 1, 0.8, 1, 8), "#b80e24"), P(sph(r * 0.12, r * 0.2, r * 0.55, r * 0.35, 1, 1, 1, 6), "#ffe28a")]);

// --- A ladybird -------------------------------------------------------------------------------------------------------------
/** Half a metre long. go(x, z): it walks there; fly(): off it goes. */
export class Ladybird {
  constructor(g, k = 0.62) {
    this.g = g;
    this.root = new THREE.Group();
    this.root.scale.setScalar(k);
    const body = toy([
      P(sph(0.42, 0, 0.3, -0.02, 0.92, 0.55, 1.08, 24), "#33262b"),
      P(sph(0.24, 0, 0.33, 0.47, 1.1, 0.82, 0.8, 20), "#2a2024"),
      ...[-1, 1].flatMap((s) => [
        P(sph(0.085, s * 0.145, 0.4, 0.59, 0.9, 1.1, 0.7, 14), "#ffffff"),
        P(sph(0.046, s * 0.15, 0.405, 0.645, 0.9, 1.15, 0.6, 12), "#2a1a20"),
        P(sph(0.015, s * 0.15 + 0.012, 0.43, 0.672, 1, 1, 0.6, 7), "#ffffff"),
        P(pipe([[s * 0.08, 0.5, 0.52], [s * 0.15, 0.66, 0.62], [s * 0.21, 0.72, 0.76]], 0.013, 10, 6), "#2a2024"),
        P(sph(0.034, s * 0.215, 0.725, 0.77, 1, 1, 1, 9), "#2a2024"),
      ]),
      P(sph(0.05, 0, 0.27, 0.645, 1.7, 0.5, 0.5, 12), "#e58a8a"),
    ]);
    this.root.add(body);
    this.wings = [-1, 1].map((s) => {
      const w = new THREE.Group(),
        on = (a, b, r) => {
          // On the shell: a = round, b = down from the top
          const x = Math.sin(b) * Math.cos(a),
            y = Math.cos(b),
            z = Math.sin(b) * Math.sin(a);
          return P(sph(r, 0, 0, 0, 1, 1, 0.3, 12).lookAt(new V(x / 0.5, y / 0.4, z / 0.57)).translate(x * 0.503, y * 0.402, z * 0.573 - 0.42), "#33262b");
        },
        shell = new THREE.SphereGeometry(0.5, 20, 14, s < 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI, 0, Math.PI * 0.56).scale(-1, 0.8, 1.14).translate(0, 0, -0.42);
      // Seen from inside as well
      shell.computeVertexNormals();
      const inner = shell.clone(),
        idx = inner.index.array;
      for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
      const nn = inner.attributes.normal;
      for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i));
      const side = s > 0 ? [0.5, -0.35, 0.1] : [Math.PI - 0.5, Math.PI + 0.35, Math.PI - 0.1];
      w.add(toy([P(shell, "#e5322b"), P(inner, "#b3221d"), on(side[0], 0.62, 0.105), on(side[1], 0.75, 0.11), on(side[2], 1.2, 0.09), on(side[1] - s * 0.5, 1.22, 0.075)]));
      w.position.set(0, 0.32, 0.42);
      this.root.add(w);
      return w;
    });
    this.legs = [];
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const l = new THREE.Group();
        l.add(toy([P(pipe([[0, 0, 0], [s * 0.16, 0.06, 0], [s * 0.25, -0.1, 0], [s * 0.27, -0.22, 0.01]], 0.028, 8, 6), "#2a2024"), P(sph(0.045, s * 0.27, -0.215, 0.02, 1, 0.6, 1.3, 8), "#2a2024")]));
        l.position.set(s * 0.26, 0.235, 0.27 - i * 0.27);
        this.root.add(l);
        this.legs.push([l, s, i]);
      }
    this.pos = this.root.position;
    this.yaw = 0;
    this.phase = 0;
    this.open = 0;
    this.v = 0;
    this.up = 0;
    this.t = Math.random() * 9;
    g.root.add(this.root);
    g.props.add(this);
  }
  place({ x, y, z }, yaw = 0) {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.to = null;
    return this;
  }
  go(x, z, speed = 0.9) {
    this.to = { x, z, speed };
    return () => !this.to;
  }
  /** Up and away over the trees. */
  fly(speed = 3.2) {
    this.flying = speed;
    this.g.audio.sfx("bee_loop", { pos: this.pos, gain: 0.8, rate: 0.7, loop: true }).stop(3.2);
  }
  update(dt) {
    const g = this.g,
      p = this.pos;
    this.t += dt;
    let v = 0;
    if (this.to && !this.flying) {
      const dx = this.to.x - p.x,
        dz = this.to.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.08) this.to = null;
      else {
        v = Math.min(this.to.speed, d * 3 + 0.1);
        this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 5, dt);
        p.x += Math.sin(this.yaw) * v * dt * Math.max(0, Math.cos(wrapAngle(Math.atan2(dx, dz) - this.yaw)));
        p.z += Math.cos(this.yaw) * v * dt * Math.max(0, Math.cos(wrapAngle(Math.atan2(dx, dz) - this.yaw)));
        if (g.space.outside) p.y = damp(p.y, g.space.floor(p.x, p.z, p.y + 1), 14, dt);
      }
    }
    this.v = damp(this.v, v, 9, dt);
    this.open = damp(this.open, this.flying ? 1 : 0, 6, dt);
    if (this.flying && this.open > 0.7) {
      this.up = damp(this.up, 1, 0.9, dt);
      p.x += Math.sin(this.yaw) * this.flying * this.up * dt;
      p.z += Math.cos(this.yaw) * this.flying * this.up * dt;
      p.y += this.flying * 0.75 * this.up * dt;
      if (p.y > 60) this.remove();
    }
    this.phase += this.v * dt * 11;
    const buzz = this.flying ? Math.sin(this.t * 90) * 0.16 * this.open : 0,
      still = 1 - Math.min(1, this.v * 2);
    this.root.rotation.set(-0.35 * this.up, this.yaw, Math.sin(this.phase) * 0.05 + 0.1 * this.up * Math.sin(this.t * 2));
    this.wings.forEach((w, i) => w.rotation.set(0.5 * this.open + 0.02 * Math.sin(this.t * 1.7) * still, 0, (i ? -1 : 1) * (0.75 * this.open + buzz)));
    for (const [l, s, i] of this.legs) {
      const a = this.phase + ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI;
      l.rotation.y = -s * (i - 1) * -0.5 + Math.sin(a) * 0.42 * Math.min(1, this.v * 2) * s;
      l.rotation.z = s * (Math.max(0, Math.cos(a)) * 0.35 * Math.min(1, this.v * 2) - 0.7 * this.open);
    }
  }
  remove() {
    this.g.props.delete(this);
    this.root.removeFromParent();
  }
}

// --- On the beach where time stands still ------------------------------------------------------------------------------
/** The chair of a lifeguard, with a disc that says when one may walk: green with a foot, or red with an eye. `top` = how high one stands. */
export function tower() {
  const g = new THREE.Group(),
    H = 1.5,
    W = "#fff6e6",
    R = "#e2483c",
    legs = [];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) legs.push(P(pipe([[x * 0.78, -0.5, z * 0.72], [x * 0.52, H - 0.05, z * 0.5]], 0.06, 4, 8), W));
  for (const [y, k] of [[0.42, 0.7], [0.95, 0.61]])
    for (const s of [-1, 1]) legs.push(P(pipe([[-k, y, s * k * 0.94], [k, y, s * k * 0.94]], 0.036, 3, 7), R), P(pipe([[s * k, y + 0.12, -k * 0.94], [s * k, y + 0.12, k * 0.94]], 0.036, 3, 7), R));
  for (let i = 0; i < 5; i++) legs.push(P(new THREE.BoxGeometry(1.24, 0.07, 0.225).translate(0, H, -0.48 + i * 0.24), i % 2 ? W : R));
  // The ladder, on the side one comes from
  for (const x of [-0.24, 0.24]) legs.push(P(pipe([[x, -0.4, 1.02], [x, H + 0.02, 0.62]], 0.034, 4, 7), W));
  for (let i = 0; i < 5; i++) legs.push(P(pipe([[-0.25, 0.18 + i * 0.27, 0.87 - i * 0.072], [0.25, 0.18 + i * 0.27, 0.87 - i * 0.072]], 0.028, 3, 7), R));
  // A mast for the disc
  legs.push(P(pipe([[0.6, 0.6, -0.4], [0.6, H + 1.02, -0.4]], 0.032, 3, 8), W), P(sph(0.055, 0.6, H + 1.78, -0.4), "#ffd24a"), P(pipe([[0.6, H + 1.0, -0.4], [0.6, H + 1.76, -0.4]], 0.018, 3, 8), W));
  g.add(toy(legs));
  const sign = new THREE.Group(),
    disc = (z, col, ring) => [P(new THREE.CylinderGeometry(0.4, 0.4, 0.035, 34).rotateX(Math.PI / 2).translate(0, 0, z), col), P(new THREE.TorusGeometry(0.4, 0.035, 10, 36).translate(0, 0, z), ring)],
    toe = [[-0.125, 0.15, 0.05], [-0.045, 0.2, 0.044], [0.028, 0.195, 0.038], [0.09, 0.165, 0.034], [0.138, 0.115, 0.03]];
  sign.add(
    toy([
      ...disc(0.03, "#e2382f", "#fff6e6"),
      P(sph(0.26, 0, 0, 0.05, 1, 0.62, 0.12, 26), "#ffffff"),
      P(sph(0.115, 0, 0, 0.075, 1, 1, 0.22, 20), "#2a1a20"),
      P(sph(0.036, 0.035, 0.045, 0.1, 1, 1, 0.3, 10), "#ffffff"),
      ...disc(-0.03, "#4db254", "#fff6e6"),
      ...[P(sph(0.14, 0.0, -0.02, 0, 0.92, 0.8, 0.12, 20), "#ffffff"), P(sph(0.1, 0.03, -0.17, 0, 0.9, 1.1, 0.14, 18), "#ffffff"), ...toe.map(([x, y, r]) => P(sph(r, x, y, 0, 1, 1.15, 0.25, 12), "#ffffff"))].map((q) => (q.rotateY(Math.PI).translate(0, 0, -0.052), q)),
    ]),
  );
  sign.position.set(0.6, H + 1.36, -0.4);
  g.add(sign);
  return Object.assign(g, { sign, top: H + 0.035 });
}
/** A rope along the ground between two sticks with a pennant on each: here it starts. */
export function rope(a, b, floor) {
  const l = [],
    pts = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12,
      x = a.x + (b.x - a.x) * k,
      z = a.z + (b.z - a.z) * k + Math.sin(k * 9) * 0.05;
    pts.push([x, floor(x, z) + 0.03 + (i === 0 || i === 12 ? 0.16 : 0), z]);
  }
  l.push(P(pipe(pts, 0.028, 40, 7), "#fff0d0"));
  for (const [q, c] of [[a, "#e2483c"], [b, "#4db254"]]) {
    const y = floor(q.x, q.z);
    l.push(P(pipe([[q.x, y - 0.3, q.z], [q.x, y + 0.92, q.z]], 0.03, 3, 8), "#fff6e6"), P(sph(0.045, q.x, y + 0.94, q.z), "#ffd24a"));
    for (let i = 0; i < 6; i++) l.push(P(new THREE.BoxGeometry(0.066, 0.25 * (1 - i / 6.4), 0.018).translate(q.x + 0.06 + i * 0.062, y + 0.78, q.z + Math.sin(i * 0.9) * 0.022), c));
  }
  return toy(l);
}
/** Drops that hang in the air, on their way from `a` to `b`; `n` arcs side by side. */
export function drops(a, b, { n = 3, high = 0.8, col = "#7fd0f2", light = "#e6faff", size = 0.05, seed = 3, from = 0.1, to = 0.94 } = {}) {
  const l = [];
  let q = seed;
  const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < n; k++) {
    const side = (k - (n - 1) / 2) * 0.17,
      up = high * (0.8 + 0.4 * r()),
      m = 9 + ((r() * 4) | 0);
    for (let i = 0; i < m; i++) {
      const t = from + ((to - from) * (i + 0.6 * r())) / m,
        s = size * (0.55 + 1.05 * r()) * (1.25 - 0.55 * t),
        x = a.x + (b.x - a.x) * t + side * (0.4 + t) + (r() - 0.5) * 0.1,
        y = a.y + (b.y - a.y) * t + Math.sin(Math.PI * t) * up + (r() - 0.5) * 0.1,
        z = a.z + (b.z - a.z) * t + side * 0.5 + (r() - 0.5) * 0.1,
        long = 1 + 1.1 * Math.abs(0.5 - t);
      l.push(P(sph(s, x, y, z, 1, long, 1, 10), r() < 0.28 ? light : col), P(sph(s * 0.3, x - s * 0.4, y + s * 0.5 * long, z + s * 0.55, 1, 1, 1, 6), "#ffffff"));
    }
  }
  return toy(l);
}
/** A swimming ring with stripes. */
export function ring(r = 0.34, thick = 0.12) {
  return toy(Array.from({ length: 12 }, (_, i) => P(new THREE.TorusGeometry(r, thick, 14, 7, TAU / 12 + 0.02).rotateZ((i / 12) * TAU).rotateX(Math.PI / 2).translate(0, thick, 0), i % 2 ? "#fff6e6" : "#e2483c")));
}
export const bucket = (col = "#f0b429") =>
  toy([P(lathe([[0.0, 0.0], [0.09, 0.0], [0.13, 0.2], [0.14, 0.205], [0.14, 0.215], [0.122, 0.212], [0.082, 0.015], [0.0, 0.015]], 26), col), P(pipe([[-0.13, 0.2, 0], [-0.1, 0.31, 0], [0, 0.35, 0], [0.1, 0.31, 0], [0.13, 0.2, 0]], 0.009, 16, 6), "#fff6e6")]);
/** A towel on the sand, with everything a good day needs. */
export function towel(floor, x, z, yaw, w = 1.25, d = 0.72) {
  const l = [],
    s = Math.sin(yaw),
    c = Math.cos(yaw);
  for (let i = 0; i < 10; i++) {
    const u = (i - 4.5) * (w / 10),
      g = new THREE.BoxGeometry(w / 10 + 0.002, 0.02, d, 1, 1, 5),
      q = g.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const a = q.getX(k) + u,
        b = q.getZ(k),
        X = x + c * a + s * b,
        Z = z - s * a + c * b;
      q.setXYZ(k, X, floor(X, Z) + 0.022 + q.getY(k) + Math.sin(a * 7) * 0.006, Z);
    }
    g.computeVertexNormals();
    l.push(P(g, ["#4f97cf", "#fff6e6"][i % 2]));
  }
  return toy(l);
}
/** A closed surface from f(u, v) → [x, y, z], both 0..1 and round in u. */
export function skin(f, nu, nv) {
  const pos = [],
    nor = [],
    idx = [],
    d = 1e-3,
    a = new V(),
    b = new V(),
    at = (u, v) => new V(...f(u - Math.floor(u), clamp(v)));
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = Math.min(1 - 2 * d, Math.max(2 * d, j / nv)),
        q = at(u, j / nv);
      pos.push(q.x, q.y, q.z);
      a.subVectors(at(u + d, v), at(u - d, v));
      b.subVectors(at(u, v + d), at(u, v - d));
      a.crossVectors(b, a).normalize();
      nor.push(a.x, a.y, a.z);
      if (i < nu && j < nv) {
        const k = j * (nu + 1) + i;
        idx.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
/** Something runny over something round: thick on top, and it runs down here and there. Around the origin, `r` = the radii of what is under it. */
export function glaze({ r = [0.25, 0.2, 0.25], base = 0.85, runs = 9, long = 0.75, thick = 0.02, col = "#7a4526", seed = 1 } = {}) {
  const [rx, ry, rz] = r,
    drip = (a) => {
      let k = 0;
      for (let i = 0; i < runs; i++) {
        const at = ((i + 0.32 * Math.sin(i * 7.3 + seed)) / runs) * TAU,
          w = (0.21 + 0.06 * Math.sin(i * 4.1 + seed)) * (9 / runs),
          x = wrapAngle(a - at) / w;
        if (Math.abs(x) < 1.6) k = Math.max(k, (0.35 + 0.65 * Math.abs(Math.sin(i * 2.7 + seed))) * Math.exp(-(Math.abs(x) ** 3) * 1.6));
      }
      return k;
    };
  return P(
    skin((u, v) => {
      const a = u * TAU,
        k = drip(a),
        th = v * (base + long * k),
        x = Math.sin(th) * Math.sin(a),
        y = Math.cos(th),
        z = Math.sin(th) * Math.cos(a),
        n = Math.hypot(x / rx, y / ry, z / rz),
        t = thick * (Math.sqrt(Math.max(0, 1 - v ** 7)) * (1 + 0.55 * k * Math.exp(-(((v - 0.84) / 0.13) ** 2))) - 0.35 * v ** 7);
      return [x * rx + (x / rx / n) * t, y * ry + (y / ry / n) * t, z * rz + (z / rz / n) * t];
    }, 150, 30),
    col,
  );
}
/** A cup of cocoa that has landed on somebody's head. Around the middle of the head of a child. */
export function splash(col = "#7b4425") {
  const r = [0.272, 0.24, 0.282],
    l = [glaze({ r, col, base: 0.9, long: 0.6, runs: 10, thick: 0.024, seed: 2.2 })],
    dot = (a, th, s, c, up = 0.022) => l.push(P(sph(s, 0, 0, 0, 1, 0.45, 1, 14).rotateX(th * 0.95).rotateY(a).translate(Math.sin(th) * Math.sin(a) * (r[0] + up), Math.cos(th) * (r[1] + up), Math.sin(th) * Math.cos(a) * (r[2] + up)), c));
  dot(0.55, 0.62, 0.021, "#fff6ea");
  dot(0.86, 0.72, 0.01, "#fff6ea");
  dot(-0.7, 0.45, 0.013, "#fff6ea");
  // Two marshmallows had been swimming in it
  l.push(P(new THREE.CylinderGeometry(0.036, 0.038, 0.05, 20).rotateZ(0.35).rotateY(0.6).translate(-0.05, r[1] + 0.045, 0.05), "#fff4f4"), P(new THREE.CylinderGeometry(0.034, 0.034, 0.046, 20).rotateX(1.2).rotateY(-0.5).translate(0.075, r[1] + 0.032, 0.0), "#ffc9da"));
  return toy(l);
}

// --- An umbrella ---------------------------------------------------------------------------------------------------------
let both;
/** Eight panels between eight ribs, in the colours one gives it. It opens with a pop, and one can come down from the sky under it. */
export class Paraply {
  constructor(g, cols = ["#e2382f", "#fff6e6"], { r = 0.56 } = {}) {
    Object.assign(this, { g, r, k: 0, to: 0, who: null, lean: 0 });
    this.root = new THREE.Group();
    const top = [],
      N = 6,
      M = 7,
      seg = TAU / 8;
    for (let p = 0; p < 8; p++) {
      const pos = [],
        idx = [];
      for (let j = 0; j <= M; j++)
        for (let i = 0; i <= N; i++) {
          const t = j / M,
            u = i / N,
            hang = Math.sin(u * Math.PI), // between two ribs the cloth hangs a little, and at the rim it is cut in a bow
            a = (p + u) * seg,
            R = r * Math.sin(t * 1.32) * (1 - 0.055 * hang * t);
          pos.push(Math.sin(a) * R, r * 0.62 * Math.cos(t * 1.32) + 0.075 * hang * t ** 5 * r - 0.03 * hang * t * r, Math.cos(a) * R);
          if (i < N && j < M) {
            const q = j * (N + 1) + i;
            idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
          }
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      top.push(P(geo, cols[p % cols.length]));
    }
    for (let p = 0; p < 8; p++) top.push(P(sph(0.012, Math.sin(p * seg) * r * 0.968, r * 0.62 * Math.cos(1.32) - 0.004, Math.cos(p * seg) * r * 0.968, 1, 1, 1, 8), "#ffe9b0"));
    this.top = new THREE.Mesh(mergeToys(top), (both ??= toyMaterial({ side: THREE.DoubleSide })));
    const s = new THREE.Mesh(this.top.geometry, both);
    s.layers.set(2);
    s.castShadow = true;
    s.raycast = () => {};
    this.top.add(s);
    this.top.renderOrder = 30;
    this.stick = toy([
      P(new THREE.CylinderGeometry(0.0105, 0.0105, 0.92, 10).translate(0, 0.46, 0), "#d9dde6"),
      P(new THREE.CylinderGeometry(0.008, 0.004, 0.07, 8).translate(0, 0.935, 0), "#ffce3a"),
      P(pipe([[0, 0.03, 0], [0, -0.06, 0], [0, -0.1, 0.022], [0, -0.108, 0.05], [0, -0.078, 0.068]], 0.0165, 16, 10), cols[0]),
    ]);
    this.top.position.y = 0.92 - r * 0.62;
    this.root.add(this.top, this.stick);
    this.pop = new Spring(0, 240, 13);
    this.shape();
    g.root.add(this.root);
    g.props.add(this);
  }
  /** Somebody holds it: a hand on the handle, and the rest over their head. `null` lets go. */
  hold(actor, { side = -1, out = 0.17, ahead = 0.12, up = 0.42 } = {}) {
    this.who?.hand?.(this.hand, null);
    this.who = actor;
    this.hand = side < 0 ? "R" : "L";
    this.at = [side * out, up, ahead];
    if (actor) actor.hand?.(this.hand, () => this.grip);
    this.grip = new V().copy(this.root.position);
    this.follow();
    return this;
  }
  open(yes = true, quiet = false) {
    if (this.to === (yes ? 1 : 0)) return this;
    this.to = yes ? 1 : 0;
    if (!quiet) this.g.audio.sfx(yes ? "paraply" : "cloth_flap", { pos: this.root.position, gain: 0.7, vary: 0.12 });
    return this;
  }
  follow() {
    const a = this.who;
    if (!a) return;
    const k = (a.scaleNow ?? 1) * (a.headHeight ?? 0.9),
      s = Math.sin(a.yaw),
      c = Math.cos(a.yaw),
      [x, y, z] = this.at;
    this.grip.set(a.pos.x + c * x + s * z, a.pos.y + k * y + 0.02, a.pos.z - s * x + c * z);
    this.root.position.copy(this.grip);
    // It stands almost upright and leans in over the head
    this.root.rotation.set(-0.1 * Math.cos(this.lean) + (a.tilt?.x ?? 0) * 0.6, a.yaw, (this.hand === "R" ? -1 : 1) * 0.17 + 0.05 * Math.sin(this.g.time * 1.7 + a.pos.x), "YXZ");
  }
  shape() {
    const k = this.k;
    this.top.scale.set(0.15 + 0.85 * k, 1.75 - 0.75 * k, 0.15 + 0.85 * k);
    this.top.position.y = 0.92 - this.r * 0.62 * this.top.scale.y;
  }
  /** Close to the lens an umbrella is the whole picture. There it folds up until the lens has gone by. */
  blocks() {
    const { cam, engine } = this.g,
      c = engine.camera.position,
      p = this.root.position,
      far = cam.focusPoint?.distanceTo(c) ?? 9;
    return Math.hypot(p.x - c.x, p.y + 0.75 - c.y, p.z - c.z) < Math.min(2.7, far * 0.55) * (this.shy ? 1.15 : 1);
  }
  update(dt) {
    if (!this.root.visible) return;
    this.shy = this.blocks();
    this.top.visible = this.stick.visible = this.who?.shown !== false;
    this.k = clamp(this.pop.step(dt, this.shy ? 0 : this.to), 0, 1.16);
    this.shape();
    this.follow();
  }
  remove() {
    this.who?.hand?.(this.hand, null);
    this.who = null;
    this.g.props.delete(this);
    this.root.removeFromParent();
  }
}

// --- Flowers after the rain -------------------------------------------------------------------------------------------------
/** Flowers that shoot up where one says, all of them in one go for the graphics card. When there is no more room the oldest move. */
export class Bed {
  constructor(g, max = 64) {
    const l = [P(pipe([[0, -0.04, 0], [0.012, 0.13, 0.006], [0, 0.3, 0]], 0.0105, 8, 6), "#5fa83c"), P(sph(0.055, 0.045, 0.1, 0, 1.25, 0.22, 0.55, 10).rotateZ(0.5), "#79c24a"), P(sph(0.05, -0.045, 0.14, 0, 1.25, 0.22, 0.55, 10).rotateZ(-0.5), "#79c24a")],
      h = [];
    for (let i = 0; i < 6; i++) h.push(P(sph(0.044, 0, 0.062, 0, 0.78, 1.15, 0.3, 10).rotateZ((i / 6) * TAU), "#ffffff", 1));
    h.push(P(sph(0.034, 0, 0, 0.012, 1, 1, 0.7, 10), "#ffcf3a"));
    for (const q of h) l.push(q.rotateX(-0.95).translate(0, 0.31, 0));
    this.g = g;
    this.mesh = new THREE.InstancedMesh(
      mergeToys(l),
      toyMaterial({
        vertex: `attribute vec4 aCol; varying vec4 vC; varying vec3 vN, vW, vO; void main(){ vC = vec4(mix(aCol.rgb, instanceColor, aCol.a), 0.0); vO = position; mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      }),
      max,
    );
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
    this.max = max;
    this.n = 0;
    this.list = [];
    g.root.add(this.mesh);
    g.props.add(this);
  }
  grow(x, y, z, color, size = 1) {
    const i = this.n++ % this.max,
      q = { i, x, y, z, s: size, yaw: Math.random() * TAU, t: 0, up: new Spring(0, 90, 8) };
    this.list = this.list.filter((o) => o.i !== i);
    this.list.push(q);
    this.mesh.count = Math.max(this.mesh.count, i + 1);
    this.mesh.setColorAt(i, col.set(color));
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    if (!this.list.length) return;
    this.list = this.list.filter((q) => {
      q.t += dt;
      const s = Math.max(0.001, q.up.step(dt, 1)) * q.s;
      e3.set(0.16 * Math.sin(q.t * 7) * Math.exp(-q.t * 1.6), q.yaw, 0.1);
      mat4.compose(p3.set(q.x, q.y, q.z), q4.setFromEuler(e3), s3.set(s * (1.6 - 0.6 * Math.min(1, s / q.s)), s, s));
      this.mesh.setMatrixAt(q.i, mat4);
      return q.t < 3.2;
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  remove() {
    this.g.props.delete(this);
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}
const col = new THREE.Color(),
  mat4 = new THREE.Matrix4(),
  p3 = new V(),
  s3 = new V(),
  q4 = new THREE.Quaternion(),
  e3 = new THREE.Euler();

/** A piece of fence, as white as in every dream about sheep. */
export const gaerde = () =>
  toy([
    ...[-0.36, 0, 0.36].flatMap((x) => [P(new THREE.CylinderGeometry(0.045, 0.05, 0.46, 10).translate(x, 0.23, 0), "#fff6e6"), P(sph(0.05, x, 0.47, 0, 1, 1.2, 1, 10), "#fff6e6")]),
    ...[0.17, 0.35].map((y) => P(new THREE.BoxGeometry(1.0, 0.075, 0.04).rotateZ(0.02).translate(0, y, 0.045), "#f3e4c8")),
  ]);
/** A star: thick, soft at the edges, and with a light of its own. */
export function stjerne(r = 0.16, col = "#ffd75e") {
  const s = new THREE.Shape(),
    at = (i, k) => [Math.cos((i / 10) * TAU + Math.PI / 2) * r * k, Math.sin((i / 10) * TAU + Math.PI / 2) * r * k];
  s.moveTo(...at(9.5, 0.72));
  for (let i = 0; i < 10; i++) s.quadraticCurveTo(...at(i, i % 2 ? 0.46 : 1.06), ...at(i + 0.5, 0.72));
  const m = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, { depth: r * 0.2, bevelEnabled: true, bevelThickness: r * 0.2, bevelSize: r * 0.16, bevelSegments: 5, curveSegments: 7 }).translate(0, 0, -r * 0.1),
    shader({
      uniforms: { uC: { value: new THREE.Color(col) }, uR: { value: r } },
      vertex: `varying vec3 vN, vW, vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: `uniform vec3 uC; uniform float uR; varying vec3 vN, vW, vO; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float f = 1.0 - sat(dot(n, v)), mid = 1.0 - smoothstep(0.0, uR, length(vO.xy));
        vec3 c = uC * (1.25 + 0.45 * n.y) + vec3(1.0, 0.86, 0.55) * (0.95 * mid + 0.7 * f * f); gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  m.renderOrder = 31;
  return m;
}
/** A quilt over somebody who sits or lies down: soft hills, a white hem, and stars on it. `w`, `d`: how large. */
export function dyne(w = 0.9, d = 0.8, { col = "#4d56c9", star = "#ffe08a", hill = 0.2 } = {}) {
  const n = 26,
    g = new THREE.PlaneGeometry(w, d, n, n).rotateX(-Math.PI / 2),
    q = g.attributes.position,
    high = (x, z) => {
      const e = Math.min(1, Math.min(0.5 - Math.abs(x / w), 0.5 - Math.abs(z / d)) * 7);
      return Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) * (0.05 + hill * Math.max(0, Math.cos((x / w) * Math.PI)) * Math.max(0, Math.cos((z / d) * Math.PI)) ** 0.7 + 0.016 * Math.sin(x * 15 + z * 5) + 0.012 * Math.sin(z * 19 - x * 7));
    };
  for (let i = 0; i < q.count; i++) q.setY(i, high(q.getX(i), q.getZ(i)));
  g.computeVertexNormals();
  const spots = [[-0.27, -0.2], [0.05, -0.3], [0.3, -0.12], [-0.1, 0.02], [0.2, 0.16], [-0.3, 0.18]].map(([x, z], i) => {
    const R = (0.05 + 0.012 * (i % 3)) * Math.sqrt(w * d) * 1.15,
      out = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const f = k % 2 ? R * 0.52 : R,
        v = (k / 10) * Math.PI * 2;
      k ? out.lineTo(Math.sin(v) * f, Math.cos(v) * f) : out.moveTo(0, f);
    }
    const e = new THREE.ShapeGeometry(out).rotateX(-Math.PI / 2).rotateY(i * 1.3).translate(x * w, 0, z * d),
      a = e.attributes.position;
    for (let k = 0; k < a.count; k++) a.setY(k, high(a.getX(k), a.getZ(k)) + 0.006);
    return P(e, star, 0.25);
  });
  const hem = new THREE.PlaneGeometry(w * 0.97, d * 0.16, n, 6).rotateX(-Math.PI / 2).translate(0, 0, -d * 0.4),
    a = hem.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, high(a.getX(i), a.getZ(i)) + 0.007);
  hem.computeVertexNormals();
  return toy([P(g, col), P(hem, "#fff4e2"), ...spots]);
}
/** A bed for somebody very small, with a moon cut out of its end. */
export function seng() {
  const wood = "#c98a4e",
    dark = "#a86d38",
    leg = (x, z, h) => P(new THREE.CylinderGeometry(0.035, 0.03, h, 10).translate(x, h / 2, z), dark),
    knob = (x, z, y) => P(sph(0.045, x, y, z, 1, 1, 1, 12), wood),
    end = (z, h) => {
      const s = new THREE.Shape();
      s.moveTo(-0.36, 0.14);
      s.lineTo(-0.36, h * 0.78);
      s.quadraticCurveTo(0, h * 1.24, 0.36, h * 0.78);
      s.lineTo(0.36, 0.14);
      const m = new THREE.Path();
      m.absarc(0, h * 0.72, 0.075, 0, TAU, true);
      s.holes.push(m);
      return P(new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, z - 0.018), wood);
    };
  return toy([
    ...[-0.36, 0.36].flatMap((x) => [leg(x, -0.62, 0.66), leg(x, 0.62, 0.46), knob(x, -0.62, 0.68), knob(x, 0.62, 0.48)]),
    end(-0.62, 0.66), end(0.62, 0.44),
    ...[-0.35, 0.35].map((x) => P(new THREE.BoxGeometry(0.035, 0.1, 1.22).translate(x, 0.2, 0), dark)),
    P(sph(1, 0, 0.27, 0, 0.35, 0.09, 0.62, 22), "#fff4e2"),
    P(sph(1, 0, 0.37, -0.42, 0.27, 0.07, 0.15, 18), "#ffffff"),
  ]);
}
