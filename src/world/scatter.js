// Where everything grows. Deterministic, so the island is the same for everybody.
import { HALF, REGIONS, PLACES, STREAM, OUTLET, regionInfluence, coastDistance, streamNear, waterLevelAt, BOG_WATER } from "./map.js";
import { rng, noise2, fbm, clamp, smooth, lerp, TAU } from "../core/math.js";

class Spacing {
  constructor(cell = 4) {
    this.c = cell;
    this.m = new Map();
  }
  key(x, z) {
    return Math.floor(x / this.c) * 9999 + Math.floor(z / this.c);
  }
  free(x, z, r) {
    const n = Math.ceil((r + 1) / this.c);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (const p of this.m.get(this.key(x + i * this.c, z + j * this.c)) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < r + p[2]) return false;
    return true;
  }
  add(x, z, r) {
    const k = this.key(x, z);
    if (!this.m.has(k)) this.m.set(k, []);
    this.m.get(k).push([x, z, r]);
  }
}

const P = PLACES;
/** Kept clear for buildings and play. [x, z, radius] */
export const CLEAR = [
  [0, 0, 17.5],
  [P.noseCave.x, P.noseCave.z, 13],
  [P.forestGlade.x, P.forestGlade.z, 17],
  [P.swing.x, P.swing.z, 8],
  [P.cliff.x + 4, P.cliff.z, 9],
  [P.windmill.x, P.windmill.z, 11],
  [P.farm.x, P.farm.z, 14],
  [P.lighthouse.x, P.lighthouse.z, 14],
  [P.jetty.x, P.jetty.z, 14],
  [P.toes.x, P.toes.z, 13],
  [P.bogStage.x, P.bogStage.z, 13],
  [P.bogHut.x, P.bogHut.z, 9],
  [P.plateau.x, P.plateau.z, 18],
  [P.gate.x, P.gate.z, 11],
  [P.ruin.x, P.ruin.z, 20],
  [P.spring.x, P.spring.z - 4, 9],
];
/** The fruit by the house, and raspberries where a path goes by: [kind, x, z, size]. */
const GARDEN = [
  ["cherry", 16.4, -8.4, 1], ["pear", -18.6, 11.6, 0.95], ["plum", -20.2, 0.6, 0.95],
  ["raspberry", 12.6, 4.2, 0.95], ["raspberry", 13.4, 2.9, 1.05], ["raspberry", 13.7, 1.4, 0.9],
  ["raspberry", 27.5, 85.6, 1], ["raspberry", 29, 84.9, 0.9], ["raspberry", 74, 102.4, 1.05], ["raspberry", 118.6, 79.4, 0.95],
];
/** What the farmer's apple trees really are, and where along the ways a raspberry bush would be welcome. */
const FARM = [[36, 100, "pear"], [38, 90, "plum"], [58, 106, "cherry"], [62, 92, "cherry"]],
  WILD = [[-42, 63], [-88, 34], [-91, 27], [-158, 17], [-93, -44]];
const clearOf = (x, z, extra = 0) => CLEAR.every((c) => Math.hypot(x - c[0], z - c[1]) > c[2] + extra);
export const inField = (x, z, pad = 0) => Math.abs(x - P.field.x) < P.field.w / 2 + pad && Math.abs(z - P.field.z) < P.field.d / 2 + pad;

