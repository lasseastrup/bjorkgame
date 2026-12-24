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
  apple: () => [P(sph(0.075, 0, 0, 0, 1.04, 0.94, 1.04), "#e2322f"), P(sph(0.022, 0, 0.066, 0, 1, 0.4, 1, 8), "#a81f22"), P(cyl(0.006, 0.008, 0.05, 0.09, 6), "#6a4526"), P(sph(0.026, 0.03, 0.1, 0, 1.3, 0.3, 0.7, 8), "#7fc04a")],
  nut: () => [P(sph(0.07, 0, 0, 0, 1, 1.12, 1), "#c07a3a"), P(sph(0.073, 0, 0.028, 0, 1, 0.62, 1), "#7a4c26"), P(cyl(0.008, 0.01, 0.03, 0.09, 6), "#7a4c26")],
  lantern: () => [P(cyl(0.062, 0.07, 0.02, -0.09), "#7a4c26"), P(cyl(0.055, 0.055, 0.15, 0), "#ffe9a0", 0.4), P(cyl(0.02, 0.07, 0.05, 0.1), "#7a4c26"), P(new THREE.TorusGeometry(0.035, 0.007, 6, 14).translate(0, 0.15, 0), "#7a4c26")],
  sponge: () => [P(new THREE.BoxGeometry(0.15, 0.07, 0.1), "#ffd23c")],
  teacup: () => [P(lathe([[0.001, -0.035], [0.03, -0.035], [0.05, 0.03], [0.045, 0.03], [0.028, -0.026], [0.001, -0.026]]), "#fff6ea"), P(new THREE.TorusGeometry(0.02, 0.006, 6, 12).translate(0.055, 0, 0), "#fff6ea"), P(cyl(0.043, 0.043, 0.004, 0.016), "#8a4c26")],
  shell: () => [P(sph(0.07, 0, 0, 0, 1, 0.75, 1.15), "#ffd9c4"), P(sph(0.05, 0.03, 0.03, -0.05, 1, 0.8, 1), "#ffb9a4"), P(sph(0.03, 0.05, 0.05, -0.09), "#ff9d8c"), P(sph(0.045, -0.02, -0.01, 0.05, 0.8, 0.5, 0.9), "#ff8fa8")],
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
