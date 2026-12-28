// The child's own face, for the buttons on which one answers Mormor and for the speech bubble: small portraits of the
// hero as they look right now (hair, skin, hat), one for every mood. The pictures of the others are files
// (tools/characters/portraits.mjs); this one can only be taken in the game, and it is taken in the same light.
//
// A second hero sits for it, whom only the camera of this studio can see. Nothing is seen of it on the screen:
// it is drawn between two pictures of the game and read back without waiting for the graphics card.
import * as THREE from "three";
import { G, BOOMS } from "./globals.js";
import { cast } from "../actors/cast.js";
import { HATS, makeHat, onHead } from "../content/hats.js";
import { Goggles } from "../content/goggles.js";

const LAYER = 6,
  SIZE = 176, // pixels from edge to edge; drawn twice as big
  LENS = 17,
  TURN = 0.36; // between nose and camera

const V = THREE.Vector3,
  col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k),
  v4 = (...a) => new THREE.Vector4(...a);

/** The lamps of the studio: a soft key from the front, a little to the side, and a warm one behind on the other side. */
const studio = (at) => {
  const n = G.uPointPos.value.length,
    az = TURN + 0.62,
    el = 0.72;
  return {
    uTime: 7,
    uSunDir: new V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
    uSunCol: col("#fff0d6", 1.62),
    uSkyCol: col("#a9bfdc", 0.86),
    uGroundCol: col("#a58c7c", 0.62),
    uPortrait: col("#ffe9d2", 0.2),
    uPortraitDir: new V(Math.sin(TURN), 0.15, Math.cos(TURN)).normalize(),
    uPointPos: Array.from({ length: n }, (_, i) => (i ? v4(0, -999, 0, 1) : v4(at.x - 0.62, at.y + 0.42, at.z - 0.5, 1.5))),
    uPointCol: Array.from({ length: n }, (_, i) => (i ? col(0) : col("#ffb268", 3.4))),
    uFog: v4(0, 0.035, 0, 0),
    uZenith: col("#5f9bd8"),
    uHorizon: col("#e9eef2"),
    uFogCol: col("#dfe6ea"),
    uCloudShade: 0,
    uShadowInfo: v4(1 / 1024, 1 / 1024, 0, 0),
    uNight: 0,
    uRain: v4(0, 0, 0, 0),
    uWinter: v4(0, 0, 0, 0),
    uWave: v4(0, 0, -100, 0),
    uBeat: v4(0, 0, 1, 0),
    uBoom: Array.from({ length: BOOMS }, () => v4(0, 0, 0, 0)),
    uPeek: v4(0, 0, 0, 0),
    uThrough: 0,
    uHillOn: 0,
    uResolution: new THREE.Vector2(SIZE * 2, SIZE * 2),
  };
};

