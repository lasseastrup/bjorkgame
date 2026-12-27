// Letters. An envelope with a stamp, an address and a sticker that shows who has written it; a flap that opens, and out
// comes a folded sheet of paper with a drawing on it. Everything is drawn when it is needed (see content/drawings.js).
import * as THREE from "three";
import { sheetMaterial, SHAPE } from "../render/sheet.js";
import { Crayons, drawing } from "./crayon.js";
import { DRAWINGS, FACE } from "../content/drawings.js";
import { clamp, ease, lerp, rng, smooth } from "../core/math.js";
import { over } from "../core/co.js";

export const W = 0.27, // the envelope, in metres
  H = 0.19;
const FLAP = 0.108,
  PX = 768, // so many dots across the envelope
  PH = Math.round((PX * H) / W),
  FH = Math.round((PX * FLAP) / W),
  AW = PX + 256,
  AH = PH * 2 + FH * 2,
  BROWN = "#4a3426";

/** One mesh with its shadow, which lives on a layer of its own. */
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
const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

/** The two sides of the envelope, the flap, its lining and the sticker, all on one sheet. */
function print(o) {
  const s = Object.assign(document.createElement("canvas"), { width: AW, height: AH }),
    c = s.getContext("2d"),
    R = rng(o.seed ?? 3),
    dark = mix(o.paper, "#3a2418", 0.3),
    light = mix(o.paper, "#ffffff", 0.5);
  c.fillStyle = o.paper;
  c.fillRect(0, 0, PX, PH * 2 + FH);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = i % 2 ? "rgba(255,255,255,0.1)" : "rgba(60,36,20,0.045)";
    c.fillRect(R() * PX, R() * (PH * 2 + FH), 3 + R() * 34, 1.6);
  }
  // The front: a stamp, two rings from the post office, and where it is going
  c.save();
  c.translate(PX - 128, 104);
  c.rotate(0.05);
  c.fillStyle = "#fffdf6";
  c.beginPath();
  c.rect(-74, -84, 148, 168);
  c.fill();
  c.fillStyle = o.paper;
  for (let i = 0; i <= 8; i++) for (const [x, y] of [[-74 + i * 18.5, -84], [-74 + i * 18.5, 84], [-74, -84 + i * 21], [74, -84 + i * 21]]) SHAPE.dot(c, x, y, 5.5), c.fill();
  c.fillStyle = mix(o.ink, "#ffffff", 0.72);
  c.fillRect(-58, -68, 116, 136);
  c.restore();
  const k = new Crayons(PX, PH, { seed: (o.seed ?? 3) + 5, hand: 0.8 });
  FACE[o.face]?.(k, PX - 128, 110, 38);
  k.word("Til dig", 250, 190, 118, mix(o.ink, "#1d1518", 0.25), { angle: -0.05 });
  // … who live in the blue house on the hill
  k.shape([[120, 474], [120, 366], [270, 366], [270, 474]], "#5a9fd6", BROWN, { soft: false, w: 8 }).shape([[92, 372], [195, 286], [298, 372]], "#e0b04a", BROWN, { soft: false, w: 8 });
  k.fill([[180, 474], [180, 410], [220, 410], [220, 474]], "#c4372e", { soft: false, w: 8 }).dot(148, 408, 13, "#fff3c0").dot(246, 408, 13, "#fff3c0");
  k.line([[60, 484], [220, 476], [400, 486]], "#5dae3e", 10).heart(420, 330, 26, "#e8405a", 0.2);
  k.onto(c, 0, 0, 0.8);
  c.strokeStyle = "rgba(40,30,60,0.5)";
  c.lineWidth = 5;
  for (const r of [58, 44]) SHAPE.dot(c, PX - 262, 112, r), c.stroke();
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    for (let x = 0; x <= 170; x += 10) c[x ? "lineTo" : "moveTo"](PX - 204 + x, 84 + i * 19 + Math.sin(x * 0.09) * 6);
    c.stroke();
  }
  // The back: four corners folded in
  const back = (pts, fill, k = 1) => {
    c.beginPath();
    pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, PH + y));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = dark;
    c.globalAlpha = 0.5 * k;
    c.lineWidth = 4;
    c.stroke();
    c.globalAlpha = 1;
  };
  back([[0, 0], [PX * 0.5, PH * 0.56], [0, PH]], mix(o.paper, "#3a2418", 0.05));
  back([[PX, 0], [PX * 0.5, PH * 0.56], [PX, PH]], mix(o.paper, "#3a2418", 0.05));
  back([[0, PH], [PX * 0.47, PH * 0.46], [PX * 0.53, PH * 0.46], [PX, PH]], mix(o.paper, "#ffffff", 0.1));
  // The flap, and what is inside it
  const y = PH * 2,
    g = c.createLinearGradient(0, y, 0, y + FH);
  g.addColorStop(0, light);
  g.addColorStop(0.12, o.paper);
  g.addColorStop(1, mix(o.paper, "#3a2418", 0.07));
  c.fillStyle = g;
  c.fillRect(0, y, PX, FH);
  c.fillStyle = o.lining;
  c.fillRect(0, y + FH, PX, FH);
  c.fillStyle = mix(o.lining, "#ffffff", 0.5);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) (o.dots === "dot" ? SHAPE.dot(c, i * 64 + (j % 2) * 32, y + FH + 28 + j * 52, 9) : SHAPE[o.dots ?? "heart"](c, i * 64 + (j % 2) * 32, y + FH + 28 + j * 52, 15)), c.fill();
  // The sticker
  c.save();
  c.translate(PX + 128, 128);
  c.fillStyle = "#fffdf6";
  SHAPE.dot(c, 0, 0, 126);
  c.fill();
  c.fillStyle = mix(o.ink, "#ffffff", 0.66);
  SHAPE.dot(c, 0, 0, 112);
  c.fill();
  c.restore();
  const f = new Crayons(256, 256, { seed: 9, hand: 0.8 });
  FACE[o.face]?.(f, 128, 132, 70);
  f.onto(c, PX, 0, 0.5);
  return s;
}
/** A corner of the big sheet for a flat shape: [x, y] in metres from the middle of its rectangle. */
function flat(shape, w, h, [x0, y0, x1, y1]) {
  const g = new THREE.ShapeGeometry(shape, 10),
    p = g.attributes.position,
    u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, lerp(x0, x1, p.getX(i) / w + 0.5) / AW, 1 - lerp(y0, y1, 0.5 - p.getY(i) / h) / AH);
  g.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array(p.count), 1));
  return g;
}
const outline = (pts) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"](x, y));
  return s;
};
let shapes = null;
function forms() {
  if (shapes) return shapes;
  const w = W / 2,
    h = H / 2,
    c = 0.008,
    card = (top) => outline([...top, [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c]]),
    flap = new THREE.Shape();
  flap.moveTo(-w, 0);
  flap.lineTo(w, 0);
  flap.lineTo(0.022, -FLAP + 0.012);
  flap.quadraticCurveTo(0, -FLAP - 0.005, -0.022, -FLAP + 0.012);
  flap.closePath();
  const lid = (y0, dz, turn) => {
    const g = flat(flap, W, FLAP * 2, [0, y0 - FH, PX, y0 + FH]);
    if (turn) g.index.array.reverse(), g.computeVertexNormals();
    return g.translate(0, 0, dz);
  };
  const sticker = new THREE.Shape();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    sticker[i ? "lineTo" : "moveTo"](Math.cos(a) * 0.03, Math.sin(a) * 0.03);
  }
  const front = flat(card([[-w, h], [w, h]]), W, H, [0, 0, PX, PH]).rotateY(Math.PI),
    pocket = flat(card([[-w, h], [-0.02, h - FLAP * 0.72], [0.02, h - FLAP * 0.72], [w, h]]), W, H, [0, PH, PX, PH * 2]),
    seal = flat(sticker, 0.06, 0.06, [PX, 0, PX + 256, 256]);
  return (shapes = { front, pocket, seal, out: lid(PH * 2, 0.0042, false), lining: lid(PH * 2 + FH, 0.0036, true) });
}

