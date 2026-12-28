// Grandmother's magic brush, and the other small things the hero carries: duck ring, bush
// disguise, bubble, snowball. Built from simple shapes so they need no files.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, shader } from "../render/globals.js";
import { FX_BLEND, TILE } from "../render/fx.js";
import { Spring, clamp, damp, smooth, TAU, rng } from "../core/math.js";

const tmp = new THREE.Vector3(),
  dir = new THREE.Vector3();

/** Simple lit material for hand-made props: vertex colours, always in colour. */
export function toyMaterial(extra = {}) {
  return shader({
    uniforms: { uGlowA: { value: 0 }, uDrawnT: { value: 0 }, uBright: { value: 0 } },
    vertex: `attribute vec4 aCol; varying vec4 vC; varying vec3 vN, vW, vO; void main(){ vC = aCol; vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec4 vC; varying vec3 vN, vW, vO; uniform float uGlowA, uDrawnT, uBright;
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        vec3 o = storyLight(vC.rgb, n, v, vW, 1.0, sunShadow(vW, n), 0.35 * (1.0 - vC.a), vec3(0.0), 0.35) + vC.rgb * (0.8 * kindShade(n) + uBright * (0.55 + 0.45 * n.y)); // in a hand it gets the light of the hand
        vec3 rb = 0.5 + 0.5 * cos(6.2831 * (vO.y * 3.0 - uTime * 0.6 + vec3(0.0, 0.33, 0.67))); o = mix(o, rb * 1.9, vC.a * uGlowA);
        gl_FragColor = vec4(applyFog(o, vW), 1.0 - uDrawnT); }`,
    ...extra,
  });
}
export function paintGeo(g, hex, alpha = 0) {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 4),
    c = new THREE.Color(hex);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, alpha], i * 4);
  g.setAttribute("aCol", new THREE.BufferAttribute(a, 4));
  return g;
}
export function mergeToys(list) {
  const pos = [],
    nor = [],
    col = [],
    idx = [];
  for (const g0 of list) {
    const g = g0;
    const base = pos.length / 3;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    col.push(...g.attributes.aCol.array);
    if (g.index) for (const i of g.index.array) idx.push(i + base);
    else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + base);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 4));
  o.setIndex(idx);
  return o;
}
const cyl = (r0, r1, h, y, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s).translate(0, y, 0);

function brushGeo() {
  const handle = paintGeo(cyl(0.017, 0.026, 0.56, 0.02), "#a8683a");
  const knob = paintGeo(new THREE.SphereGeometry(0.031, 12, 10).translate(0, -0.27, 0), "#e8574e");
  const band = paintGeo(cyl(0.036, 0.027, 0.09, 0.33), "#f0c04a");
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector2(0.004 + 0.058 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.16)) ** 0.8 * (1 - t ** 3 * 0.92), 0.37 + t * 0.21));
  }
  const hair = paintGeo(new THREE.LatheGeometry(pts, 14), "#ff8fc4", 1);
  return mergeToys([handle, knob, band, hair]);
}

