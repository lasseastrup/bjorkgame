// The island. Everything that knows "where things are" lives here: height, regions,
// paths, water and the surface types painted on the ground. Pure data and maths, shared
// by the bake tool, the tests and the game.
//
// Axes: +x east, +z south, y up. One unit is one metre. Sea level is y = 0.
import { clamp, lerp, smooth, fbm, noise2, ridge, spline2, smin, TAU, rng } from "../core/math.js";

export const SIZE = 512; // metres covered by the baked maps
export const RES = 1024; // height / splat resolution
export const HALF = SIZE / 2;

export const REGIONS = {
  hill: { x: 0, z: 0, r: 52, reach: 1.0, title: "Holgers Høj" },
  forest: { x: -122, z: 30, r: 70, reach: 1.05, title: "Bøgeskoven" },
  meadow: { x: 88, z: 112, r: 66, reach: 1.05, title: "Solmarken" },
  beach: { x: 178, z: 10, r: 66, reach: 1.0, title: "Stranden" },
  bog: { x: 116, z: -98, r: 58, reach: 0.95, title: "Mosen" },
  mountain: { x: -98, z: -118, r: 80, reach: 1.05, title: "Himmelbjerget" },
  dark: { x: 10, z: -166, r: 56, reach: 0.9, title: "Mørkeskoven" },
};
export const REGION_IDS = Object.keys(REGIONS);

/** Important places. Heights are looked up on the ground when needed. */
export const PLACES = {
  shop: { x: 0, z: -4 },
  shopDoor: { x: 0, z: 3 },
  hq: { x: 11.6, z: -10, yaw: -0.16 }, // the monster catchers: it looks like a muffin
  hillTop: { x: 0, z: 0 },
  noseCave: { x: 38, z: 4 },
  forestGlade: { x: -126, z: 26, r: 17 },
  swing: { x: -101, z: 52 },
  squirrel: { x: -102.5, z: 27.2, r: 5 },
  cliff: { x: -188, z: 26 },
  lake: { x: -38, z: 100, rx: 27, rz: 20, y: 3 },
  field: { x: 100, z: 120, w: 60, d: 42 },
  windmill: { x: 54, z: 130 },
  farm: { x: 48, z: 98 },
  lighthouse: { x: 190, z: -46 },
  jetty: { x: 200, z: 8 },
  toes: { x: 193, z: 54 },
  bubbleIsle: { x: 246, z: 22, r: 7 },
  bogStage: { x: 122, z: -102, r: 10 },
  bogHut: { x: 88, z: -78 },
  plateau: { x: -94, z: -106, r: 15, y: 44 },
  peak: { x: -110, z: -134 },
  gate: { x: 12, z: -118 },
  ruin: { x: 10, z: -174, r: 18 },
  spring: { x: -64, z: -80 },
  factory: { x: 440, z: -70 },
};

