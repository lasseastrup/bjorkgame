// HDR frame -> bloom -> light shafts -> the living drawing -> screen.
//
// Alpha in the HDR target means "always in colour": characters and magic write 1, the world
// writes 0. Whatever is not protected is drawn as pencil on paper unless the colour mask at
// that spot of the island says it has been painted. Birds and butterflies write -1: they are
// drawn too, but the steady picture (steady.js) has to know that they move by themselves.
import * as THREE from "three";
import { G, GLSL_COMMON } from "./globals.js";
import { makeHatch, HATCH_GLSL } from "./hatch.js";
import { Lens } from "./lens.js";
import { Steady } from "./steady.js";

const tri = new THREE.BufferGeometry();
tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
/** Noise of half a step, for the last pass before the screen: it hides the steps in a soft sky. */
const HALF_STEP = "(fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0";
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(fragment, uniforms, defines = {}) {
  const common = fragment.startsWith(GLSL_COMMON) ? GLSL_COMMON : ""; // both halves must agree about what `varying` means
  return new THREE.ShaderMaterial({ uniforms, defines, vertexShader: common + VS, fragmentShader: fragment, depthTest: false, depthWrite: false });
}

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.quad = new THREE.Mesh(tri, null);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.cam = cam;
    this.samples = 4;
    this.shafts = true;
    this.fxaa = false;
    this.lens = new Lens(VS);
    this.steady = new Steady(pass);
    this.bloomLevels = 5;
    this.exposure = 1;
    this.dim = 1; // what a scene wants on top of that: right in front of a bright window the lens is closed a little …
    this.haze = 1; // … and there is less of a glow around everything

    this.down = pass(
      /* glsl */ `
      uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
      vec3 s(vec2 o){ return texture2D(t, vUv + o * px).rgb; }
      vec3 soft(vec3 c){ float l = max(c.r, max(c.g, c.b)); float k = max(0.0, l - 1.05); return min(c * (k / (l + 1e-4)) , vec3(12.0)); }
      void main(){
        vec3 a = s(vec2(-1.0,-1.0)), b = s(vec2(1.0,-1.0)), c = s(vec2(-1.0,1.0)), d = s(vec2(1.0,1.0)), e = s(vec2(0.0));
        vec3 o;
        if (first > 0.5) {
          a = soft(a); b = soft(b); c = soft(c); d = soft(d); e = soft(e);
          float wa = 1.0/(1.0+a.g), wb = 1.0/(1.0+b.g), wc = 1.0/(1.0+c.g), wd = 1.0/(1.0+d.g), we = 2.0/(1.0+e.g);
          o = (a*wa + b*wb + c*wc + d*wd + e*we) / (wa+wb+wc+wd+we);
        } else o = (a + b + c + d) * 0.17 + e * 0.32;
        gl_FragColor = vec4(o, 1.0);
      }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } },
    );
    this.up = pass(
      /* glsl */ `
      uniform sampler2D t, base; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){
        vec3 o = texture2D(t, vUv).rgb * 4.0;
        o += (texture2D(t, vUv + vec2(px.x,0.0)).rgb + texture2D(t, vUv - vec2(px.x,0.0)).rgb + texture2D(t, vUv + vec2(0.0,px.y)).rgb + texture2D(t, vUv - vec2(0.0,px.y)).rgb) * 2.0;
        o += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x,-px.y)).rgb + texture2D(t, vUv + vec2(-px.x,px.y)).rgb;
        gl_FragColor = vec4(texture2D(base, vUv).rgb + o / 16.0 * k, 1.0);
      }`,
      { t: { value: null }, base: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } },
    );
    this.shaft = pass(
      /* glsl */ `
      uniform sampler2D tDepth, tCol; uniform vec2 sun; uniform float power; varying vec2 vUv;
      float hash(vec2 p){ return fract(52.98 * fract(dot(p, vec2(0.0671, 0.00584)))); }
      void main(){
        vec2 d = (sun - vUv) / 18.0; vec2 p = vUv + d * hash(gl_FragCoord.xy); float s = 0.0, w = 1.0, t = 0.0;
        for (int i = 0; i < 18; i++) {
          vec2 q = clamp(p, 0.001, 0.999);
          float sky = step(0.99999, texture2D(tDepth, q).r);
          vec3 c = min(texture2D(tCol, q).rgb, vec3(1.6));
          s += sky * dot(c, vec3(0.33)) * w; t += w; w *= 0.93; p += d;
        }
        float r = 1.0 - smoothstep(0.0, 0.95, length((sun - vUv) * vec2(1.4, 1.0)));
        gl_FragColor = vec4(vec3(s / t * r * power), 1.0);
      }`,
      { tDepth: { value: null }, tCol: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, power: { value: 1 } },
    );

    // Finger paint for the title screen: strokes are stamped into a small ping-pong buffer.
    const pt = () => new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: false });
    this.paint = [pt(), pt()];
    this.paintOn = false;
    this.paintPass = pass(
      /* glsl */ `
      uniform sampler2D t, uNoise; uniform vec4 a; uniform vec2 b; uniform float aspect, fade; varying vec2 vUv;
      void main(){
        float v = texture2D(t, vUv).r * fade;
        vec2 p = vUv * vec2(aspect, 1.0), s = a.xy * vec2(aspect, 1.0), e = b * vec2(aspect, 1.0);
        vec2 d = e - s; float h = clamp(dot(p - s, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
        float n = texture2D(uNoise, vUv * 3.0).r - 0.5;
        float r = length(p - s - d * h) + n * 0.07;
        v = max(v, a.w * smoothstep(a.z, a.z * 0.55, r) * 1.25);
        gl_FragColor = vec4(v, 0.0, 0.0, 1.0);
      }`,
      { t: { value: null }, uNoise: G.uNoise, a: { value: new THREE.Vector4() }, b: { value: new THREE.Vector2() }, aspect: { value: 1 }, fade: { value: 1 } },
    );
    this.strokes = [];

    this.u = {
      ...G,
      tCol: { value: null },
      tDepth: { value: null },
      tBloom: { value: null },
      tShaft: { value: null },
      tPaint: { value: null },
      uInv: { value: new THREE.Matrix4() },
      uCam: { value: new THREE.Vector3() },
      uPx: { value: new THREE.Vector2() },
      uStep: { value: 1 / 255 }, // the smallest difference that the target can hold
      uExposure: { value: 1 },
      uBloom: { value: 0.34 },
      uHaze: { value: 1 },
      uDeep: { value: 0 }, // how much more contrast than the tone curve gives
      uShaftCol: { value: new THREE.Color() },
      uVignette: { value: 0.28 },
      uSat: { value: 1.12 },
      uAllColour: { value: 0 }, // 1 = effect off (cellar, pure colour scenes)
      uDraw: { value: 0 }, // 1 = everything is a drawing, protected things too
      uFade: { value: 0 },
      uFadeCol: { value: new THREE.Color("#f4efe2") },
      uIris: { value: new THREE.Vector4(0.5, 0.5, 2, 0) }, // centre, radius, on
      tHatch: { value: makeHatch() },
      uPencil: { value: new THREE.Vector2(800, 7) },
      uAspect: { value: 1 },
      uDof: { value: new THREE.Vector4(0, 0, 0, 0) }, // focus distance, range, amount
      uSkyMask: { value: 0 },
      uWarm: { value: 0 },
      uFlash: { value: 0 },
      uInk: { value: 1 }, // how hard the pencil is pressed
      uLids: { value: new THREE.Vector4() }, // tired eyes: how far shut, how soft the picture gets, stars on the lids (src/game/lids.js)
    };
    this.composite = pass(
      GLSL_COMMON +
        HATCH_GLSL +
        /* glsl */ `
      uniform sampler2D tCol, tDepth, tBloom, tShaft, tPaint; uniform mat4 uInv; uniform vec3 uCam, uShaftCol, uFadeCol; uniform vec2 uPx; uniform float uStep;
      uniform float uExposure, uBloom, uHaze, uVignette, uSat, uDeep, uAllColour, uDraw, uFade, uAspect, uSkyMask, uWarm, uFlash, uInk;
      uniform vec4 uIris, uDof, uStill, uAlive[14], uLids; uniform float uClouded, uStillEdge;
      varying vec2 vUv;
      float lum(vec3 c){ return dot(c, vec3(0.30, 0.59, 0.11)); }
      // Filmic curve that keeps greens and skin saturated.
      vec3 tone(vec3 x){ x = max(x, 0.0) * 0.92; vec3 a = x * (2.51 * x + 0.03), b = x * (2.43 * x + 0.59) + 0.14; return min(a / b, 1.0); }
      vec3 grade(vec3 c){
        float l = lum(c);
        c = mix(vec3(l), c, uSat);
        c = mix(c, c * vec3(1.03, 1.0, 0.95) , 0.6);
        c += (vec3(0.012, 0.016, 0.045)) * (1.0 - smoothstep(0.0, 0.45, l));
        return c;
      }
      vec3 worldAt(vec2 uv, float z){ vec4 p = uInv * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      float lineDepth(vec2 uv){ float z = texture2D(tDepth, uv).r; vec3 w = worldAt(uv, z); return length(w - uCam); }
      vec3 sketch(vec2 uv, vec3 ldr, vec3 wp, float dist, float sky, vec3 bigCol){
        vec2 fc = gl_FragCoord.xy;
        float grain = texture2D(uNoise, fc / 256.0 * 0.9).a * 0.6 + texture2D(uNoise, fc / 256.0 * 2.3).b * 0.4;
        vec3 paper = vec3(0.965, 0.945, 0.90) * (0.955 + 0.075 * grain);
        // In the night the same drawing is made with chalk on midnight-blue paper: strokes are light, not shade
        float nt = smoothstep(0.55, 0.92, uNight);
        paper = mix(paper, vec3(0.0105, 0.0145, 0.062) * (0.72 + 0.62 * grain), nt);
        float L = lum(ldr), Lb = lum(bigCol);
        float tn = smoothstep(0.05, 0.78, mix(L, Lb, 0.35));
        // Outline: jumps in distance and in brightness.
        vec2 w = uPx * 1.25;
        float dl = lineDepth(uv - vec2(w.x, 0.0)), dr = lineDepth(uv + vec2(w.x, 0.0)), du = lineDepth(uv + vec2(0.0, w.y)), dd = lineDepth(uv - vec2(0.0, w.y));
        float e = (abs(dl + dr - 2.0 * dist) + abs(du + dd - 2.0 * dist)) / max(dist, 0.5);
        float far = smoothstep(260.0, 30.0, dist);
        float edge = smoothstep(0.02, 0.09, e) * (0.45 + 0.55 * far);
        float gx = lum(texture2D(tCol, uv + vec2(w.x, 0.0)).rgb) - lum(texture2D(tCol, uv - vec2(w.x, 0.0)).rgb);
        float gy = lum(texture2D(tCol, uv + vec2(0.0, w.y)).rgb) - lum(texture2D(tCol, uv - vec2(0.0, w.y)).rgb);
        float le = smoothstep(0.10, 0.55, (abs(gx) + abs(gy)) / (0.18 + Lb)) * (1.0 - sky) * mix(0.35, 0.8, far);
        // Hatching: one direction for shade, a second one across it where it is really dark
        vec3 V = (wp - uCam) / dist; vec2 v2 = normalize(V.xz + 1e-5), q = vec2(wp.x + wp.y * 0.35, wp.z - wp.y * 0.8);
        vec2 huv = worldUV(wp.xz); float inside = step(max(abs(huv.x - 0.5), abs(huv.y - 0.5)), 0.499);
        float hgt = mix(-9.0, texture2D(uHeightTex, clamp(huv, 0.002, 0.998)).r, inside);
        float ground = 1.0 - smoothstep(0.12, 0.5, abs(wp.y - max(hgt, 0.0)));
        // The sea is drawn as sea: long quiet lines across the view, not as a surface with shade on it
        float sea = (1.0 - sky) * smoothstep(0.02, 0.35, wp.y - hgt) * smoothstep(0.5, 0.25, abs(wp.y));
        float f = uPencil.x / (dist * uPencil.y), a1 = 0.72, a2 = 0.12;
        float s1 = tones(hatch(q, a1, f * squeeze(v2, V.y, a1, ground), 0.0), mix(1.0 - smoothstep(0.16, 0.80, tn), smoothstep(0.0, 0.20, tn) * 0.72, nt));
        float s2 = tones(hatch(q, a2, f * squeeze(v2, V.y, a2, ground), 0.41), mix(1.0 - smoothstep(0.02, 0.36, tn), smoothstep(0.10, 0.45, tn) * 0.8, nt));
        float shade = 0.0;
        shade += smoothstep(0.10, 0.80, s1 * (0.62 + 0.75 * grain)) * 0.60;
        shade += smoothstep(0.10, 0.80, s2 * (0.62 + 0.75 * grain)) * 0.42 * (1.0 - shade * 0.5);
        shade += (1.0 - tn) * 0.17 * (1.0 - nt * 0.75);
        if (sea > 0.01) {
          vec2 drift = q + uWind.xy * uTime * 0.25; float patches = texture2D(uNoise, drift * 0.011).r * 0.65 + texture2D(uNoise, drift * 0.037 + 0.3).r * 0.35;
          float w = 0.0, sum = 0.0, want = mix(0.16, 0.78, smoothstep(0.36, 0.64, patches));
          for (int i = 0; i < 3; i++) {
            float a = float(i) * 1.0472, k = smoothstep(0.80, 0.94, abs(dot(vec2(cos(a), -sin(a)), v2)));
            if (k > 0.01) { w += k * tones(hatch(drift, a, f * 0.72 * max(abs(V.y), 0.012), 0.2), want); sum += k; }
          }
          shade = mix(shade, smoothstep(0.12, 0.85, w / max(sum, 0.01) * (0.7 + 0.6 * grain)) * 0.52 * smoothstep(520.0, 60.0, dist), sea);
          le *= 1.0 - sea * smoothstep(9.0, 30.0, dist);
        }
        shade *= mix(0.55, 1.0, far) * (1.0 - sky);
        shade += sky * mix(1.0 - smoothstep(0.25, 0.95, tn), 0.35 + smoothstep(0.0, 0.4, tn), nt) * 0.22;
        if (uClouded > 0.01) shade += sky * uClouded * (1.0 - nt) * smoothstep(0.86, 0.40, tn) * (0.27 + 0.13 * grain) * (0.25 + 0.75 * smoothstep(0.0, 0.30, V.y)); // rain clouds, rubbed in with the side of the pencil
        float ink = max(max(edge * 0.82, le * 0.55), shade);
        ink *= (0.80 + 0.35 * grain) * uInk;
        vec3 graphite = mix(vec3(0.20, 0.20, 0.235), vec3(0.50, 0.56, 0.86), nt);
        vec3 c = mix(paper, graphite, clamp(ink, 0.0, 0.92));
        // A breath of the lost colour, like a rubbed-out crayon.
        return c * mix(vec3(1.0), 0.72 + 0.56 * ldr / max(L, 0.12), 0.10);
      }
      vec3 fetch(vec2 uv){
        vec3 c = texture2D(tCol, uv).rgb;
        return c;
      }
      void main(){
        vec2 uv = vUv;
        vec4 hdr = texture2D(tCol, uv);
        float z = texture2D(tDepth, uv).r;
        vec3 wp = worldAt(uv, z);
        float dist = length(wp - uCam), sky = step(0.99999, z);
        vec3 col = hdr.rgb;
        if (uDof.z > 0.01) {
          float coc = clamp((abs(dist - uDof.x) - uDof.y) / (uDof.y * 2.0 + dist * 0.35), 0.0, 1.0) * uDof.z;
          if (coc > 0.02) {
            vec3 s = col; float tw = 1.0;
            for (int i = 0; i < 22; i++) {
              float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 22.0) * coc * 15.0;
              vec2 q = uv + vec2(cos(a), sin(a)) * r * uPx * (uPx.y > 0.0014 ? 0.6 : 1.0);
              float dq = lineDepth(q); float cq = clamp((abs(dq - uDof.x) - uDof.y) / (uDof.y * 2.0 + dq * 0.35), 0.0, 1.0);
              float w2 = dq < dist - 0.5 ? cq : 1.0; w2 = max(w2, 0.02);
              s += min(texture2D(tCol, q).rgb, vec3(6.0)) * w2; tw += w2;
            }
            col = s / tw;
          }
        }
        if (uLids.y > 0.01) { // whoever is tired sees everything softly, and a little of it twice
          vec3 s = min(col, vec3(6.0)); vec2 two = vec2(0.010 * sin(uTime * 0.7), 0.004) * uLids.y;
          for (int i = 0; i < 12; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 12.0) * uLids.y * 0.014; s += min(texture2D(tCol, uv + two * float(i % 2 * 2 - 1) + vec2(cos(a) / uAspect, sin(a)) * r).rgb, vec3(6.0)); }
          col = mix(col, s / 13.0, smoothstep(0.0, 0.25, uLids.y));
        }
        vec3 bloom = texture2D(tBloom, uv).rgb;
        vec3 shaft = vec3(0.0);
        if (uShaftCol.r > 0.0) { // four looks, or the grain they were made with would lie on the screen like dust
          vec4 q = vec4(uPx, -uPx) * 4.0; shaft = 0.25 * (texture2D(tShaft, uv + q.xy).rgb + texture2D(tShaft, uv + q.zw).rgb + texture2D(tShaft, uv + q.xw).rgb + texture2D(tShaft, uv + q.zy).rgb);
          shaft *= uShaftCol * mix(0.10, 1.0, smoothstep(5.0, 48.0, dist)); // light gathers in deep air, not in front of a face
        }
        float protectedA = sat(hdr.a) * (1.0 - uDraw);

        // How much colour belongs here?
        float m = 1.0;
        float edgeGlow = 0.0;
        if (uAllColour < 0.999) {
          vec2 xz = wp.xz;
          float nn = texture2D(uNoise, xz * 0.045).r;
          float r;
          if (sky > 0.5) {
            vec3 d = normalize(wp - uCam);
            float n2 = texture2D(uNoise, d.xz / (abs(d.y) + 0.35) * 0.22).r;
            // The sky above a painted land is painted too; many looks around keep its edge soft
            float a0 = atan(d.z, d.x) + (n2 - 0.5) * 0.5; r = 0.0;
            for (int i = 0; i < 12; i++) { float a = a0 + (float(i) - 5.5) * 0.075; r += restoreAt(clamp(uCam.xz + vec2(cos(a), sin(a)) * (45.0 + 38.0 * mod(float(i), 3.0)), -254.0, 254.0)); }
            r /= 12.0;
            r = max(r * smoothstep(0.75, 0.15, d.y + (n2 - 0.5) * 0.4), uSkyMask);
            r = smoothstep(0.25, 0.75, r + (n2 - 0.5) * 0.5);
            m = r;
          } else {
            r = restoreAt(xz);
            float open = smoothstep(262.0, 310.0, length(xz) + 90.0 * (texture2D(uNoise, xz * 0.0021).r - 0.5)); // the open sea goes with the sky,
            r = mix(r, uSkyMask, open);
            if (wp.y < 1.6) {
              float deepSea = smoothstep(2.2, 5.0, -texture2D(uHeightTex, worldUV(clamp(xz, -254.0, 254.0))).r); // also off a coast that is still a drawing
              r = max(r, uSkyMask * deepSea); open = max(open, deepSea);
            }
            float ragged = (nn - 0.5) * 0.55;
            if (open > 0.0) {
              // Half a sea is painted with a broad brush: long strokes of watercolour that never repeat
              vec2 b = mat2(0.92, 0.39, -0.39, 0.92) * xz;
              float wash = texture2D(uNoise, b * vec2(0.0023, 0.0081)).r * 0.6 + texture2D(uNoise, b * vec2(0.0067, 0.0229) + 0.37).r * 0.4;
              ragged = mix(ragged, (wash - 0.5) * 1.5 + (nn - 0.5) * 0.16, open);
            }
            m = smoothstep(0.36, 0.60, r + ragged * (1.0 - abs(r * 2.0 - 1.0)));
            float pd = distance(wp, uPlayer.xyz);
            float cr = uPlayer.w, c = cr * (0.93 + 0.05 * sin(uTime * 1.7)) + (nn - 0.5) * cr * 0.75;
            float circle = smoothstep(c, c * 0.80, pd) * step(0.01, cr);
            edgeGlow = circle * (1.0 - m) * smoothstep(c * 0.72, c * 0.95, pd);
            m = max(m, circle);
          }
          if (uWave.w > 0.001 && sky < 0.5) {
            float wd = distance(xz, uWave.xy) + 5.0 * (nn - 0.5) * 2.0 - uWave.z;
            edgeGlow += uWave.w * smoothstep(6.0, 0.0, abs(wd)) * 1.6;
          }
          float pnt = texture2D(tPaint, uv).r;
          m = max(m, smoothstep(0.25, 0.7, pnt));
          m = max(m, protectedA);
          edgeGlow *= 1.0 - protectedA; // the shine lies on the paper, never on somebody's face
          m = max(m, uAllColour);
          m = mix(m, 0.0, uDraw * (1.0 - smoothstep(0.25, 0.7, pnt)));
        }
        // White paper does not glow, so there is less veil where the world is still a drawing
        float air = max(uAllColour, sky > 0.5 ? m : max(restoreAt(wp.xz), 0.0));
        vec3 lit = (col + (bloom * uBloom * mix(0.3, 1.0, air) + shaft) * uHaze) * uExposure;
        vec3 ldr = grade(tone(lit));
        // Daylight has depth: full colours, and shade one can feel (see Mood).
        vec3 deep = pow(max(ldr, 0.0), vec3(1.0 + uDeep));
        vec3 o = deep;
        if (m < 0.995) {
          vec3 sk = sketch(uv, ldr, wp, dist, sky, tone(bloom * 0.6 + col * 0.4));
          // Watercolour: pigment gathers where wet paint meets dry paper.
          float rim = smoothstep(0.02, 0.35, m) * (1.0 - smoothstep(0.35, 0.98, m));
          vec3 wet = deep * (1.0 - 0.28 * rim);
          o = mix(sk, wet, smoothstep(0.0, 0.85, m));
          o += uFogSunColP() * edgeGlow * 0.22 * (1.0 - m * 0.4);
        } else o += uFogSunColP() * edgeGlow * 0.18;
        vec2 q = uv - 0.5; q.x *= mix(1.0, uAspect, 0.35);
        float vig = 1.0 - uVignette * smoothstep(0.28, 0.95, length(q));
        o *= vig;
        o = mix(o, o * vec3(1.08, 0.98, 0.86), uWarm);
        if (uStill.w > 0.003) { // Time stands still: the world lies in amber, and only round the child it looks as it always does
          float far = sky > 0.5 ? 200.0 + 220.0 * max((wp.y - uCam.y) / dist, 0.0) : min(distance(wp.xz, uStill.xy), 200.0);
          float wob = (texture2D(uNoise, (sky > 0.5 ? wp.xz / dist * 40.0 : wp.xz) * 0.031).r - 0.5) * (1.0 + 0.10 * far);
          float k = smoothstep(uStill.z, uStill.z * 0.94 - 1.2, far + wob) * uStill.w, l = lum(o);
          float mine = smoothstep(2.3, 0.9, distance(wp, uPlayer.xyz));
          if (protectedA > 0.01 && k > 0.01) for (int i = 0; i < 14; i++) { // whoever can move keeps the colours, but not the sand they stand on
            vec4 a = uAlive[i]; if (a.w <= 0.0) break;
            mine = max(mine, protectedA * smoothstep(a.w, a.w * 0.82, length((wp - a.xyz) * vec3(1.0, 0.6, 1.0))));
          }
          vec3 amber = mix(vec3(l), o, 0.36) * vec3(1.34, 1.02, 0.56) + vec3(0.040, 0.018, 0.0) * (1.0 - l);
          o = mix(o, amber, k * 0.86 * (1.0 - mine));
          float rim = exp(-abs(far + wob - uStill.z) / (0.45 + 0.035 * uStill.z)) * uStillEdge;
          o += vec3(1.0, 0.72, 0.28) * rim * 0.85;
        }
        o += uFlash;
        if (uLids.x > 0.001) { // two lids with lashes sink over the picture, and on the inside of them it is night
          float x = uv.x * 2.0 - 1.0, y = uv.y - 0.5, k = 1.0 - uLids.x, shut = -0.10 + 0.075 * x * x, soft = 0.010 + 0.030 * k;
          float up = mix(shut - 0.02, 1.00 - 0.44 * x * x, k), low = mix(shut + 0.02, -0.92 + 0.38 * x * x, k);
          float lid = max(smoothstep(up - soft, up + soft, y), smoothstep(low + soft, low - soft, y)), lash = 0.0, n = uAspect > 1.0 ? 10.0 : 5.5;
          for (int i = 0; i < 2; i++) { // the lower ones are short, and there are fewer of them
            float d = i == 0 ? up - y : y - low, u = x * (i == 0 ? n : n * 0.7), id = floor(u), L = (i == 0 ? 0.125 : 0.055) * (0.70 + 0.6 * hash12(vec2(id, 3.0 + float(i)))) * (1.0 - 0.40 * x * x), t = clamp(d / L, 0.0, 1.0);
            float f = abs(fract(u) - 0.5 + 0.10 * (hash12(vec2(id, 9.0)) - 0.5) - 0.34 * (x + 0.25 * sin(id * 2.4)) * t * t), wd = 0.085 * pow(1.0 - t, 0.7); lash = max(lash, smoothstep(wd + 0.045, wd - 0.02, f) * smoothstep(-0.02, 0.0, d) * smoothstep(1.0, 0.82, t));
            lash = max(lash, 0.85 * smoothstep(0.016, 0.0, d - 0.004 * hash12(vec2(floor(u * 6.0), 1.0))) * step(0.0, d));
          }
          float deep = y > shut ? y - up : low - y, grain = texture2D(uNoise, uv * vec2(uAspect, 1.0) * 0.8).r; vec2 q = uv * vec2(uAspect, 1.0) * 13.0, c = floor(q); float h = hash12(c + 7.0), r = length(fract(q) - 0.3 - 0.4 * vec2(h, hash12(c + 19.0)));
          vec3 night = mix(vec3(0.080, 0.070, 0.27), vec3(0.014, 0.018, 0.095), smoothstep(-0.02, 0.26, deep + 0.10 * (grain - 0.5))) * (0.85 + 0.3 * grain);
          night += uLids.z * vec3(1.0, 0.86, 0.55) * smoothstep(0.075, 0.02, r) * step(0.62, h) * (0.55 + 0.45 * sin(uTime * (1.5 + 2.0 * h) + h * 40.0)) * smoothstep(0.02, 0.12, deep);
          o = mix(o, vec3(0.010, 0.010, 0.045), 0.92 * lash * (1.0 - lid) * smoothstep(0.0, 0.12, uLids.x)); o = mix(o, night, lid);
        }
        if (uIris.w > 0.5) {
          vec2 d2 = (uv - uIris.xy) * vec2(uAspect, 1.0); float a = atan(d2.y, d2.x);
          float wob = texture2D(uNoise, vec2(a * 0.32, uIris.z * 0.3)).r - 0.5;
          float k = smoothstep(uIris.z, uIris.z - 0.012, length(d2) + wob * 0.12 * min(1.0, uIris.z * 3.0));
          o = mix(uFadeCol, o, k);
        }
        o = mix(o, uFadeCol, uFade);
        // Encoded here and not by three.js, which leaves it out when the picture takes the way round by the smoothing pass
        o = clamp(o, 0.0, 1.0);
        o = mix(o * 12.92, 1.055 * pow(o, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, o));
        // Half a step of noise hides the steps in a soft sky. It comes last: any earlier and the dark would sparkle with it
        gl_FragColor = vec4(o + (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * uStep, 1.0);
      }`.replaceAll("uFogSunColP()", "vec3(1.0, 0.86, 0.55)"),
      this.u,
    );
    this.fx = pass(
      /* glsl */ `
      uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      float l(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
      void main(){
        vec3 m = texture2D(t, vUv).rgb;
        float a = l(texture2D(t, vUv + vec2(-1.0,-1.0)*px).rgb), b = l(texture2D(t, vUv + vec2(1.0,-1.0)*px).rgb), c = l(texture2D(t, vUv + vec2(-1.0,1.0)*px).rgb), d = l(texture2D(t, vUv + vec2(1.0,1.0)*px).rgb), e = l(m);
        float mn = min(e, min(min(a,b),min(c,d))), mx = max(e, max(max(a,b),max(c,d)));
        vec2 dir = vec2(-((a+b)-(c+d)), (a+c)-(b+d));
        float r = max((a+b+c+d)*0.03125, 0.0078);
        dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -8.0, 8.0) * px;
        vec3 A = 0.5*(texture2D(t, vUv + dir*(1.0/3.0-0.5)).rgb + texture2D(t, vUv + dir*(2.0/3.0-0.5)).rgb);
        vec3 B = A*0.5 + 0.25*(texture2D(t, vUv - dir*0.5).rgb + texture2D(t, vUv + dir*0.5).rgb);
        float lb = l(B); gl_FragColor = vec4(((lb < mn || lb > mx) ? A : B) + ${HALF_STEP}, 1.0);
      }`,
      { t: { value: null }, px: { value: new THREE.Vector2() } },
    );
    this.show = pass(`uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb + ${HALF_STEP}, 1.0); }`, { t: { value: null } });
  }

  setSize(w, h) {
    this.w = w;
    this.h = h;
    for (const t of ["hdr", "shaftT"]) this[t]?.dispose();
    this.mips?.forEach((m) => m.forEach((t) => t.dispose()));
    this.hdr?.depthTexture?.dispose();
    this.hdr = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: this.samples,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const rt = (a, b) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false });
    this.mips = [];
    for (let i = 0; i < this.bloomLevels; i++) {
      const s = 2 ** (i + 1);
      this.mips.push([rt(w / s, h / s), rt(w / s, h / s)]);
    }
    this.shaftT = rt(w / 4, h / 4);
    this.steady.setSize(w, h);
    this.u.uPx.value.set(1 / w, 1 / h);
    this.u.uAspect.value = w / h;
  }
  /** Every pass and where it is drawn to, for warm.js. */
  passes() {
    return [[this.down, this.mips[0][0]], [this.up, this.mips[0][0]], [this.shaft, this.shaftT], [this.paintPass, this.paint[0]], [this.composite, null], [this.composite, this.steady.now], [this.steady.mat, this.steady.now], [this.fxaa ? this.fx : this.show, null], [this.lens.mat, null]];
  }
  blit(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, cam);
  }
  /** Paint a line on the title screen. Coordinates in 0..1, y up. */
  stroke(x0, y0, x1, y1, size = 0.12) {
    if (this.strokes.length < 12) this.strokes.push([x0, y0, x1, y1, size]);
  }
  stepPaint(dt) {
    if (!this.paintOn) {
      this.u.tPaint.value = this.blank ||= (() => {
        const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
        t.needsUpdate = true;
        return t;
      })();
      return;
    }
    const u = this.paintPass.uniforms;
    u.aspect.value = this.u.uAspect.value;
    const list = this.strokes.length ? this.strokes.splice(0) : [[-9, -9, -9, -9, 0.01]];
    list.forEach((s, i) => {
      u.t.value = this.paint[0].texture;
      u.a.value.set(s[0], s[1], s[4], 1);
      u.b.value.set(s[2], s[3]);
      u.fade.value = i === 0 ? Math.exp(-dt * this.paintFade) : 1;
      this.blit(this.paintPass, this.paint[1]);
      this.paint.reverse();
    });
    this.u.tPaint.value = this.paint[0].texture;
  }
  paintFade = 0.1;
  clearPaint() {
    for (const p of this.paint) {
      this.r.setRenderTarget(p);
      this.r.setClearColor(0, 1);
      this.r.clear();
    }
    this.strokes.length = 0;
  }

  render(scene, camera, dt) {
    const r = this.r,
      u = this.u;
    this.stepPaint(dt);
    r.setRenderTarget(this.hdr);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, camera);

    // Bloom pyramid
    let src = this.hdr.texture,
      sw = this.w,
      sh = this.h;
    this.mips.forEach((m, i) => {
      this.down.uniforms.t.value = src;
      this.down.uniforms.px.value.set(1 / sw, 1 / sh);
      this.down.uniforms.first.value = i === 0 ? 1 : 0;
      this.blit(this.down, m[0]);
      src = m[0].texture;
      sw = m[0].width;
      sh = m[0].height;
    });
    let acc = this.mips.at(-1)[0];
    for (let i = this.mips.length - 2; i >= 0; i--) {
      const m = this.mips[i];
      this.up.uniforms.t.value = acc.texture;
      this.up.uniforms.base.value = m[0].texture;
      this.up.uniforms.px.value.set(1 / acc.width, 1 / acc.height);
      this.up.uniforms.k.value = 0.9;
      this.blit(this.up, m[1]);
      acc = m[1];
    }
    // Shafts of light when looking towards the sun
    const s = (this._s ||= new THREE.Vector3());
    const d = (this._d ||= new THREE.Vector3());
    camera.getWorldDirection(d);
    const facing = d.dot(G.uSunDir.value);
    s.copy(camera.position).addScaledVector(G.uSunDir.value, 500).project(camera);
    const on = this.shafts && facing > 0.05 && u.uAllColour.value < 0.5;
    if (on) {
      this.shaft.uniforms.tDepth.value = this.hdr.depthTexture;
      this.shaft.uniforms.tCol.value = this.hdr.texture;
      this.shaft.uniforms.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5);
      this.shaft.uniforms.power.value = Math.min(1, facing * 1.6);
      this.blit(this.shaft, this.shaftT);
    } else {
      r.setRenderTarget(this.shaftT);
      r.clear();
    }
    u.uShaftCol.value.copy(G.uFogSunCol.value).multiplyScalar(on ? 0.34 : 0);
    u.tCol.value = this.hdr.texture;
    u.tDepth.value = this.hdr.depthTexture;
    u.tBloom.value = acc.texture;
    u.tShaft.value = this.shaftT.texture;
    u.uInv.value.copy(camera.projectionMatrixInverse).premultiply(camera.matrixWorld);
    u.uCam.value.copy(camera.position);
    u.uPencil.value.set(this.h * camera.projectionMatrix.elements[5] * 0.5, Math.max(4.6, (this.h / 720) * 6.4));
    u.uExposure.value = this.exposure * this.dim;
    u.uHaze.value = this.haze;
    const wet = this.lens.step(dt, this.w, this.h);
    const moving = this.steady.look(camera, dt);
    u.uStep.value = moving || this.fxaa ? 1 / 1023 : 1 / 255;
    if (moving || this.fxaa) {
      let now = this.steady.now;
      this.blit(this.composite, now);
      if (moving) now = this.steady.run(this, dt);
      const last = this.fxaa ? this.fx : this.show;
      last.uniforms.t.value = now.texture;
      last.uniforms.px?.value.set(1 / this.w, 1 / this.h);
      this.blit(last, wet);
    } else this.blit(this.composite, wet);
    if (wet) this.blit(this.lens.mat, null);
  }
}
