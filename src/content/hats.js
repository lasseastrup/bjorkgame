// Presents from the nisser: one hat for every third nisse. All of them are tailored to the hero's head.
//
// A hat is built in its own frame: y = 0 is where the brim sits, z points out over the forehead, and the
// hair underneath is a ball round C with a radius of about 0.3. FIT puts that frame on the head joint.
import * as THREE from "three";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { noise2 } from "../core/math.js";

export const FIT = { at: [0, 0.278, -0.01], tilt: -0.27 };
const C = { y: -0.107, z: -0.019 };
const TAU = Math.PI * 2,
  P = paintGeo,
  V = THREE.Vector3,
  Z = new V(0, 0, 1);

const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 18) => new THREE.SphereGeometry(r, seg, Math.max(8, (seg * 0.65) | 0)).scale(sx, sy, sz).translate(x, y, z);
/** Rows of points that are joined to a skin. Round in the second direction unless `open`. */
export function skin(rows, cols, at, open = false) {
  const pos = [],
    idx = [];
  for (let i = 0; i <= rows; i++) for (let k = 0; k < cols + (open ? 1 : 0); k++) pos.push(...at(i / rows, k / cols));
  const n = cols + (open ? 1 : 0);
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < cols; k++) {
      const a = i * n + k,
        b = i * n + ((k + 1) % n);
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A soft tube through points [x, y, z, radius]. */
export function sweep(pts, { seg = 28, steps = 40, rib = 0, ribs = 20 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new V(p[0], p[1], p[2]))),
    F = c.computeFrenetFrames(steps),
    ring = Array.from({ length: steps + 1 }, (_, i) => {
      const t = c.getUtoTmapping(i / steps),
        x = t * (pts.length - 1),
        j = Math.min(pts.length - 2, x | 0),
        f = x - j;
      return [c.getPoint(t), pts[j][3] + (pts[j + 1][3] - pts[j][3]) * f * f * (3 - 2 * f)];
    });
  const g = skin(steps, seg, (u, k) => {
    const i = Math.round(u * steps),
      [q, r] = ring[i],
      a = k * TAU,
      w = r * (1 + rib * Math.cos(a * ribs)),
      n = F.normals[i],
      b = F.binormals[i];
    return [q.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * w, q.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * w, q.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * w];
  });
  return flip(g);
}
export function flip(g) {
  const i = g.index.array;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  g.computeVertexNormals();
  return g;
}
/** A bowl over the hair, from the top down to the brim. `shape(az, down)` bends it. */
function dome(rx, ry, rz, { rows = 26, cols = 96, y = 0, shape = () => 1 } = {}) {
  const low = Math.asin((y - C.y) / ry);
  return skin(rows, cols, (u, k) => {
    const e = Math.PI / 2 - u * (Math.PI / 2 - low),
      a = k * TAU,
      s = shape(a, u);
    return [Math.sin(a) * Math.cos(e) * rx * s, C.y + Math.sin(e) * ry * s, C.z + Math.cos(a) * Math.cos(e) * rz * s];
  });
}
/** A band round the head: thickness r, with lumps if it is wool. */
function band(rx, rz, r, y, { cols = 96, lumps = 0, n = 18, flat = 1 } = {}) {
  return flip(
    skin(14, cols, (u, k) => {
      const a = k * TAU,
        b = u * TAU,
        w = r * (1 + lumps * Math.abs(Math.sin((a * n) / 2)) - lumps * 0.5);
      return [Math.sin(a) * (rx + Math.cos(b) * w * flat), y + Math.sin(b) * w, C.z + Math.cos(a) * (rz + Math.cos(b) * w * flat)];
    }),
  );
}
/** Paint every point by where it is. */
function paintBy(g, f) {
  const p = g.attributes.position,
    a = new Float32Array(p.count * 4),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(f(p.getX(i), p.getY(i), p.getZ(i)));
    a.set([c.r, c.g, c.b, 0], i * 4);
  }
  g.setAttribute("aCol", new THREE.BufferAttribute(a, 4));
  return g;
}
const wool = (r, x, y, z) => {
  const g = new THREE.SphereGeometry(1, 34, 24),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i),
      c = p.getZ(i),
      k = r * (1 + 0.13 * noise2(a * 5 + c * 3, b * 5 - c * 4) + 0.07 * noise2(a * 11 - c * 9, b * 11 + c * 7));
    p.setXYZ(i, x + a * k, y + b * k, z + c * k);
  }
  g.computeVertexNormals();
  return g;
};
function starShape(r, inner = 0.46) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2,
      q = i % 2 ? r * inner : r;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q);
  }
  return s;
}
const star = (r, thick = 0.3) => new THREE.ExtrudeGeometry(starShape(r * 0.86), { depth: r * thick, bevelEnabled: true, bevelSize: r * 0.14, bevelThickness: r * 0.14, bevelSegments: 3 }).translate(0, 0, -r * thick * 0.5);
/** Turn something that looks along z so that it looks along n, and put it at p. */
const face = (g, p, n) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, n.clone().normalize())).translate(p.x, p.y, p.z);
/** A point on the hair (or a bit outside it) and which way is out. */
function on(az, y, rx, rz = rx) {
  return [new V(Math.sin(az) * rx, y, C.z + Math.cos(az) * rz), new V(Math.sin(az), 0.25, Math.cos(az))];
}
function flower(r, colour, p, n, spin = 0) {
  const list = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + spin;
    list.push(P(face(ball(r * 0.52, Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, 0, 1, 1, 0.42, 12).rotateX(0), p, n), colour));
  }
  list.push(P(face(ball(r * 0.36, 0, 0, r * 0.16, 1, 1, 0.7, 12), p, n), colour === "#ffd23c" ? "#e8803a" : "#ffc52e"));
  return list;
}

