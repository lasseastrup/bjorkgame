// Water on the lens. Whoever shakes themselves in front of the camera makes it wet, and a dog who is really glad licks it.
// Costs nothing while the glass is dry: the pass is only there for the few seconds it is needed.
import * as THREE from "three";
import { G } from "./globals.js";

const LICKS = [[0.46, 0], [0.6, 0.52]]; // where the tongue comes up (0..1 across), and when
const DRY = 5.2; // seconds until the last drop is gone

export class Lens {
  constructor(vertexShader) {
    this.u = { t: { value: null }, uNoise: G.uNoise, uAspect: { value: 1 }, uWet: { value: new THREE.Vector3(99, 0, 0) }, uLick: { value: 99 }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader,
      depthTest: false,
      depthWrite: false,
      fragmentShader: /* glsl */ `
      uniform sampler2D t, uNoise; uniform float uAspect, uLick; uniform vec3 uWet; uniform vec4 uTint; varying vec2 vUv; // uWet: seconds since the splash, how much, seed
      vec3 h33(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      const vec3 L = normalize(vec3(-0.45, 0.75, 0.55));
      /** One layer of drops. xy: where to look instead, z: light to add, w: how much of a drop there is. */
      vec4 drops(vec2 uv, float n, float big, float seed, float run){
        vec2 p = uv * vec2(uAspect, 1.0) * n;
        float lane = h33(vec2(floor(p.x), seed)).x; // some lanes run down the glass, the heavy ones first
        p.y += run * smoothstep(0.35 + lane, 3.4 + lane, uWet.x) * (0.4 + 1.6 * lane) * step(0.35, lane);
        vec2 id = floor(p), f = fract(p) - 0.5; vec3 h = h33(id + seed * 17.0);
        float T = uWet.x - h.z * 0.20, life = 1.6 + 2.6 * h.y;
        float R = big * (0.10 + 0.21 * h.x * h.x * h.x) * smoothstep(0.0, 0.05, T) * (1.0 + 0.25 * exp(-9.0 * max(T, 0.0)) * sin(T * 50.0)) * (1.0 - smoothstep(life, life + 0.9, uWet.x));
        if (h.y > uWet.y || R < 0.012) return vec4(0.0);
        vec2 d = f - (h.xz - 0.5) * max(0.0, 1.0 - 2.9 * R); d.x *= 1.0 + 0.10 * sin(d.y * 5.0 / R + h.y * 6.3) + 0.22 * d.y / R; d.y *= 0.86; // no two alike, and all of them hang a little
        float r = length(d) / R;
        if (r >= 1.0) return vec4(0.0, 0.0, -0.16 * smoothstep(1.25, 1.0, length(d + vec2(-0.02, 0.05) * R) / R), 0.0); // a little shade below it
        float z = sqrt(1.0 - r * r); vec3 N = normalize(vec3(d / R, z + 0.25));
        float spec = pow(max(dot(N, L), 0.0), 60.0) * 0.9 + 0.22 * smoothstep(0.55, 1.0, r) * smoothstep(-0.2, 0.9, dot(normalize(d + 1e-4), vec2(0.4, -0.9)));
        return vec4(-d / n * vec2(1.0 / uAspect, 1.0) * (1.5 + 2.6 * r * r), spec - 0.14 * smoothstep(0.7, 1.0, r), smoothstep(1.0, 0.88, r));
      }
      // --- The tongue ---
      float tip(float T){ return -0.35 + 1.55 * smoothstep(0.0, 0.38, T) - 1.75 * smoothstep(0.40, 0.66, T); } // up from under the picture, and in again
      float mid(float c, float y){ return c + 0.05 * sin(y * 3.1 + c * 9.0); }
      void main(){
        vec2 uv = vUv; vec4 a = vec4(0.0);
        float light = 0.0, blur = 0.0, drop = 0.0;
        if (uWet.x < ${DRY.toFixed(1)}) {
          a = drops(uv, 5.0, 1.0, uWet.z, 0.9); if (a.w < 0.5) { vec4 b = drops(uv + 0.137, 10.0, 0.95, uWet.z + 3.0, 0.5); a = b.w > 0.0 ? b : a + b; } if (a.w < 0.5 && uTint.w < 0.5) { vec4 b = drops(uv + 0.531, 21.0, 0.8, uWet.z + 7.0, 0.0); a = b.w > 0.0 ? b : a + b; }
          uv += a.xy * a.w; light += a.z; drop = a.w;
        }
        vec3 lick = vec3(0.0); float tongue = 0.0;
        if (uLick < 6.0) {
          float w = 0.24 / uAspect * min(uAspect, 1.25);
          ${LICKS.map(([c, at]) => `{
            float T = uLick - ${at.toFixed(2)}, y = tip(T), m = mid(${c.toFixed(2)}, vUv.y), x = (vUv.x - m) / w, e = vUv.y - y;
            // What it leaves: warm wet glass, with the marks of a tongue in it
            float been = step(0.0, T) * smoothstep(1.0, 0.86, abs(x) + 0.08 * texture2D(uNoise, vec2(vUv.y * 0.7, ${c.toFixed(2)})).r) * smoothstep(0.02, -0.05, T < 0.38 ? e : -1.0) * (1.0 - smoothstep(1.7, 3.8, uLick));
            float streak = texture2D(uNoise, vec2(vUv.x * 2.3 + ${c.toFixed(2)}, vUv.y * 0.16 + uLick * 0.012)).r - 0.5, fine = texture2D(uNoise, vec2(vUv.x * 7.0, vUv.y * 0.5 + uLick * 0.02)).g - 0.5;
            uv += vec2(streak * 0.10 + fine * 0.05, 0.03 * streak - 0.012) * been; blur = max(blur, been); light += been * (0.05 + 0.30 * max(streak + fine * 0.6 - 0.12, 0.0));
            // The tongue itself, flat against the glass
            float round_ = e > -w * uAspect ? length(vec2(x, (e + w * uAspect) / (w * uAspect))) : abs(x);
            if (T > 0.0 && T < 0.66 && round_ < 1.0) {
              float groove = exp(-x * x * 90.0), edge = 1.0 - round_, bud = texture2D(uNoise, vec2(vUv.x * uAspect, vUv.y - y) * 5.0).a;
              vec3 c = mix(vec3(0.80, 0.27, 0.34), vec3(0.98, 0.56, 0.60), smoothstep(0.0, 0.55, edge));
              c *= 0.86 + 0.20 * bud - 0.20 * groove; c += vec3(1.0, 0.92, 0.90) * smoothstep(0.62, 0.80, texture2D(uNoise, vec2(x * 0.22 + 0.3, (vUv.y - y) * 0.8)).r) * 0.35 * smoothstep(0.1, 0.4, edge);
              c *= mix(0.62, 1.0, smoothstep(0.0, 0.16, edge));
              float k = smoothstep(0.0, 0.03, edge); lick = mix(lick, c, k); tongue = max(tongue, k);
            }
          }`).join("\n          ")}
        }
        vec3 c = texture2D(t, clamp(uv, 0.001, 0.999)).rgb;
        if (blur > 0.01) { vec3 s = c; for (int i = 1; i < 6; i++) { float k = float(i) * 0.011 * blur; s += texture2D(t, clamp(uv + vec2(0.25 * k, k), 0.001, 0.999)).rgb + texture2D(t, clamp(uv - vec2(0.25 * k, k), 0.001, 0.999)).rgb; } c = s / 11.0; }
        c = mix(c, uTint.rgb * (0.42 + 0.95 * dot(c, vec3(0.3, 0.55, 0.15))), drop * uTint.w); // jam is not as clear as water
        c += light * (0.45 + 0.55 * c);
        gl_FragColor = vec4(mix(c, lick, tongue), 1.0);
      }`,
    });
    this.target = null;
  }
  /** Drops all over the glass; amount 0..1. Water unless there is a colour. */
  splash(amount = 1, colour = null) {
    const c = new THREE.Color(colour ?? "#ffffff");
    this.u.uTint.value.set(c.r, c.g, c.b, colour ? 0.86 : 0);
    this.u.uWet.value.set(0, amount, Math.random() * 40);
  }
  /** Twice, from below. */
  lick() {
    this.u.uLick.value = 0;
  }
  get on() {
    return this.u.uWet.value.x < DRY || this.u.uLick.value < 6;
  }
  dry() {
    this.u.uWet.value.x = this.u.uLick.value = 99;
  }
  /** Where the picture has to go first while the lens is wet; null = straight to the screen. */
  step(dt, w, h) {
    if (!this.on) {
      this.target?.dispose();
      return (this.target = null);
    }
    this.u.uWet.value.x += dt;
    this.u.uLick.value += dt;
    if (this.target?.width !== w || this.target.height !== h) this.target?.dispose(), (this.target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }));
    this.u.uAspect.value = w / h;
    this.u.t.value = this.target.texture;
    return this.target;
  }
}
