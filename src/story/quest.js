// What the five regional adventures have in common.
import * as THREE from "three";
import { arrive, befriend, sendHome, want, flat, beat, until, TILE, v3, TAU } from "./kit.js";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { Spring, rng } from "../core/math.js";

export class Quest {
  constructor(story, id, region, start) {
    this.story = story;
    this.game = story.game;
    this.id = id;
    this.region = region;
    this.start = start;
    this.busy = false; // true while a game or a conversation is going on
    this.done = !!this.game.state.friends[id];
  }
  get monster() {
    return this.story.monsters[this.id];
  }
  setup() {}
  enter() {}
  leave() {}
  /** The monster appears in the world of the island. */
  show(x, z, yaw = 0, y = null) {
    const b = this.monster;
    b.held = false;
    b.solid = false;
    b.brain = null;
    b.place(x, z, yaw, y, "island");
    b.wasNear = undefined;
    b.actor.shown = true;
    b.actor.scaleNow = 1;
    return b;
  }
  hideMonster() {
    const b = this.monster;
    b.space = "none";
    b.actor.shown = false;
    b.wasNear = undefined;
  }
  *finish(o) {
    const g = this.game;
    yield* befriend(g, { id: this.id, region: this.region, body: this.monster, ...o });
    this.done = true;
  }
  /** Home by bubble; from now on the monster lives in the cellar. */
  goHome() {
    const g = this.game,
      b = this.monster,
      home = this.story.home;
    g.sched.run(sendHome(g, Object.assign(Object.create(b), { remove() {} }))).onEnd(() => {
      b.held = false;
      b.actor.offset?.set(0, 0, 0);
      home.moveIn(this.id);
      home.shop.treasures?.(g.friendCount);
    });
    if (!g.did("home_told")) {
      g.mark("home_told");
      g.tell("home_come", { prio: 1, keep: 20 });
    }
  }
}
/** A dry, level, empty place near a point. */
export function freeSpot(g, x, z, r = 0.8, { max = 14, taken = [], gap = 2.4, slope = 0.55 } = {}) {
  const sp = g.spaces.island;
  for (let i = 0; i < 260; i++) {
    const a = i * 2.39996,
      d = Math.sqrt(i / 260) * max,
      px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d;
    if (sp.ground.slopeAt(px, pz) > slope || sp.water(px, pz) > sp.ground.heightAt(px, pz) - 0.05) continue;
    let ok = true;
    sp.solids.near(px, pz, r + 0.6, (s) => {
      if (s.shape) return void (ok &&= !s.shape.inside(px, sp.ground.heightAt(px, pz) + 0.6, pz));
      const q = s.r ?? Math.max(s.hx, s.hz);
      if (Math.hypot(s.x - px, s.z - pz) < q + r) ok = false;
    });
    if (ok && taken.every((t) => Math.hypot(t.x - px, t.z - pz) > gap)) return { x: px, y: sp.ground.heightAt(px, pz), z: pz };
  }
  return { x, y: sp.ground.heightAt(x, z), z };
}
/** A bush that can rustle, giggle, hold a secret and take on colour. */
let bushGeo = null;
export class Rustler {
  constructor(g, p, { size = 1, seed = 1 } = {}) {
    this.g = g;
    this.pos = v3(p.x, p.y, p.z);
    this.size = size;
    this.s = new Spring(0, 190, 7);
    this.alive = 0;
    this.goal = 0;
    this.t = seed * 3;
    bushGeo ??= makeBushGeo();
    this.mat = toyMaterial();
    this.mat.uniforms.uDrawnT.value = 1;
    this.mesh = new THREE.Mesh(bushGeo, this.mat);
    this.mesh.renderOrder = 5;
    this.mesh.rotation.y = seed * 2.1;
    const sh = new THREE.Mesh(bushGeo, this.mat);
    sh.layers.set(2);
    sh.castShadow = true;
    this.mesh.add(sh);
    g.world.scene.add(this.mesh);
    g.props.add(this);
    this.r = 1.1;
    g.swats.add(this);
    this.space = "island";
  }
  near(q) {
    return Math.abs(q.x - this.pos.x) + Math.abs(q.z - this.pos.z) < 90;
  }
  hit(from, dir) {
    this.shake(1);
    this.goal = 1;
    this.g.audio.sfx(["bush_rustle_1", "bush_rustle_2", "bush_rustle_3"], { pos: this.pos });
    this.g.fx.burst(this.pos, 12, { y: 0.7, tile: TILE.leaf, colors: ["#6fae48", "#8fc65a", "#4f8a3c"], size: 0.15, add: 0, speed: 2.4, g: 5, spin: 8 });
    this.onHit?.(from, dir);
  }
  shake(p = 1) {
    this.s.v = (this.s.v ?? 0) + 9 * p;
  }
  update(dt) {
    this.t += dt;
    this.s.step(dt, 0);
    this.alive += (this.goal - this.alive) * Math.min(1, dt * 3);
    this.mat.uniforms.uDrawnT.value = 1 - Math.max(this.alive, 0);
    const w = this.s.x,
      m = this.mesh,
      s = this.size * (this.k ?? 1);
    m.position.copy(this.pos);
    m.position.y += this.hopY ?? 0;
    m.rotation.z = w * 0.22 + Math.sin(this.t * 1.3) * 0.012;
    m.rotation.x = Math.cos(this.t * 1.1) * 0.012;
    m.scale.set(s * (1 + w * 0.08), s * (1 - w * 0.1), s * (1 + w * 0.08));
  }
  remove() {
    this.mesh.removeFromParent();
    this.mat.dispose();
    this.g.props.delete(this);
    this.g.swats.delete(this);
  }
}
function makeBushGeo() {
  const r = rng(21),
    list = [];
  for (let i = 0; i < 58; i++) {
    const a = i * 2.4,
      y = 1 - (i / 58) * 1.5,
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      s = 0.24 + r() * 0.1;
    list.push(paintGeo(new THREE.IcosahedronGeometry(s, 1).scale(1, 0.8, 1).translate(Math.cos(a) * q * 0.62, 0.5 + y * 0.42, Math.sin(a) * q * 0.62), ["#4a7f36", "#5a963e", "#6fae48", "#3d7032"][(r() * 4) | 0]));
  }
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU,
      y = r() * 0.9,
      q = Math.sqrt(1 - y * y);
    list.push(paintGeo(new THREE.IcosahedronGeometry(0.045, 1).translate(Math.cos(a) * q * 0.86, 0.5 + y * 0.62, Math.sin(a) * q * 0.86), "#ffd9ec"));
  }
  return mergeToys(list);
}
/** Something on the ground that you pick up by walking over it. */
export function pickup(g, mesh, p, onTake, { r = 0.9, y = 0.35 } = {}) {
  mesh.position.set(p.x, p.y + y, p.z);
  g.root.add(mesh);
  const it = {
    pos: v3(p.x, p.y, p.z),
    t: Math.random() * 5,
    update(dt) {
      it.t += dt;
      mesh.position.set(it.pos.x, it.pos.y + y + Math.sin(it.t * 3) * 0.06, it.pos.z);
      mesh.rotation.set(0.3, it.t * 2, 0);
      if (Math.random() < dt * 5) g.fx.add({ x: it.pos.x + (Math.random() - 0.5) * 0.5, y: it.pos.y + 0.2 + Math.random() * 0.5, z: it.pos.z + (Math.random() - 0.5) * 0.5, vy: 0.3, life: 0.8, size: 0.12, tile: TILE.spark, color: "#ffe27a", add: 1, twinkle: 7 });
      if (it.t > (it.wait ?? 0) && flat(it.pos, g.player.pos) < r && Math.abs(g.player.pos.y - it.pos.y) < 1.8) {
        it.remove();
        onTake(it);
      }
    },
    remove() {
      mesh.removeFromParent();
      g.props.delete(it);
    },
  };
  g.props.add(it);
  return it;
}
export { arrive, want, beat, until, flat, TILE, v3, THREE };
