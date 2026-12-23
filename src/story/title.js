// The front page: the living drawing, and the first surprise. You can touch it.
import { TILE, clamp, lerp } from "./kit.js";
import { LOOK } from "../actors/cast.js";
import { HATS, hatIcon } from "../content/hats.js";

export class Title {
  constructor(story) {
    this.story = story;
    this.game = story.game;
  }
  /** Show the front page. Calls `go(isNew)` when the child wants to play. */
  open() {
    const g = this.game,
      p = g.player,
      post = g.engine.post,
      o = this.story.home.outside;
    this.on = true;
    g.titleOn = true;
    g.setSpace("island");
    this.free = p.lock();
    g.cutscene++;
    g.hero.shown = true;
    p.place(o.x + 0.5, o.z + 2.2, 0.45);
    g.muffin.on = !!g.state.friends.muffin;
    if (g.muffin.on) g.muffin.beside();
    g.circleOff = !g.save.exists;
    g.circle = 0;
    g.mood.hour = 9.9;
    g.mood.snapLight = true;
    g.mood.tune = { set: "title" };
    post.paintOn = true;
    post.paintFade = 0.045;
    post.clearPaint();
    this.t = 0;
    this.idle = 0;
    this.strokes = 0;
    g.cam.handheld = 0.6;
    this.look();
    this.prop = g.prop({ update: (dt) => this.update(dt) });
    const cv = g.engine.canvas;
    this.move = (e) => this.paint(e);
    this.down = (e) => ((this.last = null), this.paint(e, true));
    cv.addEventListener("pointermove", this.move);
    cv.addEventListener("pointerdown", this.down);
    g.ui.titleScreen({
      onPlay: () => this.play(!g.did("prologue")),
      onNew: () => {
        g.save.reset();
        location.reload();
      },
      onLook: () => this.dress(),
    });
    g.sched.run(g.fade(0, 1.4));
  }
  /** Slowly round the hill, with the house against sky and sea. */
  look() {
    const g = this.game,
      a = 0.62 + this.t * 0.017,
      wide = !g.cam.portrait,
      R = wide ? 52 : 66,
      y = 25.5;
    if (this.dressing) return;
    const pos = [Math.sin(a) * R, y + (wide ? 8.5 : 13) + Math.sin(this.t * 0.11) * 1.4, Math.cos(a) * R],
      look = [Math.cos(a) * 1, y + (wide ? 4.6 : 7), -Math.sin(a) * 1];
    if (!g.cam.shot) g.cam.cut(pos, look, wide ? 36 : 40);
    else {
      g.cam.shot.pos.set(...pos);
      g.cam.shot.look.set(...look);
      g.cam.shot.fov = wide ? 36 : 40;
    }
  }
  paint(e, start) {
    if (this.dressing) return;
    const g = this.game,
      x = e.clientX / innerWidth,
      y = 1 - e.clientY / innerHeight,
      l = this.last ?? { x, y };
    const d = Math.hypot(x - l.x, y - l.y);
    if (!start && d < 0.004) return;
    g.engine.post.stroke(l.x, l.y, x, y, e.pointerType === "touch" ? 0.105 : 0.085);
    this.last = { x, y };
    this.idle = 0;
    this.strokes++;
    // Sparks where the finger is
    const v = (this._v ||= g.focus.clone()).set(x * 2 - 1, y * 2 - 1, 0.5).unproject(g.engine.camera).sub(g.engine.camera.position).normalize().multiplyScalar(6).add(g.engine.camera.position);
    for (let i = 0; i < 2; i++) {
      const c = g.fx.next();
      g.fx.add({ x: v.x, y: v.y, z: v.z, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.3) * 0.8, vz: (Math.random() - 0.5) * 0.8, g: 0.8, life: 0.7 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.06, tile: Math.random() < 0.5 ? TILE.star : TILE.spark, add: 1, r: c.r, gg: c.g, b: c.b, spin: 5 });
    }
    if (g.audio.ctx && (this.soundT ?? 0) <= 0) {
      this.soundT = 0.13;
      g.audio.sfx(`stardust_${1 + (Math.floor(x * 8) % 8)}`, { gain: 0.35, vary: 0 });
    }
  }
  update(dt) {
    const g = this.game;
    this.t += dt;
    this.idle += dt;
    this.soundT = (this.soundT ?? 0) - dt;
    this.look();
    // Nobody has touched it yet: an invisible finger shows that it can be done.
    if (this.strokes < 3 && this.t > 1.6 && !this.dressing) {
      const k = (this.t - 1.6) * 0.6,
        a = (t) => ({ x: 0.5 + 0.34 * Math.sin(t * 1.7), y: 0.33 + 0.13 * Math.sin(t * 2.9 + 1) });
      const p = a(k - dt * 0.6),
        q = a(k);
      if (k % 9 < 5.2) g.engine.post.stroke(p.x, p.y, q.x, q.y, 0.075);
    }
    if (this.t > 5 && !this.told && g.audio.ctx?.state === "running") {
      this.told = true;
      g.sched.run(g.say("title_paint", { actor: null }));
    }
  }
  /** "Who are you?" in front of the shop. */
  dress(onDone = null) {
    const g = this.game,
      p = g.player;
    this.dressing = true;
    g.circleOff = false;
    g.ui.closeFront();
    g.cam.handheld = 0.5;
    const side = !g.cam.portrait;
    const y = p.yaw,
      d = side ? 3.1 : 4.6,
      sx = Math.cos(y),
      sz = -Math.sin(y);
    // The hero stands in the free part of the picture.
    const off = side ? -0.72 : 0,
      up = side ? 0.62 : 0.05;
    g.cam.cut([p.pos.x + Math.sin(y + 0.12) * d + sx * off * -1, p.pos.y + 1.0, p.pos.z + Math.cos(y + 0.12) * d + sz * off * -1], [p.pos.x + sx * off * -1, p.pos.y + up, p.pos.z + sz * off * -1], 34, 1.2);
    g.hero.gesture("wave");
    g.hero.feel("happy");
    const s = g.state;
    g.ui.dressUp({
      look: s.look, name: s.name, first: !g.did("prologue"),
      hats: s.hats.map((h) => ({ id: h, name: HATS[h].name, svg: hatIcon(h) })),
      onChange: (l, k) => {
        g.hero.setLook(l);
        this.story.wearHat(l.hat);
        g.hero.hopStretch(0.8);
        g.hero.gesture(k === "style" ? "nod" : pickOne(["cheer", "nod", "wave"]), { speed: 1.3 });
        g.fx.burst(p.pos, 16, { y: 0.6, tile: [TILE.splat, TILE.star], size: 0.2, speed: 2.4, add: 0.3 });
      },
      onDone: (l, name) => {
        Object.assign(s.look, l);
        s.name = name;
        g.save.write();
        g.hero.setLook(s.look);
        this.dressing = false;
        this.dressed = true;
        if (onDone) return onDone();
        g.cam.shot = null;
        this.look();
        g.ui.titleScreen(this.handlers());
      },
    });
  }
  handlers() {
    const g = this.game;
    return {
      onPlay: () => this.play(!g.did("prologue")),
      onNew: () => {
        g.save.reset();
        location.reload();
      },
      onLook: () => this.dress(),
    };
  }
  play(fresh) {
    const go = () => {
      this.close();
      this.story.begin();
    };
    if (fresh && !this.dressed) this.dress(go);
    else go();
  }
  close() {
    const g = this.game,
      cv = g.engine.canvas;
    this.on = false;
    g.titleOn = false;
    g.props.delete(this.prop);
    cv.removeEventListener("pointermove", this.move);
    cv.removeEventListener("pointerdown", this.down);
    g.ui.closeFront();
    g.cutscene = Math.max(0, g.cutscene - 1);
    this.free?.();
    g.circleOff = false;
    g.cam.handheld = 1;
    g.mood.tune = null;
    g.mood.hour = null;
  }
}
const pickOne = (l) => l[(Math.random() * l.length) | 0];
export { LOOK, clamp, lerp };
