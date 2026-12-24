// The pets in the shop and the small wild life outside. Everything with four legs really stands on them:
// feet are planted on the ground and the knees are solved from there (see Fourfoot).
import * as THREE from "three";
import { Actor, Quadruped } from "./actor.js";
import { MOODS } from "./rig.js";
import { Dangle } from "./people.js";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "../render/globals.js";
import { clamp, damp, lerp, smooth, Spring, TAU, ease } from "../core/math.js";

const V = THREE.Vector3,
  Q = THREE.Quaternion;
const v0 = new V(),
  v1 = new V(),
  v2 = new V(),
  v3 = new V(),
  v4 = new V(),
  v5 = new V(),
  q0 = new Q(),
  q1 = new Q(),
  q2 = new Q(),
  q3 = new Q(),
  m0 = new THREE.Matrix4(),
  m1 = new THREE.Matrix4(),
  mb = new THREE.Matrix4(),
  e0 = new THREE.Euler();
const TWO = ["L", "R"];
const NOBODY = new THREE.Object3D(); // stands in for a joint that a body does not have
const sgn = (s) => (s === "L" ? 1 : -1);
/** 0 → 1 → 0 with soft shoulders. */
const bell = (t, len, a = 0.35, b = a) => smooth(0, a, t) * smooth(len, len - b, t);
const fract = (x) => x - Math.floor(x);
/** Matrix of a joint relative to the actor's root. */
function rel(o, out) {
  out.identity();
  for (let k = o; k.userData.bind; k = k.parent) {
    k.updateMatrix();
    out.premultiply(k.matrix);
  }
  return out;
}

// Shared by all coats (runs in the fur shader too, so nothing from the face code may be used here)
const COAT_GLSL = /* glsl */ `
  uniform float uDirty, uTall;
  float blob(vec3 p, vec3 c, vec3 r){ return (length((p - c) / r) - 1.0) * min(r.x, min(r.y, r.z)); }
  float on(float d, float w){ return smoothstep(w, -w, d); }
  float lum(vec3 c){ return dot(c, vec3(0.3, 0.6, 0.1)); }
  // Dried mud: blotches that start at the feet and climb
  vec3 muddy(vec3 c, vec3 p){
    if (uDirty < 0.005) return c;
    float a = texture2D(uNoise, p.xy * 0.9 + p.z * 0.7).a, b = texture2D(uNoise, p.zy * 4.6 + p.x * 2.0).a, h = p.y / uTall;
    float m = a * 0.80 + b * 0.20 + (0.45 - h) * 0.42, t = mix(1.02, 0.43, uDirty), k = smoothstep(t, t + 0.045, m);
    return mix(c, vec3(0.115, 0.058, 0.026) * (0.55 + 0.9 * b), k * 0.94);
  }
`;