export class Likeness {
  constructor(game) {
    this.game = game;
    this.pictures = new Map(); // mood → promise of an address
    this.key = "";
    this.queue = Promise.resolve();
  }
  /** The address of the portrait in this mood, as a promise; "" if there can be none. */
  take(mood = "happy") {
    const look = this.game.state.look,
      key = JSON.stringify([look.style, look.hair, look.skin, look.outfit, look.hat]);
    if (key !== this.key) (this.key = key), this.pictures.clear();
    let p = this.pictures.get(mood);
    if (!p) {
      // One after the other, and never two in the same picture of the game
      p = this.queue.then(() => new Promise((r) => requestAnimationFrame(r))).then(() => (key === this.key ? this.shoot(mood) : "")).catch((e) => (console.warn("no portrait:", e), ""));
      this.queue = p;
      this.pictures.set(mood, p);
    }
    return p;
  }
  /** Whoever sits for the picture, dressed like the hero. */
  async sitter() {
    const g = this.game,
      look = g.state.look;
    if (!this.a) {
      this.a = await cast("hero", g.engine.q, { look: { ...look }, shadow: false }, g.base);
      this.a.add(g.engine.scene);
      this.a.shown = false;
      this.a.habits = null;
      for (const l of [g.engine.near, g.engine.far]) l.layers.enable(LAYER); // as many lamps as in the game, so that the shaders are the same
    }
    const a = this.a;
    if (this.dressed !== this.key) {
      this.dressed = this.key;
      a.setLook({ ...look });
      this.hat?.removeFromParent();
      this.hat = null;
      a.tuck = HATS[look.hat]?.tuck ?? 0;
      if (HATS[look.hat]?.eyes) this.hat = new Goggles(a.puppet);
      else if (HATS[look.hat]) {
        this.hat = makeHat(look.hat);
        this.hat.matrixAutoUpdate = false;
        for (const c of [...this.hat.children]) if (c.castShadow) c.removeFromParent();
        a.puppet.group.add(this.hat);
      }
      a.puppet.group.traverse((o) => o.layers.set(LAYER));
    }
    return a;
  }
  async shoot(mood) {
    const g = this.game,
      a = await this.sitter(),
      e = g.engine,
      r = e.renderer,
      p = a.puppet;
    if (!this.cam) {
      this.cam = new THREE.PerspectiveCamera(LENS, 1, 0.5, 12);
      this.cam.layers.set(LAYER);
      const rt = (n, o) => new THREE.WebGLRenderTarget(n, n, o);
      this.big = rt(SIZE * 2, { type: THREE.HalfFloatType, samples: 4 });
      this.small = rt(SIZE, { depthBuffer: false });
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), develop());
      this.quad.frustumCulled = false;
      this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    // Sit down, make that face, and hold it
    const tall = this.hat && !HATS[g.state.look.hat]?.eyes,
      size = tall ? 0.75 : 0.6,
      aim = new V(0.005, tall ? 0.94 : 0.895, 0),
      cam = this.cam;
    a.place(0, 0, 0, 0);
    cam.position.set(Math.sin(TURN), 0.04, Math.cos(TURN)).multiplyScalar(size / 2 / Math.tan((LENS * Math.PI) / 360)).add(aim);
    cam.lookAt(aim);
    cam.updateMatrixWorld(true);
    a.lookPoint = new V(0, aim.y - 0.02, 1000); // the nose points straight ahead; only the eyes look into the camera
    a.lookSource = null;
    a.feel(mood);
    const eyes = cam.position.clone();
    for (let i = 0; i < 45; i++) {
      p.nextBlink = 99;
      p.blinkT = undefined;
      p.blink = 0;
      p.lookAtPoint = eyes;
      a.update(1 / 30);
    }
    if (this.hat?.matrix && !HATS[g.state.look.hat]?.eyes) {
      this.hat.matrix.multiplyMatrices(a.j.head.matrixWorld, onHead);
      this.hat.matrixWorldNeedsUpdate = true;
    }
    const lamps = studio(aim),
      was = Object.keys(lamps).map((k) => [k, G[k].value]),
      auto = r.shadowMap.autoUpdate,
      target = r.getRenderTarget(),
      px = new Uint8Array(SIZE * SIZE * 4);
    let read;
    try {
      for (const k in lamps) G[k].value = lamps[k];
      r.shadowMap.autoUpdate = false;
      a.shown = true;
      r.setRenderTarget(this.big);
      r.setClearColor(0x000000, 0);
      r.clear();
      r.render(e.scene, cam);
      this.quad.material.uniforms.t.value = this.big.texture;
      r.setRenderTarget(this.small);
      r.clear();
      r.render(this.quad, this.flat);
      read = r.readRenderTargetPixelsAsync(this.small, 0, 0, SIZE, SIZE, px);
    } finally {
      a.shown = false;
      for (const [k, v] of was) G[k].value = v;
      r.shadowMap.autoUpdate = auto;
      r.setRenderTarget(target);
    }
    await read;
    const c = document.createElement("canvas"),
      image = new ImageData(SIZE, SIZE);
    c.width = c.height = SIZE;
    for (let y = 0; y < SIZE; y++) image.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    c.getContext("2d").putImageData(image, 0, 0);
    return c.toDataURL("image/webp", 0.92);
  }
}

/** From light to paper, as in post.js, with the edge of the figure as transparency. */
const develop = () =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { t: { value: null } },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D t;
      vec3 tone(vec3 x){ x = max(x, 0.0) * 0.92; vec3 p = x * (2.51 * x + 0.03), q = x * (2.43 * x + 0.59) + 0.14; return min(p / q, 1.0); }
      vec3 grade(vec3 c){ float l = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(l), c, 1.1); c *= mix(vec3(1.0), vec3(1.03, 1.0, 0.95), 0.6); return max(c + vec3(0.012, 0.016, 0.045) * (1.0 - smoothstep(0.0, 0.45, l)), 0.0); }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        ivec2 o = ivec2(gl_FragCoord.xy) * 2; vec3 sum = vec3(0.0); float cover = 0.0;
        for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
          vec4 c = texelFetch(t, o + ivec2(x, y), 0); float al = clamp(c.a, 0.0, 1.0);
          if (al > 0.004) { sum += grade(tone(c.rgb / al)) * al; cover += al; }
        }
        vec2 p = gl_FragCoord.xy / ${(SIZE / 2).toFixed(1)} - 1.0;
        gl_FragColor = vec4(srgb(clamp(sum / max(cover, 1e-4), 0.0, 1.0)), cover * 0.25 * smoothstep(0.996, 0.975, length(p)));
      }`,
  });
