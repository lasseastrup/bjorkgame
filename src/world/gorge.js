// Where the stream really begins: a gorge in the front of Himmelbjerget, with a waterfall at the end of it, a pool
// under the fall, a brook that hops down to the old stone face, and a dry ledge behind the water.
// It is cut out of the rock after everything has been planted, so the rest of the island stays exactly where it was.
import { HALF, STREAM } from "./map.js";
import { clamp, smooth, lerp, noise2, rng, spline2, TAU } from "../core/math.js";

export const FALL = {
  x: -94,
  floor: 18.2, // the ledge round the pool
  mid: -86.9, // the middle of the gorge
  wall: -93.7, // the foot of the rock behind the water
  top: { y: 39.5, z: -97.0 }, // here the water comes out of the mountain
  land: -89.6, // and here it comes down
  pool: { x: -94, z: -87.3, rx: 4.05, rz: 3.2, y: 17.9 },
};
const BOX = [-110, -100, -61, -73]; // nothing outside this is touched
const W = 0.95; // half the width of the brook

/** The brook, sampled every half metre: [x, z, water height]. Filled in when the ground is known. */
export const BROOK = [];
function brook(ground) {
  const line = spline2([[-91.2, -85.5], [-88.6, -83.7], [-85.4, -82.3], [-81.4, -81.0], [-77.0, -80.5], [-73.2, -81.5], [-69.6, -81.9], [-66.6, -80.9], [-64.3, -78.8]].map((p) => [...p, 0]), 0.5);
  const end = STREAM.reduce((a, b) => (Math.hypot(b[0] + 64.3, b[1] + 78.8) < Math.hypot(a[0] + 64.3, a[1] + 78.8) ? b : a))[2];
  // The water stays a little below the grass, and never runs uphill
  let y = FALL.pool.y - 0.03;
  const level = line.map(([x, z], i) => (y = i < 3 ? y : Math.max(end + 0.02, Math.min(y - 0.004, ground.heightAt(x, z) - 0.16))));
  // It goes down in small hops
  const HOP = 5;
  BROOK.length = 0;
  line.forEach(([x, z], i) => {
    const a = Math.floor(i / HOP) * HOP,
      b = Math.min(line.length - 1, a + HOP),
      f = (i - a) / HOP;
    BROOK.push([x, z, lerp(level[a], level[b], 0.3 * f + 0.7 * smooth(0.55, 0.95, f))]);
  });
}
function brookNear(x, z) {
  let d = 1e9,
    y = 0;
  for (const p of BROOK) {
    const e = Math.hypot(p[0] - x, p[1] - z);
    if (e < d) (d = e), (y = p[2]);
  }
  return { d, y };
}
const FAR = { d: 1e9, y: 0 };
const inBox = (x, z) => x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3];
/** 1 on the edge of the gorge, less inside. */
const GX = 6.8,
  GZ = 6.8,
  GF = 4.6; // half the width, and how far it goes back and forward from the middle
const round = (x, z) => Math.hypot((x - FALL.x) / GX, (z - FALL.mid) / (z < FALL.mid ? GZ : GF));
const basin = (x, z) => Math.hypot((x - FALL.pool.x) / FALL.pool.rx, (z - FALL.pool.z) / FALL.pool.rz);

/** Up the rock: nearly straight, with two ledges where small things can grow. [metres into the mountain, height] */
const STEPS = [[0, 0], [0.95, 8.2], [1.55, 8.7], [2.4, 15.4], [2.9, 15.8], [3.8, 24], [6.5, 36]];
/** The ground itself is cut a little deeper at the foot, so that it never sticks out through the rock in front of it. */
const CUT = [[1.3, 0], [2.2, 8.2], [2.7, 8.7], [3.1, 15.4], [3.3, 15.8], [3.95, 24], [6.6, 36]];
function cliff(d) {
  if (d <= CUT[0][0]) return 0;
  for (let i = 1; i < CUT.length; i++) if (d < CUT[i][0]) return lerp(CUT[i - 1][1], CUT[i][1], (d - CUT[i - 1][0]) / (CUT[i][0] - CUT[i - 1][0]));
  return 99;
}
/** The other way: how far in the rock is at this height above the floor. */
function depth(up) {
  if (up <= 0) return 0;
  for (let i = 1; i < STEPS.length; i++) if (up < STEPS[i][1]) return lerp(STEPS[i - 1][0], STEPS[i][0], (up - STEPS[i - 1][1]) / (STEPS[i][1] - STEPS[i - 1][1]));
  return STEPS.at(-1)[0];
}
const chance = (a, b, c) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Rock that has split into blocks: how far this one sticks out (0..1), and how near the crack is. */
function blocks(u, v) {
  let a = 9,
    b = 9,
    out = 0;
  const i0 = Math.floor(u),
    j0 = Math.floor(v);
  for (let i = i0 - 1; i <= i0 + 1; i++)
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const d = Math.hypot(i + 0.15 + 0.7 * chance(i, j, 1) - u, j + 0.15 + 0.7 * chance(i, j, 2) - v);
      if (d < a) (b = a), (a = d), (out = chance(i, j, 3));
      else if (d < b) b = d;
    }
  return { out, crack: smooth(0.16, 0, b - a) };
}
/**
 * A height map can only be folded, not sculpted, so the rock round the pool is a shape of its own, just in front of the
 * ground: blocks, cracks, two ledges, and a cavity for the water. th = angle seen from the middle (0 = the back wall).
 */
