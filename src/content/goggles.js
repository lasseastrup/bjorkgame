// "Briller på!" is what everybody in Denmark says before the fireworks. These goggles are tailored: the cups go round the
// eyes of whoever wears them, one, two or a dragon's, and the strap is pulled tight round their own head.
import * as THREE from "three";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { Glass } from "../actors/glass.js";
import { clamp, ease } from "../core/math.js";
import { flip, skin, sweep } from "./hats.js";

const V = THREE.Vector3,
  TAU = Math.PI * 2,
  Z = new V(0, 0, 1);
const COLOURS = { hero: "#ff8a2a", muffin: "#35c4e8", mos: "#ffd23c", sol: "#4a7fe0", prut: "#58b85c", boble: "#ff9d3c", graa: "#f58fb8", fnug: "#ff5a4a", horn: "#ffc52e", nisse: "#ffd23c" };

/** Every point of the head, as it was sculpted. `own` = it does not move by itself, as an ear or a monocle does. */
function headPoints(pup, joint) {
  const d = pup.data,
    names = d.joints.map((j) => j[0]),
    on = new Set([joint]),
    P = d.geometry.attributes.position.array,
    B = d.geometry.attributes.aBone.array,
    I = d.geometry.index.array,
    seen = new Set(),
    out = [];
  for (const [name, parent] of d.joints) if (on.has(parent)) on.add(name);
  for (const k in pup.meshes) {
    const [from, n] = d.groups[k];
    for (let i = from; i < from + n; i++) {
      const v = I[i];
      if (seen.has(v) || !on.has(names[B[v * 4]])) continue;
      seen.add(v);
      const q = new V(d.lo[0] + (P[v * 4] / 65535) * d.scale, d.lo[1] + (P[v * 4 + 1] / 65535) * d.scale, d.lo[2] + (P[v * 4 + 2] / 65535) * d.scale);
      q.own = names[B[v * 4]] === joint;
      out.push(q);
    }
  }
  return out;
}
/** Where the eyes are: sculpted ones are listed in the model, drawn ones in the layout of the face. */
function eyesOf(pup) {
  const d = pup.data,
    f = pup.faceDef,
    rad = Math.PI / 180;
  if (d.eyes.length) {
    const j = d.eyes[0].joint,
      joint = /^eye/.test(j) ? d.joints.find((k) => k[0] === j)[1] : j;
    return { joint, points: headPoints(pup, joint), eyes: d.eyes.map((e) => ({ p: new V(...e.pos), r: e.r * Math.max(...(e.squash ?? [1])) * 1.04, yaw: (e.aim?.[0] ?? 0) * rad * 1.3, pitch: (e.aim?.[1] ?? 0) * rad })) };
  }
  const points = headPoints(pup, "head"),
    r = Math.max(f.eyeW, f.eyeH) * f.scale * 1.2;
  const eyes = [1, -1].map((s) => {
    const x = s * f.eyeGap * f.scale,
      z = points.reduce((m, q) => (Math.hypot(q.x - x, q.y - f.y) < r * 0.7 ? Math.max(m, q.z) : m), 0);
    return { p: new V(x, f.y, z), r, yaw: s * 0.2, pitch: 0 };
  });
  return { joint: "head", points, eyes, drawn: true };
}
/** How far out a cup has to sit, in radii, so that nearly all of its edge is free of cheeks, nose and fur. */
function fit({ p, r }, n, points, fur, drawn) {
  const a = new V().crossVectors(new V(0, 1, 0), n).normalize(),
    b = new V().crossVectors(n, a),
    d = new V(),
    high = Array(16).fill(0);
  for (const q of points) {
    if (!q.own) continue;
    d.copy(q).sub(p);
    const x = d.dot(a) / r,
      y = d.dot(b) / r,
      z = d.dot(n) / r,
      far = Math.hypot(x, y);
    if (far < 0.95 || far > 1.4 || z < -1.5) continue;
    const k = Math.round((Math.atan2(y, x) / TAU) * 16 + 16) % 16;
    high[k] = Math.max(high[k], z);
  }
  return clamp(high.sort((u, v) => u - v)[12] + (0.6 * fur) / r + 0.05, drawn ? 0.3 : 0.55, 1.35);
}
/** The outline of a set of points in the plane, as a rubber band would lie round them. */
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    half = (l) => {
      const o = [];
      for (const q of l) {
        while (o.length > 1 && turn(o.at(-2), o.at(-1), q) <= 0) o.pop();
        o.push(q);
      }
      return o.slice(0, -1);
    };
  return [...half(p), ...half(p.reverse())];
}
/** How far it is from `c` to the rubber band in the direction `a` (0 = straight ahead). */
function reach(H, c, a) {
  const dx = Math.sin(a),
    dz = Math.cos(a);
  let best = 0;
  H.forEach((p, i) => {
    const q = H[(i + 1) % H.length],
      ex = q[0] - p[0],
      ez = q[1] - p[1],
      det = ex * dz - ez * dx;
    if (Math.abs(det) < 1e-9) return;
    const px = p[0] - c[0],
      pz = p[1] - c[1],
      t = (ex * pz - ez * px) / det,
      u = (dx * pz - dz * px) / det;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
  });
  return best;
}

