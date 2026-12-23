// Small, allocation-light maths used everywhere. Pure: safe in Node tests and tools.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const remap = (x, a, b, c, d) => lerp(c, d, invLerp(a, b, x));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const smoother = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const sign = (x) => (x < 0 ? -1 : 1);
/** Frame-rate independent approach: `rate` is roughly "how much of the gap per second". */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const dampAngle = (a, b, rate, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const pick = (list, r = Math.random()) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

export const ease = {
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2),
  outBack: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  linear: (t) => t,
};

/** Damped spring for anything that should feel alive. */
export class Spring {
  constructor(value = 0, stiffness = 170, damping = 14) {
    this.x = value;
    this.v = 0;
    this.k = stiffness;
    this.c = damping;
    this.target = value;
  }
  step(dt, target = this.target) {
    this.target = target;
    // Semi-implicit Euler in small slices keeps stiff springs stable on slow devices.
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (target - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  kick(v) {
    this.v += v;
    return this;
  }
  set(x) {
    this.x = this.target = x;
    this.v = 0;
    return this;
  }
}

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (l) => l[Math.floor(f() * l.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Gradient noise in roughly [-1, 1]. */
export function noise2(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10),
    v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const g = (ix, iy, dx, dy) => {
    const a = hash2(ix, iy) * TAU;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const a = g(xi, yi, xf, yf),
    b = g(xi + 1, yi, xf - 1, yf),
    c = g(xi, yi + 1, xf, yf - 1),
    d = g(xi + 1, yi + 1, xf - 1, yf - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}
export function fbm(x, y, octaves = 4, gain = 0.5, lac = 2.03) {
  let s = 0,
    a = 1,
    n = 0;
  for (let i = 0; i < octaves; i++) {
    s += a * noise2(x, y);
    n += a;
    a *= gain;
    x = x * lac + 17.3;
    y = y * lac - 9.1;
  }
  return s / n;
}
export function ridge(x, y, octaves = 4) {
  let s = 0,
    a = 1,
    n = 0;
  for (let i = 0; i < octaves; i++) {
    s += a * (1 - Math.abs(noise2(x, y)) * 1.6);
    n += a;
    a *= 0.5;
    x = x * 2.03 + 5.1;
    y = y * 2.03 + 3.7;
  }
  return s / n;
}

/** Smooth minimum / maximum, handy for terrain and blending. */
export const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};
export const smax = (a, b, k) => -smin(-a, -b, k);

/** Catmull-Rom through 2D points, resampled at an even spacing. */
export function spline2(points, spacing = 1, closed = false) {
  const n = points.length,
    raw = [];
  const at = (i) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2),
      steps = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.5));
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        t2 = t * t,
        t3 = t2 * t;
      raw.push(
        b.map(
          (_, k) =>
            0.5 *
            (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3),
        ),
      );
    }
  }
  raw.push([...at(last)]);
  const out = [raw[0]];
  let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    let p = raw[i - 1];
    const q = raw[i];
    let seg = Math.hypot(q[0] - p[0], q[1] - p[1]);
    while (acc + seg >= spacing) {
      const t = (spacing - acc) / seg;
      p = p.map((v, k) => lerp(v, q[k], t));
      out.push(p);
      seg = Math.hypot(q[0] - p[0], q[1] - p[1]);
      acc = 0;
    }
    acc += seg;
  }
  const end = raw.at(-1),
    tail = out.at(-1);
  if (Math.hypot(end[0] - tail[0], end[1] - tail[1]) > spacing * 0.35) out.push(end);
  return out;
}