/** `at` = after how many nisser; `tuck` = the buns are put away underneath. */
export const HATS = {
  nisse: {
    name: "Nissehue", at: 3, tuck: 1,
    make: () => [
      P(sweep([[0, -0.03, C.z, 0.3], [0, 0.08, C.z - 0.005, 0.296], [0.015, 0.2, -0.035, 0.235], [0.075, 0.31, -0.05, 0.165], [0.19, 0.36, -0.055, 0.115], [0.31, 0.31, -0.05, 0.076], [0.385, 0.2, -0.04, 0.046], [0.405, 0.1, -0.03, 0.024]], { steps: 48 }), "#d8322f"),
      P(band(0.298, 0.312, 0.056, 0, { lumps: 0.34, n: 24 }), "#fffaf2"),
      P(wool(0.082, 0.41, 0.055, -0.03), "#fffaf2"),
    ],
  },
  flower: {
    name: "Blomsterkrans", at: 6, tuck: 0,
    make: () => {
      const l = [P(band(0.284, 0.3, 0.02, 0.01), "#5fa040")],
        col = ["#ff8fb8", "#ffd23c", "#ffffff", "#7fb8ff", "#ff9d5a", "#c79bff"];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU,
          [p, n] = on(a, 0.012 + 0.014 * Math.sin(i * 2.4), 0.302, 0.318);
        l.push(...flower(i % 2 ? 0.066 : 0.084, col[i % 6], p, n, i));
        const [q, m] = on(a + TAU / 24, 0.01, 0.294, 0.31);
        for (const s of [-1, 1]) l.push(P(face(ball(0.045, 0, s * 0.036, 0, 0.5, 1.15, 0.28, 10).rotateZ(s * 0.5), q, m), "#6fb24a"));
      }
      return l;
    },
  },
  crown: {
    name: "Krone", at: 9, tuck: 0,
    make: () => {
      const N = 9,
        top = (a) => 0.095 + 0.1 * Math.abs(((((a / TAU) * N) % 1) + 1) % 1 - 0.5) * 2,
        wall = skin(4, 108, (u, k) => {
          const a = k * TAU,
            h = top(a),
            // up the outside, over the edge, down the inside
            [y, r] = [[-0.02, 0.288], [h * 0.5, 0.296], [h, 0.318], [h * 0.5, 0.28], [-0.02, 0.272]][Math.round(u * 4)];
          return [Math.sin(a) * r, y, C.z + Math.cos(a) * r * 1.05];
        });
      const l = [P(flip(wall), "#ffc52e"), P(band(0.29, 0.306, 0.016, -0.015), "#ffdf7a"), P(band(0.294, 0.31, 0.01, 0.062), "#ffdf7a")];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU;
        l.push(P(ball(0.028, Math.sin(a) * 0.318, 0.215, C.z + Math.cos(a) * 0.334, 1, 1, 1, 14), "#ffe9a0"));
        const [p, n] = on(a, 0.024, 0.297, 0.313);
        l.push(P(face(ball(0.034, 0, 0, 0, 0.85, 1.05, 0.55, 14), p, n), ["#e8405a", "#3f9be0", "#57b85c"][i % 3]));
      }
      return l;
    },
  },
  pirate: {
    name: "Pirathat", at: 12, tuck: 1,
    make: () => {
      const plate = (way, tall) => {
        const edge = (u, v, out) => {
          const a = u * 1.5,
            r = 0.318 + 0.13 * Math.abs(u) ** 3 + 0.035 * v + out,
            h = 0.045 + tall * Math.cos((u * Math.PI) / 2) ** 0.75;
          return [Math.sin(a) * r, -0.03 + 0.06 * u * u + h * v, C.z + way * Math.cos(a) * r * 1.04];
        };
        const g = skin(12, 60, (v, k) => {
          const w = v * 2; // up the front, over the top and down behind it
          return edge(k * 2 - 1, w < 1 ? w : 2 - w, w < 1 ? 0.012 : -0.012);
        }, true);
        const rim = Array.from({ length: 15 }, (_, i) => [...edge((i / 14) * 2 - 1, 1, 0), 0.017]);
        return [P(way > 0 ? flip(g) : g, "#3b3450"), P(sweep(rim, { seg: 10, steps: 60 }), "#f0c04a")];
      };
      const l = [P(dome(0.312, 0.35, 0.326, { rows: 16, cols: 48 }), "#322c44"), ...plate(1, 0.27), ...plate(-1, 0.22), P(band(0.304, 0.318, 0.026, -0.012), "#d8433a")];
      // Not a skull but a paw: this is a kind pirate
      const n = new V(0, -0.12, 1),
        put = (r, x, y, sx, sy) => l.push(P(face(ball(r, x, y, 0, sx, sy, 0.4, 14), new V(0, 0.125, C.z + 0.352), n), "#fff6e6"));
      put(0.052, 0, -0.026, 1.12, 0.92);
      for (const [x, y] of [[-0.066, 0.02], [-0.025, 0.055], [0.025, 0.055], [0.066, 0.02]]) put(0.022, x, y, 0.9, 1.2);
      return l;
    },
  },
  wizard: {
    name: "Troldmandshat", at: 15, tuck: 1,
    make: () => {
      const cone = [[0, -0.02, C.z, 0.298], [0, 0.1, C.z, 0.275], [-0.01, 0.25, -0.03, 0.2], [-0.045, 0.41, -0.05, 0.128], [-0.12, 0.55, -0.07, 0.072], [-0.22, 0.62, -0.08, 0.038], [-0.29, 0.585, -0.08, 0.014]];
      const l = [
        P(sweep(cone, { steps: 46 }), "#5546b4"),
        P(flip(skin(10, 90, (u, k) => {
          const a = k * TAU,
            b = u * TAU,
            m = Math.cos(b),
            r = 0.385 + m * 0.115;
          return [Math.sin(a) * r, -0.012 + Math.sin(b) * 0.012 + (m > 0 ? m * (0.028 * Math.sin(a * 3 + 0.6) - 0.018) : 0), C.z + Math.cos(a) * r * 1.04];
        })), "#6656c8"),
        P(band(0.296, 0.308, 0.024, 0.022), "#ffd23c"),
        P(face(star(0.055), new V(0, 0.03, C.z + 0.325), new V(0, 0.12, 1)), "#fff0b0"),
      ];
      const R = (y) => {
        for (let i = 0; i < cone.length - 1; i++) if (y <= cone[i + 1][1]) {
          const f = (y - cone[i][1]) / (cone[i + 1][1] - cone[i][1]);
          return cone[i].map((q, j) => q + (cone[i + 1][j] - q) * f);
        }
        return cone.at(-1);
      };
      for (const [a, y, r] of [[0.55, 0.15, 0.04], [-0.75, 0.2, 0.05], [0.12, 0.31, 0.044], [1.9, 0.14, 0.045], [2.9, 0.22, 0.05], [-2.1, 0.13, 0.04], [1.2, 0.33, 0.034], [-1.5, 0.36, 0.036], [0.3, 0.45, 0.028]]) {
        const [x, , z, w] = R(y);
        l.push(P(face(star(r, 0.2), new V(x + Math.sin(a) * w * 0.99, y, z + Math.cos(a) * w * 0.99), new V(Math.sin(a), 0.45, Math.cos(a))), "#ffe27a"));
      }
      return l;
    },
  },
  mushroom: {
    name: "Svampehat", at: 18, tuck: 1,
    make: () => {
      const rx = 0.43,
        ry = 0.36,
        y0 = 0,
        l = [
          P(skin(20, 72, (u, k) => {
            const e = (1 - u) * Math.PI * 0.5 - 0.16 * u,
              a = k * TAU;
            return [Math.sin(a) * Math.cos(e) * rx, y0 + Math.sin(e) * ry, C.z + Math.cos(a) * Math.cos(e) * rx * 1.03];
          }), "#e2453c"),
          // Gills
          paintBy(skin(6, 144, (u, k) => {
            const a = k * TAU,
              r = 0.27 + (0.425 - 0.27) * (1 - u);
            return [Math.sin(a) * r, y0 - 0.055 + 0.05 * u + 0.007 * (k * 144 % 2), C.z + Math.cos(a) * r * 1.03];
          }), (x, y, z) => (Math.sin(Math.atan2(x, z - C.z) * 36) > 0 ? "#fff3e0" : "#ecd5bd")),
        ];
      for (const [a, e, r] of [[0.0, 0.62, 0.07], [0.95, 0.95, 0.058], [-0.95, 0.85, 0.064], [0.75, 0.32, 0.044], [-0.62, 0.3, 0.038], [2.0, 0.55, 0.066], [-1.9, 0.5, 0.056], [2.9, 0.8, 0.066], [3.0, 0.3, 0.046], [-2.7, 0.35, 0.04], [0.3, 1.35, 0.062]]) {
        const p = new V(Math.sin(a) * Math.cos(e) * rx, y0 + Math.sin(e) * ry, C.z + Math.cos(a) * Math.cos(e) * rx * 1.03),
          n = new V((Math.sin(a) * Math.cos(e)) / rx, Math.sin(e) / ry, (Math.cos(a) * Math.cos(e)) / rx);
        l.push(P(face(ball(r, 0, 0, 0, 1, 1, 0.34, 14), p, n), "#fffaf0"));
      }
      return l;
    },
  },
  chef: {
    name: "Kokkehue", at: 21, tuck: 1,
    make: () => {
      const l = [
        P(sweep([[0, -0.03, C.z, 0.302], [0, 0.05, C.z, 0.3], [0, 0.13, C.z, 0.296], [0, 0.19, C.z, 0.3]], { seg: 108, steps: 8, rib: 0.012, ribs: 27 }), "#fbfbff"),
        P(band(0.302, 0.302, 0.012, -0.028), "#eef0f6"),
        P(ball(0.27, 0, 0.32, C.z, 1, 0.66, 1, 26), "#ffffff"),
      ];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2;
        l.push(P(ball(0.158, Math.sin(a) * 0.225, 0.275 + 0.02 * Math.sin(i * 2.1), C.z + Math.cos(a) * 0.225, 1, 0.92, 1, 20), "#ffffff"));
      }
      return l;
    },
  },
  // Presents on Christmas Eve, not won from the nisser
  strik: {
    name: "Mormors strikhue", at: 0, tuck: 1,
    make: () => {
      const knit = dome(0.312, 0.345, 0.326, { rows: 44, cols: 192, shape: (a, u) => 1 + 0.016 * Math.cos(a * 32) * Math.min(1, u * 3) + 0.004 * Math.cos(u * 90) });
      const l = [
        paintBy(knit, (x, y, z) => {
          const t = (((Math.atan2(x, z - C.z) / TAU) * 16) % 1 + 1) % 1,
            zig = Math.abs(t - 0.5) * 0.09;
          if (y > 0.068 + zig && y < 0.098 + zig) return "#fff4e4";
          if (y > 0.168 && y < 0.186) return "#3f8f5a";
          if (y > 0.196 && y < 0.204) return "#fff4e4";
          return "#d8433a";
        }),
        P(band(0.312, 0.326, 0.058, 0, { cols: 192, lumps: 0.16, n: 64, flat: 0.8 }), "#fff4e4"),
        P(wool(0.112, 0, 0.315, C.z), "#fffaf2"),
      ];
      for (const s of [-1, 1])
        l.push(
          P(ball(0.105, s * 0.29, -0.125, 0.0, 0.42, 1.25, 1.0, 20), "#d8433a"),
          P(ball(0.112, s * 0.281, -0.12, 0.0, 0.36, 1.25, 1.04, 20), "#fff4e4"),
          P(sweep([[s * 0.295, -0.23, 0, 0.018], [s * 0.305, -0.31, 0.02, 0.016], [s * 0.3, -0.39, 0.045, 0.016]], { seg: 10, steps: 14 }), "#fff4e4"),
          P(wool(0.046, s * 0.3, -0.425, 0.05), "#ffd84d"),
        );
      return l;
    },
  },
  gevir: {
    name: "Rensdyrgevir", at: 0, tuck: 0,
    make: () => {
      const l = [P(sweep(Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12 - 0.5) * Math.PI * 1.08,
          r = 0.268 + 0.035 * Math.cos(a) ** 2;
        return [Math.sin(a) * r, C.y + Math.cos(a) * r, 0.02, 0.017];
      }), { seg: 12, steps: 48 }), "#8a4b2a")];
      const horn = (pts) => P(sweep(pts, { seg: 14, steps: 22 }), "#c08e5c"),
        tip = (p, r) => P(ball(r, ...p, 1, 1, 1, 12), "#e6c39a");
      for (const s of [-1, 1]) {
        l.push(horn([[s * 0.07, 0.17, 0.02, 0.036], [s * 0.1, 0.27, 0.01, 0.032], [s * 0.19, 0.37, 0.0, 0.029], [s * 0.27, 0.46, 0.01, 0.026], [s * 0.285, 0.57, 0.03, 0.022]]));
        l.push(horn([[s * 0.13, 0.31, 0.0, 0.026], [s * 0.115, 0.4, 0.02, 0.024], [s * 0.125, 0.48, 0.045, 0.02]]));
        l.push(horn([[s * 0.21, 0.395, 0.0, 0.024], [s * 0.3, 0.4, 0.015, 0.021], [s * 0.365, 0.45, 0.035, 0.018]]));
        l.push(tip([s * 0.285, 0.575, 0.031], 0.024), tip([s * 0.126, 0.485, 0.046], 0.022), tip([s * 0.369, 0.454, 0.036], 0.02));
        l.push(P(face(ball(0.05, 0, 0, 0, 0.62, 1.25, 0.24, 12).rotateZ(s * -1.05), new V(s * 0.052, 0.213, 0.034), new V(0, 0.4, 1)), "#3f8f4a"));
      }
      for (const [x, y] of [[-0.02, 0.205], [0.022, 0.205], [0, 0.236]]) l.push(P(ball(0.022, x, y, 0.054, 1, 1, 1, 12), "#e8303a"));
      // Rudolf, of course
      l.push(P(ball(0.05, 0, -0.176, 0.222, 1.05, 0.95, 0.95, 18), "#ff3b30"), P(ball(0.013, 0.018, -0.158, 0.264, 1, 1, 0.6, 8), "#ffd9d2"));
      return l;
    },
  },
  star: {
    name: "Stjernehat", at: 24, tuck: 0,
    make: () => {
      const l = [P(band(0.292, 0.308, 0.017, 0.004), "#ffc52e"), P(band(0.296, 0.312, 0.008, 0.032), "#ffe9a0")];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU,
          big = i % 2 === 0,
          [p, n] = on(a, big ? 0.085 : 0.05, 0.312, 0.33);
        l.push(P(face(star(big ? 0.068 : 0.042), p, n), big ? "#ffd23c" : "#fff0b0"));
        if (big) l.push(P(sweep([[Math.sin(a) * 0.294, 0.01, C.z + Math.cos(a) * 0.31, 0.009], [p.x, 0.06, p.z, 0.009]], { seg: 8, steps: 6 }), "#ffc52e"));
      }
      // The big one floats over the head and shines in every colour there is
      l.push(P(star(0.19, 0.24).translate(0, 0.47, C.z), "#ffe27a", 0.9));
      for (const [x, y, r] of [[-0.25, 0.36, 0.042], [0.26, 0.4, 0.05], [-0.19, 0.6, 0.036], [0.2, 0.62, 0.032]]) l.push(P(star(r).translate(x, y, C.z), "#fff0b0", 0.5));
      return l;
    },
  },
};
/** For somebody who has tasted all the fruit there is on the island. */
HATS.jordbaer = {
  name: "Jordbærhat", at: 0, tuck: 1,
  make: () => {
    const R = [0.352, 0.41, 0.362],
      l = [paintBy(dome(...R, { rows: 30, y: -0.03, shape: (a, u) => 1 - 0.1 * Math.exp(-((u / 0.2) ** 2)) + 0.02 * Math.sin(u * 9) }), (x, y) => (y > 0.16 ? "#f0473f" : "#dd2530"))];
    // Seeds, thirteen one way and twenty-one the other, each in its own little hollow
    for (let i = 0; i < 74; i++) {
      const e = Math.PI / 2 - 0.45 - 0.83 * Math.sqrt((i + 0.5) / 74),
        a = i * 2.39996,
        n = new V((Math.sin(a) * Math.cos(e)) / R[0], Math.sin(e) / R[1], (Math.cos(a) * Math.cos(e)) / R[2]),
        p = new V(Math.sin(a) * Math.cos(e) * R[0] * 1.004, C.y + Math.sin(e) * R[1] * 1.004, C.z + Math.cos(a) * Math.cos(e) * R[2] * 1.004);
      l.push(P(face(ball(0.0135, 0, 0, 0, 0.72, 1.35, 0.45, 8), p, n), "#ffe08a"));
    }
    // The green star on top, a little too big, and the stalk by which it was picked
    for (let i = 0; i < 7; i++) {
      const g = flip(skin(12, 14, (u, k) => {
        const t = u * 0.29,
          w = 0.07 * Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.88)) ** 0.8,
          b = k * TAU;
        return [Math.cos(b) * w, 0.028 - 1.42 * t * t + 0.05 * u ** 6 + Math.sin(b) * 0.016, t];
      }));
      g.rotateY((i / 7) * TAU + 0.2);
      l.push(P(g.translate(0, C.y + R[1] * 0.915, C.z), i % 2 ? "#5db336" : "#7fd14a"));
    }
    l.push(P(sweep([[0, 0.27, C.z, 0.024], [0.004, 0.33, C.z, 0.02], [0.03, 0.39, C.z - 0.012, 0.019], [0.066, 0.42, C.z - 0.02, 0.022]], { seg: 12, steps: 12 }), "#6fae3f"));
    return l;
  },
};
/** For somebody who has reached the end of a rainbow. Long at the back, so that the water runs down outside the coat. */
HATS.sydvest = {
  name: "Regnhat", at: 0, tuck: 1,
  make: () => {
    const R = [0.352, 0.36, 0.362],
      y0 = -0.03,
      seam = (a) => Math.max(0, Math.cos(a * 3)) ** 60,
      yellow = "#ffc91f",
      l = [paintBy(dome(...R, { rows: 26, cols: 144, y: y0, shape: (a, u) => 1 + 0.018 * seam(a) * Math.min(1, u * 5) + 0.012 * Math.sin(u * 3.1) }), () => yellow)];
    // The brim: short over the eyes, long in the neck, and turned up a little in front
    const low = Math.cos(Math.asin((y0 - C.y) / R[1])),
      back = (a) => (1 - Math.cos(a)) / 2, // 0 in front, 1 behind
      brim = (u, k, down) => {
        const a = k * TAU,
          b = back(a),
          w = (0.055 + 0.115 * b ** 2.2) * u,
          y = y0 - (0.018 + 0.15 * b ** 1.4) * u ** 1.15 + (1 - b) ** 3 * 0.05 * u * u - (down ? 0.012 * Math.sin(Math.min(1, u * 1.02) * Math.PI) ** 0.4 : 0);
        return [Math.sin(a) * (low * R[0] + w), y, C.z + Math.cos(a) * (low * R[2] + w)];
      };
    l.push(paintBy(skin(10, 96, (u, k) => brim(u, k, false)), () => "#ffcf33"));
    l.push(paintBy(flip(skin(10, 96, (u, k) => brim(u, k, true))), () => "#e9a80f"));
    l.push(P(band(low * R[0] + 0.004, low * R[2] + 0.004, 0.011, y0 + 0.004), "#e9a80f"));
    l.push(P(ball(0.022, 0, C.y + R[1] * 1.005, C.z, 1, 0.5, 1), "#e9a80f"));
    return l;
  },
};
/** For somebody who has said good night to all nine of them. As long as Gab's own, and the star shines. */
HATS.nathue = {
  name: "Nathue", at: 0, tuck: 1,
  light: [-0.452, -0.015, 0.02], // the star shines when it is dark
  make: () => {
    const seg = 28,
      steps = 132,
      g = sweep([[0, -0.03, C.z, 0.301], [0, 0.08, C.z - 0.005, 0.298], [-0.012, 0.21, -0.04, 0.246], [-0.06, 0.335, -0.06, 0.188], [-0.16, 0.42, -0.07, 0.142], [-0.285, 0.42, -0.07, 0.108], [-0.39, 0.33, -0.06, 0.08], [-0.44, 0.2, -0.045, 0.054], [-0.45, 0.09, -0.03, 0.026]], { seg, steps }),
      n = g.attributes.position.count,
      a = new Float32Array(n * 4),
      two = ["#4f58cf", "#fff1da"].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const c = two[Math.floor((Math.floor(i / (seg + 1)) / steps) * 13) % 2];
      a.set([c.r, c.g, c.b, 0], i * 4);
    }
    g.setAttribute("aCol", new THREE.BufferAttribute(a, 4));
    const s = P(star(0.12, 0.34).rotateZ(0.16).translate(-0.452, -0.015, -0.012), "#ffc640"),
      c = s.attributes.aCol.array;
    for (let i = 0; i < c.length; i++) if (i % 4 < 3) c[i] *= 1.7; // brighter than any paint
    return [g, P(band(0.3, 0.314, 0.054, 0, { lumps: 0.3, n: 24 }), "#fffaf2"), s];
  },
};
/** Not a hat, but it lies on the same shelf: see goggles.js */
HATS.briller = { name: "Nytårsbriller", at: 0, tuck: 0, eyes: true };
let mat = null;
export function makeHat(id) {
  const m = new THREE.Mesh(mergeToys(HATS[id].make()), (mat ||= toyMaterial({ side: THREE.DoubleSide })));
  mat.uniforms.uGlowA.value = 0.8;
  m.renderOrder = 30;
  m.frustumCulled = false;
  const s = m.clone();
  s.layers.set(2);
  s.castShadow = true;
  m.add(s);
  return m;
}
/** How the frame of a hat sits on the head joint. */
export const onHead = new THREE.Matrix4().compose(new V(...FIT.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(FIT.tilt, 0, 0)), new V(1, 1, 1));

