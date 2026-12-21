// Shared map data keeps scenery, collision, walking routes, and terrain aligned.
export const WORLD = Object.freeze({
  minX: -72,
  maxX: 88,
  minZ: -72,
  maxZ: 72,
});
export const CLEARINGS = [
  { id: "village", x: -4, z: 0, radius: 11 },
  { id: "glade", x: 23, z: -6, radius: 6 },
  { id: "ruins", x: 47, z: -39, radius: 7 },
  { id: "meadow", x: 54, z: 29, radius: 8 },
  { id: "lake", x: -29, z: 40, radius: 7 },
  { id: "lookout", x: -34, z: -37, radius: 7 },
];
export const PONDS = [
  { x: 9.4, z: -6.5, rx: 2.9, rz: 2.3 },
  { x: -29, z: 29, rx: 8, rz: 6.5 },
  { x: 61, z: -37, rx: 6.5, rz: 5 },
];
export function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function rollingHeight(x, z) {
  const village = smooth(12, 25, Math.hypot(x, z));
  return (
    0.12 +
    village *
      (1.15 * Math.sin(x * 0.055) * Math.cos(z * 0.045) +
        0.65 * Math.sin((x + z) * 0.075) +
        0.4 * Math.cos(z * 0.11))
  );
}
export function waterHeight(pond) {
  return rollingHeight(pond.x, pond.z) + 0.03;
}
export function terrainHeight(x, z) {
  let h = rollingHeight(x, z);
  for (const pond of PONDS) {
    const r = Math.hypot((x - pond.x) / pond.rx, (z - pond.z) / pond.rz);
    if (r > 1.7) continue;
    const water = waterHeight(pond),
      shore = water + 0.07;
    const basin = water - 0.25 + smooth(0.82, 1.08, r) * 0.32;
    h = r < 1.08 ? basin : shore + (h - shore) * smooth(1.08, 1.7, r);
  }
  return h;
}
export function onDock(x, z) {
  return x > -30.15 && x < -27.85 && z > 32.4 && z < 36.8;
}
export function onLookout(x, z) {
  return x > -36.5 && x < -31.5 && z > -41.925 && z < -38.075;
}
export function floorHeight(x, z) {
  if (onLookout(x, z)) return terrainHeight(-34, -40) + 0.275;
  if (onDock(x, z)) return waterHeight(PONDS[1]) + 0.25;
  return x > -10.8 && x < -1.6 && z < 1.2 && z > -4
    ? 0.27
    : terrainHeight(x, z) - 0.01;
}
const routes = [
  [
    [-12, 3],
    [0, 3],
    [16, -1],
    [27, -7],
    [39, -18],
    [47, -35],
    [49, -47],
    [66, -46],
    [75, -24],
    [67, 5],
    [56, 28],
    [43, 39],
    [22, 36],
    [0, 21],
    [-12, 3],
  ],
  [
    [0, 21],
    [-16, 26],
    [-28, 40],
    [-46, 36],
    [-54, 20],
    [-47, -2],
    [-39, -22],
    [-33, -39],
    [-17, -36],
    [1, -23],
    [16, -1],
  ],
  [
    [-12, 3],
    [-24, 0],
    [-47, -2],
  ],
  [
    [27, -7],
    [31, 11],
    [43, 39],
  ],
  [
    [49, -47],
    [26, -55],
    [0, -53],
    [-33, -39],
  ],
  [
    [0, 3],
    [0.5, -8],
    [1, -23],
  ],
];
function spline(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[i],
      c = points[i + 1],
      d = points[Math.min(points.length - 1, i + 2)];
    const steps = Math.max(
      3,
      Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5),
    );
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * b[k] +
              (-a[k] + c[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 +
              (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3),
        ),
      );
    }
  }
  out.push(points.at(-1));
  return out;
}
export const PATHS = routes.map((r, i) => ({
  width: i < 2 ? 1.35 : 1.05,
  points: spline(r),
}));
const pathCells = new Map();
function cellKey(x, z, size = 12) {
  return `${Math.floor(x / size)},${Math.floor(z / size)}`;
}
for (const path of PATHS)
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1],
      b = path.points[i],
      segment = { a, b, width: path.width };
    for (
      let x = Math.floor((Math.min(a[0], b[0]) - 7) / 12);
      x <= Math.floor((Math.max(a[0], b[0]) + 7) / 12);
      x++
    )
      for (
        let z = Math.floor((Math.min(a[1], b[1]) - 7) / 12);
        z <= Math.floor((Math.max(a[1], b[1]) + 7) / 12);
        z++
      ) {
        const key = `${x},${z}`;
        if (!pathCells.has(key)) pathCells.set(key, []);
        pathCells.get(key).push(segment);
      }
  }
