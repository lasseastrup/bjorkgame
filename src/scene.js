import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  box,
  ball,
  mesh,
  group,
  cylinder,
  cone,
  textSign,
  glow,
  batchScenery,
  makeMonster,
  configureModels,
  mat,
} from "./models.js";
import { MONSTERS, TASKS } from "./state.js";
import {
  PATHS,
  PONDS,
  terrainHeight,
  waterHeight,
  pathDistance,
} from "./geography.js";
import { buildForest } from "./forest.js";

let highQuality = true;
const clock = { value: 0 };
let seed = 7463;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pending = [];
const loader = new THREE.TextureLoader();
function texture(name, repeat = 1, color = false) {
  let finish;
  pending.push(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const t = loader.load(
    `${import.meta.env.BASE_URL}materials/${name}.jpg`,
    finish,
    undefined,
    finish,
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function materialMaps(name, color, repeat = 1) {
  const options = {
    color,
    map: texture(`${name}-color`, repeat, true),
    normalMap: highQuality ? texture(`${name}-normal`, repeat) : null,
    normalScale: new THREE.Vector2(0.45, 0.45),
  };
  return highQuality
    ? new THREE.MeshStandardMaterial({ ...options, roughness: 0.88 })
    : new THREE.MeshPhongMaterial({
        ...options,
        shininess: 3,
        specular: "#10150c",
      });
}
function put(parent, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function curve(parent, points, radius, material, segments = 12) {
  const c = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
  );
  return put(
    parent,
    new THREE.TubeGeometry(c, segments, radius, 7, false),
    material,
    0,
    0,
    0,
  );
}
function flower(parent, x, z, color, scale = 1) {
  const g = group(parent, x, terrainHeight(x, z), z);
  g.scale.setScalar(scale);
  cylinder(g, 0.018, 0.5, "#4d7439", 0, 0.25, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256;
    const p = ball(
      g,
      0.1,
      color,
      Math.cos(a) * 0.09,
      0.52,
      Math.sin(a) * 0.09,
      [1, 0.45, 1.4],
    );
    p.rotation.y = -a;
  }
  ball(g, 0.05, "#e7bc58", 0, 0.55, 0);
  const l = ball(g, 0.1, "#719348", 0.08, 0.24, 0, [1.5, 0.25, 0.6]);
  l.rotation.z = 0.55;
}
function fern(parent, x, z, s = 1) {
  const g = group(parent, x, terrainHeight(x, z), z);
  for (let j = 0; j < 6; j++) {
    const a = j * 1.047;
    for (let i = 1; i < 6; i++) {
      const d = i * 0.12 * s,
        y = Math.sin((i / 6) * Math.PI) * 0.65 * s;
      for (const sign of [-1, 1]) {
        const leaf = ball(
          g,
          0.1,
          "#4e8c54",
          Math.cos(a) * d + Math.sin(a) * sign * 0.09,
          y,
          Math.sin(a) * d - Math.cos(a) * sign * 0.09,
          [0.55 * s, 0.12 * s, 1.8 * s],
        );
        leaf.rotation.y = -a + 0.7 * sign;
      }
    }
  }
}
function woodGrain() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fffae8";
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 130; i++) {
    const x = random() * 256;
    ctx.strokeStyle = `rgba(110,83,48,${0.03 + random() * 0.1})`;
    ctx.lineWidth = 0.4 + random();
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + random() * 15,
      170,
      x - random() * 15,
      340,
      x + random() * 4,
      512,
    );
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function cottage(parent) {
  const wood = "#775641",
    trim = "#b7966c",
    plaster = "#ebd6b3",
    awningMaterials = new Set();
  const grain = woodGrain();
  for (const color of [
    wood,
    trim,
    "#c7a37a",
    "#b59161",
    "#d3b38a",
    "#bc9867",
    "#967c58",
    "#ac9168",
  ]) {
    const m = mat(color);
    m.map = grain;
    m.needsUpdate = true;
  }
  box(parent, 9.3, 0.24, 9.2, trim, -6.2, 0.12, -3.4, 0.15);
  for (let x = -10.6; x < -1.8; x += 0.3)
    box(parent, 0.27, 0.03, 8.9, "#c7a37a", x, 0.255, -3.4, 0.025);
  box(parent, 8.5, 3.25, 4, plaster, -6.2, 1.9, -6.3, 0.15);
  const front = new THREE.Shape();
  front.moveTo(-4.3, 0);
  front.lineTo(0, 2.4);
  front.lineTo(4.3, 0);
  const face = mesh(
    parent,
    new THREE.ExtrudeGeometry(front, { depth: 0.15, bevelEnabled: false }),
    plaster,
    -6.2,
    3.5,
    -4.24,
  );
  for (const x of [-10.4, -6.2, -2])
    box(parent, 0.18, 3.3, 0.18, wood, x, 1.9, -4.1);
  for (const y of [0.5, 3.4]) box(parent, 8.7, 0.16, 0.2, wood, -6.2, y, -4.08);
  for (const side of [-1, 1]) {
    const b = box(
      parent,
      4.95,
      0.18,
      0.2,
      wood,
      -6.2 + side * 2.15,
      4.65,
      -4.02,
    );
    b.rotation.z = -side * 0.51;
    for (let r = 0; r < 6; r++)
      for (let j = 0; j < 7; j++) {
        const x = -6.2 + side * (0.35 + r * 0.73),
          y = 5.84 - (0.35 + r * 0.73) * 0.55,
          z = -8.65 + j * 0.76;
        const tile = box(
          parent,
          0.93,
          0.12,
          0.87,
          ["#365e5a", "#426e63", "#527d6c", "#466e65"][(r + j) % 4],
          x,
          y,
          z,
          0.1,
        );
        tile.rotation.z = -side * 0.503;
      }
  }
  for (let j = 0; j < 7; j++)
    cylinder(
      parent,
      0.15,
      0.78,
      "#507a69",
      -6.2,
      5.9,
      -8.65 + j * 0.76,
    ).rotation.x = Math.PI / 2;
  const rim = mesh(
    parent,
    new THREE.TorusGeometry(0.58, 0.075, 8, 32),
    "#8f6c4a",
    -6.2,
    4.37,
    -3.99,
  );
  const glass = mesh(
    parent,
    new THREE.CircleGeometry(0.52, 32),
    "#ffdf95",
    -6.2,
    4.37,
    -4.01,
    { emissive: "#ffbc63", emissiveIntensity: 0.3 },
  );
  box(parent, 0.07, 1.06, 0.07, wood, -6.2, 4.37, -3.94);
  box(parent, 1.06, 0.07, 0.07, wood, -6.2, 4.37, -3.94);
  box(parent, 1, 2.25, 0.25, "#465d54", -4.2, 1.4, -4.01, 0.18);
  box(parent, 0.85, 1.2, 0.05, "#b8c5a0", -4.2, 1.8, -3.86, 0.18);
  ball(parent, 0.05, "#d7ad60", -3.85, 1.1, -3.82);
  for (const x of [-8.7, -2.8]) {
    box(parent, 1.35, 1.5, 0.12, "#637e69", x, 2.1, -4.05);
    box(parent, 1.1, 1.27, 0.05, "#e7ce95", x, 2.1, -3.96);
    box(parent, 0.07, 1.3, 0.1, wood, x, 2.1, -3.9);
    box(parent, 1.2, 0.07, 0.1, wood, x, 2.1, -3.9);
    box(parent, 1.6, 0.32, 0.5, wood, x, 1.25, -3.8);
    for (let i = 0; i < 5; i++) {
      ball(parent, 0.16, "#608a48", x - 0.5 + i * 0.25, 1.5, -3.7);
      ball(
        parent,
        0.09,
        i % 2 ? "#e7aaa3" : "#d7c27d",
        x - 0.5 + i * 0.25,
        1.65,
        -3.7,
      );
    }
  }
  for (const x of [-10.1, -2.3]) {
    cylinder(parent, 0.1, 3.2, wood, x, 1.8, -0.25);
    box(parent, 0.2, 0.16, 4.1, wood, x, 3.3, -2.15);
  }
  for (let j = 0; j < 14; j++) {
    const a = box(
      parent,
      0.58,
      0.055,
      2.25,
      j % 2 ? "#dca38b" : "#f3d9ac",
      -10 + j * 0.58,
      3.2,
      -1.35,
      0.04,
    );
    a.rotation.x = 0.15;
    awningMaterials.add(a.material);
    a.material.transparent = true;
    box(
      parent,
      0.58,
      0.24,
      0.08,
      j % 2 ? "#dca38b" : "#f3d9ac",
      -10 + j * 0.58,
      2.99,
      -0.23,
      0.035,
    );
  }
  textSign(
    parent,
    "Pote & magi",
    3.3,
    0.55,
    -6.2,
    3.6,
    -3.92,
    "#ebd4a9",
    "#345748",
    67,
  );
  box(parent, 1.05, 2, 0.8, "#b6a48b", -8.8, 5.5, -6.6, 0.08);
  for (let i = 0; i < 4; i++)
    box(parent, 1.12, 0.09, 0.86, "#907c69", -8.8, 4.7 + i * 0.45, -6.6, 0.01);
  box(parent, 2.1, 1, 1, "#537968", -3.5, 0.8, -2.7);
  box(parent, 2.3, 0.12, 1.15, "#d3b38a", -3.5, 1.36, -2.7);
  for (let i = 0; i < 3; i++) {
    box(
      parent,
      0.75,
      0.6,
      0.72,
      "#b59161",
      -7.5 - i * 0.45,
      0.55 + i * 0.24,
      -3.5 - i * 0.2,
    );
    box(
      parent,
      0.09,
      0.02,
      0.73,
      "#dfc99e",
      -7.5 - i * 0.45,
      0.86 + i * 0.24,
      -3.5 - i * 0.2,
    );
  }
  box(parent, 1.45, 0.1, 1.45, "#675d50", -5, 0.31, -1.4);
  for (let i = 0; i < 5; i++)
    box(parent, 1.3, 0.025, 0.04, "#b7a176", -5, 0.375, -1.95 + i * 0.25);
  const ring = mesh(
    parent,
    new THREE.TorusGeometry(0.13, 0.035, 6, 16),
    "#e2bf73",
    -4.5,
    0.4,
    -1.4,
  );
  ring.rotation.x = Math.PI / 2;
  for (const [x, z] of [
    [-10.2, -0.25],
    [-2.2, -0.25],
  ]) {
    box(parent, 0.32, 0.5, 0.32, "#c69c58", x, 2.4, z);
    glow(parent, x, 2.4, z, "#ffc980", 1);
  }
  const wire = new THREE.MeshStandardMaterial({ color: "#69593e" });
  curve(
    parent,
    [
      [-10.2, 2.9, -0.15],
      [-6.3, 2.3, -0.15],
      [-2.2, 2.9, -0.15],
    ],
    0.012,
    wire,
  );
  for (let i = 0; i < 10; i++) {
    let x = -10 + i * 0.85,
      y = 2.3 + Math.pow((x + 6.2) / 4, 2) * 0.55;
    ball(parent, 0.07, "#ffdea4", x, y, -0.15);
    glow(parent, x, y, -0.15, "#ffd392", 0.45);
  }
  // Pet stations are physical objects in the world, not a task list.
  const bunny = group(parent, -7.7, 0.28, 0.25);
  ball(bunny, 0.32, "#f2e4cf", 0, 0.32, 0, [1, 1, 1.35]);
  ball(bunny, 0.24, "#fcf2db", 0, 0.64, 0.2);
  for (const x of [-0.1, 0.1]) {
    ball(bunny, 0.09, "#f9ecd5", x, 0.96, 0.16, [1, 2.9, 0.8]);
    ball(bunny, 0.04, "#dda6a1", x, 1, 0.22, [1, 2.9, 0.4]);
    ball(bunny, 0.03, "#3c3e30", x, 0.66, 0.42);
  }
  ball(bunny, 0.04, "#cd9791", 0, 0.57, 0.45);
  for (const [x, z, c] of [
    [-7, 0.6, "#ac7657"],
    [-3.2, 0.5, "#79a8ab"],
  ]) {
    cylinder(parent, 0.32, 0.16, c, x, 0.35, z, 0.4);
    cylinder(
      parent,
      0.31,
      0.025,
      c === "#79a8ab" ? "#9cc9ce" : "#a78954",
      x,
      0.44,
      z,
    );
  }
  const cat = group(parent, -2.7, 0.29, -0.15);
  ball(cat, 0.31, "#cf9b6b", 0, 0.3, 0, [1, 1, 1.2]);
  ball(cat, 0.24, "#dfaf7d", 0, 0.63, 0.17);
  for (const x of [-0.16, 0.16]) {
    cone(cat, 0.1, 0.24, "#cf9b6b", x, 0.88, 0.14);
    ball(cat, 0.03, "#4a6246", x * 0.6, 0.66, 0.38);
  }
  curve(
    cat,
    [
      [0.2, 0.25, -0.2],
      [0.55, 0.4, -0.4],
      [0.6, 0.7, -0.25],
    ],
    0.07,
    new THREE.MeshStandardMaterial({ color: "#cf9b6b" }),
    10,
  );
  return { bunny, awningMaterials };
}
function ambientDetails(parent, rockMat) {
  for (let i = 0; i < 38; i++) {
    const x = (random() - 0.5) * 32,
      z = (random() - 0.5) * 30;
    if ((x < -1 && z < 2 && x > -11 && z > -9) || pathDistance(x, z) < 1.8)
      continue;
    const s = 0.3 + random() * 0.9;
    const r = put(
      parent,
      new THREE.IcosahedronGeometry(1, 1),
      rockMat,
      x,
      terrainHeight(x, z) + s * 0.2,
      z,
    );
    r.scale.set(s, s * 0.65, s * 0.85);
    r.rotation.set(random(), random() * 3, random() * 0.3);
    if (i % 3 === 0) fern(parent, x + 0.6, z, 0.9);
  }
  for (let i = 0; i < 24; i++) {
    const x = (random() - 0.5) * 27,
      z = (random() - 0.5) * 24;
    if ((x < -1 && z < 2) || pathDistance(x, z) < 1.5 || (x > 7 && z < -4))
      continue;
    for (let j = 0; j < 8; j++)
      flower(
        parent,
        x + random() * 1.6,
        z + random() * 1.6,
        ["#ac96d3", "#e9c2a8", "#d6d9a1", "#c78cac"][i % 4],
        0.75 + random() * 0.65,
      );
  }
  for (const [x, z] of [
    [3, -6],
    [5, -8],
    [6.5, -7],
    [-12, 5],
    [10, 8],
  ]) {
    for (let i = 0; i < 4; i++) {
      const px = x + random(),
        pz = z + random(),
        h = 0.25 + random() * 0.3;
      cylinder(parent, 0.05, h, "#d7c7b1", px, 0.12 + h * 0.5, pz);
      ball(parent, 0.2, "#9b93c4", px, h + 0.12, pz, [1, 0.55, 1]);
      if (z < 0) glow(parent, px, h + 0.2, pz, "#b5a7ff", 0.7);
    }
  }
  for (const x of [-11, 12])
    for (let i = 0; i < 7; i++) {
      const z = 3 + i * 1.15;
      box(parent, 0.16, 0.9, 0.16, "#967c58", x, 0.55, z);
      if (i < 6) box(parent, 0.09, 0.12, 1.25, "#ac9168", x, 0.7, z + 0.55);
    }
  const pond = new THREE.Shape();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2,
      x = 9.4 + Math.cos(a) * (2.6 + Math.sin(a * 3) * 0.2),
      z = -6.5 + Math.sin(a) * 1.9;
    if (i === 0) pond.moveTo(x, -z);
    else pond.lineTo(x, -z);
  }
  const waterMat = new THREE.MeshStandardMaterial({
    color: "#4c9493",
    metalness: 0.35,
    roughness: 0.18,
    transparent: true,
    opacity: 0.88,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock;
    shader.fragmentShader = "uniform float uTime;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\nnormal.x += sin(vViewPosition.x*7.0+uTime)*.035; normal.y += cos(vViewPosition.y*8.0+uTime*.8)*.04;",
    );
  };
  const water = put(
    parent,
    new THREE.ShapeGeometry(pond, 32),
    waterMat,
    0,
    0.15,
    0,
  );
  water.rotation.x = -Math.PI / 2;
  water.castShadow = false;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.28;
    const r = put(
      parent,
      new THREE.IcosahedronGeometry(0.35, 1),
      rockMat,
      9.4 + Math.cos(a) * 2.65,
      0.24,
      -6.5 + Math.sin(a) * 1.95,
    );
    r.scale.set(1.4, 0.65, 1.1);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const lily = cylinder(
      parent,
      0.25,
      0.02,
      "#5e8a56",
      9.4 + Math.cos(a) * 1.5,
      0.18,
      -6.5 + Math.sin(a),
    );
    flower(parent, lily.position.x, lily.position.z, "#e0adbc", 0.7);
  }
  const bench = group(parent, 5, 0.16, 6.6);
  for (const x of [-0.8, 0.8])
    box(bench, 0.15, 0.65, 0.6, "#647253", x, 0.3, 0);
  for (let z = -0.3; z <= 0.3; z += 0.2)
    box(bench, 2.1, 0.1, 0.16, "#bc9867", 0, 0.68, z);
  box(bench, 2.1, 0.4, 0.1, "#bc9867", 0, 1.02, -0.35);
  const motes = new Float32Array(95 * 3);
  for (let i = 0; i < 95; i++) {
    motes[i * 3] = (random() - 0.5) * 29;
    motes[i * 3 + 1] = 0.5 + random() * 4;
    motes[i * 3 + 2] = (random() - 0.5) * 24;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(motes, 3));
  const fireflies = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      color: "#ffe5a0",
      size: 0.045,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  parent.add(fireflies);
  return { fireflies, water };
}
function forestLandmarks(parent, rock, waterMaterial) {
  const waters = [],
    root = parent,
    sections = [];
  function section() {
    parent = group(root);
    sections.push(parent);
  }
  for (const pond of PONDS.slice(1)) {
    section();
    const shape = new THREE.Shape();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2,
        r = 1 + Math.sin(a * 5) * 0.025;
      const x = pond.x + Math.cos(a) * pond.rx * r,
        z = pond.z + Math.sin(a) * pond.rz * r;
      if (!i) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    }
    const water = put(
      parent,
      new THREE.ShapeGeometry(shape),
      waterMaterial,
      0,
      waterHeight(pond),
      0,
    );
    water.rotation.x = -Math.PI / 2;
    water.castShadow = false;
    waters.push(water);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2,
        x = pond.x + Math.cos(a) * pond.rx * 1.07,
        z = pond.z + Math.sin(a) * pond.rz * 1.07;
      const stone = put(
        parent,
        new THREE.IcosahedronGeometry(0.48, 1),
        rock,
        x,
        terrainHeight(x, z) + 0.12,
        z,
      );
      stone.scale.set(1.3 + random(), 0.6 + random() * 0.4, 1.1);
      stone.rotation.y = a;
      if (i % 2 === 0)
        for (let j = 0; j < 3; j++) {
          const h = 0.55 + random() * 0.65,
            px = x + random() * 0.45,
            pz = z + random() * 0.45,
            y = terrainHeight(px, pz);
          cylinder(parent, 0.025, h, "#7b9257", px, y + h * 0.5, pz);
          cylinder(parent, 0.065, 0.26, "#826444", px, y + h, pz);
        }
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        x = pond.x + Math.cos(a) * pond.rx * 0.65,
        z = pond.z + Math.sin(a) * pond.rz * 0.6;
      cylinder(parent, 0.32, 0.025, "#629365", x, waterHeight(pond) + 0.035, z);
      ball(
        parent,
        0.12,
        "#e4b7c8",
        x,
        waterHeight(pond) + 0.11,
        z,
        [1, 0.65, 1],
      );
    }
  }
  section();
  // A small wooden dock overlooks the western lake.
  const dock = group(parent, -29, waterHeight(PONDS[1]) + 0.19, 36);
  for (let i = 0; i < 11; i++)
    box(dock, 2.4, 0.12, 0.33, "#ae8b63", 0, 0, -i * 0.34, 0.035);
  for (const x of [-1.12, 1.12])
    for (const z of [0.2, -3.6]) {
      cylinder(dock, 0.1, 1.4, "#755c40", x, -0.15, z);
      ball(dock, 0.14, "#dbc89b", x, 0.58, z);
    }
  section();
  // The moon garden: worn stone arches, soft purple mushrooms, and fireflies.
  const ruin = group(parent, 47, terrainHeight(47, -43), -43);
  for (const side of [-1, 1])
    for (let row = 0; row < 5; row++) {
      const stone = box(
        ruin,
        0.9,
        0.67,
        1.1,
        "#93a38c",
        side * 2.2,
        row * 0.65 + 0.3,
        0,
        0.16,
      );
      stone.rotation.y = (random() - 0.5) * 0.1;
    }
  const arch = put(
    ruin,
    new THREE.TorusGeometry(2.2, 0.43, 7, 18, Math.PI),
    rock,
    0,
    3.05,
    0,
  );
  arch.castShadow = true;
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      x = 47 + Math.cos(a) * (3 + random() * 3),
      z = -39 + Math.sin(a) * (3 + random() * 3),
      y = terrainHeight(x, z),
      h = 0.4 + random() * 0.6;
    cylinder(parent, 0.07, h, "#d7c7b1", x, y + h * 0.5, z);
    ball(parent, 0.35, "#9b93c4", x, y + h, z, [1, 0.55, 1]);
    glow(parent, x, y + h + 0.12, z, "#b5a7ff", 1.1);
  }
  // Flower meadow and picnic glade, with simple visual landmarks.
  for (const [x, z] of [
    [54, 33],
    [23, -10],
  ]) {
    section();
    const table = group(parent, x, terrainHeight(x, z), z);
    for (const side of [-1, 1]) {
      box(table, 0.18, 1, 0.65, "#795d43", side * 0.85, 0.5, 0);
      box(table, 2.8, 0.12, 0.46, "#b9946b", 0, 0.55, side * 0.95);
    }
    for (let i = -2; i <= 2; i++)
      box(table, 2.8, 0.12, 0.22, "#c8a576", 0, 1.05, i * 0.23);
    box(table, 0.55, 0.42, 0.4, "#b27754", 0.55, 1.3, 0);
    ball(table, 0.12, "#d99b86", -0.2, 1.24, 0.15);
  }
  section();
  for (let i = 0; i < 85; i++) {
    const a = random() * 6.28,
      r = 3 + random() * 6,
      x = 54 + Math.cos(a) * r,
      z = 29 + Math.sin(a) * r;
    if (pathDistance(x, z) > 0.3)
      flower(
        parent,
        x,
        z,
        ["#f2d89a", "#e9c2a8", "#ac96d3"][i % 3],
        0.8 + random() * 0.6,
      );
  }
  section();
  const lookout = group(parent, -34, terrainHeight(-34, -40), -40);
  for (let i = -3; i <= 3; i++)
    box(lookout, 5, 0.15, 0.55, "#ac8c68", 0, 0.2, i * 0.55);
  for (const x of [-2.35, 2.35]) {
    for (const z of [-1.7, 1.7])
      cylinder(lookout, 0.13, 1.4, "#7e694c", x, 0.8, z);
    box(lookout, 0.12, 0.15, 3.5, "#c1a17a", x, 1.4, 0);
  }
  const telescope = cylinder(lookout, 0.16, 1.15, "#a7b3a5", 0, 1.5, -0.4);
  telescope.rotation.x = -0.8;
  for (const x of [-0.35, 0.35]) {
    const leg = cylinder(lookout, 0.045, 1.1, "#76654e", x, 0.76, -0.15);
    leg.rotation.z = x * 0.7;
  }
  section();
  // Distant hills close the horizon beyond the playable forest.
  const hillMaterial = mat("#688d7b");
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2,
      x = 8 + Math.cos(a) * 125,
      z = Math.sin(a) * 115;
    const hill = put(
      parent,
      new THREE.IcosahedronGeometry(1, 2),
      hillMaterial,
      x,
      -5,
      z,
    );
    hill.scale.set(24 + random() * 16, 15 + random() * 20, 22 + random() * 12);
    hill.castShadow = false;
  }
  for (const area of sections) batchScenery(area, new Set(waters));
  return { waters, root };
}

