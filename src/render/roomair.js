// What hangs in the air of the rooms: sunbeams, dancing dust, glow around lamps, mist from below,
// the world outside the window and the darkness around the doll's house.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";
import { ADD } from "./room.js";

/** Uniforms for up to two openings that sunlight (or moonlight) falls through. */
export const gateUniforms = () => ({
  uGate: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // x0, x1, y0, y1 in room space
  uGateZ: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // z of its plane, columns, rows, 1 = round
  uGateCol: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // colour, strength
  uGateIn: { value: new THREE.Vector4(-99, 99, -99, 99) }, // a second frame further in ...
  uGateInZ: { value: 99 }, // ... on this plane (99: none)
  uGateSoft: { value: 0.0001 }, // beams start gently: share of their length
});
const GATE = /* glsl */ `
  uniform vec4 uGate[2], uGateZ[2], uGateCol[2], uGateIn; uniform float uGateInZ;
  float gate(int k, vec3 p){
    vec4 g = uGate[k], z = uGateZ[k]; vec3 s = uSunDir; if (s.z > -0.02) return 0.0;
    float t = (z.x - p.z) / s.z; if (t < 0.0) return 0.0; vec2 q = p.xy + s.xy * t, lo = g.xz, hi = g.yw; float w = 0.012 + 0.022 * t, m;
    if (z.w > 0.5) { vec2 c = (lo + hi) * 0.5, r = (hi - lo) * 0.5; m = smoothstep(1.0 + w, 1.0 - w * 2.5, length((q - c) / r)); }
    else {
      vec2 a = smoothstep(vec2(-w), vec2(w), q - lo) * smoothstep(vec2(-w), vec2(w), hi - q); m = a.x * a.y;
      vec2 cell = (hi - lo) / z.yz, d = abs(fract((q - lo) / cell + 0.5) - 0.5) * cell; m *= smoothstep(0.004, 0.03 + w, d.x) * smoothstep(0.004, 0.03 + w, d.y);
    }
    if (k == 0 && uGateInZ < 90.0 && p.z > uGateInZ) { vec2 e = p.xy + s.xy * ((uGateInZ - p.z) / s.z); vec2 a = smoothstep(vec2(-w), vec2(w), e - uGateIn.xz) * smoothstep(vec2(-w), vec2(w), uGateIn.yw - e); m *= a.x * a.y; }
    return m;
  }
`;
const quadGeo = () => {
  const p = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry();
  g.index = p.index;
  g.setAttribute("position", p.attributes.position);
  return g;
};
const airMesh = (g, uniforms, vs, fs, order, extra = {}) => {
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, defines: { ...DEFINES }, vertexShader: GLSL_COMMON + "uniform vec3 uOrigin, uSunDir;\n" + vs, fragmentShader: GLSL_COMMON + GLSL_LIGHT + fs, ...ADD, ...extra }));
  m.frustumCulled = false;
  m.renderOrder = order;
  m.matrixAutoUpdate = false;
  return m;
};