export function pathDistance(x, z) {
  let best = Infinity;
  for (const { a, b, width } of pathCells.get(cellKey(x, z)) || []) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      t = Math.max(
        0,
        Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)),
      );
    best = Math.min(
      best,
      Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - width,
    );
  }
  return best;
}
export function inPond(x, z, padding = 0) {
  return PONDS.some(
    (p) =>
      Math.hypot((x - p.x) / (p.rx + padding), (z - p.z) / (p.rz + padding)) <
      1,
  );
}
export function inShop(x, z, padding = 0) {
  return (
    x > -10.7 - padding &&
    x < -1.7 + padding &&
    z > -8.7 - padding &&
    z < -3.95 + padding
  );
}
export function clearingDistance(x, z) {
  return Math.min(
    ...CLEARINGS.map((c) => Math.hypot(x - c.x, z - c.z) - c.radius),
  );
}
export function plantable(x, z, margin = 0) {
  return (
    !onDock(x, z) &&
    !onLookout(x, z) &&
    !inPond(x, z, margin + 0.5) &&
    !inShop(x, z, 2) &&
    !(x > -11 && x < -1.4 && z < 1.5 && z > -9) &&
    pathDistance(x, z) > margin
  );
}
const rng = seededRandom(41027);
export const TREES = [];
for (let x = -90; x < 108; x += 4.2)
  for (let z = -90; z < 91; z += 4.2) {
    const tx = x + (rng() - 0.5) * 3.2,
      tz = z + (rng() - 0.5) * 3.2,
      scale = 0.82 + rng() * 0.55;
    if (!plantable(tx, tz, 1.35) || clearingDistance(tx, tz) < 0 || rng() < 0.1)
      continue;
    const pine = tz < -20 ? rng() < 0.7 : rng() < 0.24;
    TREES.push({
      x: tx,
      z: tz,
      scale,
      rotation: rng() * Math.PI * 2,
      kind: pine ? "pine" : rng() < 0.28 ? "birch" : "oak",
      radius: 0.34 * scale,
    });
  }
const treeCells = new Map();
for (const t of TREES) {
  const k = cellKey(t.x, t.z, 4);
  if (!treeCells.has(k)) treeCells.set(k, []);
  treeCells.get(k).push(t);
}
function nearTrees(x, z) {
  const out = [];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      out.push(...(treeCells.get(cellKey(x + i * 4, z + j * 4, 4)) || []));
  return out;
}
export function isWalkable(x, z, padding = 0.28) {
  if (
    x < WORLD.minX + padding ||
    x > WORLD.maxX - padding ||
    z < WORLD.minZ + padding ||
    z > WORLD.maxZ - padding ||
    inShop(x, z, padding) ||
    (inPond(x, z, padding) && !onDock(x, z))
  )
    return false;
  return !nearTrees(x, z).some(
    (t) => Math.hypot(x - t.x, z - t.z) < t.radius + padding,
  );
}
export function nearestWalkable(x, z) {
  x = Math.max(WORLD.minX + 0.5, Math.min(WORLD.maxX - 0.5, x));
  z = Math.max(WORLD.minZ + 0.5, Math.min(WORLD.maxZ - 0.5, z));
  if (isWalkable(x, z)) return { x, z };
  for (let r = 0.5; r <= 14; r += 0.5)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        px = x + Math.cos(a) * r,
        pz = z + Math.sin(a) * r;
      if (isWalkable(px, pz)) return { x: px, z: pz };
    }
  return { x: -5.4, z: 2.8 };
}
export function moveSafely(from, to) {
  let x = from.x,
    z = from.z;
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - x, to.z - z) / 0.22)),
    dx = (to.x - x) / steps,
    dz = (to.z - z) / steps;
  for (let i = 0; i < steps; i++) {
    if (isWalkable(x + dx, z + dz)) {
      x += dx;
      z += dz;
    } else if (isWalkable(x + dx, z)) x += dx;
    else if (isWalkable(x, z + dz)) z += dz;
  }
  return { x, z };
}
function clearLine(a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.45));
  for (let i = 1; i <= n; i++)
    if (!isWalkable(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n))
      return false;
  return true;
}
const step = 1.6,
  cols = Math.ceil((WORLD.maxX - WORLD.minX) / step),
  rows = Math.ceil((WORLD.maxZ - WORLD.minZ) / step);