const PATH_DEFS = [
  // [x, z] or [x, z, y] when the path itself decides the height.
  { id: "ramp", w: 1.7, pts: [[0, 9, 24], [3, 20, 23.2], [8, 32, 17.5], [5, 45, 10.5], [6, 60, 6.6], [10, 70]] },
  { id: "steps", w: 1.2, pts: [[-11, -8, 24], [-22, -20, 20.5], [-33, -32, 12.5], [-42, -48, 8.2], [-45, -68, 8], [-38, -88, 9]] },
  { id: "toMeadow", w: 1.5, pts: [[10, 70], [32, 80], [56, 88], [76, 98], [86, 104]] },
  { id: "toMill", w: 1.1, pts: [[56, 88], [52, 106], [54, 122]] },
  { id: "toForest", w: 1.5, pts: [[10, 70], [-14, 68], [-38, 58], [-59, 38], [-82, 30], [-106, 32], [-126, 26]] },
  { id: "toCliff", w: 1.0, pts: [[-126, 26], [-148, 22], [-168, 28], [-184, 26]] },
  { id: "toSwing", w: 0.9, pts: [[-106, 32], [-103, 44], [-100, 52]] },
  { id: "toBeach", w: 1.4, pts: [[86, 104], [114, 82], [138, 50], [158, 22], [180, 9], [196, 8]] },
  { id: "toLight", w: 1.0, pts: [[180, 9], [184, -14], [189, -36]] },
  { id: "toBog", w: 1.2, pts: [[158, 22], [160, -18], [148, -54], [132, -82], [122, -100]] },
  { id: "bogToDark", w: 1.1, pts: [[122, -100], [94, -112], [60, -114], [34, -110], [12, -112]] },
  { id: "dark", w: 1.2, pts: [[12, -112], [12, -120], [6, -138], [14, -154], [10, -172]] },
  { id: "darkToHill", w: 1.1, pts: [[12, -112], [-12, -102], [-38, -88]] },
  {
    id: "mountain",
    w: 1.3,
    pts: [[-38, -88, 9], [-58, -106, 14], [-68, -130, 20], [-84, -152, 26], [-110, -162, 31], [-134, -146, 36], [-138, -118, 40], [-120, -98, 43], [-98, -102, 44]],
  },
  { id: "forestToMountain", w: 1.1, pts: [[-126, 26], [-118, -4], [-104, -36], [-84, -62], [-58, -74, 9], [-38, -88, 9]] },
  { id: "lakeSide", w: 0.9, pts: [[-14, 68], [-8, 88], [-6, 106], [-14, 124]] },
];

const STREAM_DEF = [
  // x, z, water height
  [-64, -84, 9.2],
  [-62, -66, 8.0],
  [-60, -46, 7.0],
  [-66, -20, 6.0],
  [-65, 8, 5.2],
  [-58, 36, 4.2],
  [-52, 60, 3.5],
  [-42, 84, 3.0],
];
const OUTLET_DEF = [
  [-34, 117, 3.0],
  [-26, 140, 2.0],
  [-24, 166, 1.0],
  [-20, 196, 0.1],
  [-18, 214, 0],
];

// --- Coastline -----------------------------------------------------------------------
const COAST = [
  // angle in degrees (0 = east, 90 = south), radius
  [0, 206], [22, 204], [45, 206], [62, 214], [85, 204], [108, 196], [130, 196], [150, 200], [172, 202],
  [192, 200], [208, 206], [228, 226], [246, 224], [264, 222], [282, 222], [300, 208], [318, 206], [338, 204],
];
function coastRadius(angle) {
  let d = ((angle / TAU) * 360 + 360) % 360;
  const n = COAST.length;
  let i = COAST.findIndex((c) => c[0] > d);
  if (i === -1) i = n;
  const p = (k) => {
    const c = COAST[((k % n) + n) % n];
    return [c[0] + 360 * Math.floor(k / n), c[1]];
  };
  const a = p(i - 2),
    b = p(i - 1),
    c = p(i),
    e = p(i + 1),
    t = (d - b[0]) / (c[0] - b[0]);
  const m1 = ((c[1] - a[1]) / (c[0] - a[0])) * (c[0] - b[0]),
    m2 = ((e[1] - b[1]) / (e[0] - b[0])) * (c[0] - b[0]);
  const t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m2;
}
/** 1 on the wide eastern beach, around 0.5 in the south, near 0 on the rocky coasts. */
export function beachiness(x, z) {
  const a = Math.atan2(z, x);
  const bump = (deg, w) => Math.exp(-((Math.atan2(Math.sin(a - (deg / 360) * TAU), Math.cos(a - (deg / 360) * TAU)) / w) ** 2));
  return clamp(1.15 * bump(4, 0.52) + 0.7 * bump(98, 0.36));
}
/** Metres inland from the shoreline (negative in the sea). */
export function coastDistance(x, z) {
  const r = Math.hypot(x, z);
  const calm = beachiness(x, z);
  let d = coastRadius(Math.atan2(z, x)) + fbm(x / 34, z / 34, 3) * (13 - 8 * calm) + fbm(x / 88 + 7.7, z / 88 - 3.1, 2) * (30 - 24 * calm) - r;
  // Lighthouse headland and the bubble island poke out into the sea.
  d = Math.max(d, 15 - Math.hypot(x - 193, z + 46));
  return d;
}
function sector(x, z, from, to, soft) {
  // 1 inside the angular sector (degrees), fading over `soft` degrees.
  const a = ((Math.atan2(z, x) / TAU) * 360 + 360) % 360;
  return smooth(from - soft, from + soft, a) * (1 - smooth(to - soft, to + soft, a));
}

