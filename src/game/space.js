// The places a body can be in: the island, the shop, the cellar. Everything that moves asks its
// space for the floor, the walls and the water.
import { clamp, smooth } from "../core/math.js";
import { coastDistance } from "../world/map.js";

const STEP = 0.45; // how high a small child can step without jumping

/** Spatial hash of upright cylinders, turned boxes, and things with a shape of their own { inside, top, push }. */
export class Solids {
  constructor(cell = 6) {
    this.cell = cell;
    this.map = new Map();
    this.stamp = 0;
  }
  cells(s, fn) {
    const r = s.r ?? Math.hypot(s.hx, s.hz),
      c = this.cell;
    for (let i = Math.floor((s.x - r) / c); i <= Math.floor((s.x + r) / c); i++)
      for (let j = Math.floor((s.z - r) / c); j <= Math.floor((s.z + r) / c); j++) fn(i * 4096 + j);
  }
  add(...list) {
    for (const s of list.flat()) {
      if (s.yaw !== undefined && s.cos === undefined) {
        s.cos = Math.cos(s.yaw);
        s.sin = Math.sin(s.yaw);
      }
      this.cells(s, (k) => (this.map.get(k) ?? this.map.set(k, []).get(k)).push(s));
    }
    return this;
  }
  remove(...list) {
    for (const s of list.flat())
      this.cells(s, (k) => {
        const l = this.map.get(k),
          i = l?.indexOf(s) ?? -1;
        if (i >= 0) l.splice(i, 1);
      });
  }
  near(x, z, r, fn) {
    const c = this.cell,
      stamp = ++this.stamp;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const l = this.map.get(i * 4096 + j);
        if (l)
          for (const s of l) {
            if (s.stamp === stamp || s.off) continue;
            s.stamp = stamp;
            fn(s);
          }
      }
  }
  /** Highest top under a point that feet at height y could stand on, or -Infinity. */
  top(x, z, y, r = 0.12) {
    let best = -Infinity;
    this.near(x, z, r, (s) => {
      if (s.shape) {
        const t = s.shape.top(x, z);
        if (t <= y + STEP && t > best) best = t;
        return;
      }
      if (s.y1 > y + STEP || s.y1 <= best || s.noTop) return;
      if (inside(s, x, z, r)) best = s.y1;
    });
    return best;
  }
  /** Is this point inside something big: a house, a tower? (r: how far to stay away) */
  wall(x, y, z, r = 0.5) {
    let hit = false;
    this.near(x, z, r, (s) => {
      if (s.shape) return void (hit ||= s.shape.inside(x, y, z));
      if (hit || y > s.y1 + 0.3 || y < s.y0 - 0.3 || s.y1 - s.y0 < 1.6 || (s.r ?? Math.min(s.hx, s.hz)) < (s.r ? 1.2 : 0.4)) return;
      hit = inside(s, x, z, r);
    });
    return hit;
  }
  /** Push a body (radius r, feet y, height h) out of everything. Returns true if it touched. */
  push(p, r, h = 1.1) {
    let hit = null;
    for (let pass = 0; pass < 2; pass++)
      this.near(p.x, p.z, r + 0.1, (s) => {
        if (p.y >= s.y1 - STEP || p.y + h <= s.y0) return;
        if (s.shape) {
          if (s.shape.push(p, r)) hit = s;
          return;
        }
        if (s.r !== undefined) {
          const dx = p.x - s.x,
            dz = p.z - s.z,
            d = Math.hypot(dx, dz),
            m = s.r + r;
          if (d >= m) return;
          const k = d > 1e-4 ? m / d : 0;
          p.x = s.x + (k ? dx * k : m);
          p.z = s.z + dz * k;
          hit = s;
          return;
        }
        // Into the box's own frame
        const dx = p.x - s.x,
          dz = p.z - s.z,
          u = dx * s.cos - dz * s.sin,
          v = dx * s.sin + dz * s.cos;
        const cu = clamp(u, -s.hx, s.hx),
          cv = clamp(v, -s.hz, s.hz);
        let nu = u - cu,
          nv = v - cv,
          d = Math.hypot(nu, nv);
        let ou = u,
          ov = v;
        if (d >= r) return;
        if (d > 1e-5) {
          ou = cu + (nu / d) * r;
          ov = cv + (nv / d) * r;
        } else {
          const ex = s.hx - Math.abs(u),
            ez = s.hz - Math.abs(v);
          if (ex < ez) ou = Math.sign(u || 1) * (s.hx + r);
          else ov = Math.sign(v || 1) * (s.hz + r);
        }
        p.x = s.x + ou * s.cos + ov * s.sin;
        p.z = s.z - ou * s.sin + ov * s.cos;
        hit = s;
      });
    return hit;
  }
}
function inside(s, x, z, r) {
  const dx = x - s.x,
    dz = z - s.z;
  if (s.r !== undefined) return dx * dx + dz * dz < (s.r + r) ** 2;
  return Math.abs(dx * s.cos - dz * s.sin) < s.hx + r && Math.abs(dx * s.sin + dz * s.cos) < s.hz + r;
}

