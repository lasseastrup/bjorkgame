// A long strip of paper that comes out of a machine and goes wherever it has been told to go.
import * as THREE from "three";
import { sheetMaterial, printed, SHAPE } from "../render/sheet.js";
import { clamp, smooth } from "../core/math.js";
import { PAINT } from "../content/pranks.js";

let roll = null;
/** Number one million and seven, number one million and eight … */
const tickets = () =>
  (roll ??= printed(1024, (c, s) => {
    const n = 8,
      h = s / n;
    c.fillStyle = "#fbf7ea";
    c.fillRect(0, 0, s, s);
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      c.save();
      c.translate(s / 2, (i + 0.5) * h);
      c.scale(1, h / 700); // a ticket is not as high as it is wide
      c.fillStyle = PAINT[i % PAINT.length];
      c.fillRect(-s / 2 + 30, -300, s - 60, 130);
      c.fillStyle = "#3a3f49";
      c.font = "800 230px Grandstander, Andika, sans-serif";
      c.fillText(`1.000.0${String(7 + i).padStart(2, "0")}`, 0, 70, s - 100);
      for (const x of [-300, -100, 100, 300]) SHAPE.star(c, x, 262, 46), c.fill();
      c.restore();
      c.fillStyle = "#c9c3b2";
      for (let k = 0; k < 24; k++) c.fillRect((k + 0.25) * (s / 24), i * h - 2, s / 48, 4);
    }
  }));

export class Strip {
  /** `way`: [x, y, z, and the direction in which it is wide]; `at` puts a point into the world. `ticket`: how long one of them is. */
  constructor(scene, at, way, { step = 0.045, wide = 0.18, ticket = 0.24 } = {}) {
    const P = way.map((q) => at(q[0], q[1], q[2])),
      W = way.map((q) => new THREE.Vector3(q[3], q[4], q[5]).normalize()),
      c = new THREE.CatmullRomCurve3(P, false, "centripetal"),
      L = (this.length = c.getLength()),
      n = (this.n = Math.ceil(L / step)),
      pos = new Float32Array((n + 1) * 6),
      nor = new Float32Array((n + 1) * 6),
      uv = new Float32Array((n + 1) * 4),
      idx = [],
      w = new THREE.Vector3(),
      t = new THREE.Vector3(),
      m = new THREE.Vector3();
    c.arcLengthDivisions = n * 2;
    c.updateArcLengths();
    this.points = [];
    for (let i = 0; i <= n; i++) {
      const u = c.getUtoTmapping(i / n),
        q = c.getPoint(u),
        x = u * (P.length - 1),
        j = Math.min(P.length - 2, Math.floor(x));
      c.getTangent(u, t);
      w.lerpVectors(W[j], W[j + 1], smooth(0, 1, x - j));
      w.addScaledVector(t, -w.dot(t)).normalize();
      m.crossVectors(w, t).normalize();
      for (const s of [0, 1]) {
        const k = (i * 2 + s) * 3,
          e = (s - 0.5) * wide;
        pos.set([q.x + w.x * e, q.y + w.y * e, q.z + w.z * e], k);
        nor.set([m.x, m.y, m.z], k);
        uv.set([1 - s, (-i / n) * (L / (ticket * 8))], (i * 2 + s) * 2);
      }
      this.points.push(q);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array((n + 1) * 2), 1));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, sheetMaterial({ print: tickets(), back: "#f3efe2", through: 0.1, trans: 0.4 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 32;
    scene.add(this.mesh);
    this.grow(0);
  }
  /** So much of it has come out, 0..1. */
  grow(k) {
    this.k = clamp(k);
    this.mesh.visible = this.k > 0.002;
    this.mesh.geometry.setDrawRange(0, Math.round(this.k * this.n) * 6);
  }
  get tip() {
    return this.points[Math.round(this.k * this.n)];
  }
}