// --- Paths and streams, sampled once ---------------------------------------------------
function samplePaths() {
  return PATH_DEFS.map((d) => {
    const pts = spline2(
      d.pts.map((p) => [p[0], p[1], p[2] ?? NaN]).map((p) => p.slice(0, 2)),
      1,
    );
    return { id: d.id, w: d.w, pts, def: d.pts };
  });
}
export const PATHS = samplePaths();
export const STREAM = spline2(STREAM_DEF, 1);
export const OUTLET = spline2(OUTLET_DEF, 1);

/** Uniform hash grid for nearest-sample queries. */
class PointGrid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }
  add(x, z, data) {
    const k = Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell);
    if (!this.map.has(k)) this.map.set(k, []);
    this.map.get(k).push({ x, z, ...data });
  }
  nearest(x, z, max) {
    const c = this.cell,
      n = Math.ceil(max / c),
      cx = Math.floor(x / c),
      cz = Math.floor(z / c);
    let best = null,
      bd = max;
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const list = this.map.get((cx + i) * 4096 + cz + j);
        if (list)
          for (const p of list) {
            const d = Math.hypot(p.x - x, p.z - z);
            if (d < bd) {
              bd = d;
              best = p;
            }
          }
      }
    return best ? { d: bd, p: best } : null;
  }
}
const streamGrid = new PointGrid(8);
for (const s of [STREAM, OUTLET]) for (const p of s) streamGrid.add(p[0], p[1], { y: p[2] });

/** { d, y } of the closest stream point, or null when further than `max`. */
export function streamNear(x, z, max = 9) {
  const n = streamGrid.nearest(x, z, max);
  return n ? { d: n.d, y: n.p.y } : null;
}

