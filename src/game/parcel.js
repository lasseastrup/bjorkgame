// A present that can really be opened: a bow to pull, paper that comes off in long strips, a box with a lid, tissue paper,
// and something in it. Everything is made here from thin air, so that it can have any size and any paper.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sheetMaterial, printed, SHAPE } from "../render/sheet.js";
import { toyMaterial, paintGeo, mergeToys } from "./brush.js";
import { clamp, lerp, smooth, rng, ease, TAU } from "../core/math.js";

const V = THREE.Vector3,
  W = 0.4, // the wrapped box, in metres
  H = 0.3,
  LANES = 4, // the paper comes off in so many pulls
  UP = new V(0, 1, 0),
  a = new V(),
  b = new V(),
  c = new V(),
  q = new V();

/** Papers: the ground, what is printed on it, the ribbon, and the lid of the box below. */
export const WRAP = {
  red: { paper: "#e2453c", print: "star", ink: "#ffd766", ribbon: "#fff3dc", lid: "#3f9d8f" },
  green: { paper: "#3f9d55", print: "flake", ink: "#f4fbe8", ribbon: "#ffe08a", lid: "#e2504a" },
  yellow: { paper: "#ffc22e", print: "star", ink: "#fff6d8", ribbon: "#e2453c", lid: "#4f97cf" },
  blue: { paper: "#3f86d6", print: "star", ink: "#ffe27a", ribbon: "#ffd23c", lid: "#e2453c" },
  purple: { paper: "#8f62d0", print: "dot", ink: "#ffb7e4", ribbon: "#8fe3e0", lid: "#ffc22e" },
  pink: { paper: "#ff9cc8", print: "heart", ink: "#ffffff", ribbon: "#e2453c", lid: "#fff0d8" },
  orange: { paper: "#ff9440", print: "paw", ink: "#fff0cf", ribbon: "#4aa85a", lid: "#8f62d0" },
  brown: { paper: "#c79a63", print: "post", ink: "#8d6337", ribbon: "#f3ead6", lid: "#4f97cf" },
};
const papers = {};
function paperOf(w) {
  return (papers[w.paper + w.print] ||= printed(256, (d, S) => {
    d.fillStyle = w.paper;
    d.fillRect(0, 0, S, S);
    const R = rng(5);
    d.globalAlpha = 0.06;
    for (let i = 0; i < 60; i++) (d.fillStyle = i % 2 ? "#ffffff" : "#000000"), d.fillRect(R() * S, R() * S, 3 + R() * 40, 1.4);
    d.globalAlpha = 1;
    d.fillStyle = d.strokeStyle = w.ink;
    d.lineCap = "round";
    d.lineWidth = 6;
    const put = (x, y, r, t) => {
      if (w.print === "flake") SHAPE.flake(d, x, y, r * 1.25), d.stroke();
      else SHAPE[w.print](d, x, y, r, t), d.fill();
    };
    if (w.print === "post") {
      // Brown paper has a few lighter threads, and that is all
      d.globalAlpha = 0.25;
      for (let i = 0; i < 40; i++) d.fillRect(R() * S, R() * S, 2, 8 + R() * 30);
      d.globalAlpha = 1;
      return;
    }
    for (const [x, y, r, t] of [[64, 64, 27, 0.2], [192, 192, 27, -0.25]]) put(x, y, r, t);
    for (const [x, y] of [[192, 64], [64, 192]]) w.print === "dot" ? (SHAPE.dot(d, x, y, 14), d.fill()) : put(x, y, 13, 0.6);
    for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) SHAPE.dot(d, x, y, 6), d.fill();
  }));
}
const plains = {};
const plain = (hex) => (plains[hex] ||= printed(8, (d, S) => ((d.fillStyle = hex), d.fillRect(0, 0, S, S))));
const mats = {};
const sheet = (key, o) => (mats[key] ||= sheetMaterial(o()));
const wrapMat = (w) => sheet(w.paper + w.print, () => ({ print: paperOf(w), back: "#fdf8ec", tile: 4.4, gloss: w.print === "post" ? 0.05 : 0.42 }));
const silkMat = (hex) => sheet(`silk${hex}`, () => ({ print: plain(hex), back: hex, through: 0, gloss: 0.5, trans: 0.1 }));
let toy = null;
const toyMat = () => (toy ||= toyMaterial({ side: THREE.DoubleSide }));

