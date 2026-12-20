import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const materials = new Map();
const geometries = new Map();
let shadowMaterial;
function softShadowMaterial() {
  if (shadowMaterial) return shadowMaterial;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, "#1c322a99");
  gradient.addColorStop(0.4, "#1c322a66");
  gradient.addColorStop(1, "#1c322a00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return (shadowMaterial = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  }));
}
let softwareRendering = false;
export function configureModels(software) {
  softwareRendering = software;
}
export function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!materials.has(key))
    materials.set(
      key,
      softwareRendering
        ? new THREE.MeshPhongMaterial({
            color,
            shininess: 22,
            specular: "#273329",
            ...extra,
          })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.68, ...extra }),
    );
  return materials.get(key);
}
export function geo(key, make) {
  if (!geometries.has(key)) geometries.set(key, make());
  return geometries.get(key);
}
export function mesh(parent, geometry, color, x = 0, y = 0, z = 0, extra = {}) {
  const m = new THREE.Mesh(geometry, mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function box(
  parent,
  w,
  h,
  d,
  color,
  x = 0,
  y = 0,
  z = 0,
  radius = 0.08,
) {
  return mesh(
    parent,
    geo(`box${w},${h},${d},${radius}`, () =>
      radius
        ? new RoundedBoxGeometry(
            w,
            h,
            d,
            3,
            Math.min(radius, w / 3, h / 3, d / 3),
          )
        : new THREE.BoxGeometry(w, h, d),
    ),
    color,
    x,
    y,
    z,
  );
}
export function ball(
  parent,
  radius,
  color,
  x = 0,
  y = 0,
  z = 0,
  scale = [1, 1, 1],
) {
  const m = mesh(
    parent,
    geo(
      `ball${radius}`,
      () =>
        new THREE.SphereGeometry(
          radius,
          radius > 0.32 ? 24 : radius > 0.12 ? 14 : 9,
          radius > 0.32 ? 16 : radius > 0.12 ? 10 : 6,
        ),
    ),
    color,
    x,
    y,
    z,
  );
  m.scale.set(...scale);
  return m;
}
export function cone(parent, r, h, color, x, y, z) {
  return mesh(
    parent,
    geo(`cone${r},${h}`, () => new THREE.ConeGeometry(r, h, 7)),
    color,
    x,
    y,
    z,
  );
}
export function cylinder(parent, r, h, color, x, y, z, rt = r) {
  return mesh(
    parent,
    geo(`cyl${r},${h},${rt}`, () => new THREE.CylinderGeometry(rt, r, h, 16)),
    color,
    x,
    y,
    z,
  );
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function textSign(
  parent,
  text,
  w,
  h,
  x,
  y,
  z,
  bg = "#fff4da",
  fg = "#325748",
  fontSize = 64,
) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 192;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 384, 102, 720);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function shadow(parent, r = 0.5) {
  const s = new THREE.Mesh(
    geo("shadow", () => new THREE.PlaneGeometry(2, 2)),
    softShadowMaterial(),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.025;
  s.scale.setScalar(r);
  parent.add(s);
}

// Merge stationary scenery by material, keeping animated characters independent.
// This allows a richly planted world without hundreds of extra draw calls.
export function batchScenery(root, animated) {
  root.updateMatrixWorld(true);
  const inverseRoot = root.matrixWorld.clone().invert();
  const batches = new Map();
  function collect(node) {
    if (
      animated.has(node) ||
      node.isInstancedMesh ||
      node.isPoints ||
      node.isSprite
    )
      return;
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
    const copies = objects.map((obj) => {
      const g = obj.geometry.index
        ? obj.geometry.toNonIndexed()
        : obj.geometry.clone();
      g.applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(inverseRoot, obj.matrixWorld),
      );
      return g;
    });
    const geometry = mergeGeometries(copies, false);
    copies.forEach((g) => g.dispose());
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, objects[0].material);
    combined.castShadow = objects[0].castShadow;
    combined.receiveShadow = objects[0].receiveShadow;
    objects.forEach((obj) => obj.removeFromParent());
    root.add(combined);
  }
}

export function glow(parent, x, y, z, color, size = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d"),
    gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.1, color);
  gradient.addColorStop(1, "transparent");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}
