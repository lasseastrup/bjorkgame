// Holds the picture steady while the camera moves.
//
// A stalk, a pencil line or a window far away that is thinner than a pixel is there in one picture and gone in the
// next: it glitters. So every picture is compared with the one before, moved to where the camera is now, and
// whatever flashes up for a single frame is held back. While the camera stands still nothing is done at all: a
// picture that one looks at is exactly as sharp as it was drawn. Neither is anything done to those who are always in
// colour (alpha 1), nor to birds and butterflies (alpha -1): they move by themselves, a small one would fade away, and
// faces must never leave a trail.
import * as THREE from "three";
import { G, HILL_R } from "./globals.js";

const REST = 14; // how fast the picture finds its rest when the camera stops, per second

export class Steady {
  constructor(pass) {
    this.on = true;
    this.hold = 18; // how fast the past is forgotten, per second (slower holds still better, but then small things become dull)
    this.targets = [];
    this.much = 0; // 0..1: is the camera moving?
    this.fresh = true; // there is no picture to compare with
    this.free = 1; // how much of this is spared those who are always in colour (indoors that is everything)
    this.to = new THREE.Matrix4();
    this.view = new THREE.Matrix4();
    this.seen = new THREE.Matrix4();
    this.back = new THREE.Matrix4();
    this.base = new THREE.Matrix4();
    this.toHill = new THREE.Matrix4();
    this.hill = new THREE.Matrix4();
    this.at = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.r = new THREE.Quaternion();
    this.s = new THREE.Vector3();
    this.mat = pass(
      /* glsl */ `
      uniform sampler2D tNow, tWas, tDepth, tCol; uniform mat4 uTo, uBase, uToHill; uniform vec2 uPx; uniform float uKeep, uAll, uHillOn; varying vec2 vUv;
      vec3 now(float x, float y){ return texture2D(tNow, vUv + vec2(x, y) * uPx).rgb; }
      // Bicubic from five looks, sharp enough that a picture which is moved again and again has as much detail as it should
      vec3 was(vec2 uv){
        vec2 p = uv / uPx, c = floor(p - 0.5) + 0.5, f = p - c;
        vec2 w0 = -0.75 * f * (1.0 + f * (f - 2.0)), w1 = 1.0 + f * f * (1.25 * f - 2.25), w2 = f * (0.75 + f * (1.5 - 1.25 * f)), w3 = -0.75 * f * f * (1.0 - f), w = w1 + w2;
        vec2 a = (c - 1.0) * uPx, b = (c + w2 / w) * uPx, d = (c + 2.0) * uPx;
        vec4 s = vec4(texture2D(tWas, vec2(b.x, a.y)).rgb, 1.0) * w.x * w0.y + vec4(texture2D(tWas, vec2(a.x, b.y)).rgb, 1.0) * w0.x * w.y
          + vec4(texture2D(tWas, b).rgb, 1.0) * w.x * w.y + vec4(texture2D(tWas, vec2(d.x, b.y)).rgb, 1.0) * w3.x * w.y + vec4(texture2D(tWas, vec2(b.x, d.y)).rgb, 1.0) * w.x * w3.y;
        return s.rgb / s.a;
      }
      void main(){
        vec3 n = now(0.0, 0.0);
        // The edge of a thing moves along with the thing, not with what is behind it
        float z = texture2D(tDepth, vUv).r; vec2 o = vec2(0.0);
        for (int i = 0; i < 4; i++) { vec2 q = vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0) * uPx; float d = texture2D(tDepth, vUv + q).r; if (d < z) { z = d; o = q; } }
        vec4 s = vec4(vec3(vUv + o, z) * 2.0 - 1.0, 1.0), h = uTo * s;
        if (uHillOn > 0.5) { vec4 p = uBase * s; p.xz /= p.w; if (dot(p.xz, p.xz) < ${(HILL_R * HILL_R).toFixed(1)}) h = uToHill * s; } // the whole hill can move, with all that stands on it
        vec2 uv = h.xy / h.w * 0.5 + 0.5 - o;
        float flag = texture2D(tCol, vUv).a, keep = uKeep * (1.0 - max(uAll * clamp(flag, 0.0, 1.0), clamp(-3.0 * flag, 0.0, 1.0)));
        if (keep < 0.01 || h.w <= 0.0 || abs(uv.x - 0.5) > 0.5 || abs(uv.y - 0.5) > 0.5) { gl_FragColor = vec4(n, 1.0); return; }
        // Only what could have been here is believed: colours like those around this pixel
        vec3 a = now(-1.0, -1.0), b = now(0.0, -1.0), c = now(1.0, -1.0), d = now(-1.0, 0.0), e = now(1.0, 0.0), f = now(-1.0, 1.0), g = now(0.0, 1.0), k = now(1.0, 1.0);
        vec3 mean = (a + b + c + d + n + e + f + g + k) / 9.0, dev = sqrt(max((a * a + b * b + c * c + d * d + n * n + e * e + f * f + g * g + k * k) / 9.0 - mean * mean, 0.0));
        vec3 lo = max(min(min(min(a, b), min(c, d)), min(min(n, e), min(f, min(g, k)))), mean - dev), hi = min(max(max(max(a, b), max(c, d)), max(max(n, e), max(f, max(g, k)))), mean + dev);
        vec3 p = mix(n, clamp(was(uv), lo, hi), keep);
        gl_FragColor = vec4(p + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 1023.0, 1.0);
      }`,
      { tNow: { value: null }, tWas: { value: null }, tDepth: { value: null }, tCol: { value: null }, uTo: { value: this.to }, uBase: { value: this.base }, uToHill: { value: this.toHill }, uHillOn: G.uHillOn, uPx: { value: new THREE.Vector2() }, uKeep: { value: 0 }, uAll: { value: 1 } },
    );
  }
  setSize(w, h) {
    for (const t of this.targets) t.dispose();
    // Ten bits for each colour, or the slow fading would leave steps in the dark
    this.targets = [0, 1, 2].map(() => {
      const t = new THREE.WebGLRenderTarget(w, h, { type: "UNSIGNED_INT_2_10_10_10_REV", depthBuffer: false });
      t.texture.internalFormat = "RGB10_A2";
      return t;
    });
    this.mat.uniforms.uPx.value.set(1 / w, 1 / h);
    this.h = h;
    this.fresh = true;
  }
  /** Where the next picture is drawn to when it is not drawn straight onto the screen. */
  get now() {
    return this.targets[0];
  }
  /** Has the camera moved? Call once for every picture. True when this one has to be held steady. */
  look(camera, dt) {
    camera.matrixWorld.decompose(this.p, this.r, this.s);
    const turn = 2 * Math.acos(Math.min(1, Math.abs(this.r.dot(this.q)))),
      go = this.p.distanceTo(this.at),
      zoom = Math.abs(camera.projectionMatrix.elements[5] / (this.lens || 1) - 1),
      px = (turn + go / 6 + zoom * 0.3) * camera.projectionMatrix.elements[5] * 0.5 * this.h; // about so many pixels
    if (turn > 0.35 || go > 3 || zoom > 0.2 || dt < 0.002) (this.fresh = true), (this.much = 0); // a cut, or a picture taken out of the flow
    else if (px > 0.03) this.much = 1;
    else if ((this.much *= Math.exp(-REST * dt)) < 0.04) this.much = 0;
    this.at.copy(this.p);
    this.q.copy(this.r);
    this.lens = camera.projectionMatrix.elements[5];
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.on || !this.much) this.fresh = true;
    return this.on && this.much > 0;
  }
  /** The picture in `now`, held steady. Answers with the target it is in. */
  run(post, dt) {
    const [now, was, out] = this.targets,
      u = this.mat.uniforms,
      keep = this.fresh ? 0 : this.much * Math.exp(-this.hold * Math.min(dt, 0.05));
    // From a place in this picture to the place it had in the last one
    this.back.copy(this.view).invert();
    this.to.multiplyMatrices(this.seen, this.back);
    this.base.copy(G.uHill.value).invert().multiply(this.back);
    this.toHill.multiplyMatrices(this.seen, this.hill).multiply(this.base);
    this.seen.copy(this.view);
    this.hill.copy(G.uHill.value);
    this.fresh = false;
    if (!keep) return (this.targets = [was, now, out]), now;
    u.tNow.value = now.texture;
    u.tWas.value = was.texture;
    u.tDepth.value = post.hdr.depthTexture;
    u.tCol.value = post.hdr.texture;
    u.uKeep.value = keep;
    u.uAll.value = this.free;
    post.blit(this.mat, out);
    this.targets = [was, out, now];
    return out;
  }
}