/** One mesh with its shadow (which lives on a layer of its own). */
function mesh(geo, mat, parent) {
  const m = new THREE.Mesh(geo, mat),
    s = new THREE.Mesh(geo, mat);
  m.renderOrder = 30;
  s.layers.set(2);
  s.castShadow = true;
  s.raycast = () => {};
  s.frustumCulled = m.frustumCulled = false;
  m.add(s);
  parent?.add(m);
  return m;
}

/**
 * Something thin that lies along a line over the box: a strip of paper, or half a ribbon. `path(s)` says where it lies (p),
 * which way it goes (t) and which way it faces (n); `across` is its width, from `left(row)` to `right(row)`.
 */
class Strip {
  constructor({ path, len, across, left, right, mat, rows = 40, cols = [0, 0.05, 0.3, 0.5, 0.7, 0.95, 1], r = 0.034, lift = 0, uv = 1 }) {
    Object.assign(this, { path, len, across, r, lift, rows, cols, f: 0, off: 0 });
    const n = cols.length * (rows + 1);
    this.pos = new Float32Array(n * 3);
    this.torn = new Float32Array(n);
    const u = new Float32Array(n * 2),
      idx = [],
      C = cols.length,
      p = path(len * 0.1),
      flip = a.crossVectors(across, p.t).dot(p.n) < 0;
    this.x = Array.from({ length: rows + 1 }, (_, j) => cols.map((k) => lerp(left(j), right(j), k)));
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < C; i++) {
        u.set([this.x[j][i] * uv, (j / rows) * len * uv], (j * C + i) * 2);
        if (j < rows && i < C - 1) {
          const k = j * C + i;
          flip ? idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1) : idx.push(k, k + 1, k + C, k + 1, k + C + 1, k + C);
        }
      }
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(u, 2));
    g.setAttribute("aTorn", new THREE.BufferAttribute(this.torn, 1));
    g.setIndex(idx);
    this.mesh = mesh(g, mat);
    this.lay();
  }
  /** Which of its long edges are torn: they turn white. */
  tear(l, r) {
    const C = this.cols.length;
    for (let j = 0; j <= this.rows; j++) {
      if (l) this.torn[j * C] = this.torn[j * C + 1] = 1;
      if (r) this.torn[j * C + C - 1] = this.torn[j * C + C - 2] = 1;
    }
    this.geo.attributes.aTorn.needsUpdate = true;
  }
  row(j, p, n, wave = 0) {
    const C = this.cols.length,
      X = this.x[j];
    for (let i = 0; i < C; i++) {
      const w = wave * Math.sin(X[i] * 46 + j * 0.55);
      this.pos[(j * C + i) * 3] = p.x + this.across.x * X[i] + n.x * w;
      this.pos[(j * C + i) * 3 + 1] = p.y + this.across.y * X[i] + n.y * w;
      this.pos[(j * C + i) * 3 + 2] = p.z + this.across.z * X[i] + n.z * w;
    }
  }
  done() {
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  /** As it lies on the box. */
  lay() {
    for (let j = 0; j <= this.rows; j++) {
      const o = this.path((j / this.rows) * this.len);
      this.row(j, a.copy(o.p).addScaledVector(o.n, this.lift), o.n);
    }
    this.done();
  }
  /** Pulled off up to `f` metres from its beginning: what is loose bends away from the box and rolls itself up. */
  peel(f) {
    this.f = f = clamp(f, 0, this.len);
    const step = this.len / this.rows,
      o = this.path(f);
    let phi = 0,
      last = f,
      gone = 0;
    const p = a.copy(o.p).addScaledVector(o.n, this.lift);
    for (let j = Math.min(this.rows, Math.ceil(f / step) - 1); j >= 0; j--) {
      const s = j * step,
        d = last - s;
      last = s;
      gone += d;
      const k = phi < 2.5 ? 1 / this.r : 1 / (0.13 + gone * 0.2);
      phi += d * k * 0.5;
      p.addScaledVector(o.t, -Math.cos(phi) * d).addScaledVector(o.n, Math.sin(phi) * d);
      phi += d * k * 0.5;
      b.copy(o.t).multiplyScalar(Math.sin(phi)).addScaledVector(o.n, Math.cos(phi));
      this.row(j, p, b, 0.004 * smooth(0.02, 0.2, gone));
      if (j === 0) (this.tip ??= new V()).copy(p);
    }
    if (f < step * 0.5) (this.tip ??= new V()).copy(p);
    for (let j = Math.ceil(f / step); j <= this.rows; j++) {
      const e = this.path(j * step);
      this.row(j, q.copy(e.p).addScaledVector(e.n, this.lift), e.n);
    }
    this.done();
  }
  /** Loose: it rolls up in the air and comes to rest on the grass at `to` (`turn`: which way it lies). */
  fly(to, turn, high, floor) {
    this.from = this.pos.slice();
    const dir = c.set(Math.sin(turn), 0, Math.cos(turn)).clone(),
      side = new V(Math.cos(turn), 0, -Math.sin(turn)),
      roll = new Float32Array(this.pos.length),
      rest = new Float32Array(this.pos.length),
      C = this.cols.length,
      mid = this.x[0].reduce((s, x) => s + x, 0) / C;
    const curl = (out, at, bend, lie) => {
      let phi = 0.5;
      const p = new V(-this.len * lie * 0.42, 0, 0);
      for (let j = 0; j <= this.rows; j++) {
        const s = j / this.rows,
          d = this.len / this.rows;
        phi += d * bend(s);
        p.x += Math.cos(phi) * d;
        p.y += Math.sin(phi) * d;
        for (let i = 0; i < C; i++) {
          const w = this.x[j][i] - mid,
            y = lie ? Math.max(0.006 + 0.004 * Math.sin(w * 60 + j), p.y * 0.7 + 0.03 * Math.sin(w * 22 + j * 0.3)) : p.y,
            x = at.x + dir.x * p.x + side.x * w,
            z = at.z + dir.z * p.x + side.z * w;
          out[(j * C + i) * 3] = x;
          out[(j * C + i) * 3 + 1] = at.y + y + (lie ? floor(x, z) : 0);
          out[(j * C + i) * 3 + 2] = z;
        }
      }
    };
    curl(roll, { x: to.x * 0.62, y: H + high, z: to.z * 0.62 }, () => 1 / 0.065, 0);
    curl(rest, { x: to.x, y: 0, z: to.z }, (s) => (s < 0.3 ? -3 : s < 0.62 ? 7 : -11) + 14 * smooth(0.8, 1, s), 1);
    Object.assign(this, { roll, rest, off: 1e-6 });
  }
  /** One step of the flight, k 0..1. */
  land(k) {
    const [A, B, D] = [this.from, this.roll, this.rest],
      x = (1 - k) * (1 - k),
      y = 2 * k * (1 - k),
      z = k * k;
    for (let i = 0; i < A.length; i++) this.pos[i] = A[i] * x + B[i] * y + D[i] * z;
    this.done();
  }
}

