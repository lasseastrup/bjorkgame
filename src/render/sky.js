// Sky dome, sun, moon, stars, aurora, rainbow, relightable clouds and the time of day.
import * as THREE from "three";
import { G, shader } from "./globals.js";
import { Rainbow } from "./rain.js";
import { clamp, lerp, smooth, rng, TAU } from "../core/math.js";

const C = (h) => new THREE.Color(h);
// hour, zenith, horizon, fog, fog towards the sun, sun, sky ambient, ground ambient, sun power, middle of the sky
const KEYS = [
  [0, "#0a1238", "#22386f", "#1b2c5a", "#33498a", "#8fb0ff", "#33489c", "#1a2645", 0.42, "#1a2a5c"],
  [4.6, "#121c4c", "#41508f", "#35427a", "#6f6494", "#8fb0ff", "#3d4c94", "#202a4a", 0.34, "#34407c"],
  [5.8, "#3357a4", "#ffab7e", "#d99a92", "#ffbe7c", "#ff9458", "#6a72ac", "#4a3e40", 0.8, "#c791a6"],
  [7.2, "#2a78d0", "#ffdcae", "#cfd2cc", "#ffdca0", "#ffcf92", "#6d95c8", "#4f4a30", 1.45, "#a4cbe0"],
  [10, "#1767c4", "#9fdaf6", "#98cdea", "#ffeec6", "#ffecc4", "#6ba3dc", "#4d5430", 1.72, "#55a9e4"],
  [14, "#1361bd", "#97d5f4", "#92c9e8", "#fff0cc", "#fff0d0", "#6ba2da", "#4d5430", 1.76, "#4fa4e2"],
  [17.2, "#2a74c6", "#ffe0a2", "#d9d0b4", "#ffdb94", "#ffcf80", "#7093cc", "#57482a", 1.62, "#a4cbd8"],
  [19.2, "#3a5cab", "#ff9f58", "#e59770", "#ffb45c", "#ff8f42", "#747cb8", "#583e30", 1.2, "#cf9ca4"],
  [20.4, "#2c3a84", "#ea7566", "#a96c82", "#ff8a66", "#ff6e3e", "#565ca4", "#3c303e", 0.5, "#8a5f98"],
  [21.4, "#141f56", "#54509a", "#3d3f7a", "#675a90", "#8fb0ff", "#3b4c9c", "#20284a", 0.25, "#33377a"],
  [24, "#0a1238", "#22386f", "#1b2c5a", "#33498a", "#8fb0ff", "#33489c", "#1a2645", 0.42, "#1a2a5c"],
].map((k) => [k[0], ...k.slice(1, 8).map(C), k[8], C(k[9])]);

const GREY = new THREE.Color();