const LEFT = -2.15,
  RIGHT = 1.86; // here the brook runs out
function rockFace(th, up, height) {
  const s = Math.sin(th),
    c = Math.cos(th),
    big = blocks(th * 2.1 + 7, up * 0.29 + 0.2 * Math.sin(th * 3)),
    small = blocks(th * 4.6 + 3, up * 0.66),
    hole = c > 0 ? Math.hypot((s * 9.4) / 1.55, (FALL.floor + up - FALL.top.y - 0.35) / 1.25) : 9;
  // Down where the child walks the water has worn it smooth
  let out = lerp(0.42 + 0.1 * small.out, 0.3 + 1.05 * big.out + 0.14 * small.out - 0.4 * big.crack - 0.05 * small.crack, smooth(1.6, 4.2, up));
  out += 0.35 * Math.exp(-(((hole - 1.25) / 0.22) ** 2));
  out = lerp(out, 0.05, smooth(1.08, 0.86, hole));
  const e = 1 + depth(up) / GZ,
    at = (o) => [FALL.x + s * (GX * e - o), FALL.mid - c * ((c > 0 ? GZ : GF) * e - o)];
  // Where the mountain ends it closes up to it, and dives under the grass
  out *= 1 - smooth(-0.8, 1, FALL.floor + up - height(...at(0)));
  // Both ends turn away, into the slope
  out -= 2.4 * Math.max(smooth(LEFT + 0.4, LEFT, th), smooth(RIGHT - 0.36, RIGHT, th)) ** 1.5;
  let [x, z] = at(out),
    y = FALL.floor + up;
  const over = y - height(x, z);
  if (over > 0) {
    // … after it has crept a good metre over the edge, so that there is never a gap, however coarse the ground is drawn
    [x, z] = at(out - 0.85 * Math.min(over, 1.9));
    y = height(x, z) + 0.07 - Math.max(0, over - 1.4) * 0.6;
  }
  return { x, y, z, ao: clamp(1 - 0.6 * big.crack - 0.12 * small.crack - 0.55 * smooth(1.05, 0.7, hole)), tone: 0.86 + 0.36 * big.out };
}
/** The rock is as solid as it looks: you can stand on it, and it pushes you out. Also for the camera. */
function solidRock(before, now, colliders) {
  const polar = (x, z) => {
      const u = (x - FALL.x) / GX,
        v = (FALL.mid - z) / (z > FALL.mid ? GF : GZ);
      return { th: Math.atan2(u, v), far: Math.hypot(u, v) };
    },
    face = (th, up) => {
      const q = rockFace(th, Math.max(0, up), before);
      return polar(q.x, q.z).far;
    },
    near = (x, y, z) => Math.abs(x - FALL.x) < 14 && Math.abs(z - FALL.mid) < 14 && y > FALL.floor - 1,
    inside = (x, y, z) => {
      if (!near(x, y, z)) return false;
      const b = before(x, z);
      if (y > b + 0.3 || now(x, z) > b - 0.2) return false; // above it, or where the mountain is still whole
      const w = polar(x, z);
      return w.th > LEFT && w.th < RIGHT && w.far > face(w.th, y - FALL.floor) - 0.05;
    };
  const shape = {
    inside,
    top(x, z) {
      const b = before(x, z);
      return now(x, z) < b - 0.3 && inside(x, b - 0.35, z) ? b - 0.03 : -Infinity;
    },
    push(p, r) {
      if (!near(p.x, p.y, p.z) || p.y > before(p.x, p.z) - 0.5) return false;
      const w = polar(p.x, p.z);
      if (w.th < LEFT || w.th > RIGHT) return false;
      const lim = face(w.th, p.y + 0.55 - FALL.floor) - (r + 0.02) / 6.5;
      if (w.far <= lim) return false;
      const k = Math.max(lim / w.far, 1 - 0.3 / (w.far * 6.5)); // thirty centimetres at a time
      p.x = FALL.x + (p.x - FALL.x) * k;
      p.z = FALL.mid + (p.z - FALL.mid) * k;
      return true;
    },
  };
  colliders.push({ x: FALL.x, z: FALL.mid, r: 13, y0: FALL.floor - 3, y1: FALL.floor + 27, shape });
  return inside;
}
function rockWall(height) {
  const NA = 104,
    NV = 112,
    pos = [],
    shade = [],
    idx = [];
  for (let j = 0; j <= NV; j++)
    for (let i = 0; i <= NA; i++) {
      const q = rockFace(lerp(LEFT, RIGHT, i / NA), -0.5 + (j / NV) * 36, height);
      pos.push(q.x, q.y, q.z);
      shade.push(q.ao, q.tone);
      if (i < NA && j < NV) {
        const a = j * (NA + 1) + i,
          b = a + NA + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  return { pos, shade, idx };
}

/** Water level of the pool and the brook, or −Infinity where there is none. */
export function gorgeWater(x, z) {
  if (!inBox(x, z) || !BROOK.length) return -Infinity;
  if (basin(x, z) < 1.12) return FALL.pool.y;
  const b = brookNear(x, z);
  return b.d < W + 0.25 ? b.y : -Infinity;
}

export function gorge(ground, { items, colliders }) {
  brook(ground);
  const { h, res, cell, A, B } = ground,
    old = h.slice(),
    before = (x, z) => {
      // As the mountain was, between the points of the grid too
      const u = (x + HALF) / cell - 0.5,
        v = (z + HALF) / cell - 0.5,
        i = Math.floor(u),
        j = Math.floor(v),
        o = (a, b) => old[clamp(j + b, 0, res - 1) * res + clamp(i + a, 0, res - 1)];
      return lerp(lerp(o(0, 0), o(1, 0), u - i), lerp(o(0, 1), o(1, 1), u - i), v - j);
    },
    at = (v) => clamp(Math.floor((v + HALF) / cell), 0, res - 1);
  // --- Out of the way ---
  const clear = (x, z, tree) => {
    if (!inBox(x, z)) return true;
    const pad = tree ? 1 : 0;
    return !(round(x, z) < 1.5 + pad * 0.2 && z > -98.4) && basin(x, z) > 1.5 + pad * 0.4 && brookNear(x, z).d > W + 0.35 + pad * 1.3;
  };
  // … and two trees that stood right in front of the view
  for (const k of ["spruce0", "spruce1"]) items[k] = items[k].filter((i) => !(i[0] > -82 && i[0] < -72 && i[2] > -84 && i[2] < -75));
  for (const k in items) items[k] = items[k].filter((i) => clear(i[0], i[2], /^(beech|oak|birch|apple|pear|plum|cherry|spruce|snowspruce|willow|dead|stone|mossy)/.test(k)));
  colliders.splice(0, colliders.length, ...colliders.filter((c) => clear(c.x, c.z, true)));

  // --- The rock and the water's bed ---
  for (let j = at(BOX[1]); j <= at(BOX[3]); j++)
    for (let i = at(BOX[0]); i <= at(BOX[2]); i++) {
      const k = j * res + i,
        x = -HALF + (i + 0.5) * cell,
        z = -HALF + (j + 0.5) * cell,
        o = old[k];
      let y = o,
        rock = 0,
        sand = 0,
        bare = 0;
      // The gorge
      const e = round(x, z),
        d = (e - 1) * GZ,
        wall = FALL.floor + cliff(d) + 0.06 * noise2(x * 1.3, z * 1.3);
      if (wall < y) {
        rock = smooth(0.15, 0.8, o - wall) * (z > -84.4 ? smooth(-82.6, -84.4, z) : 1);
        y = wall;
        bare = 1;
      }
      // The pool, held by a low bank in front
      const p = basin(x, z) + 0.05 * noise2(x * 0.8 + 4, z * 0.8);
      if (p < 1.12) {
        y = FALL.pool.y - 1.55 * smooth(1.02, 0.5, p) + 0.3 * smooth(0.98, 1.12, p);
        sand = 1;
        bare = 1;
      } else if (p < 2 && y < FALL.floor) y = Math.max(y, lerp(FALL.floor, Math.min(o, FALL.floor), smooth(1.12, 2, p)));
      // The brook
      const b = x > -95 && z > -88 ? brookNear(x, z) : FAR;
      if (b.d < W + 1.5 && p > 0.95) {
        if (b.d < W) (y = b.y - 0.62 * (1 - (b.d / W) ** 2) + 0.02), (sand = Math.max(sand, 0.9)), (bare = 1);
        else y = lerp(b.y + 0.1, y, smooth(0, 1.5, b.d - W));
      }
      if (y === o && !bare) continue;
      h[k] = y;
      const s = k * 4;
      if (rock || sand || bare) {
        A[s] *= 1 - Math.max(rock, sand);
        A[s + 1] = Math.max(A[s + 1] * (1 - rock), 255 * sand);
        A[s + 2] = Math.max(A[s + 2] * (1 - sand), 255 * rock * (1 - sand));
        A[s + 3] *= 1 - Math.max(rock, sand);
      }
      if (rock > 0.2 && y < FALL.floor + 0.4 && !sand && z > -90.6) (A[s + 2] = 70), (B[s] = 170), (B[s + 1] = B[s + 2] = B[s + 3] = 0); // moss and short grass round the pool
      else if (rock > 0.2 || sand) B[s] = B[s + 1] = B[s + 2] = B[s + 3] = 0;
      else if (b.d < W + 1.3 || p < 1.7) B[s + 3] = 0; // no tall grass in front of the water
    }
  ground.gorgeWall = rockWall((x, z) => before(x, z));
  ground.inRock = solidRock(before, (x, z) => ground.heightAt(x, z), colliders);
  // Whatever still stands there stands on the new ground
  for (const k in items) for (const i of items[k]) if (inBox(i[0], i[2])) i[1] += ground.heightAt(i[0], i[2]) - (before(i[0], i[2]) ?? i[1]) || 0;

  // --- What has gathered round the water ---
  const R = rng(4711),
    put = (kind, x, z, s, { y = null, sink = 0, solid = 0, yaw = R() * TAU, tint = R.range(0.35, 0.65) } = {}) => {
      const g = y ?? ground.heightAt(x, z);
      (items[kind] ||= []).push([x, g - sink, z, s, Math.cos(yaw), Math.sin(yaw), R(), tint]);
      if (solid) colliders.push({ x, z, r: solid, y0: g - 1.5, y1: g - sink + s * 0.72 });
    },
    boulder = (kind, x, z, s, o = {}) => put(kind, x, z, s, { sink: s * 0.24, solid: s * 0.84, ...o });
  // Two great stones at the entrance, and their smaller family
  boulder("mossy0", -100.4, -83.0, 1.9, { sink: 0.85 });
  boulder("mossy2", -98.7, -81.4, 0.85);
  boulder("mossy1", -86.0, -85.4, 1.6, { sink: 0.75 });
  boulder("stone0", -84.7, -84.2, 0.8);
  boulder("stone2", -98.9, -88.9, 0.62);
  boulder("mossy2", -96.7, -83.2, 0.62);
  boulder("mossy0", -94.9, -82.9, 0.5);
  boulder("stone1", -93.6, -83.2, 0.72);
  // In the water, where the fall breaks
  for (const [k, x, z, s] of [["stone0", -95.9, -88.9, 0.85], ["mossy1", -92.3, -88.6, 0.7], ["stone2", -97.3, -87.6, 0.55]]) boulder(k, x, z, s, { y: FALL.pool.y - 0.18, sink: s * 0.2 });
  // Along the brook
  for (let i = 5; i < BROOK.length - 4; i += 3) {
    const p = BROOK[i],
      q = BROOK[i + 1],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      side = i % 2 ? 1 : -1,
      r = R.range(0.85, 1.25),
      x = p[0] - ((q[1] - p[1]) / l) * r * side,
      z = p[1] + ((q[0] - p[0]) / l) * r * side,
      s = R.range(0.2, 0.55);
    if (R() < 0.75) put(`${R() < 0.5 ? "mossy" : "stone"}${(R() * 3) | 0}`, x, z, s, { sink: s * 0.2 });
    else put("fern", x - side * 0.3, z, R.range(0.6, 0.9));
  }
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU,
      r = R.range(1.22, 1.62),
      x = FALL.pool.x + Math.cos(a) * FALL.pool.rx * r,
      z = FALL.pool.z + Math.sin(a) * FALL.pool.rz * r;
    if (z < -90.4 || brookNear(x, z).d < 1.3 || Math.abs(ground.heightAt(x, z) - FALL.floor) > 1.2) continue;
    put(R() < 0.55 ? "fern" : "bluebell", x, z, R.range(0.7, 1.15));
  }
  // Small trees that have found a foothold on the ledges
  for (const [th, up, s, k] of [[-0.95, 8.6, 0.36, "spruce0"], [0.86, 8.5, 0.42, "spruce1"], [-0.62, 15.7, 0.34, "snowspruce1"], [1.05, 15.6, 0.32, "snowspruce0"], [1.3, 8.5, 0.27, "spruce0"]]) {
    const q = rockFace(th, up + 0.4, (x, z) => before(x, z));
    put(k, q.x + Math.sin(th) * 0.25, q.z - Math.cos(th) * 0.25, s, { y: q.y - 0.3 });
  }
}
