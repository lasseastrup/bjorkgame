// Presents from the nisser: one hat for every third nisse. Each is made of a few simple shapes.
import * as THREE from "three";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";

const sph = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 18) => new THREE.SphereGeometry(r, seg, 12).scale(sx, sy, sz).translate(x, y, z);
const cyl = (a, b, h, y = 0, seg = 20) => new THREE.CylinderGeometry(a, b, h, seg).translate(0, y, 0);
const tor = (R, r, y = 0) => new THREE.TorusGeometry(R, r, 10, 28).rotateX(Math.PI / 2).translate(0, y, 0);
const P = paintGeo;
/** A rounded stick from a to b. */
const rod = (a, b, r) => {
  const p = new THREE.Vector3(...a),
    q = new THREE.Vector3(...b),
    d = q.clone().sub(p),
    g = new THREE.CapsuleGeometry(r, d.length(), 5, 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...p.add(q).multiplyScalar(0.5).toArray());
};
const bend = (g, k) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = Math.max(0, p.getY(i));
    p.setX(i, p.getX(i) + y * y * k);
    p.setZ(i, p.getZ(i) - y * y * k * 0.6);
  }
  g.computeVertexNormals();
  return g;
};
export const HATS = {
  nisse: { name: "Nissehue", at: 3, make: () => [P(bend(new THREE.ConeGeometry(0.2, 0.42, 22, 8).translate(0, 0.22, 0), 0.9), "#d8322f"), P(tor(0.195, 0.042, 0.02), "#fff6ec"), P(sph(0.055, 0.17, 0.41, -0.1), "#fff6ec")] },
  flower: { name: "Blomsterkrans", at: 6, make: () => { const l = [P(tor(0.2, 0.022, 0.0), "#5fa040")]; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2, c = ["#ff8fb0", "#ffd23c", "#ffffff", "#8fc4ff"][i % 4]; for (let k = 0; k < 5; k++) { const b = (k / 5) * 6.283; l.push(P(sph(0.022, x + Math.cos(b) * 0.03, 0.03 + Math.sin(b) * 0.03, z, 1, 1, 0.8, 8), c)); } l.push(P(sph(0.018, x, 0.03, z, 1, 1, 1.4, 8), "#ffb020")); } return l; } },
  crown: { name: "Krone", at: 9, make: () => { const l = [P(cyl(0.185, 0.175, 0.09, 0.04), "#ffc52e")]; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; l.push(P(new THREE.ConeGeometry(0.045, 0.12, 8).translate(Math.cos(a) * 0.165, 0.13, Math.sin(a) * 0.165), "#ffc52e")); l.push(P(sph(0.021, Math.cos(a) * 0.168, 0.2, Math.sin(a) * 0.168, 1, 1, 1, 10), i % 2 ? "#e8405a" : "#3f9be0")); } return l; } },
  pirate: { name: "Pirathat", at: 12, make: () => [P(sph(0.2, 0, 0.03, 0, 1, 0.75, 1), "#2f2a3a"), P(sph(0.3, 0, 0.09, -0.02, 1.0, 0.55, 0.28), "#3a3448"), P(sph(0.05, 0, 0.12, 0.08, 1, 1, 0.5), "#fff6ec"), P(sph(0.012, -0.018, 0.125, 0.105, 1, 1, 0.5, 8), "#2f2a3a"), P(sph(0.012, 0.018, 0.125, 0.105, 1, 1, 0.5, 8), "#2f2a3a")] },
  wizard: { name: "Troldmandshat", at: 15, make: () => { const l = [P(bend(new THREE.ConeGeometry(0.19, 0.5, 22, 8).translate(0, 0.25, 0), -0.5), "#5a49b8"), P(cyl(0.34, 0.35, 0.018, 0.01, 30), "#6a58cc"), P(tor(0.185, 0.02, 0.035), "#ffd23c")]; for (const [a, y] of [[0.3, 0.12], [1.9, 0.2], [3.4, 0.1], [4.8, 0.24], [5.8, 0.16]]) l.push(P(sph(0.02, Math.sin(a) * (0.185 - y * 0.38), y, Math.cos(a) * (0.185 - y * 0.38), 1, 1, 1, 8), "#ffe27a")); return l; } },
  mushroom: { name: "Svampehat", at: 18, make: () => { const l = [P(sph(0.29, 0, 0.0, 0, 1, 0.72, 1), "#e2453c"), P(sph(0.28, 0, -0.005, 0, 1, 0.12, 1), "#fff2de")]; for (const [a, e, r] of [[0, 1.2, 0.05], [1.3, 0.7, 0.045], [2.4, 1.0, 0.035], [3.5, 0.6, 0.05], [4.6, 0.95, 0.04], [5.5, 0.5, 0.04]]) l.push(P(sph(r, Math.sin(a) * Math.cos(e) * 0.285, Math.sin(e) * 0.205, Math.cos(a) * Math.cos(e) * 0.285, 1, 0.5, 1, 10), "#fff6ec")); return l; } },
  chef: { name: "Kokkehue", at: 21, make: () => [P(cyl(0.18, 0.175, 0.12, 0.05), "#ffffff"), ...[0, 1, 2, 3, 4, 5].map((i) => P(sph(0.1, Math.cos(i * 1.047) * 0.11, 0.17, Math.sin(i * 1.047) * 0.11, 1, 0.9, 1, 12), "#fffaf2")), P(sph(0.12, 0, 0.22, 0), "#ffffff")] },
  // Two that only come out of a present on Christmas Eve
  strik: { name: "Mormors strikhue", at: 0, make: () => { const l = [P(new THREE.SphereGeometry(0.258, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, -0.03, -0.008), "#d8433a"), P(tor(0.25, 0.048, -0.022), "#fff4e4"), P(tor(0.232, 0.02, 0.078), "#fff4e4"), P(tor(0.166, 0.02, 0.158), "#3f8f5a"), P(sph(0.088, 0, 0.262, 0), "#ffffff")]; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, x = Math.cos(a) * 0.226, z = Math.sin(a) * 0.226 - 0.008; l.push(P(sph(0.021, x, 0.118 - 0.045 * 0.0, z).scale(0.9, 1, 0.9), "#ffd84d")); } for (const s of [-1, 1]) l.push(P(sph(0.07, s * 0.236, -0.1, 0.0, 0.42, 1.3, 1.0), "#d8433a"), P(rod([s * 0.243, -0.17, 0], [s * 0.25, -0.3, 0.03], 0.013), "#fff4e4"), P(sph(0.038, s * 0.251, -0.32, 0.033), "#ffd84d")); return l; } },
  gevir: { name: "Rensdyrgevir", at: 0, make: () => { const l = [P(tor(0.2, 0.018, 0.02), "#8a4b2a")]; for (const s of [-1, 1]) l.push(P(rod([s * 0.1, 0.1, 0], [s * 0.17, 0.27, -0.02], 0.024), "#b98652"), P(rod([s * 0.17, 0.27, -0.02], [s * 0.3, 0.4, 0.0], 0.021), "#b98652"), P(rod([s * 0.17, 0.27, -0.02], [s * 0.13, 0.42, 0.03], 0.019), "#b98652"), P(rod([s * 0.23, 0.335, -0.01], [s * 0.21, 0.45, 0.02], 0.016), "#b98652"), P(sph(0.045, s * 0.21, 0.02, 0.02, 0.5, 1.3, 0.9), "#a06a3e"), P(sph(0.024, s * 0.1, 0.06, 0.17), "#ffd84d")); l.push(P(sph(0.042, 0, -0.182, 0.246), "#ff3b30")); return l; } },
  star: { name: "Stjernehat", at: 24, make: () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.085 : 0.19; s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2 }).translate(0, 0.26, -0.025); return [P(g, "#ffd84d", 0.55), P(tor(0.19, 0.022, 0.0), "#ffd84d", 0.3), P(cyl(0.012, 0.012, 0.12, 0.06, 8), "#ffd84d")]; } },
};
let mat = null;
export function makeHat(id) {
  const m = new THREE.Mesh(mergeToys(HATS[id].make().map((g) => (g.attributes.normal || g.computeVertexNormals(), g))), (mat ||= toyMaterial()));
  mat.uniforms.uGlowA.value = 0.8;
  m.renderOrder = 30;
  m.frustumCulled = false;
  const s = m.clone();
  s.layers.set(2);
  s.castShadow = true;
  m.add(s);
  return m;
}
const o = 'stroke="#4a3426" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const ICON = {
  nisse: `<path d="M12 44C16 22 30 8 50 16c-6 2-6 8-4 28z" fill="#d8322f" ${o}/><rect x="8" y="42" width="42" height="11" rx="5.5" fill="#fff" ${o}/><circle cx="52" cy="17" r="6" fill="#fff" ${o}/>`,
  flower: `<path d="M8 38c0 14 48 14 48 0" fill="none" stroke="#5fa040" stroke-width="6"/><circle cx="14" cy="38" r="8" fill="#ff8fb0" ${o}/><circle cx="32" cy="45" r="8" fill="#ffd23c" ${o}/><circle cx="50" cy="38" r="8" fill="#8fc4ff" ${o}/>`,
  crown: `<path d="M10 48V20l12 11L32 13l10 18 12-11v28z" fill="#ffc52e" ${o}/>`,
  pirate: `<path d="M5 44c4-26 50-26 54 0-14-7-40-7-54 0z" fill="#3a3448" ${o}/><circle cx="32" cy="32" r="6" fill="#fff"/>`,
  wizard: `<path d="M16 46L36 6l12 40z" fill="#5a49b8" ${o}/><ellipse cx="32" cy="48" rx="26" ry="7" fill="#6a58cc" ${o}/><path d="M33 24l2 4 4 .6-3 3 .8 4.4-3.8-2-3.8 2 .8-4.4-3-3 4-.6z" fill="#ffe27a"/>`,
  mushroom: `<path d="M6 42C8 8 56 8 58 42z" fill="#e2453c" ${o}/><circle cx="22" cy="28" r="5" fill="#fff"/><circle cx="40" cy="24" r="5" fill="#fff"/><circle cx="46" cy="36" r="4" fill="#fff"/>`,
  chef: `<path d="M17 50V34C4 30 10 12 22 16c4-10 18-10 20 0 14-4 18 14 5 18v16z" fill="#fff" ${o}/>`,
  strik: `<path d="M12 44C12 6 52 6 52 44z" fill="#d8433a" ${o}/><path d="M15 32c10 4 24 4 34 0" fill="none" stroke="#fff4e4" stroke-width="5"/><rect x="8" y="41" width="48" height="12" rx="6" fill="#fff4e4" ${o}/><circle cx="32" cy="11" r="8" fill="#fff" ${o}/>`,
  gevir: `<path d="M24 44C20 30 10 30 8 12M14 26c2-6 2-10 4-14M40 44c4-14 14-14 16-32M50 26c-2-6-2-10-4-14" fill="none" stroke="#b98652" stroke-width="6" stroke-linecap="round"/><path d="M12 48c8-8 32-8 40 0" fill="none" stroke="#8a4b2a" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="54" r="6" fill="#ff3b30" ${o}/>`,
  star: `<path d="M32 6l8 16 17 2-13 12 4 18-16-9-16 9 4-18L7 24l17-2z" fill="#ffd84d" ${o}/>`,
};
export const hatIcon = (id) => `<svg class="ic" viewBox="0 0 64 64">${ICON[id]}</svg>`;
export const HAT_LIST = Object.keys(HATS);