/**
 * A letter that has come with the post. o: { paper, ink, lining, dots, face, draw | picture, back, size, seed }.
 * `root` is the middle of the envelope; the side with the flap is +z.
 */
export class Letter {
  constructor(g, o) {
    this.g = g;
    this.o = o;
    const f = forms();
    this.root = new THREE.Group();
    this.print = print(o);
    this.tex = new THREE.CanvasTexture(this.print);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mat = sheetMaterial({ print: this.tex, back: mix(o.lining, "#ffffff", 0.25), through: 0, gloss: 0.12, trans: 0.12 });
    const add = (geo, z, to = this.root) => {
      const m = mesh(geo, this.mat, to);
      m.position.z = z;
      return m;
    };
    add(f.front, -0.003);
    add(f.pocket, 0.003);
    this.lid = new THREE.Group();
    this.lid.position.set(0, H / 2, 0);
    this.root.add(this.lid);
    add(f.out, 0, this.lid);
    add(f.lining, 0, this.lid);
    this.seal = add(f.seal, 0.0052, this.lid);
    this.seal.position.y = -FLAP + 0.024;
    this.seal.rotation.z = 0.12;
    this.sheet = null;
    g.root.add(this.root);
  }
  /** The drawing is only made when somebody is about to read it. */
  write() {
    if (this.sheet) return this.sheet;
    const o = this.o,
      d = DRAWINGS[o.draw],
      t = o.picture ?? drawing(1024, 768, (k, w, h) => d.draw(k, w, h), { ...d, fold: true, seed: o.seed ?? 3 });
    this.sheet = new Sheet(t, { back: d?.paper ?? "#fffdf6" });
    this.root.add(this.sheet.mesh);
    this.sheet.mesh.position.set(0, -H / 2 + this.sheet.h / 2 + 0.012, 0); // folded it is only the lower half
    return this.sheet;
  }
  set flap(k) {
    this.lid.rotation.x = -k * 3.36; // all the way over: the sheet comes up in front of it
  }
  /** The flap goes up. */
  *open(time = 0.45) {
    yield* over(time, (k) => (this.flap = ease.outBack(k)));
  }
  /** Out of the envelope, which then falls away; `to` { position, quaternion, scale } is where the sheet is read. */
  *out(to, time = 0.7) {
    const s = this.write(),
      m = s.mesh,
      y = m.position.y;
    yield* over(time * 0.55, (k) => (m.position.y = y + ease.inOut(k) * H * 0.95));
    this.g.root.attach(m);
    const p = m.position.clone(),
      q = m.quaternion.clone(),
      e = this.root.position.clone(),
      n = m.scale.x;
    yield* over(time, (k) => {
      const t = ease.inOut(k);
      m.position.lerpVectors(p, to.position, t);
      m.quaternion.slerpQuaternions(q, to.quaternion, t);
      m.scale.setScalar(lerp(n, to.scale, t));
      s.pose(1 - ease.inOut(clamp(k * 1.5 - 0.5)), 0.012 * Math.sin(k * Math.PI));
      this.root.position.y = e.y - 0.5 * k * k;
      this.root.rotation.z += 0.012;
      this.root.scale.setScalar(Math.max(0.01, 1 - smooth(0.55, 1, k)));
    });
    this.root.visible = false;
  }
  remove() {
    this.root.removeFromParent();
    this.sheet?.remove();
    this.tex.dispose();
    this.mat.dispose();
  }
}