export class Sky {
  constructor(scene, textures) {
    this.hour = 9.5;
    this.speed = 0; // game hours per real second
    this.sunVec = new THREE.Vector3();
    this.aurora = 0;
    this.rainbow = 0; // the story's; the weather has one of its own
    this.over = 0; // 0 blue .. 1 one grey blanket from sea to sea
    this.open = 0; // 1 = the clouds have opened towards the sun: it shines while it rains
    this.tint = null; // optional mood override: { fog, density, amount }
    this.fogDensity = 0.0021;
    this.cloudAmount = 1;
    this.lightning = 0;
    this.u = {
      uMid: { value: new THREE.Color() },
      uStars: { value: 0 },
      uAurora: { value: 0 },
      uWheel: { value: 0 }, // how far the stars have turned
      uOver: { value: new THREE.Vector2() },
      uMoonDir: { value: new THREE.Vector3(-0.4, 0.6, -0.6).normalize() },
      uSunDisc: { value: 1 },
      uTrueSun: { value: new THREE.Vector3(0, 1, 0) },
      uCirrus: { value: 0.5 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      shader({
        light: true,
        side: THREE.BackSide,
        depthWrite: false,
        depthFunc: THREE.LessEqualDepth,
        uniforms: this.u,
        vertex: /* glsl */ `
          varying vec3 vDir;
          void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
        fragment: /* glsl */ `
          uniform vec3 uZenith, uHorizon, uMid, uMoonDir, uTrueSun; uniform float uStars, uAurora, uSunDisc, uCirrus, uWheel; uniform vec2 uOver;
          varying vec3 vDir;
          const vec3 POLE = vec3(0.0, 0.8192, -0.5736); // the stars turn round this point in the north
          float starField(vec3 d, float s, float px){
            vec3 p = d * s; vec3 c = floor(p); vec3 f = p - c - 0.5;
            float h = hash12(c.xy + c.z * 57.3); vec2 o = hash22(c.yz + c.x * 13.1) - 0.5;
            float r = length(f - vec3(o, h - 0.5) * 0.6);
            return step(0.86, h) * spark(r, 0.14, px * s) * smoothstep(0.24, 0.14, px * s) * (0.65 + 0.35 * sin(uTime * (1.5 + h * 4.0) + h * 40.0)) * (0.4 + h);
          }
          void main(){
            vec3 d = normalize(vDir); float h = d.y;
            vec3 c = mix(mix(uHorizon, uMid, smoothstep(0.0, 0.24, h)), uZenith, smoothstep(0.14, 0.78, h));
            float sd = max(dot(d, uSunDir), 0.0);
            c += uFogSunCol * (0.16 * pow(sd, 6.0) + 0.35 * pow(sd, 64.0)) * uSunDisc;
            if (uStars > 0.01) {
              vec3 e = d * cos(uWheel) + cross(POLE, d) * sin(uWheel) + POLE * dot(POLE, d) * (1.0 - cos(uWheel));
              float px = max(length(dFdx(vDir)), length(dFdy(vDir))), s = starField(e, 90.0, px) + 0.6 * starField(e.zxy, 170.0, px);
              float band = texture2D(uNoise, e.xz * 0.6 + e.y * 0.3).r * smoothstep(0.55, 0.0, abs(dot(e, normalize(vec3(0.6, 0.5, -0.6)))));
              c += uStars * (vec3(0.9, 0.95, 1.0) * s * 1.6 + vec3(0.35, 0.32, 0.6) * band * band * 0.9) * smoothstep(-0.02, 0.25, h);
              float md = dot(d, uMoonDir);
              float disc = smoothstep(0.9985, 0.9988, md);
              vec3 mp = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
              float cr = texture2D(uNoise, vec2(dot(d, mp), dot(d, cross(mp, uMoonDir))) * 6.0).r;
              c = mix(c, vec3(1.25, 1.2, 1.02) * (0.72 + 0.4 * cr), disc * uStars);
              c += vec3(0.45, 0.55, 0.9) * (0.35 * pow(max(md, 0.0), 220.0) + 0.14 * pow(max(md, 0.0), 24.0)) * uStars;
            }
            if (uAurora > 0.01 && h > 0.02) {
              vec3 acc = vec3(0.0); float w = 0.0;
              for (int i = 0; i < 16; i++) {
                float k = 0.75 + float(i) * 0.055;
                vec2 p = d.xz / (h + 0.18) * k;
                float n = texture2D(uNoise, p * 0.045 + vec2(uTime * 0.0035, uTime * 0.001)).r;
                float r = texture2D(uNoise, p * vec2(0.16, 0.05) + n * 0.6 - uTime * 0.004).r;
                float curtain = smoothstep(0.07, 0.0, abs(n - 0.5)) * smoothstep(0.35, 0.75, r);
                float t = float(i) / 15.0;
                acc += curtain * mix(vec3(0.15, 1.0, 0.55), vec3(0.55, 0.25, 1.0), t) * exp(-t * 1.6);
              }
              c += acc * 0.34 * uAurora * smoothstep(0.02, 0.22, h) * (0.75 + 0.25 * sin(uTime * 0.7));
            }
            if (uCirrus > 0.01 && h > 0.01) {
              vec2 p = d.xz / (h + 0.12);
              float n = texture2D(uNoise, p * vec2(0.09, 0.03) + uTime * 0.0006).r * 0.6 + texture2D(uNoise, p * vec2(0.3, 0.08) - uTime * 0.0009).r * 0.4;
              float a = smoothstep(0.5, 0.82, n) * uCirrus * smoothstep(0.03, 0.3, h);
              c = mix(c, uFogSunCol * 0.75 + uHorizon * 0.35, a * 0.5);
            }
            if (uOver.x > 0.01) { // rain clouds: a wet blanket with lighter and darker folds, open towards the sun or not
              vec2 p = d.xz / (h + 0.16);
              float n = texture2D(uNoise, p * 0.050 + uTime * vec2(0.0016, 0.0009)).r * 0.62 + texture2D(uNoise, p * 0.17 - uTime * 0.0021).r * 0.38;
              float side = dot(normalize(d.xz + 1e-4), normalize(uTrueSun.xz + 1e-4)) + (n - 0.5) * 0.9;
              vec3 cl = mix(vec3(dot(uFogCol, vec3(0.3, 0.59, 0.11))) * vec3(0.90, 0.98, 1.12), uFogCol, 0.35);
              c = mix(c, cl * mix(0.50, 1.0, smoothstep(0.28, 0.72, n)) * mix(1.0, 0.74, uOver.y), uOver.x * mix(1.0, smoothstep(0.30, -0.45, side), uOver.y) * smoothstep(-0.02, 0.22, h));
            }
            c = mix(fogColour(d), c, smoothstep(-0.04, 0.2, h));
            float bounce = uBeat.x * (0.5 - 0.5 * cos(6.2832 * uBeat.y)), disc = smoothstep(0.99925 - 0.0005 * bounce, 0.9996 - 0.0004 * bounce, dot(d, uTrueSun + vec3(0.0, 0.012 * bounce, 0.0))) * uSunDisc; // even the sun
            c += uFogSunCol * disc * 7.0;
            gl_FragColor = vec4(c, 0.0);
          }`,
      }),
    );
    dome.frustumCulled = false;
    dome.renderOrder = 50;
    scene.add(dome);
    this.dome = dome;
    this.buildClouds(scene, textures);
    this.arc = new Rainbow(scene);
    this.apply(0);
  }

  buildClouds(scene, tex) {
    const R = rng(77),
      N = 34;
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    geo.index = q.index;
    geo.setAttribute("position", q.attributes.position);
    geo.setAttribute("uv", q.attributes.uv);
    const a = new Float32Array(N * 4),
      b = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const near = i < 11;
      const ang = (i * 0.618 * TAU + R() * 0.7) % TAU,
        d = near ? R.range(330, 620) : R.range(900, 1500);
      a.set([Math.cos(ang) * d, near ? R.range(120, 230) : R.range(40, 300), Math.sin(ang) * d, near ? R.range(130, 230) : R.range(330, 640)], i * 4);
      b.set([i % 8, R() < 0.5 ? -1 : 1, R(), near ? 1 : 0], i * 4);
    }
    geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(a, 4));
    geo.setAttribute("aVar", new THREE.InstancedBufferAttribute(b, 4));
    geo.instanceCount = N;
    this.cloudU = { uA: { value: tex.cloudsA }, uB: { value: tex.cloudsB }, uAmount: { value: 1 }, uLead: { value: 0 } }; // uLead: seconds the clouds are ahead, after a day that raced past
    const m = new THREE.Mesh(
      geo,
      shader({
        uniforms: this.cloudU,
        transparent: true,
        depthWrite: false,
        vertex: /* glsl */ `
          attribute vec4 aPos, aVar; varying vec2 vUv; varying vec3 vW; varying float vFade; varying vec3 vL; varying float vMirror; varying float vV, vSeed;
          uniform vec3 uSunDir;
          uniform float uLead; void main(){
            vec3 c = aPos.xyz; float drift = (uTime + uLead) * (aVar.w > 0.5 ? 1.6 : 0.9);
            float R = length(c.xz); float ang = atan(c.z, c.x) + drift / R * 0.35;
            c.xz = vec2(cos(ang), sin(ang)) * R;
            vec3 to = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z));
            vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), to));
            float s = aPos.w * (0.94 + 0.06 * sin(uTime * 0.05 + aVar.z * 20.0));
            vec3 p = c + right * position.x * s + vec3(0.0, 1.0, 0.0) * (position.y + 0.32) * s * 0.5;
            vW = p; vMirror = aVar.y;
            vec2 u = uv; if (aVar.y < 0.0) u.x = 1.0 - u.x;
            u = clamp(u, 0.004, 0.996); vV = uv.y; vSeed = aVar.z;
            vUv = (vec2(mod(aVar.x, 4.0), 1.0 - floor(aVar.x / 4.0)) + u) / vec2(4.0, 2.0);
            vL = vec3(dot(uSunDir, right) * aVar.y, uSunDir.y, dot(uSunDir, to));
            float dist = distance(cameraPosition, c);
            vFade = smoothstep(40.0, 150.0, dist) ;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragment: /* glsl */ `
          uniform sampler2D uA, uB; uniform float uAmount; uniform vec3 uZenith, uHorizon;
          varying vec2 vUv; varying vec3 vW; varying float vFade; varying vec3 vL; varying float vMirror; varying float vV, vSeed;
          void main(){
            vec4 a = texture2D(uA, vUv), b = texture2D(uB, vUv);
            float nb = texture2D(uNoise, vec2(vUv.x * 3.1, vV * 0.9) + vSeed).r * 0.7 + texture2D(uNoise, vec2(vUv.x * 9.0, vV * 2.4) + vSeed + uTime * 0.002).r * 0.3;
            float al = smoothstep(0.03, 0.85, b.g) * smoothstep(0.02, 0.34, vV - (nb - 0.35) * 0.55) * vFade * uAmount;
            if (al < 0.01) discard;
            vec3 L = vL;
            float lit = a.r * max(L.x, 0.0) + a.g * max(-L.x, 0.0) + a.b * max(L.y, 0.0) + b.b * max(L.z, 0.0) + b.r * max(-L.z, 0.0) * 0.9;
            vec3 amb = mix(uSkyCol, uFogCol, 0.35) * (0.52 + 0.45 * a.b);
            vec3 c = uSunCol * lit * 0.40 + amb;
            c += uFogSunCol * b.r * pow(sat(-L.z), 4.0) * 0.6;
            c = mix(c, applyFog(c, vW), 0.55);
            gl_FragColor = vec4(c, al);
          }`,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 60;
    scene.add(m);
    this.clouds = m;
  }

