// Paper on top of the painted world: buttons, speech, title, storybook. Everything a child
// must understand is shown with a picture and spoken; the words are there to be read along.
import { icon, blob, HAIR, PICK } from "./icons.js";
import { LOOK, BLINK } from "../actors/cast.js";
import { cleanName } from "../core/save.js";
import { clamp, smooth } from "../core/math.js";
import { Book } from "./book.js";
import { Photo } from "./photo.js";
import { Album } from "../core/album.js";
import { stamped } from "../core/load.js";
import { screenful, isApple, isTouch } from "../core/device.js";

const el = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
/** A picture that is still being made. */
const a_face = (img, promise) => void promise?.then((src) => src && (img.src = src));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export class UI {
  constructor(root, { base, save }) {
    this.root = root;
    this.base = base;
    this.save = save;
    this.game = null;
    root.innerHTML = `
      <div class="hud" hidden>
        <div class="top left">
          <div class="meter" title="Stjernestøv"><div class="bowl"><i></i></div>${icon("brush")}</div>
          <div class="friends"></div>
        </div>
        <div class="goal" hidden></div>
        <div class="side">
          <button class="round post" data-k="post" aria-label="Postkassen" hidden>${blob(10)}${icon("postkasse")}</button>
          <button class="round call" data-k="hq" aria-label="Hovedkvarteret" hidden>${blob(11)}${icon("muffinhus")}</button>
        </div>
        <div class="top right">
          <button class="round small" data-k="shell" aria-label="Ring til Mormor" hidden>${blob(4)}${icon("shell")}</button>
          <button class="round small" data-k="book" aria-label="Bogen" hidden>${blob(5)}${icon("book")}</button>
          <button class="round small" data-k="pause" aria-label="Pause">${blob(6)}${icon("pause")}</button>
        </div>
        <div class="stick"><i></i></div>
        <div class="pad">
          <button class="round" data-k="bush" aria-label="Busk" hidden>${blob(7)}${icon("bush")}<b></b></button>
          <button class="round big" data-k="act" aria-label="Gør noget" hidden>${blob(8)}<span class="face">${icon("brush")}</span><b></b></button>
          <button class="round" data-k="jump" aria-label="Hop">${blob(9)}${icon("jump")}<b></b></button>
          <button class="round power" data-k="power" aria-label="Monsterfløjten" hidden>${blob(12)}<svg class="left" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" pathLength="100" /></svg>${icon("floejte")}</button>
        </div>
        <div class="who" hidden></div>
        <div class="spot"><div>${blob(3)}<span></span></div></div>
        <div class="danger"></div>
      </div>
      <div class="bars"></div>
      <button class="skip" hidden aria-label="Spring over">${icon("skip")}<span>Spring over</span></button>
      <div class="speech" hidden><div class="who"><img alt="" /><span></span></div><p></p></div>
      <div class="answers" hidden></div>
      <div class="choices" hidden></div>
      <div class="card" hidden></div>
      <div class="credits" hidden></div>
      <div class="lyric" hidden></div>
      <div class="toasts"></div>
      <div class="hint" hidden></div>
      <div class="pages"></div>
      <div class="load"><div class="pot">${icon("brush")}</div><div class="track"><i></i></div><p>Øen bliver tegnet …</p></div>`;
    const q = (s) => root.querySelector(s);
    this.e = {
      hud: q(".hud"), meter: q(".meter i"), meterBox: q(".meter"), friends: q(".friends"), goal: q(".goal"), stick: q(".stick"), act: q('[data-k="act"]'), jump: q('[data-k="jump"]'), bush: q('[data-k="bush"]'), post: q('[data-k="post"]'), hq: q('[data-k="hq"]'), power: q('[data-k="power"]'), monsters: q(".hud .who"), shell: q('[data-k="shell"]'), book: q('[data-k="book"]'), pause: q('[data-k="pause"]'),
      spot: q(".spot"), spotIn: q(".spot span"), danger: q(".danger"), bars: q(".bars"), skip: q(".skip"), speech: q(".speech"), text: q(".speech p"), who: q(".speech .who span"), face: q(".speech .who img"), choices: q(".choices"), answers: q(".answers"), card: q(".card"), toasts: q(".toasts"), hintBox: q(".hint"), pages: q(".pages"), load: q(".load"), track: q(".load .track i"), credits: q(".credits"), lyric: q(".lyric"),
    };
    this.actIcon = "";
    this.shown = new Map();
    this.bind();
    this.applySettings();
    this.book = new Book(this);
    this.album = new Album();
    this.camera = new Photo(this, this.album);
  }
  bind() {
    for (const b of this.root.querySelectorAll("[data-k]")) {
      const k = b.dataset.k;
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        b.classList.add("on");
        try {
          b.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic pointers cannot be captured.
        }
        this.game?.input.setMode(e.pointerType === "touch" ? "touch" : "keys");
        this.game?.audio.unlock();
        this.game?.input.press(k);
      });
      const up = () => {
        b.classList.remove("on");
        this.game?.input.release(k);
      };
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    }
    // The ring that shows which button is chosen is for those who steer with keys or a gamepad
    addEventListener("keydown", (e) => /^(Tab|Arrow|Enter)/.test(e.key) && (this.root.dataset.ring = "1"), { capture: true });
    addEventListener("pointerdown", () => delete this.root.dataset.ring, { capture: true });
    this.e.skip.addEventListener("click", () => this.game?.skipScene());
    this.e.speech.addEventListener("pointerdown", () => this.game?.skipLine());
    // (A finger only counts as "somebody wants sound" when it is lifted again)
    for (const e of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(e, () => this.game?.audio.unlock(), { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.game?.audio.suspend(true);
        if (this.playing && !this.game.cutscene && !this.paper) this.togglePause(true);
      } else this.game?.audio.suspend(false);
    });
  }
  sfx(id, o) {
    this.game?.audio.sfx(id, { gain: 0.7, ...o });
  }
  /** The address of somebody's portrait. */
  img(who) {
    return stamped(`${this.base}img/${who}.webp`, this.base);
  }
  loading(k) {
    this.e.track.style.transform = `scaleX(${k})`;
    if (k >= 1 || k === null) {
      this.e.load.classList.add("gone");
      setTimeout(() => (this.e.load.hidden = true), 900);
    }
  }
  applySettings() {
    const s = this.save.settings;
    this.root.classList.toggle("notext", !s.text);
    this.game?.audio.setVolumes({ music: s.music, sfx: s.sfx, voice: s.voice });
    if (this.game) this.game.input.lookSpeed = s.look;
  }

  // --- Playing -------------------------------------------------------------------------------
  show(on) {
    this.playing = on;
    this.e.hud.hidden = !on;
    if (on) this.friends(this.game.state.friends);
  }
  /** Called every frame: only touches the page when something has changed. */
  set(node, key, value, fn) {
    const id = node._id ?? (node._id = (this.ids = (this.ids ?? 0) + 1)),
      k = id + key;
    if (this.shown.get(k) === value) return;
    this.shown.set(k, value);
    fn(value);
  }
  /** How far up a sign must move to float over the child's head and not cover it: there may be a new hat on it. x, y: the middle of its lower edge, in pixels. */
  overHead(x, y) {
    const g = this.game,
      p = g.player;
    if (!g.hero.shown || p.bush) return 0;
    const cam = g.engine.camera,
      v = (this._h ||= g.focus.clone()).set(p.pos.x, p.pos.y + (g.story.hat ? 1.38 : 1.16), p.pos.z),
      metre = (innerHeight * cam.projectionMatrix.elements[5]) / 2 / Math.max(0.5, v.distanceTo(cam.position)),
      half = this.signSize() / 2;
    v.project(cam);
    const top = (0.5 - v.y * 0.5) * innerHeight,
      beside = Math.abs(x - (v.x * 0.5 + 0.5) * innerWidth) / (half + 0.26 * metre),
      under = (y - half * 2 - top) / (0.6 * metre); // over 1: the sign lies lower than the face
    return Math.max(0, y - top) * smooth(1, 0.72, beside) * smooth(1, 0.6, under);
  }
  /** Reading it asks the browser to lay out the page: once for every size of the window is enough. */
  signSize() {
    const k = `${innerWidth}x${innerHeight}`;
    if (this._sign?.k !== k) this._sign = { k, w: this.e.spot.firstElementChild.offsetWidth };
    return this._sign.w;
  }
  update(dt, g) {
    this.set(document.body, "cursor", !!this.paper || !g.input.locked, () => {});
    if (!this.playing) return;
    const e = this.e,
      p = g.player,
      cut = !!g.cutscene;
    this.set(e.hud, "cut", cut || !!this.paper, (v) => e.hud.classList.toggle("away", v));
    this.set(e.hud, "solo", !!g.button?.solo, (v) => e.hud.classList.toggle("solo", v)); // one button, and nothing else to look at
    this.set(e.hud, "mode", g.input.mode, (v) => {
      this.root.dataset.mode = v;
      this.keyLabels(v);
    });
    this.set(e.meter, "h", Math.round(g.brushFull * 50) / 50, (v) => {
      e.meter.style.transform = `scaleY(${v})`;
      e.meterBox.classList.toggle("full", v >= 1);
    });
    this.set(e.meterBox, "own", g.brush.owned, (v) => (e.meterBox.hidden = !v));
    this.set(e.shell, "own", !!g.shell, (v) => (e.shell.hidden = !v));
    this.set(e.book, "own", !!g.bookOwned, (v) => (e.book.hidden = !v));
    const hq = g.story.hq,
      pw = g.story.powers;
    this.set(e.post, "own", !p.ride && !hq?.hunt && !!g.story.post?.waiting, (v) => (e.post.hidden = !v)); // there is something in the letterbox
    this.set(e.hq, "own", !p.ride && !!hq?.waiting, (v) => (e.hq.hidden = !v)); // the alarm rings
    this.set(e.hq, "out", !!hq?.hunt, (v) => e.hq.classList.toggle("calm", v));
    // The monster whistle, and how much is left of what has been asked for
    this.set(e.power, "own", !!pw && !cut && (pw.ready || !!pw.on), (v) => ((e.power.hidden = !v), v || this.powers(null)));
    this.set(e.power, "ic", pw?.on ? pw.on.H.power.icon : "floejte", (v) => (e.power.querySelector("svg.ic").outerHTML = icon(v)));
    this.set(e.power, "left", Math.round((pw?.left ?? 0) * 100), (v) => ((e.power.querySelector("circle").style.strokeDasharray = `${v} 200`), e.power.classList.toggle("on", v > 0)));
    // The big button
    const a = g.button ?? (p.ride && !cut ? g.rideAct : null) ?? (!cut && p.free ? g.near : null);
    const snow = !a && p.powers.snow && g.snowTarget?.();
    const boo = !a && p.bush && !cut && !!g.booTarget;
    const ic = boo ? "talk" : a ? a.icon : snow ? "snow" : g.brush.owned && !p.bush && !p.ride ? "brush" : "";
    this.set(e.act, "icon", ic, (v) => {
      e.act.hidden = !v;
      if (v) e.act.querySelector(".face").innerHTML = icon(v);
    });
    this.set(e.act, "ctx", !!a || !!snow || boo, (v) => e.act.classList.toggle("ctx", v));
    this.set(e.act, "label", boo ? "BØH!" : (a?.label ?? ""), (v) => (e.act.querySelector("b").textContent = v));
    this.set(e.bush, "own", !!g.canBush && !p.swimming && !p.ride, (v) => (e.bush.hidden = !v));
    this.set(e.bush, "act", p.bush, (v) => e.bush.classList.toggle("ctx", v));
    this.set(e.bush, "pulse", (g.danger ?? 0) > 0.15 && !p.bush && !cut, (v) => e.bush.classList.toggle("pulse", v));
    this.set(e.jump, "ride", !!p.ride, (v) => e.jump.querySelector("svg.ic").outerHTML !== "" && (e.jump.querySelector("svg.ic").outerHTML = icon(v ? "fly" : "jump")));
    e.danger.style.opacity = cut ? 0 : clamp((g.danger ?? 0) - 0.25) * 0.8;
    // A picture floating over what the button will do
    // (an apple may have rolled away since the button was chosen, a moment ago: then there is no place)
    let show = false;
    const q = typeof a?.pos === "function" ? a.pos() : a?.pos;
    if (q) {
      const v = (this._v ||= g.focus.clone()).set(q.x, (q.y ?? p.pos.y) + (a.h ?? 1), q.z).project(g.engine.camera);
      if (v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9) {
        show = true;
        const bob = Math.sin(g.time * 4) * 4,
          x = (v.x * 0.5 + 0.5) * innerWidth,
          y = (0.5 - v.y * 0.5) * innerHeight;
        e.spot.style.transform = `translate(${x.toFixed(1)}px, ${(y - this.overHead(x, y) + bob).toFixed(1)}px)`;
        this.set(e.spot, "ic", a.icon, (n) => (e.spotIn.innerHTML = icon(n)));
      }
    }
    this.set(e.spot, "show", show, (v) => e.spot.classList.toggle("show", v));
    // Thumb stick
    const s = g.input.stick;
    this.set(e.stick, "on", s.active, (v) => e.stick.classList.toggle("show", v));
    if (s.active) {
      const R = g.input.stickRadius;
      e.stick.style.transform = `translate(${s.x0}px, ${s.y0}px)`;
      e.stick.style.setProperty("--r", `${R}px`);
      e.stick.firstElementChild.style.transform = `translate(${s.x * R}px, ${s.y * R}px)`;
    }
    this.book.update?.(dt);
  }
  keyLabels(mode) {
    const L = { keys: { jump: "Mellemrum", bush: "C", act: "E", shell: "H", book: "M", pause: "P", post: "T", hq: "R", power: "G" }, pad: { jump: "A", act: "X", bush: "Y", post: "LT" }, touch: {} }[mode] ?? {};
    for (const k of ["jump", "bush"]) this.e[k].querySelector("b").textContent = L[k] ?? "";
    this.e.act.dataset.key = L.act ?? "";
    this.e.shell.dataset.key = L.shell ?? "";
    this.e.book.dataset.key = L.book ?? "";
    this.e.pause.dataset.key = L.pause ?? "";
    for (const k of ["post", "hq", "power"]) this.e[k].dataset.key = L[k] ?? "";
    this.e.jump.dataset.key = "";
  }
  friends(f, fresh) {
    const list = ["muffin", "mos", "sol", "boble", "prut", "fnug", "horn"];
    this.e.friends.innerHTML = list.map((id) => `<span class="${f[id] ? "got" : ""} ${fresh === id ? "new" : ""}" style="--c:${FRIEND[id].color}">${f[id] ? `<img src="${this.img(id)}" alt="${FRIEND[id].name}" />` : "<i>?</i>"}</span>`).join("");
    this.e.friends.hidden = !f.muffin;
  }
  /** The little sign at the top: a picture and dots to fill. */
  goal(o) {
    const e = this.e.goal;
    if (!o || !o.icon || o.silent) {
      e.hidden = true;
      return;
    }
    const n = o.total ?? 0,
      c = o.count ?? 0;
    e.hidden = false;
    e.innerHTML = `${blob(11, { w: 200, h: 60, r: 0.35 })}${icon(o.icon)}${n > 1 ? `<span class="dots">${Array.from({ length: n }, (_, i) => `<i class="${i < c ? "on" : ""} ${i === c - 1 ? "new" : ""}">${icon(o.icon)}</i>`).join("")}</span>` : ""}${o.text ? `<span class="txt">${esc(o.text)}</span>` : ""}`;
  }

  // --- Speech ------------------------------------------------------------------------------------
  line({ who, words, voice, times, duration, far, face }) {
    const e = this.e;
    e.speech.hidden = false;
    e.speech.classList.toggle("far", !!far);
    e.speech.style.setProperty("--c", voice?.color ?? "#fff");
    e.who.textContent = voice?.name ?? "";
    const src = face ? null : this.img(who);
    if (face) e.face.removeAttribute("src"), a_face(e.face, face);
    else if (e.face.getAttribute("src") !== src) e.face.src = src;
    let k = 0;
    const spoken = words.filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const total = words.reduce((n, w) => n + w.length + 1, 0);
    let p = 0;
    this.words = [];
    e.text.innerHTML = words
      .map((w, i) => {
        const said = /[\p{L}\p{N}]/u.test(w);
        const t = times && times.length === spoken ? (said ? times[k++] : null) : [0.1 + (duration - 0.3) * (p / total), 0.1 + (duration - 0.3) * ((p + w.length) / total)];
        p += w.length + 1;
        this.words.push(t);
        return `<span data-i="${i}">${esc(w)}</span>`;
      })
      .join(" ");
    this.spans = [...e.text.children];
    this.wordAt = -1;
  }
  lineTime(t) {
    let at = this.wordAt;
    for (let i = 0; i < this.words.length; i++) if (this.words[i] && t >= this.words[i][0] - 0.03) at = Math.max(at, i);
    if (at === this.wordAt) return;
    for (let i = Math.max(0, this.wordAt); i <= at; i++) {
      this.spans[i]?.classList.add("said");
      this.spans[i]?.classList.toggle("now", i === at);
    }
    this.wordAt = at;
  }
  lineEnd() {
    this.e.speech.hidden = true;
  }
  /**
   * What one can answer Mormor: three at the bottom, each with the child's own face. Her words stay until then.
   * list: { text, face: promise of an address, icon | img }. Returns the index, or -1 if nobody answered.
   */
  *answers(list, { seconds = 10, staged = false, gone } = {}) {
    const box = this.e.answers,
      { input } = this.game;
    let pick = -1,
      t = 0,
      at = 1;
    box.innerHTML = list
      .map((a, i) => `<button data-i="${i}" class="${a.text.length > 22 ? "long" : ""}">${blob(41 + i * 3, { w: 300, h: 92, r: 0.199, wob: 0.045 })}<span class="face"><img alt="" /><i>${a.img ? `<img src="${this.img(a.img)}" alt="" />` : icon(a.icon)}</i></span><span class="t">${esc(a.text)}</span><kbd>${input.mode === "pad" ? "◀▲▶"[i] : i + 1}</kbd></button>`)
      .join("");
    const all = [...box.children],
      aim = (i) => all.forEach((b, k) => b.classList.toggle("aim", k === (at = (i + all.length) % all.length)));
    all.forEach((b, i) => {
      a_face(b.querySelector(".face > img"), list[i].face);
      b.onclick = () => t > 0.25 && (pick = i);
      b.onpointerdown = (e) => input.setMode(e.pointerType === "touch" ? "touch" : "keys");
    });
    this.lineTime(1e9);
    this.spans?.at(-1)?.classList.remove("now");
    this.e.speech.hidden = box.hidden = false;
    this.root.classList.add("asking");
    this.root.style.setProperty("--ask", `${box.offsetHeight}px`);
    this.sfx("ui_open", { gain: 0.35 });
    input.choosing = true;
    if (staged) this.game.cam.dip = innerWidth < innerHeight ? 0.12 : 0.07; // the faces move up a little
    try {
      yield (dt) => {
        t += dt;
        for (let i = 0; i < 3; i++) if (input.pressed.has(`pick${i + 1}`)) pick = i;
        if (staged) {
          // Nobody has to walk now: arrows, stick and the big button may answer as well
          const x = Math.abs(input.move.x) > 0.5 ? Math.sign(input.move.x) : Math.abs(input.move.y) > 0.5 ? -Math.sign(input.move.y) : 0;
          if (x && !this.held) aim(all.some((b) => b.classList.contains("aim")) ? at + x : 1);
          this.held = !!x;
          if (t > 0.6 && (input.pressed.has("act") || input.pressed.has("jump"))) all.some((b) => b.classList.contains("aim")) ? (pick = at) : aim(1);
        }
        box.classList.toggle("wait", t > 7);
        return pick >= 0 || t > seconds || this.game.rush > 1 || gone?.();
      };
      if (pick >= 0) {
        this.sfx("ui_tap");
        all[pick].classList.add("said");
        box.classList.add("done");
        this.e.speech.hidden = true;
        yield 0.26;
      }
    } finally {
      input.choosing = false;
      this.game.cam.dip = 0;
      box.hidden = this.e.speech.hidden = true;
      box.classList.remove("wait", "done");
      box.innerHTML = "";
      this.root.classList.remove("asking");
    }
    return pick;
  }
  /** Big pictures to choose between. Returns the index through `pick`. */
  *choose(list) {
    const box = this.e.choices;
    let pick = -1;
    if (this.game.fast) return 0;
    box.innerHTML = list.map((c, i) => `<button data-i="${i}">${blob(20 + i, { w: 160, h: 170, r: 0.3 })}${c.img ? `<img src="${this.img(c.img)}" alt="" />` : icon(c.icon)}<span>${esc(c.text)}</span></button>`).join("");
    box.hidden = false;
    const free = [...box.children].map((b, i) => {
      b.onclick = () => {
        pick = i;
        this.sfx("ui_tap");
      };
      return b;
    });
    free[0].focus({ preventScroll: true });
    let t = 0;
    try {
      yield (dt) => {
        t += dt;
        if (this.game.rush > 1) pick = 0;
        for (const e of ["left", "right"])
          if (this.game.input.keys.has(e) && !this.held) {
            this.held = true;
            const i = free.indexOf(document.activeElement);
            free[(i + (e === "left" ? free.length - 1 : 1) + free.length) % free.length].focus();
          }
        if (!this.game.input.keys.size) this.held = false;
        if (t > 0.3 && (this.game.input.pressed.has("act") || this.game.input.pressed.has("jump"))) pick = Math.max(0, free.indexOf(document.activeElement));
        return pick >= 0;
      };
    } finally {
      box.hidden = true;
      box.innerHTML = "";
    }
    return pick;
  }

  /** Whom do we whistle for? Their faces in a row, over the whistle. The game goes on meanwhile. Null: put them away. */
  powers(list, use = null) {
    const box = this.e.monsters;
    if (!list || !box.hidden) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.innerHTML = list.map((c, i) => `<button class="round" data-i="${i}" aria-label="${esc(c.text)}">${blob(60 + i)}${c.img ? `<img src="${this.img(c.img)}" alt="" />` : icon(c.icon)}<b>${esc(c.text)}</b></button>`).join("");
    box.style.setProperty("--n", list.length === 4 ? 2 : 3); // never so wide that they cover the child in the middle
    box.hidden = false;
    this.sfx("ui_tap");
    [...box.children].forEach((b, i) => {
      b.onpointerdown = (e) => {
        e.stopPropagation();
        this.powers(null);
        use(list[i].id);
      };
    });
  }

  // --- Moments --------------------------------------------------------------------------------------
  scene(on, { frame = true, skip = true } = {}) {
    this.e.bars.classList.toggle("on", !!on && frame);
    this.e.skip.hidden = !(on && skip);
    this.root.classList.toggle("watching", !!(on && skip)); // nothing to press but "Spring over"
  }
  /** The name of a place, brushed onto the picture. */
  title(text, sub = "", seconds = 3.4, color = "#fff") {
    const c = this.e.card;
    c.hidden = false;
    c.className = "card";
    c.style.setProperty("--c", color);
    c.innerHTML = `<svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true"><path d="M18 92C90 40 210 70 300 58s210-34 282 6c-30 48-150 40-270 54S70 132 18 92z"/></svg><h2>${esc(text)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}`;
    void c.offsetWidth;
    c.classList.add("in");
    clearTimeout(this.cardT);
    this.cardT = setTimeout(() => {
      c.classList.remove("in");
      this.cardT = setTimeout(() => (c.hidden = true), 700);
    }, seconds * 1000);
  }
  /** Behind shut eyelids: number `i` of `n` sheep jumps over the fence. herd(null) wakes up. */
  herd(i, n = 3) {
    let h = this.e.herd;
    if (i === null) {
      h?.remove();
      this.e.herd = null;
      return;
    }
    if (!h) {
      h = this.e.herd = el(`<div class="herd"><svg class="fence" viewBox="0 0 120 60" aria-hidden="true"><path d="M18 58V14l6-7 6 7v44zM54 58V10l6-7 6 7v48zM90 58V14l6-7 6 7v44z"/><path d="M6 24l108-3v9L6 33zM6 41l108-3v9L6 50z"/></svg></div>`);
      this.root.append(h);
    }
    h.append(el(`<div class="sheep">${icon("lamb")}<b>${i + 1}</b></div>`));
    void n;
  }
  /** The words of the song, one line at a time, coloured as they are sung. */
  lyric(text, color = "#fff", seconds = 3) {
    const l = this.e.lyric;
    l.hidden = !text;
    if (!text) return;
    l.style.setProperty("--c", color);
    l.style.setProperty("--t", `${seconds}s`);
    l.innerHTML = `<span>${esc(text)}</span><span class="sung" aria-hidden="true">${esc(text)}</span>`;
  }
  /** A name beside the one it belongs to, while the song at the end plays. bill(null) takes it away. */
  bill(b) {
    const c = this.e.credits;
    for (const old of c.children) {
      old.classList.add("gone");
      setTimeout(() => old.remove(), 260);
    }
    if (b) c.hidden = false;
    if (!b) return;
    let n = 0;
    const letters = b.big.split(" ").map((w) => `<b>${[...w].map((x) => `<i style="--i:${n++}">${esc(x)}</i>`).join("")}</b>`).join(" ");
    c.append(el(`<div class="bill ${b.at ?? "right"}${b.small ? " small" : ""}" style="--c:${b.color ?? "#fff"};--fit:${Math.min(1, 6 / Math.max(...b.big.split(" ").map((w) => w.length))).toFixed(2)}">${b.over ? `<p class="over">${esc(b.over)}</p>` : ""}<h3 aria-label="${esc(b.big)}"><span class="back" aria-hidden="true">${letters}</span><span aria-hidden="true">${letters}</span></h3>${(b.lines ?? []).map((x) => `<p>${esc(x)}</p>`).join("")}</div>`));
  }
  /** The flash of a camera, and the picture gets a white frame with a few words on it. polaroid(null) takes it away. */
  polaroid(text) {
    const old = this.frame;
    if (old) old.classList.add("gone"), setTimeout(() => old.remove(), 450);
    this.frame = text ? el(`<div class="polaroid"><p>${esc(text)}</p></div>`) : null;
    if (text) this.root.append(this.frame), this.sfx("ui_star"), this.scene(true, { frame: false, skip: false });
  }
  toast({ img, svg, ic = "star", text, sub = "", seconds = 3.2 }) {
    const t = el(`<div class="toast">${blob(31, { w: 300, h: 84, r: 0.28 })}${img ? `<img src="${this.img(img)}" alt="" />` : (svg ?? icon(ic))}<div><b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div></div>`);
    this.e.toasts.append(t);
    setTimeout(() => t.classList.add("out"), seconds * 1000);
    setTimeout(() => t.remove(), seconds * 1000 + 600);
  }
  /** Show which button or key to use, with a finger on it. */
  hint(what, text = "") {
    const h = this.e.hintBox;
    for (const b of this.root.querySelectorAll(".nudge")) b.classList.remove("nudge");
    if (!what) {
      h.hidden = true;
      return;
    }
    const m = this.game?.input.mode ?? "keys";
    const keys = {
      move: m === "touch" ? `<div class="thumb"><i></i></div>` : m === "pad" ? `<div class="thumb"><i></i></div>` : `<div class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div>`,
      look: m === "touch" ? `<div class="thumb side"><i></i></div>` : `<div class="mouse"><i></i></div>`,
      jump: m === "touch" ? "" : `<kbd class="wide">${m === "pad" ? "A" : "Mellemrum"}</kbd>`,
      act: m === "touch" ? "" : `<kbd>${m === "pad" ? "X" : "E"}</kbd>`,
      bush: m === "touch" ? "" : `<kbd>${m === "pad" ? "Y" : "C"}</kbd>`,
      shell: m === "touch" ? "" : `<kbd>H</kbd>`,
      power: m === "touch" ? "" : `<kbd>G</kbd>`,
      rub: `<div class="rub">${icon("hand")}</div>`,
    }[what];
    if (this.e[what]) this.e[what].classList.add("nudge");
    h.hidden = false;
    h.className = `hint for-${what}`;
    h.innerHTML = `${blob(41, { w: 260, h: 90, r: 0.3 })}${keys ?? ""}${what in this.e || what === "jump" || what === "act" ? icon({ jump: "jump", act: this.game?.button?.icon || "brush", bush: "bush", shell: "shell", power: "floejte" }[what] ?? "hand") : ""}${text ? `<span>${esc(text)}</span>` : ""}`;
  }

  // --- Papers in front of the world -----------------------------------------------------------------
  open(node, { onClose, pause = true } = {}) {
    this.close(true);
    this.paper = node;
    this.onPaperClose = onClose;
    this.e.pages.append(node);
    void node.offsetWidth;
    node.classList.add("in");
    if (pause && this.game) this.game.paused = true;
    this.game?.input.clear();
    (node.querySelector("[autofocus]") ?? node.querySelector("button"))?.focus({ preventScroll: true });
  }
  close(quiet) {
    const n = this.paper;
    if (!n) return;
    this.paper = null;
    n.classList.remove("in");
    setTimeout(() => n.remove(), 320);
    if (this.game) this.game.paused = false;
    const f = this.onPaperClose;
    this.onPaperClose = null;
    f?.();
    if (!quiet) this.sfx("ui_close");
    document.activeElement?.blur?.();
  }
  togglePause(force) {
    if (!this.playing) return;
    if (this.paper) return force ? null : this.close();
    this.sfx("ui_open");
    const s = this.save.settings;
    const slider = (k, ic, t) => `<label class="slider">${icon(ic)}<span>${t}</span><input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-s="${k}" /></label>`;
    const big = (a, ic, t, on) => `<button data-a="${a}"${on === undefined ? "" : ` aria-pressed="${on}"`}>${icon(ic)}<span>${t}</span></button>`;
    const n = el(`<div class="paper menu"><div class="sheet rest">${blob(51, { w: 520, h: 330, r: 0.1, wob: 0.01 })}<h1>Pause</h1>
      <div class="main"><div><button class="go" data-a="play" autofocus>${icon("play")}<span>Spil videre</span></button>
      <div class="row">${big("text", "text", "Tekst", s.text)}${big("photo", "camera", "Foto")}${big("home", "home", "Forsiden")}</div></div>
      <div>${slider("music", "music", "Musik")}${slider("sfx", "sound", "Lyde")}${slider("voice", "voice", "Stemmer")}</div></div>
      <div class="grown"><div><p>Spillet gemmer af sig selv på denne enhed. Der er ingen reklamer og ingen køb, og intet bliver sendt nogen steder hen.</p>
      ${isTouch() && !screenful.installed ? `<p>Læg spillet på hjemmeskærmen (${isApple() ? "Del-knappen → Føj til hjemmeskærm" : "browserens menu → Føj til startskærm"}). Så fylder det hele skærmen og glemmer aldrig jeres eventyr.</p>` : ""}
      </div>
      <div><label><span>Grafik</span><select data-q><option value="auto">Automatisk</option><option value="low">Let (ældre tablets)</option><option value="medium">Mellem</option><option value="high">Flot</option><option value="ultra">Alt på fuld damp</option></select></label>
      <label><span>Kamerafart</span><input type="range" min="0.4" max="1.8" step="0.1" value="${s.look}" data-s="look" /></label>
      ${screenful.can ? `<button class="tool" data-a="full">${icon("full")}<span></span></button>` : ""}${this.offline?.can ? `<button class="tool" data-a="fetch">${icon("save")}<span></span></button>` : ""}
      <p>I har spillet i <b>${playtime(this.game.state.seconds)}</b>.</p></div></div>
      <div class="foot"><button class="link" data-a="adult">Til de voksne</button></div></div></div>`);
    this.tools(n);
    const sel = n.querySelector("[data-q]");
    sel.value = s.quality;
    sel.onchange = () => {
      s.quality = sel.value;
      this.save.writeSettings();
      this.game.engine.setQuality?.(sel.value);
    };
    n.addEventListener("input", (e) => {
      const k = e.target.dataset.s;
      if (!k) return;
      s[k] = +e.target.value;
      this.applySettings();
      this.save.writeSettings();
      if (k === "sfx") this.sfx("ui_tap");
    });
    n.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (e.target === n) return this.close();
      if (!a) return;
      this.sfx("ui_tap");
      if (a === "play") this.close();
      if (a === "adult") {
        const on = n.querySelector(".rest").classList.toggle("adult");
        n.querySelector("h1").textContent = on ? "Til de voksne" : "Pause";
        e.target.closest("button").textContent = on ? "Tilbage" : "Til de voksne";
      }
      if (a === "text") {
        s.text = !s.text;
        this.applySettings();
        this.save.writeSettings();
        e.target.closest("button").setAttribute("aria-pressed", s.text);
      }
      if (a === "home") {
        this.game.keep();
        location.reload();
      }
      if (a === "photo") {
        this.close(true);
        this.photo();
      }
      if (a === "full") screenful.set(!screenful.on).then(() => setTimeout(() => this.tools(n), 200));
      if (a === "fetch") this.pack(n);
    });
    this.open(n);
  }
  /** What the two buttons for grown-ups say right now. */
  tools(n) {
    const full = n.querySelector('[data-a="full"] span'),
      pack = n.querySelector('[data-a="fetch"] span'),
      o = this.offline;
    if (full) full.textContent = screenful.on ? "Lille skærm igen" : "Fuld skærm";
    if (!pack) return;
    const mb = (n) => Math.ceil(n / 1e6);
    if (o.busy) pack.textContent = `Henter … ${Math.floor((o.got / o.all) * 100)} %`;
    else if (o.ready) pack.textContent = "Hele spillet er hentet";
    else if (o.failed) pack.textContent = "Nettet drillede. Prøv igen";
    else {
      pack.textContent = "Hent hele spillet, så det virker uden net"; // until it is known how much that is
      o.missing?.().then((l) => {
        const size = l.reduce((n, f) => n + f.size, 0);
        o.ready = !size;
        if (!o.busy) pack.textContent = size ? `Hent hele spillet (${mb(size)} MB), så det virker uden net` : "Hele spillet er hentet";
      }, () => {});
    }
  }
  /** Everything into the drawer, for a long drive. */
  async pack(n) {
    const o = this.offline;
    if (o.busy || o.ready) return;
    Object.assign(o, { busy: true, failed: false, got: 0, all: 1 });
    try {
      await o.fetchAll((got, all) => (Object.assign(o, { got, all }), this.tools(this.paper ?? n)));
      o.ready = true;
    } catch {
      o.failed = true;
    }
    o.busy = false;
    this.tools(this.paper ?? n);
  }
  /** The tablet has taken its drawing memory back (see device.js). */
  redrawing() {
    this.root.insertAdjacentHTML("beforeend", `<div class="oops"><p>Øen bliver lige tegnet igen …</p></div>`);
  }
  toggleBook(tab) {
    if (!this.game.bookOwned) return;
    if (this.paper) return this.close();
    this.book.open(tab);
  }
  /** The camera: see photo.js. */
  photo() {
    this.camera.open();
  }

  // --- Title and "Who are you?" ----------------------------------------------------------------------
  titleScreen({ onPlay, onNew, onLook }) {
    const has = this.save.exists,
      mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const n = el(`<div class="front"><h1 class="logo" aria-label="Pote og Magi"><span class="l1">Pote</span><span class="amp">&amp;</span><span class="l2">Magi</span></h1>
      <div class="acts ${has ? "three" : ""}"><button class="play" autofocus>${blob(61, { w: 300, h: 110, r: 0.4, fill: "#ffd23c" })}${icon("play")}<span>${has ? "Spil videre" : "Spil"}</span></button>
      <button data-a="look">${blob(62, { w: 150, h: 60, r: 0.35 })}${icon("mirror")}<span>${has ? "Skift tøj" : "Hvem er du?"}</span></button>${has ? `<button data-a="new">${blob(63, { w: 150, h: 60, r: 0.35 })}${icon("book")}<span>Ny historie</span></button>` : ""}</div>
      <p class="finger">Prøv at male med ${mouse ? "musen" : "fingeren"}</p></div>`);
    n.querySelector(".play").onclick = () => {
      this.sfx("ui_open");
      // Phones have little room to spare. (On an iPad a finger sliding down would close it again)
      if (isTouch() && !isApple() && screenful.can && !screenful.on) screenful.set(true);
      onPlay();
    };
    n.querySelector('[data-a="look"]').onclick = () => {
      this.sfx("ui_tap");
      onLook();
    };
    const neu = n.querySelector('[data-a="new"]');
    if (neu)
      neu.onclick = () => {
        this.sfx("ui_tap");
        this.ask("Vil du starte helt forfra?", "Så glemmer øen dit eventyr.", () => onNew());
      };
    this.front = n;
    this.e.pages.append(n);
    void n.offsetWidth;
    n.classList.add("in");
    n.querySelector(".play").focus({ preventScroll: true });
  }
  /** They have found out that the picture can be painted. */
  painted() {
    this.front?.querySelector(".finger")?.classList.add("gone");
  }
  closeFront() {
    const n = this.front;
    if (!n) return;
    this.front = null;
    n.classList.remove("in");
    setTimeout(() => n.remove(), 600);
  }
  ask(q, sub, yes) {
    const n = el(`<div class="paper menu"><div class="sheet small ask">${blob(52, { w: 400, h: 300, r: 0.16, wob: 0.015 })}<h1>${esc(q)}</h1><p>${esc(sub)}</p><div class="row"><button data-n autofocus>${icon("back")}<span>Nej, tilbage</span></button><button data-y>${icon("star")}<span>Ja, forfra</span></button></div></div></div>`);
    n.querySelector("[data-n]").onclick = () => {
      this.sfx("ui_back");
      this.close(true);
    };
    n.querySelector("[data-y]").onclick = () => {
      this.close(true);
      yes();
    };
    this.open(n, { pause: false });
  }
  /** Dress the hero. `onChange(look)` updates the figure in the world. */
  dressUp({ look, name, hats = [], capes = [], blink = false, onChange, onDone, first = true }) {
    const L = { ...look };
    const sw = (k, title, list, names) => `<div class="pick" style="--c:${L[k]}">${PICK[k]}<div class="sw${list.length > 5 ? " six" : ""}" role="radiogroup" aria-label="${title}" data-k="${k}">${list.map((c, i) => `<button role="radio" aria-checked="${L[k] === c}" data-v="${c}" style="--c:${c}" aria-label="${names[i]}"></button>`).join("")}</div></div>`;
    const styles = [["buns", "Knolde"], ["short", "Kort"], ["long", "Langt"]];
    const worn = (k, title, list) => (list.length ? `<div class="styles hats" role="radiogroup" aria-label="${title}" data-k="${k}"><button role="radio" aria-checked="${!L[k]}" data-v="">${icon("close")}<span>Ingen</span></button>${list.map((h) => `<button role="radio" aria-checked="${L[k] === h.id}" data-v="${h.id}">${h.svg}<span>${h.name}</span></button>`).join("")}</div>` : "");
    const n = el(`<div class="dress"><div class="sheet side ${hats.length ? "hatty" : ""} ${capes.length ? "capy" : ""}">${blob(71, { w: 420, h: 520, r: 0.1, wob: 0.01 })}
      <h1>${first ? "Hvem er du?" : "Skift tøj"}</h1>
      <label class="name"><input value="${esc(name)}" maxlength="14" autocomplete="off" spellcheck="false" aria-label="Dit navn" /></label>
      <div class="styles" role="radiogroup" aria-label="Frisure" data-k="style">${styles.map(([v, t]) => `<button role="radio" aria-checked="${L.style === v}" data-v="${v}">${HAIR[v]}<span>${t}</span></button>`).join("")}</div>
      ${sw("hair", "Hår", LOOK.hairs, ["Brunt", "Sort", "Mørkeblondt", "Lyst", "Rødt"])}
      ${sw("skin", "Hud", LOOK.skins, ["Lys", "Fersken", "Gylden", "Brun", "Mørk"])}
      ${sw("outfit", "Regnjakke", LOOK.outfits, ["Lilla", "Rød", "Grøn", "Blå", "Gul"])}
      ${sw("shoes", "Støvler", blink ? [...LOOK.shoes, BLINK] : LOOK.shoes, ["Gule", "Røde", "Blå", "Grønne", "Lyserøde", "Blinkende"])}
      ${worn("hat", "Hat", hats)}
      ${worn("cape", "Kappe", capes)}
      <button class="go" data-ok>${icon("play")}<span>Det er mig!</span></button></div></div>`);
    n.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (b) {
        const box = b.closest("[data-k]");
        L[box.dataset.k] = b.dataset.v || null;
        for (const x of box.querySelectorAll("[data-v]")) x.setAttribute("aria-checked", x === b);
        box.closest(".pick")?.style.setProperty("--c", b.dataset.v);
        if (box.dataset.k === "hair" || box.dataset.k === "skin") n.style.setProperty(`--${box.dataset.k}`, b.dataset.v);
        this.sfx("ui_paint");
        onChange({ ...L }, box.dataset.k);
      }
      if (e.target.closest("[data-ok]")) {
        const v = cleanName(n.querySelector("input").value) || "Bjørk";
        this.sfx("ui_star");
        this.close(true);
        onDone({ ...L }, v);
      }
    });
    n.style.setProperty("--hair", L.hair);
    requestAnimationFrame(() => n.querySelectorAll(".hats [aria-checked=true]").forEach((b) => (b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.clientWidth / 2 + b.offsetWidth / 2)));
    n.style.setProperty("--skin", L.skin);
    this.open(n, { pause: false });
  }
}
export const FRIEND = {
  muffin: { name: "Muffin", color: "#ff8fc4" }, mos: { name: "Mos", color: "#8fc65a" }, sol: { name: "Sol", color: "#ffd23c" }, boble: { name: "Boble", color: "#5fd0d4" }, prut: { name: "Prut", color: "#ff9d4a" }, fnug: { name: "Fnug", color: "#bfe0ff" }, horn: { name: "Skyggehorn", color: "#9a78e8" },
};
export { el, esc };
const playtime = (s = 0) => {
  const m = Math.max(1, Math.round(s / 60)),
    h = Math.floor(m / 60);
  return h ? `${h} ${h === 1 ? "time" : "timer"} og ${m % 60} ${m % 60 === 1 ? "minut" : "minutter"}` : `${m} ${m === 1 ? "minut" : "minutter"}`;
};
