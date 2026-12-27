// A layer cake that can be eaten one piece at a time, and one bite at a time.
import * as THREE from "three";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";

const R = 0.21,
  LAYERS = [[0.0, 0.034, "#f2c27a"], [0.034, 0.042, "#fff4e2"], [0.042, 0.048, "#d83a4c"], [0.048, 0.082, "#f2c27a"], [0.082, 0.09, "#fff4e2"]];
/** A piece of a ring from r0 to r1, between two angles, from y0 to y1. */
function sector(r0, r1, a, y0, y1, n = 6) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n; i++) {
    const t = -a / 2 + (a * i) / n;
    s[i ? "lineTo" : "moveTo"](Math.cos(t) * r1, Math.sin(t) * r1);
  }
  if (r0 > 0.001) for (let i = n; i >= 0; i--) (s.lineTo(Math.cos(-a / 2 + (a * i) / n) * r0, Math.sin(-a / 2 + (a * i) / n) * r0));
  else s.lineTo(0, 0);
  return new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}
const cache = {};
/** `bites`: 0 whole, 1 and 2 without the tip, 3 nothing left. */
function piece(n, bites) {
  return (cache[`${n}_${bites}`] ??= (() => {
    const a = ((Math.PI * 2) / n) * 0.985,
      r0 = [0, 0.085, 0.15][bites],
      l = LAYERS.map(([y0, y1, c]) => paintGeo(sector(r0, R, a, y0, y1), c));
    l.push(paintGeo(sector(r0, R + 0.008, a, 0.09, 0.104), "#f59ac0"));
    // Icing runs over the edge
    for (const [t, d] of [[-0.3, 0.03], [0.02, 0.045], [0.32, 0.025]]) l.push(paintGeo(new THREE.CapsuleGeometry(0.014, d, 3, 8).translate(Math.cos(a * t) * (R + 0.003), 0.094 - d / 2, Math.sin(a * t) * (R + 0.003)), "#f59ac0"));
    if (bites < 2) l.push(paintGeo(new THREE.SphereGeometry(0.02, 12, 9).translate(0.16, 0.122, 0), "#e0202c", 0.1));
    return mergeToys(l);
  })());
}
let mat = null;
/** The whole cake: a group of `n` pieces; piece.bite(k) takes the k-th bite of it. */
export function slices(n = 8) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(piece(n, 0), (mat ??= toyMaterial())),
      s = new THREE.Mesh(m.geometry, mat);
    m.rotation.y = (i / n) * Math.PI * 2;
    m.renderOrder = 30;
    s.layers.set(2);
    s.castShadow = true;
    m.add(s);
    m.bite = (k) => {
      m.visible = k < 3;
      if (k < 3) m.geometry = s.geometry = piece(n, k);
    };
    g.add(m);
  }
  return g;
}
