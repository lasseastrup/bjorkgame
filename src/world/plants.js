// Procedural plants and stones in the flora vertex format. Each function returns
// [{ geo, until }] from near to far.
import { Builder } from "../render/flora.js";
import { rng, clamp, lerp, smooth, TAU, noise2 } from "../core/math.js";

export const rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const fib = (i, n) => {
  const y = 1 - (2 * (i + 0.5)) / n,
    r = Math.sqrt(1 - y * y),
    a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};

const SPECIES = {
  beech: { h: 15, r: 0.42, bark: "#a59f90", barkTop: "#8c8a78", tile: 0, low: 5.4, wide: 4.3, blobs: 11, br: [2.0, 2.9], card: 1.28, dark: "#4a8434", light: "#86b042", tip: "#a9c552", spread: 0.95, lean: 0.4 },
  oak: { h: 11.5, r: 0.66, bark: "#7a6650", barkTop: "#6a5a48", tile: 1, low: 3.4, wide: 5.2, blobs: 12, br: [2.0, 2.8], card: 1.25, dark: "#4a7530", light: "#7a9c3c", tip: "#9db14e", spread: 1.15, lean: 0.7, gnarl: 1 },
  birch: { h: 12.5, r: 0.2, bark: "#ece7da", barkTop: "#d9cfbd", tile: 2, low: 3.6, wide: 2.3, blobs: 13, br: [1.15, 1.75], card: 1.0, dark: "#6f9a3e", light: "#a0be55", tip: "#c0ce70", spread: 0.8, lean: 0.9, barkTile: -3 },
  apple: { h: 5.6, r: 0.24, bark: "#75634f", barkTop: "#6a5a48", tile: 3, low: 1.9, wide: 2.3, blobs: 8, br: [1.1, 1.5], card: 0.8, dark: "#4a8038", light: "#82ac48", tip: "#a6c25a", spread: 1.1, lean: 0.35, gnarl: 0.7, fruit: { r: 0.115, dark: "#d8b43a", light: "#e2402c", n: 7 } },
  pear: { h: 6.2, r: 0.22, bark: "#6f6152", barkTop: "#63564a", tile: 3, low: 1.95, wide: 1.9, blobs: 8, br: [1.0, 1.4], card: 0.76, dark: "#3f7a40", light: "#7fae52", tip: "#a9c869", spread: 0.95, lean: 0.25, gnarl: 0.55, fruit: { r: 0.12, dark: "#b9b53a", light: "#f0dc58", neck: 1, n: 8 } },
  plum: { h: 5.0, r: 0.2, bark: "#5e4f49", barkTop: "#574a46", tile: 3, low: 1.75, wide: 2.2, blobs: 8, br: [1.05, 1.4], card: 0.74, dark: "#47713c", light: "#86a551", tip: "#b3a65c", spread: 1.1, lean: 0.4, gnarl: 0.8, fruit: { r: 0.098, dark: "#6a3f9c", light: "#a483d8", long: 1.22, n: 11 } },
  cherry: { h: 5.4, r: 0.22, bark: "#7a4c44", barkTop: "#69443d", tile: 0, low: 1.85, wide: 2.3, blobs: 8, br: [1.1, 1.5], card: 0.78, dark: "#3d7a35", light: "#83b04a", tip: "#aac65a", spread: 1.1, lean: 0.3, gnarl: 0.6, fruit: { r: 0.076, dark: "#a5122c", light: "#f03a48", twin: 1, n: 12 } },
};

/** Trees with something in them to eat. */
export const ORCHARD = ["apple", "pear", "plum", "cherry"];