/** Real tears: they well up at the lower lid, run down the cheek and drop to the ground. */
class Tears {
  constructor(puppet) {
    this.puppet = puppet;
    this.list = [];
    this.next = 0;
    this.turn = 0;
    if (!Tears.geo) {
      const g = (Tears.geo = new THREE.SphereGeometry(1, 12, 10)),
        a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const y = a.getY(i),
          k = y > 0 ? (1 - y) ** 0.55 : 1;
        if (y > 0) a.setXYZ(i, a.getX(i) * lerp(1, k, y), y * 1.75, a.getZ(i) * lerp(1, k, y));
      }
      Tears.mat = new THREE.ShaderMaterial({
        uniforms: G,
        defines: { ...DEFINES },
        vertexShader: GLSL_COMMON + `varying vec3 vW, vN; void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: GLSL_COMMON + GLSL_LIGHT + `varying vec3 vW, vN; void main(){
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW), r = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), u = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
          float f = pow(1.0 - sat(dot(n, v)), 1.6); vec2 h = vec2(dot(n, r), dot(n, u));
          vec3 c = mix(vec3(0.30, 0.66, 0.95), vec3(0.88, 0.97, 1.0), f) * (uSkyCol * 0.7 + uSunCol * 0.3 + 0.15); c += vec3(0.55, 0.62, 0.6) * smoothstep(0.1, -0.9, h.y);
          c = mix(c, vec3(1.35), smoothstep(0.30, 0.18, length(h - vec2(-0.32, 0.38)))); gl_FragColor = vec4(applyFog(c, vW), 1.0); }`,
      });
    }
    const m = (this.mesh = new THREE.InstancedMesh(Tears.geo, Tears.mat, 12));
    m.frustumCulled = false;
    m.renderOrder = 33;
    m.count = 0;
    puppet.group.add(m);
  }
  step(dt, amount, floor) {
    const eyes = this.puppet.eyes;
    this.next -= dt * amount;
    if (amount > 0.4 && this.next < 0 && this.list.length < 12 && eyes.length) (this.next = 0.2 + Math.random() * 0.12), this.list.push({ e: eyes[this.turn++ % eyes.length], t: 0, side: Math.random() - 0.5, p: new V(), v: null });
    let n = 0;
    for (const d of this.list) {
      d.t += dt;
      const M = d.e.material.uniforms.uM.value,
        r = Math.hypot(M.elements[0], M.elements[1], M.elements[2]),
        u = clamp((d.t - 0.22) / 0.34);
      if (d.t < 0.56) {
        const a = d.e.userData.aim[0] + d.side * 0.5;
        d.p.set(Math.sin(a) * 0.8, lerp(-0.42, -1.15, u * u), Math.cos(a) * 0.85).setLength(lerp(1.04, 1.5, u)).applyMatrix4(M);
      } else {
        d.v ??= new V(d.p.x, d.p.y, d.p.z).sub(v0.setFromMatrixPosition(M)).setY(0).normalize().multiplyScalar(r * 5);
        d.v.y -= 5.5 * dt;
        d.p.addScaledVector(d.v, dt);
      }
      const k = r * 0.36 * smooth(0, 0.2, d.t);
      m0.makeScale(k, k * (d.v ? 1.15 : lerp(0.75, 1, u)), k).setPosition(d.p);
      this.mesh.setMatrixAt(n++, m0);
    }
    this.list = this.list.filter((d) => d.p.y > floor + 0.002 && d.t < 3);
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Ears and tails cry the way they are sad. */
const glum = (m) => (m === "cry" ? "sad" : m);
/** gesture() for bodies without hands: how long each takes. */
const DEEDS = { nod: 0.85, no: 0.95, hop: 0.62, cheer: 1.3, gasp: 0.75, bow: 1.3, shake: 1.2, laugh: 1.4, hug: 1.8, wave: 1.5, cower: 1.5, think: 1.8 };
const SAME = { talk1: "nod", talk2: "nod", point: "nod", give: "bow", pet: "hug", shrug: "think", shh: "think", throw: "hop" };

/** What every pet can do, on top of any body class. */
const petLife = (Base) =>
  class extends Base {
    constructor(data, opts) {
      super(data, opts);
      Object.assign(this.puppet.u, { uDirty: { value: 0 }, uTall: { value: data.lo[1] + data.scale } });
      this.eat = 0; // 0..1 head down, chewing
      this.sniff = 0; // 0..1 busy nose
      this.dirty = 0; // 0..1 brown patches; ease it to 0 when washed
      this.petted = 0; // 0..1 somebody scratches it: leans in with its eyes shut
      this.e = { eat: 0, sniff: 0, dirty: 0, pet: 0, cry: 0 };
      this.trick = null;
      this.tricks = ["trick"];
      this.radius = opts.radius ?? 0.2;
      this.deed = null;
      this.touch = this.fuzz = this.deedGape = this.wingDeed = this.paw = 0;
      this.furBase = this.puppet.u.uFurLen?.value;
      // `tilt` may also be set from outside (shivering, swaying): that part stays, on top of our own.
      const move = this.animate,
        ext = { x: 0, y: 0, z: 0 },
        left = { x: 0, y: 0, z: 0 };
      this.animate = (dt) => {
        const T = this.tilt;
        for (const k in ext) if (T[k] !== left[k]) ext[k] = T[k];
        move.call(this, dt);
        T.set(T.x + ext.x, T.y + ext.y, T.z + ext.z);
        for (const k in left) left[k] = T[k];
      };
    }
    /** Colour of the eyelids: [left, right] or one for both. */
    lids(c) {
      this.puppet.eyes.forEach((m, i) => m.material.uniforms.uLid.value.set(Array.isArray(c) ? c[i] : c));
    }
    /** One happy trick. `playing` is true until it is over. */
    play(name = this.tricks[Math.floor(Math.random() * this.tricks.length)]) {
      this.trick = { name, t: 0 };
      return this;
    }
    get playing() {
      return !!this.trick;
    }
    /** nod, no, hop, cheer, gasp, bow, shake, laugh, hug, wave, cower, think, sit, or the name of a trick. */
    gesture(name, { speed = 1, hold = false } = {}) {
      if (name === "sit") this.sitting = this.satBy = true;
      else if (this.tricks.includes(name)) this.play(name);
      else if (DEEDS[SAME[name] ?? name]) this.deed = { name: SAME[name] ?? name, t: 0, c: 0, speed, hold, len: DEEDS[SAME[name] ?? name] };
      return this;
    }
    release(name) {
      if (this.satBy && (!name || name === "sit")) this.sitting = this.satBy = false;
      if (this.deed && (!name || this.deed.name === (SAME[name] ?? name))) this.deed.hold = false;
      return this;
    }
    stopGestures() {
      this.deed = null;
      return this.release();
    }
    get busy() {
      return !!this.trick || !!this.deed;
    }
    /** A light touch (a brush, a hand) counts as being petted for a moment. */
    hopStretch(force = 1) {
      super.hopStretch(force);
      if (force <= 0.6) this.touch = 1.2;
    }
    jiggle(name, o) {
      this.jiggles.push(new Dangle(this.j[name], o));
      return this;
    }
    /** How much of a mood is showing, eased 0..1. */
    mix(mood, rate = 7) {
      const k = (this.mixes ||= {});
      return (k[mood] = damp(k[mood] ?? 0, this.mood === mood ? 1 : 0, rate, this.dtNow ?? 0.016));
    }
    ease(dt) {
      this.dtNow = dt;
      const e = this.e;
      e.eat = damp(e.eat, this.eat, 6, dt);
      e.sniff = damp(e.sniff, this.sniff, 7, dt);
      e.dirty = damp(e.dirty, this.dirty, 3, dt);
      e.pet = damp(e.pet, Math.max(this.petted, this.touch > 0 ? 1 : 0), 6, dt);
      e.cry = damp(e.cry, this.mood === "cry" ? 1 : 0, 5, dt);
      this.touch = Math.max(0, this.touch - dt);
      this.fuzz = damp(this.fuzz, 0, 0.55, dt);
      this.puppet.u.uDirty.value = e.dirty;
      if (this.furBase) this.puppet.u.uFurLen.value = this.furBase * (1 - 0.3 * e.dirty + 0.6 * this.fuzz); // mud lies flat, a good shake makes a ball of fluff
      if (e.pet > 0.02) this.puppet.f.happy = Math.max(this.puppet.f.happy, e.pet);
      if (e.cry > 0.02) {
        // Swimming eyes that are squeezed shut with every sob
        const f = this.puppet.f,
          sob = this.sob();
        f.open = lerp(f.open, 0.86 - 0.7 * sob, e.cry);
        f.sparkle = Math.max(f.sparkle, e.cry);
        f.pupil = lerp(f.pupil, 1.25, e.cry);
        f.tilt = lerp(f.tilt, 0.42, e.cry);
      }
      if (e.cry > 0.3 || this.tears?.list.length) (this.tears ||= new Tears(this.puppet)).step(dt, e.cry, this.pos.y);
      else if (this.tears) this.tears.mesh.count = 0;
      this.tilt.set(0, 0, 0);
      if (this.trick) this.trick.t += dt;
    }
    /** Sobs come in waves: 0..1. */
    sob() {
      return Math.max(0, Math.sin(this.t * 8.4)) * smooth(-0.3, 0.2, Math.sin(this.t * 1.35));
    }
    /**
     * Movements of the whole animal that anybody may ask for: being petted, crying, and gesture(). Every body class
     * adds them after its own acting and before the feet are placed. Returns 0..1: how much it is in the air.
     */
    whole(dt) {
      const { e, t, deed: d } = this,
        j = this.j,
        b = j.body,
        h = j.head ?? b,
        n = j.neck ?? j.head ?? NOBODY,
        H = this.headHeight,
        F = this.puppet.f;
      let air = 0,
        gape = 0,
        wing = 0,
        paw = 0;
      const p = e.pet;
      if (p > 0.004) {
        // Leans into the hand, wherever that is
        const to = this.headLook.x > 0.04 ? 1 : -1,
          s = (this.petSide = damp(this.petSide ?? to, to, 4, dt)),
          rub = Math.sin(t * 7.2);
        b.rotation.z -= s * (0.1 + 0.03 * rub) * p;
        b.position.x += s * (0.05 + 0.012 * rub) * H * p;
        n.rotation.x -= 0.16 * p;
        n.rotation.z -= s * 0.1 * p;
        h.rotation.z -= s * (0.24 + 0.09 * rub) * p;
        h.rotation.x -= 0.08 * p;
      }
      const c = e.cry;
      if (c > 0.004) {
        const sob = this.sob(),
          bent = clamp((this.gait?.meal?.neck ?? 0.5) * 1.7, 0.8, 1.7); // long necks hang lower
        b.position.y -= 0.05 * H * c;
        b.scale.y *= 1 + 0.04 * sob * c;
        n.rotation.x += (0.36 * bent - 0.05 * sob) * c;
        h.rotation.x += (0.2 - 0.16 * sob) * c;
        h.position.y += 0.03 * H * sob * c;
        h.rotation.z += 0.07 * Math.sin(t * 1.35 + 1) * c;
        gape = 0.22 * sob * c;
      }
      if (d) {
        d.t += dt * d.speed;
        d.c += dt * d.speed;
        if (d.hold && d.t > d.len * 0.55) d.t = d.name === "hop" || d.name === "cheer" ? d.t - d.len * 0.5 : d.len * 0.55;
        const T = d.t,
          C = d.c,
          on = bell(T, d.len, 0.14, 0.24);
        const jump = (at, len, high) => {
          const u = (T - at) / len,
            cr = bell(T - at + 0.12, 0.16, 0.08, 0.06) + bell(T - at - len, 0.24, 0.05, 0.17);
          b.position.y -= cr * 0.13 * H;
          b.scale.y *= 1 - 0.1 * cr;
          if (u <= 0 || u >= 1) return 0;
          this.offset.y += Math.sin(u * Math.PI) * high * H * this.scaleNow;
          b.rotation.x -= 0.22 * Math.cos(u * Math.PI);
          air = Math.max(air, bell(u, 1, 0.2));
          return u;
        };
        if (d.name === "nod") {
          const q = Math.sin(C * 15 - 1);
          h.rotation.x += (0.1 + 0.26 * q) * on;
          n.rotation.x += 0.1 * Math.sin(C * 15 - 0.4) * on;
        } else if (d.name === "no") {
          h.rotation.y += 0.5 * Math.sin(C * 14) * on;
          n.rotation.y += 0.14 * Math.sin(C * 14 + 0.5) * on;
          b.rotation.y -= 0.05 * Math.sin(C * 14 - 0.4) * on;
        } else if (d.name === "hop") jump(0.13, 0.32, 0.6);
        else if (d.name === "cheer") {
          const a = jump(0.13, 0.34, 0.42),
            q = jump(0.64, 0.38, 0.6);
          b.rotation.y += (Math.sin(a * Math.PI) - Math.sin(q * Math.PI)) * 0.4;
          b.rotation.z += (Math.sin(a * Math.PI) - Math.sin(q * Math.PI)) * 0.14;
          h.rotation.x -= 0.3 * on;
          gape = 0.55 * on;
          wing = on;
          F.happy = Math.max(F.happy, on);
        } else if (d.name === "gasp") {
          jump(0.04, 0.24, 0.36);
          b.position.z -= 0.13 * H * on;
          n.rotation.x -= 0.26 * on;
          gape = 0.6 * on;
          wing = 0.8 * bell(T, 0.4, 0.05, 0.2);
          F.open = Math.max(F.open, 1 + 0.4 * on);
          F.pupil = Math.min(F.pupil, 1 - 0.35 * on);
        } else if (d.name === "bow") {
          b.rotation.x += 0.36 * on;
          b.position.y -= 0.05 * H * on;
          n.rotation.x -= 0.06 * on;
          h.rotation.x += 0.24 * on;
          for (const f of this.feet ?? []) if (f.front && this.feet.length > 2) f.add.z += 0.2 * H * on;
        } else if (d.name === "shake") {
          // From the nose to the tail, and water everywhere
          if (!d.a && T > 0.1) (d.a = true), this.onShake?.();
          this.fuzz = Math.max(this.fuzz, smooth(0.3, 0.9, T));
          const q = 38;
          h.rotation.z += 0.42 * Math.sin(C * q) * on;
          n.rotation.z += 0.12 * Math.sin(C * q - 0.5) * on;
          b.rotation.z += 0.2 * Math.sin(C * q - 1.3) * on;
          b.rotation.y += 0.08 * Math.sin(C * q - 1.8) * on;
          b.position.y -= 0.05 * H * on;
          F.open *= 1 - 0.95 * on;
          wing = 0.35 * on;
        } else if (d.name === "laugh") {
          const q = Math.sin(C * 21);
          h.rotation.x -= (0.24 + 0.08 * q) * on;
          b.position.y += (0.5 + 0.5 * q) * 0.035 * H * on;
          b.rotation.z += 0.06 * Math.sin(C * 10.5) * on;
          gape = (0.35 + 0.2 * q) * on;
          F.happy = Math.max(F.happy, on);
        } else if (d.name === "hug") {
          b.position.z += 0.16 * H * on;
          b.rotation.x -= 0.08 * on;
          n.rotation.x -= 0.2 * on;
          h.rotation.z += (0.3 + 0.1 * Math.sin(C * 5)) * on;
          F.happy = Math.max(F.happy, on);
        } else if (d.name === "wave") {
          paw = on;
          this.pawTo = Math.sin(C * 14);
          b.rotation.z -= 0.1 * on;
          h.rotation.z += 0.14 * on;
        } else if (d.name === "cower") {
          b.position.y -= 0.16 * H * on;
          b.rotation.z += 0.02 * Math.sin(C * 55) * on;
          n.rotation.x += 0.24 * on;
          h.rotation.x += 0.16 * on;
        } else if (d.name === "think") {
          h.rotation.z += 0.36 * on;
          h.rotation.y += 0.2 * Math.sin(C * 1.7) * on;
        }
        if (T >= d.len) this.deed = null;
      }
      this.deedGape = gape;
      this.wingDeed = damp(this.wingDeed, wing, 18, dt);
      this.paw = paw;
      if (paw > 0.01)
        for (const f of this.feet ?? [])
          if (f.k === "FR") {
            f.add.y += (0.46 + 0.07 * this.pawTo) * H * paw;
            f.add.z += 0.24 * H * paw;
            f.add.x -= 0.1 * H * paw * (1 + this.pawTo);
            f.pitch += (0.5 + 0.5 * this.pawTo) * paw;
          }
      return air;
    }
    /** How far the mouth is open: voice, chewing, or a mood. */
    gape(dt, extra = 0, chew = 0.3) {
      const m = this.mood;
      return Math.max(0, (this.jawNow ||= new Spring(0, 420, 24)).step(dt, Math.max(this.puppet.talk * 0.55, (this.chew ?? 0) * chew, m === "scared" || m === "surprised" ? 0.16 : m === "joy" ? 0.24 : 0, extra, this.deedGape)));
    }
    /** Eyebrow joints follow the face. */
    brows(k = 0.11, turn = -0.8) {
      const f = this.puppet.f;
      for (const s of TWO) (this.j[`brow${s}`].position.y += f.browY * k), (this.j[`brow${s}`].rotation.z += sgn(s) * f.browT * turn);
    }
    /** Random small events (ear flicks, looks): true about `rate` times a second. */
    now(rate, dt) {
      return Math.random() < rate * dt;
    }
  };

/**
 * Legs (four by default, birds have two) that stand still when they touch the ground. Joints: body, chest, neck, head, tail1..,
 * and per leg leg/shin/paw + FL FR BL BR. gait: walk, trot, gallop (m/s where each has taken over),
 * step (cycle length slow, fast), lift, bounce, rock. pose.sit / pose.lie: y, z, pitch, chest, neck,
 * F [x, y, z, pitch], B [...] = where the feet go. gait.sink = how far a landing may press the body down.
 */
class Fourfoot extends petLife(Quadruped) {
  constructor(data, opts) {
    super(data, opts);
    this.gait = { walk: 0.35, trot: 1.1, gallop: 3.2, step: [0.24, 1.05], duty: [0.66, 0.5, 0.26], lift: [0.03, 0.07], bounce: 0.012, rock: 0.2, stroke: 0.2, ...(opts.gait ?? {}) };
    this.posed = { sit: { y: -0.06, z: 0, pitch: -0.6, chest: -0.1, neck: 0.5, F: [0, 0, 0, 0], B: [0, 0, 0, 0] }, lie: { y: -0.12, z: 0, pitch: 0, chest: 0, neck: 0, F: [0, 0, 0.1, 0], B: [0, 0, 0.05, 0] }, ...(opts.pose ?? {}) };
    this.feet = (opts.legs ?? ["FL", "FR", "BL", "BR"]).map((k) => {
      const [leg, shin, paw] = ["leg", "shin", "paw"].map((n) => this.j[n + k]);
      return { k, front: k[0] !== "B", sg: k.endsWith("L") ? 1 : -1, leg, shin, paw, at: paw.userData.bind, add: new V(), pitch: 0 };
    });
    this.tuck = 0;
    this.stand = 1; // 1 = feet on the ground, 0 = tucked up (jumping)
  }
  /** When in the cycle (0..1) each foot comes down. */
  footfall(k, trot, run) {
    if (k === "FL") return 0;
    if (k === "FR") return lerp(0.5, 0.12, run);
    return k === "BL" ? lerp(lerp(0.75, 0.5, trot), 0.5, run) : lerp(lerp(0.25, 0, trot), -0.38, run);
  }
  solve(f, target, pitch) {
    const { leg, shin, paw } = f;
    rel(leg.parent, m0);
    m1.copy(m0).invert();
    const La = v0.copy(shin.userData.rest).length(),
      Lb = v1.copy(paw.userData.rest).length();
    v0.normalize();
    v1.normalize();
    const t = v2.copy(target).applyMatrix4(m1).sub(leg.position),
      d = clamp(t.length(), Math.abs(La - Lb) + 0.004, (La + Lb) * 0.998);
    t.normalize();
    // Elbows bend backwards, knees forwards
    const p = v3.set(f.sg * (f.bow ?? 0.05), 0, f.front ? -1 : 1).transformDirection(m1);
    p.addScaledVector(t, -p.dot(t)).normalize();
    const al = (La * La + d * d - Lb * Lb) / (2 * d),
      h = Math.sqrt(Math.max(0, La * La - al * al)),
      e = v4.copy(t).multiplyScalar(al).addScaledVector(p, h);
    leg.quaternion.setFromUnitVectors(v0, v5.copy(e).normalize());
    t.multiplyScalar(d).sub(e).applyQuaternion(q0.copy(leg.quaternion).invert()).normalize();
    shin.quaternion.setFromUnitVectors(v1, t);
    m0.decompose(v5, q0, v4);
    q0.multiply(leg.quaternion).multiply(shin.quaternion).invert();
    paw.quaternion.copy(q0).multiply(q1.setFromEuler(e0.set(pitch, 0, 0)));
  }
  animate(dt) {
    const j = this.j,
      g = this.gait,
      t = this.t,
      speed = this.speed / this.size;
    this.rest();
    this.ease(dt);
    const move = (this.move = damp(this.move, smooth(0.03, 0.3, speed), 14, dt)),
      run = (this.run = damp(this.run, Math.max(smooth(g.trot, g.gallop, speed), g.bound ? move * 0.8 : 0), 6, dt)),
      trot = smooth(g.walk, g.trot, speed),
      calm = move < 0.25 && this.grounded && !this.trick;
    this.sit = damp(this.sit, this.sitting && !this.lying && calm ? 1 : 0, 5.5, dt);
    this.lie = damp(this.lie, this.lying && calm ? 1 : 0, 5, dt);
    if (this.sit < 0.002) this.sit = 0;
    if (this.lie < 0.002) this.lie = 0;
    const cyc = lerp(g.step[0], g.step[1], smooth(0, g.gallop * 1.15, speed)),
      old = this.phase;
    this.phase = (this.phase + (dt * speed * TAU) / cyc) % TAU;
    if (move > 0.4 && Math.floor((this.phase / TAU) * 2) !== Math.floor((old / TAU) * 2)) this.onStep?.();
    const P = this.phase,
      p = P / TAU,
      air = (this.airNow = damp(this.airNow ?? 0, this.grounded ? 0 : 1, 16, dt)),
      go = move * (1 - air),
      S = this.posed.sit,
      Z = this.posed.lie,
      sit = this.sit,
      lie = this.lie,
      e = this.e;
    const breath = Math.sin(t * lerp(2.4, 1.3, lie)) * (1 - move);
    // Body
    const b = j.body,
      flex = run * Math.cos(P - 0.44 * TAU) * go;
    b.position.y += Math.max(-(g.sink ?? 9), (g.bounce * Math.cos(2 * P) * trot * (1 - run) + g.bounce * run * (2.2 * Math.cos(P - 0.94 * TAU) + 0.9 * Math.cos(2 * P + 0.6))) * go - g.bounce * 0.5 * go);
    b.position.y += sit * S.y + lie * Z.y + (1 - sit - lie) * breath * 0.0012;
    b.position.z += sit * S.z + lie * Z.z;
    this.roll.step(dt, clamp(-this.turnRate * 0.05 * (0.3 + run), -0.35, 0.35));
    this.lean.step(dt, clamp(this.accel * -0.012, -0.22, 0.22));
    b.rotation.set(run * g.rock * Math.cos(P - 0.2 * TAU) * go - 0.4 * flex * g.rock + sit * S.pitch + lie * Z.pitch + this.lean.x + clamp(-this.vy * 0.07, -0.5, 0.5) * air, Math.sin(P) * 0.05 * go * (1 - run), this.roll.x + Math.sin(P) * 0.045 * go * (1 - run));
    b.scale.set(1 + breath * 0.014, 1 + breath * 0.02, 1 - 0.05 * flex);
    const c = j.chest;
    c.rotation.set(flex * g.rock * 1.1 + sit * S.chest + lie * Z.chest, -Math.sin(P) * 0.09 * go * (1 - run) + this.headLook.x * 0.18 * (1 - move), 0);
    // Head: stays level while the body rocks
    const n = j.neck,
      h = j.head,
      free = 1 - e.eat;
    n.rotation.set(-(b.rotation.x + c.rotation.x) * 0.72 * (1 - sit) * (1 - lie) + sit * S.neck + lie * Z.neck + this.headLook.y * 0.45 * free + breath * 0.012, this.headLook.x * 0.42 * free, 0);
    h.rotation.set(this.headLook.y * 0.5 * free + Math.cos(2 * P + 0.8) * 0.04 * go, this.headLook.x * 0.45 * free, -this.roll.x * 0.6 + Math.sin(t * 0.8) * 0.025);
    // Dinner, and interesting smells
    const pk = t % 2.7,
      peek = this.pecks ? bell(pk - 1.7, 1, 0.16, 0.16) : 0,
      M = g.meal ?? { y: -0.035, pitch: 0.34, chest: 0.2, neck: 0.55, head: 0.2 },
      low = Math.max(e.eat * (1 - 0.95 * peek) * (this.pecks ? 0.84 + 0.16 * Math.sin(t * 21) : 1), e.sniff * 0.62) * (1 - sit * 0.7) * (1 - lie);
    b.position.y += M.y * low;
    b.rotation.x += M.pitch * low;
    c.rotation.x += M.chest * low;
    n.rotation.x += M.neck * low;
    h.rotation.x += M.head * low;
    const wh = e.sniff * (0.4 + 0.6 * smooth(-0.3, 0.3, Math.sin(t * 1.9)));
    h.rotation.x += Math.sin(t * 23) * 0.022 * wh;
    n.rotation.y += Math.sin(t * 1.1) * 0.22 * e.sniff;
    this.chew = e.eat * (0.5 + 0.5 * Math.sin(t * 13)) * smooth(-0.6, 0, Math.sin(t * 1.3));
    h.rotation.x += Math.sin(t * 6.5) * 0.035 * e.eat;
    this.wagPhase = (this.wagPhase ?? 0) + dt * (3 + this.wag * 17);
    for (let i = 1; j[`tail${i}`]; i++) {
      j[`tail${i}`].rotation.y += Math.sin(this.wagPhase - i * 0.7) * (0.06 + this.wag * 0.36);
      j[`tail${i}`].rotation.x += Math.sin(t * 1.4 - i * 0.6) * 0.05 + run * 0.14 * go;
    }
    // Feet
    const duty = lerp(lerp(g.duty[0], g.duty[1], trot), g.duty[2], run),
      st = Math.min(cyc * duty, g.stroke * (1 + 0.5 * run)),
      lift = lerp(g.lift[0], g.lift[1], run);
    for (const f of this.feet) {
      const u = fract(p - this.footfall(f.k, trot, run) + 1),
        q = f.front ? S.F : S.B,
        w = f.front ? Z.F : Z.B;
      let z, y, pitch;
      if (u < duty) {
        const k = u / duty;
        z = st * (0.5 - k);
        y = 0;
        pitch = 0.75 * smooth(0.65, 1, k) - 0.12 * smooth(0.12, 0, k);
        y += 0.012 * smooth(0.65, 1, k);
      } else {
        const k = (u - duty) / (1 - duty);
        z = st * (smooth(0, 0.92, k) - 0.5);
        y = lift * Math.sin(Math.PI * k ** 0.85) + 0.012 * smooth(0.3, 0, k);
        pitch = lerp(0.75, 1.15, smooth(0, 0.35, k)) * smooth(0.95, 0.4, k) - 0.12 * smooth(0.6, 1, k);
      }
      f.add.set((sit * q[0] + lie * w[0]) * f.sg, y * go + sit * q[1] + lie * w[1], z * go + sit * q[2] + lie * w[2] + run * go * (f.front ? 0.02 : -0.02));
      f.pitch = pitch * go + sit * q[3] + lie * w[3];
    }
    this.stand = 1;
    this.act?.(dt);
    this.stand = Math.min(this.stand, 1 - this.whole(dt));
    // In the air they stretch out going up and reach for the ground coming down
    const tk = Math.max(air, 1 - this.stand),
      rise = clamp(this.vy / 3, -1, 1) * air;
    rel(b, mb); // (solve() needs m0 and m1)
    for (const f of this.feet) {
      v5.copy(f.at).add(f.add);
      if (tk > 0.005) {
        const bd = b.userData.bind,
          q = this.opts.tuck;
        if (q) v4.set(f.at.x, f.at.y - bd.y + q[0], f.at.z - bd.z + q[1]).applyMatrix4(mb);
        else v4.set(f.at.x * 1.1, f.at.y - bd.y + (f.front ? 0.055 : 0.035), f.at.z - bd.z + (f.front ? 0.06 + 0.02 * rise : -0.05 - 0.03 * rise)).applyMatrix4(mb);
        if (this.paddle) v4.z += Math.sin(this.beatFeet + (f.sg > 0 ? 0 : Math.PI)) * this.paddle;
        v5.lerp(v4, tk);
        f.pitch = lerp(f.pitch, q ? 1.4 : f.front ? 0.5 : 1.0, tk);
      }
      this.solve(f, v5.clone(), f.pitch);
    }
    this.dress?.(dt);
  }
}

// ==============================================================================================
// Bølle
// ==============================================================================================
const BOELLE_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10 || alb.r > alb.b * 1.75) return alb;
    float w = (texture2D(uNoise, p.xy * 3.4 + p.z * 2.3).a - 0.5) * 0.030, e = 0.0035; vec3 black = vec3(0.022, 0.019, 0.026), tan_ = vec3(0.42, 0.150, 0.036), c = alb;
    bool ear = p.y > 0.462 && abs(p.x) > 0.045;
    if (p.z < -0.02 || p.y < 0.33) { // body: a saddle, a spot on the hip, the root of the tail
      float s = min(blob(p, vec3(0.030, 0.320, -0.030), vec3(0.085, 0.070, 0.075)), blob(p, vec3(-0.060, 0.265, -0.135), vec3(0.055, 0.060, 0.050))) + w; s = min(s, blob(p, vec3(0.0, 0.330, -0.205), vec3(0.05, 0.052, 0.045)) + w);
      c = mix(c, tan_, on(s - 0.010, e * 1.4) * 0.85); c = mix(c, black, on(s, e));
    }
    if (p.y > 0.33 && p.z > -0.02 || ear) { // head: a black mask over one eye, tan over the other
      float l = blob(p, vec3(0.088, 0.450, 0.150), vec3(0.074, 0.088, 0.115)) + w * 0.7, r = blob(p, vec3(-0.098, 0.462, 0.125), vec3(0.072, 0.080, 0.090)) + w * 0.7;
      if (ear) { l = min(l, p.x > 0.0 ? -0.01 : 1.0); r = min(r, p.x < 0.0 ? -0.01 : 1.0); }
      c = mix(c, tan_, on(l - 0.011, e * 1.3)); c = mix(c, black, on(l, e)); c = mix(c, tan_, on(r, e)); c = mix(c, black, on(r + 0.030 + w, e) * step(0.47, p.y));
      if (p.y < 0.470 && p.z > 0.19) c = mix(c, tan_, on(blob(p, vec3(0.043, 0.463, 0.224), vec3(0.020, 0.0095, 0.03)), 0.003));
      vec2 q = vec2(abs(p.x) - 0.020, p.y - 0.376); if (p.z > 0.262) { q = fract(q * 95.0) - 0.5; c = mix(c, black, on(length(q) - 0.17, 0.09) * 0.75 * step(p.y, 0.392) * step(0.366, p.y)); }
    }
    vec2 g = p.zy * 62.0 + p.x * 20.0; float h = hash12(floor(g)); if (p.y < 0.17) c = mix(c, vec3(0.10, 0.075, 0.07), step(0.83, h) * on(length(fract(g) - 0.5) - 0.24, 0.1) * 0.7);
    return muddy(c, p);
  }
`;

export class Boelle extends Fourfoot {
  constructor(data, opts = {}) {
    super(data, {
      name: "boelle",
      pattern: BOELLE_PATTERN,
      furDense: 1.7,
      furClump: 2.4,
      furRoot: 0.84,
      headHeight: 0.42,
      radius: 0.2,
      gait: { walk: 0.3, trot: 0.9, gallop: 3.0, step: [0.2, 0.95], lift: [0.03, 0.06], bounce: 0.016, rock: 0.32, stroke: 0.155, meal: { y: -0.06, pitch: 0.42, chest: 0.36, neck: 0.38, head: 0.08 } },
      pose: {
        sit: { y: -0.088, z: -0.012, pitch: -0.72, chest: 0.12, neck: 0.42, F: [0, 0, -0.03, 0], B: [0.03, 0, 0.075, 0] },
        lie: { y: -0.142, z: 0, pitch: -0.02, chest: -0.06, neck: 0.02, F: [0.006, -0.012, 0.085, 0.0], B: [0.045, -0.02, 0.09, 0] },
      },
      ...opts,
    });
    this.wag = 0.6;
    this.pant = 0;
    this.barkT = 9;
    this.jawNow = new Spring(0, 420, 24);
    this.tongueOut = 0;
    this.earMood = { up: 0, back: 0 };
    this.flick = { L: 9, R: 9 };
    this.jiggle("earL2", { tip: [0.02, 0.06, 0], k: 420, c: 12, max: 0.5 }).jiggle("earR2", { tip: [-0.015, -0.01, 0.06], k: 190, c: 7, g: 2, max: 1 });
    this.jiggle("tail2", { tip: [0, 0.06, -0.01], k: 300, c: 9, max: 0.7 }).jiggle("tail3", { tip: [0, 0.05, 0.01], k: 260, c: 8, max: 0.8 });
    this.jiggle("tag", { tip: [0, -0.03, 0.01], k: 130, c: 4, g: 3, max: 1 }).jiggle("tongue2", { tip: [0, -0.006, 0.04], k: 200, c: 8, g: 5, max: 1 });
    this.feel("happy");
  }
  /** One bark: jaw, chest and paws. onBark() is called on the snap. */
  bark() {
    this.barkT = 0;
    this.onBark?.();
    return this;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      b = j.body,
      m = this.mood;
    // The tail wags the dog
    const glad = m === "sad" || m === "scared" || m === "cry" ? 0 : m === "asleep" || m === "sleepy" ? 0.1 : 1,
      wag = (this.wagNow = damp(this.wagNow ?? 0.5, this.wag * glad, 6, dt)),
      sw = Math.sin(this.wagPhase + 0.9),
      A = wag * (0.3 + 0.7 * wag) * (1 - this.move * 0.55) * (1 - this.lie * 0.5);
    b.rotation.y += sw * 0.24 * A;
    j.chest.rotation.y -= sw * 0.36 * A;
    b.rotation.z += Math.cos(this.wagPhase + 0.9) * 0.06 * A;
    j.neck.rotation.y += sw * 0.14 * A;
    b.position.x -= sw * 0.012 * A;
    j.tail1.rotation.x += (glad ? 0 : -1.15) - 0.25 * this.run + 0.3 * wag;
    j.tail1.rotation.y += sw * 0.32 * wag;
    const f = this.trick;
    if (f) {
      const T = f.t,
        bow = bell(T, 0.85, 0.2, 0.18),
        up = T > 0.95 && T < 1.5 ? (T - 0.95) / 0.55 : 0,
        cr = bell(T - 0.74, 0.26, 0.12, 0.08) + bell(T - 1.48, 0.34, 0.06, 0.24);
      b.rotation.x += bow * 0.52 - (up ? Math.cos(up * Math.PI) * 0.3 : 0);
      b.position.y -= bow * 0.018 + cr * 0.05;
      j.chest.rotation.x += bow * 0.1;
      j.neck.rotation.x -= bow * 0.62;
      for (const k of this.feet) if (k.front) k.add.z += bow * 0.075;
      this.offset.y = up ? Math.sin(up * Math.PI) * 0.3 : 0;
      this.tilt.y = -TAU * ease.inOut(clamp(up || (T >= 1.5 ? 1 : 0))) * (T >= 1.5 ? 0 : 1);
      this.stand = up ? 1 - bell(up, 1, 0.2) : 1;
      this.wagNow = 1;
      if (T > 0.95 && !f.a) (f.a = true), this.hopStretch(0.8);
      if (T > 1.5 && !f.b) (f.b = true), this.land(0.9);
      if (T > 1.72 && !f.c) (f.c = true), this.bark();
      if (T > 2.05) (this.trick = null), (this.offset.y = 0);
    } else this.offset.y = 0;
    // That one spot, and the hind leg starts running by itself
    if (this.e.pet > 0.4 && !this.lie)
      for (const k of this.feet) if (k.k === "BR") k.add.set(-0.02 * this.e.pet, (0.045 + 0.024 * Math.sin(t * 40)) * this.e.pet, (0.05 + 0.03 * Math.cos(t * 40)) * this.e.pet), (k.pitch = 0.5);
    // Barking lifts the front paws
    this.barkT += dt;
    const bk = bell(this.barkT, 0.24, 0.05, 0.16);
    j.neck.rotation.x -= bk * 0.3;
    j.chest.rotation.x -= bk * 0.12;
    b.position.z += bk * 0.02;
    for (const k of this.feet) if (k.front) k.add.y += bk * 0.02;
    // Curious heads tilt
    const q = Math.sin(t * 0.43 + 1) * Math.sin(t * 0.29);
    this.cock = damp(this.cock ?? 0, (m === "surprised" ? 0.42 : q > 0.45 ? 0.34 : q < -0.45 ? -0.34 : 0) * (1 - this.move) * (1 - this.e.eat), 9, dt);
    j.head.rotation.z += this.cock;
    // Mouth
    const tired = smooth(2, 4, this.speed) + (m === "happy" || m === "joy" ? 0.7 : 0);
    this.pant = damp(this.pant, m === "asleep" || m === "sad" || m === "scared" || this.e.eat > 0.3 || this.e.sniff > 0.4 ? 0 : clamp(tired), 1.6, dt);
    const open = Math.max(this.pant * (0.24 + 0.07 * Math.sin(t * 24)), this.chew * 0.3, bk * 0.62, this.deedGape, this.puppet.talk * 0.55, m === "scared" || m === "surprised" ? 0.14 : 0, this.holds ? 0.3 : 0);
    j.jaw.rotation.x += Math.max(0, this.jawNow.step(dt, open));
    b.scale.y *= 1 + Math.sin(t * 24) * 0.008 * this.pant;
    this.tongueOut = damp(this.tongueOut, this.pant > 0.25 && !this.holds ? 1 : 0, 9, dt);
    const T = this.tongueOut;
    j.tongue.scale.set(lerp(0.7, 1, T), 1, lerp(0.35, 1, T));
    j.tongue.rotation.set(0.22 * T, 0.16 * T, 0.12 * T);
    j.tongue2.rotation.x += 0.7 * T;
    j.tongue2.scale.setScalar(Math.max(0.02, T));
    // Nose
    j.nose.position.y += Math.sin(t * 27) * 0.0022 * Math.max(this.e.sniff, 0.25 * smooth(0.5, 0.9, Math.sin(t * 0.8)));
    j.nose.rotation.x += Math.sin(t * 27 + 1) * 0.08 * this.e.sniff;
    // Ears and eyebrows do the talking
    const E = this.earMood,
      go = { sad: [-0.75, 0.5], cry: [-0.8, 0.5], scared: [-0.55, 0.9], asleep: [-0.5, 0.2], sleepy: [-0.4, 0.1], surprised: [0.3, -0.25], angry: [0, 0.5], joy: [0.05, 0.3], love: [-0.3, 0.35] }[m] ?? [0, 0];
    E.up = damp(E.up, go[0], 10, dt);
    E.back = damp(E.back, go[1] + this.run * 0.55, 10, dt);
    for (const s of TWO) {
      this.flick[s] += dt;
      if (this.now(0.22, dt)) this.flick[s] = 0;
      const k = bell(this.flick[s], 0.28, 0.06, 0.2) * 0.5;
      j[`ear${s}`].rotation.z += sgn(s) * (E.up * 0.9 - k);
      j[`ear${s}`].rotation.x += -E.back * 0.7;
      j[`ear${s}`].rotation.y += sgn(s) * (0.25 * Math.sin(t * 0.6 + sgn(s)) - E.back * 0.5);
      const a = this.puppet.f;
      j[`brow${s}`].position.y += a.browY * 0.11 + (Math.sin(t * 0.7 + (s === "L" ? 0 : 2)) > 0.86 ? 0.005 : 0);
      j[`brow${s}`].rotation.z += sgn(s) * a.browT * -0.8;
    }
  }
}

// ==============================================================================================
// Nulle
// ==============================================================================================
const NULLE_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10) return alb;
    float w = (texture2D(uNoise, p.xy * 2.0 + p.z * 1.4).a - 0.5); vec3 cream = vec3(0.86, 0.70, 0.50), c = alb;
    bool ear = abs(p.x) > 0.112 && p.y > 0.12 && p.z > 0.03;
    if (lum(alb) < 0.5 && !ear) {
      c *= 0.90 + 0.5 * w + 0.35 * smoothstep(0.30, 0.05, p.y) * 0.5;
      float belly = blob(p, vec3(0.0, 0.085, 0.085), vec3(0.082, 0.115, 0.075)) + w * 0.02; c = mix(c, cream, on(belly, 0.012));
      if (p.y > 0.2) { float ch = min(blob(p, vec3(0.0, 0.212, 0.165), vec3(0.070, 0.036, 0.06)), blob(vec3(abs(p.x), p.yz), vec3(0.059, 0.284, 0.15), vec3(0.042, 0.042, 0.03))) + w * 0.012; c = mix(c, cream, on(ch, 0.009) * 0.9); c = mix(c, cream, on(blob(p, vec3(0.0, 0.318, 0.165), vec3(0.0085, 0.032, 0.03)), 0.006) * 0.8); }
      if (p.y < 0.05) c = mix(c, cream, smoothstep(0.050, 0.030, p.y + w * 0.02) * 0.8);
    }
    if (ear) c *= 0.62 + 0.38 * smoothstep(0.13, 0.30, p.y);
    return muddy(c, p);
  }