function cellar(parent) {
  box(parent, 18, 0.3, 15, "#8b8178", 0, -0.08, 0);
  box(parent, 18, 4, 0.3, "#827c87", 0, 2, -7.2);
  box(parent, 0.3, 4, 15, "#776f7b", -8.8, 2, 0);
  for (let x = -8; x < 9; x += 1.2)
    for (let z = -6; z < 7; z += 1.2)
      box(
        parent,
        1.16,
        0.04,
        1.16,
        Math.floor(x + z) % 2 ? "#948b80" : "#9d9688",
        x,
        0.1,
        z,
        0.05,
      );
  for (let x = -5.4; x <= 5.4; x += 0.65)
    cylinder(parent, 0.045, 2.8, "#566b6b", x, 1.6, 0);
  for (const x of [-5.5, 5.5])
    for (let z = -6; z <= 0; z += 0.65)
      cylinder(parent, 0.045, 2.8, "#566b6b", x, 1.6, z);
  for (const y of [0.25, 3]) box(parent, 11.3, 0.12, 0.12, "#566b6b", 0, y, 0);
  for (const x of [-6.5, 6.5]) {
    glow(parent, x, 2.3, -5.5, "#f6c58d", 2.4);
    const light = new THREE.PointLight("#ffd29c", 7, 9, 2);
    light.position.set(x, 2.5, -5);
    parent.add(light);
  }
  for (let i = 0; i < 5; i++) {
    cylinder(
      parent,
      0.75,
      0.08,
      ["#c7a1bb", "#9cae7c", "#9985b3", "#c6ab70", "#83afb4"][i],
      -4.4 + i * 2.2,
      0.18,
      -3,
    );
  }
  for (let i = 0; i < 5; i++)
    box(
      parent,
      1.8,
      0.25 + i * 0.3,
      0.65,
      "#8b775e",
      6.8,
      (0.25 + i * 0.3) / 2,
      5.8 - i * 0.65,
    );
  const lock = box(parent, 0.4, 0.5, 0.18, "#e5c779", 0, 1.5, 0.12, 0.09);
  const caged = MONSTERS.map((def, i) => {
    const m = makeMonster(def);
    m.position.set(-4.4 + i * 2.2, 0.25, -3);
    m.visible = false;
    parent.add(m);
    return { def, mesh: m };
  });
  return { lock, caged };
}
export function buildWorld(scene) {
  seed = 7463;
  const outside = group(scene),
    basement = group(scene);
  basement.visible = false;
  const earth = materialMaps("grass", "#abc68c", 55),
    bark = materialMaps("bark", "#9e8976", 1),
    rock = materialMaps("rock", "#aeb7a2", 1);
  const terrain = new THREE.PlaneGeometry(240, 220, 192, 176);
  terrain.rotateX(-Math.PI / 2);
  const p = terrain.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, terrainHeight(p.getX(i), p.getZ(i)));
  terrain.computeVertexNormals();
  const terrainMesh = put(outside, terrain, earth, 0, 0, 0);
  terrainMesh.castShadow = false;
  const trail = materialMaps("ground", "#d8bc8e", 1);
  for (const path of PATHS) {
    const positions = [],
      uvs = [],
      indices = [];
    for (let i = 0; i < path.points.length; i++) {
      const [x, z] = path.points[i],
        a = path.points[Math.max(0, i - 1)],
        b = path.points[Math.min(path.points.length - 1, i + 1)];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz),
        w = path.width * (1 + Math.sin(i * 0.8) * 0.04);
      for (const side of [-1, 1]) {
        const px = x - (dz / length) * w * side,
          pz = z + (dx / length) * w * side;
        positions.push(px, terrainHeight(px, pz) + 0.035, pz);
        uvs.push((side + 1) * 0.5, i * 0.33);
      }
      if (i < path.points.length - 1) {
        const j = i * 2;
        indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const m = put(outside, g, trail, 0, 0, 0);
    m.material.side = THREE.DoubleSide;
    m.castShadow = false;
  }
  const forest = buildForest(outside, { bark, clock, highQuality });
  const { bunny, awningMaterials } = cottage(outside);
  const ambient = ambientDetails(outside, rock);
  const landmarks = forestLandmarks(
    group(outside),
    rock,
    ambient.water.material,
  );
  const taskMarkers = TASKS.map((task) => {
    const g = group(outside, task.x, 1.3, task.z);
    const jewel = mesh(g, new THREE.OctahedronGeometry(0.085), "#e9d39a");
    g.visible = false;
    return { task, mesh: g, jewel };
  });
  const monsters = MONSTERS.map((def) => {
    const m = makeMonster(def);
    m.position.set(def.x, terrainHeight(def.x, def.z) + 0.08, def.z);
    outside.add(m);
    return { def, mesh: m };
  });
  const drone = group(outside, 8, 4.2, 1),
    rotors = [];
  ball(drone, 0.36, "#eee4c9", 0, 0, 0, [1.4, 0.6, 0.85]);
  box(drone, 0.34, 0.15, 0.08, "#344e4f", 0, -0.06, 0.31);
  ball(drone, 0.055, "#e8a486", 0, -0.06, 0.37);
  for (const x of [-0.65, 0.65])
    for (const z of [-0.4, 0.4]) {
      const arm = box(drone, 0.65, 0.05, 0.06, "#68867b", x * 0.5, 0, z * 0.5);
      arm.rotation.y = -Math.atan2(z, x);
      const rotor = box(drone, 0.7, 0.025, 0.07, "#728e7f", x, 0.1, z);
      rotors.push(rotor);
    }
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 3.8, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: "#fbe8ab",
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.y = -2;
  drone.add(beam);
  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 2.53, 48),
    new THREE.MeshBasicMaterial({
      color: "#d9c580",
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  scanRing.rotation.x = -Math.PI / 2;
  outside.add(scanRing);
  const room = cellar(basement);
  batchScenery(
    outside,
    new Set([
      forest.root,
      terrainMesh,
      landmarks.root,
      ambient.fireflies,
      ambient.water,
      bunny,
      drone,
      scanRing,
      ...monsters.map((m) => m.mesh),
      ...taskMarkers.map((t) => t.mesh),
    ]),
  );
  batchScenery(
    basement,
    new Set([room.lock, ...room.caged.map((m) => m.mesh)]),
  );
  return {
    outside,
    basement,
    terrainMesh,
    forest,
    ...room,
    monsters,
    taskMarkers,
    drone,
    rotors,
    beam,
    scanRing,
    fireflies: ambient.fireflies,
    ripples: [],
    bunny,
    ready: Promise.all([...pending, forest.ready]),
    update(t, hero, camera, focus) {
      clock.value = t;
      if (hero && outside.visible) forest.update(hero, camera, focus);
      bunny.rotation.y = Math.sin(t * 0.6) * 0.12;
      const inside =
        hero && hero.x > -10.6 && hero.x < -1.6 && hero.z < -0.9 && hero.z > -4;
      for (const m of awningMaterials)
        m.opacity = THREE.MathUtils.lerp(m.opacity, inside ? 0.18 : 1, 0.16);
    },
  };
}
export function setupScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = !!(
    info &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    )
  );
  highQuality =
    !software ||
    (import.meta.env.DEV &&
      new URLSearchParams(location.search).has("fullQuality"));
  configureModels(!highQuality);
  renderer.setPixelRatio(highQuality ? Math.min(devicePixelRatio, 1.5) : 0.7);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#a9c5be");
  scene.fog = new THREE.FogExp2("#a9c5be", 0.012);
  if (highQuality) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.08);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.2;
    pmrem.dispose();
  }
  const ambient = new THREE.HemisphereLight("#cfdfd8", "#475741", 1.25);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight("#ffe3b1", 3.5);
  sun.position.set(-14, 28, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(highQuality ? 2048 : 512, highQuality ? 2048 : 512);
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    top: 34,
    bottom: -34,
    near: 1,
    far: 100,
  });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#b7cbdc", 0.65);
  fill.position.set(12, 6, -14);
  scene.add(fill);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 240);
  camera.position.set(13, 9, 18);
  camera.lookAt(-4, 1, -2);
  const composer = new EffectComposer(renderer);
  if (highQuality && !software) {
    composer.renderTarget1.samples = 4;
    composer.renderTarget2.samples = 4;
  }
  composer.addPass(new RenderPass(scene, camera));
  if (highQuality) {
    const ao = new SSAOPass(scene, camera, 512, 512, 12);
    ao.kernelRadius = 0.75;
    ao.minDistance = 0.001;
    ao.maxDistance = 0.08;
    const size = ao.setSize.bind(ao);
    ao.setSize = (w, h) => size(Math.ceil(w * 0.5), Math.ceil(h * 0.5));
    const renderAO = ao.render.bind(ao);
    ao.render = (...args) => {
      const hidden = [];
      scene.traverse((o) => {
        if (
          o.visible &&
          (o.isInstancedMesh ||
            o.isSprite ||
            o.isPoints ||
            (o.material?.transparent && o.material.opacity < 1))
        ) {
          hidden.push(o);
          o.visible = false;
        }
      });
      renderAO(...args);
      hidden.forEach((o) => {
        o.visible = true;
      });
    };
    composer.addPass(ao);
    composer.addPass(
      new UnrealBloomPass(new THREE.Vector2(800, 600), 0.16, 0.65, 1.05),
    );
  }
  composer.addPass(new OutputPass());
  return {
    renderer,
    scene,
    camera,
    sun,
    ambient,
    fill,
    composer,
    software,
    highQuality,
  };
}
