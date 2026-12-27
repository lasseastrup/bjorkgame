// Storsugeren: a sooty grey factory out at sea that is secretly the biggest vacuum cleaner in the world.
//
//   const s = await prop("storsuger", engine);      it brings its own rock, which stays where it is
//   s.place(440, 0, -70, -Math.PI / 2).add(scene);  y = sea level; the face looks towards +z
//   s.update(dt);                                   every frame
//
//   s.stand 0..1    0 an ordinary factory, 1 up on its legs with its eyes open and the trunk out
//   s.suck  0..1    hose stretched out, wind, red lamps, fans at full speed
//   s.bag   0..1    how full the bag of stolen colours is
//   s.strain 0..1   too much: shakes, swells, looks worried
//   s.happy 0..1    afterwards: flowers in the chimneys, paint on the walls, a bit crooked
//   s.burst()       the bag goes bang (s.mend() sews it up again)
//   s.gaze          a point in the world to look at, or null
//   s.onStep        (x, y, z, foot) => {} when a foot comes down
//
// To make it walk, move s.root.position (as fast as you like): the legs find their own way over the
// ground, a pair of feet lands every STRIDE metres. Lift root.position.y or roll it over and the legs
// kick in the air. Spots: nozzle, cabin (a man fits there), eyes, bag, chimneyL, chimneyR, smoke.
import * as THREE from "three";
import { Prop, PropSet } from "./props.js";
import { rawHeight } from "./map.js";
import { G, WORLD_SIZE } from "../render/globals.js";
import { clamp, lerp, smooth, damp, Spring, TAU, ease } from "../core/math.js";

export const STRIDE = 33.25; // metres between one landing and the next
const LIFT = 20, // how far the factory rises
  ROCK = 4.1, // top of its rock
  TUBE = 8,
  ANKLE = 1.7,
  SEGMENT = 2.6,
  N = 8; // joints in the hose
const HIP = [
    [7.6, 4.6, 5],
    [-7.6, 4.6, 5],
    [7.6, 4.6, -5],
    [-7.6, 4.6, -5],
  ],
  HOME = [
    [9.4, 6.8],
    [-9.4, 6.8],
    [9.4, -6.8],
    [-9.4, -6.8],
  ],
  PAIR = [0, 1, 1, 0]; // feet that move together

const V = () => new THREE.Vector3();
const [a, b, c, d, e, t0, t1] = Array.from({ length: 7 }, V),
  q0 = new THREE.Quaternion(),
  m0 = new THREE.Matrix4(),
  inv = new THREE.Matrix4(),
  DOWN = new THREE.Vector3(0, -1, 0);

/** How much colour (0 .. 1) there is on the map here. */
function colourAt(x, z) {
  const im = G.uRestore.value?.image;
  if (!im?.data || G.uRestore.value.isRenderTargetTexture) return 1;
  const at = (v, n) => clamp(Math.floor((v / WORLD_SIZE + 0.5) * n), 0, n - 1);
  return im.data[(at(z, im.height) * im.width + at(x, im.width)) * (im.data.length / (im.width * im.height))] / 255;
}

/** Points along a bent hose, evenly spaced. */
class Curve {
  constructor(n = 28) {
    this.p = Array.from({ length: n + 1 }, V);
    this.l = new Float32Array(n + 1);
    this.n = n;
  }
  set(p0, p1, p2, p3) {
    let L = 0;
    for (let i = 0; i <= this.n; i++) {
      const t = i / this.n,
        s = 1 - t,
        k0 = s * s * s,
        k1 = 3 * s * s * t,
        k2 = 3 * s * t * t,
        k3 = t * t * t,
        p = this.p[i];
      p.set(p0.x * k0 + p1.x * k1 + p2.x * k2 + p3.x * k3, p0.y * k0 + p1.y * k1 + p2.y * k2 + p3.y * k3, p0.z * k0 + p1.z * k1 + p2.z * k2 + p3.z * k3);
      if (i) L += p.distanceTo(this.p[i - 1]);
      this.l[i] = L;
    }
    this.length = L;
    return this;
  }
  /** The point `s` metres along (it goes straight on before the beginning and after the end). */
  at(s, out) {
    const { p, l, n } = this;
    if (s <= 0) return out.subVectors(p[1], p[0]).setLength(s === 0 ? 1e-9 : -s).multiplyScalar(-1).add(p[0]);
    let i = 1;
    while (i < n && l[i] < s) i++;
    const k = (s - l[i - 1]) / Math.max(1e-6, l[i] - l[i - 1]);
    return out.lerpVectors(p[i - 1], p[i], k);
  }
}

