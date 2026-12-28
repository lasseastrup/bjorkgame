// Rain, the splashes it makes, snow where it is cold, and the rainbow. The drops are moved by the graphics card: they
// live in a box of air that follows the camera, but every single one stays where it is in the world and falls straight
// past. None of them is thinner than a pixel, so they do not glitter. All of it lies over the drawing in colour.
import * as THREE from "three";
import { G, DEFINES, GLSL_COMMON, GLSL_LIGHT, GLSL_RAIN } from "./globals.js";
import { FX_BLEND } from "./fx.js";
import { TAU } from "../core/math.js";

const BOX = 24, // metres of air from side to side
  TALL = 13,
  FEET = 16; // splashes are only seen near by
const MANY = { low: [700, 60], medium: [1300, 110], high: [2200, 180], ultra: [3000, 240] };

const quads = (n, per) => {
  const q = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry();
  g.index = q.index;
  g.setAttribute("position", q.attributes.position);
  const a = new Float32Array(n * 4);
  // Spread evenly, however many of them are shown
  for (let i = 0; i < n; i++) a.set(per(i), i * 4);
  g.setAttribute("aR", new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = 0;
  return g;
};
const material = (uniforms, vertex, fragment, rest = {}) =>
  new THREE.ShaderMaterial({
    uniforms: { ...G, ...uniforms },
    defines: { ...DEFINES },
    vertexShader: GLSL_COMMON + "#define IN_VERTEX\n" + GLSL_LIGHT + GLSL_RAIN + vertex,
    fragmentShader: GLSL_COMMON + fragment,
    ...FX_BLEND,
    side: THREE.DoubleSide,
    ...rest,
  });

export class Rain {
  constructor(scene) {
    const R = (i, k) => (0.5 + (i + 1) * [0.8191725134, 0.6710436067, 0.5497004779, 0.4503049][k]) % 1;
    this.u = { uAhead: { value: new THREE.Vector2() }, uPx: { value: 0.001 } };
    const [n, m] = MANY.ultra;
    this.drops = new THREE.Mesh(
      quads(n, (i) => [R(i, 0), R(i, 1), R(i, 2), R(i, 3)]),
      material(
        this.u,
        /* glsl */ `
        attribute vec4 aR; uniform vec2 uAhead; uniform float uPx; uniform sampler2D uHeightTex;
        varying vec2 vQ; varying vec4 vCol; varying float vSnow;
        void main(){
          float snow = step(aR.w, uRain.z), own = fract(aR.w * 37.0 + aR.x * 11.0);
          float v = mix(8.6 + 2.6 * own, 1.0 + 0.7 * own, snow); vec2 lean = uWind.xy * mix(1.5, 0.8, snow);
          vec3 c = cameraPosition + vec3(uAhead.x, 0.0, uAhead.y), q;
          q.xz = fract(aR.xz - (c.xz - lean * uTime) / ${BOX.toFixed(1)}) * ${BOX.toFixed(1)} - ${(BOX / 2).toFixed(1)};
          q.y = fract(aR.y - c.y / ${TALL.toFixed(1)} - fract(v * uTime / ${TALL.toFixed(1)})) * ${TALL.toFixed(1)} - ${(TALL * 0.42).toFixed(2)};
          vec3 p = c + q; p.xz += vec2(sin(uTime * 1.3 + own * 40.0), cos(uTime * 1.1 + own * 31.0)) * 0.22 * snow;
          vec3 dir = normalize(vec3(lean.x, -v, lean.y)), eye = p - cameraPosition; float dist = length(eye); eye /= dist;
          float size = mix(0.0075 + 0.0035 * own, 0.020 + 0.016 * own, snow), w = max(size, dist * uPx * 0.95), l = mix(0.45 + 0.50 * own, w * 2.0, snow);
          vec3 side = normalize(cross(dir, eye) + vec3(1e-4, 0.0, 0.0)), up = snow > 0.5 ? cross(side, eye) : dir;
          float ground = max(texture2D(uHeightTex, clamp(worldUV(p.xz), 0.001, 0.999)).r, 0.0);
          // How many there are is how hard it rains
          float a = sat((uRain.x * 1.06 - fract(aR.w * 7.0 + aR.y)) * 9.0) * pow(size / w, 0.55) * smoothstep(0.7, 2.6, dist) * smoothstep(${(BOX * 0.5).toFixed(1)}, ${(BOX * 0.33).toFixed(1)}, length(q.xz));
          if (p.y - ground < 0.05) a = 0.0;
          float alive = aliveAt(p.xz), back = pow(sat(dot(eye, uSunDir) * 0.5 + 0.5), 5.0);
          vec3 wet = uSkyCol * 0.95 + uFogCol * 0.42 + uSunCol * (0.10 + 1.1 * back), pencil = vec3(0.12, 0.125, 0.15);
          vec3 flake = vec3(0.92, 0.95, 1.0) * (uSkyCol * 0.85 + uSunCol * 0.5);
          vCol = vec4(mix(mix(pencil, wet, alive), mix(vec3(0.36, 0.42, 0.52), flake, alive), snow), a * mix(mix(0.80, 0.58, alive), 0.95, snow));
          p += side * position.x * 2.0 * w + up * position.y * l;
          vQ = position.xy * 2.0; vSnow = snow;
          gl_Position = a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
        /* glsl */ `
        varying vec2 vQ; varying vec4 vCol; varying float vSnow;
        void main(){
          float a = vSnow > 0.5 ? smoothstep(1.0, 0.35, length(vQ)) : (1.0 - vQ.x * vQ.x) * smoothstep(1.0, 0.55, abs(vQ.y + 0.1));
          a *= vCol.a; if (a < 0.004) discard; gl_FragColor = vec4(vCol.rgb * a, a);
        }`,
      ),
    );
    this.splash = new THREE.Mesh(
      quads(m, (i) => [R(i, 0), i, R(i, 2), R(i, 3)]),
      material(
        this.u,
        /* glsl */ `
        attribute vec4 aR; uniform vec2 uAhead; uniform float uPx; uniform sampler2D uHeightTex;
        varying vec2 vQ; varying vec3 vCol; varying float vA, vAge, vSharp;
        void main(){
          float T = uTime / (0.36 + 0.12 * aR.w) + aR.z * 9.0, k = floor(T); vAge = T - k;
          vec2 c = cameraPosition.xz + uAhead * 0.8, r = hash22(vec2(aR.y * 1.31 + 3.7, k * 0.717 + aR.x)), q = fract(r - c / ${FEET.toFixed(1)}) * ${FEET.toFixed(1)} - ${(FEET / 2).toFixed(1)};
          vec2 xz = c + q; float g = max(texture2D(uHeightTex, clamp(worldUV(xz), 0.001, 0.999)).r, 0.0);
          vec3 p = vec3(xz.x, g + 0.01, xz.y), eye = p - cameraPosition; float dist = length(eye), s = 0.085 + 0.05 * aR.w;
          vA = step(aR.w, uRain.x * 1.02) * (1.0 - uRain.z) * smoothstep(${(FEET * 0.5).toFixed(1)}, ${(FEET * 0.34).toFixed(1)}, length(q)) * smoothstep(0.9, 1.8, dist);
          vec3 side = normalize(cross(eye, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
          p += side * position.x * 2.0 * s + vec3(0.0, 1.0, 0.0) * (position.y + 0.42) * 1.5 * s;
          float alive = aliveAt(xz); vCol = mix(vec3(0.14, 0.145, 0.17), uSkyCol * 0.95 + uFogCol * 0.35 + uSunCol * 0.42, alive);
          vQ = vec2(position.x * 2.0, (position.y + 0.42) * 1.5); vSharp = dist * uPx / s;
          gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
        /* glsl */ `
        varying vec2 vQ; varying vec3 vCol; varying float vA, vAge, vSharp;
        void main(){
          float a = 0.0, t = vAge;
          for (int i = 0; i < 3; i++) { float f = float(i) - 1.0; a = max(a, spark(length(vQ - vec2(f * (0.18 + 0.62 * t), 0.08 + (3.5 - 0.9 * abs(f)) * t * (1.0 - t))), 0.17, vSharp)); }
          float l = length(vec2(vQ.x, (vQ.y - 0.05) * 3.4)), w = max(0.13, 1.6 * vSharp); a = max(a, 0.75 * (1.0 - t) * smoothstep(w, 0.0, abs(l - 0.12 - 0.75 * t)));
          a *= vA * 0.75; if (a < 0.004) discard; gl_FragColor = vec4(vCol * a, a);
        }`,
      ),
    );
    for (const m of [this.drops, this.splash]) {
      m.frustumCulled = false;
      m.renderOrder = 68;
      m.visible = false;
      scene.add(m);
    }
    this.v = new THREE.Vector3();
  }
  update(camera, tier, on) {
    const [n, m] = MANY[tier] ?? MANY.medium;
    this.drops.visible = on;
    this.splash.visible = on && G.uRain.value.z < 0.98;
    if (!on) return;
    this.drops.geometry.instanceCount = n;
    this.splash.geometry.instanceCount = m;
    const f = camera.getWorldDirection(this.v),
      l = Math.hypot(f.x, f.z) || 1;
    this.u.uAhead.value.set((f.x / l) * 7, (f.z / l) * 7);
    this.u.uPx.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, G.uResolution.value.y));
  }
}

/** Seven colours. In the sky it is always opposite the sun and in front of the clouds, for that is where the rain is. But one
 *  that `stands` has its foot in the grass and stays there, and is drawn over the sky as if with a brush. */
export class Rainbow {
  /** `stands`: on the ground with both its feet, instead of far away in the sky. `wide`: its band, as a part of its radius. */
  constructor(scene, stands = false, wide = 0.15) {
    const n = 96,
      pos = [],
      idx = [];
    for (let i = 0; i <= n; i++)
      for (const v of [0, 1]) {
        pos.push(i / n, v, 0);
        const k = i * 2 + v;
        if (i < n && !v) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.stands = stands;
    this.u = {
      uAnti: { value: new THREE.Vector3(0, 0, 1) }, // the middle of the one in the sky
      uFoot: { value: new THREE.Vector4(0, 0, 0, 40) }, // where the other one stands, and its radius
      uAcross: { value: new THREE.Vector2(1, 0) }, // the way it goes from there
      uDrawn: { value: new THREE.Vector2(0, 1) }, // from .. to
      uBow: { value: 0 },
    };
    const place = stands
      ? /* glsl */ `
          float a = -0.09 + position.x * 3.32; vec3 x = vec3(uAcross.x, 0.0, uAcross.y);
          vec3 w = uFoot.xyz + x * uFoot.w + (vec3(0.0, sin(a), 0.0) - x * cos(a)) * (uFoot.w + (position.y - 0.5) * uFoot.w * ${wide.toFixed(3)});
          vDir = w - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);`
      : /* glsl */ `
          float a = radians(mix(37.4, 45.4, position.y)), t = position.x * ${TAU.toFixed(5)};
          vec3 r = normalize(cross(uAnti, vec3(0.0, 1.0, 0.0))), u = cross(r, uAnti);
          vDir = uAnti * cos(a) + (r * cos(t) + u * sin(t)) * sin(a);
          vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(vDir, 1.0); gl_Position = p.xyww;`;
    this.mesh = new THREE.Mesh(
      g,
      material(
        this.u,
        `uniform vec3 uAnti; uniform vec4 uFoot; uniform vec2 uAcross; varying vec2 vX; varying vec3 vDir;
        void main(){ ${place}
          vX = position.xy; }`,
        /* glsl */ `
        uniform float uBow; uniform vec2 uDrawn; varying vec2 vX; varying vec3 vDir;
        vec3 band(float x){ // violet inside, red outside
          vec3 c = mix(vec3(0.42, 0.16, 0.95), vec3(0.10, 0.30, 1.0), smoothstep(0.02, 0.22, x)); c = mix(c, vec3(0.05, 0.75, 0.95), smoothstep(0.18, 0.38, x));
          c = mix(c, vec3(0.12, 0.85, 0.22), smoothstep(0.34, 0.52, x)); c = mix(c, vec3(1.0, 0.86, 0.06), smoothstep(0.50, 0.66, x));
          c = mix(c, vec3(1.0, 0.42, 0.03), smoothstep(0.66, 0.82, x)); return mix(c, vec3(1.0, 0.09, 0.10), smoothstep(0.80, 0.97, x));
        }
        void main(){
          float x = (vX.y - 0.12) / 0.76, a = smoothstep(-0.14, 0.14, x) * smoothstep(1.13, 0.90, x) * uBow * 0.62;
          ${
            stands
              ? `float n = texture2D(uNoise, vec2(vX.y * 0.55, vX.x * 1.5)).r - 0.5, s = 0.030, t = vX.x + n * 0.11;
          a *= smoothstep(uDrawn.x - s, uDrawn.x + s, t) * smoothstep(uDrawn.y + s, uDrawn.y - s, t) * smoothstep(0.5, 4.0, length(vDir));`
              : `a *= smoothstep(-0.03, 0.05, normalize(vDir).y);`
          }
          if (a < 0.004) discard; gl_FragColor = vec4(band(sat(x)) * (0.95 - 0.35 * uNight) * a, a);
        }`,
        { depthTest: true, depthFunc: THREE.LessEqualDepth },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 62;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** The one in the sky. */
  update(sun, much) {
    this.mesh.visible = much > 0.01;
    this.u.uBow.value = much;
    this.u.uAnti.value.set(-sun.x, -Math.max(sun.y, 0.05) * 0.35, -sun.z).normalize();
  }
  /** The one that stands. `yaw` is the way it goes from its foot. */
  stand(p, r, yaw, from, to, much) {
    this.mesh.visible = much > 0.01 && to - from > 0.002;
    this.u.uBow.value = much;
    this.u.uFoot.value.set(p.x, p.y, p.z, r);
    this.u.uAcross.value.set(Math.sin(yaw), Math.cos(yaw));
    this.u.uDrawn.value.set(from <= 0 ? -1 : from, to >= 1 ? 2 : to);
  }
}
