import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MONSTERS, TASKS } from './state.js';

const materials = new Map();
const geometries = new Map();
const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#334738', transparent: true, opacity: 0.12, depthWrite: false });
let softwareRendering = false;
function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!materials.has(key)) materials.set(key, softwareRendering ? new THREE.MeshLambertMaterial({ color, ...extra }) : new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
  return materials.get(key);
}
function geo(key, make) { if (!geometries.has(key)) geometries.set(key, make()); return geometries.get(key); }
export function mesh(parent, geometry, color, x = 0, y = 0, z = 0, extra = {}) {
  const m = new THREE.Mesh(geometry, mat(color, extra));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, radius = 0.08) {
  return mesh(parent, geo(`box${w},${h},${d},${radius}`, () => radius ? new RoundedBoxGeometry(w, h, d, softwareRendering ? 1 : 2, Math.min(radius, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d)), color, x, y, z);
}
export function ball(parent, radius, color, x = 0, y = 0, z = 0, scale = [1, 1, 1]) {
  const m = mesh(parent, geo(`ball${radius}`, () => new THREE.SphereGeometry(radius, softwareRendering ? 10 : 16, softwareRendering ? 8 : 12)), color, x, y, z); m.scale.set(...scale); return m;
}
function cone(parent, r, h, color, x, y, z) { return mesh(parent, geo(`cone${r},${h}`, () => new THREE.ConeGeometry(r, h, 7)), color, x, y, z); }
function cylinder(parent, r, h, color, x, y, z, rt = r) {
  return mesh(parent, geo(`cyl${r},${h},${rt}`, () => new THREE.CylinderGeometry(rt, r, h, 16)), color, x, y, z);
}
function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function textSign(parent, text, w, h, x, y, z, bg = '#fff4da', fg = '#325748', fontSize = 64) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 192;
  const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = fg; ctx.font = `bold ${fontSize}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 384, 102, 720);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }));
  m.position.set(x, y, z); parent.add(m); return m;
}
function shadow(parent, r = 0.5) {
  const s = new THREE.Mesh(geo('shadow', () => new THREE.CircleGeometry(1, 24)), shadowMaterial);
  s.rotation.x = -Math.PI / 2; s.position.y = 0.025; s.scale.setScalar(r); parent.add(s);
}

// Merge stationary scenery by material, keeping animated characters independent.
// This allows a richly planted world without hundreds of extra draw calls.
function batchScenery(root, animated) {
  root.updateMatrixWorld(true);
  const batches = new Map();
  function collect(node) {
    if (animated.has(node) || node.isInstancedMesh || node.isPoints || node.isSprite) return;
    if (node.isMesh && !Array.isArray(node.material)) {
      const key = `${node.material.uuid}:${node.castShadow}:${node.receiveShadow}`;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(node);
    }
    for (const child of node.children) collect(child);
  }
  collect(root);
  for (const objects of batches.values()) {
    if (objects.length < 2) continue;
    const copies = objects.map(obj => {
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      g.applyMatrix4(obj.matrixWorld); return g;
    });
    const geometry = mergeGeometries(copies, false);
    copies.forEach(g => g.dispose());
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, objects[0].material);
    combined.castShadow = objects[0].castShadow; combined.receiveShadow = objects[0].receiveShadow;
    objects.forEach(obj => obj.removeFromParent()); root.add(combined);
  }
}

function glow(parent, x, y, z, color, size = 1) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'), gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(0.1, color); gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }));
  sprite.position.set(x, y, z); sprite.scale.setScalar(size); parent.add(sprite); return sprite;
}
function mushroom(parent, x, z, color = '#d4928d', size = 1, luminous = false) {
  const g = group(parent, x, 0.2, z); g.scale.setScalar(size);
  cylinder(g, 0.08, 0.45, '#f2e0bd', 0, 0.2, 0, 0.06);
  ball(g, 0.28, color, 0, 0.45, 0, [1, 0.55, 1]);
  for (let i = 0; i < 4; i++) ball(g, 0.035, '#f8ead2', Math.sin(i * 2.2) * 0.17, 0.56, Math.cos(i * 2.2) * 0.15, [1, 0.4, 1]);
  if (luminous) glow(parent, x, 0.6 * size, z, '#b7a3ff', size * 1.8);
}
function fern(parent, x, z, size = 1) {
  const g = group(parent, x, 0.13, z);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const leaf = ball(g, 0.2, i % 2 ? '#74956b' : '#89a96b', Math.sin(a) * size * 0.27, size * 0.32, Math.cos(a) * size * 0.27, [0.35 * size, 2.7 * size, size]);
    leaf.rotation.set(Math.cos(a) * 0.7, a, -Math.sin(a) * 0.7);
  }
}
function pine(parent, x, z, size = 1, color = '#547c6e') {
  const g = group(parent, x, 0.1, z); g.scale.setScalar(size);
  cylinder(g, 0.17, 2, '#7b6654', 0, 1, 0, 0.11);
  for (let i = 0; i < 4; i++) {
    const foliage = cone(g, 1.3 - i * 0.24, 1.7, color, 0, 1.5 + i * 0.65, 0); foliage.rotation.y = i * 0.55;
  }
}
function lantern(parent, x, z, height = 2.4) {
  cylinder(parent, 0.055, height, '#6d7761', x, height / 2, z);
  box(parent, 0.36, 0.5, 0.36, '#f2d5a0', x, height, z, 0.03);
  cone(parent, 0.34, 0.25, '#587465', x, height + 0.38, z);
  glow(parent, x, height, z, '#ffd389', 1.65);
}

function lushEnvironment(parent) {
  // The valley continues past the playable clearing so the camera never sees a void.
  box(parent, 100, 0.5, 100, '#a4b18a', 0, -1.32, 0, 0);
  for (const [x, z, s] of [[-21, -20, 1.8], [-8, -24, 2.3], [8, -25, 2.4], [23, -18, 2], [-26, -3, 1.8], [26, 7, 1.6]]) {
    ball(parent, 7, '#a6b690', x, -1.5, z, [s, 0.7, 1.2]);
  }
  for (let i = 0; i < 37; i++) {
    const a = i / 37 * Math.PI * 2, r = 19 + Math.sin(i * 3.2) * 2;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (z > 13 && x > -12 && x < 11) continue;
    if (i % 3 === 0) pine(parent, x, z, 1 + (i % 4) * 0.2, i % 2 ? '#6d8d78' : '#537d70');
    else tree(parent, x, z, 1.1 + (i % 3) * 0.3, ['#779875', '#648e78', '#93ac7a'][i % 3]);
  }
  // A cool, mysterious grove contrasts with the sunny shop and flower garden.
  const darkPatch = cylinder(parent, 4.2, 0.045, '#829486', 5.2, 0.16, -7.5); darkPatch.scale.z = 0.8;
  for (const [x, z, s] of [[3, -10, 1.2], [6.8, -10.6, 1.3], [3, -6.9, 0.9], [7, -9.4, 0.9]]) pine(parent, x, z, s, '#557b72');
  for (const [x, z, s] of [[3.5, -5.8, 1.2], [6.7, -7.8, 1.5], [6.2, -8, 0.7], [3.7, -9, 0.8]]) mushroom(parent, x, z, '#9d8aba', s, true);
  for (const [x, z] of [[2.3, -5.4], [7.6, -5.4]]) {
    const stone = mesh(parent, new THREE.DodecahedronGeometry(0.55, 0), '#87978c', x, 0.5, z); stone.scale.set(0.7, 1.4, 1);
    const rune = box(parent, 0.065, 0.35, 0.025, '#c5b2e5', x, 0.65, z + 0.45, 0.01); rune.rotation.z = 0.3;
  }
  // Clusters, rather than a uniform scatter, make small garden details readable.
  const clusters = [[-11.9, 3.5], [-10, 7.8], [-6.4, 8.5], [-3.6, 6.4], [3.3, 6.7], [9, 7.7], [12, 4], [11.4, -2.6], [7.7, -3.1], [3.1, -2.8], [-12.2, -3], [-1.6, 8.7]];
  for (const [index, [x, z]] of clusters.entries()) {
    fern(parent, x, z, 0.7 + index % 3 * 0.2);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 0.35 + i * 0.12;
      flower(parent, x + Math.sin(a) * r, z + Math.cos(a) * r, ['#eaa1b1', '#ecd68c', '#d2c0e0', '#f4ecd1'][index % 4], 0.9 + (i % 3) * 0.3);
    }
    if (index % 2 === 0) mushroom(parent, x + 0.55, z - 0.35, '#d69d8c', 0.8);
  }
  // Instanced tapered blades add soft grass at a constant draw-call cost.
  const bladeGeometry = new THREE.ConeGeometry(0.045, 0.36, 3);
  const grass = new THREE.InstancedMesh(bladeGeometry, mat('#8fa96e'), 950);
  const dummy = new THREE.Object3D(); let count = 0;
  for (let i = 0; i < 1700 && count < 950; i++) {
    const x = Math.sin(i * 127.1) * 13.8, z = Math.cos(i * 311.7) * 11.6;
    if (Math.abs(x - 0.3) < 1.7 || Math.abs(z - 2.9) < 1.4 || (x < -1 && z < 1.6) || (x > 6.5 && z < -4.5)) continue;
    const scale = 0.7 + (Math.sin(i * 5.3) + 1) * 0.45;
    dummy.position.set(x, 0.25, z); dummy.rotation.set(0, i, 0.2 * Math.sin(i)); dummy.scale.set(scale, scale, scale); dummy.updateMatrix(); grass.setMatrixAt(count, dummy.matrix);
    grass.setColorAt(count++, new THREE.Color().setHSL(0.21 + Math.sin(i) * 0.025, 0.25, 0.48 + Math.cos(i * 2) * 0.08));
  }
  grass.count = count; grass.receiveShadow = true; parent.add(grass);
  // Mossy rocks, drifting leaves, and reeds around the water.
  for (let i = 0; i < 12; i++) {
    const a = i * 0.67, x = 9.4 + Math.cos(a) * 2.5, z = -6.5 + Math.sin(a) * 1.8;
    if (i % 2) fern(parent, x, z, 0.5);
    else for (let j = 0; j < 3; j++) { const stem = cylinder(parent, 0.018, 0.8, '#7e9668', x + j * 0.12, 0.55, z); stem.rotation.z = 0.1 * j; ball(parent, 0.07, '#9b7c58', x + j * 0.12, 0.92, z, [0.7, 2, 0.7]); }
  }
  for (const [x, z, s] of [[-11, 6, 1], [11, 8.5, 1.3], [-5, 9.3, 0.7], [12.5, -3.5, 1.1]]) {
    const rock = mesh(parent, new THREE.DodecahedronGeometry(0.6, 0), '#a3ae96', x, 0.35, z); rock.scale.set(s, s * 0.7, s * 1.3);
    ball(parent, 0.32, '#8eaa78', x, 0.65, z, [s, 0.3, s]);
  }
  for (const [x, z] of [[-1.9, 5], [2.4, 9], [4.1, -4.7], [-10.7, 1.3]]) lantern(parent, x, z);
  // Warm festoon lights above the shop's forecourt.
  for (const x of [-10.9, -1.2]) cylinder(parent, 0.065, 3.4, '#a1825c', x, 1.8, 1.5);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-10.9, 3.5, 1.5), new THREE.Vector3(-6, 2.8, 1.5), new THREE.Vector3(-1.2, 3.5, 1.5)]);
  mesh(parent, new THREE.TubeGeometry(curve, 24, 0.016, 4, false), '#7a7f64');
  for (let i = 0; i < 11; i++) { const p = curve.getPoint(i / 10); ball(parent, 0.09, '#ffe2a6', p.x, p.y - 0.12, p.z); glow(parent, p.x, p.y - 0.12, p.z, '#ffd493', 0.6); }
  // Low-cost animated atmosphere: no full-screen postprocessing on phones.
  const positions = new Float32Array(75 * 3);
  for (let i = 0; i < 75; i++) { positions[i * 3] = Math.sin(i * 21.3) * 13; positions[i * 3 + 1] = 0.5 + (i % 9) * 0.4; positions[i * 3 + 2] = Math.cos(i * 15.7) * 11; }
  const particleGeo = new THREE.BufferGeometry(); particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const fireflies = new THREE.Points(particleGeo, new THREE.PointsMaterial({ color: '#fff2b0', size: 0.07, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); parent.add(fireflies);
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3 + i * 0.3, 0.32 + i * 0.3, 40), new THREE.MeshBasicMaterial({ color: '#d1f1db', transparent: true, opacity: 0.3, depthWrite: false }));
    ring.position.set(9.1, 0.35, -6.7); ring.rotation.x = -Math.PI / 2; ring.scale.y = 0.7; parent.add(ring); ripples.push(ring);
  }
  return { fireflies, ripples };
}

export function makeHero(hero) {
  const root = new THREE.Group();
  const body = group(root);
  const legs = [box(body, 0.23, 0.4, 0.28, '#48565a', -0.18, 0.3), box(body, 0.23, 0.4, 0.28, '#48565a', 0.18, 0.3)];
  for (const x of [-0.18, 0.18]) box(body, 0.27, 0.16, 0.4, '#fff3da', x, 0.12, 0.07);
  box(body, 0.7, 0.7, 0.43, hero.outfit, 0, 0.82, 0, 0.18);
  box(body, 0.44, 0.35, 0.04, '#f4e3ba', 0, 0.72, 0.24, 0.04);
  ball(body, 0.09, '#eab95f', 0, 0.95, 0.24);
  const arms = [];
  for (const x of [-0.47, 0.47]) {
    const arm = group(body, x, 1.03, 0); box(arm, 0.24, 0.43, 0.3, hero.outfit, 0, -0.17, 0, 0.1); ball(arm, 0.135, hero.skin, 0, -0.4, 0); arms.push(arm);
  }
  ball(body, 0.43, hero.skin, 0, 1.51, 0, [1, 1.06, 0.94]);
  for (const x of [-0.42, 0.42]) ball(body, 0.09, hero.skin, x, 1.5, 0);
  ball(body, 0.445, hero.hair, 0, 1.65, -0.085, [1.01, 0.8, 0.92]);
  for (const x of [-0.22, 0.04, 0.23]) ball(body, 0.17, hero.hair, x, 1.79, 0.27, [1.05, 0.65, 0.7]);
  if (hero.style === 'buns') for (const x of [-0.41, 0.41]) { ball(body, 0.22, hero.hair, x, 1.83, -0.02); ball(body, 0.08, hero.outfit, x, 1.99, 0.03); }
  if (hero.style === 'long') box(body, 0.8, 0.7, 0.3, hero.hair, 0, 1.3, -0.25, 0.15);
  for (const x of [-0.15, 0.15]) {
    ball(body, 0.052, '#293b35', x, 1.52, 0.38, [1, 1.35, 0.45]);
    ball(body, 0.06, '#e9988c', x * 1.5, 1.4, 0.35, [1, 0.48, 0.35]);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.073, 0.013, 6, 12, Math.PI), mat('#71483c')); smile.rotation.z = Math.PI; smile.position.set(0, 1.42, 0.4); body.add(smile);
  const wand = group(arms[1], 0, -0.37, 0.17);
  const stick = cylinder(wand, 0.035, 0.58, '#865c46', 0, 0.1, 0); stick.rotation.x = Math.PI / 5;
  ball(wand, 0.12, '#def3a0', 0, 0.35, 0.19);
  root.userData = { body, arms, legs }; shadow(root, 0.55); return root;
}

export function makeMonster(def) {
  const root = new THREE.Group(); const body = group(root);
  const scary = def.kind === 'scary'; const weird = def.kind === 'weird';
  ball(body, scary ? 0.68 : 0.6, def.color, 0, 0.82, 0, [1, scary ? 1.3 : 1, 0.9]);
  for (const x of [-0.3, 0.3]) ball(body, 0.21, def.color, x, 0.25, 0.12, [1, 0.7, 1.4]);
  if (weird) {
    ball(body, 0.33, '#fffbed', 0, 1.0, 0.43);
    ball(body, 0.16, '#43584d', 0, 1.0, 0.72);
    ball(body, 0.07, '#fffbed', -0.04, 1.07, 0.85);
    const stalk = cylinder(body, 0.04, 0.55, def.color, 0.12, 1.55, 0); stalk.rotation.z = -0.3;
    ball(body, 0.16, '#f8db82', 0.2, 1.84, 0);
    for (const x of [-0.55, 0.55]) ball(body, 0.2, def.color, x, 0.68, 0, [1.8, 0.4, 1]);
  } else {
    for (const x of [-0.26, 0.26]) {
      ball(body, scary ? 0.17 : 0.23, scary ? '#eaff81' : '#fffbed', x, scary ? 1.05 : 1.08, 0.49, [1, scary ? 0.6 : 1.15, 0.5]);
      ball(body, 0.07, '#303442', x + (scary ? 0 : 0.045), 1.06, 0.6, [0.65, 1.25, 0.5]);
      const horn = cone(body, 0.15, scary ? 0.85 : 0.43, scary ? '#bcb1cf' : '#f9df92', x * 1.7, scary ? 1.8 : 1.49, -0.02); horn.rotation.z = x > 0 ? -0.5 : 0.5;
    }
    if (scary) {
      box(body, 0.52, 0.23, 0.07, '#262337', 0, 0.76, 0.58, 0.07);
      for (const x of [-0.17, 0.17]) { const fang = cone(body, 0.06, 0.2, '#fff9dc', x, 0.75, 0.63); fang.rotation.z = Math.PI; }
      for (const sign of [-1, 1]) {
        const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(sign * 0.9, 0.5); shape.lineTo(sign * 0.75, -0.35); shape.lineTo(sign * 0.43, -0.13); shape.lineTo(0, -0.35);
        const wing = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat('#6e518e', { side: THREE.DoubleSide })); wing.position.set(sign * 0.45, 1.1, -0.2); body.add(wing);
      }
      const brows = [-1, 1].map(s => { const b = box(body, 0.4, 0.09, 0.08, '#342944', s * 0.27, 1.2, 0.56); b.rotation.z = s * 0.3; return b; });
      body.userData.brows = brows;
    } else {
      ball(body, 0.19, '#73554b', 0, 0.76, 0.53, [1, 0.65, 0.4]);
      box(body, 0.13, 0.16, 0.05, '#fffbed', -0.04, 0.81, 0.61, 0.02);
      ball(body, 0.1, '#e8959e', 0.08, 0.68, 0.61, [1, 1.4, 0.3]);
    }
  }
  batchScenery(body, new Set());
  root.userData = { body, def }; shadow(root, 0.6); return root;
}

function tree(parent, x, z, s = 1, tint = '#5c9174') {
  const g = group(parent, x, 0, z); g.scale.setScalar(s);
  cylinder(g, 0.18, 1.8, '#907057', 0, 0.9, 0, 0.12);
  for (const [px, py, pz, r] of [[0, 2.4, 0, 1.2], [-0.6, 2, 0.15, 0.9], [0.55, 2.25, 0.1, 0.85], [0, 3.05, 0, 0.8]]) {
    const m = mesh(g, geo('foliage', () => new THREE.IcosahedronGeometry(1, 1)), tint, px, py, pz); m.scale.set(r, r * 1.07, r);
  }
  shadow(g, 1.2);
}
function flower(parent, x, z, color = '#f1b1b8', scale = 1) {
  const g = group(parent, x, 0, z); g.scale.setScalar(scale);
  cylinder(g, 0.018, 0.32, '#638b51', 0, 0.16, 0);
  for (let i = 0; i < 5; i++) ball(g, 0.085, color, Math.sin(i * 1.256) * 0.09, 0.36, Math.cos(i * 1.256) * 0.09, [1, 0.55, 1]);
  ball(g, 0.06, '#f7d775', 0, 0.39, 0);
}
function bush(parent, x, z, s = 1) { ball(parent, 0.65 * s, '#86ab6b', x, 0.45 * s, z, [1, 0.8, 1]); }
function fence(parent, x, z, length, rotate = false) {
  const g = group(parent, x, 0, z); if (rotate) g.rotation.y = Math.PI / 2;
  for (let i = 0; i <= length; i += 0.7) box(g, 0.2, 0.95, 0.16, '#f5eace', i, 0.48, 0, 0.05);
  for (const y of [0.3, 0.7]) box(g, length + 0.2, 0.13, 0.12, '#eadcbe', length / 2, y, -0.07);
}
function bowl(parent, x, z, water = false) {
  cylinder(parent, 0.32, 0.2, water ? '#92c7c7' : '#d99675', x, 0.12, z, 0.4);
  cylinder(parent, 0.32, 0.03, water ? '#c1e8e1' : '#917254', x, 0.23, z);
}
function rabbit(parent, x, z) {
  const g = group(parent, x, 0.18, z); ball(g, 0.32, '#fcf2dc', 0, 0.32, 0, [1, 1, 1.3]); ball(g, 0.24, '#fcf2dc', 0, 0.59, 0.2);
  for (const a of [-0.1, 0.1]) { ball(g, 0.09, '#fcf2dc', a, 0.93, 0.17, [1, 2.8, 1]); ball(g, 0.055, '#e5b3ac', a, 0.96, 0.24, [1, 2.7, 0.3]); ball(g, 0.024, '#514f43', a, 0.61, 0.41); }
  ball(g, 0.035, '#d7a29a', 0, 0.54, 0.44); return g;
}
function shop(parent) {
  box(parent, 10.1, 0.22, 9.2, '#e6cbaa', -6.6, 0.1, -3.4, 0.13);
  for (let i = 0; i < 16; i++) box(parent, 0.025, 0.01, 8.7, '#cdae87', -11.2 + i * 0.59, 0.22, -3.4, 0);
  box(parent, 10, 4.1, 0.25, '#fff0d6', -6.6, 2.1, -7.9);
  box(parent, 0.25, 3.4, 8.9, '#f5dfbd', -11.5, 1.75, -3.4);
  box(parent, 0.28, 3.4, 3.2, '#f5dfbd', -1.6, 1.75, -6.4);
  for (const x of [-10.3, -2.8]) {
    box(parent, 1.6, 1.8, 0.09, '#79aaa0', x, 2.4, -7.7);
    box(parent, 1.4, 1.6, 0.1, '#c5e1d0', x, 2.4, -7.62);
    box(parent, 0.08, 1.6, 0.12, '#fff4d8', x, 2.4, -7.55);
    box(parent, 1.4, 0.08, 0.12, '#fff4d8', x, 2.4, -7.55);
  }
  // The cutaway roof keeps the shop's playable interior visible.
  const roof = box(parent, 10.8, 0.25, 4.3, '#699b8c', -6.6, 4.42, -6.2); roof.rotation.x = -0.14;
  for (let i = 0; i < 15; i++) { const rib = box(parent, 0.05, 0.05, 4.25, '#4b8274', -11.6 + i * 0.72, 4.56, -6.2); rib.rotation.x = -0.14; }
  box(parent, 6.4, 0.95, 0.2, '#f6edce', -6.6, 3.65, -3.98, 0.12);
  textSign(parent, 'POTE & MAGI', 5.9, 0.72, -6.6, 3.66, -3.86);
  for (let i = 0; i < 12; i++) {
    const a = box(parent, 0.78, 0.13, 1.5, i % 2 ? '#f5e7cc' : '#dd9d93', -10.9 + i * 0.78, 3.15, -3.5); a.rotation.x = 0.12;
    box(parent, 0.78, 0.25, 0.12, i % 2 ? '#f5e7cc' : '#dd9d93', -10.9 + i * 0.78, 2.98, -2.76, 0.04);
  }
  box(parent, 3.2, 1.1, 1.15, '#779e87', -4.5, 0.77, -5.2);
  box(parent, 3.45, 0.15, 1.35, '#f5ddba', -4.5, 1.38, -5.2);
  box(parent, 0.65, 0.35, 0.5, '#e7c7a6', -4.2, 1.62, -5.2);
  box(parent, 0.4, 0.3, 0.06, '#3e5b52', -4.2, 1.86, -5.13);
  for (const y of [1, 2]) {
    box(parent, 2.2, 0.14, 0.7, '#c49b71', -9.5, y, -6.9);
    for (let i = 0; i < 4; i++) box(parent, 0.34, 0.5, 0.35, ['#dfa595', '#a8bb87', '#e7ca7b', '#a6bfc7'][i], -10.3 + i * 0.5, y + 0.32, -6.9);
  }
  box(parent, 2.7, 0.12, 1.8, '#b7c58e', -8.7, 0.29, -0.1);
  rabbit(parent, -8.7, -0.2); bowl(parent, -7.3, 0.2); bowl(parent, -3.2, 0.2, true);
  ball(parent, 0.28, '#c79f7a', -2.8, 0.49, -0.8, [1, 1, 1.5]); ball(parent, 0.25, '#c79f7a', -2.8, 0.73, -0.5);
  for (const x of [-3, -2.6]) cone(parent, 0.12, 0.28, '#c79f7a', x, 1, -0.5);
  for (const x of [-2.9, -2.7]) ball(parent, 0.026, '#3a5146', x, 0.77, -0.27);
  for (const [x, z] of [[-8.3, -3.7], [-8.7, -4.5], [-7.8, -4.7]]) {
    box(parent, 0.9, 0.7, 0.8, '#cfb183', x, 0.57, z);
    box(parent, 0.18, 0.02, 0.82, '#f4d8a4', x, 0.93, z);
  }
  box(parent, 1.5, 0.15, 1.5, '#675c61', -5, 0.3, -1.4);
  for (let i = 0; i < 4; i++) box(parent, 1.3, 0.04, 0.05, '#a5978c', -5, 0.4, -1.9 + i * 0.33);
  box(parent, 0.25, 0.08, 0.12, '#edcc77', -4.5, 0.43, -1.4);
}

export function buildWorld(scene) {
  const outside = group(scene); const basement = group(scene); basement.visible = false;
  box(outside, 31, 1.3, 27, '#dbc9a6', 0, -0.8, 0, 0.6);
  box(outside, 31.3, 0.34, 27.3, '#a9bd8e', 0, -0.1, 0, 0.5);
  box(outside, 30.5, 0.12, 26.5, '#b8cc9a', 0, 0.07, 0, 0.5);
  box(outside, 2.7, 0.05, 23, '#e4d7b6', 0.3, 0.17, 0, 0.4);
  box(outside, 21, 0.055, 2.2, '#e4d7b6', -1, 0.18, 2.9, 0.45);
  for (let i = 0; i < 10; i++) box(outside, 1.65, 0.04, 0.65, i % 2 ? '#e9dfc3' : '#d9cbaa', 0.2 + Math.sin(i) * 0.2, 0.21, -9.5 + i * 2.2, 0.12);
  shop(outside);
  for (const [x, z, s, c] of [[-13, -8, 1.3, '#729c7c'], [-13, 2, 1.1, '#85a26d'], [-11, 9, 1.3, '#64947d'], [-6, 10, 0.8, '#9bb67d'], [13, -10, 1.2, '#64917a'], [7, -11, 1.1, '#92ad76'], [1, -11, 0.9, '#739b78'], [14, -2, 1, '#7da474'], [13, 9, 1.3, '#6d9a80'], [6, 11, 1, '#8aa96f']]) tree(outside, x, z, s, c);
  fence(outside, -12, 11.6, 9); fence(outside, 2.7, 11.6, 9); fence(outside, 14, -8, 13, true);
  for (const [x, z] of [[-12, 6], [-12.5, 7], [5, 9], [6.3, 9.5], [12, -3], [12, -4], [-4, 9]]) bush(outside, x, z);
  // Pond: layered rounded stones and softly colored water.
  const pond = cylinder(outside, 2.35, 0.14, '#d1d0b1', 9.4, 0.2, -6.5); pond.scale.z = 0.73;
  const water = cylinder(outside, 2.1, 0.08, '#89bfc0', 9.4, 0.3, -6.5); water.scale.z = 0.7;
  const lily = cylinder(outside, 0.3, 0.02, '#8dac77', 10.1, 0.35, -6.1); lily.scale.z = 0.8; flower(outside, 10.1, -6.1, '#e5aabc');
  for (let i = 0; i < 9; i++) { const a = i * 0.7; ball(outside, 0.24, '#c8c8ad', 9.4 + Math.cos(a) * 2.3, 0.25, -6.5 + Math.sin(a) * 1.7, [1.5, 0.6, 1]); }
  for (let i = 0; i < 36; i++) {
    const x = Math.sin(i * 17.13) * 12.5, z = Math.cos(i * 9.51) * 10.8;
    if ((x < -1 && z < 2) || Math.abs(x) < 2 || Math.abs(z - 3) < 1.5 || (x > 6 && z < -4)) continue;
    flower(outside, x, z, ['#f2b1ad', '#f4dfa0', '#e9e9cf', '#bab0d4'][i % 4], 1.2);
  }
  const bench = group(outside, 5, 0.15, 6.5);
  for (const x of [-0.8, 0.8]) box(bench, 0.16, 0.6, 0.65, '#657d67', x, 0.3, 0);
  box(bench, 2.1, 0.15, 0.8, '#d1ac7d', 0, 0.66, 0); box(bench, 2.1, 0.55, 0.13, '#d1ac7d', 0, 1, -0.35);
  const board = group(outside, -2.4, 0.2, 3.1); box(board, 0.16, 1.2, 0.16, '#a78664', 0, 0.6, 0);
  box(board, 1.4, 0.9, 0.12, '#426c5b', 0, 1.2, 0); textSign(board, 'ÅBENT', 1.25, 0.65, 0, 1.2, 0.07, '#426c5b', '#fff0cd', 74); board.rotation.y = 0.25;

  const taskMarkers = TASKS.map(task => {
    const g = group(outside, task.x, 1.85, task.z); const jewel = mesh(g, new THREE.OctahedronGeometry(0.18), '#ffe39a'); return { task, mesh: g, jewel };
  });
  const monsters = MONSTERS.map(def => { const m = makeMonster(def); m.position.set(def.x, 0.2, def.z); outside.add(m); return { def, mesh: m }; });
  const drone = group(outside, 8, 4.2, 1);
  ball(drone, 0.4, '#f3e8ce', 0, 0, 0, [1.4, 0.6, 0.9]);
  box(drone, 0.4, 0.2, 0.1, '#435f63', 0, -0.06, 0.35);
  ball(drone, 0.08, '#efa78d', 0, -0.06, 0.42);
  const rotors = [];
  for (const x of [-0.7, 0.7]) for (const z of [-0.43, 0.43]) {
    const arm = box(drone, 0.65, 0.07, 0.08, '#6c8985', x / 2, 0, z / 2); arm.rotation.y = -Math.atan2(z, x);
    const rotor = box(drone, 0.72, 0.035, 0.1, '#698b82', x, 0.12, z); rotors.push(rotor);
    cylinder(drone, 0.08, 0.18, '#e8d9ba', x, 0.04, z);
  }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.8, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#fff2ac', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = -2; drone.add(beam);
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.56, 48), new THREE.MeshBasicMaterial({ color: '#ecd788', transparent: true, opacity: 0.55, depthWrite: false })); scanRing.rotation.x = -Math.PI / 2; outside.add(scanRing);

  box(basement, 18, 1, 15, '#c7b8ae', 0, -0.55, 0, 0.3);
  box(basement, 17.6, 0.12, 14.6, '#d7cdba', 0, 0, 0);
  box(basement, 18, 4.3, 0.4, '#bbb5bd', 0, 2, -7.3); box(basement, 0.4, 3.7, 14.4, '#c8bdc3', -8.8, 1.7, 0);
  for (let x = -8; x < 9; x += 2) for (let z = -6; z < 8; z += 2) box(basement, 1.94, 0.02, 1.94, (x + z) % 4 ? '#dbd1bd' : '#d2c8b7', x, 0.08, z, 0.03);
  box(basement, 11, 0.13, 6, '#9fadb0', 0, 0.18, -3);
  for (let x = -5.5; x <= 5.5; x += 0.65) cylinder(basement, 0.055, 3, '#70878b', x, 1.7, 0);
  for (const y of [0.3, 3.1]) box(basement, 11.2, 0.14, 0.14, '#70878b', 0, y, 0);
  for (const x of [-5.5, 5.5]) { for (let z = -6; z <= 0; z += 0.65) cylinder(basement, 0.055, 3, '#70878b', x, 1.7, z); box(basement, 0.14, 0.14, 6, '#70878b', x, 3.1, -3); }
  textSign(basement, 'HEMMELIG MONSTERKLUB', 8, 1.05, 0, 3.6, -7.05, '#425c61', '#f8ebcc', 51);
  for (const x of [-6.5, 6.5]) { cylinder(basement, 0.3, 0.2, '#e2c48e', x, 3, -6.9); ball(basement, 0.22, '#ffe4a0', x, 2.8, -6.9); }
  const lock = box(basement, 0.5, 0.55, 0.2, '#e5c779', 0, 1.7, 0.15);
  for (let i = 0; i < 5; i++) { const x = -4.4 + i * 2.2; cylinder(basement, 0.7, 0.08, ['#dab1c8', '#b5c995', '#b3a5c6', '#e5cc91', '#9ec8ca'][i], x, 0.3, -3); bowl(basement, x, -4.3, true); }
  for (let i = 0; i < 4; i++) box(basement, 1.8, 0.35 + i * 0.4, 0.8, '#bda88d', 7, (0.35 + i * 0.4) / 2, 5.5 - i * 0.7);
  const caged = MONSTERS.map((def, i) => { const m = makeMonster(def); m.position.set(-4.4 + i * 2.2, 0.35, -3); m.visible = false; basement.add(m); return { def, mesh: m }; });
  for (const [x, z] of [[-7, -5.8], [7, -5.8], [-7, 4.5]]) glow(basement, x, 2.4, z, '#edc187', 3);
  for (let i = 0; i < 9; i++) {
    const x = -6.5 + i * 1.6;
    const flag = cone(basement, 0.18, 0.48, ['#c5afd6', '#e1c88c', '#9dbea7'][i % 3], x, 3.2, -6.95); flag.rotation.z = Math.PI;
    glow(basement, x, 3.55, -6.9, '#f2d6a5', 0.6);
  }
  const atmosphere = lushEnvironment(outside);
  batchScenery(outside, new Set([...monsters.map(m => m.mesh), ...taskMarkers.map(m => m.mesh), drone, scanRing, ...atmosphere.ripples]));
  batchScenery(basement, new Set([...caged.map(m => m.mesh), lock]));
  return { outside, basement, monsters, caged, taskMarkers, drone, rotors, beam, scanRing, lock, ...atmosphere };
}

export function setupScene(canvas) {
  const probe = document.createElement('canvas').getContext('webgl2');
  const info = probe?.getExtension('WEBGL_debug_renderer_info');
  softwareRendering = Boolean(info && /swiftshader|llvmpipe|software/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)));
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !softwareRendering, alpha: false, powerPreference: 'high-performance' });
  if (softwareRendering) materials.clear();
  // Keep the game usable when a browser has no hardware 3D acceleration.
  renderer.setPixelRatio(softwareRendering ? 0.6 : Math.min(window.devicePixelRatio, 1.5)); renderer.shadowMap.enabled = !softwareRendering; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e6ecdf'); scene.fog = new THREE.Fog('#e6ecdf', 55, 95);
  const ambient = new THREE.HemisphereLight('#fff8e9', '#8ca18d', 2.5); scene.add(ambient);
  const sun = new THREE.DirectionalLight('#fff0d7', 2.7); sun.position.set(-12, 23, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.1, far: 70 }); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.00015; scene.add(sun);
  const fill = new THREE.DirectionalLight('#e7e4ff', 1); fill.position.set(10, 10, -12); scene.add(fill);
  const camera = new THREE.OrthographicCamera(-20, 20, 15, -15, 0.1, 150);
  camera.position.set(23, 30, 34); camera.lookAt(0, 0, 0);
  return { renderer, scene, camera, sun, ambient, fill };
}
