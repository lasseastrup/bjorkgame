// Renderer, camera, sun shadows and automatic quality.
import * as THREE from "three";
import { G, DEFINES, makeNoiseTexture } from "../render/globals.js";
import { Post } from "../render/post.js";

export const TIERS = {
  // dpr: highest pixel ratio, px: most pixels drawn, grass: blades, fur: shells
  low: { dpr: 1, px: 0.62e6, msaa: 0, fxaa: true, shadow: 1024, taps: 4, grass: 0.28, fur: 7, shafts: false, bloom: 4, lod: 1.7, trees: 0.6 },
  medium: { dpr: 1.35, px: 1.25e6, msaa: 2, fxaa: false, shadow: 1536, taps: 6, grass: 0.55, fur: 12, shafts: true, bloom: 5, lod: 1.25, trees: 0.85 },
  high: { dpr: 1.75, px: 2.4e6, msaa: 4, fxaa: false, shadow: 2048, taps: 9, grass: 1, fur: 20, shafts: true, bloom: 5, lod: 1, trees: 1 },
  ultra: { dpr: 2, px: 4.2e6, msaa: 4, fxaa: false, shadow: 3072, taps: 12, grass: 1.5, fur: 28, shafts: true, bloom: 6, lod: 0.8, trees: 1.25 },
};
const ORDER = ["low", "medium", "high", "ultra"];

