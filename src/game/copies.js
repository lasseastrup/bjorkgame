// People who look like other people. A figure that can put on anybody's hair, coat, hat and satchel, and a tail that hangs on
// whoever it is just now and gives everything away. Nobody is made twice: whoever is done with a figure hands it back.
import { cast } from "../actors/cast.js";
import { Gear } from "../actors/kids.js";
import { Cape } from "./cape.js";
import { CAPES } from "../content/capes.js";
import { HATS, makeHat, onHead } from "../content/hats.js";
import { Goggles } from "../content/goggles.js";
import { KIDS } from "../content/catchers.js";
import { TILE } from "../render/fx.js";

export const COLOURS = ["#ff5a5a", "#ff9a2e", "#ffd93b", "#6fd45a", "#36c7d8", "#5a86ff", "#a064ff", "#ff62b0"];

export class Copy {
  constructor(g, body) {
    Object.assign(this, { g, body, a: body.actor, id: null, gear: null, hat: null, cape: null });
    body.kid = true;
    g.props.add(this);
  }
  get pos() {
    return this.body.pos;
  }
  /** Look like one of the children, or like the child itself ("hero"). `plain`: only hair and coat, for a moment. */
  as(id, { plain = false } = {}) {
    const { g, a } = this,
      look = id === "hero" ? g.state.look : KIDS[id].look;
    this.strip();
    this.id = id;
    a.setLook(look);
    a.scaleNow = KIDS[id]?.size ?? 1;
    if (plain) return this;
    if (id !== "hero") this.gear = new Gear(g, a, id);
    else {
      const hat = HATS[look.hat];
      a.tuck = hat?.tuck ?? 0;
      if (hat?.eyes) this.hat = new Goggles(a.puppet);
      else if (hat) {
        this.hat = makeHat(look.hat);
        this.hat.matrixAutoUpdate = false;
        g.root.add(this.hat);
      }
      if (CAPES[look.cape] && ["high", "ultra"].includes(g.engine.tier)) this.cape = new Cape(g, a, look.cape, {});
    }
    return this;
  }
  strip() {
    this.gear?.remove();
    this.hat?.removeFromParent();
    this.cape?.remove();
    this.gear = this.hat = this.cape = null;
    this.a.tuck = 0;
  }
  put(x, z, yaw, y = null, space = this.g.space.id) {
    const { g, body: b, a } = this;
    b.stop();
    b.brain = null;
    b.held = b.hidden = false;
    b.place(x, z, yaw, y ?? (g.spaces[space].outside ? null : g.player.pos.y), space);
    b.wasNear = undefined;
    a.shown = true;
    return this;
  }
  /** Back into the box. */
  away() {
    const { body: b, a } = this;
    this.strip();
    b.stop();
    b.brain = null;
    b.held = b.busy = false;
    b.solid = false;
    b.space = "none";
    a.shown = false;
    a.lookAt(null);
    a.stopGestures();
    a.feel("neutral");
    a.tilt.set(0, 0, 0);
  }
  update(dt) {
    const { a, hat, cape } = this;
    if (hat?.matrix) {
      hat.visible = a.shown;
      hat.matrix.multiplyMatrices(a.j.head.matrixWorld, onHead);
      hat.matrixWorldNeedsUpdate = true;
    }
    if (cape) (cape.away = !a.shown), cape.update(dt);
  }
}

export class Copies {
  constructor(g) {
    this.g = g;
    this.free = [];
    this.made = 0;
  }
  /** Generator: wait until there are this many figures in the box. */
  *fill(n = 1) {
    if (this.free.length >= n) return;
    this.busy ??= (async () => {
      const g = this.g;
      while (this.free.length < n) {
        const b = await g.bring(`copy${this.made++}`, { model: "kid", actor: { look: KIDS.viggo.look, shadow: g.engine.q.shadows }, space: "none", solid: false, radius: 0.24 });
        b.actor.shown = false;
        this.free.push(new Copy(g, b));
      }
    })().finally(() => (this.busy = null));
    yield () => !this.busy;
    yield* this.fill(n);
  }
  take() {
    return this.free.pop();
  }
  give(...list) {
    for (const c of list) if (c && !this.free.includes(c)) c.away(), this.free.push(c);
  }
  /** Generator: the tail alone (there is only one). */
  *tail() {
    const g = this.g;
    if (!this.hale) {
      let done = false;
      cast("hale", g.engine.q, { shadow: g.engine.q.shadows }, g.base).then((h) => ((this.hale = h), (done = true)));
      yield () => done;
    }
    return this.hale;
  }
  /** Where somebody turns into somebody else there is a cloud in all the colours there are. */
  cloud(p, { size = 1, y = 0.45, sound = true } = {}) {
    const g = this.g;
    COLOURS.forEach((color, i) => {
      const w = (i / COLOURS.length) * Math.PI * 2;
      g.fx.puff({ x: p.x + Math.sin(w) * 0.2 * size, y: p.y, z: p.z + Math.cos(w) * 0.2 * size }, { color, n: 2, size: 0.46 * size, y: y * (0.55 + 0.9 * ((i * 0.38) % 1)) * size, speed: 1.1, life: 0.75 });
    });
    g.fx.burst(p, 16, { y: y * size, tile: [TILE.spark, TILE.star], colors: COLOURS, size: 0.15, speed: 2.3, up: 1.1, life: 0.9 });
    if (sound) g.audio.sfx(["shift_1", "shift_2", "shift_3"], { pos: p, gain: 0.85 });
  }
}
