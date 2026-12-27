// Small things to hold, throw, roll and give. Built from simple shapes, always in colour.
import * as THREE from "three";
import { toyMaterial, paintGeo, mergeToys } from "./brush.js";
import { TAU } from "../core/math.js";

const sph = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14) => new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)).scale(sx, sy, sz).translate(x, y, z);
const cyl = (a, b, h, y = 0, seg = 14) => new THREE.CylinderGeometry(a, b, h, seg).translate(0, y, 0);
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const P = paintGeo;

const ring = (R, r, y, sy = 1) => new THREE.TorusGeometry(R, r, 7, 20).rotateX(Math.PI / 2).scale(1, sy, 1).translate(0, y, 0);
/** What is left of an ice cream: 3 everything, 2 no flødebolle, 1 one scoop, 0 only the cone. */
const ice = (left) => [
  P(lathe([[0.001, -0.135], [0.013, -0.124], [0.056, 0.036], [0.061, 0.05], [0.052, 0.056], [0.001, 0.044]]), "#e0a75c"),
  P(ring(0.058, 0.0075, 0.045), "#b97b38"),
  ...[0.008, -0.03, -0.066, -0.098].map((y) => P(ring(0.017 + (y + 0.124) * 0.27, 0.0034, y), "#b97b38")),
  ...(left === 1 ? [P(sph(0.056, 0, 0.082, 0, 1.04, 0.9, 1.04), "#f48bb0")] : []),
  ...(left > 1
    ? [
        P(sph(0.056, -0.032, 0.086, 0.01), "#f48bb0"),
        P(sph(0.055, 0.034, 0.092, -0.008), "#fbeec4"),
        P(ring(0.033, 0.021, 0.133), "#fff4f7"),
        P(ring(0.021, 0.018, 0.158), "#fff4f7"),
        ...[0.4, 1.7, 2.9, 4.2, 5.4].map((a, i) => P(sph(0.0075, Math.cos(a) * 0.047, 0.142, Math.sin(a) * 0.047, 1, 1, 1, 6), ["#4f97cf", "#ffc832", "#5fbf6a", "#e8483f", "#b478e0"][i])),
      ]
    : []),
  ...(left > 2 ? [P(sph(0.04, 0, 0.199, 0, 1, 1.12, 1), "#4b2a1b", 0.05), P(cyl(0.041, 0.043, 0.012, 0.176), "#d99a50"), ...[0.3, 1.5, 2.6, 3.7, 5.1].map((a, i) => P(sph(0.0055, Math.cos(a) * 0.028, 0.224 + (i % 2) * 0.008, Math.sin(a) * 0.028, 1, 0.6, 1, 6), "#fff6ea"))] : []),
];

/** What a fruit looks like: how far out and how high its skin is at an angle from the top (0 .. PI), its colour, what is inside,
 *  and how big it is. A bite is a ball that has been taken out of it. */
const PI = Math.PI,
  bump = (x, w) => Math.exp(-((x / w) ** 2)),
  mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)));