export class Brush {
  constructor(game) {
    this.game = game;
    this.owned = false;
    this.away = false; // put down for a while
    this.mat = toyMaterial();
    this.mesh = new THREE.Mesh(brushGeo(), this.mat);
    this.mesh.renderOrder = 30;
    this.mesh.frustumCulled = false;
    this.shadow = this.mesh.clone();
    this.shadow.layers.set(2);
    this.shadow.castShadow = true;
    this.mesh.add(this.shadow);
    this.mesh.visible = false;
    game.root.add(this.mesh);
    this.mesh.matrixAutoUpdate = false;
    this.t = 9;
    this.did = true;
    this.cool = 0;
    this.trail = game.fx.ribbon({ points: 26, width: 0.34, life: 0.3 });
    this.runTrail = game.fx.ribbon({ points: 40, width: 0.75, life: 0.55 });
    this.buildBush();
    this.buildRing();
    this.buildBubble();
  }
  /** Swing: paint flies, a spot of the drawing gets its colour, and nearby things react. */
  swing() {
    if (this.cool > 0) return false;
    this.cool = 0.36;
    this.t = 0;
    this.did = false;
    const g = this.game;
    g.hero.gesture("brush", { speed: 1.55 });
    g.audio.sfx(["brush_swing_1", "brush_swing_2", "brush_swing_3"], { pos: g.player.pos });
    return true;
  }
  splash() {
    const g = this.game,
      p = g.player.pos,
      y = g.player.yaw,
      S = g.player.size;
    dir.set(Math.sin(y), 0, Math.cos(y));
    const sp = g.space,
      x = p.x + dir.x * 1.8 * S,
      z = p.z + dir.z * 1.8 * S;
    g.fx.paint(p, dir, 24, (a, b) => Math.max(sp.floor(a, b, p.y + 0.6), sp.water(a, b)));
    g.audio.sfx(["paint_splash_1", "paint_splash_2", "paint_splash_3", "paint_splash_4"], { pos: p, delay: 0.12 });
    if (sp.outside && sp.water(x, z) < sp.floor(x, z, p.y + 0.6) + 0.4) {
      const ground = g.world.ground;
      if (ground.restoredAt(x, z) < 0.92) {
        ground.dab(x, z, 2.7 * S);
        g.stats.painted++;
      }
    }
    const hit = tmp.set(p.x + dir.x * 1.4 * S, p.y + 0.4, p.z + dir.z * 1.4 * S);
    for (const s of [...g.swats]) {
      if (s.space && s.space !== sp.id) continue;
      const q = typeof s.pos === "function" ? s.pos() : s.pos;
      if (q && Math.hypot(q.x - hit.x, q.z - hit.z) < (s.r ?? 1) + 1.25 * S && Math.abs(q.y - p.y) < 3 * S) s.hit(hit, dir);
    }
    g.hook("paint", x, z);
  }
  step(dt) {
    this.cool = Math.max(0, this.cool - dt);
    this.t += dt;
    if (!this.did && this.t > 0.2) {
      this.did = true;
      this.splash();
    }
  }
  /** After the hero has been posed: put things where the hands and hips are. */
  update(dt) {
    const g = this.game,
      h = g.hero,
      p = g.player,
      m = this.mesh;
    m.visible = this.owned && h.shown && !p.bush && !this.away;
    if (m.visible) {
      const hand = this.t < 0.62 || this.inHand;
      const j = hand ? h.j.handR : (h.j.back ?? h.j.chest);
      m.matrix.copy(j.matrixWorld);
      const l = (this._l ||= new THREE.Matrix4());
      if (hand) l.compose(tmp.set(-0.01, -0.03, 0.05), (this._q ||= new THREE.Quaternion()).setFromEuler(new THREE.Euler(1.5, 0, 0.1)), (this._s ||= new THREE.Vector3()).setScalar(1.1));
      else l.compose(tmp.set(0.0, 0.06, -0.12), (this._q ||= new THREE.Quaternion()).setFromEuler(new THREE.Euler(-0.1, 0, -0.62)), (this._s ||= new THREE.Vector3()).setScalar(0.92));
      m.matrix.multiply(l);
      m.matrixWorldNeedsUpdate = true;
      this.mat.uniforms.uGlowA.value = 0.55 + 0.45 * smooth(0.2, 1, g.brushFull) * (0.8 + 0.2 * Math.sin(g.time * 5));
      this.mat.uniforms.uDrawnT.value = p.drawnNow;
      tmp.set(0, 0.52, 0).applyMatrix4(m.matrix);
      if (this.t < 0.42) this.trail.push(tmp.x, tmp.y, tmp.z, 1, { x: 0, y: 1, z: 0 });
      if (g.brushFull >= 1 && Math.random() < dt * 14) g.fx.add({ x: tmp.x, y: tmp.y, z: tmp.z, vx: (Math.random() - 0.5) * 0.5, vy: 0.3 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.5, life: 0.9, size: 0.11, tile: TILE.spark, add: 1, twinkle: 9, ...rgb(g.fx.next()) });
    }
    if (p.superNow > 0.25) {
      this.runTrail.push(p.pos.x, p.pos.y + 0.52, p.pos.z, p.superNow);
      if (Math.random() < dt * 40) g.fx.add({ x: p.pos.x + (Math.random() - 0.5) * 0.5, y: p.pos.y + 0.2 + Math.random() * 0.7, z: p.pos.z + (Math.random() - 0.5) * 0.5, vy: 0.4, life: 0.7, size: 0.13, tile: TILE.star, add: 1, spin: 5, ...rgb(g.fx.next()) });
    }
    this.updateBush(dt);
    this.updateRing(dt);
    this.updateBubble(dt);
  }