export function guessTier(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  const software = /swiftshader|llvmpipe|software|basic render/.test(name);
  const touch = navigator.maxTouchPoints > 1;
  if (software) return { tier: "low", software, name };
  if (/nvidia|geforce|rtx|radeon rx|radeon pro|apple m\d/.test(name) && !touch) return { tier: "high", software, name };
  if (touch) return { tier: /apple/.test(name) ? "medium" : (navigator.deviceMemory || 4) >= 6 ? "medium" : "low", software, name };
  return { tier: /intel/.test(name) ? "medium" : "high", software, name };
}

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: "high-performance" }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.autoClear = false;
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.12, 2400);
    this.camera.layers.set(0);
    const guess = guessTier(r);
    this.software = guess.software;
    this.gpu = guess.name;
    const wanted = new URLSearchParams(location.search).get("q") ?? this.canvas.dataset.quality;
    this.tier = TIERS[wanted] ? wanted : guess.tier;
    this.locked = !!TIERS[wanted];
    DEFINES.SHADOW_TAPS = TIERS[this.tier].taps;
    G.uNoise.value = makeNoiseTexture();
    this.post = new Post(r);
    this.scaleNow = 1;
    this.near = this.makeSun(TIERS[this.tier].shadow, 24, 2);
    this.far = this.makeSun(Math.min(2048, TIERS[this.tier].shadow), 170, 1);
    this.far.shadow.autoUpdate = false;
    this.far.shadow.needsUpdate = true;
    this.farAnchor = new THREE.Vector3(1e9, 0, 0);
    this.farDir = new THREE.Vector3();
    this.focus = new THREE.Vector3();
    this.frame = 0;
    this.avg = 16;
    this.slow = 0;
    this.fast = 0;
    this.applyTier();
  }
  get q() {
    return TIERS[this.tier];
  }
  makeSun(size, half, layer) {
    const l = new THREE.DirectionalLight(0xffffff, 1);
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    const c = l.shadow.camera;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    // Tight depth range for the near light, so contact shadows stay attached to their feet.
    c.near = layer === 2 ? 50 : 1;
    c.far = layer === 2 ? 200 : 520;
    c.layers.set(layer);
    l.userData.half = half;
    this.scene.add(l, l.target);
    return l;
  }
  applyTier() {
    const q = this.q;
    Object.assign(this.post, { samples: q.msaa, fxaa: q.fxaa, shafts: q.shafts, bloomLevels: q.bloom });
    this.resize(true);
  }
  resize(force = false) {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight,
      q = this.q;
    let dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
    dpr = Math.min(dpr, Math.sqrt(q.px / (w * h))) * this.scaleNow;
    const key = `${w}x${h}@${dpr.toFixed(3)}`;
    if (!force && key === this.sizeKey) return;
    this.sizeKey = key;
    this.cssW = w;
    this.cssH = h;
    this.renderer.setPixelRatio(1);
    const pw = Math.max(2, Math.round(w * dpr)),
      ph = Math.max(2, Math.round(h * dpr));
    this.renderer.setSize(pw, ph, false);
    this.post.setSize(pw, ph);
    G.uResolution.value.set(pw, ph);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  updateShadows() {
    const dir = G.uSunDir.value,
      n = this.near,
      half = n.userData.half,
      texel = (half * 2) / n.shadow.mapSize.x;
    // Snap to whole texels in light space so shadow edges do not crawl.
    const right = (this._r ||= new THREE.Vector3()).crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(),
      up = (this._u ||= new THREE.Vector3()).crossVectors(right, dir);
    const f = this.focus,
      a = Math.round(f.dot(right) / texel) * texel - f.dot(right),
      b = Math.round(f.dot(up) / texel) * texel - f.dot(up);
    const c = (this._c ||= new THREE.Vector3()).copy(f).addScaledVector(right, a).addScaledVector(up, b);
    n.target.position.copy(c);
    n.position.copy(c).addScaledVector(dir, 120);
    n.target.updateMatrixWorld();
    if (this.farAnchor.distanceTo(f) > 45 || this.farDir.distanceTo(dir) > 0.035 || this.farDirty) {
      this.farDirty = false;
      this.farAnchor.copy(f);
      this.farDir.copy(dir);
      const l = this.far;
      l.target.position.copy(f);
      l.position.copy(f).addScaledVector(dir, 260);
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    }
    G.uShadowMatN.value = n.shadow.matrix;
    G.uShadowMatF.value = this.far.shadow.matrix;
    G.uShadowInfo.value.set(1 / n.shadow.mapSize.x, 1 / this.far.shadow.mapSize.x, 1, 0);
    G.uShadowN.value = n.shadow.map?.depthTexture ?? null;
    G.uShadowF.value = this.far.shadow.map?.depthTexture ?? null;
  }
  render(dt) {
    if (this.mute) return; // tests can let the game run without drawing it
    this.resize();
    this.updateShadows();
    this.renderer.info.reset();
    this.camera.updateMatrixWorld();
    const first = !G.uShadowN.value;
    this.post.render(this.scene, this.camera, dt);
    if (first) this.updateShadows();
    this.frame++;
    if (this.wantShot) {
      const f = this.wantShot;
      this.wantShot = null;
      this.canvas.toBlob((b) => b && f(b), "image/jpeg", 0.92);
    }
  }
  setQuality(name) {
    this.locked = !!TIERS[name];
    if (TIERS[name]) this.tier = name;
    else this.tier = guessTier(this.renderer).tier;
    this.scaleNow = 1;
    this.applyTier();
    this.onTier?.(this.tier);
  }
  /** Take a picture of exactly what is on the canvas. */
  snapshot(done) {
    this.wantShot = done;
  }
  /** Lower or raise resolution (then the tier) from measured frame times. */
  adapt(ms) {
    if (this.locked || this.software || document.hidden) return;
    this.avg += (Math.min(ms, 100) - this.avg) * 0.05;
    if (this.frame < 90) return;
    if (this.avg > 21) {
      this.fast = 0;
      if (++this.slow > 45) {
        this.slow = 0;
        if (this.scaleNow > 0.72) this.scaleNow = Math.max(0.7, this.scaleNow - 0.1);
        else if (ORDER.indexOf(this.tier) > 0) {
          this.tier = ORDER[ORDER.indexOf(this.tier) - 1];
          this.scaleNow = 0.95;
          this.applyTier();
          this.onTier?.(this.tier);
        }
        this.avg = 17;
        this.frame = 0;
      }
    } else if (this.avg < 17.5) {
      this.slow = 0;
      if (this.scaleNow < 1 && ++this.fast > 600) {
        this.fast = 0;
        this.scaleNow = Math.min(1, this.scaleNow + 0.05);
      }
    }
  }
}