/** Broad-leaved trees: a bent trunk, branches that reach for round masses of leaves. */
export function broadleaf(name, seed) {
  const s = SPECIES[name],
    fruits = []; // where they hang, seen from the foot of the tree
  const lods = [0, 1, 2].map((lod) => {
    const R = rng(seed * 977 + 13),
      b = new Builder();
    const H = s.h * R.range(0.92, 1.1),
      la = R() * TAU,
      bark = rgb(s.bark),
      barkTop = rgb(s.barkTop),
      dark = rgb(s.dark),
      light = rgb(s.light),
      tip = rgb(s.tip);
    const trunkAt = (t) => {
      const w = s.gnarl ?? 0.35;
      return [Math.cos(la) * s.lean * t * t + Math.sin(t * 7 + la) * 0.16 * w * t * 3, H * 0.86 * t, Math.sin(la) * s.lean * t * t + Math.cos(t * 6 + la * 2) * 0.16 * w * t * 3];
    };
    // Leaf masses
    const blobs = [];
    const cy = lerp(s.low, H, 0.52);
    for (let i = 0; i < s.blobs; i++) {
      const top = i === 0,
        t = i / s.blobs,
        a = la + i * 2.399963 + R.range(-0.3, 0.3),
        y = top ? H - s.br[0] * 0.9 : lerp(s.low + s.br[0] * 0.55, H - s.br[1] * 0.9, ((i * 0.618) % 1) ** 0.9),
        k = Math.sin(Math.PI * clamp((y - s.low) / (H - s.low) * 0.78 + 0.16)) ** 0.7,
        rad = top ? 0.2 : s.wide * s.spread * k * R.range(0.55, 0.8),
        base = trunkAt(clamp(y / (H * 0.86)));
      blobs.push({ c: [base[0] + Math.cos(a) * rad, y, base[2] + Math.sin(a) * rad], r: R.range(...s.br) * (top ? 0.95 : 0.82 + 0.3 * k), a, t });
    }
    // Trunk
    const seg = [7, 4, 2][lod],
      sides = [9, 6, 3][lod],
      pts = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        p = trunkAt(t);
      pts.push([p[0], p[1] - (i ? 0 : 0.35), p[2], s.r * (lerp(1, 0.24, t ** 0.85) + 0.75 * Math.exp(-p[1] * 1.7))]);
    }
    b.tube(pts, sides, (t) => mixc(bark, barkTop, t), { tile: s.barkTile ?? -2, ao: [0.62, 0.8], wob: lod ? 0 : 0.13 });
    if (lod < 2)
      blobs.slice(1, lod ? 6 : 10).forEach((o) => {
        const y0 = clamp((o.c[1] - s.br[0] * R.range(0.7, 1.3)) / (H * 0.86), s.low / H * 0.72, 0.92),
          p = trunkAt(y0),
          m = [lerp(p[0], o.c[0], 0.55), lerp(p[1], o.c[1], 0.36), lerp(p[2], o.c[2], 0.55)],
          r0 = s.r * lerp(0.5, 0.2, y0);
        b.tube([[...p, r0], [...m, r0 * 0.62], [o.c[0], o.c[1] + 0.1, o.c[2], r0 * 0.22]], lod ? 3 : 5, barkTop, { tile: s.barkTile ?? -2, ao: [0.6, 0.5] });
      });
    // Leaves
    const per = [30, 10, 3.4][lod],
      size = s.card * [1, 1.62, 2.7][lod];
    for (const [bi, o] of blobs.entries()) {
      const n = Math.max(3, Math.round(per * (o.r / s.br[1]) ** 1.6 * (bi ? 1 : 1.1)));
      for (let i = 0; i < n; i++) {
        const d = fib(i, n);
        const j = 0.24;
        const dir = unit([d[0] + R.range(-j, j), d[1] + R.range(-j, j), d[2] + R.range(-j, j)]);
        const depth = R.range(0.66, 0.94) * [1, 0.9, 0.72][lod];
        const p = add(o.c, [dir[0] * o.r * 1.08, dir[1] * o.r * 0.86, dir[2] * o.r * 1.08], depth);
        let buried = 0;
        for (const q of blobs) if (q !== o) buried = Math.max(buried, 1 - Math.hypot(p[0] - q.c[0], p[1] - q.c[1], p[2] - q.c[2]) / (q.r * 0.9));
        if (buried > 0.42 && lod < 2) continue;
        const out = unit([p[0], (p[1] - cy) * 1.1, p[2]]);
        const nn = unit([dir[0] * 0.75 + out[0] * 0.55, dir[1] * 0.75 + out[1] * 0.55 + 0.12, dir[2] * 0.75 + out[2] * 0.55]);
        const up = clamp((p[1] - s.low) / (H - s.low));
        const ao = clamp(0.40 + 0.34 * (dir[1] * 0.5 + 0.5) + 0.36 * up - 0.4 * Math.max(0, buried));
        const k = clamp(0.18 + 0.5 * (dir[1] * 0.5 + 0.5) + 0.32 * up + R.range(-0.14, 0.14));
        const c = k < 0.75 ? mixc(dark, light, k / 0.75) : mixc(light, tip, (k - 0.75) * 2.2);
        b.leaf(p, nn, size * R.range(0.82, 1.14), s.tile, c, ao, R(), 1, 0.62);
      }
      if (s.fruit && lod < 2 && bi) {
        const f = s.fruit,
          D = rgb(f.dark),
          L = rgb(f.light),
          put = (p, r, long = 1) => b.blob(p, long === 1 ? r * (lod ? 1.5 : 1) : [r, r * long, r].map((v) => v * (lod ? 1.5 : 1)), (n) => mixc(D, L, clamp(0.75 + n[1] * 0.5 + n[0] * 0.3)), { seg: lod ? 4 : 9, rings: lod ? 3 : 6, gloss: 0.5, flex: 0.8, fruit: true });
        for (let i = 0; i < (lod ? 3 : f.n); i++) {
          const d = fib((i * 3 + bi) % 17, 17),
            p = add(o.c, [d[0] * o.r * 1.12, d[1] * o.r * 0.9 - 0.12, d[2] * o.r * 1.12]);
          if (!lod) fruits.push(p);
          put(p, f.r, f.long);
          if (f.neck) put(add(p, [0, f.r * 0.95, 0]), f.r * 0.62, 1.2); // a pear is a ball with an idea
          if (f.twin && !lod) put(add(p, [f.r * 1.7, -f.r * 0.5, f.r * 0.4]), f.r);
        }
      }
    }
    return { geo: b.build(), until: [26, 72, 1e4][lod] };
  });
  return Object.assign(lods, { fruits });
}

export function spruce(seed, { h = 14, wide = 2.9, dark = "#1f4f3c", light = "#5d9a5c", bark = "#5c4636", snow = 0 } = {}) {
  return [0, 1, 2].map((lod) => {
    const R = rng(seed * 733 + 5),
      b = new Builder(),
      H = h * R.range(0.9, 1.12),
      D = rgb(dark),
      L = rgb(light),
      la = R() * TAU;
    const X = (y) => [Math.cos(la) * 0.25 * (y / H) ** 2, Math.sin(la) * 0.25 * (y / H) ** 2];
    const pts = [];
    const seg = [5, 3, 1][lod];
    for (let i = 0; i <= seg; i++) {
      const y = (H * i) / seg,
        x = X(y);
      pts.push([x[0], y - (i ? 0 : 0.3), x[1], 0.3 * (1 - (i / seg) * 0.92) + 0.22 * Math.exp(-y * 2)]);
    }
    b.tube(pts, [8, 5, 3][lod], rgb(bark), { ao: [0.6, 0.7] });
    const tiers = [14, 10, 7][lod];
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1),
        y = lerp(1.7, H - 0.75, t ** 0.92),
        r = (wide * (1 - t) ** 0.82 + 0.42) * R.range(0.92, 1.08),
        n = Math.round(lerp([10, 6, 5][lod], [5, 4, 3][lod], t)),
        x = X(y);
      for (let k = 0; k < n; k++) {
        const a = i * 1.31 + (k / n) * TAU + R.range(-0.16, 0.16),
          rr = r * R.range(0.82, 1.1),
          dx = Math.cos(a),
          dz = Math.sin(a),
          drop = rr * R.range(0.4, 0.56) + 0.12,
          w = rr * [0.52, 0.86, 1.05][lod] * (1 - t * 0.2);
        const o = [x[0] + dx * 0.05, y + 0.22 * rr, x[1] + dz * 0.05],
          e = [x[0] + dx * rr, y - drop + 0.3 * rr * 0.35, x[1] + dz * rr],
          sx = -dz * w,
          sz = dx * w,
          roll = R.range(-0.22, 0.22) * w - 0.10 * w;
        const nn = unit([dx * 0.78, 0.62, dz * 0.78]);
        const c = mixc(D, L, clamp(0.22 + 0.5 * t + R.range(-0.12, 0.2)));
        const v = [
          b.vert([o[0] - sx, o[1] + roll, o[2] - sz], nn, mixc(D, c, 0.35), 0.4 + 0.3 * t, { flex: 0.1, rnd: R(), trans: 0.25, card: [-1, -1, 0, 4] }),
          b.vert([e[0] - sx, e[1] + roll, e[2] - sz], nn, mixc(c, [1, 1, 1], snow), 0.78 + 0.22 * t, { flex: 0.9, rnd: R(), trans: 0.35, card: [1, -1, 0, 4] }),
          b.vert([e[0] + sx, e[1] - roll, e[2] + sz], nn, mixc(c, [1, 1, 1], snow), 0.78 + 0.22 * t, { flex: 0.9, rnd: R(), trans: 0.35, card: [1, 1, 0, 4] }),
          b.vert([o[0] + sx, o[1] - roll, o[2] + sz], nn, mixc(D, c, 0.35), 0.4 + 0.3 * t, { flex: 0.1, rnd: R(), trans: 0.25, card: [-1, 1, 0, 4] }),
        ];
        b.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      }
    }
    // The leader: two crossed sheets
    const x = X(H);
    for (const a of [0, 1.57]) {
      const dx = Math.cos(a) * 0.42,
        dz = Math.sin(a) * 0.42;
      const v = [
        [-1, -1, H - 1.15, -1],
        [-1, 1, H - 1.15, 1],
        [1, 1, H + 0.35, 1],
        [1, -1, H + 0.35, -1],
      ].map((q) => b.vert([x[0] + dx * q[3], q[2], x[1] + dz * q[3]], unit([dx * q[3], 0.7, dz * q[3]]), L, 1, { flex: 0.3, trans: 0.3, card: [q[0], q[1], 0, 4] }));
      b.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
    }
    return { geo: b.build(), until: [28, 78, 1e4][lod] };
  });
}