const o = 'stroke="#4a3426" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const ICON = {
  nisse: `<path d="M12 44C16 22 30 8 50 16c-6 2-6 8-4 28z" fill="#d8322f" ${o}/><rect x="8" y="42" width="42" height="11" rx="5.5" fill="#fff" ${o}/><circle cx="52" cy="17" r="6" fill="#fff" ${o}/>`,
  flower: `<path d="M8 38c0 14 48 14 48 0" fill="none" stroke="#5fa040" stroke-width="6"/><circle cx="14" cy="38" r="8" fill="#ff8fb0" ${o}/><circle cx="32" cy="45" r="8" fill="#ffd23c" ${o}/><circle cx="50" cy="38" r="8" fill="#8fc4ff" ${o}/>`,
  jordbaer: `<path d="M8 46C8 22 20 14 32 14s24 8 24 32c-12 6-36 6-48 0z" fill="#ee3f46" ${o}/><path d="M18 34h.1M28 30h.1M39 33h.1M48 40h.1M23 42h.1M34 42h.1M14 42h.1" stroke="#ffe08a" stroke-width="4.4" stroke-linecap="round"/><path d="M32 19c-6 5-13 4-16 0 4-3 8-4 11-3-2-4 0-8 5-10 5 2 7 6 5 10 3-1 7 0 11 3-3 4-10 5-16 0z" fill="#7cc653" ${o}/>`,
  sydvest: `<path d="M14 41C14 14 50 14 50 41z" fill="#ffc91f" ${o}/><path d="M32 20v20M22 24c-2 5-3 10-3 16M42 24c2 5 3 10 3 16" fill="none" stroke="#d99a10" stroke-width="2.6"/><path d="M9 46c5-8 41-8 50 6-10 6-42 4-50-6z" fill="#ffd54a" ${o}/>`,
  crown: `<path d="M10 48V20l12 11L32 13l10 18 12-11v28z" fill="#ffc52e" ${o}/>`,
  pirate: `<path d="M5 44c4-26 50-26 54 0-14-7-40-7-54 0z" fill="#3a3448" ${o}/><circle cx="32" cy="32" r="6" fill="#fff"/>`,
  wizard: `<path d="M16 46L36 6l12 40z" fill="#5a49b8" ${o}/><ellipse cx="32" cy="48" rx="26" ry="7" fill="#6a58cc" ${o}/><path d="M33 24l2 4 4 .6-3 3 .8 4.4-3.8-2-3.8 2 .8-4.4-3-3 4-.6z" fill="#ffe27a"/>`,
  mushroom: `<path d="M6 42C8 8 56 8 58 42z" fill="#e2453c" ${o}/><circle cx="22" cy="28" r="5" fill="#fff"/><circle cx="40" cy="24" r="5" fill="#fff"/><circle cx="46" cy="36" r="4" fill="#fff"/>`,
  chef: `<path d="M17 50V34C4 30 10 12 22 16c4-10 18-10 20 0 14-4 18 14 5 18v16z" fill="#fff" ${o}/>`,
  strik: `<path d="M12 44C12 6 52 6 52 44z" fill="#d8433a" ${o}/><path d="M15 32c10 4 24 4 34 0" fill="none" stroke="#fff4e4" stroke-width="5"/><rect x="8" y="41" width="48" height="12" rx="6" fill="#fff4e4" ${o}/><circle cx="32" cy="11" r="8" fill="#fff" ${o}/>`,
  gevir: `<path d="M24 44C20 30 10 30 8 12M14 26c2-6 2-10 4-14M40 44c4-14 14-14 16-32M50 26c-2-6-2-10-4-14" fill="none" stroke="#b98652" stroke-width="6" stroke-linecap="round"/><path d="M12 48c8-8 32-8 40 0" fill="none" stroke="#8a4b2a" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="54" r="6" fill="#ff3b30" ${o}/>`,
  briller: `<path d="M4 25h12M48 25h12" stroke="#453f63" stroke-width="8" stroke-linecap="round"/><circle cx="19" cy="34" r="13" fill="#cfe9ff" ${o}/><circle cx="45" cy="34" r="13" fill="#cfe9ff" ${o}/><circle cx="19" cy="34" r="13" fill="none" stroke="#ff8a2a" stroke-width="6"/><circle cx="45" cy="34" r="13" fill="none" stroke="#ff8a2a" stroke-width="6"/><path d="M14 37l7-8M40 37l7-8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  nathue: `<path d="M10 45C9 22 24 9 40 12c12 2 16 12 15 24-6-10-11-11-15-8 3 5 4 10 4 17z" fill="#5a63d6" ${o}/><path d="M13 32c9 3 20 3 28 0M21 19c6 1 11 3 15 7M44 13c-2 5-3 9-4 15" fill="none" stroke="#fff1da" stroke-width="4.4"/><rect x="5" y="42" width="43" height="12" rx="6" fill="#fff" ${o}/><path d="M54 34l2.6 5.4 6 .8-4.4 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z" fill="#ffd84d" ${o}/>`,
  star: `<path d="M32 6l8 16 17 2-13 12 4 18-16-9-16 9 4-18L7 24l17-2z" fill="#ffd84d" ${o}/>`,
};
export const hatIcon = (id) => `<svg class="ic" viewBox="0 0 64 64">${ICON[id]}</svg>`;
export const HAT_LIST = Object.keys(HATS);