const HOOK = /* glsl */ `
  uniform vec4 uPump; // gulps in the hose, clock, how full the bag is, unrest
  void vertexHook(inout vec3 p, inout vec3 n, int id) {
    if (id == 41) { // the bag: ten seams, creases when it is empty, a belly that never keeps still
      float a = vUv.x * 6.28318, h = sat(vUv.y), full = uPump.z, belly = sin(h * 3.1416);
      float crease = sin(a * 17.0 + sin(h * 9.0) * 2.0) * 0.5 + sin(a * 9.0 + h * 14.0) * 0.5;
      float o = (abs(sin(a * 5.0)) - 0.6) * 0.75 * smoothstep(0.35, 1.0, full) * belly + crease * 0.9 * (1.0 - smoothstep(0.0, 0.75, full)) * belly;
      o += (sin(h * 11.0 - uPump.y * 5.0 + sin(a * 2.0)) * 0.26 + sin(a * 3.0 + uPump.y * 3.1) * 0.22 * h) * belly * uPump.w;
      p += n * o;
    } else if (uPump.x > 0.001 && p.z > 9.7 && p.z < 30.3 && p.y > 5.6 && p.y < 9.0 && abs(p.x) < 1.6) { // mouthfuls on their way up the hose
      float w = fract((p.z - 9.6) / 20.8 * 2.0 + uPump.y), g = smoothstep(0.0, 0.22, w) * smoothstep(0.5, 0.22, w);
      p.xy = vec2(0.0, 7.3) + (p.xy - vec2(0.0, 7.3)) * (1.0 + g * 0.6 * uPump.x);
    }
  }`;

export class Storsuger extends Prop {
  constructor(data, engine, opts = {}, def = {}) {
    super(data, engine, opts, { ...def, material: { ...def.material, vertexHook: HOOK, uniforms: { uPump: { value: new THREE.Vector4() } } } });
    this.stand = opts.stand ?? 0;
    this.suck = opts.suck ?? 0;
    this.bag = opts.bag ?? 0;
    this.strain = opts.strain ?? 0;
    this.happy = opts.happy ?? 0;
    this.gaze = null;
    this.onStep = null;
    this.ground = opts.ground ?? ((x, z) => rawHeight(x, z));
    // Eyes, lamps and stolen colours are never turned into pencil
    this.bright = this.mats.bright();
    // (drawn after plants and ground, like the people: what stands in front must not inherit their "stay in colour")
    for (const g of ["eyes", "bag"]) if (this.meshes[g]?.[0]) Object.assign(this.meshes[g][0], { material: this.bright, renderOrder: 30 });
    this.pump = this.u.uPump.value;
    this.now = { stand: this.stand, suck: this.suck, strain: this.strain, happy: this.happy, air: 0 };
    this.fill = new Spring(this.bag, 14, 3.4);
    this.dip = new Spring(0, 46, 7);
    this.nod = new Spring(0, 30, 5);
    this.roll = new Spring(0, 30, 5);
    this.wings = new Spring(0, 60, 8);
    this.ear = [new Spring(0, 50, 5), new Spring(0, 42, 4.6)];
    this.lag = [new Spring(0, 22, 3), new Spring(0, 22, 3)];
    this.tail = [new Spring(0, 9, 1.2), new Spring(0, 9, 1.2)];
    this.bloom = [new Spring(0, 60, 7), new Spring(0, 44, 5.5), new Spring(0, 36, 5)];
    this.feet = HIP.map(() => ({ p: V(), from: V(), to: V(), s: 1, mode: "home", h: 0, squash: new Spring(0, 120, 9) }));
    this.curve = new Curve();
    this.look = new THREE.Vector2();
    this.hold = false; // it holds its breath: somebody is on the way down its chimney, or up
    this.vel = V();
    this.last = V();
    this.walked = 0;
    this.landed = 0;
    this.speed = 0;
    this.fanAt = 0;
    this.t = 7;
    this.lamp(1, "#ffd35a", 0).lamp(2, "#ff4a36", 0).lamp(3, "#ffb45e", null).lamp(4, "#ffb86a", 0);
    this.root.matrixAutoUpdate = false; // see seat()
    this.ready = true;
    // What it sits on, and what comes out of its chimneys
    const [rock, puff] = opts.parts ?? [];
    if (rock && opts.rock !== false) this.rock = new Prop(rock, engine, { name: "factory_rock", reach: 1e4, nearReach: 120 });
    if (puff && opts.smoke !== false) this.smoke = new Smoke(this, puff, engine);
    this.fresh = true;
    this.pose(0);
    this.dirty();
  }
  place(x, y, z, yaw = 0, scale = 1) {
    super.place(x, y, z, yaw, scale);
    this.fresh = true;
    if (this.rock) {
      this.rock.place(x, y, z, yaw, scale);
      this.solids = [...this.solids, ...this.rock.solids];
    }
    this.pose(0);
    return this.dirty();
  }
  add(parent) {
    this.rock?.add(parent);
    this.smoke?.set.add(parent);
    return super.add(parent);
  }
  remove() {
    this.rock?.remove();
    this.smoke?.set.remove();
    return super.remove();
  }
  dispose() {
    this.rock?.dispose();
    this.smoke?.set.dispose();
    this.bright.dispose();
    super.dispose();
  }
  /** Bang. The colours are somebody else's job (see the finale); this is the sack that is left. */
  burst() {
    if (this.popped) return;
    this.popping = 0.0001;
  }
  mend() {
    this.popped = false;
    this.popping = 0;
    return this;
  }