export function willow(seed) {
  return [0, 1, 2].map((lod) => {
    const R = rng(seed * 611 + 3),
      b = new Builder(),
      bark = rgb("#7d7058"),
      dark = rgb("#6d8a38"),
      light = rgb("#b4c456"),
      tip = rgb("#d8de80");
    const la = R() * TAU,
      fork = [Math.cos(la) * 0.5, 2.6, Math.sin(la) * 0.5];
    b.tube([[0, -0.4, 0, 0.95], [Math.cos(la) * 0.1, 0.6, Math.sin(la) * 0.1, 0.62], [...fork, 0.55]], [10, 6, 3][lod], bark, { ao: [0.6, 0.75], wob: lod ? 0 : 0.12 });
    const arms = 6,
      tops = [];
    for (let i = 0; i < arms; i++) {
      const a = la + (i / arms) * TAU + R.range(-0.3, 0.3),
        r = R.range(2.5, 3.3),
        h = R.range(5.4, 7.2);
      const e = [fork[0] + Math.cos(a) * r, h, fork[2] + Math.sin(a) * r];
      tops.push({ e, a });
      if (lod < 2) b.tube([[...fork, 0.34], [fork[0] + Math.cos(a) * r * 0.45, 2.6 + (h - 2.6) * 0.62, fork[2] + Math.sin(a) * r * 0.45, 0.2], [...e, 0.07]], lod ? 3 : 5, bark, { ao: [0.7, 0.55] });
    }
    tops.push({ e: [fork[0], 7.9, fork[2]], a: 0 });
    for (const { e } of tops) {
      const n = [16, 6, 2][lod];
      for (let i = 0; i < n; i++) {
        const d = fib(i, n);
        if (d[1] < -0.35) continue;
        const p = add(e, [d[0] * 1.7, d[1] * 0.95, d[2] * 1.7], R.range(0.6, 1)),
          nn = unit([d[0] + p[0] * 0.1, d[1] + 0.5, d[2] + p[2] * 0.1]);
        b.leaf(p, nn, [0.95, 1.5, 2.5][lod] * R.range(0.85, 1.15), 2, mixc(dark, light, clamp(0.45 + d[1] * 0.5 + R.range(-0.1, 0.1))), 0.62 + 0.35 * d[1], R(), 1, 0.7);
      }
    }
    // The curtain: ragged, longest where the arms reach out, lifted like a skirt here and there
    const rings = [[4.6, 6.2, 26], [3.7, 7.1, 18], [2.6, 7.6, 11], [5.3, 5.3, 16]].slice(0, lod === 2 ? 2 : 4);
    for (const [r, top, count] of rings) {
      const n = Math.round(count * [1, 0.62, 0.5][lod]);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + R.range(-0.16, 0.16),
          arm = 0.5 + 0.5 * Math.cos((a - la) * arms),
          rr = r * R.range(0.84, 1.1) * (0.9 + 0.14 * arm),
          x = fork[0] + Math.cos(a) * rr,
          z = fork[2] + Math.sin(a) * rr,
          y1 = top + R.range(-0.7, 0.5) + 0.5 * arm,
          y0 = Math.max(0.3, y1 - R.range(2.0, 3.9) - 1.7 * arm * R()),
          w = [0.86, 1.4, 1.9][lod] * R.range(0.75, 1.2),
          t = a + Math.PI / 2 + R.range(-0.6, 0.6),
          dx = Math.cos(t) * w,
          dz = Math.sin(t) * w,
          o = 1.04;
        const nn = unit([Math.cos(a), 0.35, Math.sin(a)]);
        b.sheet([x * o - dx, y0, z * o - dz], [x * o + dx, y0, z * o + dz], [x + dx * 0.8, y1, z + dz * 0.8], [x - dx * 0.8, y1, z - dz * 0.8], nn, 5, mixc(light, tip, R()), 0.72, R(), { flexLow: 2.6, flexHigh: 0.3, trans: 0.85, aoLow: 1 });
      }
    }
    return { geo: b.build(), until: [28, 75, 1e4][lod] };
  });
}

export function deadTree(seed) {
  return [0, 1].map((lod) => {
    const R = rng(seed * 401 + 9),
      b = new Builder(),
      bark = rgb("#6b6258"),
      top = rgb("#8d8478"),
      H = R.range(5.5, 8);
    const grow = (p, d, len, r, dep) => {
      const pts = [[...p, r]];
      let q = p,
        dir = d;
      const n = dep === 0 ? 4 : 3;
      for (let i = 1; i <= n; i++) {
        dir = unit([dir[0] + R.range(-0.32, 0.32), dir[1] + R.range(-0.1, 0.2), dir[2] + R.range(-0.32, 0.32)]);
        q = add(q, dir, len / n);
        pts.push([...q, r * lerp(1, 0.22, i / n)]);
        if (dep < (lod ? 1 : 2) && i > (dep ? 0 : 1))
          for (let k = 0; k < 2; k++) {
            const a = R() * TAU;
            grow(q, unit([dir[0] * 0.5 + Math.cos(a), dir[1] * 0.4 + 0.35, dir[2] * 0.5 + Math.sin(a)]), len * R.range(0.35, 0.55), r * 0.42, dep + 1);
          }
      }
      b.tube(pts, dep ? (lod ? 3 : 4) : lod ? 5 : 8, (t) => mixc(bark, top, dep * 0.3 + t * 0.4), { ao: [0.65, 0.95], flex: 0, flexEnd: dep * 0.3, wob: dep || lod ? 0 : 0.2 });
      if (dep >= 1) b.leaf(add(q, dir, 0.3), unit([dir[0], 0.6, dir[2]]), len * 0.5, 7, top, 0.9, 0.5, 0.6, 0);
    };
    grow([0, -0.3, 0], [0, 1, 0], H, 0.4, 0);
    return { geo: b.build(), until: [35, 1e4][lod] };
  });
}

