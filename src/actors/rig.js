// Loads sculpted models and brings them to life: joints, faces, eyes, fur and blinking.
import * as THREE from "three";
import { unzlibSync } from "three/addons/libs/fflate.module.js";
import { characterMaterials, eyeMaterial } from "../render/character.js";
import { clamp, damp, smooth, Spring } from "../core/math.js";
import { shared } from "../core/load.js";

const TYPES = { u2: Uint16Array, u4: Uint32Array, uint8: Uint8Array, u1: Uint8Array, i1: Int8Array, int8: Int8Array, uint16: Uint16Array, uint32: Uint32Array };

export function parseModel(buffer) {
  const raw = unzlibSync(new Uint8Array(buffer)),
    n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))),
    base = 4 + n;
  const read = (key, rows) => {
    const [off, stride, type] = head.sections[key],
      T = TYPES[type],
      out = new Uint8Array(rows * stride);
    for (let s = 0; s < stride; s++) {
      const o = base + off + s * rows;
      for (let i = 0; i < rows; i++) out[i * stride + s] = raw[o + i];
    }
    const a = new T(out.buffer);
    if (key === "position" || key === "index" || key === "uv" || key === "coarse") {
      const w = a.length / rows;
      for (let i = w; i < a.length; i++) a[i] += a[i - w];
    }
    return a;
  };
  const g = new THREE.BufferGeometry();
  const at = (name, key, size, norm) => g.setAttribute(name, new THREE.BufferAttribute(read(key, head.count), size, norm));
  at("position", "position", 4, true);
  at("normal", "normal", 4, true);
  at("color", "color", 4, true);
  at("aBone", "bone", 4, false);
  at("aWeight", "weight", 4, true);
  at("aMat", "mat", 4, true);
  if (head.sections.uv) at("aUv", "uv", 4, true); // props: along and across the grain, seed, accent
  g.setIndex(new THREE.BufferAttribute(read("index", head.index), 1));
  if (head.coarse) head.coarse.list = new THREE.BufferAttribute(read("coarse", head.coarse.index), 1); // a quarter of the triangles, for far away
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); // never culled by the quantised box
  head.geometry = g;
  return head;
}
export const loadModel = shared(parseModel);

export const NEUTRAL = { open: 1, happy: 0, browY: 0, browT: 0, smile: 0.45, wide: 1, mouth: 0, pupil: 1, sparkle: 0, low: 0, tilt: 0, blush: 0.35 };
export const MOODS = {
  neutral: {},
  happy: { open: 1.02, browY: 0.02, smile: 0.95, wide: 1.12, blush: 0.55, sparkle: 0.3, low: 0.12 },
  joy: { open: 0.05, happy: 1, browY: 0.05, smile: 1, wide: 1.25, mouth: 0.75, blush: 0.75, low: 0.35 },
  love: { open: 1.12, browY: 0.04, smile: 0.9, wide: 1.05, pupil: 1.3, sparkle: 1, blush: 0.9 },
  sick: { open: 0.62, browY: 0.0, browT: 0.3, smile: -0.9, wide: 0.75, pupil: 0.8, tilt: 0.35, blush: 0 },
  sad: { open: 0.78, browY: 0.02, browT: 0.38, smile: -0.7, wide: 0.8, pupil: 1.12, tilt: 0.3, blush: 0.2, sparkle: 0.6 },
  scared: { open: 1.22, browY: 0.09, browT: 0.32, smile: -0.35, wide: 0.7, mouth: 0.22, pupil: 0.6, tilt: 0.15 },
  surprised: { open: 1.25, browY: 0.12, smile: 0, wide: 0.55, mouth: 0.62, pupil: 0.8 },
  angry: { open: 0.82, browY: -0.05, browT: -0.42, smile: -0.6, wide: 0.9, tilt: -0.32, blush: 0.3 },
  sly: { open: 0.62, browY: 0.0, browT: -0.18, smile: 0.7, wide: 1.0, tilt: -0.12 },
  sleepy: { open: 0.36, browY: 0.0, smile: 0.1, wide: 0.85, mouth: 0.05, blush: 0.4 },
  asleep: { open: 0, happy: 0, smile: 0.2, wide: 0.6, mouth: 0.1, blush: 0.5 },
  proud: { open: 0.55, browY: 0.07, smile: 0.85, wide: 1.05, blush: 0.4 },
  cry: { open: 0.02, happy: 0, browT: 0.42, browY: 0.02, smile: -0.9, wide: 1.05, mouth: 0.6, tilt: 0.3 },
  blow: { open: 0.5, browY: 0.08, browT: 0.12, smile: 0, wide: 0.4, mouth: 0.4, blush: 1 },
  yawn: { open: 0.03, happy: 0, browY: 0.09, browT: 0.1, smile: 0, wide: 0.66, mouth: 1, blush: 0.6 },
};

