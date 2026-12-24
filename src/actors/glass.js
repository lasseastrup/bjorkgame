// Lenses for glasses and goggles: they only add reflections, so the eyes behind them stay clear.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "../render/globals.js";
import { TAU } from "../core/math.js";

const m0 = new THREE.Matrix4(),
  m1 = new THREE.Matrix4();
const LENS_V = /* glsl */ `
  uniform mat4 uM; varying vec3 vL, vW, vN;
  void main(){ vL = position; vec4 w = uM * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(uM) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const LENS_F = /* glsl */ `
  uniform vec3 uZenith, uHorizon; uniform float uGrey, uShine; uniform vec4 uB[3]; uniform vec3 uBC[3]; varying vec3 vL, vW, vN;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n;
    vec3 r = reflect(-v, n); float fr = 0.05 + 0.75 * pow(1.0 - sat(dot(n, v)), 3.0);
    vec3 env = mix(uGroundCol, mix(uHorizon, uZenith, sat(r.y)), smoothstep(-0.1, 0.25, r.y));
    // Two slanted window bars that slide across the glass as the head turns.
    float s = vL.x * 0.75 + vL.y * 0.62 - dot(n, vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])) * 2.6 - 0.42;
    float bar = smoothstep(0.10, 0.06, abs(s)) + 0.7 * smoothstep(0.045, 0.02, abs(s - 0.21));
    float rim = smoothstep(0.80, 1.0, length(vL.xy));
    vec3 c = env * (fr + rim * 0.22) + (uSkyCol * 0.8 + uSunCol * 0.25) * bar * (0.16 + 0.5 * uShine);
    // Fireworks: a small one opens in the glass for every one in the sky.
    for (int i = 0; i < 3; i++) {
      float t = uTime - uB[i].z; if (t < 0.0 || t > 1.5) continue;
      vec2 d = vL.xy - uB[i].xy; float l = length(d), R = uB[i].w * (1.0 - exp(-3.6 * t)), a = atan(d.y, d.x) * 1.91 + uB[i].z;
      float ray = smoothstep(0.34, 0.0, abs(fract(a) - 0.5)) * smoothstep(R * 0.25, R, l) * smoothstep(R + 0.06, R, l);
      c += uBC[i] * (ray * 2.6 + 0.5 * exp(-l * l * 5.0) * exp(-6.0 * t)) * (1.0 - smoothstep(0.7, 1.5, t));
    }
    float g = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(g), uGrey);
    gl_FragColor = vec4(c, fr * 0.35 + rim * 0.10);
  }`;
const lensGeo = new THREE.SphereGeometry(1, 24, 8, 0, TAU, 0, 0.62).rotateX(Math.PI / 2).scale(1 / Math.sin(0.62), 1 / Math.sin(0.62), 1).translate(0, 0, -Math.cos(0.62));
/** Lenses for `data.meta.lens`: [x, y, z, radius, turn y, turn x, bulge] on one joint. */
export class Glass {
  constructor(puppet, joint, list, bulge = 0.35) {
    this.sky = { uB: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, -99, 0)) }, uBC: { value: [0, 1, 2].map(() => new THREE.Color()) } };
    this.items = list.map(([x, y, z, r, ry = 0, rx = 0, b = bulge]) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...G, uM: { value: new THREE.Matrix4() }, uGrey: puppet.u.uGrey, uShine: { value: 0 }, ...this.sky },
        defines: { ...DEFINES },
        vertexShader: GLSL_COMMON + LENS_V,
        fragmentShader: GLSL_COMMON + GLSL_LIGHT + LENS_F,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      });
      const mesh = new THREE.Mesh(lensGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 62;
      puppet.group.add(mesh);
      const o = puppet.j[joint].userData.bind;
      const local = new THREE.Matrix4()
        .makeTranslation(x - o.x, y - o.y, z - o.z)
        .multiply(m0.makeRotationFromEuler(new THREE.Euler((rx * Math.PI) / 180, (ry * Math.PI) / 180, 0, "YXZ")))
        .multiply(m1.makeScale(r, r, r * b));
      return { mesh, mat, local, joint: puppet.j[joint] };
    });
  }
  /** Something bursts in the sky in front of them. */
  burst(colour) {
    const { uB, uBC } = this.sky,
      i = (this.n = ((this.n ?? 0) + 1) % 3);
    uB.value[i].set((Math.random() - 0.5) * 0.9, 0.1 + Math.random() * 0.45, G.uTime.value, 0.4 + Math.random() * 0.25);
    uBC.value[i].set(colour);
  }
  remove() {
    for (const i of this.items) i.mesh.removeFromParent(), i.mat.dispose();
  }
  update(shine = 0) {
    for (const i of this.items) {
      i.mat.uniforms.uM.value.multiplyMatrices(i.joint.matrixWorld, i.local);
      i.mat.uniforms.uShine.value = shine;
    }
  }
}