/** Hazel, rose hip, elder, heather: heaps of leaf clumps with optional dots of colour. */
export function bush(seed, { size = 1, tall = 1, dark = "#3b7030", light = "#8db844", tip = "#c2d65c", dots = null, dotSize = 0.09, dotCount = 26, dotRound = 5, tile = 3, card = 0.62, until = [22, 55, 150], flat = 1 } = {}) {
  const fruits = [];
  const lods = [0, 1, 2].map((lod) => {
    const R = rng(seed * 313 + 7),
      b = new Builder(),
      D = rgb(dark),
      L = rgb(light),
      T = rgb(tip),
      blobs = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + R(),
        r = i ? R.range(0.45, 0.75) * size : 0;
      blobs.push({ c: [Math.cos(a) * r, size * tall * (i ? R.range(0.35, 0.55) : 0.68), Math.sin(a) * r], r: size * R.range(0.55, 0.75) });
    }
    for (const [bi, o] of blobs.entries()) {
      const n = [17, 6, 2][lod];
      for (let i = 0; i < n; i++) {
        const d = fib(i + bi, n + 5);
        const p = add(o.c, [d[0] * o.r, d[1] * o.r * tall * flat, d[2] * o.r], R.range(0.6, 0.9));
        if (p[1] < 0.08) p[1] = 0.08 + R() * 0.1;
        const up = clamp(p[1] / (size * tall * 1.3)),
          nn = unit([d[0] + p[0] * 0.5, d[1] * 0.8 + 0.4, d[2] + p[2] * 0.5]),
          k = clamp(0.2 + 0.7 * up + R.range(-0.15, 0.15));
        b.leaf(p, nn, card * size * [1, 1.6, 2.5][lod] * R.range(0.85, 1.15), tile, k < 0.7 ? mixc(D, L, k / 0.7) : mixc(L, T, (k - 0.7) * 2.5), 0.45 + 0.55 * up, R(), 0.8, 0.55);
      }
      if (dots && lod < 2)
        for (let i = 0; i < dotCount / 5 / (lod ? 2 : 1); i++) {
          const d = fib((i * 2 + bi) % 13, 13);
          if (d[1] < -0.25) continue;
          const p = add(o.c, [d[0] * o.r * 1.12, d[1] * o.r * tall * flat * 1.1 + 0.04, d[2] * o.r * 1.12]);
          if (!lod) fruits.push(p);
          b.blob(p, dotSize * (lod ? 1.5 : 1), rgb(dots), { seg: lod ? 4 : dotRound, rings: lod || dotRound < 6 ? 3 : 5, gloss: 0.25, flex: 0.8, trans: 0.4, ao: [0.75, 1], fruit: true });
        }
    }
    return { geo: b.build(), until: until[lod] };
  });
  return Object.assign(lods, { fruits });
}

export function fern(seed) {
  return [0, 1].map((lod) => {
    const R = rng(seed * 119 + 1),
      b = new Builder(),
      n = [9, 5][lod],
      D = rgb("#2f6a2a"),
      L = rgb("#8abb42");
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R.range(-0.2, 0.2),
        len = R.range(0.75, 1.1),
        w = len * [0.34, 0.5][lod],
        dx = Math.cos(a),
        dz = Math.sin(a),
        seg = lod ? 2 : 4,
        c = mixc(D, L, R.range(0.45, 0.9));
      let prev = null;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg,
          r = len * t,
          y = 0.62 * len * Math.sin(t * 2.25) + 0.02,
          nn = unit([dx * -0.3 + dx * t * 0.9, 0.9, dz * -0.3 + dz * t * 0.9]);
        const row = [-1, 1].map((s) => b.vert([dx * r - dz * w * s, y - 0.03, dz * r + dx * w * s], nn, mixc(D, c, 0.3 + 0.7 * t), 0.45 + 0.55 * t, { flex: t * 0.8, rnd: R(), trans: 0.7, card: [t * 2 - 1, s, 0, 6] }));
        if (prev) b.idx.push(prev[0], row[0], row[1], prev[0], row[1], prev[1]);
        prev = row;
      }
    }
    return { geo: b.build(), until: [16, 42][lod] };
  });
}

export function reeds(seed, cattail = false) {
  return [0, 1].map((lod) => {
    const R = rng(seed * 71 + 2),
      b = new Builder(),
      n = [15, 7][lod],
      D = rgb(cattail ? "#4d7a34" : "#7d8a42"),
      L = rgb(cattail ? "#97b34c" : "#c8c06a");
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        r = Math.sqrt(R()) * 0.55,
        h = R.range(1.4, 2.3) * (cattail ? 0.85 : 1),
        l = R.range(0.15, 0.55),
        a2 = R() * TAU,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const e = [x + Math.cos(a2) * l, h, z + Math.sin(a2) * l];
      b.blade([x, -0.25, z], e, lod ? 0.1 : 0.055, unit([Math.cos(a2 + 1.5), 0.3, Math.sin(a2 + 1.5)]), (t) => mixc(D, L, t), { mid: [x, h * 0.6, z], seg: lod ? 2 : 4, flex: 1.6, trans: 0.5, ao: [0.4, 1], round: 0.45 });
      if (!cattail && i % 2 === 0) for (let k = 0; k < (lod ? 1 : 3); k++) b.blade(add(e, [0, -0.12 + k * 0.05, 0]), add(e, [Math.cos(a2 + k) * 0.13, 0.24, Math.sin(a2 + k) * 0.13]), 0.075, [0, 0.4, 1], rgb("#a98a6a"), { seg: 1, flex: 1.6, ao: [0.9, 1] });
      if (cattail && i % 4 === 0) {
        b.tube([[x, 0, z, 0.012], [x, h * 1.02, z, 0.01]], 3, D, { tile: -1, flexEnd: 1 });
        b.tube([[x, h * 0.98, z, 0.02], [x, h * 1.0, z, 0.045], [x, h * 1.16, z, 0.045], [x, h * 1.18, z, 0.01], [x, h * 1.3, z, 0.005]], lod ? 4 : 6, rgb("#6b4226"), { tile: -1, flex: 1, ao: [0.8, 1] });
      }
    }
    return { geo: b.build(), until: [20, 70][lod] };
  });
}