/** Cups, bridge and strap for one head. */
export function tailor(pup, colour) {
  const { joint, points, eyes, drawn } = eyesOf(pup),
    hair = pup.data.fur ?? 0,
    parts = [],
    lenses = [],
    dark = "#453f63",
    r = eyes[0].r,
    side = [];
  const profile = (d) => [[1.06, -d], [1.2, -0.42], [1.27, -0.06], [1.25, 0.08], [1.17, 0.16], [1.07, 0.14], [1.0, 0.04], [0.99, -0.12], [1.0, -d]].map((q) => new THREE.Vector2(...q)); // prettier-ignore
  for (const e of eyes) {
    const n = new V(Math.sin(e.yaw) * Math.cos(e.pitch), Math.sin(e.pitch), Math.cos(e.yaw) * Math.cos(e.pitch)),
      out = fit(e, n, points, hair, drawn),
      at = e.p.clone().addScaledVector(n, out * e.r),
      cup = new THREE.LatheGeometry(profile(0.5 + out * 0.8), 44).rotateX(Math.PI / 2).scale(e.r, e.r, e.r);
    cup.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, n)).translate(at.x, at.y, at.z);
    parts.push(paintGeo(cup, colour));
    lenses.push([at.x, at.y, at.z, e.r * 1.02, (e.yaw * 180) / Math.PI, (-e.pitch * 180) / Math.PI, drawn ? 0.42 : Math.max(0.42, (1.09 - out) / 0.186)]); // an eyeball needs room behind the glass
    e.at = at;
    e.n = n;
  }
  const L = eyes.reduce((a, b) => (b.p.x > a.p.x ? b : a)),
    R = eyes.reduce((a, b) => (b.p.x < a.p.x ? b : a));
  if (L !== R) {
    // Over the bridge of the nose
    const a = L.at.clone().add(new V(-L.r * 1.05, 0.12 * r, 0)),
      b = R.at.clone().add(new V(R.r * 1.05, 0.12 * r, 0)),
      m = a.clone().lerp(b, 0.5);
    m.y += r * 0.1;
    m.z = points.reduce((z, q) => (q.own && Math.hypot(q.x - m.x, q.y - m.y) < r * 0.4 ? Math.max(z, q.z + r * 0.12 + hair * 0.5) : z), Math.max(a.z, b.z) + r * 0.22);
    parts.push(paintGeo(sweep([[a.x, a.y, a.z, r * 0.17], [m.x, m.y, m.z, r * 0.15], [b.x, b.y, b.z, r * 0.17]], { seg: 10, steps: 14 }), colour));
  }
  // Round the back of the head
  for (const [e, s] of [[L, 1], [R, -1]]) side.push(new V(Math.cos(e.yaw), 0, -Math.sin(e.yaw)).multiplyScalar(s * e.r * 1.2).add(e.at).addScaledVector(e.n, -0.2 * e.r)); // prettier-ignore
  const y = (L.at.y + R.at.y) / 2,
    ring = points.filter((q) => Math.abs(q.y - y) < r * 0.5).map((q) => [q.x, q.z]);
  for (const q of side) ring.push([q.x, q.z]);
  const H = hull(ring),
    zs = H.map((q) => q[1]),
    c = [0, (Math.min(...zs) + Math.max(...zs)) / 2],
    from = side.map((q) => Math.atan2(q.x - c[0], q.z - c[1])),
    a0 = from[0],
    a1 = from[1] + TAU,
    fur = Math.min(r * 0.4, hair * 0.75),
    w = r * 0.36,
    th = r * 0.09;
  parts.push(
    paintGeo(
      flip(
        skin(54, 12, (u, k) => {
          const a = a0 + (a1 - a0) * u,
            q = k * TAU,
            far = reach(H, c, a) + th * 0.6 + fur * Math.sin(Math.PI * u) ** 0.5 + th * Math.cos(q),
            v = Math.sin(q);
          return [c[0] + Math.sin(a) * far, y + r * 0.22 * Math.sin(Math.PI * u) + w * Math.sign(v) * Math.abs(v) ** 0.5, c[1] + Math.cos(a) * far];
        }),
      ),
      dark,
    ),
  );
  const g = mergeToys(parts),
    b = pup.j[joint].userData.bind;
  return { joint, geometry: g.translate(-b.x, -b.y, -b.z), lenses, size: r, middle: new V(0, y - b.y, L.at.z - b.z) };
}