  // --- Disguised as a bush ---------------------------------------------------------------
  buildBush() {
    const r = rng(7),
      list = [];
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        y = 1 - (i / 46) * 1.55,
        q = Math.sqrt(Math.max(0, 1 - y * y));
      const s = 0.2 + r() * 0.08;
      const g = new THREE.IcosahedronGeometry(s, 1);
      g.scale(1, 0.8, 1);
      g.translate(Math.cos(a) * q * 0.36, 0.46 + y * 0.36, Math.sin(a) * q * 0.36);
      list.push(paintGeo(g, ["#4f8a3c", "#5f9c42", "#74ad4a", "#437a38"][(r() * 4) | 0]));
    }
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU,
        y = 0.2 + r() * 0.7,
        q = Math.sqrt(1 - y * y);
      list.push(paintGeo(new THREE.IcosahedronGeometry(0.045, 1).translate(Math.cos(a) * q * 0.58, 0.46 + y * 0.5, Math.sin(a) * q * 0.58), "#e8483f"));
    }
    const geo = mergeToys(list);
    this.bush = new THREE.Mesh(geo, toyMaterial());
    this.bush.renderOrder = 30;
    this.bush.frustumCulled = false;
    const sh = this.bush.clone();
    sh.layers.set(2);
    sh.castShadow = true;
    this.bush.add(sh);
    this.bush.visible = false;
    this.game.root.add(this.bush);
    this.bushS = new Spring(0, 240, 13);
  }
  updateBush(dt) {
    const p = this.game.player,
      s = this.bushS,
      b = this.bush;
    s.step(dt, p.bush ? 1 : 0);
    const k = clamp(s.x, 0, 1.4);
    b.visible = k > 0.03;
    if (!b.visible) return;
    const sp = p.speed,
      w = Math.sin(this.game.hero.phase);
    b.position.copy(p.pos);
    // Two boots stick out when it walks.
    b.position.y += 0.03 + smooth(0.2, 1.2, sp) * (0.13 + 0.05 * Math.abs(w));
    b.rotation.set(0.05 * w * smooth(0.2, 1, sp), p.yaw, 0.09 * w * smooth(0.2, 1, sp));
    const q = 1 + 0.012 * Math.sin(this.game.time * 2.4);
    b.scale.set(k / Math.sqrt(q), k * q * (2 - Math.min(1.3, k)) , k / Math.sqrt(q));
  }

  // --- The duck ring ------------------------------------------------------------------------
  buildRing() {
    const list = [paintGeo(new THREE.TorusGeometry(0.3, 0.105, 14, 30).rotateX(Math.PI / 2), "#ffd23c")];
    list.push(paintGeo(new THREE.SphereGeometry(0.1, 14, 12).translate(0, 0.17, 0.36), "#ffd23c"));
    list.push(paintGeo(new THREE.SphereGeometry(0.055, 12, 8).scale(1, 0.55, 1.4).translate(0, 0.155, 0.48), "#ff8a3c"));
    for (const s of [-1, 1]) {
      list.push(paintGeo(new THREE.SphereGeometry(0.02, 8, 8).translate(s * 0.058, 0.205, 0.43), "#2a2024"));
      list.push(paintGeo(new THREE.SphereGeometry(0.07, 10, 8).scale(0.4, 0.7, 1.2).translate(s * 0.4, 0.05, -0.02), "#ffbf1f"));
    }
    list.push(paintGeo(new THREE.ConeGeometry(0.05, 0.13, 8).rotateX(-0.9).translate(0, 0.1, -0.4), "#ffbf1f"));
    this.duck = new THREE.Mesh(mergeToys(list), toyMaterial());
    this.duck.renderOrder = 30;
    this.duck.frustumCulled = false;
    this.duck.visible = false;
    this.game.root.add(this.duck);
    this.duckS = new Spring(0, 300, 14);
    this.duckOn = false;
  }
  ring(on) {
    this.duckOn = on;
    if (on) this.game.audio.sfx("duck_1", { pos: this.game.player.pos, gain: 0.5, rate: 1.4 });
  }
  updateRing(dt) {
    const d = this.duck,
      p = this.game.player;
    this.duckS.step(dt, this.duckOn ? 1 : 0);
    const k = Math.max(0, this.duckS.x);
    d.visible = k > 0.03;
    if (!d.visible) return;
    d.position.copy(p.pos);
    d.position.y += 0.36 + Math.sin(this.game.time * 2.2) * 0.02;
    d.rotation.set(Math.sin(this.game.time * 1.7) * 0.05, p.yaw, Math.sin(this.game.time * 2.1) * 0.06);
    d.scale.setScalar(k);
  }

  // --- Inside a bubble -----------------------------------------------------------------------
  buildBubble() {
    this.bubble = makeBubble();
    this.bubble.visible = false;
    this.game.root.add(this.bubble);
    this.bubbleS = new Spring(0, 200, 12);
  }
  updateBubble(dt) {
    const p = this.game.player;
    this.bubbleS.step(dt, p.gliding ? 1 : 0);
    const k = this.bubbleS.x;
    this.bubble.visible = k > 0.04;
    if (!this.bubble.visible) return;
    this.bubble.position.copy(p.pos);
    this.bubble.position.y += 0.5;
    const w = 1 + 0.05 * Math.sin(this.game.time * 6);
    this.bubble.scale.set(0.95 * k * w, (0.95 * k) / w, 0.95 * k * w);
  }
}
const rgb = (c) => ({ r: c.r, gg: c.g, b: c.b });