/** A band that follows a line: the loops and tails of the bow. */
function band(points, width, across, hex, parent) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new V(...p))),
    n = 22,
    pos = [],
    uv = [],
    idx = [],
    x = new V(...across);
  for (let j = 0; j <= n; j++) {
    const p = line.getPoint(j / n),
      w = typeof width === "function" ? width(j / n) : width;
    for (const s of [-0.5, 0.5]) pos.push(p.x + x.x * s * w, p.y + x.y * s * w, p.z + x.z * s * w), uv.push(s, j / n);
    if (j < n) idx.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aTorn", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(g, silkMat(hex), parent);
}

const P = (g, hex, k = 0) => paintGeo(g.index ? g.toNonIndexed() : g, hex, k);
const box = (w, h, d, x, y, z, r = 0.004) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z);
/** Darker towards the bottom: it is a deep box. */
function deep(g, hex, y0, y1, low = 0.42) {
  paintGeo(g, hex);
  const { position: p, aCol: k } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const f = lerp(low, 1, smooth(y0, y1, p.getY(i)));
    k.setXYZW(i, k.getX(i) * f, k.getY(i) * f, k.getZ(i) * f, 0);
  }
  return g;
}
const flatStar = (r, x, y, z, hex) => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * TAU + Math.PI / 2,
      k = i % 2 ? r * 0.46 : r;
    s[i ? "lineTo" : "moveTo"](Math.cos(t) * k, Math.sin(t) * k);
  }
  return P(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }).translate(x, y, z), hex);
};
const BOX = 0.186, // half of the box below the paper
  EDGE = 0.232; // how high it is without its lid
