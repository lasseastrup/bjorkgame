// The children of the headquarters. They are built like the hero, but they can sit wherever they like, and one of them
// goes on wheels.
import * as THREE from "three";
import { Hero, CAST, tuckedIn } from "./cast.js";
import { reach } from "./people.js";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { makeHat, onHead } from "../content/hats.js";
import { Cape } from "../game/cape.js";
import { damp, lerp } from "../core/math.js";
import { KIDS } from "../content/catchers.js";

const V = THREE.Vector3,
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  ONE = new V(1, 1, 1),
  p = new V(),
  R = 0.27, // the big wheels
  AXLE = [0.236, R, -0.02];

/** How a child sits: what every joint does, added to nothing. dangle: on a chair with legs that swing. */
const SIT = { leg: -1.46, out: 0.13, shin: 1.18, foot: 0.12, sink: 0.262 };

export class Kid extends Hero {
  constructor(data, look, opts = {}) {
    super(data, look, opts);
    this.sits = 0; // 1 = on a seat whose top is at pos.y + raise
    this.sat = 0;
    this.swing = 0;
    if (look.other) this.puppet.u.uShoesR.value.set(look.other);
  }
  setLook(look) {
    super.setLook(look);
    if (look.other) this.puppet.u.uShoesR.value.set(look.other);
  }
  dress(dt) {
    const j = this.j,
      s = (this.sat = damp(this.sat, this.sits, 9, dt));
    if (s > 0.002) {
      const t = this.t,
        idle = this.swing * (0.5 + 0.5 * Math.sin(t * 0.31 + this.size * 40)); // sometimes the feet kick a little
      for (const [k, sg, q] of [["L", 1, 0], ["R", -1, 2.2]]) {
        const leg = j[`leg${k}`].rotation,
          shin = j[`shin${k}`].rotation,
          foot = j[`foot${k}`].rotation,
          w = Math.sin(t * 5.2 + q) * 0.34 * idle;
        leg.set(lerp(leg.x, SIT.leg, s), lerp(leg.y, 0, s), lerp(leg.z, sg * SIT.out, s));
        shin.set(lerp(shin.x, SIT.shin + w, s), lerp(shin.y, 0, s), lerp(shin.z, 0, s));
        foot.set(lerp(foot.x, SIT.foot - w * 0.3, s), lerp(foot.y, 0, s), lerp(foot.z, 0, s));
      }
      j.hips.position.y = lerp(j.hips.position.y, j.hips.userData.rest.y - SIT.sink + (j.hips.position.y - j.hips.userData.rest.y) * 0.25, s);
      j.hips.rotation.set(lerp(j.hips.rotation.x, 0, s), j.hips.rotation.y * (1 - s), j.hips.rotation.z * (1 - s));
      this.sunk = SIT.sink * s;
    }
    // Hands on the rims: a push, and then they come back over the top
    const w = this.wheels;
    if (w && w.push > 0.02) {
      const a = w.roll * 0.5;
      for (const [k, sg] of [["L", 1], ["R", -1]]) {
        const c = Math.sin(a),
          h = 0.5 + 0.5 * Math.cos(a);
        reach(this, k, p.set(sg * 0.262, 0.345 + SIT.sink - 0.02 + 0.075 * h * h, 0.02 + c * 0.13), w.push, { pole: [sg, -0.2, -1] });
      }
    }
    if (this.shoutNow > 0.02) reach(this, "R", p.set(-0.035, 0.668, 0.262), this.shoutNow, { pole: [-1, -0.7, 0.1] });
    super.dress(dt);
    // The coat lies over the knees
    if (s > 0.002) (j.hem.scale.z += 0.34 * s), (j.hem.scale.x += 0.06 * s);
  }
  get headHeight() {
    return this.tall - (this.sunk ?? 0) + this.raise / (this.size || 1);
  }
  set headHeight(v) {
    this.tall = v;
  }
}

CAST.kid = { file: "hero", make: (d, o) => new Kid(tuckedIn(d), o.look, o) };

// --- What they carry -------------------------------------------------------------------------------------------------------
const cyl = (a, b, h, c, n = 10) => paintGeo(new THREE.CylinderGeometry(a, b, h, n), c),
  ball = (r, c, sx = 1, sy = 1, sz = 1) => paintGeo(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz), c),
  box = (w, h, d, c, r = 0.012) => paintGeo(new RoundBox(w, h, d, r), c),
  ring = (r, t, c, n = 28, k = 7) => paintGeo(new THREE.TorusGeometry(r, t, k, n), c),
  pipe = (pts, r, c, n = 12, k = 7) => paintGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new V(...q))), n, r, k), c);
