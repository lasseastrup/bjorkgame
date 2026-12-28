// The camera. Everybody poses, the child turns the picture by dragging, and the photograph drops out
// like a polaroid: a pencil drawing at first, until the colours come. The pictures are kept in the
// book (src/core/album.js), and the best ones hang on Mormor's wall (src/world/pinned.js).
import { whoIsOnIt } from "./words.js";
import { blob, icon } from "./icons.js";
import { clamp, damp, dampAngle, lerp, wrapAngle } from "../core/math.js";
import { TILE } from "../render/fx.js";

const POSES = [
  { id: "wave", mood: "happy" },
  { id: "cheer", mood: "joy" },
  { id: "sit", mood: "happy" },
  { id: "hop", mood: "joy" },
  { id: "hug", mood: "love" },
  { id: "hands", mood: "joy" },
  { id: "gasp", mood: "surprised" },
  { id: "cower", mood: "scared" },
];
const FLOAT = 0.65, // Boble hangs in the air over the others
  LENS = 38,
  CHEST = 0.7;
const LIGHT = [
  { id: "colour", name: "Farver" },
  { id: "pencil", name: "Blyant" },
  { id: "evening", name: "Aften", hour: 20.25 },
  { id: "night", name: "Nat", hour: 22.7 },
];
/** Where the friends stand, seen from the photographer: so far to the right of the hero, so far behind. */
const STAND = { muffin: [0.95, -0.25], mos: [-1.1, 0.35], prut: [1.85, -0.85], sol: [-0.72, -0.85], boble: [1.75, 0.65], fnug: [-1.75, 2.5], horn: [2.4, 2.3] };
/** The two big ones stand closer together when the picture is upright. */
const UPRIGHT = { fnug: [-1.2, 2.6], horn: [1.35, 3.1] };
/** How much room everybody takes up: half the width, and the height. */
const ROOM = { hero: [0.5, 1.4], muffin: [0.5, 1.1], mos: [0.65, 1.3], prut: [0.5, 1.2], sol: [0.6, 1.1], boble: [0.65, 2.1], fnug: [1.4, 3.3], horn: [1.15, 5] };
const HELLO = { muffin: "muffin_chirp_2", mos: "mos_giggle_2", prut: "prut_3", sol: "sol_dash_1", boble: "boble_blub_1", fnug: "fnug_sniff", horn: "cat_meow_2" };
const COLOUR = { muffin: "#ff8fc4", mos: "#8fc65a", sol: "#ffd23c", boble: "#a8ecf0", prut: "#ffb36b", fnug: "#eef6ff", horn: "#b88cf5" };