`;

export class Nulle extends Fourfoot {
  constructor(data, opts = {}) {
    super(data, {
      name: "nulle",
      pattern: NULLE_PATTERN,
      furDense: 1.25,
      furClump: 1.9,
      furRoot: 0.66,
      headHeight: 0.29,
      radius: 0.18,
      gait: { bound: true, walk: 0.2, trot: 0.6, gallop: 2.6, step: [0.3, 0.95], duty: [0.42, 0.4, 0.3], lift: [0.03, 0.05], bounce: 0.022, rock: 0.3, stroke: 0.13, meal: { y: -0.02, pitch: 0.14, chest: 0.2, neck: 0.28, head: 0.06 } },
      pose: {
        sit: { y: 0.004, z: -0.03, pitch: -0.62, chest: -0.12, neck: 0.62, F: [-0.012, 0.115, 0.035, 0.9], B: [0.006, 0, 0.0, 0] },
        lie: { y: -0.052, z: 0, pitch: 0.02, chest: 0.05, neck: -0.05, F: [0.0, -0.012, 0.05, 0], B: [0.03, -0.008, -0.01, 0.1] },
      },
      ...opts,
    });
    this.wag = 0.25;
    this.lids("#cda678");
    this.earUp = new Spring(0, 120, 10);
    this.next = 2;
    this.wash = 0;
    this.tricks = ["binky"];
    for (const s of TWO) this.jiggle(`ear2${s}`, { tip: [sgn(s) * 0.03, -0.08, 0.01], k: 150, c: 7, g: 1, max: 1.5, air: 0.5 }).jiggle(`ear3${s}`, { tip: [0, -0.09, 0.005], k: 110, c: 5.5, g: 1.5, max: 1.3, air: 0.5 });
    this.jiggle("tuft", { tip: [0, 0.04, 0], k: 300, c: 9, max: 0.6 }).jiggle("tail1", { tip: [0, 0.01, -0.04], k: 320, c: 10, max: 0.5 });
  }
  footfall(k) {
    return { FL: 0, FR: 0.07, BL: 0.44, BR: 0.44 }[k];
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      m = glum(this.mood),
      b = j.body,
      f = this.trick;
    let ears = { surprised: 1.5, scared: -0.12, joy: 0.45, angry: 0.3, happy: 0.12 }[m] ?? 0,
      fan = 0;
    this.offset.y = 0;
    if (f) {
      // A binky: rabbits jump and twist in the air when life is good
      const T = f.t % 0.92,
        n = Math.floor(f.t / 0.92),
        d = n % 2 ? -1 : 1,
        cr = bell(T, 0.24, 0.12, 0.1) + bell(T - 0.72, 0.2, 0.04, 0.15),
        up = clamp((T - 0.2) / 0.52);
      b.position.y -= cr * 0.035;
      if (up > 0 && up < 1) {
        const a = Math.sin(up * Math.PI);
        this.offset.y = a * 0.27;
        this.stand = 1 - bell(up, 1, 0.18);
        this.tilt.y = d * Math.sin(up * TAU) * 0.75;
        this.tilt.z = -d * a * 0.42;
        b.rotation.x += lerp(-0.55, 0.5, up);
        b.rotation.y += d * Math.sin(up * TAU + 0.6) * 0.55;
        j.chest.rotation.y -= d * Math.sin(up * TAU) * 0.6;
        for (const k of this.feet) if (!k.front) k.add.z -= 0.1 * a;
        ears = 1.1 * a;
        fan = 1;
      }
      if (T > 0.2 && T < 0.4 && f.n !== n) (f.n = n), this.hopStretch(0.9);
      if (T > 0.7 && f.l !== n) (f.l = n), this.land(0.9);
      if (f.t > 1.84) this.trick = null;
    }
    // Ears: heavy, soft, and lifted when something is interesting
    this.next -= dt;
    if (this.next < 0) (this.next = 2.5 + Math.random() * 5), (this.perk = { s: Math.random() < 0.5 ? "L" : "R", t: 0, v: Math.random() < 0.35 ? 1.35 : 0.5 });
    if (this.perk && (this.perk.t += dt) > 1.1) this.perk = null;
    const melt = this.e.pet; // a petted rabbit turns into butter
    b.position.y -= 0.02 * melt * (1 - this.sit) * (1 - this.lie);
    b.scale.x *= 1 + 0.05 * melt;
    b.position.y += Math.sin(t * 90) * 0.0006 * melt;
    const up = this.earUp.step(dt, lerp(ears, -0.12, melt));
    for (const s of TWO) {
      const g = sgn(s),
        p = this.perk?.s === s ? bell(this.perk.t, 1.1, 0.16, 0.5) * this.perk.v * (1 - this.move) : 0;
      j[`ear${s}`].rotation.z += g * (up + p) + g * 0.04 * Math.sin(t * 1.3 + g);
      j[`ear${s}`].rotation.x += fan * Math.sin(t * 30 + g) * 0.2 - this.run * 0.25;
      j[`ear2${s}`].rotation.z += g * (up + p) * 0.35;
      if (m === "sad" || m === "scared") j[`ear${s}`].rotation.y += -g * 0.35;
    }
    // Sitting up like somebody waiting for a carrot: paws dangle and paddle
    if (this.sit > 0.01) for (const k of this.feet) if (k.front) k.add.y += Math.sin(t * 5 + (k.sg > 0 ? 0 : 1.4)) * 0.004 * this.sit;
    // The nose
    const busy = Math.max(0.35 + 0.65 * smooth(-0.5, 0.2, Math.sin(t * 0.9)), this.e.sniff) * (m === "asleep" ? 0.15 : 1),
      q = Math.sin(t * (this.e.sniff > 0.3 ? 46 : 36)) * busy;
    j.nose.position.y += q * 0.0026;
    j.nose.rotation.x += q * 0.16;
    j.nose.scale.set(1 + q * 0.07, 1 - q * 0.07, 1);
    // Chewing goes sideways
    const e = this.e.eat,
      c = t * 21;
    j.jaw.position.y -= this.gape(dt, 0, 0) * 0.035 + e * (0.5 + 0.5 * Math.sin(c)) * 0.0062;
    j.jaw.position.x += e * Math.cos(c) * 0.0045;
    j.head.rotation.x += e * Math.sin(c) * 0.018;
    this.brows(0.08);
    j.tail1.scale.setScalar(1 + 0.05 * Math.sin(t * 2.4));
    j.tail1.rotation.x += Math.sin(t * 17) * 0.22 * (m === "happy" || m === "joy" ? 1 : 0.15) * smooth(0, 0.4, Math.sin(t * 1.3));
  }
}

// ==============================================================================================
// Fru Mis
// ==============================================================================================
const FRUMIS_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10) return alb;
    vec3 white = vec3(0.80, 0.77, 0.70), dark = vec3(0.052, 0.054, 0.070), c = alb; float ax = abs(p.x);
    if (abs(alb.r - alb.b) > 0.10 || lum(alb) > 0.6) return muddy(alb, p);
    float w = texture2D(uNoise, p.xy * 1.6 + p.z * 1.1).a - 0.5; c *= 0.95 + 0.4 * w; float s = 0.0;
    if (p.z < -0.18 && p.y > 0.19 && ax < 0.07) { // rings round the tail
      float l = p.y > 0.24 ? p.y : 0.24 - (p.z + 0.27) * 0.9; s = smoothstep(0.35, 0.0, abs(fract(l * 19.0 + w * 0.5) - 0.5) - 0.12); c = mix(c, dark, s * 0.86); return muddy(mix(c, dark, smoothstep(0.415, 0.425, p.y)), p);
    }
    if (p.y > 0.275 && p.z > 0.03) { // head: the letter M, for madame
      vec2 q = vec2(ax, p.y - 0.395); float m = min(abs(q.x - 0.008 - q.y * 0.05) - 0.0045, abs(q.x - 0.026 - q.y * 0.42) - 0.0048); m = max(m, 0.012 - q.y); m = min(m, max(abs(q.x - 0.047 - q.y * 0.75) - 0.004, 0.020 - q.y));
      float ch = abs(fract((p.y - 0.60 * (p.x * p.x) * 9.0 + ax * 0.55) * 26.0) - 0.5) * 0.038 - 0.0062; ch = max(ch, 0.076 - ax); ch = max(ch, p.y - 0.385); m = min(m, ch); if (p.z < 0.08) m = min(m, max(abs(fract(ax * 23.0 + 0.5) - 0.5) * 0.043 - 0.007, 0.0));
      c = mix(c, dark, on(m + w * 0.006, 0.0035) * 0.86);
      float wh = min(blob(vec3(ax, p.yz), vec3(0.030, 0.325, 0.215), vec3(0.042, 0.032, 0.045)), blob(p, vec3(0.0, 0.29, 0.20), vec3(0.055, 0.04, 0.05))); wh = min(wh, blob(vec3(ax, p.yz), vec3(0.049, 0.374, 0.21), vec3(0.0385, 0.037, 0.022))); c = mix(c, white, on(wh + w * 0.008, 0.006));
      return muddy(c, p);
    }
    float z = p.z + 0.05 * sin(p.y * 22.0) + w * 0.045 - 0.10 * ax; float side = smoothstep(0.09, 0.15, p.y + 0.35 * ax);
    s = on(abs(fract(z * 17.0) - 0.5) - 0.17 - 0.10 * w, 0.06) * side; if (p.y < 0.115) s = on(abs(fract(p.y * 24.0 + w * 0.5) - 0.5) - 0.15, 0.06) * step(0.055, p.y); s = max(s, on(ax - 0.014 - w * 0.01, 0.005) * step(0.24, p.y));
    c = mix(c, dark, s * 0.84);
    float bib = blob(p, vec3(0.0, 0.185, 0.155), vec3(0.075, 0.115, 0.075)) + w * 0.03; bib = min(bib, blob(p, vec3(0.0, 0.055, -0.01), vec3(0.085, 0.045, 0.14)) + w * 0.02); c = mix(c, white, on(bib, 0.010)); c = mix(c, white, smoothstep(0.052, 0.044, p.y + w * 0.02));
    return muddy(c, p);
  }
`;

