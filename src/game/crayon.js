// Wax crayons on paper: lines that wobble, colour that does not quite reach the edge, and specks where the wax has jumped
// over the paper. Everybody on the island draws with them, and everybody draws in their own way (see content/drawings.js).
import * as THREE from "three";
import { rng } from "../core/math.js";

const sheet = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
let grain = null;
/** Where the wax does not stick: soft little holes, the same all over the sheet as in real paper. */
function holes() {
  if (grain) return grain;
  const n = 160,
    a = sheet(n, n),
    b = sheet(n * 2, n * 2),
    r = rng(5),
    c = a.getContext("2d"),
    d = c.createImageData(n, n);
  for (let i = 0; i < n * n; i++) d.data[i * 4 + 3] = r() < 0.3 ? 90 + r() * 165 : 0;
  c.putImageData(d, 0, 0);
  b.getContext("2d").drawImage(a, 0, 0, n * 2, n * 2);
  return (grain = b);
}

export class Crayons {
  /** `hand`: how steady it is (0: with a ruler, 1: as a child, 2: in a great hurry). */
  constructor(w, h, { seed = 1, hand = 1 } = {}) {
    this.w = w;
    this.h = h;
    this.hand = hand;
    this.rnd = rng(seed);
    this.sheet = sheet(w, h);
    this.c = this.sheet.getContext("2d");
    this.c.lineCap = this.c.lineJoin = "round";
  }
  off(k) {
    return (this.rnd() - 0.5) * 2 * k * this.hand;
  }
  /** A path through all the points [x, y], as a hand draws it. */
  path(pts, { closed = false, soft = true, jitter = 3 } = {}) {
    const c = this.c,
      q = pts.map(([x, y]) => [x + this.off(jitter), y + this.off(jitter)]),
      n = q.length,
      at = (i) => (closed ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))]);
    c.beginPath();
    c.moveTo(...q[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      if (soft) c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
      else c.lineTo(...d);
    }
    if (closed) c.closePath();
    return this;
  }
  line(pts, color, w = 12, o = {}) {
    const c = this.c;
    c.strokeStyle = color;
    // Two strokes that do not quite cover each other: wax is never even
    for (const [k, a] of [[1, 0.75], [0.62, 0.85]]) {
      this.path(pts, { jitter: 2.2, ...o });
      c.globalAlpha = a;
      c.lineWidth = w * k;
      c.stroke();
    }
    c.globalAlpha = 1;
    return this;
  }
  /** Colouring in: to and fro inside the line. `soft` and the rest as in `path`. */
  fill(pts, color, { w = 20, gap = 0.72, angle = -0.6, alpha = 0.85, under = 0.55, ...o } = {}) {
    const c = this.c,
      xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]),
      [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
      R = Math.hypot(x1 - x0, y1 - y0) / 2 + w,
      u = [Math.cos(angle), Math.sin(angle)];
    c.save();
    this.path(pts, { closed: true, jitter: 0, ...o });
    c.clip();
    c.fillStyle = c.strokeStyle = color;
    c.globalAlpha = under;
    c.fillRect(x0 - w, y0 - w, x1 - x0 + w * 2, y1 - y0 + w * 2);
    c.globalAlpha = alpha;
    c.lineWidth = w;
    c.beginPath();
    for (let s = -R, i = 0; s < R; s += w * gap, i++) {
      const e = (i % 2 ? 1 : -1) * (R + this.off(8)),
        q = s + this.off(w * 0.2);
      c[i ? "lineTo" : "moveTo"]((x0 + x1) / 2 + u[0] * e - u[1] * q, (y0 + y1) / 2 + u[1] * e + u[0] * q);
    }
    c.stroke();
    c.restore();
    return this;
  }
  /** Coloured in, and a line round it. */
  shape(pts, color, ink = null, { w = 10, ...o } = {}) {
    this.fill(pts, color, o);
    if (ink) this.line(pts, ink, w, { closed: true, soft: o.soft ?? true });
    return this;
  }
  round(x, y, rx, ry = rx, n = 14, from = 0, to = Math.PI * 2) {
    const full = to - from > 6.2;
    return Array.from({ length: full ? n : n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
    });
  }
  ball(x, y, r, color, ink = null, o = {}) {
    return this.shape(this.round(x, y, r, o.ry ?? r), color, ink, o);
  }
  dot(x, y, r, color) {
    const c = this.c;
    c.fillStyle = color;
    this.path(this.round(x, y, r, r, 8), { closed: true, jitter: r * 0.08 });
    c.fill();
    return this;
  }
  /** An eye that looks to the side (`to`: x, y, -1..1). */
  eye(x, y, r, { iris = "#2b2024", to = [0, 0], lid = null, ink = "#2b2024", white = "#fffdf6" } = {}) {
    this.dot(x, y, r, white).line(this.round(x, y, r), ink, Math.max(4, r * 0.16), { closed: true, jitter: r * 0.05 });
    this.dot(x + to[0] * r * 0.4, y + to[1] * r * 0.4, r * 0.55, iris).dot(x + to[0] * r * 0.45, y + to[1] * r * 0.45, r * 0.32, "#1d1518");
    this.dot(x + to[0] * r * 0.4 - r * 0.16, y + to[1] * r * 0.4 - r * 0.2, r * 0.13, "#ffffff");
    if (lid) this.fill(this.round(x, y, r * 1.08, r * 1.08, 10, Math.PI, Math.PI * 2), lid, { w: 8 });
    return this;
  }
  heart(x, y, r, color, a = 0) {
    const pts = Array.from({ length: 18 }, (_, i) => {
      const t = (i / 18) * Math.PI * 2,
        px = (16 * Math.sin(t) ** 3 * r) / 17,
        py = (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r) / 17;
      return [x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)];
    });
    return this.fill(pts, color, { w: Math.max(5, r * 0.3) }).line(pts, color, Math.max(4, r * 0.18), { closed: true, jitter: r * 0.04 });
  }
  star(x, y, r, color, { n = 5, inner = 0.45, a = 0 } = {}) {
    const pts = Array.from({ length: n * 2 }, (_, i) => {
      const q = a + (i / n) * Math.PI - Math.PI / 2,
        k = i % 2 ? r * inner : r;
      return [x + Math.cos(q) * k, y + Math.sin(q) * k];
    });
    return this.fill(pts, color, { w: Math.max(5, r * 0.3), soft: false }).line(pts, color, Math.max(4, r * 0.16), { closed: true, soft: false });
  }
  /** Written with care: every letter by itself, and none quite straight. `x`: the middle. */
  word(text, x, y, size, color, { font = "Grandstander", weight = 800, wob = 1, gap = 0, angle = 0, left = false } = {}) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.font = `${weight} ${size}px ${font}, "Trebuchet MS", sans-serif`;
    c.textBaseline = "middle";
    c.fillStyle = color;
    const all = [...text],
      ws = all.map((ch) => c.measureText(ch).width + gap * size);
    let q = left ? 0 : -ws.reduce((s, v) => s + v, 0) / 2;
    all.forEach((ch, i) => {
      c.save();
      c.translate(q + ws[i] / 2, this.off(size * 0.05) * wob);
      c.rotate(this.off(0.07) * wob);
      c.textAlign = "center";
      c.fillText(ch, 0, 0);
      c.restore();
      q += ws[i];
    });
    c.restore();
    return this;
  }
  /** Lines that look like writing, for those who have more to say than there is room for. */
  scrawl(x, y, w, n, color, { gap = 34, size = 8, th = 6 } = {}) {
    for (let i = 0; i < n; i++) {
      const pts = [],
        len = w * (i === n - 1 ? 0.55 : 0.86 + this.rnd() * 0.14);
      for (let q = 0; q < len; q += size * 1.6) pts.push([x + q, y + i * gap + (pts.length % 2 ? size : -size) * (0.5 + this.rnd() * 0.7) * (this.rnd() < 0.14 ? 0 : 1)]);
      this.line(pts, color, th, { jitter: 1 });
    }
    return this;
  }
  /** Down on the paper, through the grain of it. `wax` 0: ink, 1: old crayons. */
  onto(c, x = 0, y = 0, wax = 1) {
    const l = this.c;
    if (wax) {
      l.save();
      l.globalCompositeOperation = "destination-out";
      l.globalAlpha = wax;
      l.fillStyle = l.createPattern(holes(), "repeat");
      l.fillRect(0, 0, this.w, this.h);
      l.restore();
    }
    c.drawImage(this.sheet, x, y);
  }
}

/** A sheet of paper with a drawing on it, as a texture. `draw(crayons, w, h)`. */
export function drawing(w, h, draw, { paper = "#fff8e8", wax = 1, seed = 1, hand = 1, fold = false } = {}) {
  const s = sheet(w, h),
    c = s.getContext("2d"),
    r = rng(seed + 11);
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  // Fibres, and a corner that somebody has had in the hand
  for (let i = 0; i < 260; i++) {
    c.fillStyle = r() < 0.5 ? "rgba(120,90,50,0.05)" : "rgba(255,255,255,0.22)";
    c.fillRect(r() * w, r() * h, 2 + r() * 26, 1.5 + r() * 1.5);
  }
  const k = new Crayons(w, h, { seed, hand });
  draw(k, w, h);
  k.onto(c, 0, 0, wax);
  if (fold) {
    const g = c.createLinearGradient(0, h / 2 - 16, 0, h / 2 + 16);
    g.addColorStop(0, "rgba(80,60,40,0)");
    g.addColorStop(0.47, "rgba(80,60,40,0.16)");
    g.addColorStop(0.53, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, h / 2 - 16, w, 32);
  }
  const t = new THREE.CanvasTexture(s);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
}