/** A box with soft edges, out of a sphere that has been pulled apart. */
class RoundBox extends THREE.SphereGeometry {
  constructor(w, h, d, r) {
    super(1, 16, 12);
    const P = this.attributes.position,
      k = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let i = 0; i < P.count; i++) {
      const q = [P.getX(i), P.getY(i), P.getZ(i)];
      P.setXYZ(i, ...q.map((v, a) => (Math.abs(v) < 0.02 ? 0 : Math.sign(v)) * k[a] + v * r));
    }
    this.computeVertexNormals();
  }
}
const IRON = "#ff8f3a",
  RUBBER = "#3b3a46",
  STEEL = "#e9e4da";
const MAKE = {
  /** One big wheel for mud and mountains, its axle along x. */
  wheel: () => {
    const q = [ring(R - 0.028, 0.03, RUBBER, 40, 8), ring(R - 0.062, 0.011, "#ffd23f", 34, 6), cyl(0.034, 0.034, 0.07, "#ffd23f", 14).rotateX(Math.PI / 2), ring(R - 0.075, 0.007, STEEL, 30, 5).translate(0, 0, 0.036)];
    for (let i = 0; i < 20; i++) q.push(box(0.022, 0.034, 0.066, "#2c2b35", 0.006).translate(0, R - 0.004, 0).rotateZ((i / 20) * Math.PI * 2));
    for (let i = 0; i < 8; i++) q.push(cyl(0.0045, 0.0045, R - 0.07, STEEL, 5).translate(0, (R - 0.06) / 2, 0).rotateZ((i / 8) * Math.PI * 2));
    return q.map((g) => g.rotateY(Math.PI / 2));
  },
  chair: () => {
    const q = [
      box(0.36, 0.045, 0.34, "#1f7f86", 0.02).translate(0, 0.268, 0.01),
      box(0.35, 0.33, 0.04, "#1f7f86", 0.018).rotateX(-0.14).translate(0, 0.45, -0.185),
      cyl(0.016, 0.016, 0.47, IRON, 8).rotateZ(Math.PI / 2).translate(0, R, AXLE[2]),
    ];
    for (const s of [1, -1]) {
      q.push(pipe([[s * 0.17, 0.66, -0.29], [s * 0.17, 0.63, -0.225], [s * 0.17, 0.3, -0.165], [s * 0.172, 0.25, 0.02], [s * 0.165, 0.25, 0.19], [s * 0.14, 0.2, 0.245], [s * 0.1, 0.115, 0.25]], 0.0145, IRON, 26));
      q.push(cyl(0.02, 0.02, 0.09, RUBBER, 8).rotateX(1.25).translate(s * 0.17, 0.665, -0.33));
      q.push(pipe([[s * 0.18, 0.44, -0.18], [s * 0.185, 0.44, 0.0], [s * 0.18, 0.41, 0.1], [s * 0.172, 0.26, 0.12]], 0.012, IRON, 14));
      q.push(box(0.045, 0.026, 0.2, RUBBER, 0.012).translate(s * 0.185, 0.455, -0.06));
      q.push(ring(0.055, 0.022, RUBBER, 18, 7).rotateY(Math.PI / 2).translate(s * 0.145, 0.077, 0.2), cyl(0.02, 0.02, 0.05, "#ffd23f", 8).rotateZ(Math.PI / 2).translate(s * 0.145, 0.077, 0.2), pipe([[s * 0.145, 0.08, 0.2], [s * 0.15, 0.15, 0.185], [s * 0.16, 0.24, 0.16]], 0.011, IRON, 8));
      q.push(box(0.1, 0.016, 0.13, STEEL, 0.007).rotateX(0.1).translate(s * 0.082, 0.108, 0.235));
    }
    // A muffin on the back, a lamp in front, and a flag one can see over the tall grass
    q.push(cyl(0.05, 0.038, 0.06, "#d8433f", 12).translate(0, 0.43, -0.222), ball(0.066, "#f59ac0", 1, 0.72, 0.8).translate(0, 0.485, -0.214), ball(0.018, "#e0202c").translate(0, 0.54, -0.22));
    q.push(cyl(0.03, 0.022, 0.05, "#ffd23f", 12).rotateX(-Math.PI / 2 - 0.1).translate(0.13, 0.215, 0.27), ball(0.024, "#fff6c8", 1, 1, 0.5).translate(0.13, 0.215, 0.297));
    q.push(cyl(0.005, 0.007, 0.86, STEEL, 6).translate(-0.19, 0.95, -0.27));
    return q;
  },
  flag: () => {
    const g = new THREE.BufferGeometry(),
      n = 8,
      v = [],
      f = [];
    for (let i = 0; i <= n; i++) for (const s of [1, -1]) v.push(0, s * 0.075 * (1 - i / n), -(i / n) * 0.27);
    for (let i = 0; i < n; i++) f.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(f);
    g.computeVertexNormals();
    return [paintGeo(g, "#ff5fa0")];
  },
  horn: () => [cyl(0.018, 0.03, 0.07, "#ffffff", 14).translate(0, -0.03, 0), cyl(0.03, 0.082, 0.13, "#ff8f3a", 18).translate(0, -0.13, 0), ring(0.082, 0.009, "#ffffff", 22, 6).rotateX(Math.PI / 2).translate(0, -0.195, 0), box(0.022, 0.05, 0.03, "#ffffff", 0.008).translate(0, -0.075, -0.045), cyl(0.014, 0.02, 0.012, "#ffffff", 14).translate(0, 0.01, 0)].map((g) => g.rotateX(-Math.PI / 2)),
  net: () => {
    const q = [cyl(0.012, 0.014, 0.84, "#b67f4a", 8), ring(0.125, 0.009, "#d9a25c", 26, 6).translate(0, 0.54, 0)];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2,
        at = (k, d) => [Math.cos(a) * 0.125 * k, 0.54 + Math.sin(a) * 0.125 * k - d * 0.35, -d];
      q.push(pipe([at(1, 0), at(0.94, 0.1), at(0.72, 0.19), at(0.12, 0.28)], 0.0036, "#fff6e4", 6, 3));
    }
    for (const [k, d] of [[0.97, 0.05], [0.9, 0.12], [0.72, 0.19], [0.42, 0.25]]) q.push(paintGeo(new THREE.TorusGeometry(0.125 * k, 0.0036, 3, 18), "#fff6e4").translate(0, 0.54 - d * 0.35, -d));
    return q;
  },
  sack: () => [
    box(0.26, 0.27, 0.14, "#c5743f", 0.045), box(0.17, 0.12, 0.05, "#d98a50", 0.02).translate(0, -0.055, -0.085), box(0.27, 0.07, 0.17, "#a85a30", 0.03).translate(0, 0.115, -0.004), box(0.022, 0.09, 0.012, "#ffd23f", 0.005).translate(0, 0.055, -0.092),
    pipe([[0.095, 0.12, 0.06], [0.1, 0.1, 0.13], [0.105, 0, 0.2], [0.1, -0.09, 0.09]], 0.013, "#a85a30", 12), pipe([[-0.095, 0.12, 0.06], [-0.1, 0.1, 0.13], [-0.105, 0, 0.2], [-0.1, -0.09, 0.09]], 0.013, "#a85a30", 12),
    // Cake looks out at the top
    cyl(0.045, 0.034, 0.05, "#fff3df", 12).translate(0.05, 0.165, 0), ball(0.056, "#f59ac0", 1, 0.75, 1).translate(0.05, 0.2, 0), ball(0.015, "#e0202c").translate(0.05, 0.246, 0), cyl(0.04, 0.03, 0.045, "#8fd3e8", 12).translate(-0.055, 0.155, 0.005), ball(0.05, "#7a4a2a", 1, 0.7, 1).translate(-0.055, 0.185, 0.005),
  ],
  lantern: () => [
    cyl(0.052, 0.058, 0.018, "#c9973a", 14).translate(0, -0.2, 0), cyl(0.02, 0.055, 0.035, "#c9973a", 14).translate(0, -0.055, 0), paintGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 12).translate(0, -0.13, 0), "#ffd98a", 1), ring(0.032, 0.0045, "#c9973a", 16, 5).translate(0, -0.015, 0),
    ...[0, 1, 2, 3].map((i) => cyl(0.004, 0.004, 0.13, "#c9973a", 5).translate(Math.cos((i * Math.PI) / 2) * 0.046, -0.13, Math.sin((i * Math.PI) / 2) * 0.046)),
  ],
};
const geos = {};
let toy, both;
/** One of the things the monster catchers carry, by its name. */
export function mesh(k) {
  const g = (geos[k] ??= mergeToys(MAKE[k]())),
    m = new THREE.Mesh(g, k === "flag" || k === "net" ? (both ??= toyMaterial({ side: THREE.DoubleSide })) : (toy ??= toyMaterial())),
    s = new THREE.Mesh(g, m.material);
  m.renderOrder = 30;
  s.layers.set(2);
  s.castShadow = true;
  s.raycast = () => {};
  m.add(s);
  m.matrixAutoUpdate = m.frustumCulled = s.frustumCulled = false;
  s.matrixAutoUpdate = false;
  return m;
}
const place = (m, from, x, y, z, rx = 0, ry = 0, rz = 0) => {
  M.compose(p.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE);
  m.matrix.multiplyMatrices(from, M);
  m.matrixWorldNeedsUpdate = true;
};