/** Beams of light as a stack of thin slices, so that people stand in them and not behind them. */
export function makeBeams(u, counts = [15, 7]) {
  const g = quadGeo(),
    k = [];
  counts.forEach((n, w) => {
    for (let i = 0; i < n; i++) k.push(w, (i + 0.5) / n, 1 / n, (i * 0.618) % 1);
  });
  g.setAttribute("aK", new THREE.InstancedBufferAttribute(new Float32Array(k), 4));
  g.instanceCount = k.length / 4;
  return airMesh(
    g,
    u,
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uGate[2], uGateZ[2], uGateCol[2]; varying vec3 vP, vW; flat varying vec4 vK;
    void main(){
      int k = int(aK.x + 0.5); vec4 q = uGate[k]; vec3 s = uSunDir; vec2 lo = q.xz - 0.08, hi = q.yw + 0.08; float zg = uGateZ[k].x, far = zg - s.z * hi.y / max(s.y, 0.12), z = mix(zg + 0.05, far, aK.y);
      vec2 c = mix(lo, hi, position.xy + 0.5); float t = (zg - z) / min(s.z, -0.02); vP = vec3(c - s.xy * t, z); vW = vP + uOrigin; vK = aK; vK.z *= far - zg;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); if (uGateCol[k].w < 0.002 || s.z > -0.02) gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
    }`,
    GATE +
      /* glsl */ `
    varying vec3 vP, vW; flat varying vec4 vK; uniform float uGateSoft;
    void main(){
      int k = int(vK.x + 0.5); float m = gate(k, vP); if (m < 0.004) discard;
      float n = texture2D(uNoise, vP.xy * 0.35 + vec2(uTime * 0.008 + vK.w, -uTime * 0.012)).r, f = texture2D(uNoise, vP.xy * 1.7 + vec2(vK.w * 7.0 - uTime * 0.02, uTime * 0.015)).a;
      vec3 v = normalize(vW - cameraPosition); float ph = 0.35 + 1.5 * pow(sat(dot(v, uSunDir) * 0.5 + 0.5), 5.0);
      gl_FragColor = vec4(uGateCol[k].rgb * uGateCol[k].w * m * vK.z * ph * (0.35 + 1.1 * smoothstep(0.25, 0.75, n)) * (0.75 + 0.5 * f) * smoothstep(-0.02, 0.35, vP.y) * smoothstep(1.0, 0.75, vK.y) * smoothstep(0.0, uGateSoft, vK.y), 0.0);
    }`,
    66,
  );
}

/** Dust that shows only where light falls. box: [x0, x1, y0, y1, z0, z1] */
export function makeDust(u, n, box) {
  const g = quadGeo(),
    k = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) k.set([(i * 0.7548776662) % 1, (i * 0.5698402909) % 1, (i * 0.8191725134) % 1, (i * 0.618) % 1], i * 4);
  g.setAttribute("aK", new THREE.InstancedBufferAttribute(k, 4));
  g.instanceCount = n;
  return airMesh(
    g,
    { ...u, uBox0: { value: new THREE.Vector3(box[0], box[2], box[4]) }, uBox1: { value: new THREE.Vector3(box[1], box[3], box[5]) } },
    GATE +
      /* glsl */ `
    attribute vec4 aK; uniform vec3 uBox0, uBox1; varying vec2 vQ; varying vec3 vC;
    void main(){
      vec3 f = fract(aK.xyz + vec3(uTime * 0.0035, uTime * (0.002 + 0.004 * aK.w), uTime * -0.0025)); vec3 p = mix(uBox0, uBox1, f) + vec3(sin(uTime * 0.31 + aK.w * 40.0), sin(uTime * 0.23 + aK.w * 70.0), cos(uTime * 0.27 + aK.w * 55.0)) * 0.10;
      float a = gate(0, p), b = gate(1, p); vec3 v = normalize(p + uOrigin - cameraPosition); float ph = 0.45 + 1.3 * pow(sat(dot(v, uSunDir) * 0.5 + 0.5), 5.0), tw = 0.55 + 0.45 * sin(uTime * (0.7 + aK.w) + aK.w * 90.0);
      vC = (uGateCol[0].rgb * uGateCol[0].w * a + uGateCol[1].rgb * uGateCol[1].w * b) * ph * tw * 5.0; float l = max(vC.r, max(vC.g, vC.b));
      float s = l > 0.01 ? 0.011 + 0.012 * aK.w : 0.0; vQ = position.xy * 2.0; vec4 c = viewMatrix * vec4(p + uOrigin, 1.0); c.xy += position.xy * s * (1.0 + 0.12 * length(c.xyz)); gl_Position = projectionMatrix * c;
    }`,
    /* glsl */ `varying vec2 vQ; varying vec3 vC; void main(){ float d = dot(vQ, vQ); if (d > 1.0) discard; gl_FragColor = vec4(vC * (1.0 - d) * (1.0 - d), 0.0); }`,
    67,
  );
}

/** Soft light around everything that shines. list: [x, y, z, glow index, twinkle seed, size] */
export function makeHalos(u, list, strength = 0.16) {
  const g = quadGeo(),
    n = list.length,
    a = new Float32Array(n * 4),
    b = new Float32Array(n * 2);
  list.forEach((l, i) => {
    a.set([l[0], l[1], l[2], l[5] ?? 0.3], i * 4);
    b.set([l[3], l[4] ?? 0], i * 2);
  });
  g.setAttribute("aA", new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute("aB", new THREE.InstancedBufferAttribute(b, 2));
  g.instanceCount = n;
  const m = airMesh(
    g,
    { ...u, uStrength: { value: strength } },
    /* glsl */ `
    attribute vec4 aA; attribute vec2 aB; uniform vec3 uGlows[32]; uniform vec2 uLens; uniform float uTwinkle, uStrength; varying vec2 vQ; varying vec3 vC;
    void main(){
      int k = int(aB.x + 0.5); float tw = k >= 24 ? mix(1.0, 0.45 + 0.75 * smoothstep(-0.4, 0.8, sin(uTime * (0.8 + aB.y * 1.7) + aB.y * 40.0)), uTwinkle) : 1.0; vC = uGlows[k] * tw * uStrength;
      vec4 c = viewMatrix * vec4(aA.xyz + uOrigin, 1.0); vC *= smoothstep(uLens.x, uLens.y, length(c.xyz)); c.xyz *= 1.0 - min(0.4, aA.w * 0.5 / max(0.1, length(c.xyz))); c.xy += position.xy * aA.w * 2.0; vQ = position.xy * 2.0; gl_Position = projectionMatrix * c;
      if (max(vC.r, max(vC.g, vC.b)) < 0.002) gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
    }`,
    /* glsl */ `varying vec2 vQ; varying vec3 vC; void main(){ float d = length(vQ); if (d > 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(vC * k * k * (0.35 + 0.65 * k * k * k), 0.0); }`,
    68,
  );
  m.userData.places = g.attributes.aA;
  return m;
}

/** Fire in a fireplace: tongues that lick upwards. list: [x, y, z, width, height] */
export function makeFire(u, list) {
  const g = quadGeo();
  g.setAttribute("aA", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 4))), 4));
  g.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l, i) => [l[4], (i * 0.618) % 1])), 2));
  g.instanceCount = list.length;
  return airMesh(
    g,
    { ...u, uFire: { value: 1 } },
    /* glsl */ `
    attribute vec4 aA; attribute vec2 aB; varying vec2 vQ; varying float vS;
    void main(){ vec3 p = aA.xyz + uOrigin, d = cameraPosition - p; vec2 s = normalize(vec2(d.z, -d.x)); p.xz += s * position.x * aA.w; p.y += (position.y + 0.5) * aB.x; vQ = vec2(position.x * 2.0, position.y + 0.5); vS = aB.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    /* glsl */ `varying vec2 vQ; varying float vS; uniform float uFire;
    void main(){
      float t = uTime * 0.9 + vS * 9.0, y = vQ.y, n = texture2D(uNoise, vec2(vQ.x * 0.13 + vS, y * 0.20 - t * 0.33)).r, m = texture2D(uNoise, vec2(vQ.x * 0.34 + vS * 3.0, y * 0.42 - t * 0.62)).a;
      float x = vQ.x + (n - 0.5) * 1.5 * y, wide = mix(0.86, 0.16, pow(y, 0.85)), f = 1.0 - abs(x) / wide; f = f * 1.15 + (m - 0.5) * (0.5 + 1.1 * y) - y * 0.42; f *= smoothstep(1.0, 0.75, abs(vQ.x)) * smoothstep(1.0, 0.8, y); float k = smoothstep(0.02, 0.35, f);
      vec3 c = mix(vec3(0.85, 0.12, 0.015), vec3(1.0, 0.42, 0.05), smoothstep(0.05, 0.45, f)); c = mix(c, vec3(1.0, 0.80, 0.34), smoothstep(0.38, 0.85, f)); gl_FragColor = vec4(c * k * uFire * smoothstep(0.0, 0.07, y) * 1.9, 0.0); }`,
    65,
  );
}

/** Light and mist welling up from an opening in the floor. */
export function makeWell(u, own, n = 16, sparks = 30) {
  const g = quadGeo(),
    k = new Float32Array((n + sparks) * 4);
  for (let i = 0; i < n + sparks; i++) k.set([((i * 0.618) % 1) + (i < n ? 0 : 1), (i * 0.755) % 1, (i * 0.57) % 1, i < n ? i / n : (i * 0.4142) % 1], i * 4);
  n += sparks;
  g.setAttribute("aK", new THREE.InstancedBufferAttribute(k, 4));
  g.instanceCount = n;
  return airMesh(
    g,
    { ...u, ...own }, // uWell: x, z, half width, strength
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uWell; varying vec2 vQ; varying vec4 vC; varying float vS;
    vec3 pal(float t){ t = fract(t) * 4.0; vec3 a = vec3(1.0, 0.55, 0.14), b = vec3(1.0, 0.27, 0.42), c = vec3(0.38, 0.26, 1.0), d = vec3(0.11, 0.66, 0.70); return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : mix(d, a, t - 3.0); }
    void main(){
      if (aK.x > 0.999) { // sparks that whirl up with the mist
        float t = fract(aK.w + uTime * (0.10 + 0.10 * aK.y)), a = aK.x * 6.2831 + uTime * 0.7 + t * 2.0, r = uWell.z * (0.15 + 0.75 * aK.z) * (0.8 + 0.5 * t); vec3 p = vec3(uWell.x + cos(a) * r, -0.5 + t * (1.7 + 0.9 * aK.y), uWell.y + sin(a) * r);
        vC = vec4(mix(pal(aK.y + uTime * 0.05), vec3(1.0, 0.85, 0.5), 0.4) * 5.0, uWell.w * 3.3 * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.6, t) * (0.55 + 0.45 * sin(uTime * (5.0 + 6.0 * aK.z) + aK.y * 60.0))); vS = -1.0;
        vec4 c = viewMatrix * vec4(p + uOrigin, 1.0); c.xy += position.xy * (0.035 + 0.05 * aK.z); vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (uWell.w < 0.004) gl_Position = vec4(0.0, 0.0, 9.0, 1.0); return;
      }
      float t = fract(aK.w + uTime * 0.11), a = aK.x * 6.2831 + uTime * 0.12; vec3 p = vec3(uWell.x + cos(a) * uWell.z * 0.55 * (0.5 + t), -0.35 + t * 1.6, uWell.y + sin(a) * uWell.z * 0.55 * (0.5 + t));
      vC = vec4(mix(pal(aK.y * 0.5 + uTime * 0.05), vec3(1.0, 0.72, 0.35), 0.2), uWell.w * smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.45, t)); vS = aK.z;
      vec4 c = viewMatrix * vec4(p + uOrigin, 1.0); c.xy += position.xy * uWell.z * (0.7 + 1.9 * t); vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (uWell.w < 0.004) gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
    }`,
    /* glsl */ `varying vec2 vQ; varying vec4 vC; varying float vS;
    void main(){ float d = length(vQ); if (d > 1.0) discard; if (vS < 0.0) { float s = pow(1.0 - d, 3.0) + 0.5 * smoothstep(0.12, 0.0, abs(vQ.x)) * (1.0 - abs(vQ.y)) + 0.5 * smoothstep(0.12, 0.0, abs(vQ.y)) * (1.0 - abs(vQ.x)); gl_FragColor = vec4(vC.rgb * vC.a * s, 0.0); return; }
      float n = texture2D(uNoise, vQ * 0.16 + vec2(vS * 3.0, vS * 7.0 - uTime * 0.03)).r; gl_FragColor = vec4(vC.rgb * vC.a * (1.0 - d) * smoothstep(0.28, 0.72, n) * 0.55, 0.0); }`,
    69,
  );
}

/** Bubbles that rise, wobble and are gone. own: uTub (x, y, z, strength), uSpread (radius, height). */
export function makeBubbles(u, own, n = 18) {
  const g = quadGeo(),
    k = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) k.set([(i * 0.618) % 1, (i * 0.755) % 1, (i * 0.57) % 1, i / n], i * 4);
  g.setAttribute("aK", new THREE.InstancedBufferAttribute(k, 4));
  g.instanceCount = n;
  return airMesh(
    g,
    { ...u, ...own },
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uTub; uniform vec2 uSpread; varying vec2 vQ; varying float vA;
    void main(){
      float t = fract(aK.w + uTime * (0.045 + 0.04 * aK.y)), a = aK.x * 6.2831, r = uSpread.x * sqrt(aK.z); vec3 p = uTub.xyz + vec3(cos(a) * r + sin(uTime * 0.9 + aK.x * 30.0) * 0.09 * t, t * uSpread.y * (0.6 + 0.6 * aK.y), sin(a) * r + cos(uTime * 0.7 + aK.y * 30.0) * 0.09 * t);
      float pop = smoothstep(0.97, 1.0, t); vA = smoothstep(0.0, 0.06, t) * (1.0 - pop) * uTub.w; float s = (0.022 + 0.05 * aK.y * aK.z) * (1.0 + pop * 0.6);
      vec4 c = viewMatrix * vec4(p + uOrigin, 1.0); c.xy += position.xy * s * 2.0; vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (uTub.w < 0.01) gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
    }`,
    /* glsl */ `varying vec2 vQ; varying float vA;
    void main(){ float d = length(vQ); if (d > 1.0) discard; vec3 hue = 0.5 + 0.5 * cos(6.2831 * (d * 1.3 + vQ.x * 0.3 + uTime * 0.1 + vec3(0.0, 0.33, 0.67)));
      float rim = pow(d, 5.0) * smoothstep(1.0, 0.94, d), hi = smoothstep(0.26, 0.0, length(vQ - vec2(-0.38, 0.42))) + 0.4 * smoothstep(0.16, 0.0, length(vQ - vec2(0.42, -0.45)));
      gl_FragColor = vec4((mix(vec3(0.75, 0.9, 1.0), hue, 0.55) * rim * 0.55 + hi * 0.9) * vA, 0.0); }`,
    70,
  );
}