export const dated = (when) => new Date(when).toLocaleDateString("da-DK", { day: "numeric", month: "long" });
/** The part of the window that ends up in the picture. */
function crop(W, H) {
  const a = clamp(W / H, 0.75, 1.5),
    w = Math.min(W, H * a),
    h = w / a;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

export class Photo {
  constructor(ui, album) {
    this.ui = ui;
    this.album = album;
  }
  get g() {
    return this.ui.game;
  }
  open() {
    const g = this.g,
      p = g.player,
      t = document.createElement("template");
    t.innerHTML = `<div class="photo"><div class="finder"><i></i><i></i><i></i><i></i></div>
      <button class="round small" data-p="x" aria-label="Tilbage">${blob(6)}${icon("back")}</button>
      <div class="bar"><button class="round" data-p="friends" aria-label="Kald på vennerne">${blob(14)}${icon("heart")}<span>Venner</span></button>
      <button class="round" data-p="pose" aria-label="Skift stilling">${blob(9)}${icon("cheer")}<span>Stilling</span></button>
      <button class="round big shutter" data-p="snap" aria-label="Tag billede" autofocus>${blob(8)}${icon("camera")}</button>
      <button class="round light" data-p="light" aria-label="Skift lys">${blob(12)}<i class="colour"></i><span>Farver</span></button>
      <button class="round last" data-p="book" aria-label="Dine billeder">${blob(17)}${icon("book")}<span>Billeder</span></button></div></div>`;
    const n = (this.node = t.content.firstElementChild);
    n.addEventListener("click", (e) => this.click(e.target.closest("[data-p]")?.dataset.p));
    this.ui.e.hud.classList.add("away");
    g.hush();
    g.photo = true;
    this.t = 0;
    this.pose = -1;
    this.light = 0;
    this.draw = 0;
    this.busy = false;
    this.cast = [];
    this.free = p.lock();
    this.hour = g.mood.hour ?? null;
    this.zoom = g.input.zoom ?? 0;
    g.input.zoom = 0;
    this.near = [];
    // The hero turns round to the camera, and so does everybody close by
    for (const b of g.bodies) if (b.space === g.space.id && !b.hidden && b.on !== false && b !== g.muffin && b.dist(p.pos) < 9) this.near.push(b.actor), b.actor.lookAt?.(() => g.engine.camera.position);
    g.hero.lookAt(() => g.engine.camera.position);
    g.cam.manual = 9;
    this.dist = g.cam.distNow ?? 5;
    if (!g.space.outside) n.querySelector('[data-p="friends"]').hidden = true;
    this.prop = g.prop({ update: (dt) => this.update(dt) });
    this.ui.open(n, { pause: false, onClose: () => this.close() });
    this.last();
    this.turn = null;
    if (!p.ride) this.next(), this.seek(5);
    if (g.muffin.on && g.muffin.mode === "follow" && !p.ride) this.call(["muffin"], true);
  }
  close() {
    const g = this.g,
      home = g.story.home;
    g.photo = false;
    g.props.delete(this.prop);
    g.still = 1;
    g.cam.photo = null;
    g.cam.focusOn(6, 0);
    g.input.enabled = true;
    g.input.zoom = this.zoom;
    g.engine.post.u.uDraw.value = 0;
    g.engine.post.u.uInk.value = 1;
    if ((g.mood.hour ?? null) !== this.hour) (g.mood.hour = this.hour), (g.mood.snapLight = true);
    for (const a of this.near) a.lookAt?.(null);
    for (const m of this.cast) this.dismiss(m, home);
    this.cast = [];
    g.hero.lookAt(null);
    g.hero.stopGestures();
    g.hero.feel("happy");
    this.free();
    this.ui.e.hud.classList.remove("away");
  }
  dismiss(m, home = this.g.story.home) {
    const g = this.g;
    m.a.lookAt?.(null);
    m.a.stopGestures?.();
    m.b.held = m.b.always = false;
    if (m.id === "muffin") return void ((g.muffin.mode = "follow"), g.muffin.beside());
    g.fx.puff(m.b.pos, { color: COLOUR[m.id], n: 6, size: 0.7 });
    home.settle(m.id);
  }
  click(what) {
    const g = this.g;
    if (what === "x") return this.ui.close();
    if (what === "snap") return void g.sched.run(this.shoot());
    if (this.busy) return;
    if (what === "pose") return this.next();
    if (what === "light") return this.lamp();
    if (what === "friends") return this.everybody();
    if (what === "book") {
      this.ui.close(true);
      this.ui.toggleBook("photos");
    }
  }
  /** The next way to stand. */
  next() {
    const g = this.g,
      old = POSES[this.pose];
    this.pose = (this.pose + 1) % POSES.length;
    const now = POSES[this.pose];
    if (old) g.hero.release(old.id);
    if (now.id !== "hop") g.hero.gesture(now.id, { hold: true });
    g.hero.feel(now.mood);
    g.hero.hopStretch(0.6);
    this.ui.sfx("ui_tap");
    for (const m of this.cast) this.copy(m);
  }
  copy(m) {
    const now = POSES[this.pose < 0 ? 0 : this.pose];
    m.a.stopGestures?.();
    if (now.id === "cheer" || now.id === "wave") m.a.gesture?.(now.id, { hold: true });
    m.a.feel?.(now.mood);
    m.a.hopStretch?.(0.7);
  }
  lamp() {
    const g = this.g;
    do this.light = (this.light + 1) % LIGHT.length;
    while (LIGHT[this.light].hour && !g.space.outside);
    const l = LIGHT[this.light],
      b = this.node.querySelector(".light");
    b.querySelector("i").className = l.id;
    b.querySelector("span").textContent = l.name;
    g.mood.hour = l.hour ?? this.hour;
    g.mood.snapLight = true;
    this.ui.sfx("ui_paint");
  }
  /** "Come here, all of you!" (or, the second time, "thank you, off you go"). */
  everybody() {
    const g = this.g,
      home = g.story.home,
      away = this.cast.filter((m) => m.id !== "muffin");
    if (away.length) {
      for (const m of away) this.dismiss(m);
      this.cast = this.cast.filter((m) => m.id === "muffin");
      return this.ui.sfx("ui_back");
    }
    const who = Object.keys(STAND).filter((id) => id !== "muffin" && g.did(`home_${id}`) && home.lives?.[id]?.b?.space === "cellar");
    if (!who.length) {
      this.ui.sfx("ui_back");
      return this.ui.toast({ ic: "heart", text: "Ingen venner endnu", sub: "Find dem ude på øen!" });
    }
    this.seek(9);
    this.call(who);
  }
  /** Which side to see them from: a photographer steps aside when there is a fir tree in front of the lens. */
  seek(dist) {
    const g = this.g,
      P = g.player.pos,
      sp = g.space;
    if (!sp.outside) return;
    const inTheWay = (yaw) => {
      let n = 0;
      for (let t = 2.4; t < dist + 1; t += 0.8) {
        const x = P.x + Math.sin(yaw) * t,
          z = P.z + Math.cos(yaw) * t,
          y = g.world.ground.heightAt(x, z);
        // Whatever stands between the group and the lens: houses, parasols, and trees with their branches
        const eye = Math.max(y, P.y) + 1,
          room = (dist > 6 ? 2.2 : 0.8) * (1 - t / (dist + 1));
        let hit = false;
        sp.solids.near(x, z, 5, (q) => {
          if (q.y1 < eye || q.y0 > eye + 1) return;
          hit ||= q.shape ? q.shape.inside(x, eye, z) : Math.hypot(q.x - x, q.z - z) < (q.r ?? Math.max(q.hx, q.hz)) + room + (q.y1 - q.y0 > 4 ? 2.6 : 1.3);
        });
        if (hit) n += 1;
        n += clamp(y - P.y - 0.8, 0, 3) * 0.2;
      }
      return n;
    };
    const now = g.cam.yaw;
    let least = inTheWay(now);
    for (const o of [0.35, 0.7, 1.05, 1.4, 1.8, 2.2, 2.6, Math.PI])
      for (const yaw of [now + o, now - o]) {
        const n = inTheWay(yaw) + o * 0.12;
        if (n < least - 0.2) (least = n), (this.turn = wrapAngle(yaw));
      }
  }
  /** Everybody finds a place round the hero, the small ones in front. */
  call(who, quiet = false) {
    const g = this.g;
    who.forEach((id, i) => {
      const b = id === "muffin" ? g.muffin : g.story.home.lives[id].b,
        m = { id, b, a: b.actor, wait: quiet ? 0 : 0.12 + i * 0.16 };
      b.stop();
      if (id === "muffin") g.muffin.mode = "scene";
      else b.brain = null;
      b.held = b.always = true;
      if (id === "horn") m.a.curl = m.a.sit = 0;
      m.a.lookAt(() => g.engine.camera.position);
      this.cast.push(m);
    });
    this.line(quiet);
  }
  line(quiet) {
    const g = this.g,
      P = g.player.pos,
      sp = g.space,
      gr = g.world.ground,
      yaw = this.turn ?? g.cam.yaw,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      wide = g.cam.portrait ? 0.95 : 1.05;
    this.from = yaw;
    const taken = [{ x: P.x, z: P.z, r: 0.4 }];
    for (const m of this.cast) {
      const [side, back] = (g.cam.portrait && UPRIGHT[m.id]) || STAND[m.id],
        r = Math.min(1.1, m.a.radius ?? 0.4);
      let at = null;
      // Not in a wall, in the sea or down a cliff: closer, further out, or on the other side
      for (const [k, q, f] of [[1, 1, 0], [0.8, 1, 0.3], [1.2, 0.8, -0.3], [1, 1, 0.9], [-1, 1, 0.3], [-1.3, 0.9, 0.9], [1.5, 1, 1.2], [0.4, 1, 1.6]]) {
        const x = side * k * wide,
          b = back * q + f,
          o = { x: P.x + c * x - s * b, y: P.y, z: P.z - s * x - c * b };
        const y = sp.outside ? gr.heightAt(o.x, o.z) : P.y;
        if (Math.abs(y - P.y) > (ROOM[m.id][0] > 1 ? 2.2 : 1.1) || (sp.outside && sp.water(o.x, o.z) > y + 0.12)) continue;
        const was = { x: o.x, z: o.z };
        o.y = y;
        sp.solids.push(o, r * 0.8, 0.6);
        if (Math.hypot(o.x - was.x, o.z - was.z) > 0.45) continue;
        if (taken.some((t) => Math.hypot(t.x - o.x, t.z - o.z) < (t.r + r) * 0.62)) continue;
        at = o;
        break;
      }
      m.away = !at;
      if (!at) {
        m.b.hidden = true;
        m.a.shown = false;
        continue;
      }
      taken.push({ x: at.x, z: at.z, r });
      m.b.hidden = false;
      m.x = at.x;
      m.y = at.y;
      m.z = at.z;
      m.t = -(quiet ? 0 : m.wait || 0.05);
      m.up = 0;
      m.come = !quiet;
      if (quiet) this.arrive(m);
      else m.a.shown = false;
    }
  }
  arrive(m) {
    const g = this.g;
    m.t = Math.max(0, m.t);
    m.b.place(m.x, m.z, g.cam.yaw, g.space.outside ? null : m.y, g.space.id);
    m.a.shown = true;
    this.copy(m);
    if (!m.come) return;
    m.come = false;
    m.jump = 0.35;
    g.fx.puff(m.b.pos, { color: COLOUR[m.id], n: 9, size: 0.8, y: 0.3 });
    if (m.id !== "muffin") g.fx.burst(m.b.pos, 8, { y: 0.8, tile: [TILE.star, TILE.heart], size: 0.16, speed: 2, color: COLOUR[m.id], add: 0.4 });
    g.audio.sfx(HELLO[m.id], { pos: m.b.pos, gain: 0.8, ...(m.id === "horn" ? { rate: 0.5 } : {}) });
  }
  update(dt) {
    const g = this.g,
      p = g.player,
      I = g.input,
      cam = g.cam;
    this.t += dt;
    // Turning and zooming: drag, two fingers, the wheel, the stick or the arrows
    I.enabled = I.mode !== "touch";
    cam.manual = 9;
    if (I.drag.size > 1) {
      const [a, b] = [...I.drag.values()],
        d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch) I.zoom = clamp((I.zoom ?? 0) - (Math.log(d / this.pinch) || 0) * 1.2, -1, 1);
      this.pinch = d;
      I.look.x = I.look.y = 0;
    } else this.pinch = 0;
    if (this.turn !== null) {
      cam.yaw = dampAngle(cam.yaw, this.turn, 4.5, dt);
      if (I.drag.size || I.move.x || Math.abs(wrapAngle(cam.yaw - this.turn)) < 0.02) this.turn = null;
    }
    cam.yaw -= I.move.x * dt * 1.5;
    cam.pitch = clamp(cam.pitch + I.move.y * dt * 0.9, -0.12, 1.15);
    if (this.t < 0.5 && !p.ride) cam.pitch = damp(cam.pitch, 0.1, 6, dt);
    const here = this.cast.filter((m) => !m.away && m.a.shown),
      big = here.some((m) => m.id === "fnug" || m.id === "horn"),
      now = this.frame(here),
      view = (cam.photo ??= { ...now, fov: LENS });
    for (const k of ["dist", "side", "aim"]) view[k] = damp(view[k], now[k], 5, dt);
    cam.focusOn(Math.max(1, cam.distNow), big ? 0.25 : 0.6);
    // Everybody keeps looking at the lens
    if (!p.ride) p.yaw = dampAngle(p.yaw, cam.yaw, 9, dt);
    for (const m of this.cast) {
      if (m.away) continue;
      if (m.t < 0 && (m.t += dt) >= 0) this.arrive(m);
      if (m.t < 0) continue;
      m.a.yaw = dampAngle(m.a.yaw, cam.yaw, 8, dt);
      if (m.id === "horn") m.a.gentle = 3; // his head down with the others, or the horns stick out of the picture
      m.a.yawGoal = null;
      if (m.jump > 0 && !this.top) m.jump = Math.max(0, m.jump - dt);
      m.b.pos.set(m.x, m.y + (m.id === "boble" ? FLOAT : 0) + (m.jump > 0 ? Math.sin((m.jump / 0.35) * Math.PI) * 0.45 : 0) + (this.up ?? 0) * (big && (m.id === "fnug" || m.id === "horn") ? 0.5 : 1), m.z);
    }
    if (this.up !== undefined && !p.ride) p.vel.set(0, 0, 0), (p.pos.y = this.floor + this.up);
    // Seen from quite another side? Then they change places
    if (this.turn === null && !I.drag.size && !I.move.x && !this.busy && this.cast.length && Math.abs(wrapAngle(cam.yaw - this.from)) > 0.85) this.line(this.cast.length === 1);
    this.draw = damp(this.draw, LIGHT[this.light].id === "pencil" ? 1 : 0, 6, dt);
    g.engine.post.u.uDraw.value = this.draw > 0.995 ? 1 : this.draw < 0.005 ? 0 : this.draw;
    g.engine.post.u.uInk.value = 1 + 0.7 * this.draw; // a harder pencil: the picture will be seen small
  }
  /** How far back, how much to one side and how high to aim, so that everybody is inside the picture. */
  frame(here) {
    const g = this.g,
      cam = g.cam,
      P = g.player.pos,
      s = Math.sin(cam.yaw),
      c = Math.cos(cam.yaw),
      up = cam.portrait,
      cut = crop(innerWidth, innerHeight),
      half = Math.tan((LENS * Math.PI) / 360) * (up ? 1.32 : 1), // an upright window opens the lens (see camera.js)
      tall = Math.atan((half * cut.h) / innerHeight),
      wide = (half * cut.w * 0.94) / innerHeight,
      feet = up ? 0.8 : 0.5, // in a wide window the buttons are where the feet would be
      far = Math.hypot(cam.pos.x - P.x, cam.pos.z - P.z),
      rise = clamp((cam.pos.y - P.y - CHEST) / Math.max(1, far), -0.3, 1);
    // For each: to the right, behind, half the width, feet, top
    const all = [[0, 0, ROOM.hero[0], 0, ROOM.hero[1]]];
    for (const m of here) {
      const x = m.x - P.x,
        z = m.z - P.z,
        y = m.y - P.y;
      all.push([x * c - z * s, -(x * s + z * c), ROOM[m.id][0], y, y + ROOM[m.id][1]]);
    }
    const side = (Math.min(...all.map((a) => a[0] - a[2])) + Math.max(...all.map((a) => a[0] + a[2]))) / 2;
    let dist = here.length ? 4.6 : 4,
      eye = 0,
      lo = 0,
      hi = 0;
    for (; dist < 15; dist += 0.2) {
      eye = CHEST + rise * dist;
      lo = Math.max(...all.map((a) => Math.atan2(a[4] - eye, dist + a[1]))) - tall * 0.88;
      hi = Math.min(...all.map((a) => Math.atan2(a[3] - eye, dist + a[1]))) + tall * feet;
      if (lo <= hi && all.every((a) => Math.abs(a[0] - side) + a[2] <= (dist + a[1]) * wide)) break;
    }
    return { dist, side, height: CHEST, aim: eye + Math.tan(lerp(lo, hi, 0.4)) * dist };
  }
  *shoot() {
    const g = this.g,
      n = this.node;
    if (this.busy) return;
    this.busy = true;
    n.classList.add("busy");
    try {
      if (POSES[this.pose]?.id === "hop" && g.player.grounded && !g.player.ride) {
        // One, two, three, jump! The picture is taken where everybody is highest
        this.floor = g.player.pos.y;
        g.audio.sfx(["jump_1", "jump_2"]);
        g.hero.gesture("cheer", { hold: true });
        for (const m of this.cast) if (m.id !== "horn") m.a.gesture?.("cheer", { hold: true }); // he would duck first
        let t = 0;
        yield (dt) => {
          t += dt;
          this.up = 0.85 * Math.sin(Math.min(1, t / 0.3) * Math.PI * 0.5);
          return t > 0.3;
        };
      }
      g.still = 0;
      let shot = null,
        done = false;
      yield 0.03;
      const c = crop(innerWidth, innerHeight),
        words = whoIsOnIt(g, c.w / c.h);
      g.engine.snapshot((b) => this.develop(b, words).then((p) => ((shot = p), (done = true)), () => (done = true)));
      g.audio.sfx("shutter", { vary: 0 });
      n.classList.add("flash");
      yield 0.12;
      n.classList.remove("flash");
      let t = 0;
      yield (dt) => (t += dt) > 0.7 && (done || t > 6);
      g.still = 1;
      if (this.up !== undefined) {
        let k = 0;
        const top = this.up;
        yield (dt) => ((k += dt / 0.28), (this.up = Math.max(0, top * (1 - k * k))), k >= 1);
        this.up = undefined;
        g.audio.sfx("land_soft_1");
        g.hero.release("cheer");
        for (const m of this.cast) m.a.release?.("cheer");
        g.hero.hopStretch(-0.8);
      }
      if (shot && n.isConnected) yield* this.show(shot);
    } finally {
      this.up = undefined;
      g.still = 1;
      this.busy = false;
      n.classList.remove("busy", "flash");
    }
  }
  /** From the canvas to the album. */
  async develop(b, words) {
    const img = await createImageBitmap(b),
      r = crop(img.width, img.height),
      k = Math.min(1, 1400 / Math.max(r.w, r.h)),
      c = document.createElement("canvas");
    c.width = Math.round(r.w * k);
    c.height = Math.round(r.h * k);
    c.getContext("2d").drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    img.close?.();
    const out = await new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("no picture"))), "image/jpeg", 0.88));
    return this.album.add(out, c.width / c.height, words);
  }
  /** A picture that belongs to a story: `click` takes it and keeps it, `look` lets everybody see it. */
  tale() {
    const g = this.g,
      t = document.createElement("template");
    t.innerHTML = `<div class="photo tale"><div class="finder"><i></i><i></i><i></i><i></i></div></div>`;
    const n = t.content.firstElementChild,
      fast = () => g.fast || g.rush > 1,
      c = crop(innerWidth, innerHeight),
      f = n.firstElementChild;
    f.style.width = `${c.w}px`;
    f.style.height = `${c.h}px`;
    let shot = null;
    if (!fast()) this.ui.root.append(n);
    const film = this;
    return {
      *click(words) {
        if (fast()) return;
        let done = false;
        g.still = 0;
        try {
          yield 0.03;
          g.engine.snapshot((b) => film.develop(b, words).then((p) => ((shot = p), (done = true)), () => (done = true)));
          g.audio.sfx("shutter", { vary: 0 });
          n.classList.add("flash");
          yield 0.12;
          n.classList.remove("flash");
          f.remove();
          let t = 0;
          yield (dt) => (t += dt) > 0.8 && (done || t > 5);
        } finally {
          g.still = 1;
        }
      },
      *look(seconds) {
        if (!shot || fast()) return;
        const e = document.createElement("div");
        e.className = `snap ${shot.aspect < 1 ? "tall" : ""}`;
        e.innerHTML = `<img src="${shot.url}" alt="" style="aspect-ratio:${shot.aspect}" /><b>${shot.words}</b>`;
        n.append(e);
        yield seconds;
        e.classList.add("down");
        film.ui.sfx("ui_page_2");
        yield 0.45;
      },
      close: () => n.remove(),
    };
  }
  /** The polaroid slides out, gets its colours, and flies into the book. */
  *show(shot) {
    const c = document.createElement("button");
    c.className = `snap ${shot.aspect < 1 ? "tall" : ""}`;
    c.setAttribute("aria-label", "Dit billede");
    c.innerHTML = `<img src="${shot.url}" alt="" style="aspect-ratio:${shot.aspect}" /><b class="${shot.words.length > 18 ? "long" : ""}">${shot.words || dated(shot.when)}</b>`;
    let ok = false;
    c.onclick = (e) => (e.stopPropagation(), (ok = true));
    this.node.append(c);
    let t = 0;
    yield (dt) => (t += dt) > 3.6 || (ok && t > 0.5) || !this.node.isConnected;
    const to = this.node.querySelector(".last").getBoundingClientRect(),
      r = c.getBoundingClientRect();
    c.style.setProperty("--x", `${to.left + to.width / 2 - r.left - r.width / 2}px`);
    c.style.setProperty("--y", `${to.top + to.height / 2 - r.top - r.height / 2}px`);
    c.classList.add("home");
    this.ui.sfx("ui_page_2");
    yield 0.45;
    c.remove();
    this.last(true);
  }
  /** The button to the album wears the newest picture. */
  last(pop) {
    const b = this.node.querySelector(".last"),
      p = this.album.list[0];
    b.hidden = !this.g.bookOwned;
    b.querySelector("img")?.remove();
    if (p) b.insertAdjacentHTML("beforeend", `<img src="${p.url}" alt="" />`);
    if (pop) b.classList.remove("pop"), void b.offsetWidth, b.classList.add("pop");
  }
}