/** A sheet of paper, folded once across. It is read from +z. */
export class Sheet {
  constructor(tex, { w = 0.25, h = 0.1875, back = "#fffaf0" } = {}) {
    Object.assign(this, { w, h, tex });
    const nx = 18,
      ny = 18,
      n = (nx + 1) * (ny + 1),
      u = new Float32Array(n * 2),
      idx = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i;
        u.set([i / nx, j / ny], k * 2);
        if (i < nx && j < ny) idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
      }
    this.uv = u;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute("uv", new THREE.BufferAttribute(u, 2));
    this.geo.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setIndex(idx);
    this.mat = sheetMaterial({ print: tex, back, through: 0.1, gloss: 0.05, trans: 0.2 });
    this.mesh = mesh(this.geo, this.mat);
    this.pose(1);
  }
  /** fold: 1 shut .. 0 open. curl: how much it rolls, in metres. sway: the paper breathes a little. */
  pose(fold, curl = 0, sway = 0) {
    const p = this.geo.attributes.position.array,
      { w, h, uv } = this,
      a = fold * Math.PI,
      [cos, sin] = [Math.cos(a), Math.sin(a)];
    for (let i = 0, k = 0; i < p.length; i += 3, k += 2) {
      const x = uv[k] - 0.5,
        y = (uv[k + 1] - 0.5) * h,
        up = y > 0,
        z = -curl * 4 * x * x + Math.sin(x * 5 + sway * 3) * 0.0016 * (sway ? 1 : 0) * (1 + uv[k + 1] * 2) - (sway ? 0.006 * uv[k + 1] ** 2 : 0);
      p[i] = x * w;
      p[i + 1] = up ? y * cos - z * sin * 0 : y;
      p[i + 2] = up ? y * sin + z * cos + 0.0007 * fold : z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.fold = fold;
    return this;
  }
  /** A place on the sheet out in the world: x, y from -1 to 1. */
  at(x, y, z = 0, out = new THREE.Vector3()) {
    this.mesh.updateMatrixWorld();
    return out.set((x * this.w) / 2, (y * this.h) / 2, z).applyMatrix4(this.mesh.matrixWorld);
  }
  remove() {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}

/** The back of the envelope, small, on a canvas of somebody else's (the board in the child's own room). */
export function tinyLetter(c, o, x, y, w) {
  const h = (w * H) / W,
    dark = mix(o.paper, "#3a2418", 0.35),
    path = (pts, fill) => {
      c.beginPath();
      pts.forEach(([u, v], i) => c[i ? "lineTo" : "moveTo"](x + u * w, y + v * h));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = dark;
      c.lineWidth = w / 110;
      c.stroke();
    };
  path([[0, 0], [1, 0], [1, 1], [0, 1]], o.paper);
  path([[0, 1], [0.47, 0.46], [0.53, 0.46], [1, 1]], mix(o.paper, "#ffffff", 0.1));
  path([[0, 0], [1, 0], [0.54, 0.6], [0.46, 0.6]], mix(o.paper, "#ffffff", 0.28));
  const r = w * 0.17,
    u = x + w / 2,
    v = y + h * 0.56,
    k = new Crayons(256, 256, { seed: 9, hand: 0.8 }),
    f = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
  c.fillStyle = "#fffdf6";
  SHAPE.dot(c, u, v, r);
  c.fill();
  c.fillStyle = mix(o.ink, "#ffffff", 0.66);
  SHAPE.dot(c, u, v, r * 0.89);
  c.fill();
  FACE[o.face]?.(k, 128, 132, 78);
  k.onto(f.getContext("2d"), 0, 0, 0.5);
  c.drawImage(f, u - r, v - r, r * 2, r * 2);
}
/** A picture of just that letter, for the buttons: its paper and the sticker with whoever wrote it. */
export function letterIcon(o) {
  const s = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }),
    k = new Crayons(128, 128, { seed: 9, hand: 0.6 });
  FACE[o.face]?.(k, 64, 66, 38);
  k.onto(s.getContext("2d"), 0, 0, 0.35);
  const line = `stroke="${BROWN}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
  return `<path d="M5 14h54v39H5z" fill="${o.paper}" ${line}/><path d="M6 52l21-18M58 52L37 34" fill="none" ${line} stroke-width="2.4"/><path d="M5 14l27 25 27-25z" fill="${mix(o.paper, "#ffffff", 0.35)}" ${line}/><circle cx="32" cy="36" r="13.5" fill="${mix(o.ink, "#ffffff", 0.66)}" stroke="#fffdf6" stroke-width="2.6"/><circle cx="32" cy="36" r="15" fill="none" ${line} stroke-width="1.8"/><image href="${s.toDataURL()}" x="17.5" y="21" width="29" height="29"/>`;
}
/** And one of a parcel in its paper. */
export const parcelIcon = (w) =>
  `<path d="M10 24h44v32H10z" fill="${w.paper}" stroke="${BROWN}" stroke-width="3.2" stroke-linejoin="round"/><path d="M7 16h50v11H7z" fill="${mix(w.paper, "#ffffff", 0.25)}" stroke="${BROWN}" stroke-width="3.2" stroke-linejoin="round"/><path d="M32 16v40" stroke="${w.ribbon}" stroke-width="8"/><path d="M32 16c-14-3-13-14-6-12 5 1 6 7 6 12 0-5 1-11 6-12 7-2 8 9-6 12z" fill="${w.ribbon}" stroke="${BROWN}" stroke-width="3.2" stroke-linejoin="round"/>`;
