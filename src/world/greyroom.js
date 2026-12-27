// Gråriget: the throne hall inside Storsugeren, where nobody is allowed to do anything.
//
// The hall comes from tools/rooms/grey.py in all its colours, and a layer of grey lies over it. `splash()` wipes
// it off in a spot, `colour` (0..1) everywhere. What cannot be made grey: the big red button, the needle that shows
// how much of his patience is left, and what runs in the glass pipes.
import * as THREE from "three";
import { G } from "../render/globals.js";
import { makeDust, makeHalos, makeVoid } from "../render/roomair.js";
import { Room } from "./rooms.js";
import { clamp, damp, lerp, smooth, Spring } from "../core/math.js";

const V3 = THREE.Vector3,
  C = (h, k = 1) => {
    const c = new THREE.Color(h);
    return new V3(c.r * k, c.g * k, c.b * k);
  };
const BLOBS = 12;
const GREY = /* glsl */ `
  uniform float uColour; uniform vec4 uBlob[${BLOBS}];
  float coloured(vec3 p){
    float n = texture2D(uNoise, p.xz * 0.19 + p.y * 0.23).r * 0.62 + texture2D(uNoise, p.xy * 0.47 + p.z * 0.41).r * 0.22, k = smoothstep(0.0, 0.12, uColour * 1.2 - n);
    for (int i = 0; i < ${BLOBS}; i++) if (uBlob[i].w > 0.01) k = max(k, smoothstep(0.05, -0.05, distance(p, uBlob[i].xyz) - uBlob[i].w * (0.62 + 0.72 * n)));
    return k;
  }
  vec3 greyed(vec3 c){ return vec3(0.93, 0.98, 1.06) * mix(dot(c, vec3(0.30, 0.55, 0.15)), 0.24, 0.24); }`;
const LAID = /* glsl */ `
  if (id == 36 && vP.z > 0.7 && vP.x > 0.9) { // waste paper: folds in every direction, and light that gets lost between them
    float s = 0.0, w = 1.0; vec3 d = vec3(0.62, 0.55, -0.56), c = vP + 0.04 * texture2D(uNoise, vP.xz * 0.35 + vP.y * 0.3).r;
    for (int i = 0; i < 5; i++) { s += w * abs(fract(dot(c, d) * (6.0 + 2.3 * float(i))) - 0.5); w *= 0.8; d = normalize(d.yzx * vec3(1.0, -1.0, 0.7) + vec3(0.21, 0.13, 0.33)); }
    h = s * 0.0095; bump = 1.0; alb = mix(alb, vec3(dot(alb, vec3(0.34))), -0.15) * (0.80 + 0.36 * s); trans = 0.6; }
  if (id != 15 && id != 8 && id != 28) { float k = coloured(vP); alb = mix(greyed(alb), alb * 1.06, k) * (1.0 + 0.5 * k * (1.0 - k)); }`;
// His portrait, and the same portrait after somebody has been there with a brush. What is painted keeps its colours.
const PORTRAIT = /* glsl */ `
  { vec3 a = alb, b = pow(texture2D(uArt, q + vec2(0.25, 0.0)).rgb, vec3(2.2)), d = abs(b - a); vec2 e = vec2((q.x - 0.0) * 4.0, 1.0 - q.y * 1024.0 / 340.0);
    float w = e.y > 0.33 && e.y < 0.565 ? uKing.x : e.y >= 0.565 && e.y < 0.71 ? uKing.y : uKing.z, done = smoothstep(0.0, 0.10, w * 1.3 - e.x - 0.18 * texture2D(uNoise, q * 3.0).r);
    alb = mix(mix(greyed(a), a, coloured(vP)), b, done * smoothstep(0.012, 0.06, max(d.r, max(d.g, d.b)))); }`;
// Stolen colours on their way up
const FLOW = /* glsl */ `
  { float s = vP.y * 0.30 - uTime * uFlow.x + vP.z * 0.9, w = texture2D(uNoise, vec2(atan(vN.x, vN.z) * 0.15 + vP.z, vP.y * 0.26 - uTime * uFlow.x * 0.8)).r;
    vec3 c = 0.5 + 0.5 * cos(6.2831 * (s * 0.55 + w * 0.65 + vec3(0.0, 0.36, 0.64))); emit = c * c * (0.35 + 2.1 * smoothstep(0.2, 0.8, w)) * uFlow.y; alb *= 0.12; }`;

