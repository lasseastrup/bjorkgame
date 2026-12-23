// Eyes for the robot child: does anything stand between the lens and the hero, or whoever is speaking?
// Now and then it draws the picture, reads how far away everything in it is, and compares that with where
// their heads and bodies are. It cannot tell what was meant (Mormor may well speak over a picture of a rabbit),
// so it does not complain: it keeps a picture of every such moment, for a person to look through.
//
//   bot.eyes = new Eyes(dev);  await bot.play(60);  bot.eyes.events
//
// With `board` it also draws a storyboard: one picture of every shot in every scene, once the lens has settled.
import * as THREE from "three";

const v = new THREE.Vector3(),
  q = new THREE.Vector3();
// How long something may last before it counts, in seconds
const PATIENCE = { hidden: 0.6, lost: 0.5, close: 0.5, "speaker hidden": 0.8, "speaker outside": 1.6 };

export class Eyes {
  constructor(dev, { every = 12, board = false } = {}) {
    this.dev = dev;
    this.board = board;
    this.g = dev.game;
    this.every = every; // frames between two looks
    this.n = 0;
    this.open = {};
    this.events = [];
    const e = dev.engine,
      w = (this.w = Math.max(64, e.canvas.width >> 1)),
      h = (this.h = Math.max(36, e.canvas.height >> 1));
    this.far = new Float32Array(w * h * 4);
    this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, nf: { value: new THREE.Vector2() } },
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "varying vec2 v; uniform sampler2D t; uniform vec2 nf; void main(){ gl_FragColor = vec4(nf.x * nf.y / (nf.y - texture2D(t, v).r * (nf.y - nf.x)), 0.0, 0.0, 1.0); }",
      depthTest: false,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    m.frustumCulled = false;
    this.scene = new THREE.Scene().add(m);
    this.cam = new THREE.OrthographicCamera();
  }
  /** Called by the robot after every frame of play. */
  tick() {
    if (this.n++ % this.every || !this.dev.story.loaded || this.g.paused || this.g.ui.paper) return;
    this.draw();
    const g = this.g,
      hero = g.hero.shown ? this.sees(g.hero, 0.45) : null,
      cut = !!g.cutscene,
      t = g.talking?.actor;
    if (this.board) {
      const shot = cut ? g.cam.shot : null;
      if (shot !== this.shot) (this.shot = shot), (this.due = shot ? g.time + 0.7 : Infinity);
      else if (g.time >= this.due && !g.cam.glide) {
        this.due = g.time + 5;
        this.events.push({ ...this.now("shot"), picture: this.dev.engine.canvas.toDataURL("image/jpeg", 0.8) });
      }
    }
    let close = 0;
    for (let i = 0; i < this.far.length; i += 4) if (this.far[i] < 0.6) close++;
    this.note("close", close > 0.22 * this.w * this.h);
    this.note("hidden", !!hero && hero.inside > 0 && !hero.seen);
    this.note("lost", !!hero && !cut && g.player.free && !hero.inside);
    const other = t && t !== g.hero && t.j && t.shown ? this.sees(t, (t.puppet.data?.geometry?.boundingSphere?.radius ?? 1) * (t.size ?? 1) * 0.8 + 0.2) : null;
    this.note("speaker hidden", !!other && other.inside > 0 && !other.seen);
    this.note("speaker outside", !!other && cut && !other.inside);
  }
  draw() {
    const e = this.dev.engine,
      r = e.renderer,
      mute = e.mute;
    e.mute = false;
    e.render(0.016);
    e.mute = mute;
    const before = r.getRenderTarget();
    this.mat.uniforms.t.value = e.post.hdr.depthTexture;
    this.mat.uniforms.nf.value.set(e.camera.near, e.camera.far);
    r.setRenderTarget(this.target);
    r.render(this.scene, this.cam);
    r.readRenderTargetPixels(this.target, 0, 0, this.w, this.h, this.far);
    r.setRenderTarget(before);
  }
  /** How many of somebody's joints are inside the picture, and how many of those can be seen. `depth`: how far inside the body they lie. */
  sees(who, depth) {
    const c = this.dev.engine.camera,
      names = Object.keys(who.j),
      body = names.filter((k) => /head|chest|spine|body|hip|belly|torso|root/i.test(k));
    let inside = 0,
      seen = 0;
    for (const k of (body.length ? body : names).slice(0, 8)) {
      who.j[k].updateWorldMatrix(true, false);
      v.setFromMatrixPosition(who.j[k].matrixWorld);
      const z = -q.copy(v).applyMatrix4(c.matrixWorldInverse).z;
      v.project(c);
      if (z < 0.1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      inside++;
      let far = 0;
      for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [4, 2], [-4, 2]]) {
        const x = Math.max(0, Math.min(this.w - 1, Math.round((v.x * 0.5 + 0.5) * this.w) + a)),
          y = Math.max(0, Math.min(this.h - 1, Math.round((v.y * 0.5 + 0.5) * this.h) + b));
        far = Math.max(far, this.far[(y * this.w + x) * 4]);
      }
      if (far > z * 0.98 - depth) seen++;
    }
    return { inside, seen };
  }
  now(what) {
    const g = this.g;
    return { what, start: g.time, end: g.time, line: g.said?.at(-1) ?? "", scene: !!g.cutscene, space: g.space.id, at: [g.player.pos.x, g.player.pos.z].map((k) => +k.toFixed(1)), picture: null };
  }
  note(what, now) {
    const g = this.g,
      o = this.open[what];
    if (!now) {
      if (o?.picture && o.end - o.start >= PATIENCE[what]) this.events.push(o);
      delete this.open[what];
    } else if (!o) {
      this.open[what] = this.now(what);
    } else {
      o.end = g.time;
      o.picture ??= this.dev.engine.canvas.toDataURL("image/jpeg", 0.8);
    }
  }
}