/** A leaf or petal with a crease down the middle. `at(t)` → [middle, half width, side, normal], `colour(t, s)`. */
function creased(b, seg, at, colour, { fold = 0.2, lift = 0.35, flex = 0.6, trans = 0.7, ao = [0.6, 1], rnd = 0, gloss = 0.1 } = {}) {
  const start = b.count;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg,
      [m, w, side, n] = at(t);
    for (const s of [-1, 0, 1]) {
      const p = add(add(m, side, s * w), n, s ? w * fold : 0);
      b.vert(p, unit(add(n, side, -s * lift)), colour(t, s), ao[0] + (ao[1] - ao[0]) * t, { flex: flex * t, trans, rnd, gloss });
    }
  }
  for (let i = 0; i < seg; i++)
    for (const k of [0, 1]) {
      const a = start + i * 3 + k;
      b.idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
}
/** Half width of a heart-shaped leaf along its length: a thin stalk, a broad heart, a long tip. */
const HEART = [[0, 0.03], [0.13, 0.03], [0.17, 0.62], [0.24, 0.92], [0.34, 1], [0.48, 0.95], [0.62, 0.8], [0.76, 0.56], [0.88, 0.3], [1, 0]];
const along = (table, t) => {
  let i = 1;
  while (i < table.length - 1 && t > table[i][0]) i++;
  const [a, b] = [table[i - 1], table[i]];
  return lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0])));
};
/** Two varieties: one that looks at you and one that looks at its feet. */
export function sunflower(seed) {
  const shy = seed % 2 === 0;
  const near = [0, 1, 2, 3].map((lod) => {
    const R = rng(seed * 57 + 4),
      b = new Builder(),
      H = shy ? 2.02 : 2.25,
      G1 = rgb("#558f38"),
      G2 = rgb("#90bc4a"),
      rib = rgb("#bcd474"),
      bow = shy ? 0.1 : 0.03;
    const stem = [[0, -0.1, 0, 0.05], [0.03 + bow * 0.4, H * 0.5, 0, 0.042], [bow, H * 0.88, -0.03, 0.034], [bow * 0.6, H * 0.985, 0.0, 0.031], [0, H + 0.02, 0.075, 0.036]];
    b.tube(lod === 3 ? [stem[0], stem[1], stem[3]] : lod === 2 ? [stem[0], stem[1], stem[2], stem[4]] : stem, [8, 6, 4, 3][lod], (t) => mixc(G1, G2, t), { tile: -1, flexEnd: 0.5, ao: [0.55, 1], trans: 0.8 });
    // Heart-shaped leaves
    const n = [8, 7, 5, 3][lod];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R() + seed,
        y = lerp(0.35, H * 0.82, i / n),
        l = lerp(0.62, 0.38, i / n),
        d = [Math.cos(a), 0, Math.sin(a)],
        side = [-d[2], 0, d[0]],
        tone = R.range(-0.12, 0.12);
      if (lod < 2)
        creased(
          b,
          lod ? 5 : 9,
          (k) => {
            const t = lod ? [0, 0.15, 0.26, 0.5, 0.76, 1][Math.round(k * 5)] : HEART[Math.round(k * 9)][0],
              h = lerp(0.2, 0.1, i / n); // up from the stem, over, and down at the tip
            return [[d[0] * l * t, y + h * Math.sin(Math.PI * t ** 0.8) - t * t * 0.13, d[2] * l * t], l * 0.36 * along(HEART, t) + 0.001, side, unit([d[0] * (t - 0.4) * 0.7, 1, d[2] * (t - 0.4) * 0.7])];
          },
          (t, s) => (s ? mixc(G1, G2, clamp(0.35 + t * 0.45 + tone)) : mixc(rib, G2, t * 0.7)),
          { fold: 0.26, lift: 0.5, flex: 1, trans: 0.7, ao: [0.5, 0.98], rnd: R() },
        );
      else b.blade([0, y, 0], [d[0] * l, y - 0.08, d[2] * l], l * 0.72, [0, 1, 0], (t) => mixc(G1, G2, 0.3 + t * 0.6), { mid: [d[0] * l * 0.55, y + 0.22, d[2] * l * 0.55], seg: lod === 3 ? 1 : 3, flex: 1.0, trans: 0.7, ao: [0.55, 0.95] });
    }
    // The head: its own little coordinate system, x to the side, y up along the face, z out of it
    const F = unit([0, shy ? -0.34 : 0.03, 1]),
      U = unit([0, F[2], -F[1]]),
      C = [0, H + 0.03, 0.12],
      put = (x, y, z) => [C[0] + x, C[1] + U[1] * y + F[1] * z, C[2] + U[2] * y + F[2] * z],
      turn = (x, y, z) => [x, U[1] * y + F[1] * z, U[2] * y + F[2] * z],
      R0 = shy ? 0.145 : 0.16,
      petals = [19, 14, 12, 8][lod],
      root = rgb("#ee860f"),
      gold = rgb("#ffb913"),
      tip = rgb("#ffdc3a");
    for (const layer of lod > 1 ? [0] : [0, 1])
      for (let i = 0; i < petals; i++) {
        const a = ((i + layer * 0.5 + R.range(-0.16, 0.16)) / petals) * TAU,
          x = Math.cos(a),
          y = Math.sin(a),
          l = (layer ? 0.355 : 0.41) * R.range(0.9, 1.1) * (shy ? 0.92 : 1),
          curl = R.range(-0.05, 0.035) + layer * 0.03,
          warm = R.range(-0.1, 0.1);
        const colour = (t) => (t < 0.35 ? mixc(root, gold, clamp(t / 0.35 + warm)) : mixc(gold, tip, clamp((t - 0.35) / 0.65 + warm)));
        if (lod < 2) {
          const r0 = R0 * 0.55,
            w = (lod ? 0.066 : 0.052) * R.range(0.9, 1.1),
            twist = R.range(-0.35, 0.35);
          creased(
            b,
            lod ? 2 : 4,
            (t) => {
              const r = lerp(r0, l, t);
              return [put(x * r, y * r, 0.012 * layer + 0.07 * t * (1 - t) + curl * t * t), w * Math.sin(Math.PI * (0.16 + 0.83 * t ** 0.85)) ** 0.75 + 0.001, turn(-y * Math.cos(twist * t), x * Math.cos(twist * t), Math.sin(twist * t)), turn(x * (0.35 - t * 0.7 - curl * 3), y * (0.35 - t * 0.7 - curl * 3), 1)];
            },
            colour,
            { fold: 0.3, lift: 0.45, flex: 0.6, trans: 0.95, ao: [0.66, 1], rnd: R(), gloss: 0 },
          );
        } else b.blade(put(x * R0 * 0.3, y * R0 * 0.3, 0), put(x * l, y * l, R.range(-0.03, 0.02)), 0.19 * (lod === 3 ? 1.3 : 1), F, colour, { seg: 1, flex: 0.6, trans: 0.95, ao: [0.75, 1], round: 0.6, gloss: 0 });
      }
    // The middle: a dome. The shader draws the seeds on it (tile -5, the corner says where)
    const seg = [22, 14, 9, 6][lod],
      rings = [4, 3, 2, 1][lod],
      start = b.count,
      brown = rgb("#6b3c18");
    b.vert(put(0, 0, 0.066), F, brown, 1, { flex: 0.5, card: [0, 0, 0, -5] });
    for (let i = 1; i <= rings; i++)
      for (let k = 0; k <= seg; k++) {
        const r = i / rings,
          a = (k / seg) * TAU,
          x = Math.cos(a),
          y = Math.sin(a);
        b.vert(put(x * R0 * r * 1.04, y * R0 * r * 1.04, 0.066 * Math.sqrt(Math.max(0, 1 - r * r * 0.96))), unit(turn(x * r * 0.9, y * r * 0.9, 1 - r * 0.45)), brown, lerp(1, 0.85, r), { flex: 0.5, card: [x * r, y * r, 0, -5] });
      }
    for (let k = 0; k < seg; k++) b.idx.push(start, start + 1 + k, start + 2 + k);
    for (let i = 0; i < rings - 1; i++)
      for (let k = 0; k < seg; k++) {
        const p = start + 1 + i * (seg + 1) + k,
          q = p + seg + 1;
        b.idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    // Behind it
    b.blob(put(0, 0, -0.045), [R0 * 0.98, R0 * 0.98, 0.055], G1, { seg: [12, 8, 6, 5][lod], rings: [5, 4, 3, 3][lod], flex: 0.5 });
    if (lod < 2)
      for (let i = 0; i < 11; i++) {
        const a = ((i + 0.3) / 11) * TAU,
          x = Math.cos(a),
          y = Math.sin(a);
        b.blade(put(x * R0 * 0.72, y * R0 * 0.72, -0.05), put(x * 0.245, y * 0.245, -0.075 + R.range(-0.02, 0.02)), 0.085, turn(x * 0.2, y * 0.2, -1), (t) => mixc(G1, G2, t), { seg: 2, flex: 0.55, trans: 0.6, ao: [0.6, 0.95], round: 0.7 });
      }
    return { geo: b.build(), until: [6.5, 15, 36, 80][lod] };
  });
  // From the hill and from the sky a field of them still has to shine: a golden cap on two crossed bunches of leaves
  const b = new Builder(),
    H = shy ? 2.02 : 2.25,
    gold = rgb("#ffc21c");
  b.blob([0, H + 0.02, 0.05], [0.44, 0.3, 0.36], (n) => (n[2] > 0.8 ? rgb("#6b3c18") : gold), { seg: 5, rings: 2, trans: 0.95, ao: [0.8, 1] });
  for (const a of [0.4, 1.97]) b.blade([0, -0.1, 0], [0, H * 0.9, 0], 0.46, [Math.sin(a), 0.7, Math.cos(a)], (t) => mixc(rgb("#4a7f34"), rgb("#9cbc48"), t), { seg: 2, trans: 0.6, ao: [0.5, 1], round: 0.5 });
  return [...near, { geo: b.build(), until: 1e4 }];
}

