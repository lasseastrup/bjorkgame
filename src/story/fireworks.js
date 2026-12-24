// Fireworks. Some of them only burst; others know what they want to be: a number, a name, an ice cream.
import { Color, SRGBColorSpace } from "three";
import { icon } from "../ui/icons.js";
import { v3, pick, TILE, TAU } from "./kit.js";

const BANG = ["firework_burst_1", "firework_burst_2", "firework_burst_3"];
const bang = (g, gain = 0.35) => g.audio.sfx(pick(BANG), { pos: null, gain, delay: 0.1 });

/** A ball or, now and then, a heart. */
export function firework(g, at, size = 1.4) {
  const c = g.fx.next().clone?.() ?? g.fx.next(),
    c2 = g.fx.next();
  bang(g);
  // A heart is flat, and turns its face to whoever is looking
  const heart = Math.random() < 0.25,
    n = 64,
    eye = g.engine.camera.position,
    a0 = Math.atan2(eye.x - at.x, eye.z - at.z);
  for (let i = 0; i < n; i++) {
    let x, y, z;
    if (heart) {
      const t = (i / n) * TAU;
      x = 0.062 * 16 * Math.sin(t) ** 3;
      y = 0.062 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      z = 0;
    } else {
      const u = Math.random() * 2 - 1,
        a = Math.random() * TAU,
        s = Math.sqrt(1 - u * u);
      x = Math.cos(a) * s;
      y = u;
      z = Math.sin(a) * s;
    }
    if (heart) (z = -x * Math.sin(a0)), (x *= Math.cos(a0));
    const v = (heart ? 13 : 11 + Math.random() * 3) * size,
      k = i % 3 ? c : c2;
    g.fx.add({ x: at.x, y: at.y, z: at.z, vx: x * v, vy: y * v, vz: z * v, drag: 1.5, g: 1.6, life: 1.9 + Math.random() * 0.7, size: 0.9 * size, tile: i % 4 ? TILE.spark : TILE.star, r: k.r, gg: k.g, b: k.b, add: 1, twinkle: 7, out: 0.9 });
  }
}

// --- What sparks can be read from -----------------------------------------------------------------
const known = new Map(),
  col = new Color();

/** The places of the sparks in a drawing, in rows like a honeycomb: [x, y, r, g, b], y upwards from `mid`, in units of `unit` pixels. */
function read(w, h, step, unit, mid, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true }),
    out = [];
  draw(x);
  const d = x.getImageData(0, 0, w, h).data;
  for (let j = 0, v = step / 2; v < h; j++, v += step * 0.87)
    for (let u = j % 2 ? step : step / 2; u < w; u += step) {
      const i = ((v | 0) * w + (u | 0)) * 4;
      if (d[i + 3] < 130) continue;
      col.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, SRGBColorSpace);
      out.push([(u - w / 2) / unit, (mid - v) / unit, col.r, col.g, col.b]);
    }
  return out;
}
/** One letter, as wide as it is and with capitals one unit high. */
function letter(ch, step) {
  const key = `${ch}${step}`;
  if (known.has(key)) return known.get(key);
  const F = 120,
    CAP = F * 0.7,
    font = `800 ${F}px Grandstander, "Andika", sans-serif`,
    x = document.createElement("canvas").getContext("2d");
  x.font = font;
  const w = Math.max(8, Math.ceil(x.measureText(ch).width)),
    base = F * 1.05;
  const o = {
    w: w / CAP,
    pts: read(w + 12, Math.ceil(F * 1.4), step * CAP, CAP, base - CAP / 2, (q) => {
      q.font = font;
      q.fillStyle = "#fff";
      q.fillText(ch, 6, base);
    }),
  };
  if (document.fonts?.check?.(`800 ${F}px Grandstander`) ?? true) known.set(key, o); // (a letter in another type is not worth keeping)
  return o;
}
/** One of the game's own little pictures, in its own colours. The ink between them stays dark. */
function drawing(name, step = 0.056) {
  if (known.has(name)) return known.get(name);
  const K = 2.4,
    N = Math.round(64 * K);
  const o = {
    w: 1,
    pts: read(N, N, step * N, N, N / 2, (x) => {
      x.scale(K, K);
      x.lineCap = x.lineJoin = "round";
      for (const [, tag, rest] of icon(name).matchAll(/<(path|circle|ellipse)\b([^>]*?)\/?>/g)) {
        const a = Object.fromEntries([...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])),
          p = new Path2D(tag === "path" ? a.d : undefined);
        if (tag !== "path") p.ellipse(+a.cx, +a.cy, +(a.rx ?? a.r), +(a.ry ?? a.r), 0, 0, TAU);
        if (a.fill !== "none" && a.fill) (x.fillStyle = a.fill), x.fill(p);
        if (!a.stroke || a.stroke === "none") continue;
        const ink = a.stroke === "#4a3426";
        x.globalCompositeOperation = ink ? "destination-out" : "source-over";
        x.strokeStyle = a.stroke;
        x.lineWidth = +(a["stroke-width"] ?? 2) * (ink ? 0.8 : 1);
        x.stroke(p);
        x.globalCompositeOperation = "source-over";
      }
    }),
  };
  known.set(name, o);
  return o;
}