const COLD = C("#cfdceb"),
  LAMP = C("#ffe6c0"),
  SPOT = C("#fff0d8"),
  HOLE = C("#dfe8f2"),
  WINDOWS = new V3(-6.5, 2.9, -0.3),
  LAMPS_AT = new V3(0, 3.6, 0.2),
  ABOVE = new V3(0, 6, 0.5),
  PIPES = new V3(5.9, 2.4, -1.4),
  BOSS = new V3(0, 5, 0.6);

export class GreyRoom extends Room {
  static files = ["room_grey"];
  static art = "grey_art";
  constructor(engine, files, art) {
    super(engine, "grey", new V3(4000, 0, 0), files, art);
    const { u, meta, origin } = this;
    this.half = 9;
    this.camera = { yaw: 0, pitch: 0.36, dist: 8.6, height: 1.05, fov: 44, stage: true };
    this.bounds = { minX: origin.x - 6, maxX: origin.x + 6, minZ: -4, maxZ: 14.5, maxY: 9 };
    this.walls = ["front", "roof", "hole"];
    this.colour = 0; // 1 = there never was any grey
    this.anger = 0; // 0..1, what the dial shows
    this.king = [0, 0, 0]; // moustache and nose, eyes, flowers: how much of each has been painted
    this.blobs = [];
    this.want = { boxes: new Float32Array(10), signs: new Float32Array(6), stamp: 0, flow: 1 };
    this.now = {
      needle: new Spring(0, 60, 4),
      button: new Spring(0, 260, 13),
      push: new Spring(0, 300, 14),
      stamp: new Spring(0, 420, 20),
      boxes: Array.from({ length: 10 }, () => new Spring(0, 90, 7.5)),
      signs: Array.from({ length: 6 }, () => new Spring(0, 190, 11)),
      colour: 0,
      flow: 1,
    };
    this.chair = { x: meta.chair[0], z: meta.chair[1], yaw: (meta.chair[2] * Math.PI) / 180, tilt: 0 }; // room space; whoever moves it says so here
    this.uVoid = { uVoid: { value: new V3(0.012, 0.014, 0.018) }, uVoid2: { value: new V3(0.03, 0.032, 0.036) } };
    this.halos = makeHalos(u, [...meta.lamps_.map((p) => [...p, 0, 0, 0.8]), [meta.king[0] + meta.king[2] / 2, 3.86, -4.2, 0, 0, 0.5]], 0.09);
    this.group.add(this.halos, makeDust(u, engine.q.shafts ? 150 : 70, [-6, 6, 0.2, 4.6, -4.2, 4.2]), makeVoid(u, this.uVoid));
    this.group.updateMatrixWorld(true);
    const L = this.lamps;
    L.add("left", -4.6, 2.9, -0.4, 6.5, "#cfdceb", 0.9);
    for (const [k, p] of meta.lamps_.entries()) L.add(`lamp${k}`, p[0], p[1] - 0.4, p[2] + 0.6, 5.2, "#ffe6c0", 0.8);
    L.add("boss", 0, 3.7, -1.9, 4.2, "#fff0d8", 1.3);
    L.add("pipes", 5.0, 2.2, -1.2, 4.4, "#ffffff", 1.1);
    L.add("hole", meta.heap[0], 3.3, meta.heap[1], 3.6, "#dfe8f2", 1);
    L.add("king", -4.45, 3.4, -3.4, 2.8, "#ffe6c0", 0.8);
    for (let i = 0; i < 6; i++) this.j[`sign${i}`].scale.setScalar(0.0001);
  }
  there(name, { y, z }) {
    return name === "roof" || name === "hole" ? y < 5.2 && z < 4.7 : name === "front" ? z < 4.6 : super.there(name);
  }
  look(name) {
    this.own ??= { uColour: { value: 0 }, uBlob: { value: Array.from({ length: BLOBS }, () => new THREE.Vector4()) }, uKing: { value: new V3() }, uFlow: { value: new THREE.Vector2(0.4, 1) } };
    const o = { head: GREY, own: this.own, detail: LAID, key: "grey", shadow: ["_blind", "desk", "things", "archive", "machine", "chair", "heap", "boxes"].includes(name) };
    if (name === "king") return { ...o, key: "king", head: `${GREY} uniform vec3 uKing;`, detail: PORTRAIT };
    if (name === "tubes") return { ...o, key: "tubes", head: "uniform vec2 uFlow;", detail: FLOW };
    return o;
  }
  // --- Things that can happen here -------------------------------------------------------------------------
  /** Wipes the grey off in a round spot (room space), as far as `r`. */
  splash(x, y, z, r = 1.2, speed = 3) {
    if (this.blobs.length >= BLOBS) this.blobs.shift();
    this.blobs.push({ x, y, z, r, k: 0, speed });
  }
  /** Everything as it was before anybody came. */
  tidy() {
    this.blobs.length = 0;
    this.king.fill(0);
    this.want.boxes.fill(0);
    this.anger = 0;
    this.now.needle.x = 0;
    const [x, z, a] = this.meta.chair;
    Object.assign(this.chair, { x, z, yaw: (a * Math.PI) / 180, tilt: 0 });
  }
  press() {
    this.now.button.kick(-3.2);
  }
  push() {
    this.now.push.kick(-3);
  }
  /** One rubber stamp on one form. */
  stamp() {
    this.stampT = 0;
  }
  /** The signs on the bench, 0..5; with `now` they have always hung there. */
  sign(i, on = true, now = false) {
    this.want.signs[i] = +on;
    if (now) this.now.signs[i].x = +on;
  }
  boxes(v) {
    this.want.boxes.fill(v);
  }
  // --- The floor ---------------------------------------------------------------------------------------------------
  /** How high the waste paper lies here. */
  paper(x, z) {
    const [hx, hz, r, h] = this.meta.heap,
      d = Math.hypot(x - this.origin.x - hx, z - this.origin.z - hz) / r;
    return d < 1 ? h * (1 - d * d) ** 1.15 : 0;
  }
  heightAt(x, z) {
    return this.origin.y + this.paper(x, z) * 0.62; // one sinks in a little
  }
  surfaceAt(x, z) {
    return this.paper(x, z) > 0.05 ? "paper" : "stone";
  }
  // --- Light -------------------------------------------------------------------------------------------------------------
  hue(t) {
    const c = (o) => (0.5 + 0.5 * Math.cos(6.2831 * (t + o))) ** 2;
    return HUE.set(0.4 + 0.75 * c(0), 0.4 + 0.75 * c(0.36), 0.4 + 0.75 * c(0.64));
  }
  light(dt, hour, night) {
    this.cull();
    const u = this.u,
      L = this.lamps,
      day = smooth(5, 8, hour) * (1 - smooth(19, 21.5, hour)),
      k = (this.now.colour = damp(this.now.colour, this.colour, 1.6, dt)),
      sky = lerp(0.35, 1.25, day),
      hum = 1 + 0.02 * Math.sin(this.time * 31) * Math.sin(this.time * 7.7),
      hue = this.hue(this.time * 0.07);
    this.own.uColour.value = k;
    this.lit("sky", COLD, sky * 0.72, WINDOWS, 0.9);
    this.lit("lamps", LAMP, 0.7 * hum, LAMPS_AT, 0.7);
    this.lit("fill", COLD, 0.1 + 0.08 * k, ABOVE, 0.8);
    this.lit("tubes", hue, (0.6 + 0.15 * Math.sin(this.time * 2.1)) * this.now.flow, PIPES, 1);
    this.lit("boss", SPOT, 0.75, BOSS, 1);
    this.lit("pipe", HOLE, 1.15 + (this.windy ?? 0), HOLE_AT, 1);
    this.ambient(this.local.x, this.local.z, 0.92, 0.8);
    G.uSunDir.value.set(-0.76, 0.5, 0.3).normalize();
    G.uSunCol.value.setRGB(1.5 * sky, 1.48 * sky, 1.42 * sky);
    G.uCloudShade.value = 0;
    G.uFog.value.set(0.002, 0.0001, 0, 0.4);
    G.uFogCol.value.setRGB(0.05, 0.055, 0.065);
    G.uFogSunCol.value.copy(G.uFogCol.value);
    G.uNight.value = night ?? 0;
    u.uEnvMid.value.set(0.2, 0.21, 0.225).multiplyScalar(0.6 + 0.5 * day);
    u.uEnvUp.value.set(0.16, 0.165, 0.175);
    u.uEnvDown.value.set(0.075, 0.075, 0.08);
    u.uWin.value.set(-99, 3, 0, -4.8);
    const g = u.uGlows.value;
    g[0].copy(LAMP).multiplyScalar(3.1 * hum);
    g[2].copy(COLD).multiplyScalar(lerp(0.22, 1.5, day));
    g[3].copy(HOLE).multiplyScalar(0.7 + 2 * (this.windy ?? 0));
    L.left.power = 0.7 * sky;
    for (let i = 0; i < 3; i++) L[`lamp${i}`].power = 0.75 * hum;
    L.boss.power = 1.1;
    L.pipes.power = 0.95 * this.now.flow;
    L.pipes.col.copy(hue);
    L.hole.power = 0.6 + 1.2 * (this.windy ?? 0);
    L.king.power = 0.7;
    this.engine.focus.set(this.origin.x, 0, this.origin.z);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.42;
    p.u.uVignette.value = 0.36;
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin),
      e = this.engine.camera.position,
      { want, now, j } = this,
      lens = { x: e.x - this.origin.x, y: e.y - this.origin.y, z: e.z - this.origin.z };
    for (const n of this.walls) this.show(n, this.there(n, lens));
    // Colour spreads, trembling at its edge
    this.own.uBlob.value.forEach((v, i) => {
      const b = this.blobs[i];
      if (!b) return void v.set(0, 0, 0, 0);
      b.k = damp(b.k, 1, b.speed, dt);
      v.set(b.x, b.y, b.z, b.r * b.k);
    });
    this.own.uKing.value.set(...this.king);
    now.flow = damp(now.flow, want.flow, 3, dt);
    this.own.uFlow.value.set(0.16 + 0.10 * now.flow, now.flow);
    // The needle climbs through the sleepy, the sour, the cross and the steaming face
    const a = clamp(this.anger),
      shake = smooth(0.55, 1, a);
    j.needle.rotation.z = 1.9 - 3.75 * now.needle.step(dt, a) + (0.05 * Math.sin(time * 23) + 0.03 * Math.sin(time * 37)) * shake;
    j.button.position.y = j.button.userData.rest.y + Math.min(0, now.button.step(dt, 0)) * 0.55;
    const p = now.push.step(dt, 0),
      q = j.push.userData.rest;
    j.push.position.set(q.x + 0.788 * p * 0.3, q.y, q.z + 0.616 * p * 0.3);
    if (this.stampT !== undefined) {
      this.stampT += dt * 2.6;
      if (this.stampT > 1) this.stampT = undefined;
    }
    const t = this.stampT ?? 1,
      up = Math.sin(clamp(t * 1.25) * Math.PI);
    j.stamp.position.y = j.stamp.userData.rest.y + 0.22 * up;
    j.stamp.position.z = j.stamp.userData.rest.z - 0.1 * up;
    now.boxes.forEach((s, i) => (j[`box${i}`].position.z = j[`box${i}`].userData.rest.z + 0.4 * Math.max(0, s.step(dt, want.boxes[i]))));
    now.signs.forEach((s, i) => {
      j[`sign${i}`].scale.setScalar(Math.max(0.0001, s.step(dt, want.signs[i])));
      j[`sign${i}`].rotation.z = 0.5 * s.v * 0.05;
    });
    const c = this.chair;
    j.chair.position.set(c.x, 0, c.z);
    j.chair.rotation.set(0, c.yaw - (this.meta.chair[2] * Math.PI) / 180, 0);
    j.chair.rotation.x = c.tilt;
    for (const k of [0, 1]) j[`valve${k}`].rotation.x = time * (k ? -0.5 : 0.7) * now.flow;
    // On this clock it is always nearly time to go home
    const m = Math.floor(time) + smooth(0, 0.12, time % 1);
    j.minute.rotation.z = -(m / 60) * Math.PI * 2;
    j.hour.rotation.z = 1.05;
    // Somebody is waiting for his number. He has all the time in the world.
    j.snail.scale.set(1 + 0.05 * Math.sin(time * 0.9), 1, 1);
    j.snail.position.x = j.snail.userData.rest.x + 0.09 * Math.sin(time * 0.05);
    this.joints.dirty = true;
    this.lamps.update(dt, l.x, l.y + 0.7, l.z);
    this.joints.update();
  }
}
const HUE = new V3(),
  HOLE_AT = new V3(2.95, 5.2, 2.55);