export class Frumis extends Fourfoot {
  constructor(data, opts = {}) {
    super(data, {
      name: "frumis",
      pattern: FRUMIS_PATTERN,
      furDense: 1.25,
      furClump: 1.7,
      furRoot: 0.68,
      headHeight: 0.37,
      radius: 0.23,
      gait: { walk: 0.35, trot: 0.95, gallop: 3.0, step: [0.24, 0.85], duty: [0.68, 0.55, 0.3], lift: [0.022, 0.045], bounce: 0.008, rock: 0.2, stroke: 0.12, meal: { y: -0.045, pitch: 0.2, chest: 0.26, neck: 0.3, head: 0.05 } },
      pose: {
        sit: { y: -0.036, z: -0.02, pitch: -0.52, chest: -0.05, neck: 0.5, F: [-0.018, 0, -0.012, 0], B: [0.012, 0, 0.055, 0] },
        lie: { y: -0.075, z: 0, pitch: 0.0, chest: 0.0, neck: -0.05, F: [-0.03, 0.006, 0.02, -0.1], B: [0.02, -0.01, 0.05, 0] },
      },
      ...opts,
    });
    this.wag = 0.15;
    this.lids("#a7a39d");
    this.purr = 0; // 0..1 being brushed: eyes shut, kneading, a small engine
    this.pur = 0;
    this.tricks = ["twirl"];
    this.belly = new Spring(0, 130, 6);
    this.puff = 0;
    this.after = 0;
    this.jiggle("belly", { tip: [0, -0.1, 0.0], k: 190, c: 7, max: 0.22, air: 0 });
    for (const s of TWO) this.jiggle(`ribbon${s}`, { tip: [sgn(s) * 0.02, -0.055, 0.005], k: 150, c: 7, max: 0.8 }).jiggle(`bow${s}`, { tip: [sgn(s) * 0.06, 0.01, 0], k: 420, c: 10, max: 0.35 });
    this.jiggle("tail3", { tip: [0, 0.07, 0.02], k: 140, c: 8, max: 0.6 }).jiggle("tail4", { tip: [0, 0.05, 0.02], k: 130, c: 7, max: 0.8 });
    this.feel("proud");
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      m = glum(this.mood),
      b = j.body,
      go = this.move,
      f = this.trick,
      P = this.phase;
    // Swagger: the hips arrive a little after the rest of her
    b.rotation.z += Math.sin(P + 0.4) * 0.09 * go * (1 - this.run);
    b.position.x += Math.sin(P + 0.4) * 0.012 * go * (1 - this.run);
    j.head.rotation.z -= Math.sin(P) * 0.05 * go;
    j.neck.rotation.x -= 0.09 * go;
    j.belly.scale.set(1 + 0.03 * Math.sin(2 * P) * go, 1, 1);
    this.pur = damp(this.pur, Math.max(this.purr, this.e.pet), 4, dt);
    const pr = this.pur,
      hum = Math.sin(t * 150) * 0.0008 * pr;
    b.position.y += hum;
    j.chest.position.y += hum;
    if (pr > 0.01) {
      // Leans into the brush and treads dough
      const k = Math.sin(t * 5.2);
      b.rotation.z += 0.09 * Math.sin(t * 1.3) * pr;
      b.rotation.x += (0.1 + 0.02 * k) * pr;
      j.neck.rotation.x -= 0.42 * pr;
      j.neck.rotation.z += 0.25 * Math.sin(t * 1.3 + 0.7) * pr;
      j.head.rotation.x -= 0.12 * pr;
      if (this.sit < 0.3 && this.lie < 0.3) for (const q of this.feet) if (q.front) (q.add.y += Math.max(0, k * q.sg) * 0.032 * pr), (q.pitch += Math.max(0, k * q.sg) * 0.5 * pr);
      this.puppet.f.happy = Math.max(this.puppet.f.happy, pr);
    }
    this.offset.y = 0;
    if (f) {
      // One perfect pirouette, and nobody saw it
      const T = f.t,
        up = smooth(0.18, 0.6, T) * smooth(1.95, 1.55, T),
        cr = bell(T, 0.34, 0.16, 0.12) + bell(T - 1.72, 0.4, 0.1, 0.25),
        turn = smooth(0.42, 1.55, T);
      b.position.y += up * 0.055 - cr * 0.03;
      b.position.z -= up * 0.045;
      b.rotation.x -= up * 1.02;
      j.chest.rotation.x -= up * 0.1;
      j.neck.rotation.x += up * 0.72;
      this.tilt.y = -TAU * (T > 1.9 ? 0 : turn);
      this.tilt.z = Math.sin(turn * TAU) * 0.05 * up;
      for (const k of this.feet) {
        if (k.front) (k.add.y += up * (0.2 + 0.02 * Math.sin(T * 6 + k.sg))), (k.add.z += up * 0.02), (k.add.x += k.sg * up * 0.035), (k.pitch += up * 0.5);
        else (k.add.z += up * 0.075), (k.add.y += up * Math.max(0, Math.sin(turn * TAU * 3 + (k.sg > 0 ? 0 : Math.PI))) * 0.018);
      }
      if (T > 1.72 && !f.l) (f.l = true), this.land(0.55), (this.after = 2.2);
      if (T > 2.1) this.trick = null;
    }
    this.after = Math.max(0, this.after - dt);
    const cool = smooth(0, 0.4, this.after) * smooth(2.2, 1.8, this.after);
    j.neck.rotation.y += 0.55 * cool;
    j.head.rotation.x -= 0.16 * cool;
    if (cool > 0.3) this.puppet.f.open = Math.min(this.puppet.f.open, 0.1);
    // Tail: a slow question mark, a whip when cross, a duster when frightened
    const cross = this.mix("angry"),
      fear = this.mix("scared");
    this.puff = damp(this.puff, fear + cross * 0.4, 9, dt);
    for (let i = 1; i <= 4; i++) {
      const a = j[`tail${i}`];
      a.rotation.y += Math.sin(t * 1.25 - i * 0.75) * 0.22 + Math.sin(t * 9 - i * 0.6) * 0.34 * cross;
      a.rotation.z += Math.sin(t * 0.9 - i) * 0.1;
      a.scale.setScalar(1 + this.puff * 0.13);
      const curl = this.sit * [0.9, 0.55, 0.3, 0.2][i - 1] + this.lie * [1.1, 0.5, 0.3, 0.2][i - 1];
      a.rotation.x -= curl * (i === 1 ? 1.2 : 0.1);
      a.rotation.y += curl * (i === 1 ? 0.2 : 1.35);
    }
    j.tail4.rotation.x += Math.sin(t * 8) * 0.35 * smooth(0.7, 0.95, Math.sin(t * 0.83));
    // Ears, whiskers, nose, mouth
    const back = { angry: 0.9, scared: 0.8, sad: 0.45, joy: 0.1, asleep: 0.2 }[m] ?? 0;
    this.earBack = damp(this.earBack ?? 0, back, 9, dt);
    for (const s of TWO) {
      const g = sgn(s),
        k = bell(fract(t * 0.17 + (s === "L" ? 0 : 0.45)) * 5.9, 0.3, 0.06, 0.2);
      j[`ear${s}`].rotation.y += g * (0.75 * this.earBack + 0.6 * k + 0.12 * Math.sin(t * 0.7 + g));
      j[`ear${s}`].rotation.x -= 0.5 * this.earBack;
      j[`ear${s}`].rotation.z -= g * 0.35 * this.earBack;
      j[`whisk${s}`].rotation.y -= g * (0.1 * Math.sin(t * 2.1) + this.e.sniff * 0.25 * Math.sin(t * 19));
      j[`whisk${s}`].rotation.z += g * (m === "sad" ? -0.22 : 0.05);
    }
    j.nose.position.y += Math.sin(t * 25) * 0.0014 * Math.max(this.e.sniff, 0.3 * smooth(0.6, 0.9, Math.sin(t * 0.6)));
    j.jaw.rotation.x += this.gape(dt, 0, 0.34) * 0.9;
    j.jaw.position.y -= this.jawNow.x * 0.006;
    this.brows(0.1);
  }
}

// ==============================================================================================
// Pip and Pop
// ==============================================================================================
const MARSVIN_PATTERN = COAT_GLSL + /* glsl */ `
  uniform vec3 uCa, uCb, uCc; uniform vec4 uPatch; // noise offset, slant, where the belt is, how wide
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10 && id != 36) return alb;
    if (id == 10 && lum(alb) > 0.72) return muddy(alb, p);
    float w = texture2D(uNoise, p.zy * 1.9 + p.x * 1.3 + uPatch.x).a - 0.5, z = p.z + w * 0.055 + uPatch.y * p.x, e = 0.004; vec3 c = uCa;
    c = mix(c, uCc, on(-0.070 - uPatch.w - z, e)); // the bottom
    c = mix(c, uCb, on(z, e)); // front half
    c = mix(c, uCa, on(0.036 + w * 0.02 - p.z, e) * step(uPatch.z * p.x, 0.0)); // one side of the face
    c = mix(c, uCc, on(0.034 + w * 0.02 - p.z, e) * step(0.0, uPatch.z * p.x));
    float bl = abs(p.x + w * 0.006) - 0.0095 - 0.10 * max(0.0, 0.112 - p.y); c = mix(c, uCb, on(bl, 0.003) * step(0.05, p.z));
    if (id == 36) return muddy(mix(c, vec3(0.8, 0.7, 0.56), 0.30), p);
    c *= 0.90 + 0.42 * w + 0.1; if (alb.r > alb.b * 2.0) c = mix(c, vec3(0.45, 0.20, 0.15), 0.45);
    return muddy(c, p);
  }
`;
const PIGS = {
  pip: { a: "#b0703a", b: "#ece4d6", c: "#6b3d22", patch: [0.1, 0.35, 1, 0.0], groups: ["whorlA"], lids: ["#6b3d22", "#a4683a"] },
  pop: { a: "#2f2a2e", b: "#ece4d6", c: "#d08a3e", patch: [0.63, -0.45, -1, -0.02], groups: ["whorlB"], lids: ["#2f2a2e", "#c0803a"] },
};

/**
 * Short-legged things that move as if somebody had wound them up: whirr, stop, stare, whirr.
 * Joints: body, head, jaw, nose, earL/R, browL/R, legFL/FR/BL/BR.
 */
class Scurry extends petLife(Actor) {
  constructor(data, opts) {
    super(data, { turn: 17, ...opts });
    this.pace = { stride: 0.075, hz: 9.5, hop: 0.0065, waggle: 0.11, breath: 5.5, look: 24, ...(opts.pace ?? {}) };
    this.sitting = this.lying = false;
    this.wag = 0.3;
    this.sit = this.lie = this.move = 0;
    this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0.5 };
  }
  animate(dt) {
    const j = this.j,
      t = this.t,
      m = glum(this.mood),
      f = this.trick;
    this.rest();
    this.ease(dt);
    const e = this.e,
      speed = this.speed / this.size,
      move = (this.move = damp(this.move, smooth(0.02, 0.15, speed), 22, dt)),
      w = this.pace,
      hz = clamp(speed / w.stride, 0, w.hz);
    const old = this.phase;
    this.phase += dt * hz * TAU;
    if (move > 0.4 && Math.floor(this.phase / Math.PI) !== Math.floor(old / Math.PI)) this.onStep?.();
    const P = this.phase,
      calm = move < 0.2 && !f;
    this.sit = damp(this.sit, this.sitting && !this.lying && calm ? 1 : 0, 8, dt);
    this.lie = damp(this.lie, this.lying && calm ? 1 : 0, 7, dt);
    const b = j.body,
      h = j.head,
      go = move * (this.grounded ? 1 : 0),
      breath = Math.sin(t * w.breath) * (1 - move) * (1 - this.lie * 0.4);
    this.lean.step(dt, clamp(this.accel * -0.02, -0.28, 0.28));
    this.roll.step(dt, clamp(-this.turnRate * 0.03, -0.22, 0.22));
    this.offset.y = 0;
    b.position.y += Math.abs(Math.sin(P)) * w.hop * go - this.lie * 0.018 - this.sit * 0.004;
    b.rotation.set(this.lean.x + Math.sin(2 * P + 0.5) * 0.035 * go - 0.26 * this.sit, Math.sin(P) * w.waggle * go, this.roll.x + Math.sin(P) * w.waggle * 0.5 * go);
    b.scale.set(1 + breath * 0.012 + this.lie * 0.05, 1 + breath * 0.016 - this.lie * 0.05, 1 + 0.04 * go);
    h.rotation.set(-this.lean.x * 0.6 + 0.18 * this.sit, -Math.sin(P) * w.waggle * 0.8 * go, -Math.sin(P) * 0.04 * go);
    // The wiggle of a very pleased bottom
    const wg = this.wag * (1 - move) * (m === "sad" || m === "scared" || m === "asleep" ? 0 : 1) * smooth(-0.2, 0.3, Math.sin(t * 0.8) + this.wag - 0.4);
    b.rotation.y += Math.sin(t * 19) * 0.07 * wg;
    h.rotation.y -= Math.sin(t * 19) * 0.07 * wg;
    // Snappy little looks
    const g = this.gaze;
    g.next -= dt;
    if (g.next < 0) (g.next = 0.4 + Math.random() * 1.9), (g.tx = (Math.random() - 0.5) * 1.1), (g.ty = (Math.random() - 0.55) * 0.5);
    const at = this.lookPoint ? 1 : 0;
    g.x = damp(g.x, (at ? this.headLook.x : g.tx * (1 - move)) * (1 - e.eat), w.look, dt);
    g.y = damp(g.y, (at ? this.headLook.y : g.ty * (1 - move)) * (1 - e.eat), w.look, dt);
    h.rotation.y += g.x * 0.75;
    h.rotation.x += g.y * 0.8;
    h.rotation.z += g.x * 0.14;
    // Eating, sniffing, chattering
    const low = Math.max(e.eat, e.sniff * 0.5) * (1 - this.lie);
    b.rotation.x += 0.12 * low;
    h.rotation.x += 0.3 * low + Math.sin(t * 29) * 0.03 * e.sniff;
    h.position.y -= 0.008 * low;
    this.chew = e.eat * (0.5 + 0.5 * Math.sin(t * 34)) * smooth(-0.7, -0.2, Math.sin(t * 2.2));
    h.position.y += this.chew * 0.0016;
    const open = this.gape(dt, 0, 0.45);
    j.jaw.position.y -= open * 0.016;
    j.jaw.position.z -= open * 0.004;
    h.rotation.x -= this.puppet.talk * 0.24;
    const q = Math.sin(t * 41) * (0.35 + 0.65 * smooth(-0.3, 0.3, Math.sin(t * 1.3)));
    j.nose.position.y += q * 0.0013;
    j.nose.rotation.x += q * 0.14;
    const up = Math.max((f && this.perform(f, b, h)) || 0, this.whole(dt)),
      paw = this.paw;
    b.rotation.x -= 0.5 * paw;
    if (this.e.pet > 0.02) (b.scale.z *= 1 + 0.07 * this.e.pet), (b.position.y += Math.sin(t * 110) * 0.0005 * this.e.pet);
    if (m === "scared") (b.rotation.z += Math.sin(t * 60) * 0.012), (h.position.y -= 0.006), (b.scale.z *= 0.95);
    // Feet: two pairs, very fast
    for (const [k, ph, s, front] of [["FL", 0, 1, 1], ["FR", Math.PI, -1, 1], ["BL", Math.PI, 1, 0], ["BR", 0, -1, 0]]) {
      const l = j[`leg${k}`],
        S = Math.sin(P + ph),
        C = Math.cos(P + ph);
      l.rotation.x += -S * 0.75 * go + 0.26 * this.sit + (up > 0.05 ? (front ? -1.1 : 1.2) : 0) + (k === "FR" ? (-0.9 + 0.45 * (this.pawTo ?? 0)) * paw : 0.5 * paw);
      l.position.y += Math.max(0, C) * 0.011 * go + (front ? 0.004 : 0) * this.sit + 0.016 * this.lie;
      l.rotation.z += s * (0.5 * this.lie + 0.25 * up);
    }
    const back = { scared: 0.5, sad: 0.45, angry: 0.4, joy: -0.2, surprised: -0.35 }[m] ?? 0;
    for (const s of TWO) j[`ear${s}`].rotation.z -= sgn(s) * (back + 0.12 * Math.sin(t * 1.1 + sgn(s)) + this.puppet.talk * -0.2);
    this.brows(0.06);
    this.act?.(dt);
    this.dress?.(dt);
  }
  perform() {}
}

export class Marsvin extends Scurry {
  constructor(data, opts = {}) {
    const P = PIGS[opts.who ?? "pip"];
    super(data, { name: opts.who ?? "pip", pattern: MARSVIN_PATTERN, furDense: 1.7, furClump: 2.3, furRoot: 0.62, groups: P.groups, ...opts });
    const col = (c) => ({ value: new THREE.Color(c) });
    Object.assign(this.puppet.u, { uCa: col(P.a), uCb: col(P.b), uCc: col(P.c), uPatch: { value: new THREE.Vector4(...P.patch) } });
    this.lids(P.lids);
    this.pop = opts.who === "pop";
    this.headHeight = 0.11;
    this.radius = 0.12;
    this.tricks = ["popcorn"];
    for (const w of ["whorl1", "whorl2", "whorl3"]) this.jiggle(w, { tip: [0, 0.03, -0.005], k: 420, c: 9, max: 0.7 });
    for (const s of TWO) this.jiggle(`ear${s}`, { tip: [sgn(s) * 0.025, -0.008, 0.004], k: 700, c: 12, max: 0.6 });
  }
  /** Popcorn: that is really what guinea pigs do when they are happy. */
  perform(f, b, h) {
    const len = 0.42,
      n = Math.floor(f.t / len),
      T = f.t % len,
      u = clamp((T - 0.08) / 0.27),
      d = (n + (this.pop ? 1 : 0)) % 2 ? 1 : -1;
    if (n >= 4) {
      this.trick = null;
      return 0;
    }
    const cr = bell(T, 0.1, 0.05, 0.04) + bell(T - 0.34, 0.1, 0.03, 0.06),
      up = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
    b.position.y -= cr * 0.012;
    this.offset.y = up * [0.1, 0.17, 0.12, 0.2][n];
    this.tilt.y = d * Math.sin(u * Math.PI) * 0.9;
    this.tilt.z = -d * up * 0.35;
    b.rotation.x += lerp(0.45, -0.45, u) * up;
    h.rotation.x -= 0.4 * up;
    if (T > 0.08 && f.n !== n) (f.n = n), this.squash.kick(3.4);
    if (T > 0.35 && f.l !== n) (f.l = n), this.squash.kick(-3.6);
    return up;
  }
}

/** The dust under the wardrobe. It keeps what it finds: a button, a coin or a bit of wool. */
const NULLERMAND_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10) return alb;
    float a = texture2D(uNoise, p.xy * 3.1 + p.z * 2.3).a, b = texture2D(uNoise, p.zy * 9.0 + p.x * 6.0).a, c = texture2D(uNoise, p.xy * 7.0 - p.z * 5.0).r;
    alb *= 0.80 + 0.42 * a;
    alb = mix(alb, vec3(0.46, 0.40, 0.33), smoothstep(0.60, 0.66, b) * 0.6); // hair from the cat
    alb = mix(alb, vec3(0.60, 0.13, 0.12), smoothstep(0.80, 0.82, c) * 0.8); // lint from everybody's clothes
    alb = mix(alb, vec3(0.10, 0.36, 0.42), smoothstep(0.215, 0.20, c) * 0.8);
    return alb;
  }