// --- Height --------------------------------------------------------------------------
const HILL_TOP = 24;
export function hillShape(x, z) {
  // The top of a sleeping head: a broad dome, flattened where the shop stands, a little
  // steeper towards the east where the face is.
  const a = Math.atan2(z, x),
    east = Math.max(0, Math.cos(a));
  const r = Math.hypot(x, z);
  const outer = 50 - east * 4 + Math.sin(a * 3 + 1) * 1.6;
  return 1 - smooth(16.5, outer, r) ** 0.92;
}
function landProfile(c, cliff, sandy) {
  const wide =
    c < 0 ? lerp(-7, 0, smooth(-46, 0, c)) : c < 12 ? c * 0.105 : 1.26 + 2.4 * smooth(12, 34, c) + 1.7 * smooth(34, 90, c);
  const rocky = c < 0 ? lerp(-7, 0, smooth(-26, 0, c)) : 0.7 * smooth(0, 3, c) + 2.4 * smooth(2, 8, c) + 2.3 * smooth(8, 70, c);
  const beach = lerp(rocky, wide, sandy);
  if (cliff <= 0) return beach;
  const steep = c < -3 ? lerp(-7, -0.2, smooth(-24, -3, c)) : -0.2 + 1.0 * smooth(-3, 0.5, c) + 13.2 * smooth(0.5, 5.5, c) - 3.5 * smooth(18, 95, c);
  return lerp(beach, steep, cliff);
}
export function rawHeight(x, z) {
  const c = coastDistance(x, z);
  const cliff = sector(x, z, 158, 205, 7);
  let h = landProfile(c, cliff, beachiness(x, z));
  const inland = smooth(8, 40, c);
  h += inland * (1.5 * fbm(x / 64, z / 64, 3) + 0.55 * fbm(x / 21 + 9, z / 21, 3));

  // Himmelbjerget
  const M = PLACES.peak,
    md = Math.hypot(x - M.x, (z - M.z) * 1.04);
  if (md < 100) {
    const f = 1 - smooth(4, 92, md);
    const rock = ridge(x / 34 + 3, z / 34, 4) - 0.45;
    h += 54 * f ** 1.35 + rock * 15 * f * smooth(0.05, 0.4, f);
  }
  const P = PLACES.plateau,
    pd = Math.hypot(x - P.x, z - P.z);
  h = lerp(h, P.y + 0.35 * noise2(x / 5, z / 5), 1 - smooth(P.r * 0.72, P.r * 1.5, pd));

  // Bog: flat, wet, lumpy
  const B = REGIONS.bog,
    bd = Math.hypot(x - B.x, z - B.z) + 6 * noise2(x / 18, z / 18);
  const bogf = (1 - smooth(34, 56, bd)) * smooth(6, 26, c);
  if (bogf > 0) h = lerp(h, 0.98 + 0.85 * fbm(x / 10.5, z / 10.5, 3) + 0.25 * noise2(x / 3, z / 3), bogf);
  const S = PLACES.bogStage;
  h = lerp(h, 1.55, 1 - smooth(S.r * 0.75, S.r * 1.15, Math.hypot(x - S.x, z - S.z)));

  // Dark forest: knobbly ground, flat ruin
  const D = REGIONS.dark,
    dd = Math.hypot(x - D.x, z - D.z),
    df = 1 - smooth(34, 60, dd);
  if (df > 0) h += df * smooth(6, 24, c) * (3 + 1.8 * fbm(x / 13, z / 13, 3));
  const R = PLACES.ruin;
  h = lerp(h, 9 + 0.12 * noise2(x / 4, z / 4), 1 - smooth(R.r * 0.85, R.r * 1.5, Math.hypot(x - R.x, z - R.z)));

  // Meadow: soft swells and the mill mound
  const W = PLACES.windmill;
  h += 3.4 * (1 - smooth(4, 19, Math.hypot(x - W.x, z - W.z)));
  const F = PLACES.field;
  const fx = Math.abs(x - F.x) / (F.w / 2),
    fz = Math.abs(z - F.z) / (F.d / 2);
  h = lerp(h, 5 + 0.7 * noise2(x / 26, z / 26), (1 - smooth(0.9, 1.35, Math.max(fx, fz))) * 0.85);

  // Dunes behind the beach
  const dune = sector((x + 400) * 1, z, 0, 0, 1) || smooth(120, 150, x) * smooth(-60, -40, z) * (1 - smooth(70, 90, z));
  h += dune * 2.6 * smooth(12, 22, c) * (1 - smooth(34, 52, c)) * clamp(ridge(x / 15, z / 15 + 4, 2) * 1.2 - 0.2);

  // Lighthouse rock and the bubble island far out
  const L = PLACES.lighthouse,
    ld = Math.hypot(x - L.x, z - L.z);
  h = Math.max(h, lerp(-6, 6.2, 1 - smooth(6, 19, ld + 1.5 * noise2(x / 4, z / 4))));
  const I = PLACES.bubbleIsle,
    id = Math.hypot(x - I.x, z - I.z);
  h = Math.max(h, lerp(-7, 1.5, 1 - smooth(2, 15, id)));

  // Glade in the beech forest
  const G = PLACES.forestGlade;
  h = lerp(h, 12.2 + 0.3 * noise2(x / 7, z / 7), (1 - smooth(G.r * 0.7, G.r * 1.6, Math.hypot(x - G.x, z - G.z))) * 0.8);

  // The hill, last, so nothing pokes through it
  const hs = hillShape(x, z);
  if (hs > 0) {
    const lump = 0.5 * fbm(x / 9, z / 9, 3) * smooth(18, 26, Math.hypot(x, z));
    h = lerp(h, HILL_TOP, hs) + lump * smooth(0, 0.3, hs);
  }

  // Lake and streams
  const K = PLACES.lake,
    kr = Math.hypot((x - K.x) / K.rx, (z - K.z) / K.rz) + 0.09 * noise2(x / 9, z / 9);
  if (kr < 1.7) {
    const bank = Math.max(h, K.y + 0.35);
    const shore = lerp(bank, h, smooth(1.12, 1.6, kr));
    h = kr < 1.02 ? lerp(K.y - 2.4, K.y + 0.1, smooth(0.3, 1.02, kr)) : lerp(K.y + 0.1, shore, smooth(1.02, 1.3, kr));
  }
  const s = streamNear(x, z, 10);
  if (s) {
    const w = 1.5 + 0.35 * noise2(x / 5, z / 5);
    const bed = s.y - 0.75 + 0.75 * smooth(0.3, w, s.d);
    const bank = Math.max(h, s.y + 0.22);
    const side = lerp(s.y + 0.18, lerp(bank, h, smooth(4.5, 10, s.d)), smooth(w, w + 3.2, s.d));
    const inLake = kr < 1.05;
    if (!inLake) h = s.d < w ? Math.min(h, bed) : side;
  }
  return h;
}