  // --- One step ------------------------------------------------------------------------------------
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const e0 = this.engine.camera.position,
      p = this.root.position;
    this.distance = Math.hypot(e0.x - p.x, e0.y - p.y - 20, e0.z - p.z);
    const near = this.distance < 130;
    if (near !== this.isNear) (this.isNear = near), this.meshes.near?.forEach((m) => (m.visible = near));
    this.rock?.update(dt);
    // In a world drawn in pencil dark soot would be nothing but hatching: lift its greys
    const pale = 0.6 * (1 - colourAt(p.x, p.z));
    this.u.uPale.value = this.fresh ? pale : damp(this.u.uPale.value, pale, 4, dt);
    if (this.rock) this.rock.u.uPale.value = this.u.uPale.value;
    // Asleep on its rock and far away: only the smoke moves, now and then the rest
    const calm = this.stand === 0 && this.now.stand < 0.001 && this.suck === 0 && this.now.happy === this.happy && !this.popping && p.distanceToSquared(this.last) < 1e-6;
    this.smoke?.update(dt);
    if (calm && !this.fresh && this.distance > 160) return;
    this.pose(dt);
    this.dirty();
    if (!calm && this.farCaster && p.x * p.x + p.z * p.z < 360 * 360 && (this.beat = ((this.beat ?? 0) + 1) % 3) === 0) this.engine.farDirty = true;
  }
  /** Works out where everything wants to be. */
  pose(dt) {
    if (!this.ready) return;
    const n = this.now,
      j = this.j,
      t = this.t,
      root = this.root,
      pos = root.position;
    // --- How it moves ---
    const step = a.subVectors(pos, this.last).setY(0).length();
    if (this.fresh || step > 60 || !dt) {
      this.vel.set(0, 0, 0);
      this.walked = this.landed = 0;
      if (this.fresh || step > 60) {
        n.stand = this.stand;
        n.suck = this.suck;
        n.happy = this.happy;
        n.air = 0;
        this.fill.set(this.bag);
        this.goHome();
      }
      this.fresh = false;
    } else {
      a.divideScalar(dt);
      const push = b.subVectors(a, this.vel);
      this.vel.lerp(a, 1 - Math.exp(-9 * dt));
      // Everything that hangs is late
      c.copy(push).applyQuaternion(q0.copy(root.quaternion).invert());
      this.lag[0].kick(clamp(-c.z * 0.012, -0.5, 0.5));
      this.lag[1].kick(clamp(c.x * 0.012, -0.5, 0.5));
      this.nod.kick(clamp(c.z * 0.0035, -0.12, 0.12));
      if (n.stand > 0.85) this.walked += step;
    }
    this.last.copy(pos);
    this.speed = this.vel.length();
    const k = (rate) => (dt ? 1 - Math.exp(-rate * dt) : 1);
    n.stand += (this.stand - n.stand) * k(9);
    if (Math.abs(this.stand - n.stand) < 2e-4) n.stand = this.stand;
    n.suck += (this.suck - n.suck) * k(4);
    n.strain += (this.strain - n.strain) * k(3);
    n.happy += (this.happy - n.happy) * k(2.2);
    if (Math.abs(this.happy - n.happy) < 1e-3) n.happy = this.happy;
    // Up in the air (it has been sneezed at)
    const flying = pos.y > 2.5 || Math.abs(root.rotation.z) > 0.05 || Math.abs(root.rotation.x) > 0.05;
    n.air += ((flying ? 1 : 0) - n.air) * k(8);
    const s = n.stand,
      suck = n.suck,
      strain = n.strain * suck,
      rising = smooth(0.0, 0.06, s) * (1 - smooth(0.82, 0.98, s)),
      up = smooth(0.08, 0.86, s),
      shake = 0.07 * rising + 0.10 * suck * (0.25 + strain) + 0.16 * n.air;

    // --- The house itself ---
    // Three telescopes, three jerks
    const jerk = 0.022 * Math.sin(up * TAU * 3) * (1 - up),
      lift = LIFT * clamp(up - jerk) * (1 - 0.10 * n.air);
    const B = j.body,
      walk = clamp(this.speed / 14, 0, 1) * s * (1 - n.air),
      phase = (this.walked / STRIDE) * Math.PI;
    for (const x of [this.dip, this.nod, this.roll, ...this.lag, ...this.tail]) dt && x.step(dt, 0);
    const breathe = s * (1 - walk) * (0.22 * Math.sin(t * 1.15) + 0.10 * suck * Math.sin(t * 7));
    B.position.set(shake * Math.sin(t * 47), lift + this.dip.x + breathe - 1.1 * walk + shake * 0.7 * Math.sin(t * 61 + 1), shake * Math.sin(t * 53 + 2));
    B.rotation.set(
      clamp(this.nod.x, -0.3, 0.3) + s * (0.03 + 0.07 * suck + 0.015 * Math.sin(t * 0.7)) + 0.05 * walk + 0.02 * strain * Math.sin(t * 19),
      s * 0.035 * Math.sin(t * 0.43) * (1 - suck),
      clamp(this.roll.x, -0.3, 0.3) + 0.045 * walk * Math.sin(phase + 0.6) + 0.018 * s * Math.sin(t * 0.55) + 0.045 * n.happy * (1 - s) + 0.012 * strain * Math.sin(t * 23),
      "YXZ",
    );
    if (this.popping) {
      // One last enormous breath … bang … and then it only sways
      this.popping += dt;
      if (this.popping > 0.32 && !this.popped) {
        this.popped = true;
        this.dip.kick(-9);
        this.nod.kick(-1.6);
        this.roll.kick(1.1);
        this.ear.forEach((x) => x.kick(9));
        this.onBurst?.();
      }
      if (this.popping > 6) this.popping = 0;
    }
    const dizzy = this.popped ? smooth(7, 0, this.popping || 7) : 0;

    // Chimneys: ears. Back when it is angry, up when it is pleased, all over the place after the bang.
    const angry = s * (0.55 + 0.45 * suck) * (1 - 0.8 * dizzy);
    [j.earL, j.earR].forEach((x, i) => {
      const side = i ? 1 : -1;
      if (dt) this.ear[i].step(dt, angry);
      const w = this.ear[i].x + 0.03 * walk * Math.sin(phase * 2 + i);
      x.rotation.set(-0.44 * w + 0.03 * suck * Math.sin(t * 21 + i) + 0.2 * dizzy * Math.sin(t * 5 + i * 2), 0, side * (0.17 * w + 0.13 * clamp(this.fill.x) + 0.25 * dizzy * Math.sin(t * 4.1 + i)) + 0.05 * n.happy * Math.sin(t * 1.3 + i * 2.6));
    });

    // Eyes: the window panes fold up like lids; then somebody looks at you.
    const open = smooth(0.34, 0.58, s),
      awake = smooth(0.40, 0.62, s),
      blink = Math.max(0, 1 - Math.abs(((t * 0.31) % 1) - 0.5) * 34) * (1 - suck),
      squint = 0.30 * suck * (1 - strain) + 0.16 * (1 - suck);
    const lidded = clamp(open * (1 - squint + 0.35 * strain) - 0.75 * blink * open + 0.3 * dizzy, 0, 1.25) + 0.42 * n.happy * (1 - s),
      frown = open * (0.24 * (1 - strain) + 0.05 * suck) - 0.30 * strain - 0.16 * n.happy;
    [j.lidL, j.lidR].forEach((x, i) => {
      const flutter = 0.05 * suck * Math.sin(t * 33 + i) + 0.06 * n.air * Math.sin(t * 17 + i * 2);
      x.rotation.set(-1.62 * lidded - flutter, 0, (i ? -1 : 1) * frown);
    });
    if (this.gaze) {
      j.body.getWorldPosition(b);
      c.copy(this.gaze).sub(b.setY(b.y + 11.8)).applyQuaternion(q0.copy(root.quaternion).invert());
      d.set(clamp(c.x / Math.max(8, Math.abs(c.z)), -1, 1), clamp(c.y / Math.max(8, Math.abs(c.z)), -1, 1), 0);
    } else d.set(0.55 * Math.sin(t * 0.37) * Math.sin(t * 0.83) * (1 - suck), -0.25 - 0.35 * suck + 0.12 * Math.sin(t * 0.6), 0);
    this.look.x = damp(this.look.x, d.x, 5, dt || 1);
    this.look.y = damp(this.look.y, d.y, 5, dt || 1);
    [j.pupL, j.pupR].forEach((x, i) => {
      const side = i ? 1 : -1,
        turn = t * 9 * (i ? 1 : -1),
        // It cannot help looking at its own nozzle
        X = lerp(this.look.x * 0.72 + side * 0.20 * suck, 0.62 * Math.cos(turn), dizzy) + 0.04 * strain * Math.sin(t * 41 + i),
        Y = lerp(this.look.y * 0.72, 0.62 * Math.sin(turn), dizzy) + 0.04 * strain * Math.sin(t * 37),
        r = Math.min(0.92, Math.hypot(X, Y)) / Math.max(1e-6, Math.hypot(X, Y));
      // The eyeball is a shallow dome (1.62 across, .36 deep): slide over it, and lie flat on it
      const px = X * r,
        py = Y * r,
        pz = Math.sqrt(1 - (px * px + py * py) / 2.624);
      x.position.copy(x.userData.rest);
      x.position.x += px;
      x.position.y += py;
      x.position.z += 0.36 * pz - 0.36;
      x.rotation.set(-Math.atan((0.36 * py) / (2.624 * pz)), Math.atan((0.36 * px) / (2.624 * pz)), 0);
      x.scale.setScalar(Math.max(0.001, awake * (1 - 0.34 * strain - 0.12 * suck + 0.2 * dizzy)));
    });
    const flicker = s > 0.4 && s < 0.7 ? 0.4 + 0.6 * Math.round(0.5 + 0.5 * Math.sin(t * 43)) : 1;
    const glare = awake * flicker * (1 - 0.6 * dizzy);
    this.lamp(1, null, glare * (1 + 0.25 * suck));
    this.u.uLamps.value[1].set(2.5, lerp(1.62, 0.55, suck * (1 - n.air)), lerp(0.42, 0.16, suck), glare * (1 + 0.25 * suck));
    this.lamp(2, null, smooth(0.1, 0.4, s) * (suck > 0.05 ? 0.25 + 1.1 * Math.max(0, Math.sin(t * (6 + 7 * strain))) : 0.55) * (1 - dizzy));
    this.lamp(3, null, s > 0.02 ? (1 - open) * smooth(0.02, 0.2, s) : n.happy > 0.02 ? Math.max(0.5 * n.happy, G.uNight.value) : null); // the panes of the eyes
    this.lamp(4, null, s * 0.9); // underneath
    this.lit = s > 0.02 ? Math.max(smooth(0.02, 0.25, s) * (0.92 + 0.08 * Math.sin(t * 13 * (0.3 + suck))), 0) : n.happy > 0.02 ? Math.max(0.35 * n.happy, G.uNight.value) : null;

    // Fans, the dial, the gate, the captain's wheel
    this.fanAt += dt * (0.8 + 3 * s + 17 * suck * (1 + 0.5 * strain));
    j.fanL.rotation.x = 0;
    spin(j.fanL, this.fanAt, 1);
    spin(j.fanR, -this.fanAt, 1);
    // (whoever skipped the scenes before this still gets a bag full of colours to burst)
    const pop = this.popping && !this.popped ? smooth(0, 0.3, this.popping) : 0,
      f = Math.max(dt ? this.fill.step(dt, this.popped ? 0 : this.bag) : this.fill.x, pop);
    j.needle.rotation.z = -lerp(-2.27, 2.27, clamp(0.06 + 0.6 * f + 0.34 * strain + 0.03 * suck * Math.sin(t * 27), 0, 1.02));
    const gate = smooth(0.42, 0.56, s);
    j.gateL.position.x = j.gateL.userData.rest.x + 2.24 * gate;
    j.gateR.position.x = j.gateR.userData.rest.x - 2.24 * gate;
    j.helm.rotation.set(0, 0, 0);
    j.helm.rotateX(-0.31).rotateZ(0.5 * Math.sin(t * 0.6) * s + 0.9 * strain * Math.sin(t * 5) + 6 * n.air * Math.sin(t * 1.7));

    // The bag
    const size = Math.max(0.02, f + 0.10 * strain + 0.02 * suck * Math.sin(t * 9) + 0.42 * pop),
      full = clamp(size, 0, 1.6);
    j.bag.scale.set(0.34 + 0.66 * full + 0.03 * suck * Math.sin(t * 9 + 1), 0.40 + 0.60 * full, 0.32 + 0.68 * full);
    j.bag.rotation.set(-0.95 * (1 - smooth(0, 0.55, full)) + 0.6 * this.lag[0].x, 0, 0.6 * this.lag[1].x + 0.04 * full * Math.sin(t * 0.9));
    this.pump.set(suck * (1 - n.air), (this.pump.y + dt * (0.9 + 1.1 * strain)) % 1000, f, 0.35 + 0.9 * suck + strain);
    this.u.uGlow.value.setRGB(clamp(f, 0, 1), suck + strain, suck * smooth(0.8, 1, s) * (1 - n.air));
    const torn = !!this.popped && n.happy < 0.5;
    this.meshes.bag?.forEach((m) => (m.visible = !this.popped));
    this.meshes.torn?.forEach((m) => (m.visible = torn));

    // Flowers
    const glad = n.happy > 0.01;
    this.meshes.happy?.forEach((m) => (m.visible = glad));
    if (glad) {
      const g = this.bloom.map((x, i) => (dt ? x.step(dt, smooth(0.1 + i * 0.2, 0.5 + i * 0.2, n.happy)) : x.set(n.happy).x));
      j.bloom.scale.setScalar(0.94 + 0.06 * Math.min(1, g[0]));
      j.bloomL.scale.setScalar(Math.max(0.01, g[1]));
      j.bloomR.scale.setScalar(Math.max(0.01, g[2]));
    }
    // The flex: plugged in, or a tail
    const loose = smooth(0.06, 0.22, s),
      wag = loose * (0.16 * Math.sin(t * 2.3) + 0.3 * walk * Math.sin(phase * 2));
    if (dt && this.speed > 1) this.tail[0].kick(clamp(this.speed * 0.02, 0, 0.3) * dt * 9);
    j.cord0.rotation.set(-1.12 * loose + this.tail[0].x, wag, 0, "YXZ");
    j.cord1.rotation.set(-0.35 * loose + 0.5 * this.tail[0].x, wag * 1.4, 0, "YXZ");
    j.plug.rotation.set(0.25 * loose * Math.sin(t * 1.9), wag, 0, "YXZ");
    for (const x of [j.cord0, j.cord1]) x.scale.z = 1 + 0.9 * loose;
    j.plug.scale.set(1, 1, 1 / (1 + 0.9 * loose) ** 2);

    this.steps(dt);
  }

  // --- Feet ----------------------------------------------------------------------------------------
  floor(x, z) {
    const r = this.rock?.root;
    if (r) {
      const X = x - r.position.x,
        Z = z - r.position.z;
      if (X * X + Z * Z < 17 * 17) return r.position.y + ROCK;
    }
    return Math.max(-2.4, this.ground(x, z));
  }
  /** Where foot i would like to stand right now. */
  home(i, out) {
    const s = smooth(0.1, 0.5, this.now.stand),
      x = lerp(7.6, HOME[i][0] * Math.sign(HOME[i][0]), s) * Math.sign(HOME[i][0]),
      z = lerp(4.6, HOME[i][1] * Math.sign(HOME[i][1]), s) * Math.sign(HOME[i][1]),
      { x: X, y: Y, z: Z } = this.root.position,
      yaw = this.root.rotation.y,
      k = this.root.scale.x;
    out.set(X + (x * Math.cos(yaw) + z * Math.sin(yaw)) * k, 0, Z + (-x * Math.sin(yaw) + z * Math.cos(yaw)) * k);
    out.y = this.stand < 0.02 && this.now.stand < 0.02 ? Y + ROCK : this.floor(out.x, out.z);
    return out;
  }
  goHome() {
    this.feet.forEach((f, i) => {
      this.home(i, f.p);
      f.mode = "home";
      f.h = 0;
      f.squash.set(0);
    });
  }
  steps(dt) {
    const s = this.now.stand,
      going = this.speed > 1.5 && s > 0.85;
    this.feet.forEach((f, i) => {
      if (dt) f.squash.step(dt, 0);
      if (s < 0.85 || this.now.air > 0.5) {
        // Not on its way anywhere: the feet simply stand under it
        this.home(i, f.p);
        f.h = 0;
        f.mode = "home";
        return;
      }
      if (going) {
        // Landings come every STRIDE metres, one pair after the other
        const p = PAIR[i],
          reach = STRIDE * 1.25,
          next = STRIDE * (1 + p) + Math.ceil(Math.max(0, this.walked - STRIDE * (1 + p)) / (2 * STRIDE) + 1e-6) * 2 * STRIDE,
          at = this.walked < STRIDE * (1 + p) ? STRIDE * (1 + p) : next,
          left = at - this.walked;
        if (left < reach) {
          if (f.mode !== "swing" || f.at !== at) {
            if (f.mode === "swing") this.land(f, i);
            f.mode = "swing";
            f.at = at;
            f.from.copy(f.p);
            f.span = Math.max(6, left);
          }
          // Where will the hip be when it lands?
          t0.copy(this.vel).setY(0).normalize();
          this.home(i, f.to).addScaledVector(t0, left + (2 * STRIDE - reach) * 0.5);
          f.to.y = this.floor(f.to.x, f.to.z);
          f.s = clamp(1 - left / f.span);
          const u = ease.inOut(f.s);
          f.p.lerpVectors(f.from, f.to, u);
          f.h = 6.5 * Math.sin(Math.PI * f.s) ** 0.8;
        } else if (f.mode === "swing") this.land(f, i);
        else f.mode = "stand";
        return;
      }
      // Standing still: tidy up, one pair at a time
      if (f.mode === "swing") {
        f.mode = "tidy";
        f.from.copy(f.p);
        f.lift = f.h;
        f.s = 0;
      }
      this.home(i, f.to);
      if (f.mode !== "tidy" && f.p.distanceTo(f.to) > 1.2 && !this.feet.some((g, k) => PAIR[k] !== PAIR[i] && g.mode === "tidy")) {
        f.mode = "tidy";
        f.from.copy(f.p);
        f.lift = 0;
        f.s = 0;
      }
      if (f.mode === "tidy") {
        f.s = Math.min(1, f.s + dt / 0.55);
        f.p.lerpVectors(f.from, f.to, ease.inOut(f.s));
        f.h = f.lift * (1 - f.s) + 3 * Math.sin(Math.PI * f.s);
        if (f.s >= 1) this.land(f, i, 0.5);
      }
    });
  }
  land(f, i, k = 1) {
    f.p.copy(f.to);
    f.h = 0;
    f.mode = "stand";
    f.squash.kick(7 * k);
    this.dip.kick(-5.5 * k);
    this.nod.kick((i < 2 ? 0.10 : -0.10) * k);
    this.roll.kick((i % 2 ? 0.10 : -0.10) * k);
    this.ear.forEach((x) => x.kick(0.8 * k));
    this.onStep?.(f.p.x, f.p.y, f.p.z, i);
  }

  // --- Legs and hose follow whatever the body does ---------------------------------------------------
  /** Joints or the root were moved. (Whoever carries the machine may call this as often as they like.) */
  dirty() {
    if (this.ready) {
      this.seat();
      this.j.body.updateMatrix();
      inv.copy(this.root.matrix).invert(); // the root hangs in nothing: its matrix is its place in the world
      this.legs();
      this.hose();
    }
    super.dirty();
    this.sphere.center.set(0, 13 + 13 * this.now?.stand || 13, 5).applyMatrix4(this.root.matrixWorld);
    this.sphere.radius = (30 + 22 * (this.now?.stand ?? 0)) * this.root.scale.x;
    return this;
  }
  /** On its feet it turns around its feet; thrown through the air it tumbles around its own middle. */
  seat() {
    const r = this.root,
      e = r.matrix.elements,
      m = this.j.body.position.y + 10;
    r.updateMatrix();
    // (its own up, in the world, tells how far the middle has swung out)
    e[12] -= m * e[4];
    e[13] += m * (r.scale.y - e[5]);
    e[14] -= m * e[6];
  }
  legs() {
    const s = this.now.stand,
      air = this.now.air,
      t = this.t;
    for (let i = 0; i < 4; i++) {
      const f = this.feet[i],
        hip = a.set(...HIP[i]).applyMatrix4(this.j.body.matrix),
        foot = b.copy(f.p);
      foot.y += f.h + ANKLE;
      foot.applyMatrix4(inv);
      if (air > 0.001) {
        // Kicking about in the sky
        c.set(HIP[i][0] * 1.25 + 3 * Math.sin(t * 7 + i * 1.7), -11 - 4 * Math.sin(t * 9 + i * 2.1), HIP[i][2] * 1.3 + 5 * Math.sin(t * 8 + i * 1.3)).applyMatrix4(this.j.body.matrix);
        foot.lerp(c, air);
      }
      const L0 = c.subVectors(foot, hip).length(),
        low = smooth(0.5, 3, hip.y - foot.y + 2 * air); // still folded up inside the house?
      c.divideScalar(L0 || 1);
      const dir = d.copy(DOWN).lerp(c, low).normalize(),
        L = lerp(foot.y < hip.y ? L0 : -(foot.y - hip.y), L0, low),
        k = Math.max(L / (3 * TUBE - 1.6), lerp(0.78, 1, low)),
        out = smooth(0, 9, L),
        last = L - TUBE * k, // where the innermost tube begins
        first = Math.min(0, -TUBE * k * (1 - out)),
        mid = Math.max((first + last) / 2, last - (TUBE - 0.8) * k);
      q0.setFromUnitVectors(DOWN, dir);
      [
        [`a${i}`, first],
        [`b${i}`, mid],
        [`c${i}`, last],
      ].forEach(([name, at]) => {
        const x = this.j[name];
        x.position.copy(hip).addScaledVector(dir, at);
        x.quaternion.copy(q0);
        x.scale.set(1, k, 1);
      });
      const F = this.j[`f${i}`],
        sq = clamp(f.squash.x, -0.3, 0.5),
        tilt = clamp(f.h / 6, 0, 1) * 0.6 + 0.8 * air;
      F.position.copy(foot);
      F.position.y -= sq * 1.1;
      // Flat on the ground; in the air the cup hangs along the leg
      F.quaternion.identity().slerp(q0, tilt);
      F.scale.set(1 + sq * 0.45, 1 - sq * 0.65, 1 + sq * 0.45);
      if (s < 0.02) F.scale.multiplyScalar(0.8);
    }
  }
  hose() {
    const n = this.now,
      s = n.stand,
      t = this.t,
      out = ease.inOut(smooth(0.52, 0.94, s)),
      suck = n.suck * (1 - n.air),
      B = this.j.body.matrix;
    const mouth = a.set(0, 7.3, 9.6).applyMatrix4(B),
      dir = b.set(0, 0, 1).transformDirection(B);
    // Nozzle: snuffles about over the ground, or points at what it wants
    const g = -this.root.position.y + this.floor(this.last.x + Math.sin(this.root.rotation.y) * 20, this.last.z + Math.cos(this.root.rotation.y) * 20),
      swing = Math.sin(t * 0.62) + 0.35 * Math.sin(t * 1.47),
      flop = this.popped ? smooth(5, 0, this.popping || 5) : 0;
    const target = c
      .set(4.6 * swing - 12 * this.lag[1].x, Math.max(g + 7.4 + 0.9 * Math.sin(t * 2.6), 3), 18.5 + 1.6 * Math.sin(t * 0.9) + 9 * this.lag[0].x)
      .lerp(d.set(0.9 * Math.sin(t * 1.3) * (1 + n.strain), 22 + 0.5 * Math.sin(t * 1.9), 19 + 0.5 * Math.sin(t * 9) * n.strain), suck);
    if (n.air > 0.001 || flop > 0) target.lerp(d.set(9 * Math.sin(t * 5.3), 18 + 9 * Math.sin(t * 4.1), 17 + 4 * Math.sin(t * 6.1)), Math.max(n.air, flop * 0.8));
    const aim = e.set(0.35 * swing, -1.15 + 0.2 * Math.sin(t * 3.1), 0.62).lerp(d.set(0.05 * Math.sin(t * 1.3), -0.04, 1), suck).normalize();
    this.curve.set(mouth, t0.copy(mouth).addScaledVector(dir, 9 - 2.5 * suck), t1.copy(target).addScaledVector(aim, -8 + 2.5 * suck), target);
    const L = this.curve.length,
      seg = L / N,
      right = t0.set(1, 0, 0).transformDirection(B),
      z = V0,
      x = V1,
      y = V2,
      p = V3,
      p2 = V4;
    for (let i = 0; i <= N; i++) {
      const J = i < N ? this.j[`h${i}`] : this.j.noz,
        at = Math.max(-2.3 - 0.02 * (N - i), L * out - (N - i) * seg),
        ahead = i < N ? Math.max(-2.3 - 0.02 * (N - i - 1), L * out - (N - i - 1) * seg) : at;
      this.curve.at(at, p);
      this.curve.at(at + 0.4, z);
      this.curve.at(at - 0.4, p2);
      z.sub(p2).normalize();
      if (i === N) z.lerp(aim, smooth(0.85, 1, out)).normalize();
      x.copy(right).addScaledVector(z, -right.dot(z)).normalize();
      y.crossVectors(z, x);
      J.position.copy(p);
      J.quaternion.setFromRotationMatrix(m0.makeBasis(x, y, z));
      if (i < N) {
        const k = Math.max(0.01, (ahead - at) / SEGMENT),
          thick = clamp(k ** -0.35, 0.86, 1.18) * (out > 0.001 ? 1 : 0.01);
        J.scale.set(thick, thick, k);
      } else {
        const wide = smooth(0.80, 1, s);
        J.scale.setScalar(Math.max(0.01, smooth(0.0, 0.08, out)) * lerp(0.82, 1, wide));
        if (this.wingAt !== t) {
          const dt = clamp(t - (this.wingAt ?? t), 0, 0.1);
          this.wingAt = t;
          dt ? this.wings.step(dt, wide) : this.wings.set(wide);
        }
        const fold = (1 - this.wings.x) * 1.85,
          flap = 0.10 * suck * Math.sin(t * 24) + 0.5 * Math.max(n.air, flop) * Math.sin(t * 11);
        this.j.nozL.rotation.y = fold + flap;
        this.j.nozR.rotation.y = -fold - flap;
        const w = lerp(0.62, 1, clamp(this.wings.x));
        this.j.nozL.scale.setScalar(w);
        this.j.nozR.scale.setScalar(w);
      }
    }
  }
}
const [V0, V1, V2, V3, V4] = Array.from({ length: 5 }, V);
/** The fans lie in the walls at the sides: their axis is x. */
function spin(j, angle) {
  j.rotation.set(angle, 0, 0);
}