/** Night around the doll's house. */
export function makeVoid(u, own, radius = 32) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 14),
    new THREE.ShaderMaterial({
      uniforms: { ...u, ...own },
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `uniform vec3 uVoid, uVoid2; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float n = texture2D(uNoise, d.xz * 0.35 / (0.6 + abs(d.y)) + uTime * 0.0015).r; vec3 c = mix(uVoid, uVoid2, smoothstep(0.15, -0.55, d.y)) * (0.75 + 0.6 * n);
        vec2 q = vec2(atan(d.x, d.z) * 9.0, d.y * 14.0), f = fract(q) - 0.5; float h = hash12(floor(q) + 3.0); c += (uVoid2 * 2.2 + 0.02) * spark(length(f - (h - 0.5) * 0.5), 0.10 * h, max(length(dFdx(q)), length(dFdy(q)))) * step(0.72, h) * (0.5 + 0.5 * sin(uTime * (0.3 + h) + h * 60.0));
        gl_FragColor = vec4(max(c, 0.0), 1.0); }`,
      side: THREE.BackSide,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 48;
  return m;
}

/** The garden as seen through window and door: painted layers that slide past each other. */
export function makeView(u, own) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4),
    new THREE.ShaderMaterial({
      uniforms: { ...u, ...own }, // uDay (sky colour, day 0..1), uSunC, uSnow
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `uniform vec3 uOrigin, uSunC; uniform vec4 uDay; uniform float uSnow; varying vec3 vW;
      float N(vec2 p){ return texture2D(uNoise, p).r; }
      bool open(vec2 q){ return (q.x > -2.5 && q.x < 0.3 && q.y < 2.62) || (q.x > 0.5 && q.x < 1.75 && q.y < 2.3); }
      void main(){
        vec3 e = cameraPosition - uOrigin, p = vW - uOrigin, d0 = p - e; vec2 q = e.xy + d0.xy * ((-3.75 - e.z) / d0.z), sl = d0.xy / d0.z; float px = max(length(dFdx(sl)), length(dFdy(sl))); if (!open(q)) discard; // only through the openings
        e.y = 1.55 + (e.y - 1.55) * 0.30; vec3 d = normalize(p - e); float day = uDay.w, h = d.y / -d.z, sx = d.x / -d.z;
        vec3 sky = mix(uDay.rgb * 1.25, uDay.rgb * vec3(0.62, 0.78, 1.0), smoothstep(-0.02, 0.45, h)); float cl = smoothstep(0.46, 0.72, N(vec2(sx * 0.32 + uTime * 0.0012, h * 0.9)) * 0.75 + N(vec2(sx * 0.9 - uTime * 0.002, h * 2.4)) * 0.3); sky = mix(sky, mix(uDay.rgb, vec3(1.0), 0.6) * (0.35 + 1.05 * day) + uSunC * 0.10, cl * (0.25 + 0.6 * day));
        float sd = sat(dot(d, uSunDir)); sky += uSunC * (0.10 * pow(sd, 6.0) + 0.5 * pow(sd, 60.0));
        if (day < 0.75) { vec2 s = vec2(sx, h) * 34.0, f = fract(s) - 0.5; float r = hash12(floor(s) + 8.0); sky += vec3(0.9, 0.95, 1.0) * (1.0 - day) * step(0.8, r) * spark(length(f - (r - 0.9) * 2.0), 0.15, px * 34.0) * (0.55 + 0.45 * sin(uTime * (1.0 + r) + r * 80.0)); vec2 m = vec2(sx + 0.10, h - 0.17); sky += (1.0 - day) * vec3(1.0, 0.93, 0.74) * (1.6 * smoothstep(0.050, 0.044, length(m)) * smoothstep(0.038, 0.050, length(m - vec2(0.022, 0.012))) + 0.10 * smoothstep(0.35, 0.0, length(m))); }
        vec3 c = sky, light = uDay.rgb * (0.25 + 0.75 * day) + uSunC * 0.35; vec3 grass = mix(vec3(0.20, 0.36, 0.09), vec3(0.75, 0.82, 0.92), uSnow);
        float z0 = e.z, x = e.x + sx * (z0 + 90.0), y = e.y + h * (z0 + 90.0), hill = 3.0 + 7.0 * N(vec2(x * 0.004, 0.3)) + 1.5 * N(vec2(x * 0.02, 0.7)); float hz = smoothstep(0.5, -0.5, y - hill); c = mix(c, mix(grass * vec3(0.7, 0.95, 1.2), uDay.rgb, 0.45) * light * 0.9, hz);
        x = e.x + sx * (z0 + 34.0); y = e.y + h * (z0 + 34.0); float tr = N(vec2(x * 0.045, 0.1)) * 7.0 + N(vec2(x * 0.17, 0.5)) * 2.6 - 1.6 + 0.5 * N(vec2(x * 0.6, y * 0.6)); float tz = smoothstep(0.25, -0.25, y - tr); c = mix(c, grass * vec3(0.55, 0.7, 0.75) * light * (0.65 + 0.7 * N(vec2(x, y) * 0.22)), tz);
        x = e.x + sx * (z0 + 13.0); y = e.y + h * (z0 + 13.0); float pk = abs(fract(x * 4.5) - 0.5), aa = 0.02 + fwidth(x) * 4.5, fence = max(smoothstep(0.30 + aa, 0.30 - aa, pk) * step(y, 1.0 + 0.10 * smoothstep(0.30, 0.0, pk)), max(step(abs(y - 0.82), 0.045), step(abs(y - 0.25), 0.045))) * step(-0.4, y); c = mix(c, vec3(0.85, 0.80, 0.70) * light, fence);
        if (h < -0.02) { float t = (e.y + 0.4) / -h; vec2 gp = vec2(e.x + sx * t, z0 - t); float gr = smoothstep(-13.4, -12.8, gp.y); vec3 gc = grass * (0.7 + 0.8 * N(gp * 0.19)) * light * 1.15; vec2 s = gp * 1.9, f = fract(s) - 0.5; float r = hash12(floor(s)); vec3 fl = 0.55 + 0.45 * cos(6.2831 * (r * 3.0 + vec3(0.0, 0.33, 0.67))); gc = mix(gc, fl * light, (1.0 - uSnow) * step(0.55, r) * smoothstep(0.24, 0.12, length(f))); c = mix(c, gc, gr); }
        float hx = e.x + sx * (z0 + 6.4), hy = e.y + h * (z0 + 6.4), cell = floor(hx / 1.3), cx = cell * 1.3 + 0.5 * hash12(vec2(cell, 4.0)) + 0.3;
        if (hash12(vec2(cell, 9.0)) > 0.35) for (int i = 0; i < 5; i++) { float fi = float(i); vec2 v = vec2(hx - cx - 0.05 * sin(hy * 2.0 + uTime * 0.7 + cx), hy - 0.35 - 0.30 * fi); float r = 0.15 - 0.018 * fi; vec3 pc = mix(vec3(0.86, 0.22, 0.30), vec3(0.95, 0.62, 0.70), hash12(vec2(cell, 2.0))); c = mix(c, vec3(0.16, 0.30, 0.08) * light, (1.0 - uSnow) * smoothstep(0.03, 0.015, abs(v.x)) * step(hy, 1.65)); c = mix(c, pc * light * (0.8 + 0.5 * smoothstep(r, 0.0, length(v))), (1.0 - uSnow) * smoothstep(r, r - 0.03, length(v))); }
        if (uSnow > 0.01) for (int i = 0; i < 3; i++) { float z = 7.0 + float(i) * 6.0; vec2 s = vec2(sx, h) * z + vec2(sin(uTime * 0.3 + float(i)) * 0.3, uTime * (0.55 + 0.1 * float(i))), f = fract(s) - 0.5; float r = hash12(floor(s) + float(i) * 7.0); c = mix(c, vec3(1.0) * (0.35 + 0.9 * day), uSnow * step(0.45, r) * smoothstep(0.10, 0.03, length(f - (vec2(r, fract(r * 7.0)) - 0.5) * 0.7))); }
        gl_FragColor = vec4(c * mix(1.0, 0.66, day), 1.0);
      }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 20;
  return m;
}