/** Bakes every map the game needs. Takes a few seconds; run by tools/bake-world.mjs. */
export function bakeWorld(res = RES) {
  const step = SIZE / res,
    n = res * res;
  const pos = (i) => -HALF + (i + 0.5) * step;
  const height = new Float32Array(n);
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) height[j * res + i] = rawHeight(pos(i), pos(j));
  const sample = (x, z) => {
    const fx = clamp((x + HALF) / step - 0.5, 0, res - 1.001),
      fz = clamp((z + HALF) / step - 0.5, 0, res - 1.001),
      i = Math.floor(fx),
      j = Math.floor(fz),
      u = fx - i,
      v = fz - j,
      k = j * res + i;
    return lerp(lerp(height[k], height[k + 1], u), lerp(height[k + res], height[k + res + 1], u), v);
  };

  // Paths: give every sample a height (given or smoothed ground), then press it into the terrain.
  const pathDist = new Float32Array(n).fill(99);
  const samples = [];
  for (const path of PATHS) {
    const keys = path.def.map((d) => ({ x: d[0], z: d[1], y: d[2] }));
    // Walk along the spline and remember arc-length positions of the control points.
    const at = keys.map((k) => {
      let b = 0,
        bd = 1e9;
      path.pts.forEach((p, i) => {
        const d = Math.hypot(p[0] - k.x, p[1] - k.z);
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      return b;
    });
    let ys = path.pts.map((p) => sample(p[0], p[1]));
    for (let pass = 0; pass < 10; pass++)
      ys = ys.map((y, i) => (ys[Math.max(0, i - 2)] + ys[Math.max(0, i - 1)] + y + ys[Math.min(ys.length - 1, i + 1)] + ys[Math.min(ys.length - 1, i + 2)]) / 5);
    for (let k = 0; k < keys.length - 1; k++) {
      const a = keys[k].y,
        b = keys[k + 1].y;
      if (a === undefined && b === undefined) continue;
      for (let i = at[k]; i <= at[k + 1]; i++) {
        const t = (i - at[k]) / Math.max(1, at[k + 1] - at[k]);
        const s = t * t * (3 - 2 * t);
        const ga = a ?? ys[at[k]],
          gb = b ?? ys[at[k + 1]];
        const weight = a === undefined ? s : b === undefined ? 1 - s : 1;
        ys[i] = lerp(ys[i], lerp(ga, gb, t), weight);
      }
    }
    for (let pass = 0; pass < 4; pass++) ys = ys.map((y, i) => (ys[Math.max(0, i - 1)] + 2 * y + ys[Math.min(ys.length - 1, i + 1)]) / 4);
    path.pts.forEach((p, i) => samples.push([p[0], p[1], ys[i], path.w]));
  }
  const pathY = new Float32Array(n),
    pathW = new Float32Array(n);
  const reach = 9;
  for (const [x, z, y, w] of samples) {
    const ci = (x + HALF) / step - 0.5,
      cj = (z + HALF) / step - 0.5,
      rad = reach / step;
    for (let j = Math.max(0, Math.floor(cj - rad)); j <= Math.min(res - 1, cj + rad); j++)
      for (let i = Math.max(0, Math.floor(ci - rad)); i <= Math.min(res - 1, ci + rad); i++) {
        const d = Math.hypot(i - ci, j - cj) * step - w,
          k = j * res + i;
        if (d < pathDist[k]) pathDist[k] = d;
        const ww = Math.exp(-((Math.max(0, d + w) / 2.2) ** 2));
        pathY[k] += y * ww;
        pathW[k] += ww;
      }
  }
  for (let j = 0; j < res; j++)
    for (let i = 0; i < res; i++) {
      const k = j * res + i;
      if (pathDist[k] > 6) continue;
      const x = pos(i),
        z = pos(j),
        s = streamNear(x, z, 4);
      const nearStream = s ? 1 - smooth(1.8, 3.6, s.d) : 0;
      const target = pathY[k] / Math.max(1e-6, pathW[k]);
      const f = (1 - smooth(0.2, 5.5, pathDist[k])) * (1 - nearStream);
      if (pathW[k] > 1e-5) height[k] = lerp(height[k], target - 0.05 * (1 - smooth(-0.8, 0.2, pathDist[k])), f);
    }

  // A light blur removes stair-steps without losing shapes.
  const blurred = height.slice();
  for (let j = 1; j < res - 1; j++)
    for (let i = 1; i < res - 1; i++) {
      const k = j * res + i;
      blurred[k] = height[k] * 0.4 + 0.12 * (height[k - 1] + height[k + 1] + height[k - res] + height[k + res]) + 0.03 * (height[k - res - 1] + height[k - res + 1] + height[k + res - 1] + height[k + res + 1]);
    }
  height.set(blurred);

  // Surface types.
  const A = new Uint8Array(n * 4), // path, sand, rock, snow
    B = new Uint8Array(n * 4); // grass density, forest litter, mud, tall grass / flowers
  const u8 = (v) => Math.round(clamp(v) * 255);
  for (let j = 0; j < res; j++)
    for (let i = 0; i < res; i++) {
      const k = j * res + i,
        x = pos(i),
        z = pos(j),
        h = height[k];
      const hx = height[j * res + Math.min(res - 1, i + 1)] - height[j * res + Math.max(0, i - 1)],
        hz = height[Math.min(res - 1, j + 1) * res + i] - height[Math.max(0, j - 1) * res + i];
      const slope = Math.hypot(hx, hz) / (2 * step);
      const s = surface(x, z, h, slope, pathDist[k]);
      A[k * 4] = u8(s.path);
      A[k * 4 + 1] = u8(s.sand);
      A[k * 4 + 2] = u8(s.rock);
      A[k * 4 + 3] = u8(s.snow);
      B[k * 4] = u8(s.grass);
      B[k * 4 + 1] = u8(s.litter);
      B[k * 4 + 2] = u8(s.mud);
      B[k * 4 + 3] = u8(s.tall);
    }

  // Low-resolution painterly grass colour and region ownership.
  const cres = 256,
    cs = SIZE / cres;
  const colour = new Uint8Array(cres * cres * 4);
  for (let j = 0; j < cres; j++)
    for (let i = 0; i < cres; i++) {
      const x = -HALF + (i + 0.5) * cs,
        z = -HALF + (j + 0.5) * cs,
        c = grassColour(x, z, sample(x, z)),
        k = (j * cres + i) * 4;
      colour[k] = u8(c[0]);
      colour[k + 1] = u8(c[1]);
      colour[k + 2] = u8(c[2]);
      colour[k + 3] = REGION_IDS.indexOf(regionAt(x, z)) * 30;
    }
  return { res, height, A, B, colour, cres };
}

const REGION_LIST = REGION_IDS.map((id) => ({ id, ...REGIONS[id] }));
/** Which region owns a point (soft, wobbly borders). */
export function regionAt(x, z) {
  const wx = x + 9 * noise2(x / 26, z / 26 + 40),
    wz = z + 9 * noise2(x / 26 + 70, z / 26);
  let best = "hill",
    bd = 1e9;
  for (const r of REGION_LIST) {
    const d = Math.hypot(wx - r.x, wz - r.z) - r.r * r.reach;
    if (d < bd) {
      bd = d;
      best = r.id;
    }
  }
  return best;
}
/** 0..1 influence of a region, for blending moods. */
export function regionInfluence(id, x, z, soft = 26) {
  const r = REGIONS[id];
  return 1 - smooth(r.r * r.reach - soft * 0.4, r.r * r.reach + soft * 0.6, Math.hypot(x - r.x, z - r.z));
}

/** From the shop round the corner to the headquarters. */
export const HQ_WAY = [[4.6, 0.9], [7.0, -0.4], [9.2, -2.7], [10.7, -5.0]];
const toSegment = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax,
    dz = bz - az,
    t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

function surface(x, z, h, slope, pathD) {
  const c = coastDistance(x, z);
  const n1 = fbm(x / 7, z / 7, 3),
    n2 = noise2(x / 2.7, z / 2.7);
  const inf = (id, s) => regionInfluence(id, x, z, s);
  const forest = inf("forest"),
    dark = inf("dark"),
    bog = inf("bog"),
    mount = Math.max(0, 1 - Math.hypot(x - PLACES.peak.x, z - PLACES.peak.z) / 105);
  const snowline = 23 + 5 * fbm(x / 16, z / 16, 3);
  let snow = mount > 0 ? smooth(snowline - 2, snowline + 3, h) * (1 - smooth(1.15, 1.6, slope)) : 0;
  const cliffy = sector(x, z, 158, 205, 7);
  let rock = smooth(0.78 + 0.12 * n1, 1.15 + 0.12 * n1, slope);
  const L = PLACES.lighthouse;
  rock = Math.max(rock, (1 - smooth(8, 15, Math.hypot(x - L.x, z - L.z))) * smooth(-0.1, 0.35, n1 + 0.2));
  const sandy = beachiness(x, z);
  let sand = 1 - smooth(lerp(0.45, 1.35, sandy) + 0.35 * n1, lerp(1.0, 2.35, sandy) + 0.45 * n1, h);
  rock = Math.max(rock, (1 - sandy) * smooth(0.12, 0.4, n1 + 0.1) * (1 - smooth(1.2, 2.6, h)));
  const eastBeach = smooth(130, 165, x) * smooth(-70, -45, z) * (1 - smooth(75, 105, z));
  sand = Math.max(sand, eastBeach * (1 - smooth(17, 30, c + 6 * n1)));
  sand *= 1 - bog * smooth(6, 20, c);
  const K = PLACES.lake,
    kr = Math.hypot((x - K.x) / K.rx, (z - K.z) / K.rz);
  sand = Math.max(sand, 1 - smooth(1.02, 1.14 + 0.06 * n2, kr));
  const st = streamNear(x, z, 4);
  if (st) sand = Math.max(sand, 1 - smooth(1.4, 2.5 + 0.5 * n2, st.d));
  if (cliffy > 0 && c < 3) sand *= 1 - cliffy * 0.4;
  let path = 1 - smooth(-0.45, 0.35, pathD + 0.45 * n2 + 0.3 * n1);
  path *= 1 - 0.75 * snow;
  const mud = bog * smooth(0.25, 0.8, bog) * (1 - smooth(1.0, 1.5 + 0.25 * n2, h)) * smooth(5, 18, c);
  const glade = PLACES.forestGlade,
    inGlade = 1 - smooth(glade.r * 0.6, glade.r * 1.05, Math.hypot(x - glade.x, z - glade.z) + 3 * n1);
  let litter = Math.max(forest * smooth(-0.35, 0.35, n1 + 0.35) * 0.95, dark * 0.95) * (1 - inGlade) * (1 - smooth(0.9, 1.2, slope));
  const ruin = PLACES.ruin;
  litter *= smooth(ruin.r * 0.7, ruin.r * 1.1, Math.hypot(x - ruin.x, z - ruin.z) + 2 * n1);
  rock *= 1 - snow * 0.6;
  let grass = smooth(lerp(0.8, 1.5, sandy), lerp(1.5, 2.6, sandy), h + 0.4 * n1) * (1 - sand) * (1 - rock) * (1 - snow) * (1 - path) * (1 - mud);
  if (bog > 0.2) grass = Math.max(grass, bog * smooth(0.95, 1.25, h) * (1 - path) * (1 - rock));
  grass *= 1 - 0.72 * litter;
  // Marram grass on the dunes
  grass = Math.max(grass, eastBeach * smooth(14, 20, c) * smooth(0.0, 0.5, n1 + 0.15) * (1 - path) * 0.75);
  let tall = clamp(0.35 + 0.6 * fbm(x / 19 + 30, z / 19, 3)) * grass;
  // Kept short around the shop, on lawns and in the clearings where games are played.
  const lawn = Math.max(1 - smooth(14, 24, Math.hypot(x, z)), 1 - smooth(9, 17, Math.hypot(x - glade.x, z - glade.z)), 1 - smooth(13, 20, Math.hypot(x - ruin.x, z - ruin.z)));
  tall *= 1 - lawn * 0.9;
  tall = lerp(tall, tall * 0.75 + 0.25 * grass, inf("meadow"));
  // Shop terrace
  if (Math.abs(x) < 8.8 && z > -11 && z < 5.6) grass = tall = 0;
  // The headquarters of the monster catchers, and the way there that many small boots have trodden
  if (Math.hypot(x - PLACES.hq.x, z - PLACES.hq.z) < 3.7 || HQ_WAY.some(([ax, az], i) => i && toSegment(x, z, ...HQ_WAY[i - 1], ax, az) < 1.05 + 0.25 * n2)) grass = tall = 0;
  return { path, sand: clamp(sand), rock: clamp(rock), snow, grass, litter, mud, tall };
}

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const PALETTE = {
  hill: [0x6fae3c, 0x8cc24a, 0x4f9440],
  forest: [0x6aa83a, 0x8fbf3f, 0x4a8a3c],
  meadow: [0x9dbb42, 0xc2c44c, 0x74a63c],
  beach: [0x9ab056, 0xb9bd6a, 0x7fa24e],
  bog: [0x7c8f3e, 0x9c9a44, 0x4e7d50],
  mountain: [0x79a659, 0x9dbb72, 0x5d9562],
  dark: [0x3f7d56, 0x57925a, 0x2f6a58],
};
for (const k in PALETTE) PALETTE[k] = PALETTE[k].map(hex);
export function grassColour(x, z, h) {
  let w = 0,
    c = [0, 0, 0];
  const n = clamp(0.5 + 0.8 * fbm(x / 30, z / 30, 3)),
    m = clamp(0.5 + 0.9 * fbm(x / 13 + 50, z / 13, 2));
  for (const r of REGION_LIST) {
    const d = Math.hypot(x - r.x, z - r.z) - r.r * r.reach;
    const wi = Math.exp(-Math.max(0, d + 14) / 13);
    const p = PALETTE[r.id];
    const col = mix3(mix3(p[0], p[1], n), p[2], m * 0.55);
    c = c.map((v, i) => v + col[i] * wi);
    w += wi;
  }
  c = c.map((v) => v / w);
  const dry = 1 - smooth(1.5, 4, h);
  return mix3(c, hex(0xc8c277), dry * 0.35);
}

/** Water surfaces other than the sea: returns the level at a point, or -Infinity. */
export function waterLevelAt(x, z) {
  const K = PLACES.lake;
  if (Math.hypot((x - K.x) / (K.rx * 1.12), (z - K.z) / (K.rz * 1.12)) < 1) return K.y;
  const s = streamNear(x, z, 3);
  if (s && s.d < 2.4) return s.y;
  const B = REGIONS.bog;
  if (Math.hypot(x - B.x, z - B.z) < 60 && coastDistance(x, z) > 12) return BOG_WATER;
  return 0;
}
export const BOG_WATER = 0.86;
export { rng };