`;
const FOUND = ["thingA", "thingB", "thingC"];
export class Nullermand extends Scurry {
  constructor(data, opts = {}) {
    super(data, { name: "nullermand", pattern: NULLERMAND_PATTERN, furDense: 0.72, furClump: 1.15, furRoot: 0.5, groups: [FOUND[(opts.found ?? 0) % 3]], pace: { stride: 0.06, hz: 11, hop: 0.012, waggle: 0.17, breath: 7, look: 16 }, ...opts });
    this.lids("#8d84a0");
    this.headHeight = 0.16;
    this.radius = 0.09;
    this.tricks = ["roll"];
    this.awake = 1; // 0 = still only a ball of fluff, without feet and tufts
    this.up = 1;
    for (const s of TWO) this.jiggle(`ear${s}`, { tip: [sgn(s) * 0.05, 0.04, 0.01], k: 260, c: 7, max: 0.9 });
  }
  /** Head over heels, once round. */
  perform(f, b) {
    const u = clamp((f.t - 0.06) / 0.52);
    if (f.t > 0.8) this.trick = null;
    b.rotation.x += u * TAU;
    b.position.y += Math.sin(u * Math.PI) * 0.03 - 0.012 * bell(f.t, 0.8, 0.1, 0.2);
    b.position.z += 0.03 * Math.sin(u * TAU);
    if (u >= 1 && !f.l) (f.l = true), this.squash.kick(-3);
    return Math.sin(u * Math.PI);
  }
  act(dt) {
    const w = (this.up = damp(this.up, this.awake, 9, dt)),
      j = this.j;
    for (const s of TWO) j[`ear${s}`].scale.setScalar(Math.max(0.01, w)), (j[`ear${s}`].position.y -= (1 - w) * 0.04);
    for (const k of ["FL", "FR", "BL", "BR"]) j[`leg${k}`].scale.setScalar(Math.max(0.01, w));
    j.thing.scale.setScalar(Math.max(0.01, w));
    this.puppet.eyeSize = Math.max(0.01, w);
    j.body.position.y -= (1 - w) * 0.012;
  }
}

// ==============================================================================================
// Birds
// ==============================================================================================
// Folded wings lie along the body; this turn lays them out to the side with the back upwards.
const SPREAD = {
  L: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 0, -1), new V(-1, 0, 0), new V(0, 1, 0))),
  R: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 0, 1), new V(1, 0, 0), new V(0, 1, 0))),
};
const LEVEL = {
  L: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 1, 0), new V(0, 0, -1), new V(-1, 0, 0))),
  R: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, -1, 0), new V(0, 0, -1), new V(1, 0, 0))),
};
const AXIS_Y = new V(0, 1, 0),
  AXIS_Z = new V(0, 0, 1);
/** spread 0..1, up = radians above the back, lag = how much the outer wing trails, sweep = tips towards the tail. */
function wings(actor, { spread, up, lag = 0, sweep = 0, span = 1.3, fan = 0, level = false }) {
  for (const s of TWO) {
    const g = sgn(s),
      w = actor.j[`wing${s}`];
    if (level) {
      // Hens, ducks and gulls: folded wings point backwards
      q0.setFromAxisAngle(AXIS_Z, g * up)
        .multiply(q1.setFromAxisAngle(AXIS_Y, g * sweep))
        .multiply(LEVEL[s]);
      w.quaternion.slerp(q0, spread);
      w.scale.set(1, lerp(1, 1.35, spread), lerp(1, span, spread));
      const a = actor.j[`wing2${s}`],
        c = actor.j[`wing3${s}`];
      if (a) a.rotation.y -= g * lag * spread;
      if (c) (c.rotation.y -= g * lag * 0.9 * spread), c.scale.set(1, lerp(1, 1.15, spread), lerp(1, span, spread));
      continue;
    }
    q0.setFromAxisAngle(AXIS_Y, g * up)
      .multiply(q1.setFromAxisAngle(AXIS_Z, -g * sweep))
      .multiply(SPREAD[s]);
    w.quaternion.slerp(q0, spread);
    w.scale.set(1, lerp(1, span, spread), lerp(1, 1.12, spread));
    const a = actor.j[`wing2${s}`],
      c = actor.j[`wing3${s}`];
    if (a) (a.rotation.z += g * lag * spread), (a.rotation.x += fan * spread);
    if (c) (c.rotation.z += g * lag * 0.9 * spread), (c.rotation.x += fan * 1.3 * spread), c.scale.set(1, lerp(1, span, spread), lerp(1, 1.2, spread));
  }
}

/** Two legs, two wings and a head that thinks for itself. Property `fly` 0..1. */
class Bird extends Fourfoot {
  constructor(data, opts) {
    super(data, { legs: ["L", "R"], tuck: [0.05, -0.07], ...opts });
    this.pecks = true;
    this.fly = 0; // 0..1 airborne: legs up, wings beating
    this.glide = 0; // 0..1 wings held still
    this.flyNow = 0;
    this.beat = 0;
    this.flutter = 0; // the same as flap, for the acting in here
    this.flap = 0; // 0..1 beats the wings without leaving the ground
    this.wingUp = 0;
    this.air_ = { hz: 3.4, amp: 0.75, pitch: 1.0, span: 1.35, rest: 0.12, bob: 0.03, waddle: 0.16, ...(opts.air ?? {}) };
  }
  footfall(k) {
    return k === "L" ? 0 : 0.5;
  }
  /** Shared bird movement; subclasses call it from act(). */
  bird(dt) {
    const j = this.j,
      o = this.air_,
      F = (this.flyNow = damp(this.flyNow, this.fly, 5, dt)),
      P = this.phase,
      go = this.move * (1 - F),
      b = j.body;
    const gl = (this.glideNow = damp(this.glideNow ?? 0, this.glide, 4, dt)),
      fl = Math.max(this.flutter, this.flap, this.wingDeed, this.paw, this.airNow * 0.9) * (1 - F),
      act = Math.max(F, fl);
    this.beat += dt * TAU * lerp(o.hz * 1.5, o.hz * (1 + 0.35 * clamp(this.vy, -1, 1.5)), F);
    const th = this.beat + 0.35 * Math.sin(this.beat), // down faster than up
      A = o.amp * (1 - gl) * lerp(0.9, 1, F);
    this.wingUp = A * Math.sin(th) + o.rest * lerp(1, 1.6, gl);
    if (act > 0.004) {
      wings(this, { spread: act * lerp(0.85, 1, F), up: this.wingUp, lag: -0.62 * A * Math.cos(th) - 0.1 * gl, sweep: (o.sweep ?? 0.12) + 0.1 * Math.sin(th) * (1 - gl), span: o.span, fan: 0.05, level: o.level });
      this.offset.y += -Math.sin(th + 0.5) * o.bob * F * (1 - gl) * this.size;
    }
    this.stand = Math.min(this.stand, 1 - F);
    const px = o.pitch * F * lerp(0.75, 1, smooth(0.3, 2.5, this.speed)) * (1 - 0.25 * clamp(this.vy * 0.4, 0, 1)) + 0.12 * fl;
    b.rotation.x += px - Math.cos(th) * 0.05 * F * (1 - gl);
    b.rotation.z += -clamp(this.turnRate * 0.22, -0.7, 0.7) * F + Math.sin(P) * o.waddle * go;
    b.position.x += Math.sin(P) * 0.012 * go;
    j.neck.rotation.x -= px * 0.78;
    j.head.rotation.x -= px * 0.18;
    // Heads hold still in space, then jump ahead of the walking body
    const hp = (P * 2 + 0.8) % TAU,
      q = go * (hp < 2 ? smooth(0, 2, hp) : 1 - (hp - 2) / (TAU - 2)) - 0.4 * go;
    j.head.position.z += q * (o.bobZ ?? 0.02);
    j.neck.rotation.x += q * 0.16;
    j.head.rotation.x -= q * 0.16;
    j.head.rotation.z -= Math.sin(P) * o.waddle * 0.7 * go;
    return F;
  }
}

const KAPTAJN_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 plumes(vec3 c, float q, float u, out float r){ // rows of overlapping feathers: q along, u across
    float row = 0.0205; float k = fract(u + 0.5 * mod(floor(q / row), 2.0)) - 0.5; float qq = q + 0.0075 * 4.0 * k * k; r = floor(qq / row); return c * (0.66 + 0.40 * smoothstep(0.0, 0.40, fract(qq / row)));
  }
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    vec3 red = vec3(0.62, 0.022, 0.024), yellow = vec3(0.86, 0.44, 0.012), blue = vec3(0.014, 0.12, 0.55), green = vec3(0.05, 0.36, 0.10);
    if (id == 36) {
      float y = 0.294 - p.y, z = p.z + 0.02 + y * 0.32, r; vec3 c = plumes(vec3(1.0), y + 0.30 * abs(z), z * 52.0, r);
      vec3 k = r < 3.0 ? red : r < 5.0 ? yellow : r < 6.0 ? green : blue;
      if (r >= 6.0) { float l = abs(fract(z * 66.0) - 0.5); c = vec3(0.80 + 0.35 * smoothstep(0.02, 0.22, l)); k = mix(blue, vec3(0.008, 0.055, 0.30), smoothstep(0.17, 0.235, y)); }
      return muddy(c * k, p);
    }
    if (id == 27) { float l = abs(fract(p.x * 58.0) - 0.5); return muddy(alb * (0.82 + 0.3 * smoothstep(0.0, 0.2, l)), p); }
    if (id != 10) return alb;
    float w = texture2D(uNoise, p.xy * 2.2 + p.z).a - 0.5; vec3 c = alb * (0.94 + 0.3 * w); float ax = abs(p.x);
    if (p.y > 0.30 && p.z > 0.0) { // bare white cheeks with fine lines, and the famous patch
      float f = blob(vec3(ax, p.yz), vec3(0.052, 0.358, 0.060), vec3(0.037, 0.038, 0.050)) + w * 0.006; vec3 wh = vec3(0.80, 0.74, 0.64); float l = abs(fract((p.y - ax * 0.35) * 105.0) - 0.5); wh = mix(vec3(0.62, 0.12, 0.10), wh, 0.35 + 0.65 * smoothstep(0.08, 0.2, l)); if (p.y > 0.352) wh = vec3(0.80, 0.74, 0.64);
      c = mix(c, wh, on(f, 0.003));
    }
    if (p.y > 0.29) {
      vec3 bl = vec3(0.020, 0.018, 0.024); float e = blob(p, vec3(0.046, 0.372, 0.066), vec3(0.0385, 0.0355, 0.046)) + w * 0.003; float st = abs(dot(p - vec3(0.044, 0.372, 0.066), normalize(vec3(0.50, 0.80, -0.10)))) - 0.0058;
      c = mix(c, bl, on(min(e, st), 0.0025));
    }
    if (p.y < 0.19 && p.z > 0.0) c = mix(c, yellow, on(blob(p, vec3(0.0, 0.135, 0.065), vec3(0.052, 0.042, 0.045)) + w * 0.03, 0.012) * 0.8);
    return muddy(c, p);
  }
`;

export class Kaptajn extends Bird {
  constructor(data, opts = {}) {
    super(data, {
      name: "kaptajn",
      tuck: [0.075, -0.1],
      pattern: KAPTAJN_PATTERN,
      furDense: 1.5,
      furClump: 2.6,
      furRoot: 0.78,
      headHeight: 0.36,
      radius: 0.15,
      gait: { walk: 0.15, trot: 0.35, gallop: 9, step: [0.14, 0.3], duty: [0.6, 0.55, 0.5], lift: [0.026, 0.03], bounce: 0.004, rock: 0, stroke: 0.085, meal: { y: -0.03, pitch: 0.62, chest: 0.3, neck: 0.5, head: 0.4 } },
      pose: { sit: { y: -0.034, z: 0, pitch: 0.06, chest: 0, neck: -0.04, F: [0.004, 0, 0.0, 0] }, lie: { y: -0.036, z: 0, pitch: 0.16, chest: 0.1, neck: 0.3, F: [0.004, 0, 0.0, 0] } },
      ...opts,
    });
    this.wag = 0.3;
    this.pecks = false;
    this.biscuit = true; // eats a biscuit held in one foot; false = pecks at the ground
    this.tricks = ["dance"];
    this.crestUp = new Spring(0, 170, 9);
    this.fluff = 0;
    this.next = 3;
    this.fid = null;
    this.cryT = 9;
    this.jiggle("crest2", { tip: [0, 0.03, -0.03], k: 300, c: 8, max: 0.6 }).jiggle("tail2", { tip: [0, -0.06, -0.08], k: 260, c: 9, max: 0.4 });
    this.feel("happy");
  }
  /** Beak open, wings out, crest up. */
  squawk() {
    this.cryT = 0;
    this.crestUp.kick(9);
    this.onSquawk?.();
    return this;
  }
  setGroups() {
    const on = this.e.eat > 0.06 && this.biscuit;
    if (on === !!this.hasBiscuit) return;
    this.hasBiscuit = on;
    this.puppet.show(on ? ["base", "biscuit"] : ["base"], this.opts);
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      m = glum(this.mood),
      b = j.body,
      f = this.trick;
    this.offset.y = 0;
    this.setGroups();
    this.cryT += dt;
    const cry = bell(this.cryT, 0.62, 0.08, 0.3),
      still = (1 - this.move) * (1 - this.flyNow) * (1 - this.e.eat);
    this.flutter = Math.max(cry * 0.95, f ? 0.5 : 0, m === "scared" ? 0.45 : 0);
    const F = this.bird(dt);
    // Every parrot has a beat in it
    const glad = m === "happy" || m === "joy" || m === "proud" ? 1 : m === "neutral" ? 0.5 : 0,
      dance = Math.max(f ? 1 : 0, glad * this.wag * smooth(-0.1, 0.5, Math.sin(t * 0.55))) * still * (1 - this.sit * 0.5),
      bt = t * TAU * 1.9;
    b.position.y -= (0.5 + 0.5 * Math.cos(bt)) * 0.02 * dance;
    j.neck.position.y += Math.sin(bt) * 0.012 * dance;
    j.neck.rotation.x += Math.sin(bt) * 0.26 * dance;
    j.head.rotation.x -= Math.sin(bt - 0.6) * 0.3 * dance;
    b.rotation.z += Math.sin(bt * 0.5) * 0.12 * dance;
    j.head.rotation.z += Math.sin(bt * 0.5 + 0.7) * 0.14 * dance;
    if (f) {
      const s = Math.sin(f.t * TAU * 0.95);
      b.position.x += s * 0.03;
      b.rotation.y += s * 0.4;
      for (const k of this.feet) k.add.y += Math.max(0, s * k.sg) * 0.045;
      if (f.t > 1.55 && !f.s) (f.s = true), this.squawk();
      this.tilt.y = -TAU * smooth(1.05, 1.6, f.t) * (f.t > 1.6 ? 0 : 1);
      if (f.t > 2.2) this.trick = null;
    }
    // Small habits: a look with one eye, a ruffle, a stretch
    this.next -= dt * still;
    if (this.next < 0) (this.next = 2.5 + Math.random() * 4), (this.fid = { k: ["tilt", "tilt", "ruffle", "preen"][Math.floor(Math.random() * 4)], t: 0, d: Math.random() < 0.5 ? -1 : 1 });
    let ruf = 0;
    if (this.fid) {
      const q = this.fid;
      q.t += dt;
      if (still < 0.5 || this.busy) q.t += dt * 4;
      if (q.k === "tilt") {
        const e = bell(q.t, 1.7, 0.14, 0.2);
        j.head.rotation.z += q.d * 0.85 * e;
        j.head.rotation.y += q.d * 0.35 * e;
        if (q.t > 1.7) this.fid = null;
      } else if (q.k === "ruffle") {
        ruf = bell(q.t, 1.0, 0.18, 0.4);
        b.rotation.y += Math.sin(q.t * 46) * 0.1 * ruf;
        j.head.rotation.y -= Math.sin(q.t * 46 + 0.5) * 0.2 * ruf;
        if (q.t > 1.0) this.fid = null;
      } else {
        const e = bell(q.t, 2.3, 0.35, 0.4);
        j.neck.rotation.y += q.d * 1.15 * e;
        j.head.rotation.y += q.d * 0.75 * e;
        j.head.rotation.x += (0.75 + Math.sin(q.t * 21) * 0.09) * e;
        j[`wing${q.d > 0 ? "L" : "R"}`].rotation.z += q.d * 0.4 * e;
        if (q.t > 2.3) this.fid = null;
      }
    }
    this.fluff = damp(this.fluff, Math.max(ruf, m === "asleep" || m === "sleepy" ? 0.7 : 0, this.e.pet, cry * 0.5), 14, dt);
    j.chest.scale.set(1 + 0.09 * this.fluff, 1 + 0.02 * this.fluff, 1 + 0.09 * this.fluff);
    j.neck.scale.setScalar(1 + 0.05 * this.fluff);
    this.puppet.u.uFurLen.value = this.puppet.data.fur * (1 + 1.1 * this.fluff);
    // Asleep with the beak in the feathers of his back
    this.nap = damp(this.nap ?? 0, m === "asleep" ? 1 : 0, 4, dt);
    j.neck.rotation.y += 1.5 * this.nap;
    j.head.rotation.y += 1.15 * this.nap;
    j.head.rotation.x += 0.35 * this.nap;
    // Scratch me on the neck, please
    j.neck.rotation.x += 0.62 * this.e.pet;
    j.head.rotation.x += 0.3 * this.e.pet;
    // Crest and beak
    const talk = this.puppet.talk,
      up = this.crestUp.step(dt, { surprised: 1, angry: 0.9, joy: 0.7, scared: 0.8, happy: 0.25, proud: 0.45, sad: -0.4, asleep: -0.4 }[m] ?? 0);
    j.crest.rotation.x += 0.35 * up + 0.3 * talk + 0.3 * cry;
    j.crest.scale.setScalar(1 + 0.2 * Math.max(0, up));
    const open = this.gape(dt, cry * 0.75, 0.35);
    j.jaw.rotation.x += open * 1.15;
    j.beak.rotation.x -= open * 0.22;
    j.tongue.rotation.x -= open * 0.5 + 0.2 * Math.sin(t * 20) * cry;
    j.head.rotation.x -= talk * 0.12 + cry * 0.35;
    j.neck.rotation.x -= cry * 0.12;
    j.neck.position.y += talk * 0.006;
    // The biscuit
    const e = this.e.eat * (this.biscuit ? 1 : 0);
    if (e > 0.01) {
      const M = this.gait.meal,
        nib = Math.max(0, Math.sin(t * 15)) * smooth(-0.4, 0.1, Math.sin(t * 1.5));
      b.position.y -= M.y * e;
      b.rotation.x -= M.pitch * e;
      j.chest.rotation.x -= (M.chest - 0.12) * e;
      j.neck.rotation.x -= (M.neck - 0.3) * e;
      j.head.rotation.x -= (M.head - 0.62 - 0.07 * nib) * e;
      b.rotation.z += 0.12 * e;
      const r = this.feet[1];
      r.add.set(0.022 * e, 0.155 * e, 0.085 * e);
      r.pitch = -0.9 * e;
      j.legR.scale.y = 1 + 0.45 * e;
    }
    const a = Math.sin(t * (4 + this.wag * 8));
    j.tail1.rotation.x += 0.1 * a * this.wag - 0.5 * F + 0.12 * cry - 0.1 * this.sit;
    j.tail1.scale.x = 1 + 0.9 * F + 0.4 * cry;
    this.brows(0.1);
  }
}

