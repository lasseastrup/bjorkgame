// Where a room is full of things. The hero walks around tables and barrels, but the lens also bumps into lamps, shelves
// and garlands: here every room is a box of little cubes, and each one knows whether there is something in it.

export class Stuff {
  /** pieces: [{ name, position (Float32Array), index, ranges: [[start, count], …] }] in the room's own coordinates. */
  constructor(pieces, size = 0.12) {
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const { position: p } of pieces)
      for (let i = 0; i < p.length; i++) {
        const k = i % 3;
        if (p[i] < lo[k]) lo[k] = p[i];
        if (p[i] > hi[k]) hi[k] = p[i];
      }
    this.size = size;
    this.lo = lo;
    this.n = lo.map((v, k) => Math.max(1, Math.ceil((hi[k] - v) / size) + 1));
    this.names = [null, ...pieces.map((p) => p.name)];
    this.cells = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); // which piece, 0 = air
    pieces.forEach((p, i) => this.fill(p, i + 1));
  }
  at(x, y, z) {
    const { lo, n, size } = this,
      i = Math.floor((x - lo[0]) / size),
      j = Math.floor((y - lo[1]) / size),
      k = Math.floor((z - lo[2]) / size);
    return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (k * n[1] + j) * n[0] + i;
  }
  /** Sprinkle points over every triangle, close enough together to hit each cube it goes through. */
  fill({ position: p, index, ranges }, id) {
    const step = this.size * 0.7;
    for (const [start, count] of ranges)
      for (let t = start; t < start + count; t += 3) {
        const a = index[t] * 3,
          b = index[t + 1] * 3,
          c = index[t + 2] * 3;
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2],
          vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        const m = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / step));
        for (let i = 0; i <= m; i++)
          for (let j = 0; i + j <= m; j++) {
            const q = this.at(p[a] + (ux * i + vx * j) / m, p[a + 1] + (uy * i + vy * j) / m, p[a + 2] + (uz * i + vz * j) / m);
            if (q >= 0 && !this.cells[q]) this.cells[q] = id;
          }
      }
  }
  /** Is there something here? `there` says which pieces are in the room at the moment. */
  full(x, y, z, there) {
    const q = this.at(x, y, z),
      id = q < 0 ? 0 : this.cells[q];
    return id > 0 && there(this.names[id]);
  }
  /** How much of the way from a lens to a face is not air, 0..1. What the face itself leans on does not count. */
  between(a, b, there) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      l = Math.hypot(dx, dy, dz),
      n = Math.ceil((l - 0.45) / (this.size * 0.7));
    let hits = 0;
    for (let i = 0; i < n; i++) {
      const t = (i * this.size * 0.7) / l;
      if (this.full(a.x + dx * t, a.y + dy * t, a.z + dz * t, there)) hits++;
    }
    return Math.min(1, hits / 5);
  }
  /** Would a lens stand inside something, or with its nose right up against it? */
  tight(a, there, r = 0.24) {
    for (let i = 0; i < 27; i++) {
      const x = (i % 3) - 1,
        y = (Math.floor(i / 3) % 3) - 1,
        z = Math.floor(i / 9) - 1,
        k = r / Math.max(1, Math.hypot(x, y, z));
      if (this.full(a.x + x * k, a.y + y * k, a.z + z * k, there)) return true;
    }
    return false;
  }
}