const FLOWERS = {
  daisy: { petals: 13, len: 0.075, w: 0.03, c0: "#fffdf4", c1: "#ffffff", mid: "#f7c52c", h: 0.36, cup: 0.15 },
  poppy: { petals: 5, len: 0.085, w: 0.11, c0: "#3a0d10", c1: "#ef3b22", mid: "#23161a", h: 0.46, cup: 0.55 },
  cornflower: { petals: 9, len: 0.06, w: 0.035, c0: "#2b3fb0", c1: "#4d74f2", mid: "#5c2f96", h: 0.46, cup: 0.7 },
  buttercup: { petals: 5, len: 0.045, w: 0.05, c0: "#f2b707", c1: "#ffdf2e", mid: "#dba312", h: 0.32, cup: 0.6 },
  anemone: { petals: 7, len: 0.062, w: 0.036, c0: "#f6eef6", c1: "#ffffff", mid: "#eedc62", h: 0.19, cup: 0.3 },
  bluebell: { petals: 6, len: 0.055, w: 0.04, c0: "#6a5fd0", c1: "#8f86f2", mid: "#f4ee9c", h: 0.3, cup: 1.4 },
  clover: { petals: 14, len: 0.045, w: 0.022, c0: "#b44a94", c1: "#f08cc6", mid: "#d2559f", h: 0.22, cup: 1.05 },
  alpine: { petals: 5, len: 0.05, w: 0.045, c0: "#f2e9ff", c1: "#5b8df0", mid: "#f6e05a", h: 0.13, cup: 0.3 },
  thrift: { petals: 12, len: 0.04, w: 0.026, c0: "#d86aa0", c1: "#f7a3c6", mid: "#c65590", h: 0.2, cup: 1.0 },
};
export const FLOWER_NAMES = Object.keys(FLOWERS);
/** A little family of three to five flowers on their own stems. */
export function flower(name, seed) {
  const f = FLOWERS[name];
  return [0, 1].map((lod) => {
    const R = rng(seed * 91 + name.length),
      b = new Builder(),
      G1 = rgb("#3f7a30"),
      G2 = rgb("#7fae44"),
      n = 4;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(),
        r = i ? R.range(0.1, 0.26) : 0,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        h = f.h * R.range(0.75, 1.15),
        t = R.range(0.1, 0.45),
        ta = R() * TAU,
        N = unit([Math.cos(ta) * t, 1, Math.sin(ta) * t]),
        s = R.range(0.9, 1.2) * (lod ? 1.25 : 1.1),
        e = [x + Math.cos(ta) * 0.04, h, z + Math.sin(ta) * 0.04];
      b.blade([x, 0, z], e, lod ? 0.02 : 0.013, unit([Math.cos(a), 0.2, Math.sin(a)]), (q) => mixc(G1, G2, q), { seg: lod ? 1 : 2, flex: 0.6, ao: [0.5, 1], round: 0.05 });
      if (!lod) b.blade([x, 0.01, z], [x + Math.cos(a) * 0.1, h * 0.45, z + Math.sin(a) * 0.1], 0.035, unit([-Math.cos(a), 0.6, -Math.sin(a)]), G2, { seg: 2, flex: 0.5, ao: [0.5, 1] });
      const s1 = unit([N[1], -N[0], 0.001]),
        s2 = [N[1] * s1[2] - N[2] * s1[1], N[2] * s1[0] - N[0] * s1[2], N[0] * s1[1] - N[1] * s1[0]],
        pc = lod ? Math.min(6, f.petals) : f.petals;
      for (let k = 0; k < pc; k++) {
        const q = (k / pc) * TAU + R.range(-0.06, 0.06),
          d = [0, 1, 2].map((j) => s1[j] * Math.cos(q) + s2[j] * Math.sin(q)),
          out = f.len * s,
          up = out * f.cup;
        const p1 = [0, 1, 2].map((j) => e[j] + d[j] * out + N[j] * up);
        const m = [0, 1, 2].map((j) => e[j] + d[j] * out * 0.6 + N[j] * up * 0.3);
        b.blade(e, p1, f.w * s * (lod ? 1.7 : 1), unit([N[0] - d[0] * f.cup * 0.5, N[1], N[2] - d[2] * f.cup * 0.5]), (q2) => mixc(rgb(f.c0), rgb(f.c1), clamp(q2 * 2.2)), { mid: m, seg: lod ? 1 : 2, flex: 0.7, trans: 0.95, ao: [0.85, 1], round: 0.6 });
      }
      b.blob([0, 1, 2].map((j) => e[j] + N[j] * 0.008), [0.021 * s, 0.013 * s, 0.021 * s], rgb(f.mid), { seg: lod ? 4 : 6, rings: 3, flex: 0.7, ao: [0.9, 1] });
    }
    return { geo: b.build(), until: [11, 40][lod] };
  });
}