// ==============================================================================================
// Small life
// ==============================================================================================
const WOOL_PATTERN = COAT_GLSL + /* glsl */ `
  uniform vec3 uWool; uniform vec4 uMug; // the colour of face and legs, and how much of it
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    float w = texture2D(uNoise, p.xy * 1.3 + p.z).a - 0.5;
    if (id == 10) return muddy(alb * uWool * (0.98 + 0.35 * w), p);
    float l = lum(alb); vec3 c = mix(alb, uMug.rgb * (0.94 + 0.3 * w), uMug.a * smoothstep(0.035, 0.06, l)); // not the hooves
    return mix(c, vec3(0.80, 0.37, 0.33), uMug.a * smoothstep(0.12, 0.17, l) * 0.55 * smoothstep(0.1, 0.4, lum(uMug.rgb)));
  }
`;
/** Wool, and the colour of face and legs. */
const FLOCK = [
  { wool: "#ffffff", mug: "#5b4a48", k: 0 },
  { wool: "#f6dfba", mug: "#e8cdb4", k: 1 },
  { wool: "#ffffff", mug: "#2c2628", k: 1 },
  { wool: "#5a4a45", mug: "#e6d3c2", k: 1 }, // there is always one
];
const LAMB = { wool: "#fffaf0", mug: "#f3d3bf", k: 1 };
let flock = 0;

/** A cloud with legs. Land on it and call boing(). */
export class Sheep extends Fourfoot {
  /** opts.lamb: half the size, big head and eyes, pink nose. opts.tint: 0 white, 1 cream, 2 black face, 3 the black sheep (every new sheep takes the next one). */
  constructor(data, opts = {}) {
    const lamb = !!opts.lamb,
      look = lamb ? LAMB : FLOCK[(opts.tint ?? flock++) % FLOCK.length];
    super(data, {
      name: lamb ? "lamb" : "sheep",
      size: lamb ? 0.56 : 1,
      furLen: data.fur * (lamb ? 0.72 : 1),
      pattern: WOOL_PATTERN,
      furDense: 0.95,
      furClump: 1.5,
      furRoot: 0.66,
      headHeight: lamb ? 0.63 : 0.6,
      radius: lamb ? 0.19 : 0.34,
      turn: lamb ? 9 : 6,
      gait: { walk: 0.5, trot: 1.4, gallop: 3.6, step: [0.4, 1.3], lift: [0.045, 0.08], bounce: 0.02, rock: 0.2, stroke: 0.24, meal: { y: -0.05, pitch: 0.2, chest: 0.3, neck: 1.0, head: 0.35 } },
      pose: { sit: { y: -0.1, z: 0, pitch: -0.3, chest: 0, neck: 0.25, F: [0, 0, 0, 0], B: [0.04, 0, 0.1, 0] }, lie: { y: -0.2, z: 0, pitch: 0, chest: 0, neck: 0, F: [0.02, -0.02, 0.06, 0], B: [0.05, -0.02, 0.07, 0] } },
      ...opts,
    });
    const u = this.puppet.u;
    u.uWool = { value: new THREE.Color(look.wool) };
    u.uMug = { value: new THREE.Vector4(...new THREE.Color(look.mug).toArray(), look.k) };
    this.lamb = lamb;
    this.scaleNow = this.size;
    this.wag = lamb ? 0.5 : 0.2;
    this.top = 0.62 * this.size; // where a jumper lands, metres
    this.wob = new Spring(1, 230, 6.5);
    this.held = 0;
    this.bleatT = 9;
    this.tricks = ["hop"];
    this.flick = { L: 9, R: 9 };
    for (const m of this.puppet.eyes) {
      m.material.uniforms.uLid.value.set(look.k ? look.mug : "#4e3f3e").multiplyScalar(0.8);
      if (!lamb) continue;
      const e = m.userData.e;
      m.userData.e = { ...e, r: e.r * 1.2, pos: [e.pos[0] * 1.02, e.pos[1] - 0.004, e.pos[2] + 0.002] };
    }
    this.jiggle("tuft", { tip: [0, 0.06, 0], k: 260, c: 8, max: 0.5 }).jiggle("tail1", { tip: [0, -0.08, -0.03], k: 170, c: 6, max: 0.7 });
    for (const s of TWO) this.jiggle(`ear${s}`, { tip: [sgn(s) * 0.09, -0.02, 0], k: 320, c: 10, max: 0.6 });
  }
  /** Somebody jumped on the wool: down it goes, and up again. */
  boing(force = 1) {
    this.wob.kick(-10 * force);
    this.shock = 0.9;
    this.onBoing?.();
    return this;
  }
  /** One "mæh": mouth open, head up. onBleat() is called with it. */
  bleat() {
    this.bleatT = 0;
    this.onBleat?.();
    return this;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      m = glum(this.mood),
      f = this.trick,
      b = j.body;
    this.offset.y = 0;
    // A lamb in somebody's arms folds its legs
    this.held = damp(this.held, this.lamb && this.body?.held ? 1 : 0, 7, dt);
    this.stand = Math.min(this.stand, 1 - this.held);
    const w = clamp(this.wob.step(dt, 1), 0.42, 1.55),
      s = 1 / Math.sqrt(w);
    b.scale.y *= w;
    b.scale.x *= s;
    b.scale.z *= lerp(1, s, 0.6);
    b.position.y -= (1 - w) * 0.13;
    this.shock = Math.max(0, (this.shock ?? 0) - dt);
    for (const k of this.feet) k.add.x += k.sg * Math.max(0, 1 - w) * 0.12;
    j.head.scale.set(1 / Math.sqrt(s), 1 / Math.sqrt(w), 1 / Math.sqrt(s)).multiplyScalar(this.lamb ? 1.34 : 1);
    if (this.shock > 0) (this.puppet.f.open = Math.max(this.puppet.f.open, 1.2)), (this.puppet.f.pupil = 0.7);
    if (f) {
      const T = f.t % 0.62,
        up = clamp((T - 0.14) / 0.36);
      b.position.y -= bell(T, 0.16, 0.08, 0.06) * 0.05;
      if (up > 0 && up < 1) (this.offset.y = Math.sin(up * Math.PI) * 0.26), (this.stand = 1 - bell(up, 1, 0.25)), (this.tilt.z = Math.sin(up * TAU) * 0.18);
      if (T > 0.5 && f.n !== Math.floor(f.t / 0.62)) (f.n = Math.floor(f.t / 0.62)), this.wob.kick(-4.5);
      if (f.t > 1.86) this.trick = null;
    }
    // Chewing, for ever
    const chew = Math.max(this.e.eat, m === "asleep" || this.puppet.talk > 0.05 ? 0 : smooth(-0.1, 0.3, Math.sin(t * 0.37))),
      c = t * 7.5;
    j.jaw.position.x += Math.sin(c) * 0.008 * chew;
    j.jaw.position.y -= (0.5 + 0.5 * Math.cos(c)) * 0.006 * chew;
    this.bleatT += dt;
    const ble = bell(this.bleatT, this.lamb ? 0.5 : 0.75, 0.08, 0.2);
    j.neck.rotation.x -= 0.2 * ble;
    j.head.rotation.z += Math.sin(this.bleatT * 60) * 0.03 * ble;
    j.jaw.rotation.x += this.gape(dt, Math.max(this.shock > 0.4 ? 0.35 : 0, ble * (0.4 + 0.08 * Math.sin(this.bleatT * 60))), 0) * 0.9;
    j.head.rotation.x -= this.puppet.talk * 0.2;
    j.nose.position.y += Math.sin(t * 22) * 0.001;
    for (const q of TWO) {
      this.flick[q] += dt;
      if (this.now(0.25, dt)) this.flick[q] = 0;
      j[`ear${q}`].rotation.z += sgn(q) * (({ sad: -0.6, scared: -0.4, surprised: 0.45, joy: 0.25, asleep: -0.4 }[m] ?? 0) + bell(this.flick[q], 0.34, 0.06, 0.2) * Math.sin(this.flick[q] * 40) * 0.6);
    }
    j.tail1.rotation.y += Math.sin(t * 15) * 0.5 * smooth(0.5, 0.8, Math.sin(t * 0.9)) * (0.4 + this.wag);
    this.brows(0.16);
  }
}

// --- Hen and rooster ----------------------------------------------------------------------------
const HEN_PATTERN = COAT_GLSL + /* glsl */ `
  uniform float uCock; uniform vec4 uCoat, uCollar; uniform vec2 uFleck; // colours with their share; bars, lacing
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    float w = texture2D(uNoise, p.zy * 2.0 + p.x).a - 0.5; vec3 gold = vec3(0.80, 0.27, 0.030), green = vec3(0.014, 0.085, 0.070), cream = mix(vec3(0.74, 0.50, 0.26), uCollar.rgb, uCollar.a);
    if (uCock < 0.5 && (id == 10 || id == 36)) {
      alb = mix(alb, uCoat.rgb * (id == 36 ? 0.85 : 1.0), uCoat.a);
      float bar = smoothstep(0.06, -0.06, abs(fract((p.y * 1.0 - p.z * 0.75 + 0.006 * sin(p.x * 60.0)) * 38.0) - 0.5) - 0.25); alb = mix(alb, vec3(0.52, 0.50, 0.48), bar * uFleck.x); cream = mix(cream, vec3(0.70, 0.68, 0.65), bar * uFleck.x);
    }
    if (id == 10) {
      vec2 g = p.zy * 48.0 + p.x * 14.0; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g) - 0.5; float sc = smoothstep(0.55, 0.15, length(f + vec2(0.0, 0.25)));
      vec3 hen = alb * (0.70 + 0.50 * sc + 0.4 * w); hen = mix(hen, vec3(0.05, 0.035, 0.04), uFleck.y * smoothstep(0.42, 0.62, length(f + vec2(0.0, 0.25))) * 0.8); hen = mix(hen, cream * (0.85 + 0.3 * sc), smoothstep(0.27, 0.32, p.y + 0.5 * (p.z - 0.07) + w * 0.03) * step(-0.02, p.z));
      vec3 cock = mix(green * (0.7 + 0.8 * sc), gold * (0.75 + 0.4 * sc + 0.3 * w), smoothstep(0.255, 0.270, p.y + 0.15 * abs(p.z) + w * 0.03)); cock = mix(cock, vec3(0.86, 0.46, 0.07), smoothstep(0.30, 0.36, p.y) * step(0.0, p.z));
      vec3 c = mix(hen, cock, uCock); if (p.z > 0.0) c = mix(c, vec3(0.62, 0.035, 0.035), on(blob(vec3(abs(p.x), p.yz), vec3(0.031, 0.378, 0.118), vec3(0.020, 0.021, 0.028)), 0.002)); return muddy(c, p);
    }
    if (id == 36) { float r = fract((-p.z + p.y * 0.4) * 34.0); float l = 0.72 + 0.4 * smoothstep(0.0, 0.5, r); vec3 c = mix(alb * l, (p.z < -0.05 && p.z > -0.12 && p.y < 0.24 ? vec3(0.62, 0.16, 0.02) : green * 1.3) * l, uCock); return muddy(c, p); }
    if (id == 27) { float l = abs(fract((p.x * 0.6 + p.y * 0.2 - p.z * 0.2) * 60.0) - 0.5); return alb * (0.75 + 0.5 * l) + vec3(0.0, 0.02, 0.05) * pow(1.0 - abs(n.x), 3.0); }
    return alb;
  }
`;
/** Four sorts of hens: coat, collar (null = as painted), white bars, dark lacing. */
const HENS = [
  { coat: null, collar: null, fleck: [0, 0] }, // brown
  { coat: "#f7f0e2", collar: "#fffaf0", fleck: [0, 0] }, // white
  { coat: "#2f2c33", collar: "#39353d", fleck: [0.95, 0] }, // dark with bars
  { coat: "#df9238", collar: "#eeb055", fleck: [0, 0.5] }, // golden with dark lace
];
export class Hen extends Bird {
  /** opts.rooster: true for the cockerel. opts.tint: 1 brown, 2 white, 3 dark with white bars, 4 golden. */
  constructor(data, opts = {}) {
    const cock = !!opts.rooster;
    super(data, {
      name: cock ? "rooster" : "hen",
      pattern: HEN_PATTERN,
      furDense: 1.7,
      furClump: 2.6,
      furRoot: 0.76,
      groups: [cock ? "rooster" : "hen"],
      headHeight: 0.38,
      radius: 0.17,
      turn: 13,
      gait: { walk: 0.3, trot: 0.8, gallop: 9, step: [0.17, 0.4], duty: [0.62, 0.5, 0.45], lift: [0.036, 0.05], bounce: 0.005, rock: 0, stroke: 0.11, meal: { y: -0.05, pitch: 0.62, chest: 0.35, neck: 0.95, head: -0.35 } },
      pose: { sit: { y: -0.085, z: 0, pitch: -0.03, chest: 0, neck: 0, F: [0, 0, 0.02, 0] }, lie: { y: -0.095, z: 0, pitch: 0, chest: 0, neck: 0.1, F: [0, 0, 0.02, 0] } },
      air: { hz: 6, amp: 0.8, pitch: 0.05, span: 1.45, rest: 0.25, bob: 0.02, waddle: 0.1, level: true, bobZ: 0.032 },
      ...opts,
    });
    const H = HENS[((opts.tint || 1) - 1) % HENS.length],
      col = (c) => ({ value: c ? new THREE.Vector4(...new THREE.Color(c).toArray(), 1) : new THREE.Vector4(0, 0, 0, 0) });
    Object.assign(this.puppet.u, { uCock: { value: cock ? 1 : 0 }, uCoat: col(H.coat), uCollar: col(H.collar), uFleck: { value: new THREE.Vector2(...H.fleck) } });
    this.cock = cock;
    if (cock) this.lids("#c9762a");
    this.scaleNow = cock ? 1.12 : 1;
    this.next = 2;
    this.crowT = 9;
    this.tricks = ["flap"];
    this.jiggle("comb", { tip: [0, 0.035, 0], k: 340, c: 8, max: 0.5 }).jiggle("wattle", { tip: [0, -0.035, 0.005], k: 240, c: 6, max: 0.8 });
    if (cock) this.jiggle("tail2", { tip: [0, 0.03, -0.13], k: 170, c: 7, max: 0.5 });
  }
  /** Hen: a surprised cluck. Rooster: the whole kykeliky (about 2 s). onCrow() is called when the beak opens. */
  crow() {
    this.crowT = 0;
    this.onCrow?.();
    return this;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      f = this.trick;
    this.offset.y = 0;
    this.crowT += dt;
    const len = this.cock ? 2.1 : 0.4,
      cr = bell(this.crowT, len, this.cock ? 0.35 : 0.08, this.cock ? 0.4 : 0.2);
    if (f) {
      const u = clamp(f.t / 1.1);
      this.offset.y = Math.sin(u * Math.PI) * 0.22;
      this.stand = 1 - bell(f.t, 1.1, 0.12, 0.12);
      if (f.t > 1.05 && !f.l) (f.l = true), this.land(0.6);
      if (f.t > 1.4) this.trick = null;
    }
    this.flutter = Math.max(f && f.t < 1.15 ? 1 : 0, this.cock ? bell(this.crowT, 0.5, 0.08, 0.2) * 0.8 : 0, this.mood === "scared" && this.move > 0.3 ? 0.7 : 0);
    this.bird(dt);
    j.neck.rotation.x += cr * (this.cock ? -0.35 : 0.1);
    j.neck.scale.y = 1 + cr * (this.cock ? 0.28 : 0.06);
    j.head.rotation.x -= cr * (this.cock ? 0.45 : 0.1);
    j.body.rotation.x -= cr * (this.cock ? 0.25 : 0.04);
    j.jaw.rotation.x += this.gape(dt, cr * (0.6 + 0.1 * Math.sin(t * 40)), 0.2) * 1.2;
    // One eye at a time, in jerks
    this.next -= dt;
    if (this.next < 0) (this.next = 0.35 + Math.random() * 1.5), (this.gz = [(Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5]);
    const q = (1 - this.e.eat) * (1 - this.move * 0.7) * (this.lookPoint ? 0.2 : 1) * (1 - cr);
    this.gx = damp(this.gx ?? 0, (this.gz?.[0] ?? 0) * q, 26, dt);
    this.gy = damp(this.gy ?? 0, (this.gz?.[1] ?? 0) * q, 26, dt);
    this.gr = damp(this.gr ?? 0, (this.gz?.[2] ?? 0) * q, 26, dt);
    j.head.rotation.y += this.gx;
    j.head.rotation.x += this.gy;
    j.head.rotation.z += this.gr;
    j.tail1.rotation.x += Math.sin(t * 1.7) * 0.03 - 0.25 * (glum(this.mood) === "sad" ? 1 : 0);
    j.tail1.rotation.y += Math.sin(this.phase) * 0.12 * this.move + Math.sin(t * 16) * 0.12 * smooth(0.8, 0.95, Math.sin(t * 0.7));
    if (this.sit > 0.01) j.chest.scale.set(1 + 0.08 * this.sit, 1, 1), j.body.scale.multiplyScalar(1 + 0.05 * this.sit);
  }
}

// --- Duck and ducklings ----------------------------------------------------------------------------
const DUCK_PATTERN = COAT_GLSL + /* glsl */ `
  uniform float uChick, uDrake;
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    float w = texture2D(uNoise, p.zy * 2.0 + p.x).a - 0.5; vec3 yel = vec3(0.80, 0.52, 0.115) * (0.95 + 0.35 * w);
    if (id == 10) {
      float v = 0.5 + 0.5 * sin((p.y * 210.0 + sin(p.z * 90.0) * 1.3)); vec3 c = vec3(0.50, 0.47, 0.42) * (0.82 + 0.25 * v + 0.2 * w);
      c = mix(c, vec3(0.20, 0.070, 0.030) * (0.9 + 0.8 * w), smoothstep(0.040, 0.052, p.z + w * 0.02 - 0.10 * (0.14 - p.y)) * step(p.y, 0.235)); c = mix(c, vec3(0.020, 0.022, 0.028), smoothstep(-0.115, -0.128, p.z + w * 0.015)); c = mix(c, vec3(0.80, 0.77, 0.70), smoothstep(-0.150, -0.158, p.z));
      float neck = p.y - 0.10 * (p.z - 0.09); c = mix(c, vec3(0.82, 0.79, 0.72), step(0.218, neck) * step(0.0, p.z)); c = mix(c, mix(vec3(0.006, 0.15, 0.060), vec3(0.012, 0.075, 0.13), smoothstep(0.0, 0.8, n.y + w)), smoothstep(0.2275, 0.2305, neck) * step(0.0, p.z));
      if (uDrake < 0.5) { // mother: every feather brown with a pale edge, a dark line through the eye
        vec2 g = p.zy * vec2(46.0, 52.0) + p.x * 16.0; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 q = fract(g) - 0.5; float d = length(q * vec2(1.0, 0.85) + vec2(0.0, -0.12)); vec3 pale = vec3(0.56, 0.36, 0.185) * (0.92 + 0.5 * w);
        c = mix(vec3(0.135, 0.070, 0.034), pale, smoothstep(0.30, 0.40, d)); c = mix(c, vec3(0.30, 0.165, 0.075), smoothstep(0.17, 0.11, d) * 0.7); c = mix(c, pale * 1.1, smoothstep(0.10, 0.075, p.y) * 0.7);
        if (p.y > 0.215 && p.z > 0.0) { float st = texture2D(uNoise, p.zy * vec2(3.0, 9.0) + p.x).b; vec3 hd = mix(pale * 1.12, vec3(0.22, 0.12, 0.055), smoothstep(0.50, 0.75, st) * 0.7); c = mix(c, hd, smoothstep(0.215, 0.245, p.y)); c = mix(c, vec3(0.115, 0.058, 0.028), on(min(0.309 - p.y + 0.25 * abs(p.x) + w * 0.01, abs(p.y - 0.293 - 0.15 * (p.z - 0.12)) - 0.0042 - 0.02 * max(0.0, 0.115 - p.z)), 0.004) * 0.85); }
      }
      vec3 k = mix(yel, vec3(0.25, 0.13, 0.035), smoothstep(0.02, -0.02, blob(p, vec3(0.0, 0.215, -0.06), vec3(0.075, 0.055, 0.125)) + w * 0.03) * 0.75); k = mix(k, vec3(0.25, 0.13, 0.035), on(blob(p, vec3(0.0, 0.335, 0.085), vec3(0.030, 0.022, 0.052)) + w * 0.01, 0.006) * 0.8);
      return muddy(mix(c, k, uChick), p);
    }
    if (id == 36) { float r = 0.78 + 0.34 * smoothstep(0.0, 0.5, fract((-p.z + p.y * 0.5) * 30.0)); vec3 c = mix(vec3(0.24, 0.135, 0.065), vec3(0.27, 0.235, 0.21), uDrake) * r; float s = -p.z - 0.075 + p.y * 0.3 - 0.045; c = mix(c, vec3(0.80), on(abs(s) - 0.021, 0.002)); c = mix(c, vec3(0.025, 0.075, 0.42), on(abs(s) - 0.016, 0.002)); return muddy(mix(c, yel * 0.92, uChick), p); }
    if (uDrake < 0.5 && uChick < 0.5 && p.y > 0.24) alb = mix(alb, vec3(0.13, 0.070, 0.030), 0.75 * on(blob(p, vec3(0.0, 0.292, 0.160), vec3(0.016, 0.016, 0.030)), 0.006)); // a dark saddle on her bill
    return alb;
  }
`;
export class Duck extends Bird {
  /** The brown mother. opts.drake: the green-headed father. opts.chick: a yellow duckling (0.17 m). */
  constructor(data, opts = {}) {
    const chick = !!opts.chick,
      drake = !!opts.drake;
    super(data, {
      name: chick ? "duckling" : "duck",
      pattern: DUCK_PATTERN,
      furDense: 1.8,
      furClump: 2.6,
      furRoot: 0.76,
      furLen: chick ? data.fur * 1.7 : data.fur,
      groups: drake ? ["drake"] : [],
      size: chick ? 0.5 : 1,
      headHeight: chick ? 0.3 : 0.28,
      radius: chick ? 0.08 : 0.16,
      turn: 9,
      gait: { walk: 0.3, trot: 0.7, gallop: 9, step: [0.13, 0.26], duty: [0.62, 0.55, 0.5], lift: [0.022, 0.03], bounce: 0.005, rock: 0, stroke: 0.075, meal: { y: -0.03, pitch: 0.5, chest: 0.3, neck: 0.8, head: -0.1 } },
      pose: { sit: { y: -0.062, z: 0, pitch: -0.05, chest: 0, neck: 0, F: [0, 0, 0.02, 0] }, lie: { y: -0.066, z: 0, pitch: 0, chest: 0, neck: 0.25, F: [0, 0, 0.02, 0] } },
      air: { hz: 5, amp: 0.85, pitch: 0.12, span: 1.55, rest: 0.15, bob: 0.025, waddle: 0.17, level: true, bobZ: 0.012 },
      ...opts,
    });
    Object.assign(this.puppet.u, { uChick: { value: chick ? 1 : 0 }, uDrake: { value: drake ? 1 : 0 } });
    if (!chick && !drake) this.lids("#a9845a");
    this.chick = chick;
    this.scaleNow = chick ? 0.5 : 1;
    if (chick)
      for (const m of this.puppet.eyes) {
        // Big round button eyes, further forward, so that they look out of the down
        const e = m.userData.e,
          s = Math.sign(e.pos[0]);
        m.userData.e = { ...e, r: e.r * 1.3, pos: [s * 0.0355, e.pos[1] - 0.006, e.pos[2] + 0.006] };
        m.material.uniforms.uLid.value.set("#d9a02c");
      }
    this.swim = 0; // 0..1 floats: put y at the surface of the water (a swimming game body does all this by itself)
    this.swimNow = 0;
    this.quackT = 9;
    this.tricks = ["shake"];
    this.wag = 0.3;
    this.jiggle("tail1", { tip: [0, 0.02, -0.06], k: 380, c: 9, max: 0.4 });
  }
  quack() {
    this.quackT = 0;
    this.onQuack?.();
    return this;
  }
  act(dt) {
    const g = this.body;
    if (g?.swims && g.spaceObj?.water && (this.wet = (this.wet ?? 0) - dt) <= 0) {
      this.wet = 0.12;
      g.draft = 0; // the body floats exactly on the surface, and we sink into it ourselves
      this.swim = g.spaceObj.water(this.pos.x, this.pos.z) - g.spaceObj.floor(this.pos.x, this.pos.z, 999) > 0.12 ? 1 : 0;
    }
    const j = this.j,
      t = this.t,
      b = j.body,
      f = this.trick,
      sad = glum(this.mood) === "sad" ? 1 : 0,
      S = (this.swimNow = damp(this.swimNow, this.swim, 6, dt));
    this.offset.y = 0;
    this.quackT += dt;
    const qk = this.quackT < 0.9 ? Math.max(0, Math.sin(this.quackT * TAU * 2.2)) * bell(this.quackT, 0.9, 0.05, 0.2) : 0;
    // On land they waddle; on water they do nothing at all, very busily underneath
    this.move *= 1 - S;
    this.flutter = f ? bell(f.t - 0.35, 0.8, 0.12, 0.2) : 0;
    this.bird(dt);
    this.stand = Math.min(this.stand, 1 - S);
    this.paddle = 0.034 * S * (0.45 + 0.55 * smooth(0, 0.4, this.speed));
    this.beatFeet = (this.beatFeet ?? 0) + dt * lerp(4.5, 13, smooth(0, 0.7, this.speed));
    b.position.y -= 0.088 * S;
    this.offset.y += (Math.sin(t * 1.9) * 0.008 + Math.sin(t * 3.1 + 1) * 0.004) * S * this.size;
    b.rotation.x += Math.sin(t * 1.7) * 0.035 * S;
    b.rotation.z += Math.sin(t * 1.3 + 0.6) * 0.045 * S;
    // Bottoms up: dabbling in the water
    const dab = S * this.e.eat;
    if (dab > 0.01) {
      b.rotation.x += (1.15 + 0.08 * Math.sin(t * 6)) * dab;
      b.position.y -= 0.005 * dab;
      j.neck.rotation.x -= 0.5 * dab;
      j.tail1.rotation.y += Math.sin(t * 17) * 0.4 * dab;
    }
    if (f) {
      const e = bell(f.t, 1.3, 0.25, 0.25);
      b.rotation.x -= 0.5 * e;
      j.neck.scale.y = 1 + 0.2 * e;
      b.rotation.y += Math.sin(f.t * 40) * 0.12 * e;
      j.head.rotation.y -= Math.sin(f.t * 40 - 0.6) * 0.3 * e;
      if (f.t > 1.3) this.trick = null;
    }
    j.tail1.rotation.x -= 0.4 * this.e.cry;
    j.tail1.rotation.y += Math.sin(t * 19) * 0.45 * smooth(0.55, 0.85, Math.sin(t * 0.8 + 1)) * (0.5 + this.wag) * (1 - sad) + Math.sin(this.phase) * 0.12 * this.move;
    j.neck.rotation.x += qk * 0.14;
    j.head.rotation.x -= qk * 0.3;
    j.jaw.rotation.x += this.gape(dt, qk * 0.6, 0.12) * 1.1;
    if (this.chick) {
      j.head.scale.setScalar(1.42);
      j.bill.scale.set(0.86, 0.95, 0.6);
      j.jaw.scale.set(0.86, 1, 0.6);
      j.neck.scale.set(1, 0.78, 1);
      for (const s of TWO) j[`wing${s}`].scale.multiplyScalar(0.72);
      j.head.rotation.z += Math.sin(t * 2.3) * 0.08;
    }
  }
}

// --- Gull -------------------------------------------------------------------------------------------
const GULL_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 36) { float s = -p.z; vec3 c = alb * (0.84 + 0.26 * smoothstep(0.0, 0.5, fract((s + p.y * 0.5) * 24.0))); c = mix(c, vec3(0.80, 0.79, 0.76), on(abs(s - 0.158) - 0.006, 0.002)); c = mix(c, vec3(0.020, 0.020, 0.026), smoothstep(0.166, 0.170, s)); c = mix(c, vec3(0.8), on(length(vec2(s - 0.236, p.y - 0.184)) - 0.010, 0.002)); return muddy(c, p); }
    if (id == 10) { float w = texture2D(uNoise, p.zy * 2.0 + p.x).a - 0.5; vec3 c = alb * (0.98 + 0.2 * w); c = mix(c, vec3(0.32, 0.36, 0.41), on(blob(p, vec3(0.0, 0.262, -0.03), vec3(0.052, 0.030, 0.095)) + w * 0.01, 0.006)); return muddy(c, p); }
    return alb;
  }