/** Only the triangles that actually carry fur. */
function furIndex(data, group, coarse) {
  const cache = (data[coarse ? "furCoarse" : "furIndex"] ||= {});
  if (group in cache) return cache[group];
  const [start, count] = (coarse ? data.coarse : data).groups[group],
    I = (coarse ? data.coarse.list : data.geometry.index).array,
    M = data.geometry.attributes.aMat.array,
    out = [];
  for (let i = start; i < start + count; i += 3) if (Math.max(M[I[i] * 4], M[I[i + 1] * 4], M[I[i + 2] * 4]) > 8) out.push(I[i], I[i + 1], I[i + 2]);
  return (cache[group] = out.length ? new THREE.BufferAttribute(new (data.count > 65535 ? Uint32Array : Uint16Array)(out), 1) : null);
}

/** How far away from each joint there is still something that moves with it. (So that we know who is outside the picture.) */
export function reaches(data) {
  if (data.reaches) return data.reaches;
  const { position, aBone, aWeight } = data.geometry.attributes,
    P = position.array,
    B = aBone.array,
    W = aWeight.array,
    k = data.scale / 65535,
    out = new Float64Array(data.joints.length);
  for (let i = 0; i < P.length; i += 4) {
    const x = data.lo[0] + P[i] * k,
      y = data.lo[1] + P[i + 1] * k,
      z = data.lo[2] + P[i + 2] * k;
    for (let c = i; c < i + 4; c++) {
      if (!W[c]) continue;
      const q = data.joints[B[c]][2],
        d = (x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2;
      if (d > out[B[c]]) out[B[c]] = d;
    }
  }
  return (data.reaches = out.map(Math.sqrt));
}

const M = new THREE.Matrix4(),
  M2 = new THREE.Matrix4(),
  v1 = new THREE.Vector3(),
  v2 = new THREE.Vector3(),
  q1 = new THREE.Quaternion();
const eyeGeo = new THREE.SphereGeometry(1, 28, 20),
  SMALL = 170; // pixels: whoever is no taller than this in the picture does with the coarse triangles

export class Puppet {
  /**
   * opts: colours, groups (extra part groups to show), face (drawn face layout), shells,
   *       pattern (GLSL), shadow, name
   */
  constructor(data, opts = {}) {
    this.data = data;
    this.name = opts.name ?? data.name;
    this.root = new THREE.Object3D();
    this.root.name = this.name;
    this.j = {};
    this.list = data.joints.map(([name, parent, pos]) => {
      const o = new THREE.Object3D();
      o.name = name;
      const p = parent ? data.joints.find((k) => k[0] === parent)[2] : [0, 0, 0];
      o.position.set(pos[0] - p[0], pos[1] - p[1], pos[2] - p[2]);
      o.userData.rest = o.position.clone();
      o.userData.bind = new THREE.Vector3(...pos);
      (parent ? this.j[parent] : this.root).add(o);
      this.j[name] = o;
      return o;
    });
    this.mats = characterMaterials(data, opts);
    this.u = this.mats.u;
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.ball = new THREE.Sphere(new THREE.Vector3(), 1e6); // everything is inside it, wherever the joints have gone
    this.reach = reaches(data);
    this.meshes = {};
    this.show(["base", ...(opts.groups ?? [])], opts);
    this.eyes = data.eyes.map((e) => {
      const m = new THREE.Mesh(eyeGeo, eyeMaterial({ ...e, ...(opts.eye ?? {}) }, this.u));
      m.boundingSphere = this.ball;
      m.renderOrder = 31;
      m.userData = { e, joint: this.j[e.joint], aim: (e.aim ?? [0, 0]).map((a) => (a * Math.PI) / 180), sq: e.squash ?? [1, 1, 1] };
      this.group.add(m);
      return m;
    });
    if (opts.face) this.setFace(opts.face);
    this.faceDef = opts.face ?? null;
    // Living state
    this.mood = "neutral";
    this.f = { ...NEUTRAL };
    this.look = new THREE.Vector2();
    this.lookGoal = new THREE.Vector2();
    this.lookAtPoint = null;
    this.blink = 0;
    this.nextBlink = 1 + Math.random() * 3;
    this.talk = 0; // 0..1 from the voice
    this.talkSmooth = new Spring(0, 420, 26);
    this.saccade = 0;
    this.prev = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.bend = new THREE.Vector3();
    this.visible = true;
    this.eyeSize = 1; // 0 = has none (yet)
    this.worn = new Set(); // things that sit on a joint and follow it
  }
  show(groups, opts = {}) {
    for (const k in this.meshes) this.meshes[k].forEach((m) => this.group.remove(m));
    this.meshes = {};
    this.furGeo = null;
    this.lods = []; // who is drawn with fewer triangles from far away: the mesh, both geometries, and how soon
    const add = (g, mat, order, layer) => {
      const m = new THREE.Mesh(g, mat);
      m.boundingSphere = this.ball; // whoever is outside the picture is not drawn, but may throw a shadow into it
      m.renderOrder = order;
      if (layer !== undefined) {
        m.frustumCulled = false;
        m.layers.set(layer);
        m.castShadow = true;
        m.customDepthMaterial = this.mats.depth;
      }
      this.group.add(m);
      return m;
    };
    for (const name of groups) {
      const r = this.data.groups[name];
      if (!r) continue;
      const { geometry, coarse } = this.data,
        make = (index, range, shells) => {
          const g = shells ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
          for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
          g.setIndex(index);
          if (range) g.setDrawRange(range[0], range[1]);
          if (shells) (g.instanceCount = shells), (this.furGeo ||= []).push(g);
          g.boundingSphere = geometry.boundingSphere;
          return g;
        },
        put = (soon, fine, thin, ...how) => {
          const m = add(fine, ...how);
          if (thin) this.lods.push({ m, fine, thin, soon });
          list.push(m);
        },
        list = [],
        g = make(geometry.index, r),
        few = coarse && make(coarse.list, coarse.groups[name]);
      put(1, g, few, this.mats.body, 30);
      if (opts.shadow !== false) put(2.5, g, few, this.mats.body, 30, 2);
      const furry = this.mats.fur && furIndex(this.data, name);
      if (furry) {
        const n = opts.shells ?? this.u.uShells.value,
          thin = coarse && furIndex(this.data, name, true);
        put(1, make(furry, null, n), thin && make(thin, null, n), this.mats.fur, 32);
      }
      this.meshes[name] = list;
    }
  }
  setFace(f) {
    const u = this.u;
    u.uFace.value.set(f.x ?? 0, f.y, f.scale, f.front ?? 0.1);
    u.uEyeP.value.set(f.eyeGap ?? 0.4, f.eyeW ?? 0, f.eyeH ?? 0.2, f.lashes ?? 0);
    u.uMouth.value.set(0, f.mouthW ?? 0.16, 0.5, f.mouthY ?? -0.42);
    u.uMouth2.value.set(f.teeth ?? 1, f.tongue ?? 1, 0, f.mouth === false ? 0 : (f.line ?? 0.02));
    u.uBrow.value.set(0, 0, f.brow ?? 0.022, f.browL ?? 0.1);
    if (f.iris) u.uIris.value.set(f.iris);
    if (f.browCol) u.uBrowCol.value.set(f.browCol);
    if (f.blush) {
      const c = new THREE.Color(f.blush);
      u.uBlush.value.set(c.r, c.g, c.b, 0.4);
    }
  }
  /** Look at a world position, or null for straight ahead. */
  lookAt(p) {
    this.lookAtPoint = p;
  }
  feel(mood) {
    this.mood = mood;
  }
  add(scene) {
    scene.add(this.group);
    this.scene = scene;
    return this;
  }
  remove() {
    this.group.removeFromParent();
  }
  set shown(v) {
    this.group.visible = v;
  }
  get shown() {
    return this.group.visible;
  }
  jointWorld(name, out = new THREE.Vector3()) {
    return out.setFromMatrixPosition(this.j[name].matrixWorld);
  }
  /** So many layers of fur, for somebody who is going to be seen from very near. */
  dense(n) {
    this.shells = n;
  }
  /**
   * Fewer triangles and fewer layers of fur for whoever is small in the picture. `px`: how many pixels a metre is where
   * they stand; `lod`: how soon (more on a slow machine).
   */
  detail(distance, px = 1e4, lod = 1) {
    const tall = this.data.scale * (this.size ?? 1) * px;
    for (const l of this.lods) {
      const thin = tall < SMALL * lod * l.soon * (l.m.geometry === l.thin ? 1.15 : 1); // (nobody flickers to and fro)
      l.m.geometry = thin ? l.thin : l.fine;
    }
    if (!this.furGeo) return;
    const full = (this.shells ??= this.u.uShells.value),
      far = full * clamp(1.25 - distance / (28 * (this.furReach ?? 1)), 0.18, 1),
      n = Math.max(3, Math.round(Math.min(far, 2.5 + 1.2 * this.u.uFurLen.value * px))); // no more layers than there are pixels for
    this.u.uShells.value = n;
    for (const g of this.furGeo) g.instanceCount = n;
  }
  /** Call after posing the joints. */
  update(dt) {
    this.face(dt);
    this.root.updateMatrixWorld(true);
    const a = this.u.uBones.value;
    let x0 = 1e9,
      y0 = 1e9,
      z0 = 1e9,
      x1 = -1e9,
      y1 = -1e9,
      z1 = -1e9,
      size = 0;
    this.list.forEach((o, i) => {
      const e = o.matrixWorld.elements,
        b = o.userData.bind,
        k = i * 12;
      for (let r = 0; r < 3; r++) {
        a[k + r * 4] = e[r];
        a[k + r * 4 + 1] = e[4 + r];
        a[k + r * 4 + 2] = e[8 + r];
        a[k + r * 4 + 3] = e[12 + r] - (e[r] * b.x + e[4 + r] * b.y + e[8 + r] * b.z);
      }
      if (!this.reach[i]) return;
      const big = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])),
        far = this.reach[i] * big;
      size = Math.max(size, big);
      x0 = Math.min(x0, e[12] - far);
      y0 = Math.min(y0, e[13] - far);
      z0 = Math.min(z0, e[14] - far);
      x1 = Math.max(x1, e[12] + far);
      y1 = Math.max(y1, e[13] + far);
      z1 = Math.max(z1, e[14] + far);
    });
    this.size = size;
    this.ball.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.ball.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.1 + size * 2 * (this.data.fur ?? 0);
    if (Number.isNaN(a[0])) a.fill(0); // WebGL refuses these; better unseen for a moment than the whole picture gone
    for (const m of this.eyes) {
      const { e, joint, sq } = m.userData,
        b = joint.userData.bind;
      M.makeTranslation(e.pos[0] - b.x, e.pos[1] - b.y, e.pos[2] - b.z);
      M2.makeScale(e.r * sq[0], e.r * sq[1], e.r * sq[2]).scale(v1.setScalar(this.eyeSize));
      if (e.turn) M.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...e.turn.map((x) => (x * Math.PI) / 180))));
      m.material.uniforms.uM.value.copy(joint.matrixWorld).multiply(M).multiply(M2);
    }
    for (const w of this.worn) w.follow(dt);
    if (dt > 0) {
      v1.setFromMatrixPosition(this.list[0].matrixWorld);
      this.vel.lerp(v2.copy(v1).sub(this.prev).divideScalar(dt), 1 - Math.exp(-10 * dt));
      if (this.vel.length() > 40) this.vel.set(0, 0, 0);
      this.prev.copy(v1);
      this.bend.lerp(v2.copy(this.vel).multiplyScalar(-0.22).clampLength(0, 1.3), 1 - Math.exp(-7 * dt));
      this.u.uFurBend.value.copy(this.bend);
    }
  }
  face(dt) {
    const f = this.f,
      g = { ...NEUTRAL, ...(MOODS[this.mood] ?? {}) };
    for (const k in f) f[k] = damp(f[k], g[k], k === "open" || k === "happy" ? 16 : 11, dt);
    // Blinking
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.nextBlink = Math.random() < 0.18 ? 0.22 : 1.6 + Math.random() * 3.6;
      this.blinkT = 0;
    }
    if (this.blinkT !== undefined) {
      this.blinkT += dt;
      const t = this.blinkT / 0.17;
      this.blink = t >= 1 ? 0 : Math.sin(Math.PI * t);
      if (t >= 1) this.blinkT = undefined;
    }
    const open = f.open * (1 - this.blink);
    // Where to look
    const at = this.lookAtPoint;
    if (at) {
      const head = this.headJoint ?? this.j.head ?? this.j.body ?? this.list[0];
      v1.copy(at).sub(v2.setFromMatrixPosition(head.matrixWorld));
      head.getWorldQuaternion(q1).invert();
      v1.applyQuaternion(q1);
      const yaw = Math.atan2(v1.x, v1.z),
        pitch = Math.atan2(v1.y, Math.hypot(v1.x, v1.z));
      if (Math.abs(yaw) < 1.9) this.lookGoal.set(clamp(yaw / 0.7, -1, 1), clamp(pitch / 0.6, -1, 1));
      else this.lookGoal.set(0, 0);
    } else {
      this.saccade -= dt;
      if (this.saccade < 0) {
        this.saccade = 0.8 + Math.random() * 2.4;
        Math.random() < 0.5 ? this.lookGoal.set(0, 0) : this.lookGoal.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.6);
      }
    }
    this.look.x = damp(this.look.x, this.lookGoal.x, 18, dt);
    this.look.y = damp(this.look.y, this.lookGoal.y, 18, dt);
    const talk = clamp(this.talkSmooth.step(dt, this.talk));
    const u = this.u,
      d = this.faceDef;
    u.uEyeS.value.set(open, open, f.happy, f.pupil);
    u.uLook.value.set(this.look.x, this.look.y, f.sparkle, 0);
    u.uBrow.value.x = f.browY + talk * 0.02;
    u.uBrow.value.y = f.browT;
    const mw = d?.mouthW ?? 0.16;
    u.uMouth.value.x = Math.max(f.mouth, talk * 0.85);
    u.uMouth.value.y = mw * f.wide * (1 - talk * 0.18);
    u.uMouth.value.z = f.smile;
    u.uBlush.value.w = (d?.blushAmount ?? 1) * f.blush;
    for (const m of this.eyes) {
      const k = m.material.uniforms,
        s = m.userData.e.pos[0] > 0.001 ? 1 : m.userData.e.pos[0] < -0.001 ? -1 : 0;
      k.uGaze.value.set(m.userData.aim[0] + this.look.x * 0.62, m.userData.aim[1] + this.look.y * 0.5, f.sparkle, f.low);
      k.uEye.value.z = Math.max(open, smooth(0.3, 0.6, f.happy));
      k.uJoy.value = f.happy;
      k.uEye.value.w = -f.tilt * (s || 0.0);
      k.uEye.value.y = (m.userData.e.pupil ?? 0.52) * f.pupil;
    }
  }
}