export function mushroom(kind, seed) {
  const def = { fly: ["#e23522", "#c51f16", "#fff8ea"], brown: ["#a4672f", "#7a4820", "#f3e3c4"], blue: ["#5bd6e8", "#2b86d8", "#d9f7ff"] }[kind];
  return [0, 1].map((lod) => {
    const R = rng(seed * 23 + kind.length),
      b = new Builder(),
      c0 = rgb(def[0]),
      c1 = rgb(def[1]),
      st = rgb(def[2]);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.2 + R(),
        r = i ? R.range(0.16, 0.24) : 0,
        s = i ? R.range(0.4, 0.68) : 1,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        h = 0.22 * s,
        w = 0.15 * s;
      b.tube([[x, -0.03, z, 0.042 * s], [x, h * 0.4, z, 0.03 * s], [x, h, z, 0.028 * s]], lod ? 5 : 8, st, { tile: -1, ao: [0.55, 0.85] });
      if (kind === "fly" && !lod) b.blob([x, h * 0.72, z], [0.05 * s, 0.012 * s, 0.05 * s], st, { seg: 8, rings: 3 });
      b.blob([x, h - 0.01 * s, z], [w, w * 0.78, w], (n) => mixc(c1, c0, clamp(n[1])), { seg: lod ? 7 : 12, rings: lod ? 3 : 5, to: Math.PI * 0.5, gloss: 0.4, trans: kind === "blue" ? 0.6 : 0.15 });
      b.blob([x, h - 0.01 * s, z], [w * 0.98, 0.02 * s, w * 0.98], mixc(st, c1, 0.12), { seg: lod ? 7 : 12, rings: 2, from: Math.PI * 0.5, ao: [0.45, 0.6] });
      if (kind !== "brown")
        for (let k = 0; k < (lod ? 4 : 9); k++) {
          const p = 0.25 + 1.05 * ((k * 0.618) % 1),
            q = k * 2.4,
            n = [Math.sin(p) * Math.cos(q), Math.cos(p), Math.sin(p) * Math.sin(q)];
          b.blob([x + n[0] * w, h - 0.01 * s + n[1] * w * 0.78, z + n[2] * w], [0.02 * s, 0.012 * s, 0.02 * s], [1, 0.98, 0.92], { seg: 5, rings: 3 });
        }
    }
    return { geo: b.build(), until: [14, 45][lod] };
  });
}

export function lily(seed) {
  return [0, 1].map((lod) => {
    const R = rng(seed * 37 + 6),
      b = new Builder();
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        r = i ? R.range(0.4, 0.95) : 0,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        s = R.range(0.24, 0.38),
        cut = R() * TAU,
        n = lod ? 8 : 16,
        c = mixc(rgb("#3f8a3c"), rgb("#86b84a"), R());
      const m = b.vert([x, 0.03, z], [0, 1, 0], c, 0.9, { gloss: 0.45, flex: 0.06 });
      const ring = [];
      for (let k = 0; k <= n; k++) {
        const q = cut + 0.16 + (k / n) * (TAU - 0.32);
        ring.push(b.vert([x + Math.cos(q) * s, 0.028 + 0.018 * Math.sin(k * 1.7), z + Math.sin(q) * s], [Math.cos(q) * 0.15, 1, Math.sin(q) * 0.15], mixc(c, rgb("#a5c65a"), 0.5), 1, { gloss: 0.45, flex: 0.06 }));
      }
      for (let k = 0; k < n; k++) b.idx.push(m, ring[k + 1], ring[k]);
      if (i === 0 || i === 3)
        for (let layer = 0; layer < (lod ? 1 : 3); layer++)
          for (let k = 0; k < 8; k++) {
            const q = (k + layer * 0.5) * (TAU / 8),
              l = 0.13 - layer * 0.028,
              u = 0.05 + layer * 0.045;
            b.blade([x, 0.04, z], [x + Math.cos(q) * l, 0.04 + u, z + Math.sin(q) * l], 0.06, unit([Math.cos(q) * -0.4, 1, Math.sin(q) * -0.4]), (t) => mixc(rgb("#f7c6dd"), rgb("#fffafc"), t), { seg: 2, flex: 0.06, trans: 0.6 });
          }
      if (i === 0 || i === 3) b.blob([x, 0.085, z], [0.03, 0.025, 0.03], rgb("#f6c63a"), { seg: 6, rings: 3 });
    }
    return { geo: b.build(), until: [18, 80][lod] };
  });
}

