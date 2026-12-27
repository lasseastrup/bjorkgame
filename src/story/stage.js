// A small scene in the house where the child does something itself: hands, things in them, and one button at a time.
import { against, beat, damp, over, smooth, v3, want, wrapAngle, TILE } from "./kit.js";
import { QUIET } from "./care.js";

const palmOf = (j) => j.userData.rest.clone().normalize().multiplyScalar(0.045);

export class Stage {
  constructor(house) {
    this.house = house;
    this.g = house.g;
    this.off = [];
  }
  get room() {
    return this.house.room;
  }
  get space() {
    return this.house.id ?? "house";
  }
  /** All places are given as seen from the middle of the ground floor. */
  at(x, y, z) {
    return this.house.at(x, y, z);
  }
  /**
   * A picture: where the child stands [x, z, yaw, y], where Muffin is (null: somewhere else), and where the lens is.
   * `tall`: the same for a phone held upright; without it the lens goes `back`. `still`: the feet stand on something that is only there now.
   */
  frame({ hero, muffin, cam, look, fov = 40, blur = 0.35, back = 1.45, tall = null, still = false, time = 0 }) {
    const g = this.g,
      m = g.muffin,
      p = g.player,
      turn = this.house.turn ?? 0, // how the whole stage is turned
      set = (who, [x, z, yaw, y]) => {
        const q = this.at(x, y ?? 0, z);
        who.place(q.x, q.z, (yaw ?? 0) + turn, y === undefined && this.house.outdoors ? null : q.y, this.space);
      };
    if (g.cam.portrait) {
      cam = tall?.cam ?? g.cam.back(cam, look, back);
      look = tall?.look ?? look;
      fov = tall?.fov ?? fov;
    }
    const from = this.at(...cam),
      to = this.at(...look);
    if (hero) {
      this.moved = true;
      p.aloft = false;
      set(p, hero);
      p.aloft = still ? "still" : false;
    }
    if (m.on && muffin !== undefined) {
      m.up = 0;
      m.from = null;
      m.actor.scaleNow = m.size;
      m.held = false;
      set(m, muffin ?? [0, 0, 0, -30]);
      m.held = !muffin || !!muffin[4];
    }
    if (time) g.sched.run(g.cam.move(from, to, { fov, time }));
    else g.cam.cut(from, to, fov);
    if (blur && !time) g.cam.film(from.distanceTo(to), blur);
    return this;
  }
  /** Everything between the first picture and the last; afterwards all is as before, and we stand where we came from. */
  *play(gen) {
    const g = this.g,
      m = g.muffin,
      p = g.player,
      h = this.house;
    if (h.playing) return;
    h.playing = true;
    const free = p.lock();
    g.button = QUIET;
    m.mode = "scene";
    g.brush.away = true;
    this.off = [];
    this.stays = null; // where Muffin is afterwards, when it is not beside the child
    const from = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw };
    try {
      yield* gen;
    } finally {
      for (const f of this.off) f();
      this.off = [];
      if (this.moved) p.place(from.x, from.z, this.moved === true ? from.yaw : this.moved, from.y);
      this.moved = false;
      g.hero.hand("L", null).hand("R", null);
      g.hero.stoop = 0;
      g.hero.lookAt(null);
      g.hero.tilt.set(0, 0, 0);
      g.hero.stopGestures();
      g.brush.away = false;
      g.button = null;
      g.engine.post.dim = 1;
      want(g, null);
      p.aloft = false;
      m.held = false;
      m.mode = "follow";
      m.actor?.lookAt(null);
      if (m.on) m.beside();
      if (m.on && this.stays) {
        const q = this.at(this.stays[0], this.stays[3], this.stays[1]);
        m.place(q.x, q.z, this.stays[2], q.y, this.space);
      }
      this.stays = null;
      g.cam.release(g.fast ? 0 : 1.1);
      g.cam.focusOn(6, 0);
      free();
      h.playing = false;
    }
  }
  /** Through the air in an arc, to [x, z, yaw, y]. */
  *leap([x, z, yaw, y = 0], { time = 0.5, height = 0.5 } = {}) {
    const g = this.g,
      p = g.player,
      from = p.pos.clone(),
      to = this.at(x, y, z),
      y0 = p.yaw;
    this.moved = true;
    p.aloft = true;
    g.hero.stopGestures();
    g.audio.sfx(["jump_1", "jump_2"], { pos: from });
    g.hero.hopStretch(1.2);
    yield* over(beat(g, time), (t) => {
      p.pos.lerpVectors(from, to, t);
      p.pos.y += Math.sin(Math.PI * t) * height;
      p.yaw = y0 + wrapAngle(yaw - y0) * smooth(0, 0.8, t);
    });
    g.hero.land(1);
    p.place(to.x, to.z, yaw, to.y);
    p.aloft = "still";
  }
  against(k, haze) {
    this.off.push(against(this.g, k, haze));
  }
  /** Something that happens in every picture until the scene is over (or the returned function is called). */
  each(fn) {
    const q = { update: fn };
    this.g.props.add(q);
    const off = () => this.g.props.delete(q);
    this.off.push(off);
    return off;
  }
  /** A thing that is here only as long as the scene lasts. */
  put(mesh, x, y, z) {
    this.g.root.add(mesh);
    if (x !== undefined) mesh.position.copy(this.at(x, y, z));
    this.off.push(() => mesh.removeFromParent());
    return mesh;
  }
  /** Something in a hand, turned the way we want it and not the way the arm happens to lie. `pose(where the palm is, dt)`. */
  carry(mesh, side, pose) {
    const g = this.g,
      j = g.hero.j[`hand${side}`],
      palm = palmOf(j);
    g.root.add(mesh);
    const q = v3(0, 0, 0),
      stop = this.each((dt) => pose(q.copy(palm).applyMatrix4(j.matrixWorld), dt)),
      drop = () => (stop(), mesh.removeFromParent());
    this.off.push(drop);
    return drop;
  }
  /** A number that glides to where it is told to be: { v, to }. */
  glide(v = 0, rate = 7) {
    const q = { v, to: v, rate };
    this.each((dt) => (q.v = damp(q.v, q.to, q.rate, dt)));
    return q;
  }
  see(...actors) {
    for (const a of actors) a?.lookAt(() => this.g.engine.camera.position);
  }
  drops(p, n = 12, speed = 1.6, color = "#cfeaff") {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        v = speed * (0.4 + 0.6 * Math.random());
      this.g.fx.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v * 0.6, vy: v * 1.2, vz: Math.sin(a) * v * 0.6, g: 7, life: 0.9, size: 0.05 + Math.random() * 0.05, tile: TILE.drop, color });
    }
  }
  bubble(p, size = 0.1) {
    this.g.fx.add({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.3, vy: 0.35 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.3, g: -0.1, life: 1.6 + Math.random(), size: size * (0.6 + Math.random()), tile: TILE.bubble, sway: 0.5 });
  }
}
