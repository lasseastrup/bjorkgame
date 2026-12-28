// What one can drum on in the wood: toadstools with a skin as tight as a drum, and an old stump that makes a good stage.
import * as THREE from "three";
import { lathe, pipe, sph, toadstool, toy } from "./things.js";
import { paintGeo as P, toyMaterial } from "../../game/brush.js";
import { BEAT } from "../../actors/actor.js";
import { Spring, clamp, damp, TAU } from "../../core/math.js";
import { TILE } from "../../render/fx.js";

/** D major. The recording is a D; the others run so much faster. F and C are sharp, and small letters lie an octave higher. */
const STEPS = { D: 0, E: 2, F: 4, G: 5, A: 7, B: 9, C: 11, d: 12, e: 14, f: 16 };
export const COLOUR = { D: "#e2382f", E: "#ff8226", F: "#ffc01f", G: "#86c534", A: "#22bfa6", B: "#3b8be6", C: "#8a5ce2", d: "#ff62ac", e: "#ff8226", f: "#ffc01f" };
export const pitch = (note) => 2 ** (STEPS[note] / 12);

const made = {}, // one of each colour; the others share its shape
  V = THREE.Vector3;

/** A toadstool one can land on. It comes up out of the grass, plays its own note, and lights up in its own colour. */
export class Drum {
  constructor(g, { x, z, note = "D", r = 0.34, h = 0.44, reach = 60 }) {
    const root = (this.root = (made[note] ??= toadstool(COLOUR[note])).clone()),
      y = g.world.ground.heightAt(x, z);
    Object.assign(this, { g, note, r, h, reach, x, y, z, glow: 0, ask: 0, t: Math.random() * 9, up: false });
    this.grow = new Spring(0, 230, 13);
    this.skin = new Spring(0, 640, 14);
    this.lean = new Spring(0, 90, 7);
    // Each cap has got a light of its own
    this.cap = root.children.find((q) => q.position.y > 1);
    this.mat = toyMaterial();
    this.cap.traverse((q) => q.isMesh && (q.material = this.mat));
    root.position.set(x, y, z);
    root.rotation.order = "YXZ";
    root.rotation.y = this.turn = Math.random() * TAU;
    root.visible = false;
    root.traverse((q) => (q.frustumCulled = false));
    g.root.add(root);
    g.props.add(this);
  }
  /** Where a foot lands. */
  top(out = new V()) {
    return out.set(this.x, this.y + this.h * clamp(this.grow.x, 0, 1.2), this.z);
  }
  show(on = true) {
    if (this.up === on) return this;
    this.up = on;
    if (on) {
      this.grow.kick(3);
      this.g.fx.dust(this.top(), 4, "grass", 0.5);
    }
    return this;
  }
  /** Somebody lands on it, or the big drum says its name. */
  hit(k = 1, { gain = 1, spark = true } = {}) {
    const { g } = this,
      at = this.top();
    this.skin.kick(-6.5 * k);
    this.lean.kick((Math.random() - 0.5) * 2.4 * k);
    this.glow = Math.max(this.glow, k);
    this.ask = 0;
    g.audio.sfx("svamp", { pos: at, rate: pitch(this.note), vary: 0, gain: 0.9 * gain, limit: 0 });
    if (!spark) return;
    g.fx.ring(at, COLOUR[this.note], 0.55 + this.r, 0.03, 0.45);
    g.fx.burst(at, 9, { y: 0.08, tile: [TILE.star, TILE.note, TILE.spark], color: COLOUR[this.note], size: 0.17, add: 0.35, up: 2.6, speed: 1.3, g: 4, life: 0.8, spread: this.r * 0.8 });
  }
  update(dt) {
    const { g, root, cap, r, h } = this,
      e = g.engine.camera.position,
      far = Math.hypot(e.x - this.x, e.z - this.z);
    this.t += dt;
    const s = Math.max(0, this.grow.step(dt, this.up ? 1 : 0));
    root.visible = s > 0.02 && far < this.reach;
    this.glow = Math.max(0, this.glow - dt * 1.9);
    if (!root.visible) return;
    // Land here! It breathes, and it shines a little
    this.asked = damp(this.asked ?? 0, this.ask, 8, dt);
    const call = this.asked * (0.5 + 0.5 * Math.sin(this.t * 7)),
      f = BEAT.at - Math.floor(BEAT.at),
      b = g.space.outside ? BEAT.k : 0,
      q = clamp(this.skin.step(dt, 0) * 1.0, -0.5, 0.4) - b * 0.2 * Math.max(0, 1 - f * 3.2) + call * 0.1,
      w = s * (1 + b * 0.06 * Math.sin(Math.PI * BEAT.at));
    root.scale.set((r / 1.01) * w, (h / 1.98) * s * (1 + q * 0.25), (r / 1.01) * w);
    root.rotation.set(this.lean.step(dt, 0) * 0.5, this.turn, b * 0.13 * Math.sin(Math.PI * BEAT.at) + this.lean.x * 0.5);
    cap.scale.set(1 - q * 0.32, 1 + q * 0.9, 1 - q * 0.32);
    this.mat.uniforms.uBright.value = this.glow * this.glow * 1.5 + call * 0.4;
  }
  remove() {
    this.g.props.delete(this);
    this.root.removeFromParent();
    this.mat.dispose();
  }
}

