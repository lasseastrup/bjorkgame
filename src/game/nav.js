// Finding the way: a coarse grid over the island, A* that prefers paths, and a string pulled
// tight at the end. Used for the crumb trail, for friends that follow or lead, and by the test bot.
import { SIZE, HALF } from "../world/map.js";
import { clamp } from "../core/math.js";

const N = 256,
  C = SIZE / N;

export class Nav {
  constructor(space) {
    this.space = space;
    this.N = N;
    const g = space.ground;
    this.cost = new Float32Array(N * N); // 0 = blocked
    this.h = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = this.wx(i),
          z = this.wx(j),
          k = j * N + i;
        this.h[k] = g.heightAt(x, z);
        this.cost[k] = this.costAt(x, z);
      }
    this.gs = new Float32Array(N * N);
    this.from = new Int32Array(N * N);
    this.seen = new Uint32Array(N * N);
    this.run = 0;
    this.blocked = [];
  }
  heap() {
    return new Heap();
  }
  wx(i) {
    return -HALF + (i + 0.5) * C;
  }
  cell(x) {
    return clamp(Math.floor((x + HALF) / C), 0, N - 1);
  }
  costAt(x, z) {
    const g = this.space.ground,
      depth = g.waterAt(x, z) - g.heightAt(x, z);
    if (depth > 3.5 && Math.hypot(x, z) > 262) return 0;
    let c = depth > 0.6 ? 5 : 1.6;
    const s = g.slopeAt(x, z);
    if (s > 1.15) return 0;
    c += s * s * 3.2;
    if (g.path(x, z) > 0.3) c *= 0.55;
    let block = false;
    this.space.solids.near(x, z, 0.9, (o) => {
      if (o.shape) return void (block ||= o.shape.inside(x, g.heightAt(x, z) + 0.6, z));
      if (o.soft || o.y1 - g.heightAt(x, z) < 0.42) return;
      const d = o.r !== undefined ? Math.hypot(x - o.x, z - o.z) - o.r : boxDist(o, x, z);
      if (d < 0.28) block = true;
      else if (d < 0.8) c += 1.2;
    });
    return block ? 0 : c;
  }
  /** Refresh the grid around something that was added or removed. */
  refresh(x, z, r) {
    for (let j = this.cell(z - r); j <= this.cell(z + r); j++) for (let i = this.cell(x - r); i <= this.cell(x + r); i++) this.cost[j * N + i] = this.costAt(this.wx(i), this.wx(j));
  }
  free(i, j) {
    let best = -1,
      bd = 1e9;
    if (this.cost[j * N + i] > 0) return j * N + i;
    for (let r = 1; r < 7 && best < 0; r++)
      for (let b = -r; b <= r; b++)
        for (let a = -r; a <= r; a++) {
          const x = i + a,
            y = j + b;
          if (x < 0 || y < 0 || x >= N || y >= N || !(this.cost[y * N + x] > 0)) continue;
          const d = a * a + b * b;
          if (d < bd) {
            bd = d;
            best = y * N + x;
          }
        }
    return best;
  }
  /** Returns [[x, z], ...] from a to b, or null. */
  path(ax, az, bx, bz, { limit = 60000, avoid = null } = {}) {
    const s = this.free(this.cell(ax), this.cell(az)),
      t = this.free(this.cell(bx), this.cell(bz));
    if (s < 0 || t < 0) return null;
    const { gs, from, seen, cost, h } = this,
      run = ++this.run,
      ti = t % N,
      tj = (t / N) | 0;
    const heap = new Heap();
    gs[s] = 0;
    from[s] = -1;
    seen[s] = run;
    heap.push(s, 0);
    let count = 0,
      found = false;
    while (heap.n) {
      const k = heap.pop();
      if (k === t) {
        found = true;
        break;
      }
      if (++count > limit) break;
      const i = k % N,
        j = (k / N) | 0;
      for (let d = 0; d < 8; d++) {
        const a = i + DX[d],
          b = j + DZ[d];
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const q = b * N + a;
        if (!(cost[q] > 0)) continue;
        if (d > 3 && (!(cost[j * N + a] > 0) || !(cost[b * N + i] > 0))) continue;
        const climb = Math.abs(h[q] - h[k]);
        if (climb > 2.6) continue;
        let w = (cost[q] + cost[k]) * 0.5 * (d > 3 ? 1.414 : 1) + climb * 0.6;
        if (avoid) w += avoid(this.wx(a), this.wx(b));
        const g = gs[k] + w;
        if (seen[q] !== run || g < gs[q] - 1e-4) {
          seen[q] = run;
          gs[q] = g;
          from[q] = k;
          heap.push(q, g + Math.hypot(a - ti, b - tj) * 0.9);
        }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let k = t; k >= 0; k = from[k]) cells.push(k);
    cells.reverse();
    return this.tighten(cells, ax, az, bx, bz);
  }
  tighten(cells, ax, az, bx, bz) {
    const P = cells.map((k) => [this.wx(k % N), this.wx((k / N) | 0)]);
    P[0] = [ax, az];
    P[P.length - 1] = [bx, bz];
    const out = [P[0]];
    let i = 0;
    while (i < P.length - 1) {
      let j = Math.min(P.length - 1, i + 9);
      while (j > i + 1 && !this.clear(P[i], P[j])) j--;
      out.push(P[j]);
      i = j;
    }
    return out;
  }
  clear(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.ceil(d / (C * 0.5));
    let worst = 0;
    const base = Math.max(this.cost[this.cell(a[1]) * N + this.cell(a[0])], this.cost[this.cell(b[1]) * N + this.cell(b[0])]);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        c = this.cost[this.cell(a[1] + (b[1] - a[1]) * t) * N + this.cell(a[0] + (b[0] - a[0]) * t)];
      if (!(c > 0)) return false;
      worst = Math.max(worst, c);
    }
    return worst <= base * 1.5 + 0.3;
  }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DZ = [0, 0, 1, -1, 1, -1, 1, -1];
