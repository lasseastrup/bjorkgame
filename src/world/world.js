// Puts the island together.
import * as THREE from "three";
import { Ground } from "./ground.js";
import { Sky } from "../render/sky.js";
import { Terrain } from "../render/terrain.js";
import { Grass } from "../render/grass.js";
import { Water } from "../render/water.js";
import { CellGrid, Kind, floraMaterial } from "../render/flora.js";
import { G } from "../render/globals.js";
import { Waterfall } from "../render/waterfall.js";
import { scatter } from "./scatter.js";
import { gorge } from "./gorge.js";
import * as plants from "./plants.js";
import { get, insist, stamped } from "../core/load.js";

export async function loadTexture(url, { srgb = false, repeat = false, flipY = true, aniso = 4 } = {}) {
  const t = await insist(() => new THREE.TextureLoader().loadAsync(stamped(url)));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.flipY = flipY;
  t.anisotropy = aniso;
  return t;
}

export class World {
  constructor(engine) {
    this.engine = engine;
    this.scene = new THREE.Group(); // hidden as a whole while we are indoors
    engine.scene.add(this.scene);
  }
  get shown() {
    return this.scene.visible;
  }
  set shown(v) {
    if (this.scene.visible === v) return;
    this.scene.visible = v;
    this.engine.farDirty = true;
  }
  async load(base, progress = () => {}) {
    const tex = (n, o) => loadTexture(`${base}tex/${n}.webp`, o);
    const [island, cloudsA, cloudsB, groundA, groundB, leaves] = await Promise.all([
      get(`${base}world/island.bin`),
      tex("clouds_a"),
      tex("clouds_b"),
      tex("ground_a", { repeat: true, aniso: 8 }),
      tex("ground_b", { repeat: true, aniso: 8 }),
      tex("leaves", { aniso: 8 }),
    ]);
    progress(0.4);
    this.ground = new Ground(island);
    const grown = scatter(this.ground);
    gorge(this.ground, grown);
    this.ground.createTextures();
    this.tex = { cloudsA, cloudsB, groundA, groundB, leaves };
    this.sky = new Sky(this.scene, this.tex);
    this.terrain = new Terrain(this.scene, this.ground, this.tex);
    this.water = new Water(this.scene, this.ground);
    this.fall = new Waterfall(this.scene, this.ground, this.water, this.tex);
    this.grass = new Grass(this.scene, this.ground, this.engine.q.grass);
    progress(0.6);
    this.plant(grown);
    progress(1);
  }
  plant({ items, colliders }) {
    this.colliders = colliders;
    this.items = items;
    const grid = (this.grid = new CellGrid(this.ground));
    const a2c = this.engine.q.msaa > 1;
    const M = {
      tree: floraMaterial(this.tex, { bend: 0.0009, a2c }),
      soft: floraMaterial(this.tex, { bend: 0.012, a2c, pushed: true, sprout: 0.72 }),
      small: floraMaterial(this.tex, { bend: 0.05, a2c, pushed: true, sprout: 0.12 }),
      tall: floraMaterial(this.tex, { bend: 0.012, a2c, pushed: true, sprout: 0.55 }),
      hard: floraMaterial(this.tex, { bend: 0, a2c }),
    };
    this.floraMaterials = M;
    this.kinds = [];
    const add = (name, lods, mat, o = {}) => {
      if (!items[name]?.length) return;
      this.kinds.push(new Kind(this.scene, grid, M[mat], lods, items[name], { name, ...o }));
    };
    const big = { farShadow: true, order: 4 };
    for (let i = 0; i < 2; i++) {
      add(`beech${i}`, plants.broadleaf("beech", i + 1), "tree", big);
      add(`oak${i}`, plants.broadleaf("oak", i + 1), "tree", big);
      add(`birch${i}`, plants.broadleaf("birch", i + 1), "tree", big);
      for (const f of plants.ORCHARD) add(`${f}${i}`, plants.broadleaf(f, i + 1), "tree", big);
      add(`spruce${i}`, plants.spruce(i + 1), "tree", big);
      add(`snowspruce${i}`, plants.spruce(i + 4, { h: 10, wide: 2.5, light: "#7fae86", snow: 0.8 }), "tree", big);
      add(`willow${i}`, plants.willow(i + 1), "tree", big);
      add(`dead${i}`, plants.deadTree(i + 1), "tree", big);
    }
    const mid = { order: 5 };
    add("hazel", plants.bush(1), "soft", mid);
    add("elder", plants.bush(2, { size: 1.15, tall: 1.2, dots: "#fff6e0", dotSize: 0.13, dotCount: 34 }), "soft", mid);
    add("rose", plants.bush(3, { size: 0.95, tall: 0.75, dark: "#3a6a34", light: "#7ea544", dots: "#ef5f9e", dotSize: 0.1, dotCount: 30 }), "soft", mid);
    add("raspberry", plants.bush(5, { size: 0.8, tall: 1.35, dark: "#3c6b34", light: "#83ad4c", dots: "#ec3b68", dotSize: 0.056, dotCount: 65, dotRound: 7, card: 0.5 }), "soft", mid);
    add("heather", plants.bush(4, { size: 0.8, tall: 0.45, dark: "#4a5a34", light: "#9a5f9a", tip: "#d08bcf", card: 0.5 }), "soft", mid);
    add("fern", plants.fern(1), "small", { ...mid, shadow: false });
    add("reeds", plants.reeds(1), "tall", { ...mid, shadow: false });
    add("cattail", plants.reeds(2, true), "tall", { ...mid, shadow: false });
    add("sunflower", plants.sunflower(1), "tall", { ...mid, shadowLod: 3 });
    add("sunflower2", plants.sunflower(2), "tall", { ...mid, shadowLod: 3 });
    for (const f of plants.FLOWER_NAMES) add(f, plants.flower(f, 3), "small", { order: 5, shadow: false });
    add("fly", plants.mushroom("fly", 1), "hard", mid);
    add("brown", plants.mushroom("brown", 2), "hard", mid);
    add("bluecap", plants.mushroom("blue", 3), "hard", mid);
    add("lily", plants.lily(1), "hard", { order: 41, shadow: false });
    for (let i = 0; i < 3; i++) {
      add(`stone${i}`, plants.stone(i + 1), "hard", { order: 3 });
      add(`mossy${i}`, plants.stone(i + 5, { colour: "#77776a", light: "#a3a192", moss: 0.95 }), "hard", { order: 3 });
    }
    add("log0", plants.log(1), "hard", mid);
    add("stump0", plants.stump(1), "hard", mid);
  }
  update(dt, time, focus) {
    const cam = this.engine.camera;
    G.uTime.value = time;
    this.ground.step(dt);
    this.sky.apply(dt);
    this.engine.focus.copy(focus);
    this.terrain.update(cam);
    this.grid.update(cam);
    const lod = this.engine.q.lod;
    for (const k of this.kinds) k.update(focus, this.engine.near.userData.half, lod);
    this.grass.update(cam, 0.85 + lod * 0.15);
    this.water.update(cam);
  }
}