/** Round puffs of smoke, as a child would draw them. Sucked back in when the machine breathes in. */
class Smoke {
  constructor(owner, puff, engine) {
    this.o = owner;
    this.n = 27;
    this.list = Array.from({ length: this.n }, (_, i) => ({ age: i / this.n, from: i % 3, seed: (i * 0.618) % 1 }));
    this.set = new PropSet(puff, engine, this.list.map((p) => ({ x: 0, y: -50, z: 0, scale: 0.01, seed: p.seed })), { name: "smoke", reach: 1e4, shadow: false, fill: 0.22 }, {});
    this.at = V();
  }
  update(dt) {
    const o = this.o,
      wind = G.uWind.value,
      s = o.now.stand,
      [A0, A1] = this.set.a,
      life = 11;
    this.tick = ((this.tick ?? 0) + 1) % (o.distance > 200 ? 2 : 1);
    this.left = (this.left ?? 0) + dt;
    if (this.tick) return;
    dt = this.left;
    this.left = 0;
    this.clear = o.hold ? 0 : Math.min(1, (this.clear ?? 1) + dt / 4);
    for (let i = 0; i < this.n; i++) {
      const p = this.list[i];
      p.age += (dt / life) * (1 + 0.8 * s);
      if (p.age >= 1 || !p.x) {
        p.age %= 1;
        o.spot(["chimneyL", "chimneyR", "smoke"][p.from], this.at);
        p.x = this.at.x;
        p.y = this.at.y;
        p.z = this.at.z;
        p.big = p.from === 2 ? 0.6 : 1;
        p.on = o.now.suck < 0.4 && !(o.now.happy > 0.3 && p.from < 2) && o.now.air < 0.3;
      }
      const u = p.age,
        rise = 17 * u ** 0.8,
        away = 17 * u ** 1.5,
        r = p.on ? p.big * (0.95 + 3.3 * u ** 0.7) * smooth(0, 0.06, u) * smooth(1, 0.72, u) * o.root.scale.x * this.clear : 0;
      A0.setXYZW(i, p.x + wind.x * away + Math.sin(u * 7 + i) * 0.7, p.y + rise, p.z + wind.y * away + Math.cos(u * 6 + i) * 0.7, r);
      A1.setXYZW(i, Math.cos(i * 2.4 + u * 1.5), Math.sin(i * 2.4 + u * 1.5), p.seed, -1);
    }
    A0.needsUpdate = A1.needsUpdate = true;
    const S = this.set.sphere;
    o.spot("smoke", S.center);
    S.center.y += 6;
    S.radius = 46;
  }
}

/** What src/world/proplife.js has to know about it. */
export const STORSUGER = {
  make: Storsuger,
  parts: ["factory_rock", "smoke_puff"],
  groups: ["eyes", "bag", "torn", "happy"],
  farShadow: true,
  reach: 1e4,
  nearReach: 130,
};