let boxGeo = null;
function boxOf() {
  if (boxGeo) return boxGeo;
  const T = 0.012,
    out = "#f4dcae",
    list = [];
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const w = x ? T : BOX * 2,
      d = z ? T : BOX * 2 - T * 2;
    list.push(P(box(w, EDGE, d, x * (BOX - T / 2), EDGE / 2, z * (BOX - T / 2)), out));
    // The inside, a little darker
    list.push(deep(new THREE.PlaneGeometry(BOX * 2 - T * 2, EDGE - 0.01).rotateY(Math.atan2(-x, -z)).translate(x * (BOX - T - 0.001), EDGE / 2, z * (BOX - T - 0.001)), "#e3bd85", 0.02, EDGE).toNonIndexed());
  }
  list.push(P(new THREE.BoxGeometry(BOX * 2 - T, 0.012, BOX * 2 - T).translate(0, 0.008, 0), "#7d5c38"));
  for (const t of [0, 1, 2, 3]) list.push(flatStar(0.05, 0, 0.105, BOX - 0.001, "#ffc22e").rotateY((t * Math.PI) / 2));
  return (boxGeo = mergeToys(list));
}
function lidOf(hex) {
  const T = 0.012,
    w = 0.392,
    h = 0.062,
    list = [P(box(w, T, w, 0, h - T / 2, 0, 0.005), hex)];
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) list.push(P(box(x ? T : w, h, z ? T : w - T * 2, x * (w / 2 - T / 2), h / 2, z * (w / 2 - T / 2)), hex));
  list.push(flatStar(0.095, 0, 0, 0, "#fff3d0").rotateX(-Math.PI / 2).translate(0, h - 0.001, 0));
  return mergeToys(list);
}
let tissueGeo = null;
/** Tissue paper: a nest in the box, and corners that stick out of it. */
function tissueOf() {
  if (tissueGeo) return tissueGeo;
  const R = rng(11),
    list = [],
    N = 14,
    I = BOX - 0.016;
  const crumple = (x, z) => 0.5 * Math.sin(x * 61 + z * 23) + 0.5 * Math.sin(z * 71 - x * 37 + 1.3);
  const bed = new THREE.PlaneGeometry(I * 2, I * 2, N, N).rotateX(-Math.PI / 2),
    p = bed.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      e = Math.max(Math.abs(x), Math.abs(z)) / I;
    p.setY(i, 0.062 + 0.016 * crumple(x, z) + 0.085 * e ** 5);
  }
  bed.computeVertexNormals();
  list.push(deep(bed, "#fff4f6", 0.03, 0.14, 0.6));
  for (let k = 0; k < 12; k++) {
    const g = new THREE.PlaneGeometry(0.15, 0.15, 5, 5),
      o = g.attributes.position,
      out = 0.5 + 0.55 * R(),
      f = R() * 9;
    for (let i = 0; i < o.count; i++) {
      const u = o.getX(i) / 0.075,
        v = Math.max(0, o.getY(i) / 0.15 + 0.5); // 0 down in the box, 1 out
      const w = 1 - 0.62 * v ** 1.4;
      o.setXYZ(i, u * 0.075 * w, v * 0.142, -out * 0.075 * v * v + 0.012 * Math.sin(u * 4 + f) * (0.4 + v) + 0.01 * Math.sin(v * 9 + f * 2));
    }
    g.computeVertexNormals();
    const s = k % 4,
      x = ((k / 4) | 0) - 1;
    g.translate(x * 0.108 + (R() - 0.5) * 0.03, 0.135, I - 0.004).rotateY((s * Math.PI) / 2);
    // It leans out over the edge
    list.push(deep(g, k % 3 ? "#fff4f6" : "#ffd9e6", 0.12, 0.25, 0.72));
  }
  return (tissueGeo = mergeToys(list));
}