export function scatter(ground, amount = 1) {
  const R = rng(20261223);
  const out = {},
    colliders = [],
    big = new Spacing(6),
    small = new Spacing(2);
  const put = (kind, x, z, s, { tint = R(), sink = 0, y = null, yaw = R() * TAU, solid = 0, tall = 6 } = {}) => {
    (out[kind] ||= []).push([x, (y ?? ground.heightAt(x, z)) - sink, z, s, Math.cos(yaw), Math.sin(yaw), R(), tint]);
    if (solid) colliders.push({ x, z, r: solid, y0: ground.heightAt(x, z) - 1, y1: ground.heightAt(x, z) + tall });
  };
  const nearPath = (x, z, r) => {
    for (let i = 0; i < 8; i++) if (ground.path(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r) > 0.25) return true;
    return ground.path(x, z) > 0.15;
  };
  const dry = (x, z, m = 0.4) => ground.heightAt(x, z) > waterLevelAt(x, z) + m;
  const each = (x0, z0, x1, z1, step, fn) => {
    for (let z = z0; z < z1; z += step)
      for (let x = x0; x < x1; x += step) {
        const a = x + R() * step,
          b = z + R() * step;
        fn(a, b);
      }
  };
  const box = (id, k = 1.25) => {
    const r = REGIONS[id];
    return [r.x - r.r * k, r.z - r.r * k, r.x + r.r * k, r.z + r.r * k];
  };
  const v = (n, seed) => `${n}${1 + ((seed * n.length * 7919) | 0) % 2}`;
  const tree = (kind, x, z, s, solid, variants = 2) => {
    big.add(x, z, 1.5);
    put(`${kind}${(R() * variants) | 0}`, x, z, s, { solid: solid * s, sink: 0.05 });
  };

  // Trees set by hand, because views need them.
  tree("oak", -11.5, -12.5, 1.02, 0.62);
  // (East and south of the house stay open: that way lies the sea, and from there the house is seen.)
  tree("apple", 10.2, -13.4, 1.0, 0.26);
  tree("apple", -14.6, -2.4, 0.86, 0.26);
  tree("birch", -14.8, 5.2, 0.8, 0.2);
  tree("oak", -96.5, 56.5, 1.35, 0.62); // the swing hangs here
  for (const [x, z, s] of [[-66, 88, 1.0], [-20, 118.5, 1.1], [-62, 112, 0.9], [-12, 98, 0.85]]) tree("willow", x, z, s, 0.62);
  tree("oak", 74, 150, 1.25, 0.62);
  tree("oak", 146, 98, 1.1, 0.62);
  for (const [x, z] of [[40, 108], [36, 100], [38, 90], [58, 106], [62, 92]]) tree("apple", x, z, R.range(0.85, 1.1), 0.26);

  // Beech forest
  each(...box("forest", 1.2), 6.1, (x, z) => {
    const f = regionInfluence("forest", x, z, 24) * smooth(6, 16, coastDistance(x, z));
    if (R() > f * 1.05 * smooth(-0.62, -0.1, fbm(x / 26, z / 26, 2) + 0.25)) return;
    if (!clearOf(x, z, 1) || nearPath(x, z, 2.3) || !dry(x, z) || ground.slopeAt(x, z) > 0.8 || !big.free(x, z, 3.1)) return;
    const k = R();
    if (k < 0.78) tree("beech", x, z, R.range(0.82, 1.18), 0.44);
    else if (k < 0.9) tree("oak", x, z, R.range(0.8, 1.05), 0.6);
    else tree("birch", x, z, R.range(0.8, 1.1), 0.2);
  });
  // Dark forest
  each(...box("dark", 1.25), 5.4, (x, z) => {
    const f = regionInfluence("dark", x, z, 22) * smooth(5, 14, coastDistance(x, z));
    if (R() > f * 1.08) return;
    if (!clearOf(x, z, 1) || nearPath(x, z, 2.1) || !dry(x, z) || ground.slopeAt(x, z) > 0.95 || !big.free(x, z, 2.6)) return;
    R() < 0.84 ? tree("spruce", x, z, R.range(0.85, 1.4), 0.34) : tree("dead", x, z, R.range(0.9, 1.4), 0.34);
  });
  // Mountain forest thins out towards the snow
  each(...box("mountain", 1.25), 7, (x, z) => {
    const f = regionInfluence("mountain", x, z, 30),
      h = ground.heightAt(x, z);
    if (R() > f * (1 - smooth(15, 31, h)) * 0.72 * smooth(-0.35, 0.2, fbm(x / 22 + 5, z / 22, 2) + 0.2)) return;
    if (!clearOf(x, z, 1) || nearPath(x, z, 2.4) || !dry(x, z) || ground.slopeAt(x, z) > 0.85 || ground.rock(x, z) > 0.4 || !big.free(x, z, 3)) return;
    tree(h > 21 ? "snowspruce" : "spruce", x, z, R.range(0.65, 1.15) * (h > 24 ? 0.8 : 1), 0.34);
  });
  // Bog: crooked dead trees and birches on the drier lumps
  each(...box("bog", 1.2), 9, (x, z) => {
    const f = regionInfluence("bog", x, z, 24);
    if (R() > f * 0.62 || !clearOf(x, z, 2) || nearPath(x, z, 2.2) || !dry(x, z, 0.18) || !big.free(x, z, 4)) return;
    R() < 0.5 ? tree("dead", x, z, R.range(0.7, 1.1), 0.34) : tree("birch", x, z, R.range(0.55, 0.85), 0.2);
  });
  // Open country: groves and lone trees
  each(-HALF, -HALF, HALF, HALF, 12, (x, z) => {
    const c = coastDistance(x, z);
    if (c < 12) return;
    const wild = 1 - Math.max(regionInfluence("forest", x, z), regionInfluence("dark", x, z), regionInfluence("bog", x, z), regionInfluence("mountain", x, z));
    const n = fbm(x / 33 + 11, z / 33, 2);
    if (R() > wild * (smooth(0.12, 0.42, n) * 0.7 + 0.035)) return;
    if (!clearOf(x, z, 6) || Math.hypot(x, z) < 58 || inField(x, z, 9) || nearPath(x, z, 4) || !dry(x, z) || ground.sand(x, z) > 0.2 || !big.free(x, z, 5)) return;
    const k = R();
    if (k < 0.5) tree("birch", x, z, R.range(0.8, 1.1), 0.2);
    else if (k < 0.75) tree("oak", x, z, R.range(0.8, 1.15), 0.6);
    else tree("beech", x, z, R.range(0.7, 0.95), 0.44);
  });

  // Bushes along forest edges, hedges, heather and rose hips
  each(-HALF, -HALF, HALF, HALF, 5.2, (x, z) => {
    const c = coastDistance(x, z);
    if (c < 9) return;
    const fo = regionInfluence("forest", x, z, 30),
      da = regionInfluence("dark", x, z, 30),
      mo = regionInfluence("mountain", x, z, 30),
      be = regionInfluence("beach", x, z, 20),
      h = ground.heightAt(x, z);
    if (!clearOf(x, z, 1) || Math.hypot(x, z) < 21 || inField(x, z, 2.5) || nearPath(x, z, 1.8) || !dry(x, z) || ground.slopeAt(x, z) > 0.9 || !big.free(x, z, 1.4)) return;
    if (be > 0.4 && ground.sand(x, z) < 0.92 && ground.sand(x, z) > 0.05 && c > 15) {
      if (R() < 0.42) {
        put("rose", x, z, R.range(0.7, 1.25), { sink: 0.1 });
        big.add(x, z, 1);
      }
      return;
    }
    if (ground.sand(x, z) > 0.3 || ground.rock(x, z) > 0.4) return;
    if (mo > 0.35 && h > 9 && h < 26 && R() < 0.3) return void put("heather", x, z, R.range(0.6, 1.1), { sink: 0.06 });
    const edge = 4 * fo * (1 - fo) + 2.2 * da * (1 - da);
    const n = smooth(0.1, 0.5, fbm(x / 17 + 3, z / 17 + 8, 2));
    if (R() < 0.1 * edge + 0.3 * edge * n + 0.035 * n * (1 - mo) + 0.05 * fo) {
      put(R() < 0.28 && da < 0.3 ? "elder" : "hazel", x, z, R.range(0.75, 1.35), { sink: 0.08 });
      big.add(x, z, 1);
    }
  });

  // Ferns, forest flowers, mushrooms
  const greens = (id, step, fn) => each(...box(id, 1.2), step, (x, z) => {
    const f = regionInfluence(id, x, z, 18);
    if (f < 0.25 || !clearOf(x, z, -3) || nearPath(x, z, 0.7) || !dry(x, z, 0.2) || ground.slopeAt(x, z) > 1.1 || !big.free(x, z, 0.1)) return;
    fn(x, z, f);
  });
  greens("forest", 2.3, (x, z, f) => {
    const n = fbm(x / 12, z / 12 + 60, 2),
      k = R();
    if (k < 0.34 * smooth(-0.05, 0.35, n)) put("fern", x, z, R.range(0.75, 1.3));
    else if (k > 1 - 0.75 * smooth(0.0, 0.35, -n)) put("anemone", x, z, R.range(0.9, 1.4));
    else if (k > 0.34 && k < 0.355) put("brown", x, z, R.range(0.9, 1.5));
    else if (k > 0.355 && k < 0.366) put("fly", x, z, R.range(0.9, 1.6));
  });
  greens("dark", 2.6, (x, z) => {
    const k = R(),
      n = fbm(x / 10 + 5, z / 10, 2);
    if (k < 0.24 * smooth(-0.1, 0.3, n)) put("fern", x, z, R.range(0.7, 1.2), { tint: 0.15 });
    else if (k > 0.945) put("bluecap", x, z, R.range(1.0, 2.1));
    else if (k > 0.93) put("fly", x, z, R.range(0.9, 1.7));
  });
  // Flowers of the open land
  each(-HALF, -HALF, HALF, HALF, 2.5, (x, z) => {
    const g = ground.grass(x, z);
    if (g < 0.55 || !dry(x, z, 0.25) || ground.slopeAt(x, z) > 1.2) return;
    const fo = regionInfluence("forest", x, z, 20),
      da = regionInfluence("dark", x, z, 20);
    if (fo > 0.6 || da > 0.4 || inField(x, z, 1) || (Math.abs(x) < 9.5 && z > -12 && z < 7) || nearPath(x, z, 0.35)) return;
    const n = fbm(x / 13 + 20, z / 13, 2),
      m = noise2(x / 21, z / 21 + 90),
      me = regionInfluence("meadow", x, z, 30),
      mo = regionInfluence("mountain", x, z, 26),
      bo = regionInfluence("bog", x, z, 20),
      be = regionInfluence("beach", x, z, 20);
    const dens = smooth(-0.12, 0.35, n) * (0.35 + 0.4 * me) + 0.05;
    if (R() > dens) return;
    const k = R();
    let kind;
    if (mo > 0.5) kind = k < 0.6 ? "alpine" : "clover";
    else if (be > 0.5) kind = "thrift";
    else if (bo > 0.5) kind = k < 0.5 ? "buttercup" : "clover";
    else if (me > 0.45) kind = m > 0.12 ? (k < 0.8 ? "poppy" : "daisy") : m < -0.15 ? (k < 0.7 ? "cornflower" : "daisy") : k < 0.6 ? "daisy" : "poppy";
    else kind = m > 0.1 ? (k < 0.75 ? "daisy" : "clover") : m < -0.2 ? (k < 0.7 ? "bluebell" : "daisy") : k < 0.55 ? "buttercup" : "daisy";
    put(kind, x, z, R.range(0.85, 1.35), { sink: 0.02 });
  });

  // Sunflowers stand in rows with a maze of lanes worn through them.
  {
    const F = P.field;
    for (let i = 0; i * 1.25 < F.w; i++)
      for (let j = 0; j * 1.15 < F.d; j++) {
        const x = F.x - F.w / 2 + i * 1.25 + R.range(-0.18, 0.18),
          z = F.z - F.d / 2 + j * 1.15 + R.range(-0.18, 0.18);
        if (fieldLane(x, z) || ground.heightAt(x, z) < 3.2) continue;
        put((i * 7 + j * 5) % 3 ? "sunflower" : "sunflower2", x, z, R.range(0.86, 1.16), { yaw: -2.4 + R.range(-0.45, 0.45), sink: 0.03, tint: R.range(0.35, 0.65) });
      }
  }

  // Water plants
  const shore = (x, z, kind, s, o) => {
    if (!small.free(x, z, 0.35) || nearPath(x, z, 0.8)) return;
    small.add(x, z, 0.35);
    put(kind, x, z, s, o);
  };
  const L = P.lake;
  for (let i = 0; i < 240; i++) {
    const a = R() * TAU,
      k = R.range(0.9, 1.07),
      x = L.x + Math.cos(a) * L.rx * k,
      z = L.z + Math.sin(a) * L.rz * k,
      d = L.y - ground.heightAt(x, z);
    if (d > -0.15 && d < 0.8 && noise2(x / 6, z / 6) > -0.12) shore(x, z, R() < 0.35 ? "cattail" : "reeds", R.range(0.8, 1.15));
  }
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU,
      k = R.range(0.45, 0.84),
      x = L.x + Math.cos(a) * L.rx * k,
      z = L.z + Math.sin(a) * L.rz * k;
    if (small.free(x, z, 1.4)) {
      small.add(x, z, 1.4);
      put("lily", x, z, R.range(0.9, 1.4), { y: L.y });
    }
  }
  for (const line of [STREAM, OUTLET])
    for (let i = 2; i < line.length; i += 3) {
      const p = line[i],
        a = R() * TAU,
        r = R.range(1.5, 2.7),
        x = p[0] + Math.cos(a) * r,
        z = p[1] + Math.sin(a) * r;
      if (nearPath(x, z, 2)) continue;
      if (R() < 0.42) shore(x, z, "reeds", R.range(0.5, 0.8));
      else if (R() < 0.5) {
        const s = R.range(0.22, 0.6);
        put(`stone${(R() * 3) | 0}`, x, z, s, { sink: s * 0.12 });
      }
    }
  each(...box("bog", 1.0), 2.4, (x, z) => {
    if (regionInfluence("bog", x, z, 14) < 0.5 || !clearOf(x, z, -2.5) || nearPath(x, z, 1)) return;
    const d = BOG_WATER - ground.heightAt(x, z);
    if (d > -0.12 && d < 0.42 && R() < 0.42) shore(x, z, R() < 0.55 ? "cattail" : "reeds", R.range(0.7, 1.05));
    else if (d > 0.35 && R() < 0.10) shore(x, z, "lily", R.range(0.7, 1.1), { y: BOG_WATER });
  });

  // Stones
  each(-HALF, -HALF, HALF, HALF, 7.5, (x, z) => {
    const mo = regionInfluence("mountain", x, z, 30),
      c = coastDistance(x, z),
      da = regionInfluence("dark", x, z, 20),
      rock = ground.rock(x, z);
    if (c < 0.5 || !clearOf(x, z, 0) || nearPath(x, z, 2) || Math.hypot(x, z) < 22 || inField(x, z, 2) || !big.free(x, z, 1.2)) return;
    if (R() > 0.03 + 0.24 * mo + 0.14 * da + (c < 9 && ground.sand(x, z) < 0.7 ? 0.5 : 0) + 0.12 * rock) return;
    const s = R.range(0.35, 1.25) * (1 + 0.5 * mo) * (R() < 0.12 ? 1.7 : 1),
      sl = ground.slopeAt(x, z);
    if (sl > 1.3) return;
    put(`${da > 0.4 || regionInfluence("forest", x, z) > 0.4 ? "mossy" : "stone"}${(R() * 3) | 0}`, x, z, s, { sink: s * (0.18 + sl * 0.3), solid: s > 0.55 ? s * 0.86 : 0, tall: s * 0.72, tint: R.range(0.35, 0.65) });
    big.add(x, z, s * 0.8);
  });
  greens("forest", 13, (x, z) => {
    if (R() < 0.42 && big.free(x, z, 2) && !nearPath(x, z, 3)) {
      big.add(x, z, 1.8);
      R() < 0.55 ? put("log0", x, z, R.range(0.8, 1.1)) : put("stump0", x, z, R.range(0.8, 1.2), { solid: 0.5, tall: 0.6 });
    }
  });
  greens("dark", 14, (x, z) => {
    if (R() < 0.35 && big.free(x, z, 2) && !nearPath(x, z, 3)) {
      big.add(x, z, 1.8);
      put("log0", x, z, R.range(0.8, 1.2));
    }
  });
  // The squirrel's stump, with a little room around it. Done last, so that nothing else moves.
  const Q = P.squirrel,
    room = (x, z, r) => Math.hypot(x - Q.x, z - Q.z) < r;
  for (const k in out) out[k] = out[k].filter((i) => !room(i[0], i[2], /^(beech|oak|birch|log|stump|stone|mossy|bush)/.test(k) ? Q.r : 1.1));
  const free = colliders.filter((c) => !room(c.x, c.z, Q.r)); // (a tree that is put up from here on goes into this list)
  put("stump0", Q.x, Q.z, 1, { yaw: 0.6, tint: 0.5 });
  const top = ground.heightAt(Q.x, Q.z);
  free.push({ x: Q.x, z: Q.z, r: 0.46, y0: top - 1, y1: top + 0.52 });
  // Fruit. By the house a tree of every kind and a hedge of raspberries; on the farm the five apple trees become a real
  // orchard; and here and there in the forest a bush that was a hazel turns out to have raspberries on it.
  for (const [kind, x, z, s] of GARDEN) {
    const hedge = kind === "raspberry";
    for (const k in out) if (!/^(sunflower|lily)/.test(k)) out[k] = out[k].filter((i) => Math.hypot(i[0] - x, i[2] - z) > (hedge ? 0.8 : 1.2));
    put(hedge ? kind : `${kind}${(R() * 2) | 0}`, x, z, s, { sink: hedge ? 0.06 : 0.05 });
    if (!hedge) free.push({ x, z, r: 0.26 * s, y0: ground.heightAt(x, z) - 1, y1: ground.heightAt(x, z) + 6 });
  }
  const turn = (from, to, x, z, r) => {
    let best = null;
    for (const k of from) for (const i of out[k] ?? []) if (Math.hypot(i[0] - x, i[2] - z) < r) (r = Math.hypot(i[0] - x, i[2] - z)), (best = [k, i]);
    if (!best) return;
    out[best[0]].splice(out[best[0]].indexOf(best[1]), 1);
    (out[to(best[0])] ||= []).push(best[1]);
  };
  for (const [x, z, kind] of FARM) turn(["apple0", "apple1"], (k) => kind + k.at(-1), x, z, 1);
  for (const [x, z] of WILD) turn(["hazel", "elder"], () => "raspberry", x, z, 3);
  return { items: out, colliders: free };
}