  setHour(h) {
    this.hour = ((h % 24) + 24) % 24;
  }
  /** Ease towards an hour along the shorter way round the clock. */
  moveTo(hour, dt, rate = 0.5) {
    let d = hour - this.hour;
    if (d > 12) d -= 24;
    if (d < -12) d += 24;
    this.setHour(this.hour + d * (1 - Math.exp(-rate * dt)));
  }

  /** How much depth the daylight has: most at noon, none at night. */
  get depth() {
    return 0.72 * Math.pow(Math.max(0, Math.sin(clamp((this.hour - 5.2) / 15.6) * Math.PI)), 1.35);
  }

  /** Where the sun stands: up in the east at 5.3, highest in the south, down in the west at 20.9. */
  sunAt(h, out = new THREE.Vector3()) {
    const day = (h - 5.2) / 15.6,
      up = Math.sin(clamp(day, -0.1, 1.1) * Math.PI),
      az = (day - 0.5) * Math.PI * 1.06;
    out.set(-Math.sin(az), 0, Math.cos(az)).multiplyScalar(Math.max(0.2, 1 - up * 0.62));
    out.y = up * 0.98;
    return out;
  }

  apply(dt) {
    this.setHour(this.hour + this.speed * dt);
    const h = this.hour;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i],
      b = KEYS[i + 1],
      t = smooth(0, 1, (h - a[0]) / (b[0] - a[0]));
    const mix = (u, k) => u.value.copy(a[k]).lerp(b[k], t);
    mix(G.uZenith, 1);
    mix(G.uHorizon, 2);
    mix(this.u.uMid, 9);
    mix(G.uFogCol, 3);
    mix(G.uFogSunCol, 4);
    mix(G.uSunCol, 5);
    mix(G.uSkyCol, 6);
    mix(G.uGroundCol, 7);
    let power = lerp(a[8], b[8], t);
    this.sunAt(h, this.sunVec);
    this.u.uTrueSun.value.copy(this.sunVec).normalize();
    const night = clamp(smooth(20.2, 21.6, h) + 1 - smooth(4.2, 5.8, h));
    this.night = night;
    // The shadow-casting light becomes the moon while its power passes through a dip.
    const useMoon = h > 20.95 || h < 5.15;
    const dip = Math.min(smooth(0, 0.45, Math.abs(h - 20.95)), smooth(0, 0.45, Math.abs(h - 5.15)));
    if (useMoon) G.uSunDir.value.copy(this.u.uMoonDir.value);
    else {
      G.uSunDir.value.copy(this.sunVec);
      G.uSunDir.value.y = Math.max(0.16, G.uSunDir.value.y);
      G.uSunDir.value.normalize();
    }
    power *= dip;
    G.uSunCol.value.multiplyScalar(power);
    G.uSkyCol.value.multiplyScalar(0.9 + this.lightning * 2);
    if (this.shade) {
      G.uSkyCol.value.multiply(this.shade);
      G.uGroundCol.value.multiply(this.bounce);
    }
    G.uNight.value = night;
    G.uFog.value.x = this.fogDensity * (1 + night * 0.35);
    G.uCloudShade.value = 0.42 * (1 - night) * (1 - this.over);
    this.u.uStars.value = Math.max(night, 0) * (1 + (this.starBoost ?? 0));
    this.u.uSunDisc.value = (1 - smooth(20.3, 20.9, h) - (1 - smooth(4.9, 5.4, h))) * (1 - this.over * (1 - this.open));
    this.u.uAurora.value = this.aurora;
    this.u.uWheel.value = ((h - 22.6) / 24) * Math.PI * 2;
    this.u.uOver.value.set(this.over, this.open);
    this.arc.update(this.u.uTrueSun.value, this.rainbow);
    this.cloudU.uAmount.value = this.cloudAmount * (1 - 0.75 * this.over * (1 - 0.5 * this.open));
    if (this.over > 0.001) this.rain();
    if (this.tint && this.tint.amount > 0) {
      const m = this.tint;
      G.uFogCol.value.lerp(m.colour, m.amount);
      G.uHorizon.value.lerp(m.colour, m.amount * 0.8);
      G.uFogSunCol.value.lerp(m.colour, m.amount * 0.5);
      if (m.zenith) {
        G.uZenith.value.lerp(m.zenith, m.amount);
        this.u.uMid.value.lerp(m.colour.clone().lerp(m.zenith, 0.5), m.amount);
      }
      G.uFog.value.x = lerp(G.uFog.value.x, m.density, m.amount);
      G.uSunCol.value.multiplyScalar(lerp(1, m.sun ?? 1, m.amount));
    }
  }
  /** Rain clouds: less sun and more of the light that comes from everywhere, and the air can be seen. */
  rain() {
    const k = this.over * (1 - 0.72 * this.open),
      pale = (u, much, dim) => {
        const c = u.value,
          l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * dim;
        c.lerp(GREY.setRGB(l * 0.9, l * 0.99, l * 1.12), much * k);
      };
    pale(G.uFogCol, 0.86, 0.76);
    pale(G.uHorizon, 0.82, 0.8);
    pale(G.uZenith, 0.88, 1.35);
    pale(this.u.uMid, 0.88, 0.95);
    pale(G.uFogSunCol, 0.8, 0.62);
    pale(G.uSkyCol, 0.5, 1.12);
    G.uSunCol.value.multiplyScalar(1 - 0.72 * k);
    G.uFog.value.x *= 1 + 1.7 * k;
  }
}