/** The picture in its white frame, ready for Mormor in the real world: share sheet on a tablet, a file elsewhere. */
export async function keepPhoto(p) {
  const img = await createImageBitmap(p.blob),
    m = Math.round(Math.max(img.width, img.height) * 0.045),
    foot = m * 3.4,
    c = document.createElement("canvas");
  c.width = img.width + m * 2;
  c.height = img.height + m + foot;
  const x = c.getContext("2d");
  x.fillStyle = "#fffdf6";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, m, m);
  x.fillStyle = "#4a3426";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const day = `${dated(p.when)} ${new Date(p.when).getFullYear()}`;
  x.font = `700 ${m * 1.35}px Grandstander, sans-serif`;
  x.fillText(p.words || `Pote & magi · ${day}`, c.width / 2, img.height + m + foot * (p.words ? 0.4 : 0.52), img.width);
  if (p.words) {
    x.font = `600 ${m * 0.72}px Grandstander, sans-serif`;
    x.globalAlpha = 0.65;
    x.fillText(`Pote & magi · ${day}`, c.width / 2, img.height + m + foot * 0.79);
    x.globalAlpha = 1;
  }
  const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92)),
    file = new File([b], `pote-og-magi-${new Date(p.when).toISOString().slice(0, 10)}.jpg`, { type: "image/jpeg" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e?.name === "AbortError") return; // they changed their mind
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
