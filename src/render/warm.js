// A graphics card translates every shader the first time it is used, and the picture stands still while it does.
// So all that will ever be shown is prepared in advance: first every shader is handed over (most cards translate
// several at once, in the background), and when they are ready, everything is drawn once, very small and out of
// sight, which also brings its shapes and pictures to the card. A little at a time, while the title page is open.
import * as THREE from "three";

const NONE = [],
  OTHER = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

export class Warm {
  constructor(engine) {
    this.e = engine;
    this.known = new WeakSet(); // materials whose shader has been handed over
    this.drawn = new WeakMap(); // geometry → materials it has been drawn with
    this.stage = new THREE.Scene(); // holds nothing but the two suns and whatever is being drawn just now
    this.stage.matrixWorldAutoUpdate = false;
  }
  /** Everything that can be drawn below `root`, shown or not. */
  list(root, shown) {
    const out = [],
      see = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.geometry && o.material && out.push(o);
    shown ? root.traverseVisible(see) : root.traverse(see);
    return out;
  }
  /** Hand over the shaders of these things. `pause` is called when enough has been done for one picture. */
  async hand(things, pause, budget = 5) {
    const { renderer: r, post, camera, near, far } = this.e;
    let t = performance.now();
    this.stage.children = [near, far];
    for (const o of things) {
      const own = o.material,
        kinds = [own].flat();
      if (o.castShadow && o.customDepthMaterial) {
        o.customDepthMaterial.side = kinds[0].shadowSide ?? OTHER[kinds[0].side]; // as three.js will set it
        kinds.push(o.customDepthMaterial);
      }
      for (const m of kinds) {
        if (this.known.has(m)) continue;
        this.known.add(m);
        const target = r.getRenderTarget();
        r.setRenderTarget(post.hdr);
        o.material = m;
        r.compile({ traverse: (f) => f(o), traverseVisible: () => {} }, camera, this.stage);
        o.material = own;
        r.setRenderTarget(target);
      }
      if (pause && performance.now() - t > budget) await pause(), (t = performance.now());
    }
  }
  /** When the card has translated all it was given. */
  async ready(limit = 30000) {
    const T = performance.now();
    while (performance.now() - T < limit && this.e.renderer.info.programs.some((p) => !p.isReady())) await nextFrame();
  }
  /** Draw each of them once, on a picture of four pixels. */
  async draw(things, pause, budget = 5) {
    const { renderer: r, post, camera, near, far } = this.e;
    const h = post.hdr;
    const tiny = new THREE.WebGLRenderTarget(2, 2, { type: h.texture.type, samples: h.samples, depthTexture: new THREE.DepthTexture(2, 2, h.depthTexture.type) });
    let t = performance.now();
    for (const o of things) {
      const been = this.drawn.get(o.geometry) ?? new Set(),
        key = [o.material].flat().map((m) => m.uuid).join();
      if (been.has(key) || !this.inScene(o)) continue;
      been.add(key);
      this.drawn.set(o.geometry, been);
      const { visible, frustumCulled, children, material } = o,
        hidden = [material].flat().filter((m) => !m.visible),
        target = r.getRenderTarget();
      try {
        o.visible = true;
        o.frustumCulled = false;
        o.children = NONE;
        for (const m of hidden) m.visible = true;
        this.stage.children = [near, far, o];
        r.setRenderTarget(tiny);
        r.render(this.stage, camera);
      } finally {
        o.visible = visible;
        o.frustumCulled = frustumCulled;
        o.children = children;
        for (const m of hidden) m.visible = false;
        r.setRenderTarget(target);
      }
      if (performance.now() - t > budget) await pause(), (t = performance.now());
    }
    this.stage.children = [];
    tiny.depthTexture.dispose();
    tiny.dispose();
  }
  inScene(o) {
    while (o.parent) o = o.parent;
    return o === this.e.scene;
  }
  /** Before the curtain goes up: what is on the first picture. */
  async first() {
    const { renderer: r, post } = this.e;
    for (const [m, target] of post.passes()) {
      r.setRenderTarget(target);
      post.quad.material = m;
      r.compile(post.scene, post.cam);
    }
    r.setRenderTarget(null);
    await this.hand(this.list(this.e.scene, true));
    await this.ready(8000);
  }
  /** Afterwards, quietly: all the rest. May be called again when something new has been built. */
  rest() {
    return (this.busy = (this.busy ?? Promise.resolve()).then(async () => {
      this.working = true;
      const things = this.list(this.e.scene, false);
      await this.hand(things, nextFrame);
      await this.ready();
      await this.draw(things, nextFrame);
    }).catch((e) => console.error("warm", e)).then(() => (this.working = false)));
  }
}