`;
export class Gull extends Bird {
  constructor(data, opts = {}) {
    super(data, {
      name: "gull",
      tuck: [0.115, -0.13],
      pattern: GULL_PATTERN,
      furDense: 1.9,
      furClump: 2.6,
      furRoot: 0.84,
      headHeight: 0.34,
      radius: 0.15,
      turn: 7,
      gait: { walk: 0.3, trot: 0.8, gallop: 9, step: [0.17, 0.4], duty: [0.62, 0.5, 0.45], lift: [0.03, 0.045], bounce: 0.004, rock: 0, stroke: 0.1, meal: { y: -0.04, pitch: 0.42, chest: 0.3, neck: 1.15, head: -0.25 } },
      pose: { sit: { y: -0.075, z: 0, pitch: -0.02, chest: 0, neck: 0, F: [0, 0, 0.015, 0] }, lie: { y: -0.082, z: 0, pitch: 0, chest: 0, neck: 0.1, F: [0, 0, 0.015, 0] } },
      air: { hz: 2.5, amp: 0.55, pitch: 0.1, span: 1.75, rest: 0.13, bob: 0.03, waddle: 0.09, level: true, sweep: 0.16, bobZ: 0.02 },
      ...opts,
    });
    this.cryT = 9;
    this.tricks = ["stretch"];
    this.next = 3;
  }
  /** Head back and laugh. */
  cry() {
    this.cryT = 0;
    this.onCry?.();
    return this;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      f = this.trick;
    this.offset.y = 0;
    this.cryT += dt;
    const c = bell(this.cryT, 2.2, 0.25, 0.4),
      yap = c * (0.55 + 0.45 * Math.sin(this.cryT * 21));
    this.flutter = f ? bell(f.t, 1.5, 0.3) * 0.9 : c * 0.12;
    this.bird(dt);
    if (f && f.t > 1.5) this.trick = null;
    const d = smooth(0, 0.7, this.cryT) * c;
    j.neck.rotation.x += (this.cryT < 0.45 ? 0.5 * c : -0.55 * d) * (1 - this.flyNow);
    j.head.rotation.x -= 0.55 * d * (1 - this.flyNow);
    j.neck.scale.y = 1 + 0.18 * c;
    j.jaw.rotation.x += this.gape(dt, yap * 0.7, 0.2) * 1.1;
    this.next -= dt;
    if (this.next < 0) (this.next = 0.8 + Math.random() * 2.4), (this.gz = (Math.random() - 0.5) * 1.7);
    this.gx = damp(this.gx ?? 0, (this.gz ?? 0) * (1 - this.move) * (this.lookPoint ? 0.1 : 1) * (1 - c), 14, dt);
    j.head.rotation.y += this.gx * (1 - 0.7 * this.flyNow);
    j.tail1.rotation.x += Math.sin(t * 1.3) * 0.03 - 0.1 * this.flyNow;
    j.tail1.scale.x = 1 + 1.1 * this.flyNow;
    j.tail1.rotation.z += clamp(this.turnRate * 0.2, -0.5, 0.5) * this.flyNow;
  }
}

// --- Frog -------------------------------------------------------------------------------------------
const FROG_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10 && id != 1) return alb; if (id == 1 && (alb.r > 0.4 || p.y < 0.078)) return alb;
    float w = texture2D(uNoise, p.xz * 4.0 + p.y).a - 0.5; vec3 c = alb * (0.92 + 0.5 * w);
    c = mix(c, vec3(0.70, 0.62, 0.32), smoothstep(0.050, 0.030, p.y + abs(p.x) * 0.15) * step(n.y, 0.35) * step(abs(p.x), 0.060));
    c = mix(c, vec3(0.42, 0.62, 0.10), on(abs(p.x) - 0.0045 - w * 0.004, 0.0015) * step(0.075, p.y)); // a light line down the back
    vec2 g = p.xz * 34.0 + 7.0; vec2 h = hash22(floor(g)); c = mix(c, vec3(0.045, 0.13, 0.020), on(length(fract(g) - 0.3 - 0.4 * h) - 0.16 - 0.16 * h.x, 0.04) * step(0.35, h.y) * smoothstep(0.045, 0.060, p.y) * 0.85);
    return muddy(c, p);
  }
`;
export class Frog extends Fourfoot {
  constructor(data, opts = {}) {
    super(data, {
      name: "frog",
      pattern: FROG_PATTERN,
      face: { y: 0.0715, scale: 0.05, mouthY: 0, mouthW: 0.88, blushAmount: 0, front: -0.35, line: 0.045, teeth: 0 },
      headHeight: 0.1,
      radius: 0.1,
      turn: 14,
      gait: { bound: true, walk: 0.2, trot: 0.5, gallop: 2.2, step: [0.34, 1.0], duty: [0.3, 0.28, 0.24], lift: [0.03, 0.05], bounce: 0.024, sink: 0.007, rock: 0.3, stroke: 0.08, meal: { y: 0, pitch: 0.1, chest: 0.05, neck: 0.05, head: 0.05 } },
      pose: { sit: { y: 0, z: 0, pitch: -0.22, chest: 0, neck: 0.1, F: [0, 0, 0, 0], B: [0, 0, 0, 0] }, lie: { y: -0.018, z: 0, pitch: 0.02, chest: 0, neck: 0, F: [0.012, 0, 0.01, 0], B: [0.01, 0, 0, 0] } },
      ...opts,
    });
    this.croakT = 9;
    this.next = 1 + Math.random() * 5;
    this.sac = new Spring(0, 260, 13);
    this.tricks = ["flip"];
    for (const f of this.feet) f.bow = f.front ? 0.9 : 1.7; // knees out to the sides
  }
  footfall(k) {
    return { FL: 0, FR: 0, BL: 0.42, BR: 0.42 }[k];
  }
  /** A big stretch is a hiccup: the throat pops out. */
  hopStretch(force = 1) {
    super.hopStretch(force);
    if (force > 1) this.sac.kick(16 * force);
  }
  /** Blows up the throat (croaks by itself now and then as well). onCroak() on each. */
  croak() {
    this.croakT = 0;
    this.onCroak?.();
    return this;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      f = this.trick,
      b = j.body;
    this.offset.y = 0;
    this.next -= dt * (1 - this.move) * (this.mood === "scared" ? 0 : 1);
    if (this.next < 0) (this.next = 4 + Math.random() * 7), this.croak();
    this.croakT += dt;
    const c = this.croakT < 1.3 ? Math.max(0, Math.sin(this.croakT * TAU * 1.55 - 0.3)) : 0,
      s = Math.max(0, this.sac.step(dt, Math.max(c, this.puppet.talk)));
    j.throat.scale.setScalar(1 + 0.05 * Math.sin(t * 9) + s * 0.85);
    j.throat.position.z += s * 0.012;
    j.head.rotation.x -= s * 0.1;
    b.scale.x *= 1 - s * 0.05;
    b.position.y += s * 0.004;
    if (f) {
      // A somersault, because nobody said he could not
      const u = clamp((f.t - 0.2) / 0.75);
      b.position.y -= bell(f.t, 0.24, 0.14, 0.06) * 0.018;
      if (u > 0 && u < 1) (this.offset.y = Math.sin(u * Math.PI) * 0.34), (b.rotation.x -= TAU * smooth(0.12, 0.9, u)), (this.stand = 1 - bell(u, 1, 0.12));
      if (u >= 1 && !f.l) (f.l = true), this.land(1);
      if (f.t > 1.3) this.trick = null;
    }
    // Long legs in the air
    const fly = Math.max(this.airNow, 1 - this.stand, this.run * smooth(0.2, -0.6, Math.cos(this.phase - 0.9 * TAU + Math.PI)));
    for (const k of this.feet) if (!k.front) k.add.z -= 0.05 * fly;
  }
}

// --- Hedgehog ---------------------------------------------------------------------------------------
const HEDGE_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 36) return alb; if (id != 10) return alb; float w = texture2D(uNoise, p.xz * 5.0 + p.y * 3.0).b;
    if (alb.r < 0.25) return muddy(mix(vec3(0.080, 0.045, 0.028), vec3(0.62, 0.44, 0.27), smoothstep(0.35, 0.75, w)), p); return muddy(alb, p);
  }