export function makeHero(hero) {
  const root = new THREE.Group();
  const body = group(root);
  const legs = [
    box(body, 0.23, 0.4, 0.28, "#48565a", -0.18, 0.3),
    box(body, 0.23, 0.4, 0.28, "#48565a", 0.18, 0.3),
  ];
  for (const x of [-0.18, 0.18])
    box(body, 0.27, 0.16, 0.4, "#fff3da", x, 0.12, 0.07);
  ball(body, 0.46, hero.outfit, 0, 0.86, 0, [0.87, 1, 0.65]);
  box(body, 0.44, 0.35, 0.04, "#f4e3ba", 0, 0.72, 0.24, 0.04);
  ball(body, 0.09, "#eab95f", 0, 0.95, 0.24);
  const arms = [];
  for (const x of [-0.47, 0.47]) {
    const arm = group(body, x, 1.03, 0);
    ball(arm, 0.15, hero.outfit, 0, -0.17, 0, [1, 1.8, 1]);
    ball(arm, 0.135, hero.skin, 0, -0.4, 0);
    arms.push(arm);
  }
  ball(body, 0.43, hero.skin, 0, 1.51, 0, [1, 1.06, 0.94]);
  for (const x of [-0.42, 0.42]) ball(body, 0.09, hero.skin, x, 1.5, 0);
  ball(body, 0.445, hero.hair, 0, 1.65, -0.085, [1.01, 0.8, 0.92]);
  for (const x of [-0.22, 0.04, 0.23])
    ball(body, 0.17, hero.hair, x, 1.79, 0.27, [1.05, 0.65, 0.7]);
  if (hero.style === "buns")
    for (const x of [-0.41, 0.41]) {
      ball(body, 0.22, hero.hair, x, 1.83, -0.02);
      ball(body, 0.08, hero.outfit, x, 1.99, 0.03);
    }
  if (hero.style === "long") {
    ball(body, 0.38, hero.hair, 0, 1.35, -0.23, [1.08, 1.25, 0.62]);
    for (let i = 0; i < 7; i++) {
      const x = -0.31 + i * 0.105;
      const strand = ball(
        body,
        0.12,
        hero.hair,
        x,
        1.25,
        -0.28,
        [0.8, 2.1, 0.7],
      );
      strand.rotation.z = -x * 0.4;
    }
  }
  for (const x of [-0.15, 0.15]) {
    ball(body, 0.089, "#fff8e9", x, 1.52, 0.365, [1, 1.18, 0.6]);
    ball(body, 0.058, "#546e59", x, 1.51, 0.414, [1, 1.14, 0.4]);
    ball(body, 0.035, "#252f2c", x, 1.51, 0.435, [1, 1.12, 0.5]);
    ball(body, 0.018, "#ffffff", x - 0.019, 1.54, 0.453);
    ball(body, 0.06, "#e9988c", x * 1.5, 1.4, 0.35, [1, 0.48, 0.35]);
  }
  ball(body, 0.065, hero.skin, 0, 1.43, 0.4, [1, 0.85, 0.8]);
  for (let i = 0; i < 9; i++) {
    const strand = ball(
      body,
      0.12,
      hero.hair,
      -0.33 + i * 0.082,
      1.8 + Math.sin(i * 0.65) * 0.06,
      0.22,
      [0.7, 1.5, 0.65],
    );
    strand.rotation.z = 0.4 - Math.sin(i * 0.7) * 0.4;
  }
  const bag = box(body, 0.4, 0.43, 0.2, "#b48958", 0, 0.86, -0.31, 0.1);
  box(body, 0.06, 0.65, 0.06, "#cfb37a", -0.22, 1, -0.12).rotation.z = -0.2;
  box(body, 0.06, 0.65, 0.06, "#cfb37a", 0.22, 1, -0.12).rotation.z = 0.2;
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.073, 0.013, 6, 12, Math.PI),
    mat("#71483c"),
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, 1.42, 0.4);
  body.add(smile);
  const wand = group(arms[1], 0, -0.37, 0.17);
  const stick = cylinder(wand, 0.035, 0.58, "#865c46", 0, 0.1, 0);
  stick.rotation.x = Math.PI / 5;
  ball(wand, 0.12, "#def3a0", 0, 0.35, 0.19);
  batchScenery(body, new Set([...arms, ...legs]));
  arms.forEach((arm) => batchScenery(arm, new Set()));
  root.userData = { body, arms, legs };
  shadow(root, 0.55);
  return root;
}

