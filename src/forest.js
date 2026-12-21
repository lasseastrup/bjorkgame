import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  TREES,
  WORLD,
  seededRandom,
  terrainHeight,
  plantable,
  clearingDistance,
  pathDistance,
} from "./geography.js";

// A small set of reusable tree crowns and spatial batches keeps the forest lush
// without submitting every tree, fern, and grass blade on the entire map.
const tileSize = 16;
const dummy = new THREE.Object3D();
const tint = new THREE.Color();
function leafTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const rng = seededRandom(42);
  for (let i = 0; i < 13; i++) {
    const x = 25 + rng() * 78,
      y = 16 + rng() * 96;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * 6.28);
    const gradient = ctx.createLinearGradient(-14, -21, 14, 21);
    gradient.addColorStop(0, "#e1eba5");
    gradient.addColorStop(0.45, "#a3bf70");
    gradient.addColorStop(1, "#4f783d");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 + rng() * 6, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e9edb270";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(0, 19);
    ctx.stroke();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function crownTexture(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d"),
    rng = seededRandom(kind === "pine" ? 873 : 723);
  // Far crowns use two cutout cards instead of hundreds of overlapping leaves.
  for (let i = 0; i < 2400; i++) {
    const y = 20 + rng() * 216,
      a = rng() * Math.PI * 2;
    const width =
      kind === "pine"
        ? (y / 256) * 112
        : Math.sqrt(Math.max(0, 1 - Math.pow((y - 130) / 113, 2))) * 106;
    const x = 128 + (rng() * 2 - 1) * width * (0.9 + 0.1 * Math.sin(y * 0.08));
    const light = 29 + (1 - y / 256) * 20 + rng() * 13;
    ctx.fillStyle = `hsl(${kind === "pine" ? 105 : 90} 30% ${light}%)`;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + rng() * 6, 3 + rng() * 5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function crownGeometry(kind) {
  const width = kind === "pine" ? 6.8 : kind === "birch" ? 5.4 : 7.2,
    height = kind === "pine" ? 7.4 : 4.9,
    y = kind === "birch" ? 7.7 : 6.5;
  const a = new THREE.PlaneGeometry(width, height).translate(0, y, 0),
    b = a.clone().rotateY(Math.PI / 2);
  const geometry = colored(mergeGeometries([a, b]), new THREE.Color("white"));
  a.dispose();
  b.dispose();
  return geometry;
}
const treeCutaway = `
  vec3 treeBase=(modelMatrix*instanceMatrix[3]).xyz;
  vec3 treeCenter=treeBase+vec3(0.0,4.0,0.0);
  vec3 cameraRay=uForestFocus-uForestCamera;
  float treeAlong=dot(treeCenter-uForestCamera,cameraRay)/max(dot(cameraRay,cameraRay),.01);
  float treeGap=distance(treeCenter,uForestCamera+cameraRay*clamp(treeAlong,0.0,1.0));
  bool cutTree=distance(treeBase.xz,uForestCamera.xz)<8.5 || (treeAlong>0.0 && treeAlong<1.0 && treeGap<3.8);
`;
function cutAwayWood(material, view) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uForestCamera = view.camera;
    shader.uniforms.uForestFocus = view.focus;
    shader.vertexShader =
      "uniform vec3 uForestCamera; uniform vec3 uForestFocus; varying float vWoodHidden; varying float vWoodWorldY;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      ${treeCutaway}
      vWoodHidden=cutTree?1.0:0.0;
      if(distance(treeBase.xz,uForestCamera.xz)<8.5)transformed=vec3(0.0);
      #else
      vWoodHidden=0.0;
      #endif`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      #ifdef USE_INSTANCING
      vWoodWorldY=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).y;
      #else
      vWoodWorldY=(modelMatrix*vec4(transformed,1.0)).y;
      #endif`,
    );
    shader.fragmentShader =
      "uniform vec3 uForestFocus; varying float vWoodHidden; varying float vWoodWorldY;\n" +
      shader.fragmentShader;
    // Keep the bottom of an obstructing trunk visible so its collision is clear.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\nif(vWoodHidden>.5 && vWoodWorldY>uForestFocus.y-.3)discard;",
    );
  };
  material.customProgramCacheKey = () => "forest-wood-cutaway";
}
function windMaterial(
  color,
  map,
  clock,
  hero,
  amount,
  canopy = false,
  view = null,
) {
  const material = new THREE.MeshLambertMaterial({
    color,
    map,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uForestTime = clock;
    shader.uniforms.uForestHero = hero;
    if (view) {
      shader.uniforms.uForestCamera = view.camera;
      shader.uniforms.uForestFocus = view.focus;
    }
    shader.vertexShader =
      "uniform vec3 uForestCamera; uniform vec3 uForestFocus; uniform float uForestTime; varying vec3 vForestWorld; varying float vForestDepth;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      transformed.x += sin(uForestTime * 1.15 + instanceMatrix[3].x * .5 + instanceMatrix[3].z * .65 + position.y) * ${amount} * ${canopy ? "1.0" : "min(position.y, 1.0)"};
      ${canopy ? treeCutaway + "\nif(cutTree)transformed=vec3(0.0);" : ""}
      #endif`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      vForestDepth = -mvPosition.z;
      #ifdef USE_INSTANCING
      vForestWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
      vForestWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`,
    );
    shader.fragmentShader =
      "uniform vec3 uForestHero; uniform vec3 uForestCamera; uniform vec3 uForestFocus; varying vec3 vForestWorld; varying float vForestDepth;\n" +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `diffuseColor.a *= smoothstep(1.0, 4.0, vForestDepth);
      ${canopy ? "vec3 viewRay = uForestFocus - uForestCamera; float along = clamp(dot(vForestWorld - uForestCamera, viewRay) / max(dot(viewRay, viewRay), .01), 0.0, 1.05); float gap = distance(vForestWorld, uForestCamera + viewRay * along); diffuseColor.a *= smoothstep(4.0, 6.5, gap) * smoothstep(7.0, 12.0, vForestDepth);" : ""}
      #include <alphatest_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `forest-${amount}-${canopy}`;
  return material;
}
function colored(geometry, color) {
  const values = [];
  for (let i = 0; i < geometry.attributes.position.count; i++)
    values.push(color.r, color.g, color.b);
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}
function treeGeometry(kind, variant, highQuality) {
  const rng = seededRandom(
    920 + variant * 217 + (kind === "pine" ? 23 : kind === "birch" ? 61 : 0),
  );
  const wood = [],
    leaves = [];
  const height = kind === "pine" ? 10 : kind === "birch" ? 8.5 : 7.3;
  const trunk = new THREE.CylinderGeometry(
    0.065,
    kind === "birch" ? 0.22 : 0.32,
    height,
    7,
    3,
  );
  trunk.translate(0, height / 2, 0);
  wood.push(trunk);
  function branch(a, b, radius) {
    const vector = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(
      0.025,
      radius,
      vector.length(),
      5,
    );
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        vector.normalize(),
      ),
    );
    geometry.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
    wood.push(geometry);
  }
  const card = new THREE.PlaneGeometry(1.3, 1.1);
  const count = highQuality
    ? kind === "pine"
      ? 240
      : 280
    : kind === "pine"
      ? 90
      : 120;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    let x, y, z, size;
    if (kind === "pine") {
      y = 3.2 + rng() * 6.7;
      const radius = (10.4 - y) * 0.44 * Math.sqrt(rng());
      x = Math.cos(a) * radius;
      z = Math.sin(a) * radius;
      size = 0.75 + rng() * 0.55;
    } else {
      const v = rng() * 2 - 1,
        radius = Math.cbrt(rng()) * (kind === "birch" ? 2.45 : 3.25);
      x = Math.cos(a) * Math.sqrt(1 - v * v) * radius;
      z = Math.sin(a) * Math.sqrt(1 - v * v) * radius;
      y = height - 0.7 + v * radius * 0.62 + Math.sin(a * 3) * 0.3;
      size = 0.85 + rng() * 0.6;
    }
    if (!highQuality) size *= 1.35;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rng() - 0.5) * 2.2, rng() * 6.28, rng() * 6.28);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    tint.setHSL(
      kind === "pine" ? 0.28 + rng() * 0.04 : 0.2 + rng() * 0.08,
      0.23 + rng() * 0.16,
      0.48 + rng() * 0.24,
    );
    leaves.push(colored(card.clone().applyMatrix4(dummy.matrix), tint));
  }
  for (let i = 0; i < (kind === "pine" ? 12 : 7); i++) {
    const a = i * 2.4;
    const y = kind === "pine" ? 3.3 + i * 0.43 : height * 0.48 + (i % 3) * 0.65;
    const radius = kind === "pine" ? (height - y) * 0.37 : 2.2;
    branch(
      new THREE.Vector3(0, y, 0),
      new THREE.Vector3(
        Math.cos(a) * radius,
        y + (kind === "pine" ? 0.1 : 1.9),
        Math.sin(a) * radius,
      ),
      0.085,
    );
  }
  for (let i = 0; i < 5; i++)
    branch(
      new THREE.Vector3(0, 0.35, 0),
      new THREE.Vector3(
        Math.cos(i * 1.25) * 0.85,
        -0.03,
        Math.sin(i * 1.25) * 0.85,
      ),
      0.12,
    );
  const result = {
    wood: mergeGeometries(wood),
    leaves: mergeGeometries(leaves),
  };
  wood.forEach((g) => g.dispose());
  leaves.forEach((g) => g.dispose());
  card.dispose();
  return result;
}
function grassGeometry() {
  const positions = [],
    colors = [],
    uvs = [];
  for (let blade = 0; blade < 3; blade++) {
    const a = blade * 2.094,
      height = 0.32 + blade * 0.055;
    const points = [
      [-0.045, 0, 0],
      [0.045, 0, 0],
      [-0.022, height * 0.57, 0.025],
      [0.022, height * 0.57, 0.025],
      [0, height, 0.1],
    ];
    for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4]) {
      const [x, y, z] = points[i];
      positions.push(
        x * Math.cos(a) + z * Math.sin(a),
        y,
        z * Math.cos(a) - x * Math.sin(a),
      );
      const v = 0.45 + (y / height) * 0.55;
      colors.push(v * 0.86, v, v * 0.73);
      uvs.push(i % 2, y / height);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
export function buildForest(parent, { bark, clock, highQuality }) {
  const root = new THREE.Group();
  parent.add(root);
  const heroUniform = { value: new THREE.Vector3(-5.4, 0.1, 2.8) };
  const view = {
    camera: { value: new THREE.Vector3(5, 12, 18) },
    focus: { value: new THREE.Vector3(-5.3, 1.8, -2.8) },
  };
  const leafMap = leafTexture();
  const leafMaterial = windMaterial(
    "#b9cd97",
    leafMap,
    clock,
    heroUniform,
    0.08,
    true,
    view,
  );
  cutAwayWood(bark, view);
  const birchMaterial = bark.clone();
  cutAwayWood(birchMaterial, view);
  birchMaterial.color.set("#e5dfc2");
  const chunks = new Map(),
    batches = [];
  const stats = {
    trees: TREES.length,
    ferns: 0,
    flowers: 0,
    rocks: 0,
    stumps: 0,
    grass: 0,
    loadedModels: [],
  };
  function scatter(
    geometry,
    material,
    placements,
    distance,
    castShadow = false,
    colorize = false,
    minDistance = 0,
  ) {
    const groups = new Map();
    for (const p of placements) {
      const key = `${Math.floor(p.x / tileSize)},${Math.floor(p.z / tileSize)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    for (const [key, points] of groups) {
      let chunk = chunks.get(key);
      if (!chunk) {
        const [cx, cz] = key.split(",").map(Number);
        chunk = { x: (cx + 0.5) * tileSize, z: (cz + 0.5) * tileSize };
        chunks.set(key, chunk);
      }
      const mesh = new THREE.InstancedMesh(geometry, material, points.length);
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        dummy.position.set(p.x, terrainHeight(p.x, p.z) + (p.y || 0), p.z);
        dummy.rotation.set(0, p.rotation || 0, 0);
        dummy.scale.setScalar(p.scale ?? 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (colorize)
          mesh.setColorAt(
            i,
            tint.setHSL(0.23 + (i % 5) * 0.013, 0.18, 0.78 + (i % 3) * 0.06),
          );
      }
      mesh.castShadow = castShadow;
      mesh.receiveShadow = highQuality && !geometry.attributes.color;
      mesh.computeBoundingSphere();
      root.add(mesh);
      batches.push({ mesh, chunk, distance, minDistance });
    }
  }
  for (const kind of ["oak", "birch", "pine"]) {
    const geometry = treeGeometry(kind, 0, highQuality);
    const placements = TREES.filter((t) => t.kind === kind),
      detailDistance = highQuality ? 43 : 27;
    scatter(
      geometry.wood,
      kind === "birch" ? birchMaterial : bark,
      placements,
      84,
      true,
    );
    scatter(
      geometry.leaves,
      leafMaterial,
      placements,
      detailDistance,
      true,
      true,
    );
    const farMaterial = windMaterial(
      "#c4d2a7",
      crownTexture(kind),
      clock,
      heroUniform,
      0.07,
      true,
      view,
    );
    scatter(
      crownGeometry(kind),
      farMaterial,
      placements,
      95,
      false,
      true,
      detailDistance,
    );
  }
  const grassMaterial = windMaterial("#8ba65e", null, clock, heroUniform, 0.19);
  const grassGeo = grassGeometry(),
    grassTiles = [],
    grassSize = 12;
  const density = highQuality ? 13 : 5,
    capacity = Math.ceil(grassSize * grassSize * density);
  // Recycle 25 patches as the player walks, rather than allocate the entire map.
  for (let i = 0; i < 25; i++) {
    const mesh = new THREE.InstancedMesh(grassGeo, grassMaterial, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.receiveShadow = highQuality;
    root.add(mesh);
    grassTiles.push({ mesh, key: null });
  }
  function fillGrass(tile, tx, tz) {
    const rng = seededRandom(((tx * 73856093) ^ (tz * 19349663)) >>> 0);
    let count = 0;
    for (let i = 0; i < capacity; i++) {
      const x = (tx + rng()) * grassSize,
        z = (tz + rng()) * grassSize;
      if (!plantable(x, z, -0.15)) continue;
      const clearing = clearingDistance(x, z) < -2;
      dummy.position.set(x, terrainHeight(x, z) - 0.025, z);
      dummy.rotation.set(0, rng() * 6.28, 0);
      dummy.scale.setScalar((0.65 + rng() * 0.9) * (clearing ? 0.75 : 1.15));
      dummy.updateMatrix();
      tile.mesh.setMatrixAt(count, dummy.matrix);
      tile.mesh.setColorAt(
        count++,
        tint.setHSL(
          0.2 + rng() * 0.08,
          0.25 + rng() * 0.2,
          0.47 + rng() * 0.24,
        ),
      );
    }
    tile.mesh.count = count;
    tile.mesh.instanceMatrix.needsUpdate = true;
    if (tile.mesh.instanceColor) tile.mesh.instanceColor.needsUpdate = true;
    tile.mesh.computeBoundingSphere();
    tile.key = `${tx},${tz}`;
  }
  let grassCenter = "",
    visibilityCenter = "";
  function update(hero, camera, focus) {
    if (camera) view.camera.value.copy(camera);
    if (focus) view.focus.value.copy(focus);
    heroUniform.value.copy(hero);
    const cx = Math.floor(hero.x / grassSize),
      cz = Math.floor(hero.z / grassSize),
      key = `${cx},${cz}`;
    if (key !== grassCenter) {
      grassCenter = key;
      const wanted = new Map();
      for (let x = cx - 2; x <= cx + 2; x++)
        for (let z = cz - 2; z <= cz + 2; z++) wanted.set(`${x},${z}`, [x, z]);
      const reusable = grassTiles.filter((t) => !wanted.has(t.key));
      for (const tile of grassTiles) wanted.delete(tile.key);
      let i = 0;
      for (const coords of wanted.values()) fillGrass(reusable[i++], ...coords);
      stats.grass = grassTiles.reduce((n, t) => n + t.mesh.count, 0);
    }
    const visibleKey = `${Math.floor(hero.x / 5)},${Math.floor(hero.z / 5)}`;
    if (visibilityCenter !== visibleKey) {
      visibilityCenter = visibleKey;
      for (const { mesh, chunk, distance, minDistance } of batches) {
        const d = Math.hypot(chunk.x - hero.x, chunk.z - hero.z);
        mesh.visible = d < distance && d >= minDistance;
      }
    }
  }
  const gltfLoader = new GLTFLoader();
  async function loadModel(slug, meshIndex, targetHeight) {
    const gltf = await gltfLoader.loadAsync(
      `${import.meta.env.BASE_URL}models/${slug}/model.gltf`,
    );
    const meshes = [];
    gltf.scene.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
    const source = meshes[meshIndex],
      geometry = source.geometry.clone();
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox,
      center = bounds.getCenter(new THREE.Vector3());
    const scale = targetHeight / (bounds.max.y - bounds.min.y);
    geometry.translate(-center.x, -bounds.min.y, -center.z);
    geometry.scale(scale, scale, scale);
    let material = source.material.clone();
    // Cutout foliage avoids transparent sorting artifacts and costly overdraw.
    if (material.transparent || material.alphaTest) {
      material.transparent = false;
      material.alphaTest = 0.45;
      material.depthWrite = true;
    }
    if (!highQuality)
      material = new THREE.MeshLambertMaterial({
        map: material.map,
        color: material.color,
        side: material.side,
        alphaTest: material.alphaTest,
      });
    material.side = THREE.DoubleSide;
    if (material.map) material.map.anisotropy = 4;
    stats.loadedModels.push(slug);
    return { geometry, material };
  }
  const rng = seededRandom(91722),
    fernPoints = [],
    flowerPoints = [],
    rockPoints = [],
    stumpPoints = [];
  for (let i = 0; i < 13000; i++) {
    const x = WORLD.minX + rng() * (WORLD.maxX - WORLD.minX),
      z = WORLD.minZ + rng() * (WORLD.maxZ - WORLD.minZ);
    if (!plantable(x, z, 0.65)) continue;
    const p = { x, z, scale: 0.65 + rng() * 0.85, rotation: rng() * 6.28 };
    if (i % 233 === 0 && clearingDistance(x, z) > 0) stumpPoints.push(p);
    else if (i % 17 === 0) rockPoints.push(p);
    else if (i % 3 === 0 && clearingDistance(x, z) > -2) fernPoints.push(p);
    else if (pathDistance(x, z) < 3.5 || Math.hypot(x - 54, z - 29) < 10)
      flowerPoints.push(p);
  }
  // Recognizable pockets of real plants and logs at the first clearing too.
  fernPoints.push(
    ...[
      [-10, 4],
      [-8, 5],
      [2, -3],
      [3, -4],
      [6, 5],
      [8, 2],
    ].map(([x, z]) => ({ x, z, scale: 1.2, rotation: rng() * 6.28 })),
  );
  stumpPoints.push({ x: 7, z: 7, scale: 1, rotation: 1 });
  stats.ferns = fernPoints.length;
  stats.flowers = flowerPoints.length;
  stats.rocks = rockPoints.length;
  stats.stumps = stumpPoints.length;
  const ready = Promise.all([
    loadModel("fern_02", 2, 0.72).then((m) =>
      scatter(m.geometry, m.material, fernPoints, highQuality ? 32 : 21),
    ),
    loadModel("periwinkle_plant", 1, 0.52).then((m) =>
      scatter(m.geometry, m.material, flowerPoints, highQuality ? 29 : 21),
    ),
    loadModel("rock_moss_set_01", 2, 0.85).then((m) =>
      scatter(m.geometry, m.material, rockPoints, highQuality ? 38 : 26, true),
    ),
    loadModel("tree_stump_01", 0, 0.75).then((m) =>
      scatter(m.geometry, m.material, stumpPoints, highQuality ? 26 : 20, true),
    ),
  ]).then(() => {
    visibilityCenter = "";
    update(heroUniform.value);
  });
  update(heroUniform.value);
  return { root, ready, update, stats };
}