/** Boulders: squashed balls pushed about by noise, flat-ish on top so a child can stand there. */
export function stone(seed, { flat = 0.72, colour = "#8f8a82", light = "#b9b1a4", moss = 0 } = {}) {
  return [0, 1, 2].map((lod) => {
    const b = new Builder(),
      seg = [18, 11, 7][lod],
      rings = [12, 7, 4][lod],
      o = seed * 17.3;
    const A = rgb(colour),
      B = rgb(light),
      M = rgb("#5d7a34");
    const f = (n) => {
      let r = 1 + 0.32 * noise2(n[0] * 1.4 + o, n[2] * 1.4 + n[1]) + 0.16 * noise2(n[0] * 3.1 + o, n[2] * 3.1 - n[1] * 2);
      // Chip a few flat faces
      for (let i = 0; i < 6; i++) {
        const d = fib(i, 6),
          k = n[0] * d[0] + n[1] * d[1] + n[2] * d[2],
          cut = 0.78 + 0.12 * Math.sin(o + i * 2);
        if (k * r > cut) r = lerp(r, cut / k, 0.8);
      }
      return r;
    };
    const start = b.count;
    b.blob([0, 0.28 * flat, 0], [1, flat, 1], A, { seg, rings, tile: -4, push: f, ao: [0.42, 1.05] });
    // Recompute normals from the pushed surface
    const P = b.pos,
      N = new Float32Array(P.length);
    for (let i = 0; i < b.idx.length; i += 3) {
      const [p, q, r] = [b.idx[i] * 3, b.idx[i + 1] * 3, b.idx[i + 2] * 3];
      const u = [P[q] - P[p], P[q + 1] - P[p + 1], P[q + 2] - P[p + 2]],
        v = [P[r] - P[p], P[r + 1] - P[p + 1], P[r + 2] - P[p + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const k of [p, q, r]) for (let j = 0; j < 3; j++) N[k + j] += n[j];
    }
    // Weld the seam
    for (let i = 0; i <= rings; i++) {
      const a = (start + i * (seg + 1)) * 3,
        c = (start + i * (seg + 1) + seg) * 3;
      for (let j = 0; j < 3; j++) N[a + j] = N[c + j] = N[a + j] + N[c + j];
    }
    for (let i = 0; i < P.length / 3; i++) {
      const n = unit([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]);
      if (n[0] * b.nor[i * 3] + n[1] * b.nor[i * 3 + 1] + n[2] * b.nor[i * 3 + 2] < 0) n.forEach((_, j) => (n[j] *= -1));
      b.nor.splice(i * 3, 3, ...n);
      let c = mixc(A, B, clamp(n[1] * 0.7 + 0.35 + 0.3 * noise2(P[i * 3] * 2 + o, P[i * 3 + 2] * 2)));
      if (moss) c = mixc(c, M, moss * smooth(0.45, 0.85, n[1] + 0.35 * noise2(P[i * 3] * 3, P[i * 3 + 2] * 3 + o)));
      b.col[i * 4] = c[0];
      b.col[i * 4 + 1] = c[1];
      b.col[i * 4 + 2] = c[2];
    }
    return { geo: b.build(), until: [20, 60, 400][lod] };
  });
}

export function log(seed) {
  return [0, 1].map((lod) => {
    const R = rng(seed * 61 + 8),
      b = new Builder(),
      L = 3.4,
      r = 0.36;
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      pts.push([(t - 0.5) * L, 0.26 + 0.05 * Math.sin(t * 5), 0.12 * Math.sin(t * 4 + seed), r * (1 - 0.2 * t) * R.range(0.95, 1.06)]);
    }
    b.tube(pts, lod ? 7 : 12, rgb("#7b6a55"), { ao: [0.75, 0.75], rnd: -1 });
    for (const e of [0, 5]) {
      const p = pts[e];
      b.blob([p[0], p[1], p[2]], [0.03, p[3] * 0.98, p[3] * 0.98], (n) => mixc(rgb("#e0bf8a"), rgb("#a87c4c"), clamp(Math.sin(Math.hypot(n[1], n[2]) * 16) * 0.5 + 0.5)), { seg: lod ? 7 : 12, rings: lod ? 3 : 6 });
    }
    b.tube([[0.4, 0.4, 0.1, 0.12], [0.65, 0.75, 0.3, 0.07], [0.7, 0.95, 0.34, 0.05]], 5, rgb("#7b6a55"), { cap: true, rnd: -1 });
    for (let i = 0; i < (lod ? 5 : 16); i++) {
      const x = R.range(-1.5, 1.5),
        a = R.range(-0.9, 0.9);
      b.leaf([x, 0.26 + Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92], unit([0, Math.cos(a), Math.sin(a)]), R.range(0.12, 0.24) * (lod ? 1.6 : 1), 3, mixc(rgb("#4d7a2c"), rgb("#9cbf4a"), R()), 0.8, R(), 0.1, 0.3);
    }
    return { geo: b.build(), until: [22, 80][lod] };
  });
}

export function stump(seed) {
  return [0, 1].map((lod) => {
    const b = new Builder();
    b.tube([[0, -0.2, 0, 0.72], [0, 0.1, 0, 0.52], [0, 0.5, 0, 0.42]], lod ? 7 : 14, rgb("#77654f"), { ao: [0.55, 0.9], wob: 0.16, rnd: -1 });
    b.blob([0, 0.5, 0], [0.42, 0.03, 0.42], (n) => mixc(rgb("#ecd09c"), rgb("#b98d58"), clamp(Math.sin(Math.hypot(n[0], n[2]) * 22) * 0.5 + 0.5)), { seg: lod ? 7 : 14, rings: lod ? 2 : 8, to: Math.PI * 0.5 });
    return { geo: b.build(), until: [22, 70][lod] };
  });
}