/** A soap bubble that shows the sky and all colours. With a tint it has a colour of its own, plain to see on white paper. */
export function makeBubble(order = 65, tint = null) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    shader({
      uniforms: { uA: { value: 1 }, uTint: { value: tint ? new THREE.Vector4(tint.r, tint.g, tint.b, 1) : new THREE.Vector4() } },
      vertex: `varying vec3 vN, vW, vO; void main(){ vec3 p = position; p *= 1.0 + 0.025 * sin(uTime * 3.0 + position.y * 4.0) + 0.02 * sin(uTime * 4.3 + position.x * 5.0); vO = position; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: `varying vec3 vN, vW, vO; uniform float uA; uniform vec4 uTint;
        void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(n, v)); float r = pow(f, 2.6);
          float film = f * 1.6 + 0.35 * sin(vO.y * 5.0 + uTime * 0.7 + 2.0 * sin(vO.x * 3.0 + uTime * 0.5));
          vec3 c = 0.55 + 0.45 * cos(6.2831 * (film + vec3(0.0, 0.33, 0.67)));
          vec3 h = normalize(uSunDir + v); float s = pow(max(dot(n, h), 0.0), 180.0) * 3.0 + pow(max(dot(reflect(-v, n), normalize(vec3(-0.4, 0.8, 0.3))), 0.0), 60.0) * 0.6;
          s *= smoothstep(0.02, 0.30, f); // the gleam keeps to the rim: whoever is inside has a face
          float a = clamp(0.06 + r * 0.75, 0.0, 1.0) * uA; vec3 o = (c * (0.35 + r) * (uSkyCol + uSunCol * 0.35) + s) ;
          float fill = uTint.a * uA * (0.30 + 0.66 * pow(f, 1.3));
          gl_FragColor = vec4(o * (0.10 + r) * uA + s * uA + pow(uTint.rgb, vec3(1.3)) * (uSkyCol * 0.8 + uSunCol * 0.34) * fill, max(a * 0.75, fill)); }`,
      ...FX_BLEND,
    }),
  );
  m.renderOrder = order;
  m.frustumCulled = false;
  return m;
}
export { G, GLSL_COMMON, GLSL_LIGHT, damp };