function boxDist(o, x, z) {
  const c = o.cos ?? Math.cos(o.yaw ?? 0),
    s = o.sin ?? Math.sin(o.yaw ?? 0),
    dx = x - o.x,
    dz = z - o.z;
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - o.hx), Math.max(0, Math.abs(dx * s + dz * c) - o.hz));
}
class Heap {
  constructor() {
    this.k = [];
    this.p = [];
    this.n = 0;
  }
  push(k, p) {
    let i = this.n++;
    const K = this.k,
      P = this.p;
    while (i > 0) {
      const q = (i - 1) >> 1;
      if (P[q] <= p) break;
      K[i] = K[q];
      P[i] = P[q];
      i = q;
    }
    K[i] = k;
    P[i] = p;
  }
  pop() {
    const K = this.k,
      P = this.p,
      top = K[0],
      k = K[--this.n],
      p = P[this.n];
    let i = 0;
    while (true) {
      let c = 2 * i + 1;
      if (c >= this.n) break;
      if (c + 1 < this.n && P[c + 1] < P[c]) c++;
      if (P[c] >= p) break;
      K[i] = K[c];
      P[i] = P[c];
      i = c;
    }
    K[i] = k;
    P[i] = p;
    return top;
  }
}

/** Walks a body along a path at any speed, going round what is in the way. */
export class Walker {
  constructor(nav) {
    this.nav = nav;
    this.path = null;
    this.i = 0;
    this.goal = null;
    this.t = 0;
  }
  to(x, z, from) {
    if (this.goal && Math.hypot(this.goal[0] - x, this.goal[1] - z) < 1.2 && this.path) return this;
    this.goal = [x, z];
    this.path = this.nav?.path(from.x, from.z, x, z) ?? [[from.x, from.z], [x, z]];
    this.i = 1;
    return this;
  }
  stop() {
    this.path = null;
    this.goal = null;
  }
  /** Direction to move in from p: writes to out, returns the distance left. */
  dir(p, out, near = 0.8) {
    if (!this.path) return 0;
    let q = this.path[this.i];
    while (q && Math.hypot(q[0] - p.x, q[1] - p.z) < near && this.i < this.path.length - 1) q = this.path[++this.i];
    if (!q) return 0;
    const dx = q[0] - p.x,
      dz = q[1] - p.z,
      d = Math.hypot(dx, dz);
    out.x = d > 1e-3 ? dx / d : 0;
    out.z = d > 1e-3 ? dz / d : 0;
    let left = d;
    for (let i = this.i; i < this.path.length - 1; i++) left += Math.hypot(this.path[i + 1][0] - this.path[i][0], this.path[i + 1][1] - this.path[i][1]);
    return left;
  }
}