export class Parcel {
  /** `opened`: how it stands there on another day: without paper, and with the lid beside it. */
  constructor(g, { size = 1, wrap = "red", opened = false } = {}) {
    this.g = g;
    this.size = size;
    this.wrap = WRAP[wrap] ?? WRAP.red;
    this.root = new THREE.Group();
    this.root.scale.setScalar(size);
    this.box = mesh(boxOf(), toyMat(), this.root);
    this.lid = mesh(lidOf(this.wrap.lid), toyMat(), this.root);
    this.lid.position.y = EDGE;
    this.inside = new THREE.Group();
    this.inside.position.y = 0.09;
    this.root.add(this.inside);
    this.strips = [];
    this.moving = new Set();
    this.squash = 0;
    this.sv = 0;
    this.wob = 0;
    this.k = 0;
    g.root.add(this.root);
    g.props.add(this);
    if (opened) this.stand();
    else this.wait();
  }
  /** Wrapped up, and nobody has touched it yet: seventeen pieces are drawn as two. */
  wait() {
    this.dress();
    this.bow.updateMatrixWorld(true);
    const inRoot = (m) => m.geometry.clone().applyMatrix4(m.matrix).applyMatrix4(this.bow.matrix),
      knot = inRoot(this.knot),
      n = knot.attributes.position.count,
      geo = new THREE.BufferGeometry();
    for (const k of ["position", "normal"]) geo.setAttribute(k, knot.attributes[k]);
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    geo.setAttribute("aTorn", new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    geo.setIndex(knot.index);
    this.whole = [
      mesh(mergeGeometries([...this.lanes, ...this.ends].map((s) => s.geo)), wrapMat(this.wrap), this.root),
      mesh(mergeGeometries([...this.bands.map((s) => s.geo), ...[...this.loops, ...this.tails].map(inRoot), geo]), silkMat(this.wrap.ribbon), this.root),
    ];
    this.clear();
    this.bow.removeFromParent();
    this.lid.visible = this.box.visible = false;
  }
  /** Somebody takes hold of the ribbon: now every piece is there on its own. */
  loosen() {
    if (!this.whole) return;
    this.solve();
    this.dress();
  }
  solve() {
    for (const m of this.whole ?? []) m.removeFromParent(), m.geometry.dispose();
    this.whole = null;
  }
  /** Paper and ribbon. */
  dress() {
    const w = this.wrap,
      R = rng(31),
      rows = 40,
      top = H + 0.002,
      x = W / 2 + 0.002,
      len = 2 * top + 2 * x,
      jag = Array.from({ length: LANES + 1 }, (_, k) => Array.from({ length: rows + 1 }, () => -x + (k / LANES) * 2 * x + (k && k < LANES ? (R() - 0.5) * 0.034 : 0)));
    // Up the front, over the top, down the back
    const o = { p: new V(), t: new V(), n: new V() },
      over = (s) => {
        if (s < top) o.p.set(0, s, x), o.t.set(0, 1, 0), o.n.set(0, 0, 1);
        else if (s < top + 2 * x) o.p.set(0, top, x - (s - top)), o.t.set(0, 0, -1), o.n.set(0, 1, 0);
        else o.p.set(0, top - (s - top - 2 * x), -x), o.t.set(0, -1, 0), o.n.set(0, 0, -1);
        return o;
      },
      mat = wrapMat(w);
    this.lanes = Array.from({ length: LANES }, (_, k) => new Strip({ path: over, len, across: new V(1, 0, 0), left: (j) => jag[k][j], right: (j) => jag[k + 1][j], mat, rows }));
    // The two ends
    this.ends = [-1, 1].map((s) => {
      const p = { p: new V(), t: new V(0, 0, -1), n: new V(s, 0, 0) };
      return new Strip({ path: (d) => (p.p.set(s * x, 0, x - d), p), len: 2 * x, across: UP, left: () => 0, right: () => top, mat, rows: 16 });
    });
    this.strips.push(...this.lanes, ...this.ends);
    // Four half ribbons, from the knot and down
    this.bands = [0, 1, 2, 3].map((i) => {
      const d = new V(Math.round(Math.sin((i * Math.PI) / 2)), 0, Math.round(Math.cos((i * Math.PI) / 2))),
        p = { p: new V(), t: new V(), n: new V() },
        e = x + 0.002;
      const path = (s) => {
        if (s < e) p.p.copy(d).multiplyScalar(s).setY(top + 0.002), p.t.copy(d), p.n.copy(UP);
        else p.p.copy(d).multiplyScalar(e).setY(top + 0.002 - (s - e)), p.t.set(0, -1, 0), p.n.copy(d);
        return p;
      };
      return new Strip({ path, len: e + top, across: new V(d.z, 0, -d.x), left: () => -0.028, right: () => 0.028, mat: silkMat(w.ribbon), rows: 26, cols: [0, 0.5, 1], r: 0.028, lift: 0.001 });
    });
    this.strips.push(...this.bands);
    for (const s of this.strips) this.root.add(s.mesh);
    // The bow
    const B = (this.bow = new THREE.Group());
    B.position.y = top + 0.006;
    B.rotation.y = Math.PI + 0.35; // the ends hang towards whoever is going to open it
    this.loops = [-1, 1].map((s) => band([[0, 0.012, 0], [s * 0.05, 0.058, 0.008], [s * 0.112, 0.078, 0.004], [s * 0.15, 0.05, -0.002], [s * 0.12, 0.014, -0.004], [s * 0.05, 0.004, 0], [0, 0.008, 0]], (t) => 0.03 + 0.032 * Math.sin(t * Math.PI), [0, 0, 1], w.ribbon, B));
    this.tails = [-1, 1].map((s) => band([[0, 0.008, 0], [s * 0.05, 0.02, 0.05], [s * 0.095, 0.006, 0.1], [s * 0.14, 0.012, 0.15]], 0.046, [0.72, 0, -s * 0.7], w.ribbon, B));
    this.knot = mesh(mergeToys([P(new RoundedBoxGeometry(0.052, 0.036, 0.058, 3, 0.014).translate(0, 0.014, 0), w.ribbon)]), toyMat(), B);
    this.root.add(B);
    this.lid.visible = this.box.visible = true;
  }
  at(x, y, z, yaw = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
    return this;
  }
  /** A point of the parcel, out in the world. */
  world(x, y, z, out = new V()) {
    return out.set(x, y, z).applyMatrix4(this.root.matrixWorld);
  }
  /** Something moves in it. */
  jiggle(v = 1) {
    this.wob = v;
    this.sv -= 1.2 * v;
  }
  /** The bow comes undone: k 0..1. The two ends are where the hands are (`ends`). */
  pull(k) {
    const l = 1 - smooth(0, 0.72, k);
    for (const m of this.loops) m.scale.set(Math.max(0.001, l), Math.max(0.001, l ** 0.7), Math.max(0.001, 0.4 + 0.6 * l));
    this.tails.forEach((m, i) => {
      const s = i ? 1 : -1;
      m.scale.setScalar(1 + 1.1 * smooth(0, 0.8, k));
      m.position.set(s * 0.2 * smooth(0.55, 1, k), 0.1 * smooth(0.2, 0.9, k), 0.05 * k);
    });
    this.knot.scale.setScalar(Math.max(0.001, 1 - smooth(0.6, 0.8, k)));
  }
  /** Where the end of a ribbon is: 0 on the side of +x, 1 on the other side. */
  end(i, out = new V()) {
    const s = i ? 1 : -1;
    return out.set(s * 0.14, 0.012, 0.15).applyMatrix4(this.tails[i].matrixWorld);
  }
  /** Coroutine: off with the ribbon. */
  *untie() {
    this.loosen();
    let t = 0;
    yield (dt) => {
      t = Math.min(1, t + dt / 0.46);
      this.pull(ease.in(t));
      return t >= 1;
    };
    this.sv -= 1.6;
    // The ends fly off to the sides, and the four halves let go
    this.tails.forEach((m, i) => this.go(0.34, (k) => (m.position.x += (i ? 1 : -1) * 0.02, (m.position.y = 0.1 + 0.12 * k - 0.3 * k * k), m.scale.setScalar(2.1 * (1 - k)))));
    this.bands.forEach((s, i) => {
      s.r = 0.03;
      const d = [[0.12, 0.62], [0.66, 0.2], [-0.2, -0.55], [-0.64, 0.24]][i];
      this.go(0.36, (k) => s.peel(s.len * k), 0.05 + i * 0.03, () => this.throw(s, d[0], d[1], 0.4 + i * 1.9, 0.02));
    });
    yield 0.42;
    this.bow.visible = false;
  }
  /** One pull at the paper, `i` counts from 0. Returns the strip that is in the hand; it is off after `time` seconds. */
  rip(i, time = 0.4) {
    const order = [1, 3, 0, 2],
      k = order[i % LANES],
      s = this.lanes[k];
    s.tear(k > 0, k < LANES - 1);
    this.lanes[k - 1]?.tear(false, true);
    this.lanes[k + 1]?.tear(true, false);
    const spots = [[-0.62, 0.34], [-0.36, 0.66], [0.42, 0.62], [0.72, 0.22]];
    this.go(time, (t) => s.peel(s.len * t), 0, () => this.throw(s, ...spots[k], 0.7 + k * 1.3, 0.34));
    // An end of the parcel has nothing to hold on to any more
    const e = k === 0 ? this.ends[0] : k === LANES - 1 ? this.ends[1] : null;
    if (e) this.go(time * 0.8, (t) => e.peel(e.len * t), time * 0.4, () => this.throw(e, k ? 0.7 : -0.72, -0.3, k ? 2.2 : 4.1, 0.16));
    this.sv -= 1.1;
    this.wob = Math.max(this.wob, 0.5);
    return s;
  }
  /** A loose piece flies off and lies down on the ground. */
  throw(s, x, z, turn, high) {
    const o = this.root,
      floor = (lx, lz) => {
        this.world(lx, 0, lz, q);
        return (this.floor ? this.floor(q.x, q.z) - o.position.y : 0) / this.size;
      };
    s.fly({ x, z }, turn, high, floor);
    this.go(0.62, (k) => s.land(k));
  }
  /** Something that takes a while: `f(0..1)`. */
  go(time, f, wait = 0, end = null) {
    this.moving.add({ t: -wait, time, f, end });
  }
  /** Coroutine: the lid is lifted a little and falls down again. */
  *peek() {
    let t = 0;
    yield (dt) => {
      t = Math.min(1, t + dt / 0.55);
      const k = Math.sin(t * Math.PI) ** 0.8;
      this.lid.position.y = EDGE + 0.055 * k;
      this.lid.rotation.x = -0.2 * k;
      this.gap = k;
      return t >= 1;
    };
    this.gap = 0;
    this.lid.position.y = EDGE;
    this.lid.rotation.x = 0;
    this.sv -= 1;
  }
  /** How it is when everything is over: no paper, the lid leans against the box. */
  stand() {
    this.solve();
    this.clear();
    this.bow?.removeFromParent();
    this.inside.clear();
    this.nest(false);
    const l = this.lid;
    this.root.add(l);
    l.matrixAutoUpdate = true;
    l.scale.setScalar(1);
    l.position.set(0.262, 0.012, 0.03);
    l.rotation.set(0.05, 0.1, -1.22);
    l.updateMatrix();
    this.whole = [mesh(mergeToys([boxOf(), l.geometry.clone().applyMatrix4(l.matrix), tissueOf()]), toyMat(), this.root)];
    l.visible = this.box.visible = false;
    this.open = true;
  }
  /** The tissue paper is only made when somebody can see it. */
  nest(on) {
    if (on) this.tissue ??= mesh(tissueOf(), toyMat(), this.root);
    if (this.tissue) this.tissue.visible = on;
  }
  /** Away with the paper that lies about. */
  clear() {
    for (const s of this.strips) {
      s.mesh.removeFromParent();
      s.geo.dispose();
    }
    this.strips.length = 0;
    this.moving.clear();
  }
  update(dt) {
    if (!this.moving.size && !this.wob && Math.abs(this.sv) < 0.01 && Math.abs(this.squash) < 0.001) return;
    for (const m of [...this.moving]) {
      m.t += dt;
      if (m.t < 0) continue;
      m.f(clamp(m.t / m.time));
      if (m.t >= m.time) this.moving.delete(m), m.end?.();
    }
    // A box that is patted, torn at and full of something is never quite still
    const h = Math.min(0.02, dt);
    for (let t = dt; t > 1e-6; t -= h) {
      this.sv += (-this.squash * 380 - this.sv * 13) * h;
      this.squash += this.sv * h;
    }
    this.wob = Math.max(0, this.wob - dt * 1.7);
    this.k += dt;
    const s = clamp(this.squash, -0.2, 0.2),
      z = this.size;
    this.root.scale.set(z * (1 - s * 0.5), z * (1 + s), z * (1 - s * 0.5));
    this.root.rotation.z = Math.sin(this.k * 33) * 0.05 * this.wob;
  }
  remove() {
    this.clear();
    this.solve();
    this.g.props.delete(this);
    this.root.removeFromParent();
    this.lid.removeFromParent();
  }
}