/** Everything that belongs to one child, and follows it. */
export class Gear {
  constructor(g, actor, id) {
    const k = KIDS[id];
    Object.assign(this, { g, actor, id, parts: {}, t: Math.random() * 9 });
    for (const n of k.gear) {
      if (n === "wheels") {
        for (const q of ["chair", "flag"]) this.parts[q] = mesh(q);
        this.parts.L = mesh("wheel");
        this.parts.R = mesh("wheel");
        actor.wheels = { roll: 0, push: 0, L: 0, R: 0 };
        actor.sits = actor.sat = 1;
        actor.raise = 0.285;
      } else this.parts[n] = mesh(n);
    }
    if (k.hat) this.parts.hat = makeHat(k.hat);
    if (this.parts.hat) this.parts.hat.matrixAutoUpdate = false;
    for (const n in this.parts) g.root.add(this.parts[n]);
    if (k.cape && ["high", "ultra"].includes(g.engine.tier)) this.cape = new Cape(g, actor, "fanger", { held: () => this.parts.chair });
    this.last = null;
    this.up = 0; // the megaphone or the lantern: 1 = held up
    g.props.add(this);
  }
  remove() {
    this.g.props.delete(this);
    for (const n in this.parts) this.g.root.remove(this.parts[n]);
    this.cape?.remove();
  }
  update(dt) {
    const { actor: a, parts: P } = this,
      j = a.j,
      on = a.shown && !(a.hide > 0.5);
    for (const n in P) P[n].visible = on;
    if (this.cape) (this.cape.away = !on), this.cape.update(dt);
    if (!on) return void (this.last = null);
    this.t += dt;
    if (P.hat) P.hat.matrix.multiplyMatrices(j.head.matrixWorld, onHead), (P.hat.matrixWorldNeedsUpdate = true);
    if (P.sack) place(P.sack, j.chest.matrixWorld, 0, -0.045, -0.2, 0.06);
    if (P.net) place(P.net, j.chest.matrixWorld, 0.03, 0.12, -0.17, 0.05, 0.1, -0.62);
    if (P.lantern) place(P.lantern, j.handR.matrixWorld, -0.012, -0.02, 0.03, -j.armR.rotation.x - j.foreR.rotation.x + 0.1 * Math.sin(this.t * 2.1), 0, 0);
    if (P.horn) {
      const u = (this.up = damp(this.up, a.playing?.("shout") || a.shouting ? 1 : 0, 10, dt));
      if (u > 0.5) place(P.horn, j.head.matrixWorld, 0, 0.055, 0.29, 0.05);
      a.shoutNow = u;
    }
    if (P.chair) this.roll(dt);
    if (P.horn && this.up <= 0.5) place(P.horn, this.base ?? j.hips.matrixWorld, -0.235, 0.47, 0.1, 0.25, -0.15, 0);
  }
  /** The wheels turn as far as the way is long, each on its own side of the curve. */
  roll(dt) {
    const { actor: a, parts: P } = this,
      w = a.wheels,
      m = a.root.matrixWorld,
      k = a.size,
      s = Math.sin(a.yaw),
      c = Math.cos(a.yaw);
    if (this.last && dt) {
      const d = (a.pos.x - this.last.x) * s + (a.pos.z - this.last.z) * c,
        turn = Math.atan2(Math.sin(a.yaw - this.last.yaw), Math.cos(a.yaw - this.last.yaw));
      if (Math.abs(d) < 2) {
        w.L += (d - turn * AXLE[0] * k) / (R * k);
        w.R += (d + turn * AXLE[0] * k) / (R * k);
        w.roll += d / (R * k);
        w.push = damp(w.push, Math.abs(d) / dt > 0.35 && !a.busy ? 1 : 0, 8, dt);
      }
    }
    this.last = { x: a.pos.x, z: a.pos.z, yaw: a.yaw };
    // The chair stands on the ground, however high its passenger sits
    this.base ??= new THREE.Matrix4();
    M.makeTranslation(0, -a.raise / k, 0);
    this.base.multiplyMatrices(m, M);
    place(P.chair, this.base, 0, 0, 0);
    place(P.L, this.base, AXLE[0], AXLE[1], AXLE[2], w.L);
    place(P.R, this.base, -AXLE[0], AXLE[1], AXLE[2], w.R);
    place(P.flag, this.base, -0.19, 1.3, -0.272, 0, 0.22 * Math.sin(this.t * 3.1) + 0.12 * Math.sin(this.t * 7.7), 0.1 * Math.sin(this.t * 2.3));
  }
}