export function makeMonster(def) {
  const root = new THREE.Group();
  const body = group(root);
  const scary = def.kind === "scary";
  const weird = def.kind === "weird";
  ball(body, scary ? 0.68 : 0.6, def.color, 0, 0.82, 0, [
    1,
    scary ? 1.3 : 1,
    0.9,
  ]);
  for (const x of [-0.3, 0.3])
    ball(body, 0.21, def.color, x, 0.25, 0.12, [1, 0.7, 1.4]);
  if (weird) {
    ball(body, 0.33, "#fffbed", 0, 1.0, 0.43);
    ball(body, 0.16, "#43584d", 0, 1.0, 0.72);
    ball(body, 0.07, "#fffbed", -0.04, 1.07, 0.85);
    const stalk = cylinder(body, 0.04, 0.55, def.color, 0.12, 1.55, 0);
    stalk.rotation.z = -0.3;
    ball(body, 0.16, "#f8db82", 0.2, 1.84, 0);
    for (const x of [-0.55, 0.55])
      ball(body, 0.2, def.color, x, 0.68, 0, [1.8, 0.4, 1]);
  } else {
    for (const x of [-0.26, 0.26]) {
      ball(
        body,
        scary ? 0.17 : 0.23,
        scary ? "#eaff81" : "#fffbed",
        x,
        scary ? 1.05 : 1.08,
        0.49,
        [1, scary ? 0.6 : 1.15, 0.5],
      );
      ball(
        body,
        0.07,
        "#303442",
        x + (scary ? 0 : 0.045),
        1.06,
        0.6,
        [0.65, 1.25, 0.5],
      );
      const horn = cone(
        body,
        0.15,
        scary ? 0.85 : 0.43,
        scary ? "#bcb1cf" : "#f9df92",
        x * 1.7,
        scary ? 1.8 : 1.49,
        -0.02,
      );
      horn.rotation.z = x > 0 ? -0.5 : 0.5;
    }
    if (scary) {
      box(body, 0.52, 0.23, 0.07, "#262337", 0, 0.76, 0.58, 0.07);
      for (const x of [-0.17, 0.17]) {
        const fang = cone(body, 0.06, 0.2, "#fff9dc", x, 0.75, 0.63);
        fang.rotation.z = Math.PI;
      }
      for (const sign of [-1, 1]) {
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(sign * 0.9, 0.5);
        shape.lineTo(sign * 0.75, -0.35);
        shape.lineTo(sign * 0.43, -0.13);
        shape.lineTo(0, -0.35);
        const wing = new THREE.Mesh(
          new THREE.ShapeGeometry(shape),
          mat("#6e518e", { side: THREE.DoubleSide }),
        );
        wing.position.set(sign * 0.45, 1.1, -0.2);
        body.add(wing);
      }
      const brows = [-1, 1].map((s) => {
        const b = box(body, 0.4, 0.09, 0.08, "#342944", s * 0.27, 1.2, 0.56);
        b.rotation.z = s * 0.3;
        return b;
      });
      body.userData.brows = brows;
    } else {
      ball(body, 0.19, "#73554b", 0, 0.76, 0.53, [1, 0.65, 0.4]);
      box(body, 0.13, 0.16, 0.05, "#fffbed", -0.04, 0.81, 0.61, 0.02);
      ball(body, 0.1, "#e8959e", 0.08, 0.68, 0.61, [1, 1.4, 0.3]);
    }
  }
  batchScenery(body, new Set());
  root.userData = { body, def };
  shadow(root, 0.6);
  return root;
}
