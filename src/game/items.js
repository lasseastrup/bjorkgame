// Small things to hold, throw, roll and give. Built from simple shapes, always in colour.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { toyMaterial, paintGeo, mergeToys } from "./brush.js";
import { CAPES } from "../content/capes.js";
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

const starOf = (r, depth) => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + PI / 2,
      k = i % 2 ? r * 0.46 : r;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
};
function paintBy(g, f) {
  const p = g.attributes.position,
    a = new Float32Array(p.count * 4),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    c.set(f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, 0, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); // one colour for each triangle
    for (let k = 0; k < 3; k++) a.set([c.r, c.g, c.b, 0], (i + k) * 4);
  }
  g.setAttribute("aCol", new THREE.BufferAttribute(a, 4));
  return g;
}
/** A gingerbread heart with icing. `bites`: [x, y, r] of what somebody has already tasted, with the marks of teeth. */
function hjerte(bites) {
  const at = (a, k = 1) => {
      // How far from the middle the edge is in this direction: the heart, or the nearest bite
      const t = heartAt(a);
      let r = t;
      const x = Math.cos(a),
        y = Math.sin(a);
      for (const [bx, by, br] of bites) {
        const w = br * (1 + 0.07 * Math.cos(Math.atan2(y * t - by, x * t - bx) * 9)),
          b = x * bx + y * by,
          c = bx * bx + by * by - w * w,
          d = b * b - c;
        if (d > 0 && b > 0) r = Math.min(r, Math.max(0.012, b - Math.sqrt(d)));
      }
      return { r: r * k, bitten: r < t - 1e-4 };
    },
    s = new THREE.Shape(),
    N = 150,
    whole = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + PI / 2 + 0.001,
      { r, bitten } = at(a);
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    whole.push(!bitten);
  }
  const list = [P(new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelSize: 0.006, bevelThickness: 0.007, bevelSegments: 3 }).translate(0, 0, -0.008), "#a8642c")];
  // White icing in waves along the edge, where there still is an edge
  for (let i = 0; i < N; i += 2) {
    const a = (i / N) * TAU + PI / 2;
    if (whole[i] && whole[(i + 3) % N] && whole[(i + N - 3) % N]) {
      const r = heartAt(a) * 0.86 + 0.004 * Math.sin(i * 1.1);
      list.push(P(sph(0.0062, Math.cos(a) * r, Math.sin(a) * r, 0.0155, 1, 1, 0.6, 7), "#fffaf0"));
    }
  }
  const free = (x, y) => bites.every(([bx, by, br]) => Math.hypot(x - bx, y - by) > br + 0.012);
  // A smile, and two eyes of sweets
  for (const [x, y, c] of [[-0.03, 0.022, "#4fa3e8"], [0.03, 0.022, "#4fa3e8"]]) if (free(x, y)) list.push(P(sph(0.0105, x, y, 0.017, 1, 1, 0.6, 12), c));
  for (let i = 0; i <= 10; i++) {
    const a = PI * 1.18 + (i / 10) * PI * 0.64,
      x = Math.cos(a) * 0.036,
      y = Math.sin(a) * 0.036 + 0.004;
    if (free(x, y)) list.push(P(sph(0.0055, x, y, 0.0155, 1, 1, 0.6, 7), "#e8303c"));
  }
  return list;
}
/** The edge of a heart, seen from its middle. */
function heartAt(a) {
  let lo = 0,
    hi = 0.2;
  const inside = (r) => {
    const x = (Math.cos(a) * r) / 0.098,
      y = (Math.sin(a) * r) / 0.098 + 0.06,
      q = x * x + y * y - 0.78;
    return q * q * q - x * x * y * y * y * 1.25 < 0;
  };
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (inside(m)) lo = m;
    else hi = m;
  }
  return lo;
}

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
  whistle: () => [
    P(cyl(0.05, 0.05, 0.042, 0, 22).rotateX(PI / 2), "#ffd23c"), P(new THREE.BoxGeometry(0.1, 0.034, 0.04).translate(-0.06, 0.032, 0), "#ffd23c"), P(new THREE.BoxGeometry(0.02, 0.012, 0.042).translate(-0.045, 0.05, 0), "#4a3426"),
    P(cyl(0.024, 0.024, 0.045, 0, 16).rotateX(PI / 2), "#ff9cc2"), P(sph(0.013, 0, 0, 0.024), "#e0202c"), P(sph(0.013, 0, 0, -0.024), "#e0202c"), P(new THREE.TorusGeometry(0.017, 0.004, 6, 16).translate(0.056, 0.014, 0), "#e9e4da"),
  ],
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
  // A gingerbread heart, whole, and with bites taken out of it
  hjerte: () => hjerte([]),
  hjerte2: () => hjerte([[0.075, 0.075, 0.06]]),
  hjerte1: () => hjerte([[0.075, 0.075, 0.06], [-0.08, 0.07, 0.066], [0, 0.085, 0.05]]),
  // Muffin herself, to take to bed
  bamse: () => {
    const cup = new THREE.CylinderGeometry(0.095, 0.068, 0.095, 28, 1).translate(0, 0.048, 0).toNonIndexed(),
      stripe = paintBy(cup, (x, y, z) => (Math.floor((Math.atan2(x, z) / TAU + 1) * 16) % 2 ? "#fff6ec" : "#e2453c")),
      eye = (s) => [P(sph(0.0165, s * 0.034, 0.142, 0.083, 1, 1.18, 0.5, 14), "#2a2030"), P(sph(0.0052, s * 0.034 + 0.006, 0.149, 0.0905, 1, 1, 0.6, 8), "#ffffff", 0.3)];
    return [
      stripe,
      P(sph(0.108, 0, 0.12, 0, 1, 0.5, 1, 24), "#ff8cc0"),
      P(sph(0.088, 0.006, 0.17, 0, 1, 0.48, 1, 22), "#ff9cca"),
      P(sph(0.062, -0.004, 0.213, 0, 1, 0.52, 1, 20), "#ffabd3"),
      P(sph(0.034, 0.008, 0.252, 0, 1, 0.8, 1, 16), "#ffbadb"),
      P(new THREE.CylinderGeometry(0.0035, 0.0035, 0.07, 6).rotateZ(-0.5).translate(0.034, 0.292, 0), "#d9628f"),
      P(sph(0.021, 0.054, 0.325, 0, 1, 1, 1, 14), "#ffd23c", 0.15),
      ...eye(1),
      ...eye(-1),
      ...[-1, 1].map((s) => P(sph(0.012, s * 0.058, 0.118, 0.085, 1, 0.7, 0.35, 10), "#ff5f96")),
      P(new THREE.TorusGeometry(0.0125, 0.0032, 6, 14, Math.PI).rotateZ(Math.PI).translate(0, 0.124, 0.101), "#8a2f55"),
      // Arms that would like a hug, and a seam where she was stuffed
      ...[-1, 1].map((s) => P(sph(0.026, 0, 0, 0, 0.72, 1.6, 0.72, 12).rotateZ(s * 0.85).translate(s * 0.115, 0.115, 0.02), "#ff8cc0")),
      ...[0.3, 0.6, 0.9].map((a) => P(new THREE.BoxGeometry(0.018, 0.0035, 0.0035).rotateY(Math.PI + a).translate(Math.sin(Math.PI + a) * 0.106, 0.128, Math.cos(Math.PI + a) * 0.106), "#c9437a")),
    ];
  },
  // A pair of white boots with lamps in the soles
  blinkesko: () => [-1, 1].flatMap((s) => {
    const x = s * 0.058;
    return [
      P(lathe([[0.001, 0.02], [0.044, 0.02], [0.046, 0.075], [0.049, 0.165], [0.053, 0.172], [0.049, 0.18], [0.041, 0.178], [0.038, 0.1], [0.001, 0.09]], 20).translate(x, 0, -0.02), "#f7f8ff"),
      P(ring(0.051, 0.0085, 0.172).translate(x, 0, -0.02), "#ffd9ec"),
      P(sph(0.052, x, 0.042, 0.03, 0.9, 0.72, 1.42, 20), "#f7f8ff"),
      P(sph(0.056, x, 0.012, 0.014, 0.94, 0.26, 1.62, 20), "#dfe6ff"),
      ...["#ff4d5e", "#ffb02e", "#ffe93b", "#5be36a", "#3fd6ff", "#7a7dff", "#ff6fd8", "#ffb02e"].map((c, i) => P(sph(0.0105, x + Math.sin((i / 8) * TAU) * 0.052, 0.014, 0.014 + Math.cos((i / 8) * TAU) * 0.089, 1, 1, 1, 10), c, 0.75)),
      P(starOf(0.024, 0.006).rotateY(s * (Math.PI / 2)).translate(x + s * 0.045, 0.115, -0.02), "#ffd23c", 0.4),
    ];
  }),
  letter: () => [P(new THREE.BoxGeometry(0.2, 0.01, 0.14), "#fff6e2"), P(sph(0.018, 0, 0.007, 0, 1, 0.4, 1), "#d9483f")],
  stump: () => [P(cyl(0.42, 0.5, 0.46, 0.2, 14), "#8a6242"), P(cyl(0.4, 0.42, 0.03, 0.44, 14), "#e2bd88"), P(new THREE.TorusGeometry(0.24, 0.012, 5, 22).rotateX(Math.PI / 2).translate(0, 0.457, 0), "#b98c58"), P(new THREE.TorusGeometry(0.12, 0.01, 5, 16).rotateX(Math.PI / 2).translate(0, 0.457, 0), "#b98c58"), ...[0.4, 2.3, 4.1].map((a) => P(sph(0.17, Math.cos(a) * 0.45, 0.03, Math.sin(a) * 0.45, 1.3, 0.7, 0.8), "#7a5438"))],
  balloon: () => [P(sph(0.16, 0, 0.35, 0, 1, 1.2, 1, 18), "#ff5c6c"), P(cyl(0.003, 0.003, 0.35, 0, 4), "#fff6e2")],
};
/** The sign on a cape, cut out of thick cloth. It stands in the x-y plane and is about `r` big. */
const SIGN = {
  muffin: (r) => {
    const s = new THREE.Shape([[-0.52, 0.06], [-0.36, -0.92], [0.36, -0.92], [0.52, 0.06]].map(([x, y]) => new THREE.Vector2(x * r, y * r)));
    return [new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }), ...[[-0.36, 0.12, 0.34], [0.36, 0.12, 0.34], [0, 0.36, 0.42], [0, 0.94, 0.15]].map(([x, y, k]) => new THREE.CylinderGeometry(k * r, k * r, 0.006, 20).rotateX(PI / 2).translate(x * r, y * r, 0.003))];
  },
  star: (r) => [starOf(r, 0.006)],
  heart: (r) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU + PI / 2 + 0.001,
        k = (heartAt(a) * r) / 0.095;
      s[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k);
    }
    return [new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false })];
  },
  moon: (r) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0.75, TAU - 0.75, false);
    s.absarc(r * 0.42, 0, r * 0.75, TAU - 1.12, 1.12, true);
    return [new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false })];
  },
  bolt: (r) => {
    const s = new THREE.Shape([[0.25, 1], [-0.62, -0.18], [-0.08, -0.18], [-0.3, -1], [0.62, 0.24], [0.08, 0.24]].map(([x, y]) => new THREE.Vector2(x * r, y * r)));
    return [new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false })];
  },
  paw: (r) => [[0, -0.3, 0.5], [-0.72, 0.25, 0.24], [-0.27, 0.66, 0.26], [0.27, 0.66, 0.26], [0.72, 0.25, 0.24]].map(([x, y, k]) => new THREE.CylinderGeometry(k * r, k * r, 0.006, 18).rotateX(PI / 2).translate(x * r, y * r, 0.003)),
};
/** A cape, neatly folded, with its sign on top. */
export function foldedCape(id) {
  const c = CAPES[id],
    cloth = id === "regnbue" ? ["#ef5a5a", "#ffd23c", "#63c063", "#4fa3e8"] : [c.cloth],
    key = `cape_${id}`;
  MAKE[key] ??= () => {
    const list = [];
    for (let i = 0; i < 4; i++) {
      const box = (w, h, d, y) => new RoundedBoxGeometry(w, h, d, 3, h * 0.48).rotateY((i % 2 ? 1 : -1) * 0.035).translate(i % 2 ? 0.003 : -0.003, y, 0);
      list.push(P(box(0.267 - i * 0.003, 0.008, 0.231, 0.004 + i * 0.026), c.lining), P(box(0.262 - i * 0.003, 0.025, 0.226, 0.018 + i * 0.026), cloth[i % cloth.length]));
    }
    const lay = (g) => g.rotateX(-PI / 2).translate(0, 0.1095, 0);
    list.push(P(new THREE.CylinderGeometry(0.079, 0.079, 0.009, 32).translate(0, 0.108, 0), c.patch ?? c.lining));
    for (const g of SIGN[c.sign](0.064)) list.push(P(lay(g), c.ink ?? c.cloth, id === "helt" ? 0 : 0.1));
    return list;
  };
  return item(key);
}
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