`;
export class Hedgehog extends Scurry {
  constructor(data, opts = {}) {
    super(data, { name: "hedgehog", pattern: HEDGE_PATTERN, furDense: 0.85, furClump: 1.0, furRoot: 0.34, turn: 8, pace: { stride: 0.055, hz: 5.5, hop: 0.004, waggle: 0.13, breath: 3, look: 9 }, ...opts });
    this.headHeight = 0.08;
    this.radius = 0.11;
    this.curl = 0; // 0..1 rolls up (also by itself when scared)
    this.cu = 0;
    this.tricks = ["roll"];
    this.furBase *= 0.95;
  }
  perform(f, b) {
    const T = f.t;
    this.rolled = bell(T, 2.3, 0.3, 0.4);
    const u = smooth(0.45, 1.6, T);
    this.spinX = TAU * (T > 1.65 ? 0 : u);
    this.offset.y = Math.sin(u * Math.PI) * 0.03;
    if (T > 2.3) (this.trick = null), (this.rolled = 0), (this.spinX = 0);
    return 0;
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      c = (this.cu = damp(this.cu, Math.max(this.curl, this.rolled ?? 0, this.mood === "scared" ? 1 : 0), 10, dt)),
      b = j.body,
      h = j.head;
    if (!this.trick) (this.rolled = 0), (this.spinX = 0);
    this.brows(0.02);
    if (c < 0.003) return;
    const peek = this.trick ? 0 : 0.62 * smooth(0.72, 0.86, Math.sin(t * 0.9)) * smooth(0.9, 1, c), // is it over?
      k = c * (1 - peek);
    b.position.y -= 0.022 * k;
    b.scale.x *= 1 + 0.06 * k;
    b.scale.y *= 1 + 0.26 * k;
    b.scale.z *= 1 - 0.1 * k;
    b.rotation.x += this.spinX ?? 0;
    h.position.z -= 0.072 * k;
    h.position.y -= 0.002 * k;
    h.scale.setScalar(1 - 0.5 * k);
    h.rotation.x += 0.7 * k;
    h.rotation.y += Math.sin(t * 2.6) * 0.3 * peek;
    j.nose.position.y += Math.sin(t * 40) * 0.0016 * peek;
    for (const q of ["FL", "FR", "BL", "BR"]) (j[`leg${q}`].position.y += 0.026 * k), j[`leg${q}`].scale.setScalar(1 - 0.5 * k);
    this.puppet.u.uFurLen.value = this.puppet.data.fur * (0.95 + 0.25 * k + 0.05 * Math.sin(t * 20) * k);
  }
}

// --- Squirrel ---------------------------------------------------------------------------------------
const SQUIRREL_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id == 27) { float w = texture2D(uNoise, p.zy * 3.0 + p.x).a - 0.5; return muddy(alb * (0.95 + 0.7 * w) + vec3(0.05, 0.012, 0.0), p); }
    if (id != 10) return alb; if (lum(alb) > 0.5) return alb;
    float w = texture2D(uNoise, p.xy * 3.0 + p.z).a - 0.5; vec3 c = alb * (0.95 + 0.5 * w), cream = vec3(0.84, 0.70, 0.50);
    c = mix(c, cream, on(blob(p, vec3(0.0, 0.088, 0.045), vec3(0.030, 0.045, 0.035)) + w * 0.01, 0.005)); if (p.y > 0.13) c = mix(c, cream, on(min(blob(p, vec3(0.0, 0.147, 0.095), vec3(0.030, 0.0135, 0.03)), blob(vec3(abs(p.x), p.yz), vec3(0.027, 0.180, 0.092), vec3(0.0175, 0.0175, 0.014))) + w * 0.004, 0.003));
    return muddy(c, p);
  }
`;
export class Squirrel extends Fourfoot {
  constructor(data, opts = {}) {
    super(data, {
      name: "squirrel",
      pattern: SQUIRREL_PATTERN,
      furDense: 1.7,
      furClump: 2.0,
      furRoot: 0.62,
      headHeight: 0.18,
      radius: 0.11,
      turn: 16,
      gait: { bound: true, walk: 0.2, trot: 0.6, gallop: 3.2, step: [0.26, 0.95], duty: [0.36, 0.34, 0.26], lift: [0.025, 0.045], bounce: 0.018, rock: 0.42, stroke: 0.09, meal: { y: 0, pitch: 0, chest: 0, neck: 0.12, head: 0.1 } },
      pose: { sit: { y: 0.004, z: -0.02, pitch: -0.72, chest: -0.12, neck: 0.68, F: [-0.016, 0.082, 0.012, 0.4], B: [0.004, 0, 0.012, 0] }, lie: { y: -0.036, z: 0, pitch: 0, chest: 0, neck: -0.05, F: [0.006, -0.004, 0.03, 0], B: [0.02, -0.004, 0.0, 0] } },
      ...opts,
    });
    this.wag = 0.1;
    this.lids("#d39a66");
    this.tricks = ["chase"];
    this.flickT = 9;
    for (const [n, tip, k] of [["tail2", [0, 0.08, -0.01], 230], ["tail3", [0, 0.07, 0.02], 170], ["tail4", [0, 0.05, -0.04], 140]]) this.jiggle(n, { tip, k, c: 8, max: 0.7 });
  }
  footfall(k) {
    return { FL: 0, FR: 0.06, BL: 0.45, BR: 0.45 }[k];
  }
  act(dt) {
    const j = this.j,
      t = this.t,
      f = this.trick,
      e = this.e.eat;
    this.offset.y = 0;
    // It can only eat sitting up, with the nut in both hands, and that is also how it cries
    const cry = this.e.cry * this.sit,
      up = this.eat > 0.5 || this.mood === "cry";
    if (up && !this.sitting) this.sitting = this.selfSit = true;
    if (this.selfSit && this.eat < 0.1 && this.mood !== "cry") this.sitting = this.selfSit = false;
    const nut = e > 0.05 && this.sit > 0.4;
    if (nut !== !!this.nut) (this.nut = nut), this.puppet.show(nut ? ["base", "nut"] : ["base"], this.opts);
    const nib = e * Math.max(0, Math.sin(t * 27)) * smooth(-0.5, 0, Math.sin(t * 2.6));
    if (this.sit > 0.01) {
      // Both hands go where the face is: the nut under the nose, or fists in the eyes
      j.neck.rotation.x += 0.2 * e * this.sit;
      j.head.rotation.x += 0.12 * e * this.sit;
      rel(j.head, m1);
      const w = clamp(e + cry) * this.sit,
        hb = j.head.userData.bind;
      for (const k of this.feet)
        if (k.front && w > 0.01) {
          const r = Math.sin(t * 8.4 + (k.sg > 0 ? 0 : 0.8));
          v0.set(k.sg * lerp(0.013, 0.024 + 0.004 * r, cry), lerp(0.137 + nib * 0.003, 0.172 + 0.005 * r, cry), lerp(0.133, 0.118, cry)).sub(hb).applyMatrix4(m1).sub(k.at);
          k.add.lerp(v0, w);
        }
    }
    j.jaw.position.y -= this.gape(dt, 0, 0) * 0.012 + nib * 0.0022;
    if (f) {
      // Round and round after its own tail
      const u = clamp(f.t / 1.25);
      this.tilt.y = -TAU * 3 * smooth(0, 1, u) * (u < 1 ? 1 : 0);
      j.body.rotation.y -= 0.55 * bell(u, 1, 0.2);
      j.chest.rotation.y -= 0.45 * bell(u, 1, 0.2);
      this.phase = (f.t * 26) % TAU;
      this.offset.y = Math.abs(Math.sin(f.t * 16)) * 0.018 * bell(u, 1, 0.1);
      for (const k of this.feet) k.add.y += Math.max(0, Math.sin(f.t * 26 + (k.front ? 0 : 2) + k.sg)) * 0.016 * bell(u, 1, 0.1);
      if (f.t > 1.35) this.trick = null;
    }
    // The tail: a question mark, a flag, and an opinion
    this.flickT += dt;
    if (cry < 0.1 && this.now(this.mood === "angry" || this.mood === "scared" ? 1.6 : 0.3, dt) && this.flickT > 0.5) this.flickT = 0;
    const k = bell(this.flickT, 0.42, 0.07, 0.24);
    j.tail1.rotation.x += 0.25 * k - 0.42 * this.run + 0.1 * this.sit;
    j.tail2.rotation.x += -0.35 * k - 0.35 * this.run + 0.12 * this.sit;
    j.tail3.rotation.x += 0.5 * k - 0.2 * this.run;
    j.tail2.rotation.x -= 0.45 * this.e.cry; // the flag is down
    j.tail3.rotation.x -= 0.5 * this.e.cry;
    j.tail4.rotation.x += Math.sin(t * 1.9) * 0.1;
    if (this.mood === "scared") j.tail2.scale.setScalar(1.12);
    for (const s of TWO) j[`ear${s}`].rotation.z -= sgn(s) * (({ sad: 0.6, scared: 0.7, asleep: 0.4, surprised: -0.1 }[glum(this.mood)] ?? 0) + 0.25 * bell(fract(t * 0.21 + (s === "L" ? 0 : 0.4)) * 4.7, 0.25, 0.06, 0.15));
    j.nose.position.y += Math.sin(t * 34) * 0.0009;
    this.brows(0.05);
  }
  dress() {
    if (!this.nut) return;
    // The nut turns between the paws
    const n = this.j.nut;
    v0.setFromMatrixPosition(rel(this.j.pawFL, m0)).add(v1.setFromMatrixPosition(rel(this.j.pawFR, m1))).multiplyScalar(0.5);
    v0.y += 0.006;
    v0.z += 0.004;
    n.position.copy(v0.applyMatrix4(rel(n.parent, m0).invert()));
    n.quaternion.setFromRotationMatrix(m0).multiply(q0.setFromAxisAngle(AXIS_Y, this.t * 2.2));
  }
}

// --- Crab -------------------------------------------------------------------------------------------
const CRAB_PATTERN = COAT_GLSL + /* glsl */ `
  vec3 pattern(vec3 alb, vec3 p, vec3 n, int id){
    if (id != 10) return alb; float w = texture2D(uNoise, p.xz * 3.0 + p.y).a - 0.5; vec3 c = alb * (0.95 + 0.6 * w);
    c = mix(c, c * 0.62, on(abs(length(p.xz - vec2(0.0, -0.005)) - 0.040) - 0.0016, 0.001) * step(0.08, p.y) * step(abs(p.x), 0.030)); vec2 g = p.xz * 62.0; vec2 h = hash22(floor(g)); c = mix(c, vec3(0.86, 0.50, 0.28), on(length(fract(g) - 0.3 - 0.4 * h) - 0.13 - 0.08 * h.x, 0.04) * step(0.55, h.y) * step(0.3, n.y) * 0.8);
    float tip = smoothstep(0.149, 0.143, p.z + w * 0.008); c = mix(vec3(0.10, 0.05, 0.05), c, tip); return muddy(c, p);
  }
`;
/** Walks sideways wherever it is sent, waving both claws at anybody who looks. */
export class Crab extends petLife(Actor) {
  constructor(data, opts = {}) {
    super(data, { name: "crab", pattern: CRAB_PATTERN, face: { y: 0.0555, scale: 0.026, mouthY: 0, mouthW: 0.42, blushAmount: 0, front: 0, line: 0.07 }, turn: 6, ...opts });
    this.headHeight = 0.11;
    this.radius = 0.13;
    this.puppet.headJoint = this.j.body;
    this.wave = 0; // 0..1 both claws in the air
    this.wv = 0;
    this.hide = 0; // 0..1 digs itself into the sand until only the eyes look out
    this.hd = 0;
    this.move = 0;
    this.side = 1;
    this.turnNow = 0;
    this.snipT = { L: 9, R: 9 };
    this.next = 2;
    this.tricks = ["castanets"];
    this.was = new V();
    for (const s of TWO) this.jiggle(`stalk${s}`, { tip: [0, 0.04, 0], k: 260, c: 7, max: 0.6 });
  }
  /** One snap of a claw. onSnip() on each. */
  snip(side = Math.random() < 0.5 ? "L" : "R") {
    this.snipT[side] = 0;
    this.onSnip?.();
    return this;
  }
  animate(dt) {
    const j = this.j,
      t = this.t,
      m = glum(this.mood),
      f = this.trick,
      b = j.body,
      speed = this.speed;
    this.rest();
    this.ease(dt);
    const move = (this.move = damp(this.move, smooth(0.02, 0.12, speed), 16, dt));
    // Turn a shoulder, not the face, to where it is going
    const dx = this.pos.x - this.was.x,
      dz = this.pos.z - this.was.z;
    this.was.copy(this.pos);
    if (speed > 0.05 && Math.hypot(dx, dz) > 1e-5) {
      const dir = Math.atan2(dx, dz),
        a = Math.atan2(Math.sin(dir + (Math.PI / 2) * this.side - this.yaw), Math.cos(dir + (Math.PI / 2) * this.side - this.yaw)),
        c = Math.atan2(Math.sin(dir - (Math.PI / 2) * this.side - this.yaw), Math.cos(dir - (Math.PI / 2) * this.side - this.yaw));
      if (Math.abs(c) < Math.abs(a) - 0.6) this.side *= -1;
      this.turnGoal = Math.abs(c) < Math.abs(a) - 0.6 ? c : a;
    }
    this.turnNow = damp(this.turnNow, (this.turnGoal ?? 0) * move, 9, dt);
    this.tilt.y = this.turnNow;
    this.phase += dt * TAU * clamp(speed / 0.09, 0, 6.5);
    const P = this.phase,
      go = move;
    this.offset.y = Math.abs(Math.sin(P)) * 0.006 * go;
    b.position.y += Math.sin(t * 2.3) * 0.002 * (1 - go);
    b.rotation.z = Math.sin(P) * 0.05 * go;
    b.rotation.x = -0.08 + this.headLook.y * 0.3;
    b.rotation.y = this.headLook.x * 0.6 * (1 - go);
    const hd = (this.hd = damp(this.hd, this.hide, 6, dt));
    for (const s of TWO)
      for (let i = 1; i <= 3; i++) {
        const g = sgn(s),
          ph = P + (i % 2 ? 0 : Math.PI) + (s === "L" ? 0 : Math.PI * 0.9),
          S = Math.sin(ph),
          C = Math.max(0, Math.cos(ph));
        const l = j[`leg${i}${s}`],
          k = j[`tip${i}${s}`];
        l.rotation.z += g * (C * 0.42 * go + 0.03 * Math.sin(t * 2.3 + i));
        k.rotation.z += S * 0.42 * go + g * -0.12 * C * go;
        l.rotation.z += g * -0.5 * hd;
      }
    // Claws
    this.next -= dt * (1 - go);
    if (this.next < 0) (this.next = 1.4 + Math.random() * 3.5), this.snip();
    const up = (this.wv = damp(this.wv, Math.max(this.wave, this.paw, this.wingDeed, m === "joy" || m === "angry" ? 1 : m === "happy" ? 0.35 : 0, f ? 1 : 0), 8, dt)),
      e = this.e.eat;
    for (const s of TWO) {
      const g = sgn(s);
      this.snipT[s] += dt;
      const sn = Math.max(bell(this.snipT[s], 0.34, 0.12, 0.06), bell(this.snipT[s] - 0.3, 0.3, 0.12, 0.06), f ? 0.5 + 0.5 * Math.sin(f.t * 34 + (s === "L" ? 0 : Math.PI)) : 0, this.puppet.talk);
      j[`arm${s}`].rotation.z += g * (0.62 * up + 0.12 * Math.sin(t * 3.4 + (s === "L" ? 0 : 2)) * (0.3 + up) - 0.95 * hd);
      j[`arm${s}`].rotation.y += g * (-0.25 * up - 0.45 * e + 0.12 * Math.sin(P + g) * go);
      j[`fore${s}`].rotation.x += -1.15 * up - 0.12;
      j[`fore${s}`].rotation.z += g * 0.18 * Math.sin(t * (4 + 4 * up) + (s === "L" ? 0 : 1.6)) * (0.25 + up);
      j[`fore${s}`].rotation.y += -g * (0.75 * e * (0.5 + 0.5 * Math.sin(t * 7 + (s === "L" ? 0 : Math.PI))));
      j[`claw${s}`].rotation.x += -0.25 * up;
      j[`pinch${s}`].rotation.x -= 0.1 + 0.62 * sn;
      const k = j[`stalk${s}`];
      k.rotation.x += Math.sin(t * 1.1 + g) * 0.09 - 0.2 * go;
      k.rotation.z += g * (({ surprised: -0.1, sad: -0.5, scared: 0.25 }[m] ?? -0.12) + 0.08 * Math.sin(t * 1.7 + g * 2));
      k.scale.y = 1 + ({ surprised: 0.45, scared: -0.45, sad: -0.2 }[m] ?? 0) + 0.25 * hd;
    }
    if (f) {
      b.position.y += Math.abs(Math.sin(f.t * 12)) * 0.012;
      b.rotation.z += Math.sin(f.t * 12) * 0.16;
      if (f.t > 1.7) this.trick = null;
    }
    this.whole(dt);
    this.offset.y -= 0.078 * hd;
    if (hd > 0.02 && hd < 0.95) b.rotation.y += Math.sin(t * 34) * 0.1;
  }
}

/** id → { file, make(data, opts), fur } : see CAST in cast.js */
export const ANIMALS = {
  nulle: { file: "nulle", make: (d, o) => new Nulle(d, o), fur: true },
  boelle: { file: "boelle", make: (d, o) => new Boelle(d, o), fur: true },
  frumis: { file: "frumis", make: (d, o) => new Frumis(d, o), fur: true },
  pip: { file: "marsvin", make: (d, o) => new Marsvin(d, { who: "pip", ...o }), fur: true },
  pop: { file: "marsvin", make: (d, o) => new Marsvin(d, { who: "pop", ...o }), fur: true },
  kaptajn: { file: "kaptajn", make: (d, o) => new Kaptajn(d, o), fur: true },
  sheep: { file: "sheep", make: (d, o) => new Sheep(d, o), fur: true },
  lamb: { file: "sheep", make: (d, o) => new Sheep(d, { lamb: true, ...o }), fur: true },
  hen: { file: "hen", make: (d, o) => new Hen(d, o), fur: true },
  rooster: { file: "hen", make: (d, o) => new Hen(d, { rooster: true, ...o }), fur: true },
  duck: { file: "duck", make: (d, o) => new Duck(d, o), fur: true },
  drake: { file: "duck", make: (d, o) => new Duck(d, { drake: true, ...o }), fur: true },
  duckling: { file: "duck", make: (d, o) => new Duck(d, { chick: true, ...o }), fur: true },
  gull: { file: "gull", make: (d, o) => new Gull(d, o), fur: true },
  frog: { file: "frog", make: (d, o) => new Frog(d, o), fur: false },
  hedgehog: { file: "hedgehog", make: (d, o) => new Hedgehog(d, o), fur: true },
  squirrel: { file: "squirrel", make: (d, o) => new Squirrel(d, o), fur: true },
  crab: { file: "crab", make: (d, o) => new Crab(d, o), fur: false },
  nullermand: { file: "nullermand", make: (d, o) => new Nullermand(d, o), fur: true },
};