const FRUIT = {
  apple: {
    at: (t) => [Math.sin(t) * 0.077 * (1 + 0.13 * Math.cos(t)), Math.cos(t) * 0.079 - 0.03 * bump(t, 0.4) + 0.012 * bump(PI - t, 0.4)],
    skin: (t, a) => mixed("#e0b23c", "#df2f2b", 0.25 + t * 1.3 + 0.18 * Math.sin(a * 7) * Math.sin(a * 3 + 1)),
    flesh: "#fff3cf", bite: 0.05, stalk: 0.05, leaf: 1,
  },
  pear: {
    at: (t) => [Math.sin(t) * (0.074 - 0.034 * (0.5 + 0.5 * Math.cos(t)) ** 0.8), Math.cos(t) * (t < PI / 2 ? 0.128 : 0.07) - 0.012 * bump(t, 0.3) - 0.02],
    skin: (t, a) => mixed("#b9c648", "#f0d24a", 0.3 + t * 0.45 + 0.2 * Math.sin(a + 0.6)),
    flesh: "#fffbe6", bite: 0.05, stalk: 0.085, leaf: 1,
  },
  plum: {
    at: (t, a) => [Math.sin(t) * 0.056 * (1 - 0.1 * bump(Math.atan2(Math.sin(a - 0.7), Math.cos(a - 0.7)), 0.22)), Math.cos(t) * 0.066 - 0.008 * bump(t, 0.35)],
    skin: (t, a) => mixed("#9a78d0", "#5a2f8c", 0.2 + t * 0.35 + 0.15 * Math.sin(a * 2)),
    flesh: "#f7b445", bite: 0.042, stalk: 0.062,
  },
  strawberry: {
    at: (t) => [Math.sin(t) * (0.062 - 0.022 * (t / PI) ** 2), Math.cos(t) * (t < PI / 2 ? 0.034 : 0.078)],
    skin: (t) => mixed("#f2584a", "#d81e2c", t * 0.8),
    flesh: "#ffb9b4", bite: 0.045,
    more: (left) => {
      const l = [];
      for (let i = 0; i < 46; i++) {
        const t = 0.75 + 2.1 * Math.sqrt((i + 0.5) / 46),
          a = i * 2.39996,
          [r, y] = FRUIT.strawberry.at(t);
        if (left < 3 && Math.cos(a) > 0.05 && y < 0.02) continue; // that part has been eaten
        l.push(P(sph(0.0042, 0, 0, 0, 0.8, 1.5, 0.45, 6).rotateY(PI / 2 - a).translate(Math.cos(a) * (r - 0.0004), y, Math.sin(a) * (r - 0.0004)), "#ffe28a"));
      }
      for (let i = 0; i < 6; i++) l.push(P(sph(0.034, 0, 0, 0.03, 0.55, 0.16, 1.15, 8).rotateX(0.35).rotateY((i / 6) * TAU).translate(0, 0.036, 0), i % 2 ? "#5fa83c" : "#79c24a"));
      return [...l, P(cyl(0.005, 0.006, 0.035, 0.052, 6), "#6fa345")];
    },
  },
};
/** `left`: 3 whole, 2 and 1 bitten, 0 what nobody eats: the core, or the stone. */
function fruit(name, left = 3) {
  const f = FRUIT[name],
    N = 40,
    M = 26,
    l = [];
  if (left > 0) {
    const pos = [],
      col = [],
      idx = [],
      flesh = new THREE.Color(f.flesh),
      bites = [[0.55, 1.62, 1], [-0.62, 1.42, 1], [2.6, 1.55, 1]].slice(0, 3 - left).map(([a, t]) => {
        const [r, y] = f.at(t, a);
        return new THREE.Vector3(Math.sin(a) * r * 1.12, y * 1.1, Math.cos(a) * r * 1.12);
      }),
      v = new THREE.Vector3(),
      out = new THREE.Vector3();
    for (let i = 0; i <= M; i++)
      for (let k = 0; k <= N; k++) {
        const t = (i / M) * PI,
          a = (k / N) * TAU,
          [r, y] = f.at(t, a),
          q = f.skin(t, a);
        v.set(Math.sin(a) * r, y, Math.cos(a) * r);
        // Towards the middle until it is out of every bite
        let k0 = 1;
        for (const b of bites) {
          const rb = f.bite * (1 + 0.07 * Math.sin(a * 23) + 0.05 * Math.sin(t * 19));
          out.copy(v).multiplyScalar(k0);
          if (out.distanceTo(b) >= rb) continue;
          const vv = v.dot(v), vb = v.dot(b), c = b.dot(b) - rb * rb,
            root = Math.sqrt(Math.max(0, vb * vb - vv * c));
          k0 = Math.min(k0, Math.max(0.12, (vb - root) / vv));
        }
        pos.push(v.x * k0, v.y * k0, v.z * k0);
        const c = k0 < 0.985 ? flesh : q;
        col.push(c.r, c.g, c.b, 0);
        if (i < M && k < N) {
          const o = i * (N + 1) + k;
          idx.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // The two ends of a turn are the same line: no seam
    const n = g.attributes.normal;
    for (let i = 0; i <= M; i++) {
      const o = i * (N + 1);
      v.set(n.getX(o) + n.getX(o + N), n.getY(o) + n.getY(o + N), n.getZ(o) + n.getZ(o + N)).normalize();
      if (i === 0) v.set(0, 1, 0);
      if (i === M) v.set(0, -1, 0);
      n.setXYZ(o, v.x, v.y, v.z);
      n.setXYZ(o + N, v.x, v.y, v.z);
    }
    g.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 4));
    l.push(g);
  } else if (name === "plum") return [P(sph(0.026, 0, 0, 0, 0.72, 1.25, 1), "#a8743f"), P(sph(0.0262, 0, 0, 0, 0.12, 1.26, 1.02), "#7d5228")];
  else {
    const h = name === "pear" ? 1.25 : 1;
    l.push(
      P(lathe([[0.001, 0.05 * h], [0.034, 0.056 * h], [0.04, 0.047 * h], [0.021, 0.026 * h], [0.016, 0], [0.022, -0.028 * h], [0.04, -0.047 * h], [0.032, -0.057 * h], [0.001, -0.052 * h]], 20), f.flesh),
      P(lathe([[0.012, 0.0565 * h], [0.036, 0.0585 * h], [0.044, 0.048 * h], [0.0405, 0.0455 * h]], 20), name === "pear" ? "#d8c84a" : "#d8352c"),
      P(lathe([[0.0405, -0.0455 * h], [0.044, -0.048 * h], [0.034, -0.0595 * h], [0.001, -0.056 * h]], 20), name === "pear" ? "#e6cc4a" : "#d8352c"),
      ...[0.6, 2.7, 4.8].map((a) => P(sph(0.0075, 0, 0, 0, 0.7, 1.5, 0.5, 8).rotateY(a).translate(Math.sin(a) * 0.0165, 0.002, Math.cos(a) * 0.0165), "#5b3620")),
    );
  }
  const up = left ? f.stalk : name === "pear" ? 0.068 : 0.052;
  if (f.stalk) l.push(P(cyl(0.005, 0.0075, 0.055, 0, 7).rotateZ(-0.16).translate(0.004, up + 0.02, 0), "#6a4526"));
  if (f.leaf) l.push(P(sph(0.03, 0.036, 0, 0, 1.25, 0.2, 0.62, 10).rotateZ(0.4).rotateY(0.5).translate(0.004, up + 0.018, 0), "#6fae3f"));
  if (f.more && left) l.push(...f.more(left));
  return l;
}
const cherry = (n) => [
  ...(n > 1 ? [P(sph(0.038, 0.034, -0.03, 0, 1.03, 0.96, 1.03, 18), "#d2172f"), P(new THREE.CylinderGeometry(0.0035, 0.0035, 0.105, 6).translate(0, 0.0525, 0).rotateZ(0.36).translate(0.036, 0.0, 0), "#7ea33f")] : []),
  P(sph(0.038, -0.034, -0.022, 0.006, 1.03, 0.96, 1.03, 18), "#e0243a"),
  P(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 6).translate(0, 0.05, 0).rotateZ(-0.36).translate(-0.036, 0.006, 0.004), "#7ea33f"),
  P(sph(0.026, 0.03, 0.1, 0, 1.4, 0.24, 0.7, 10), "#6fae3f"),
];
const raspberry = () => {
  const l = [];
  for (let i = 0; i < 6; i++) {
    const n = [9, 10, 9, 7, 4, 1][i],
      r = [0.036, 0.042, 0.038, 0.029, 0.017, 0.0001][i];
    for (let k = 0; k < n; k++) {
      const a = ((k + (i % 2) / 2) / n) * TAU;
      l.push(P(sph(0.0155, Math.cos(a) * r, 0.026 - i * 0.0175, Math.sin(a) * r, 1, 1, 1, 9), (i + k) % 3 ? "#e8325f" : "#f0557a"));
    }
  }
  for (let i = 0; i < 5; i++) l.push(P(sph(0.02, 0, 0, 0.022, 0.42, 0.2, 1.3, 7).rotateX(0.2).rotateY((i / 5) * TAU).translate(0, 0.041, 0), "#79b04a"));
  return [...l, P(cyl(0.004, 0.005, 0.03, 0.055, 6), "#79b04a")];
};
/** A tree that is one minute old. */
const sprout = () => [
  P(sph(0.09, 0, 0, 0, 1, 0.32, 1, 12), "#6b4a34"),
  P(cyl(0.008, 0.012, 0.15, 0.085, 7), "#7fb04a"),
  ...[0.4, 3.5].map((a) => P(sph(0.055, 0.055, 0, 0, 1.1, 0.2, 0.62, 10).rotateZ(0.45).rotateY(a).translate(0, 0.155, 0), "#8ecb4f")),
];