/** Lanes through the sunflowers: two loops and a middle, wide enough to run in. */
export function fieldLane(x, z) {
  const F = P.field,
    u = (x - F.x) / (F.w / 2),
    w = (z - F.z) / (F.d / 2);
  const W = 1.45;
  const wob = 0.05 * Math.sin(x * 0.35) + 0.04 * Math.sin(z * 0.5);
  const near = (d) => Math.abs(d) < W;
  // outer loop, inner loop, cross lanes, round clearing in the middle
  const r = Math.hypot(x - F.x, (z - F.z) * 1.25);
  if (r < 6.2) return true;
  const e1 = (Math.max(Math.abs(u) - 0.02, Math.abs(w)) - 0.74 + wob) * (F.d / 2),
    e2 = (Math.hypot(u, w) - 0.47 + wob) * (F.d / 2);
  if (near(e1) || near(e2 * 0.8)) return true;
  if (near(z - F.z + Math.sin(x * 0.12) * 3) && Math.abs(u) > 0.4) return true;
  if (near(x - F.x + Math.sin(z * 0.2) * 2.4) && Math.abs(w) > 0.42) return true;
  // the entrance from the path in the north-west corner, straight to the middle
  if (Math.abs(x - F.x - (z - F.z) * 1.43) < 2.4 && u < -0.1 && w < -0.1) return true;
  return false;
}
export { lerp, clamp };