const gridPoint = (i) => ({
  x: WORLD.minX + ((i % cols) + 0.5) * step,
  z: WORLD.minZ + (Math.floor(i / cols) + 0.5) * step,
});
const gridIndex = (p) =>
  Math.max(0, Math.min(rows - 1, Math.floor((p.z - WORLD.minZ) / step))) *
    cols +
  Math.max(0, Math.min(cols - 1, Math.floor((p.x - WORLD.minX) / step)));
const passable = new Uint8Array(cols * rows);
for (let i = 0; i < passable.length; i++) {
  const p = gridPoint(i);
  passable[i] = isWalkable(p.x, p.z, 0.4) ? 1 : 0;
}
function nearestGrid(p) {
  const center = gridIndex(p),
    cx = center % cols,
    cz = Math.floor(center / cols);
  let best = -1,
    dist = Infinity;
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx,
        z = cz + dz;
      if (x < 0 || x >= cols || z < 0 || z >= rows) continue;
      const i = z * cols + x,
        q = gridPoint(i),
        d = Math.hypot(p.x - q.x, p.z - q.z);
      if (passable[i] && d < dist && clearLine(p, q)) {
        best = i;
        dist = d;
      }
    }
  return best;
}
export function findRoute(from, destination) {
  const end = nearestWalkable(destination.x, destination.z);
  if (clearLine(from, end)) return [end];
  const start = nearestGrid(from),
    goal = nearestGrid(end);
  if (start < 0 || goal < 0) return [];
  const score = new Float32Array(passable.length);
  score.fill(Infinity);
  score[start] = 0;
  const previous = new Int32Array(passable.length);
  previous.fill(-1);
  const closed = new Uint8Array(passable.length),
    heap = [];
  function push(i, f) {
    let n = heap.length;
    heap.push({ i, f });
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (heap[p].f <= f) break;
      [heap[p], heap[n]] = [heap[n], heap[p]];
      n = p;
    }
  }
  function pop() {
    const top = heap[0],
      last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let n = 0;
      while (true) {
        let c = n * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++;
        if (heap[n].f <= heap[c].f) break;
        [heap[n], heap[c]] = [heap[c], heap[n]];
        n = c;
      }
    }
    return top.i;
  }
  const goalPoint = gridPoint(goal);
  push(start, 0);
  while (heap.length) {
    const current = pop();
    if (closed[current]) continue;
    if (current === goal) {
      const route = [end];
      let i = current;
      while (i !== start) {
        route.push(gridPoint(i));
        i = previous[i];
      }
      route.push(gridPoint(start));
      route.reverse();
      const simple = [];
      let anchor = from,
        j = 0;
      while (j < route.length) {
        let k = j;
        while (k + 1 < route.length && clearLine(anchor, route[k + 1])) k++;
        simple.push(route[k]);
        anchor = route[k];
        j = k + 1;
      }
      return simple;
    }
    closed[current] = 1;
    const cx = current % cols,
      cz = Math.floor(current / cols),
      p = gridPoint(current);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const x = cx + dx,
          z = cz + dz;
        if (x < 0 || x >= cols || z < 0 || z >= rows) continue;
        const next = z * cols + x;
        if (!passable[next] || closed[next]) continue;
        if (dx && dz && (!passable[cz * cols + x] || !passable[z * cols + cx]))
          continue;
        const q = gridPoint(next);
        if (!clearLine(p, q)) continue;
        const cost =
          score[current] +
          Math.hypot(dx, dz) * (pathDistance(q.x, q.z) < 0.3 ? 1 : 1.4);
        if (cost >= score[next]) continue;
        score[next] = cost;
        previous[next] = current;
        push(
          next,
          cost + Math.hypot(q.x - goalPoint.x, q.z - goalPoint.z) / step,
        );
      }
  }
  return [];
}