/** The stump of a very old tree, 72 cm high, with roots to all sides. */
export function podium() {
  const bark = "#7d5a3c",
    list = [
      P(lathe([[0.0, -0.1], [0.92, -0.1], [0.8, 0.02], [0.69, 0.13], [0.63, 0.32], [0.61, 0.52], [0.64, 0.66], [0.62, 0.715], [0.585, 0.722]], 34), bark),
      P(lathe([[0.59, 0.72], [0.55, 0.727], [0.0, 0.727]], 34), "#efcf96"),
    ];
  // The years
  for (const [r, w] of [[0.5, 0.014], [0.39, 0.012], [0.28, 0.012], [0.17, 0.011], [0.07, 0.03]]) list.push(P(new THREE.RingGeometry(r - w, r + w, 34).rotateX(-Math.PI / 2).translate(0.03, 0.734, -0.02), "#cf9f62"));
  // Roots, and ridges in the bark
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3 * Math.sin(i * 5),
      l = 1.15 + 0.28 * Math.sin(i * 3.7),
      c = Math.cos(a),
      s = Math.sin(a);
    list.push(P(pipe([[c * 0.5, 0.34, s * 0.5], [c * 0.74, 0.13, s * 0.74], [c * l * 0.88, 0.03, s * l * 0.88 + 0.08], [c * l * 1.1, -0.1, s * l * 1.1 + 0.12]], 0.105 - 0.006 * (i % 3), 14, 8), i % 2 ? bark : "#875f3e"));
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU,
      c = Math.cos(a),
      s = Math.sin(a);
    list.push(P(pipe([[c * 0.66, 0.1, s * 0.66], [c * 0.625, 0.36, s * 0.625], [c * 0.645, 0.67, s * 0.645]], 0.026 + 0.008 * (i % 3), 8, 5), i % 3 ? "#6c4b31" : "#94704c"));
  }
  // Moss on the north side, and a shelf of small mushrooms
  for (let i = 0; i < 9; i++) {
    const a = 3.6 + i * 0.26,
      y = 0.12 + 0.17 * (i % 3) + 0.03 * i;
    list.push(P(sph(0.15, Math.cos(a) * 0.64, Math.min(0.68, y), Math.sin(a) * 0.64, 1, 0.55, 1, 10), i % 2 ? "#6fa63c" : "#86b948"));
  }
  for (const [a, y, r] of [[0.55, 0.34, 0.12], [0.8, 0.46, 0.09], [0.35, 0.5, 0.075]]) {
    const x = Math.cos(a) * 0.67,
      z = Math.sin(a) * 0.67;
    list.push(P(sph(r, x, y, z, 1, 0.5, 1, 14), "#f0a653"), P(sph(r * 0.86, x, y - r * 0.16, z, 1, 0.36, 1, 12), "#fff0d2"));
  }
  const m = toy(list);
  m.frustumCulled = false;
  return m;
}