let mat = null;
const plastic = () => {
  const m = toyMaterial({ side: THREE.DoubleSide });
  m.uniforms.uBright.value = 0.17; // they are meant to be seen in the dark
  return m;
};
const M = new THREE.Matrix4(),
  S = new THREE.Matrix4();
export class Goggles {
  /** For a Puppet. They fall from above and land with a snap; `then` is called as they do. */
  constructor(pup, colour = COLOURS[pup.name] ?? "#ff8a2a", then = null) {
    const o = (pup.data.goggles ??= {}),
      key = Object.keys(pup.meshes).join(),
      m = (o[key] ??= tailor(pup, colour));
    Object.assign(this, { pup, m, then, t: 0 });
    this.joint = pup.j[m.joint];
    this.mesh = new THREE.Mesh(m.geometry, (mat ??= plastic()));
    this.mesh.renderOrder = 33;
    const shade = new THREE.Mesh(m.geometry, mat);
    shade.layers.set(2);
    shade.castShadow = true;
    this.mesh.add(shade);
    for (const k of [this.mesh, shade]) k.frustumCulled = k.matrixAutoUpdate = false;
    pup.group.add(this.mesh);
    this.glass = new Glass(pup, m.joint, m.lenses);
    for (const i of this.glass.items) i.mesh.visible = false;
    pup.worn.add(this);
    this.follow(0);
  }
  follow(dt) {
    const t = (this.t += dt),
      on = clamp(t / 0.24),
      up = 1 - ease.in(on),
      squash = on < 1 ? 0 : Math.exp(-9 * (t - 0.24)) * Math.cos(34 * (t - 0.24)) * 0.16,
      m = this.m.middle,
      s = 1 + 0.35 * up;
    this.mesh.matrix
      .copy(this.joint.matrixWorld)
      .multiply(M.makeTranslation(m.x, m.y + up * this.m.size * 7, m.z + up * this.m.size * 2))
      .multiply(S.makeScale(s * (1 + squash), s * (1 - squash), s))
      .multiply(M.makeTranslation(-m.x, -m.y, -m.z));
    this.mesh.matrixWorldNeedsUpdate = true;
    if (on >= 1) {
      if (this.then) this.then(), (this.then = null);
      for (const i of this.glass.items) i.mesh.visible = true;
      this.glass.update(0.35);
    }
  }
  /** A firework, seen from the outside of the glass. */
  burst(colour) {
    this.glass.burst(colour);
  }
  removeFromParent() {
    this.pup.worn.delete(this);
    this.mesh.removeFromParent();
    this.glass.remove();
  }
}
