// Sea, lake, stream and bog. One shader; every surface knows its depth from the height map.
import * as THREE from "three";
import { shader, G, GLSL_RAIN } from "./globals.js";
import { SIZE, HALF, PLACES, REGIONS, STREAM, OUTLET, BOG_WATER, coastDistance } from "../world/map.js";
import { clamp, smooth, TAU, noise2 } from "../core/math.js";

// The height of the bed. Where the map of it ends it slopes on down into the deep: a step there would draw a straight
// line across the sea for everybody who flies over it.
const GLSL_BED = /* glsl */ `float bedAt(vec2 uv){
  float off = max(abs(uv.x - 0.5), abs(uv.y - 0.5)) - 0.499;
  return mix(texture2D(uHeightTex, clamp(uv, 0.001, 0.999)).r, -9.0, smoothstep(0.0, 0.25, off));
}`;

export class Water {
  constructor(scene, ground) {
    this.u = {
      uStorm: { value: 0 },
      uRipples: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -100, 0)) }, // x, z, start time, strength
      uCentre: { value: new THREE.Vector2() },
    };
    this.next = 0;
    const material = shader({
      uniforms: this.u,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertex: /* glsl */ `
        attribute vec4 aFlow; // stream coordinates (across, along), speed, kind: 0 sea, 1 still, 2 stream, 3 bog
        uniform vec2 uCentre; uniform float uStorm; uniform sampler2D uHeightTex;
        ${GLSL_BED}
        varying vec3 vW; varying vec4 vFlow;
        void main(){
          vec3 p = position;
          if (aFlow.w < 0.5) {
            p.xz += uCentre;
            vec2 uv = worldUV(p.xz);
            float depth = -bedAt(uv);
            float amp = smoothstep(0.1, 4.0, depth) * (0.16 + 0.75 * uStorm);
            p.y += amp * (sin(p.x * 0.21 + uTime * 0.9) * 0.6 + sin(p.z * 0.17 - uTime * 0.75 + p.x * 0.07) * 0.6 + sin((p.x + p.z) * 0.43 + uTime * 1.7) * 0.25);
            // The tide breathes in and out over the sand.
            p.y += 0.05 * sin(uTime * 0.55 + p.x * 0.02 + p.z * 0.03);
          }
          vW = p; vFlow = aFlow;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragment: GLSL_RAIN + /* glsl */ `
        uniform sampler2D uHeightTex; uniform vec3 uZenith, uHorizon; uniform vec4 uRipples[6]; uniform float uStorm;
        ${GLSL_BED}
        varying vec3 vW; varying vec4 vFlow;
        vec2 slope(vec2 p, float s){ // gradient of the noise, used as a normal
          float e = 0.012; float a = texture2D(uNoise, p * s).r;
          return vec2(a - texture2D(uNoise, p * s + vec2(e, 0.0)).r, a - texture2D(uNoise, p * s + vec2(0.0, e)).r) / e;
        }
        void main(){
          vec2 xz = vW.xz; vec2 uv = worldUV(xz);
          float ground = bedAt(uv);
          float kind = vFlow.w;
          float depth = vW.y - ground;
          if (depth < -0.02) discard;
          vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 v = toEye / dist;
          float t = uTime;
          vec2 g; float foamN;
          if (kind > 1.5 && kind < 2.5) {
            vec2 q = vec2(vFlow.x, vFlow.y - t * vFlow.z);
            g = slope(q * vec2(1.0, 0.45), 0.13) * 0.12 + slope(q * vec2(1.0, 0.6) * 1.9 + 3.0, 0.13) * 0.08;
            foamN = texture2D(uNoise, q * vec2(0.22, 0.05)).a;
          } else {
            float calm = kind > 0.5 ? 0.13 : 0.8 + uStorm;
            vec2 d1 = vec2(0.83, 0.55), d2 = vec2(-0.45, 0.89);
            g = slope(xz + d1 * t * 0.75, 0.034) * 0.42 + slope(xz + d2 * t * 0.6 + 7.0, 0.075) * 0.26 + slope(xz - d1 * t * 0.9 + 3.0, 0.19) * 0.16 * smoothstep(70.0, 10.0, dist);
            g *= calm * mix(1.0, 0.35, smoothstep(40.0, 400.0, dist));
            foamN = texture2D(uNoise, xz * 0.09 + t * 0.012).a;
          }
          float rip = 0.0;
          for (int i = 0; i < 6; i++) {
            float age = t - uRipples[i].z; if (age > 3.2 || age < 0.0) continue;
            vec2 d = xz - uRipples[i].xy; float l = length(d), w = l - age * 1.35;
            float a = uRipples[i].w * exp(-w * w * 14.0) * (1.0 - age / 3.2);
            g += normalize(d + 1e-4) * a * sin(w * 16.0) * 0.7; rip = max(rip, a * smoothstep(0.12, 0.0, abs(w)));
          }
          if (uRain.x > 0.01 && dist < 34.0) { vec3 q = rainRings(xz, dist * 0.0011); g += q.xy * 0.45; rip = max(rip, q.z * 0.62); }
          vec3 n = normalize(vec3(g.x, 1.0, g.y));
          // Colour by depth
          vec3 shallow = vec3(0.24, 0.70, 0.62), mid = vec3(0.035, 0.36, 0.45), deep = vec3(0.012, 0.12, 0.26);
          if (kind > 0.5 && kind < 2.5) { shallow = vec3(0.30, 0.58, 0.44); mid = vec3(0.05, 0.27, 0.30); deep = vec3(0.02, 0.13, 0.20); }
          if (kind > 2.5) { shallow = vec3(0.13, 0.17, 0.06); mid = vec3(0.055, 0.085, 0.04); deep = vec3(0.02, 0.04, 0.03); }
          float dk = kind > 2.5 ? depth * 2.2 : kind > 0.5 ? depth * 1.6 : depth;
          vec3 body = mix(shallow, mid, smoothstep(0.15, 2.4, dk)); body = mix(body, deep, smoothstep(2.2, 7.5, dk));
          float sh = sunShadow(vW, vec3(0.0, 1.0, 0.0)) * cloudShadow(xz);
          vec3 light = uSunCol * (0.30 + 0.70 * sat(uSunDir.y * 1.4)) * sh * 0.75 + uSkyCol * 0.62;
          vec3 c = body * light;
          c += shallow * uSunCol * 0.18 * sh * smoothstep(0.2, 0.9, sat(g.x * 1.6 + 0.35)) * smoothstep(5.0, 0.4, dk); // light through little waves
          // Reflection of the sky, warm towards the sun
          float ndv = sat(dot(n, v));
          float fr = 0.025 + 0.975 * pow(1.0 - ndv, 5.0); fr = min(fr, 0.78);
          vec3 r = reflect(-v, n); r.y = abs(r.y);
          vec3 sky = mix(uHorizon, uZenith, pow(sat(r.y * 1.25), 0.55)); sky = mix(fogColour(normalize(vec3(r.x, 0.02, r.z))), sky, smoothstep(0.0, 0.22, r.y));
          float cl = smoothstep(0.52, 0.75, texture2D(uNoise, r.xz / (r.y + 0.3) * 0.11 + 0.2).r); sky = mix(sky, uSunCol * 0.40 + uFogCol * 0.35, cl * 0.35);
          c = mix(c, sky, fr * (kind > 2.5 ? 0.55 : 0.9));
          // Glitter
          vec3 h = normalize(uSunDir + v);
          vec2 gg = slope(xz + vec2(t * 0.5, -t * 0.37), 0.31) * 0.5 + g; vec3 n2 = normalize(vec3(gg.x * 0.9, 1.0, gg.y * 0.9));
          // Waves smaller than a pixel spread their glints into a soft sheen; else single pixels flash on and off when the camera moves
          vec2 gx = dFdx(gg), gy = dFdy(gg); float pw = 2.0 / (0.00474 + min(0.5 * (dot(gx, gx) + dot(gy, gy)), 0.18)) - 2.0;
          float sp = pow(sat(dot(n2, h)), pw); c += uSunCol * smoothstep(0.25, 0.9, sp) * 5.0 * (pw / 420.0) * sh * (kind > 2.5 ? 0.25 : 1.0);
          c += uSunCol * pow(sat(dot(n, h)), 60.0) * 0.30 * sh;
          // Foam: a clean lip at the edge and two lines wandering in
          float foam = 0.0;
          float sd = depth + (foamN - 0.5) * 0.24;
          if (kind < 0.5) {
            foam = smoothstep(0.13, 0.05, sd);
            for (int i = 0; i < 2; i++) {
              float ph = fract(t * 0.075 + float(i) * 0.5 + texture2D(uNoise, xz * 0.006).r * 0.7);
              float at = mix(1.15, 0.08, ph); float w = mix(0.05, 0.11, ph);
              foam = max(foam, smoothstep(w, w * 0.35, abs(sd - at)) * smoothstep(0.0, 0.25, ph) * smoothstep(1.0, 0.86, ph) * smoothstep(0.38, 0.56, foamN + 0.12 * ph));
            }
            float crest = smoothstep(0.60, 0.72, texture2D(uNoise, xz * vec2(0.021, 0.045) + t * vec2(0.012, 0.008)).r) * smoothstep(0.52, 0.66, foamN) * smoothstep(2.0, 6.0, depth);
            foam = max(foam, crest * (0.32 + uStorm) * smoothstep(300.0, 60.0, dist));
          } else if (kind < 1.5) foam = smoothstep(0.06, 0.02, sd) * 0.55;
          else if (kind < 2.5) {
            foam = max(smoothstep(0.10, 0.03, sd) * 0.7, smoothstep(0.62, 0.74, foamN) * smoothstep(0.55, 0.15, depth) * 0.75);
            if (kind > 2.1) { // the brook is white wherever it hops
              vec2 q = vec2(vFlow.x, vFlow.y - t * vFlow.z); float w = texture2D(uNoise, q * vec2(0.5, 0.13)).a * 0.6 + texture2D(uNoise, q * vec2(1.3, 0.3) + 0.4).a * 0.4;
              foam = max(foam, smoothstep(0.50, 0.40, w + 0.13 - 0.20 * smoothstep(1.7, 3.2, vFlow.z)) * smoothstep(1.4, 2.6, vFlow.z));
            }
          }
          else {
            // Duckweed and slow bubbles
            float weed = smoothstep(0.50, 0.56, texture2D(uNoise, xz * 0.07).r + 0.10 * texture2D(uNoise, xz * 0.6).b - 0.05);
            float dots = step(0.42, texture2D(uNoise, xz * 1.6).b);
            vec3 wc = mix(vec3(0.12, 0.22, 0.03), vec3(0.32, 0.45, 0.07), texture2D(uNoise, xz * 0.9).b);
            c = mix(c, wc * (uSunCol * 0.7 * sh + uSkyCol * 0.6), weed * dots * 0.9);
            vec2 bc = floor(xz / 1.7); vec2 bo = hash22(bc); float bt = fract(t * 0.23 + bo.x * 7.0); float bl = length(fract(xz / 1.7) - 0.25 - bo * 0.5) * 1.7;
            float br = 0.13 * smoothstep(0.0, 0.8, bt); c += (uSkyCol * 0.5 + uSunCol * 0.2) * smoothstep(0.02, 0.0, abs(bl - br)) * step(bt, 0.9) * step(0.72, bo.y);
          }
          foam = max(foam, rip * 0.55);
          vec3 foamC = vec3(0.96, 0.98, 0.95) * (uSunCol * 0.52 * (0.35 + 0.65 * sh) + uSkyCol * 0.55);
          c = mix(c, foamC, foam * 0.92);
          float a = smoothstep(0.0, kind > 2.5 ? 0.12 : 0.55, dk) * mix(0.80, 0.985, smoothstep(0.4, 3.4, dk));
          a = max(max(a, fr * smoothstep(0.0, 0.1, depth)), foam * 0.95);
          gl_FragColor = vec4(applyFog(c, vW), a);
        }`,
    });
    this.material = material;
    this.sea = this.add(scene, this.seaGeometry());
    this.sea.name = "sea";
    this.still = [];
    const L = PLACES.lake;
    this.add(scene, this.disc(L.x, L.z, L.rx * 1.25, L.rz * 1.25, L.y, 1));
    this.add(scene, this.bog(ground));
    this.add(scene, this.ribbon(STREAM, 1.5));
    this.add(scene, this.ribbon(OUTLET, 1.3));
  }
  add(scene, geo) {
    const m = new THREE.Mesh(geo, this.material);
    m.frustumCulled = geo.userData.cull !== false;
    m.renderOrder = 40;
    scene.add(m);
    return m;
  }
  seaGeometry() {
    // Rings that widen towards the horizon; the inner ones are fine enough for real waves.
    const pos = [],
      flow = [],
      idx = [],
      seg = 72;
    const radii = [0];
    for (let r = 5; r < 2300; r *= r < 60 ? 1.22 : 1.42) radii.push(r);
    radii.push(2300);
    radii.forEach((r) => {
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
        flow.push(0, 0, 0, 0);
      }
    });
    for (let j = 0; j < radii.length - 1; j++)
      for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i,
          b = a + seg + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    return this.geo(pos, flow, idx, false);
  }
  disc(x, z, rx, rz, y, kind) {
    const pos = [x, y, z],
      flow = [0, 0, 0, kind],
      idx = [],
      n = 40;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      pos.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
      flow.push(0, 0, 0, kind);
      if (i) idx.push(0, i + 1, i);
    }
    return this.geo(pos, flow, idx);
  }
  bog(ground) {
    // Tiles only where the bog really has water.
    const B = REGIONS.bog,
      s = 6,
      pos = [],
      flow = [],
      idx = [];
    for (let i = -11; i < 11; i++)
      for (let j = -11; j < 11; j++) {
        const x = B.x + i * s,
          z = B.z + j * s;
        let wet = false;
        for (let a = 0; a <= 3; a++) for (let b = 0; b <= 3; b++) if (ground.heightAt(x + (a * s) / 3, z + (b * s) / 3) < BOG_WATER && coastDistance(x + (a * s) / 3, z + (b * s) / 3) > 13 && Math.hypot(x + s / 2 - B.x, z + s / 2 - B.z) < 58) wet = true;
        if (!wet) continue;
        const k = pos.length / 3;
        pos.push(x, BOG_WATER, z, x + s, BOG_WATER, z, x + s, BOG_WATER, z + s, x, BOG_WATER, z + s);
        for (let q = 0; q < 4; q++) flow.push(0, 0, 0, 3);
        idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
      }
    return this.geo(pos, flow, idx);
  }
  ribbon(line, half, kind = 2) {
    const pos = [],
      flow = [],
      idx = [];
    let run = 0;
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = -(b[1] - a[1]) / l,
        nz = (b[0] - a[0]) / l,
        slope = (a[2] - b[2]) / l,
        drop = kind > 2 ? clamp((slope - 0.22) * 2.4) : clamp(slope * 9);
      if (i) run += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]);
      const w = half * (1.35 + 0.2 * noise2(i / 6, 3));
      for (const s of [-1, 0, 1]) {
        pos.push(p[0] + nx * w * s, p[2], p[1] + nz * w * s);
        flow.push(s * w, run, 1.2 + drop * 2.2, kind);
      }
      if (i) {
        const k = (i - 1) * 3;
        for (const q of [0, 1]) idx.push(k + q, k + q + 1, k + q + 3, k + q + 1, k + q + 4, k + q + 3);
      }
    });
    return this.geo(pos, flow, idx);
  }
  geo(pos, flow, idx, cull = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    g.userData.cull = cull;
    return g;
  }
  /** Rings on the water: feet, fish, ducks, dropped muffins. */
  ripple(x, z, strength = 0.6) {
    this.u.uRipples.value[this.next].set(x, z, G.uTime.value, strength);
    this.next = (this.next + 1) % 6;
  }
  update(camera) {
    const s = 4;
    this.u.uCentre.value.set(Math.round(camera.position.x / s) * s, Math.round(camera.position.z / s) * s);
  }
}
export { SIZE, HALF, smooth };