export class IslandSpace {
  constructor(world) {
    this.id = "island";
    this.world = world;
    this.ground = world.ground;
    this.solids = new Solids();
    this.solids.add(world.colliders.map((c) => ({ ...c, noTop: c.y1 - c.y0 > 5 })));
    this.outside = true;
  }
  floor(x, z, y) {
    return Math.max(this.ground.heightAt(x, z), this.solids.top(x, z, y));
  }
  water(x, z) {
    return this.ground.waterAt(x, z);
  }
  slope(x, z) {
    return this.ground.slopeAt(x, z);
  }
  surface(x, z, y) {
    if (y > this.ground.heightAt(x, z) + 0.12) {
      let s = "wood";
      this.solids.near(x, z, 0.2, (q) => q.surface && inside(q, x, z, 0.1) && (s = q.surface));
      return s;
    }
    return this.ground.surfaceAt(x, z);
  }
  /** The sea politely brings you back. Returns a drift velocity. */
  current(x, z, out) {
    const d = coastDistance(x, z),
      k = smooth(-46, -74, d),
      r = Math.hypot(x, z) || 1;
    out.x = (-x / r) * k * 6;
    out.z = (-z / r) * k * 6;
    return k;
  }
}

export class RoomSpace {
  constructor(room) {
    this.id = room.name;
    this.room = room;
    this.solids = new Solids(3);
    const own = room.solids.map((s) => ({ ...s }));
    this.solids.add(own);
    this.outside = false;
    const at = room.spots?.doorIn ?? room.spots?.arrive;
    if (at) this.survey(own, at);
  }
  floor(x, z, y) {
    return Math.max(this.room.heightAt(x, z, y), this.solids.top(x, z, y));
  }
  /** Which parts of the floor can be reached at all? 0 behind the walls, 1 in the room, 2 wall. */
  survey(list, from) {
    const C = 0.15,
      walls = list.filter((s) => s.y1 - from.y > 1.7 && s.y0 - from.y < 1 && (s.r ?? Math.min(s.hx, s.hz)) > 0);
    let x0 = from.x - 1,
      x1 = from.x + 1,
      z0 = from.z - 1,
      z1 = from.z + 1;
    for (const s of walls) {
      const r = s.r ?? Math.hypot(s.hx, s.hz);
      x0 = Math.min(x0, s.x - r);
      x1 = Math.max(x1, s.x + r);
      z0 = Math.min(z0, s.z - r);
      z1 = Math.max(z1, s.z + r);
    }
    const nx = Math.ceil((x1 - x0) / C) + 1,
      nz = Math.ceil((z1 - z0) / C) + 1,
      m = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (walls.some((s) => inside(s, x0 + i * C, z0 + j * C, 0.05))) m[j * nx + i] = 2;
    const queue = [Math.round((from.z - z0) / C) * nx + Math.round((from.x - x0) / C)];
    m[queue[0]] = 1;
    let edge = false;
    while (queue.length) {
      const k = queue.pop(),
        i = k % nx,
        j = (k / nx) | 0;
      if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) edge = true;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + u,
          b = j + v;
        if (a < 0 || b < 0 || a >= nx || b >= nz || m[b * nx + a]) continue;
        m[b * nx + a] = 1;
        queue.push(b * nx + a);
      }
    }
    this.plan = edge ? null : { m, nx, nz, x0, z0, C }; // a room with a hole in its walls has no outside
  }
  /** Behind the wallpaper, where nobody should be. */
  lost(x, z) {
    const q = this.plan;
    if (!q) return false;
    const i = Math.round((x - q.x0) / q.C),
      j = Math.round((z - q.z0) / q.C);
    return i < 0 || j < 0 || i >= q.nx || j >= q.nz || q.m[j * q.nx + i] === 0;
  }
  water() {
    return -99;
  }
  slope() {
    return 0;
  }
  /** Stairs slow one down. */
  pace(x, z, y) {
    return this.room.paceAt?.(x, z, y) ?? 1;
  }
  surface(x, z, y) {
    return this.room.surfaceAt?.(x, z, y) ?? (this.id === "shop" ? "wood" : "stone");
  }
  current(x, z, out) {
    out.x = out.z = 0;
    return 0;
  }
}
export { STEP, inside };