// --- The sky as a blackboard ------------------------------------------------------------------------
/** The picture we see right now, `far` metres away: `at(x, y)` with both from -1 to 1 across it. */
export function board(g, far = 46) {
  const c = g.engine.camera,
    e = c.matrixWorld.elements,
    t = Math.tan((c.fov * Math.PI) / 360) * far,
    R = v3(e[0], e[1], e[2]),
    U = v3(e[4], e[5], e[6]),
    o = v3(e[12] - e[8] * far, e[13] - e[9] * far, e[14] - e[10] * far);
  return { R, U, far, w: 2 * t * c.aspect, h: 2 * t, at: (x, y) => o.clone().addScaledVector(R, x * t * c.aspect).addScaledVector(U, y * t) };
}
/**
 * Sparks that fly out from one place and stop where they are told.
 *   size    metres in one unit            color   one colour for all of them, or their own
 *   life    seconds                       drag    how suddenly they stop
 */
function spell(g, B, at, pts, step, { size, color = null, life = 2.4, drag = 5, embers = 0.25, stars = 0.05 }) {
  const c = color && new Color(color),
    dot = step * size * 1.65;
  for (const [x, y, r, gg, b] of pts) {
    const u = (x + (Math.random() - 0.5) * step * 0.25) * size * drag,
      v = (y + (Math.random() - 0.5) * step * 0.25) * size * drag,
      star = Math.random() < stars;
    g.fx.add({
      x: at.x, y: at.y, z: at.z, vx: B.R.x * u + B.U.x * v, vy: B.R.y * u + B.U.y * v, vz: B.R.z * u + B.U.z * v, drag,
      life: life * (0.88 + Math.random() * 0.2), size: dot * (star ? 1.25 : 1), tile: star ? TILE.star : TILE.spark, spin: star ? 1.5 : 0,
      r: c?.r ?? r, gg: c?.g ?? gg, b: c?.b ?? b, add: 1, twinkle: Math.random() < 0.3 ? 9 : 0, in: 0.03, out: Math.min(0.9, life * 0.3),
      done: Math.random() < embers ? (p) => g.fx.add({ x: p.x, y: p.y, z: p.z, vy: -0.4, g: 0.07 * B.far, drag: 0.6, life: 1.1, size: p.size * 0.6, tile: TILE.spark, r: p.r, gg: p.gg, b: p.b, add: 1, twinkle: 12, out: 0.8 }) : null,
    });
  }
}
/**
 * A line of text across the sky, as high as `h` of the picture and never wider than `wide` of it.
 * Returns one function for every letter: it lights that letter. o.color: a colour, or a list to go through.
 */
export function line(g, text, { x = 0, y = 0.42, h = 0.4, wide = 0.86, far = 46, step = 0.095, color = null, ...o } = {}) {
  const B = board(g, far),
    L = [...text].map((ch) => letter(ch, step)),
    gap = 0.07,
    w = L.reduce((n, l) => n + l.w + gap, -gap),
    size = Math.min(h * B.h, (wide * B.w) / w);
  let q = -w / 2;
  return L.map((l, i) => {
    const at = B.at(x, y).addScaledVector(B.R, (q + l.w / 2) * size);
    q += l.w + gap;
    return (more = {}) => {
      if (!l.pts.length) return;
      bang(g, 0.3);
      spell(g, B, at, l.pts, step, { size, color: Array.isArray(color) ? color[i % color.length] : (color ?? `#${g.fx.next().getHexString()}`), ...o, ...more });
    };
  });
}
/** One of the little pictures, `h` of the picture high. */
export function picture(g, name, at, B, { h = 0.3, ...o } = {}) {
  const { pts } = drawing(name),
    size = Math.min(h * B.h, 0.8 * B.w);
  bang(g);
  spell(g, B, at, pts, 0.056, { size, life: 2.1, drag: 4.5, stars: 0.12, ...o });
}
/** Up from the ground with a tail of sparks. */
export function* rocket(g, from, to, { time = 0.95, size = 1, gain = 0.4 } = {}) {
  g.audio.sfx("firework_up", { gain });
  const head = g.fx.add({ ...{ x: from.x, y: from.y, z: from.z }, life: time + 0.05, size: 0.9 * size, tile: TILE.spark, color: "#fff2c8", add: 1, out: 0.05 }),
    side = (Math.random() - 0.5) * 0.04 * from.distanceTo(to);
  let t = 0;
  yield (dt) => {
    t = Math.min(1, t + dt / time);
    const k = 1 - (1 - t) ** 1.8,
      s = Math.sin(t * 9) * side * (1 - t);
    head.x = from.x + (to.x - from.x) * k + s;
    head.y = from.y + (to.y - from.y) * k;
    head.z = from.z + (to.z - from.z) * k;
    for (let i = 0; i < 2; i++) g.fx.add({ x: head.x, y: head.y - i * 0.15 * size, z: head.z, vx: (Math.random() - 0.5) * 1.6 * size, vy: -1.4 * size - Math.random() * size, vz: (Math.random() - 0.5) * 1.6 * size, drag: 1.4, life: 0.3 + Math.random() * 0.4, size: (0.24 + Math.random() * 0.2) * size, tile: TILE.spark, color: i ? "#ffb050" : "#ffe2a0", add: 1, out: 0.3 });
    return t >= 1;
  };
}
/** One of them where the child is looking while playing: low over the edge of the world. */
export function* show(g, { far = 58 + Math.random() * 16 } = {}) {
  const B = board(g, far),
    at = B.at((Math.random() - 0.5) * 1.4, 0.58 + Math.random() * 0.18),
    y = Math.max(g.world.ground.heightAt(at.x, at.z), 0);
  at.y = Math.max(at.y, y + 7);
  yield* rocket(g, v3(at.x, y, at.z), at, { size: 1.2 });
  firework(g, at, 0.85 + Math.random() * 0.35);
}
