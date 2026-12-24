// "How far is it from here?" for the whole island at once: a distance field that flows from the
// goal. It is worked out a little at a time, so that the picture never stutters.
import { SIZE, HALF } from "../world/map.js";

const DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DZ = [0, 0, 1, -1, 1, -1, 1, -1];

export class Field {
  constructor(nav, x, z) {
    this.nav = nav;
    const N = (this.N = nav.N);
    this.d = new Float32Array(N * N).fill(Infinity);
    this.goal = [x, z];
    this.ready = false;
    const s = nav.free(nav.cell(x), nav.cell(z));
    this.queue = nav.heap();
    if (s >= 0) {
      this.d[s] = 0;
      this.queue.push(s, 0);
    } else this.ready = true;
  }
  /** Do some of the work; `cells` is how many squares to visit now. */
  work(cells) {
    const { N, d, queue: q } = this,
      { cost, h } = this.nav;
    while (q.n && cells-- > 0) {
      const pr = q.p[0],
        k = q.pop();
      if (pr > d[k] + 1e-4) continue;
      const i = k % N,
        j = (k / N) | 0;
      for (let e = 0; e < 8; e++) {
        const a = i + DX[e],
          b = j + DZ[e];
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const m = b * N + a;
        if (!(cost[m] > 0)) continue;
        if (e > 3 && (!(cost[j * N + a] > 0) || !(cost[b * N + i] > 0))) continue;
        const climb = h[k] - h[m]; // walking from m to k
        if (climb > 2.6 || climb < -5) continue;
        const w = d[k] + (cost[m] + cost[k]) * 0.5 * (e > 3 ? 1.414 : 1) + Math.max(0, climb) * 0.8;
        if (w < d[m] - 1e-4) {
          d[m] = w;
          q.push(m, w);
        }
      }
    }
    if (!q.n) this.ready = true;
    return this.ready;
  }
  distance(x, z) {
    const n = this.nav;
    return this.d[n.cell(z) * this.N + n.cell(x)];
  }
  /** Follow the field downhill for up to `length` metres, one point per `step`. */
  walk(x, z, length = 40, step = 1) {
    const out = [[x, z]],
      { N, nav: n, goal } = this;
    let k = n.free(n.cell(x), n.cell(z)),
      px = x,
      pz = z,
      sum = 0;
    if (k < 0) return out;
    // Raw way through the squares, then rounded off.
    const raw = [[x, z]];
    for (let s = 0; s < 400 && sum < length + 8; s++) {
      const i = k % N,
        j = (k / N) | 0;
      let best = this.d[k],
        to = -1;
      for (let e = 0; e < 8; e++) {
        const a = i + DX[e],
          b = j + DZ[e];
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const v = this.d[b * N + a];
        if (v < best) {
          best = v;
          to = b * N + a;
        }
      }
      if (to < 0) {
        raw.push([goal[0], goal[1]]);
        break;
      }
      const q = [n.wx(to % N), n.wx((to / N) | 0)];
      sum += Math.hypot(q[0] - px, q[1] - pz);
      px = q[0];
      pz = q[1];
      raw.push(q);
      k = to;
    }
    for (let pass = 0; pass < 3; pass++)
      for (let i = 1; i < raw.length - 1; i++) raw[i] = [(raw[i - 1][0] + raw[i][0] * 2 + raw[i + 1][0]) / 4, (raw[i - 1][1] + raw[i][1] * 2 + raw[i + 1][1]) / 4];
    let acc = 0,
      total = 0;
    for (let i = 1; i < raw.length; i++) {
      let [ax, az] = raw[i - 1];
      const [bx, bz] = raw[i];
      let l = Math.hypot(bx - ax, bz - az);
      while (acc + l >= step) {
        const t = (step - acc) / l;
        ax += (bx - ax) * t;
        az += (bz - az) * t;
        out.push([ax, az]);
        total += step;
        if (total >= length) return out;
        l = Math.hypot(bx - ax, bz - az);
        acc = 0;
      }
      acc += l;
    }
    out.push(raw.at(-1));
    return out;
  }
}
export { SIZE, HALF };