const MAKE = {
  jug: () => [P(lathe([[0.001, -0.1], [0.05, -0.1], [0.078, -0.04], [0.074, 0.02], [0.05, 0.07], [0.062, 0.11], [0.054, 0.11], [0.044, 0.07], [0.001, 0.06]]), "#3f74a8"), P(new THREE.TorusGeometry(0.042, 0.009, 7, 16, Math.PI).rotateZ(-Math.PI / 2).translate(0.064, 0.025, 0), "#3f74a8"), P(ring(0.057, 0.007, 0.11), "#f4efe2")],
  ice3: () => ice(3),
  ice2: () => ice(2),
  ice1: () => ice(1),
  ice0: () => ice(0),
  carrot: () => [
    P(lathe([[0.001, -0.17], [0.018, -0.13], [0.034, -0.04], [0.046, 0.05], [0.042, 0.085], [0.001, 0.095]]), "#ff8a2b"),
    ...[-0.35, 0, 0.35].map((a, i) => P(sph(0.03, 0, 0.08, 0, 0.5, 2.1, 0.5, 8).translate(0, 0.05, 0).rotateZ(a).rotateY(i * 2).translate(0, 0.02, 0), i % 2 ? "#5fa83c" : "#79c24a")),
  ],
  ball: () => {
    const g = new THREE.SphereGeometry(0.13, 28, 20),
      n = g.attributes.position.count,
      c = new Float32Array(n * 4),
      cols = ["#e8483f", "#fff6e2", "#3f8fd0", "#fff6e2", "#ffc832", "#fff6e2"].map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) {
      const p = g.attributes.position,
        a = Math.atan2(p.getZ(i), p.getX(i)) + Math.PI,
        q = cols[Math.floor((a / TAU) * 6 + 0.001) % 6];
      c.set([q.r, q.g, q.b, 0], i * 4);
    }
    g.setAttribute("aCol", new THREE.BufferAttribute(c, 4));
    return [g];
  },
  /** A brush for fur, bristles down, with a strap for the hand. */
  comb: () => [
    P(sph(0.066, 0, 0.004, 0, 1, 0.34, 1.4), "#c8503f"),
    P(sph(0.061, 0, -0.008, 0, 1, 0.22, 1.4), "#e8b06a"),
    P(new THREE.TorusGeometry(0.05, 0.011, 6, 18, Math.PI).scale(1, 0.62, 1.7).translate(0, 0.012, 0), "#7a4c26"),
    ...Array.from({ length: 46 }, (_, i) => {
      const e = Math.sqrt((i + 0.5) / 46),
        a = i * 2.39996;
      return P(new THREE.CylinderGeometry(0.0045, 0.0028, 0.034, 5).translate(Math.cos(a) * e * 0.05, -0.032, Math.sin(a) * e * 0.074), i % 3 ? "#fff2d8" : "#ffe0b0");
    }),
  ],
  /** Mormor's. The other one is still on her foot. */
  slipper: () => [
    P(sph(0.052, 0, -0.03, 0, 1, 0.26, 2.05), "#7a4c26"),
    P(sph(0.052, 0, -0.012, 0.012, 1.02, 0.42, 1.95), "#d6486a"),
    P(sph(0.053, 0, 0.004, 0.052, 1.0, 0.82, 1.12), "#e2577a"),
    P(sph(0.036, 0, 0.008, -0.034, 1.0, 0.42, 1.55), "#5a2436"),
    P(ring(0.045, 0.012, 0.012).scale(1, 1, 1.35).translate(0, 0, -0.03), "#fff2e4"),
    ...[[0, 0.052, 0.062, 0.021], [0.013, 0.057, 0.05, 0.014], [-0.013, 0.056, 0.053, 0.014], [0.004, 0.062, 0.072, 0.013], [-0.006, 0.064, 0.055, 0.012]].map(([x, y, z, r]) => P(sph(r, x, y, z, 1, 1, 1, 8), "#fff6ea")),
  ],
  /** Three legs, and just high enough. */
  stool: () => [
    P(cyl(0.165, 0.155, 0.045, 0.4375, 26), "#d9483f"),
    P(ring(0.16, 0.014, 0.458), "#f0c04a"),
    P(ring(0.118, 0.009, 0.17), "#c98a4c"),
    ...[0.5, 2.6, 4.7].map((a) => P(new THREE.CylinderGeometry(0.02, 0.026, 0.43, 9).rotateX(0.13).translate(0, 0.21, 0.118).rotateY(a), "#c98a4c")),
  ],
  /** Lives in the wash tub. */
  duck: () => [
    P(sph(0.066, 0, 0.034, -0.006, 0.86, 0.68, 1.12, 18), "#ffcb2b"),
    P(sph(0.026, 0, 0.056, -0.072, 0.9, 1.0, 0.8, 10).rotateX(-0.25), "#ffcb2b"),
    ...[-1, 1].map((s) => P(sph(0.03, s * 0.05, 0.042, -0.012, 0.42, 0.72, 1.12, 10), "#f7b51e")),
    P(sph(0.04, 0, 0.102, 0.03, 1, 0.96, 1, 16), "#ffcb2b"),
    P(sph(0.021, 0, 0.096, 0.07, 1.05, 0.36, 0.95, 10), "#ff7a22"),
    ...[-1, 1].map((s) => P(sph(0.0085, s * 0.021, 0.114, 0.061, 1, 1.15, 0.7, 8), "#1e1a26")),
    ...[-1, 1].map((s) => P(sph(0.0028, s * 0.019, 0.118, 0.0665, 1, 1, 1, 6), "#ffffff", 0.6)),
  ],
  cookie: () => [P(cyl(0.062, 0.066, 0.026, 0, 18), "#d99a50"), ...[[0.025, 0.02], [-0.03, 0.01], [0.004, -0.034], [-0.012, 0.038], [0.04, -0.018]].map(([x, z]) => P(sph(0.011, x, 0.013, z, 1, 0.7, 1, 8), "#5c3420"))],
  muffin: () => [P(lathe([[0.001, -0.08], [0.052, -0.08], [0.072, 0.0], [0.001, 0.0]]), "#d9483f"), P(sph(0.085, 0, 0.02, 0, 1, 0.72, 1), "#c98a4c"), P(sph(0.06, 0, 0.068, 0, 1, 0.55, 1), "#ff9ccd"), P(sph(0.02, 0, 0.108, 0), "#e8303c")],
  // Fruit: whole, bitten into, and what is left when somebody has eaten it
  ...Object.fromEntries(["apple", "pear", "plum"].flatMap((n) => [3, 2, 1, 0].map((k) => [k > 2 ? n : n + k, () => fruit(n, k)]))),
  strawberry: () => fruit("strawberry", 3),
  strawberry1: () => fruit("strawberry", 2),
  cherry: () => cherry(2),
  cherry1: () => cherry(1),
  cherry0: () => [P(sph(0.016, 0, 0, 0, 0.86, 1.1, 1, 10), "#e6c08a")],
  raspberry,
  sprout,
  nut: () => [P(sph(0.07, 0, 0, 0, 1, 1.12, 1), "#c07a3a"), P(sph(0.073, 0, 0.028, 0, 1, 0.62, 1), "#7a4c26"), P(cyl(0.008, 0.01, 0.03, 0.09, 6), "#7a4c26")],
  lantern: () => [P(cyl(0.062, 0.07, 0.02, -0.09), "#7a4c26"), P(cyl(0.055, 0.055, 0.15, 0), "#ffe9a0", 0.4), P(cyl(0.02, 0.07, 0.05, 0.1), "#7a4c26"), P(new THREE.TorusGeometry(0.035, 0.007, 6, 14).translate(0, 0.15, 0), "#7a4c26")],
  sponge: () => [P(new THREE.BoxGeometry(0.15, 0.07, 0.1), "#ffd23c")],
  teacup: () => [P(lathe([[0.001, -0.035], [0.03, -0.035], [0.05, 0.03], [0.045, 0.03], [0.028, -0.026], [0.001, -0.026]]), "#fff6ea"), P(new THREE.TorusGeometry(0.02, 0.006, 6, 12).translate(0.055, 0, 0), "#fff6ea"), P(cyl(0.043, 0.043, 0.004, 0.016), "#8a4c26")],
  shell: () => [P(sph(0.07, 0, 0, 0, 1, 0.75, 1.15), "#ffd9c4"), P(sph(0.05, 0.03, 0.03, -0.05, 1, 0.8, 1), "#ffb9a4"), P(sph(0.03, 0.05, 0.05, -0.09), "#ff9d8c"), P(sph(0.045, -0.02, -0.01, 0.05, 0.8, 0.5, 0.9), "#ff8fa8")],
  // A big leaf turned upside down: a hat for somebody who does not want water in the ears
  blad: () => {
    const N = 64,
      M = 14,
      top = [],
      idx = [];
    for (let i = 0; i <= M; i++)
      for (let k = 0; k <= N; k++) {
        const u = i / M,
          a = (k / N) * TAU,
          notch = 1 - 0.5 * bump(Math.abs(a - Math.PI), 0.26) * u,
          r = u * 0.4 * notch * (1 + 0.045 * Math.cos(a * 9) * u);
        top.push(Math.sin(a) * r, 0.05 - 0.17 * u * u + 0.016 * Math.cos(a * 9) * u + 0.012 * Math.sin(a * 5 + 1) * u * u, Math.cos(a) * r);
        if (i < M && k < N) idx.push(i * (N + 1) + k, (i + 1) * (N + 1) + k, i * (N + 1) + k + 1, i * (N + 1) + k + 1, (i + 1) * (N + 1) + k, (i + 1) * (N + 1) + k + 1);
      }
    const side = (down) => {
      const g = new THREE.BufferGeometry(),
        c = [],
        q = new THREE.Color();
      g.setAttribute("position", new THREE.Float32BufferAttribute(top.map((v, i) => (i % 3 === 1 ? v - (down ? 0.007 : 0) : v)), 3));
      g.setIndex(down ? idx.map((_, i) => idx[i - (i % 3) + (2 - (i % 3))]) : idx);
      g.computeVertexNormals();
      for (let i = 0; i <= M; i++)
        for (let k = 0; k <= N; k++) {
          const rib = Math.max(0, Math.cos((k / N) * TAU * 9)) ** 14;
          q.set(down ? "#a9cf8a" : "#5fae45").lerp(new THREE.Color(down ? "#c9e2ad" : "#b6dc7c"), rib * 0.8 * (1 - (i / M) * 0.6));
          c.push(q.r, q.g, q.b, 0);
        }
      g.setAttribute("aCol", new THREE.Float32BufferAttribute(c, 4));
      return g;
    };
    return [side(false), side(true), P(cyl(0.012, 0.02, 0.16, 0.12, 8).rotateZ(-0.35), "#9ccb6a")];
  },
  letter: () => [P(new THREE.BoxGeometry(0.2, 0.01, 0.14), "#fff6e2"), P(sph(0.018, 0, 0.007, 0, 1, 0.4, 1), "#d9483f")],
  stump: () => [P(cyl(0.42, 0.5, 0.46, 0.2, 14), "#8a6242"), P(cyl(0.4, 0.42, 0.03, 0.44, 14), "#e2bd88"), P(new THREE.TorusGeometry(0.24, 0.012, 5, 22).rotateX(Math.PI / 2).translate(0, 0.457, 0), "#b98c58"), P(new THREE.TorusGeometry(0.12, 0.01, 5, 16).rotateX(Math.PI / 2).translate(0, 0.457, 0), "#b98c58"), ...[0.4, 2.3, 4.1].map((a) => P(sph(0.17, Math.cos(a) * 0.45, 0.03, Math.sin(a) * 0.45, 1.3, 0.7, 0.8), "#7a5438"))],
  balloon: () => [P(sph(0.16, 0, 0.35, 0, 1, 1.2, 1, 18), "#ff5c6c"), P(cyl(0.003, 0.003, 0.35, 0, 4), "#fff6e2")],
};
let mat = null;
const geos = {};
/** A mesh of its own; put it anywhere. */
export function item(name, scale = 1) {
  const g = (geos[name] ||= mergeToys(MAKE[name]()));
  const m = new THREE.Mesh(g, (mat ||= toyMaterial()));
  m.renderOrder = 30;
  m.scale.setScalar(scale);
  g.boundingSphere || g.computeBoundingSphere();
  const s = new THREE.Mesh(g, mat);
  s.layers.set(2);
  s.castShadow = true;
  s.raycast = () => {};
  m.add(s);
  return m;
}
/** Turn a mesh made by item() into something else (an ice cream with one bite less). */
export function become(mesh, name) {
  const g = (geos[name] ||= mergeToys(MAKE[name]()));
  g.boundingSphere || g.computeBoundingSphere();
  mesh.geometry = g;
  for (const c of mesh.children) c.geometry = g;
  return mesh;
}
/** Keep something in the hero's hands until the returned function is called. */
export function hold(g, mesh, { joint = "handR", at = [0, -0.02, 0.06], rot = [1.2, 0, 0], actor = g.hero } = {}) {
  const j = actor.j[joint] ?? actor.j.head,
    l = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1).multiplyScalar(mesh.scale.x));
  g.root.add(mesh);
  mesh.matrixAutoUpdate = false;
  const p = {
    update() {
      mesh.matrix.multiplyMatrices(j.matrixWorld, l);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = actor.shown;
    },
  };
  g.props.add(p);
  return () => {
    if (!g.props.delete(p)) return; // let go already: by now it may lie somewhere else
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.matrixAutoUpdate = true;
    g.root.remove(mesh);
  };
}
/** Fly an object along a small arc. */
export function* toss(g, mesh, from, to, { time = 0.6, height = 0.8, spin = 6, keep = false } = {}) {
  g.root.add(mesh);
  mesh.matrixAutoUpdate = true;
  const a = new THREE.Vector3().copy(from),
    b = typeof to === "function" ? to : () => to;
  let t = 0;
  yield (dt) => {
    t = Math.min(1, t + dt / (g.fast ? 0.01 : time));
    mesh.position.lerpVectors(a, b(), t);
    mesh.position.y += Math.sin(Math.PI * t) * height;
    mesh.rotation.x += dt * spin;
    mesh.rotation.z += dt * spin * 0.4;
    return t >= 1;
  };
  if (!keep) g.root.remove(mesh);
}
