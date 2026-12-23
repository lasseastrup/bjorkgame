// Paper on top of the painted world: buttons, speech, title, storybook. Everything a child
// must understand is shown with a picture and spoken; the words are there to be read along.
import { icon, blob } from "./icons.js";
import { LOOK } from "../actors/cast.js";
import { cleanName } from "../core/save.js";
import { clamp } from "../core/math.js";
import { Book } from "./book.js";

const el = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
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
        </div>
        <div class="spot"><div>${blob(3)}<span></span></div></div>
        <div class="danger"></div>
      </div>
      <div class="bars"></div>
      <button class="skip" hidden aria-label="Spring over">${icon("skip")}<span>Spring over</span></button>
      <div class="speech" hidden><div class="who"><img alt="" /><span></span></div><p></p></div>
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
      hud: q(".hud"), meter: q(".meter i"), meterBox: q(".meter"), friends: q(".friends"), goal: q(".goal"), stick: q(".stick"), act: q('[data-k="act"]'), jump: q('[data-k="jump"]'), bush: q('[data-k="bush"]'), shell: q('[data-k="shell"]'), book: q('[data-k="book"]'), pause: q('[data-k="pause"]'),
      spot: q(".spot"), spotIn: q(".spot span"), danger: q(".danger"), bars: q(".bars"), skip: q(".skip"), speech: q(".speech"), text: q(".speech p"), who: q(".speech .who span"), face: q(".speech .who img"), choices: q(".choices"), card: q(".card"), toasts: q(".toasts"), hintBox: q(".hint"), pages: q(".pages"), load: q(".load"), track: q(".load .track i"), credits: q(".credits"), lyric: q(".lyric"),
    };
    this.actIcon = "";
    this.shown = new Map();
    this.bind();
    this.applySettings();
    this.book = new Book(this);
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
    addEventListener("pointerdown", () => this.game?.audio.unlock(), { capture: true });
    addEventListener("keydown", () => this.game?.audio.unlock(), { capture: true });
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
  update(dt, g) {
    this.set(document.body, "cursor", !!this.paper || !g.input.locked, () => {});
    if (!this.playing) return;
    const e = this.e,
      p = g.player,
      cut = !!g.cutscene;
    this.set(e.hud, "cut", cut || !!this.paper, (v) => e.hud.classList.toggle("away", v));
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
    let show = false;
    if (a?.pos) {
      const q = typeof a.pos === "function" ? a.pos() : a.pos;
      const v = (this._v ||= g.focus.clone()).set(q.x, (q.y ?? p.pos.y) + (a.h ?? 1), q.z).project(g.engine.camera);
      if (v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9) {
        show = true;
        const bob = Math.sin(g.time * 4) * 4;
        e.spot.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - v.y * 0.5) * innerHeight + bob).toFixed(1)}px)`;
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
    const L = { keys: { jump: "Mellemrum", bush: "C", act: "E", shell: "H", book: "M", pause: "P" }, pad: { jump: "A", act: "X", bush: "Y" }, touch: {} }[mode] ?? {};
    for (const k of ["jump", "bush"]) this.e[k].querySelector("b").textContent = L[k] ?? "";
    this.e.act.dataset.key = L.act ?? "";
    this.e.shell.dataset.key = L.shell ?? "";
    this.e.book.dataset.key = L.book ?? "";
    this.e.pause.dataset.key = L.pause ?? "";
    this.e.jump.dataset.key = "";
  }
  friends(f, fresh) {
    const list = ["muffin", "mos", "sol", "boble", "prut", "fnug", "horn"];
    this.e.friends.innerHTML = list.map((id) => `<span class="${f[id] ? "got" : ""} ${fresh === id ? "new" : ""}" style="--c:${FRIEND[id].color}">${f[id] ? `<img src="${this.base}img/${id}.webp" alt="${FRIEND[id].name}" />` : "<i>?</i>"}</span>`).join("");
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
  line({ who, words, voice, times, duration, far }) {
    const e = this.e;
    e.speech.hidden = false;
    e.speech.classList.toggle("far", !!far);
    e.speech.style.setProperty("--c", voice?.color ?? "#fff");
    e.who.textContent = voice?.name ?? "";
    const src = `${this.base}img/${who}.webp`;
    if (e.face.getAttribute("src") !== src) e.face.src = src;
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
  /** Big pictures to choose between. Returns the index through `pick`. */
  *choose(list) {
    const box = this.e.choices;
    let pick = -1;
    if (this.game.fast) return 0;
    box.innerHTML = list.map((c, i) => `<button data-i="${i}">${blob(20 + i, { w: 160, h: 170, r: 0.3 })}${c.img ? `<img src="${this.base}img/${c.img}.webp" alt="" />` : icon(c.icon)}<span>${esc(c.text)}</span></button>`).join("");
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

  // --- Moments --------------------------------------------------------------------------------------
  scene(on, { frame = true, skip = true } = {}) {
    this.e.bars.classList.toggle("on", !!on && frame);
    this.e.skip.hidden = !(on && skip);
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
  toast({ img, ic = "star", text, sub = "", seconds = 3.2 }) {
    const t = el(`<div class="toast">${blob(31, { w: 300, h: 84, r: 0.28 })}${img ? `<img src="${this.base}img/${img}.webp" alt="" />` : icon(ic)}<div><b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div></div>`);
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
    }[what];
    if (this.e[what]) this.e[what].classList.add("nudge");
    h.hidden = false;
    h.className = `hint for-${what}`;
    h.innerHTML = `${blob(41, { w: 260, h: 90, r: 0.3 })}${keys ?? ""}${what in this.e || what === "jump" || what === "act" ? icon({ jump: "jump", act: "brush", bush: "bush", shell: "shell" }[what] ?? "hand") : ""}${text ? `<span>${esc(text)}</span>` : ""}`;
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
    const n = el(`<div class="paper menu"><div class="sheet small">${blob(51, { w: 400, h: 520, r: 0.12, wob: 0.012 })}<h1>Pause</h1>
      <button class="go" data-a="play" autofocus>${icon("play")}<span>Spil videre</span></button>
      ${slider("music", "music", "Musik")}${slider("sfx", "sound", "Lyde")}${slider("voice", "voice", "Stemmer")}
      <div class="row"><button data-a="text" aria-pressed="${s.text}">${icon("text")}<span>Tekst</span></button><button data-a="photo">${icon("camera")}<span>Foto</span></button><button data-a="home">${icon("home")}<span>Forsiden</span></button></div>
      <details><summary>Til de voksne</summary><div class="grown"><p>Spillet gemmer af sig selv på denne enhed. Der er ingen reklamer, ingen køb og ingen data, der bliver sendt nogen steder hen.</p><p>Spilletid: <b>${Math.round((this.game.state.seconds ?? 0) / 60)} minutter</b></p>
      <label>Grafik <select data-q><option value="auto">Automatisk</option><option value="low">Let (ældre tablets)</option><option value="medium">Mellem</option><option value="high">Flot</option><option value="ultra">Alt på fuld damp</option></select></label>
      <label>Kameraets fart <input type="range" min="0.4" max="1.8" step="0.1" value="${s.look}" data-s="look" /></label></div></details></div></div>`);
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
    });
    this.open(n);
  }
  toggleBook(tab) {
    if (!this.game.bookOwned) return;
    if (this.paper) return this.close();
    this.book.open(tab);
  }
  /** Photo mode: everything stands still, no buttons, one shutter. */
  photo() {
    const g = this.game;
    const n = el(`<div class="photo"><button class="round big shutter" aria-label="Tag billede">${blob(8)}${icon("camera")}</button><button class="round small" data-x aria-label="Tilbage">${blob(6)}${icon("back")}</button></div>`);
    this.e.hud.classList.add("away");
    g.photo = true;
    n.querySelector("[data-x]").onclick = () => this.close();
    n.querySelector(".shutter").onclick = () => {
      this.sfx("ui_star");
      n.classList.add("flash");
      setTimeout(() => n.classList.remove("flash"), 300);
      g.engine.snapshot?.((blobbed) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blobbed);
        a.download = `pote-og-magi-${new Date().toISOString().slice(0, 10)}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
    };
    this.open(n, { pause: false, onClose: () => ((g.photo = false), this.e.hud.classList.remove("away")) });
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
  dressUp({ look, name, hats = [], onChange, onDone, first = true }) {
    const L = { ...look };
    const sw = (k, title, list, names) => `<div class="pick" style="--c:${L[k]}">${PICK[k]}<div class="sw" role="radiogroup" aria-label="${title}" data-k="${k}">${list.map((c, i) => `<button role="radio" aria-checked="${L[k] === c}" data-v="${c}" style="--c:${c}" aria-label="${names[i]}"></button>`).join("")}</div></div>`;
    const styles = [["buns", "Knolde"], ["short", "Kort"], ["long", "Langt"]];
    const n = el(`<div class="dress"><div class="sheet side ${hats.length ? "hatty" : ""}">${blob(71, { w: 420, h: 520, r: 0.1, wob: 0.01 })}
      <h1>${first ? "Hvem er du?" : "Skift tøj"}</h1>
      <label class="name"><input value="${esc(name)}" maxlength="14" autocomplete="off" spellcheck="false" aria-label="Dit navn" /></label>
      <div class="styles" role="radiogroup" aria-label="Frisure" data-k="style">${styles.map(([v, t]) => `<button role="radio" aria-checked="${L.style === v}" data-v="${v}">${HAIR[v]}<span>${t}</span></button>`).join("")}</div>
      ${sw("hair", "Hår", LOOK.hairs, ["Brunt", "Sort", "Mørkeblondt", "Lyst", "Rødt"])}
      ${sw("skin", "Hud", LOOK.skins, ["Lys", "Fersken", "Gylden", "Brun", "Mørk"])}
      ${sw("outfit", "Regnjakke", LOOK.outfits, ["Lilla", "Rød", "Grøn", "Blå", "Gul"])}
      ${hats.length ? `<div class="styles hats" role="radiogroup" aria-label="Hat" data-k="hat"><button role="radio" aria-checked="${!L.hat}" data-v="">${icon("close")}<span>Ingen</span></button>${hats.map((h) => `<button role="radio" aria-checked="${L.hat === h.id}" data-v="${h.id}">${h.svg}<span>${h.name}</span></button>`).join("")}</div>` : ""}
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
    n.style.setProperty("--skin", L.skin);
    this.open(n, { pause: false });
  }
}
const h = 'stroke="#4a3426" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const head = `<path d="M17 34c0 26 30 26 30 0V24H17z" fill="var(--skin, #f7d9bd)" ${h}/><path d="M25 37h.1M39 37h.1" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/><path d="M28 45c2 2 6 2 8 0" fill="none" ${h}/>`;
const HAIR = {
  buns: `<svg class="ic" viewBox="0 0 64 64"><circle cx="13" cy="15" r="9" fill="var(--hair, #9a6a48)" ${h}/><circle cx="51" cy="15" r="9" fill="var(--hair, #9a6a48)" ${h}/>${head}<path d="M15 34C12 8 52 8 49 34c-4-8-9-11-13-12-4 6-13 7-21 12z" fill="var(--hair, #9a6a48)" ${h}/></svg>`,
  short: `<svg class="ic" viewBox="0 0 64 64">${head}<path d="M14 36C8 6 56 4 50 36c-2-6-3-9-6-12-3 3-7 1-9-1-4 4-9 4-13 2-3 3-6 6-8 11z" fill="var(--hair, #9a6a48)" ${h}/></svg>`,
  long: `<svg class="ic" viewBox="0 0 64 64"><path d="M11 57C4 6 60 6 53 57z" fill="var(--hair, #9a6a48)" ${h}/>${head}<path d="M15 36C10 8 54 8 49 36c-3-8-7-11-17-13-9 2-14 5-17 13z" fill="var(--hair, #9a6a48)" ${h}/></svg>`,
};
// What the colours are for, in the colour that is chosen
const PICK = {
  hair: `<svg class="ic" viewBox="0 0 64 64"><circle cx="14" cy="17" r="10" fill="var(--c)" ${h}/><circle cx="50" cy="17" r="10" fill="var(--c)" ${h}/><path d="M12 44C6 6 58 6 52 44c-4-11-9-16-15-18-5 8-14 10-25 18z" fill="var(--c)" ${h}/></svg>`,
  skin: `<svg class="ic" viewBox="0 0 64 64"><path d="M20 58c-5-9-11-18-12-24-1-4 5-6 7-2l5 8-3-26c0-5 7-5 8 0l3 17 1-21c0-5 8-5 8 0l1 21 5-16c2-5 8-3 7 2l-5 21 6-5c4-3 8 1 5 5-4 6-8 14-13 20z" fill="var(--c)" ${h}/></svg>`,
  outfit: `<svg class="ic" viewBox="0 0 64 64"><path d="M22 10c3 6 17 6 20 0l12 7 6 23-9 3-4-12 2 27H15l2-27-4 12-9-3 6-23z" fill="var(--c)" ${h}/><path d="M32 16v41" ${h}/><path d="M38 28h.1M38 38h.1M38 48h.1" stroke="#ffd23c" stroke-width="6" stroke-linecap="round"/></svg>`,
};
export const FRIEND = {
  muffin: { name: "Muffin", color: "#ff8fc4" }, mos: { name: "Mos", color: "#8fc65a" }, sol: { name: "Sol", color: "#ffd23c" }, boble: { name: "Boble", color: "#5fd0d4" }, prut: { name: "Prut", color: "#ff9d4a" }, fnug: { name: "Fnug", color: "#bfe0ff" }, horn: { name: "Skyggehorn", color: "#9a78e8" },
};
export { el, esc };
