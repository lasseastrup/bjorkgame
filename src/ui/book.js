// The storybook: an album of everybody we have met (Mormor reads it aloud and the words light up as
// she says them), the island seen from the sky as it looks this very moment, and a calendar with
// twenty-four nisser and the hats they knit.
import { icon, blob, HAIR } from "./icons.js";
import { REGIONS } from "../world/map.js";
import { LINES } from "../content/lines.js";
import { HATS, hatIcon } from "../content/hats.js";
import { NISSE_AT } from "../story/nisser.js";
import { HUNTS } from "../story/hunts/index.js";
import { dated, keepPhoto } from "./photo.js";

const HOUSE = `<svg class="ic" viewBox="0 0 64 64"><path d="M2 58C8 30 56 30 62 58z" fill="#8fc65a" stroke="#4a3426" stroke-width="3" stroke-linejoin="round"/><path d="M25 32V20l8-8 8 8v12z" fill="#fff" stroke="#4a3426" stroke-width="3" stroke-linejoin="round"/><path d="M21 22L33 9l12 13z" fill="#e8b24a" stroke="#4a3426" stroke-width="3" stroke-linejoin="round"/><path d="M18 48c3 3 7 3 10 0M37 48c3 3 7 3 10 0" fill="none" stroke="#4a3426" stroke-width="3" stroke-linecap="round"/></svg>`;

/** Everybody in the album: [who, name, colour, sounds], and when they are more than a question mark. */
const ALBUM = [
  ["muffin", "Muffin", "#ff8fc4", "muffin_chirp"],
  ["mos", "Mos", "#8fc65a", "mos_giggle"],
  ["sol", "Sol", "#ffd23c", "sol_dash"],
  ["boble", "Boble", "#5fd0d4", "boble_blub"],
  ["prut", "Prut", "#ff9d4a", "prut_"],
  ["fnug", "Fnug", "#a9d4ff", "fnug_"],
  ["horn", "Skyggehorn", "#9a78e8", "horn_roar"],
  ["holger", "Holger", "#b9a05c", "giant_groan"],
  ["nulle", "Nulle", "#f2c27e", "rabbit_"],
  ["boelle", "Bølle", "#a9d98c", "dog_bark"],
  ["frumis", "Fru Mis", "#e6a9c8", "cat_meow"],
  ["pip", "Pip og Pop", "#e89a5e", "guinea_wheek"],
  ["kaptajn", "Kaptajn", "#ff8a7a", "parrot_squawk"],
  ["mormor", "Mormor", "#6fc4bd", "teacup"],
  ["graa", "Hr. Grå", "#c3c3c9", "vacuum_choke"],
  ["snuser", "Støvsuger", "#a8d4ea", "drone_beep"],
];
/** Those who catch monsters, and those they have found: [who, name, colour, what they say when one pokes them]. They tell about themselves. */
const TEAM = [
  ["karla", "Karla", "#ff8f80", "hq_k_1"],
  ["selma", "Selma", "#ffd45e", "hq_s_1"],
  ["viggo", "Viggo", "#8cc4f2", "hq_v_1"],
  ["ib", "Ib", "#8fd48a", "hq_i_1"],
  ["bo", "Bo", "#ffb36b", "hq_b_1"],
  ["noor", "Noor", "#b9a6ff", "hq_n_1"],
  ["fie", "Fie", "#ffa9d0", "hq_f_1"],
  ["anton", "Anton", "#7fdccb", "hq_a_1"],
  ["malle", "Malle", "#ffe066", "hq_m_1"],
];
const PLACE = { hill: "på <b>Holgers Høj</b>", forest: "i <b>Bøgeskoven</b>", meadow: "på <b>Solmarken</b>", beach: "på <b>Stranden</b>", bog: "i <b>Mosen</b>", mountain: "på <b>Himmelbjerget</b>", dark: "i <b>Mørkeskoven</b>" };
const SMALL = 7; // the first seven are the monsters one has to find
/** Which friend lives where, what is said about the place, and where the sign stands. */
const LAND = {
  hill: { say: "map_hill", at: [0, 38] },
  forest: { say: "for_title", who: "mos", at: [-122, 34] },
  meadow: { say: "mea_title", who: "sol", at: [98, 166] }, // below the sunflowers, not on them
  beach: { say: "bea_title", who: "boble", at: [178, 14] },
  bog: { say: "bog_title", who: "prut", at: [116, -88] },
  mountain: { say: "mou_title", who: "fnug", at: [-98, -84] },
  dark: { say: "dar_title", who: "horn", at: [10, -158] },
};

export class Book {
  constructor(ui) {
    this.ui = ui;
    this.tab = "friends";
  }
  get g() {
    return this.ui.game;
  }
  get s() {
    return this.g.state;
  }
  /** The page of the monster catchers comes when one has been to see them. */
  get tabs() {
    return [["friends", "heart", "Venner"], this.g.did("hq_in") && ["team", "muffinhus", "Holdet"], ["map", "map", "Kort"], ["nisser", "hat", "Nisser"], ["photos", "camera", "Billeder"]].filter(Boolean);
  }
  open(tab = this.tab) {
    this.tab = tab;
    this.ui.sfx("ui_open");
    const t = document.createElement("template");
    t.innerHTML = `<div class="paper bookish"><div class="book">
      <nav>${this.tabs.map(([k, i, n]) => `<button data-t="${k}">${icon(i)}<span>${n}</span></button>`).join("")}</nav>
      <div class="cover"><div class="leaf"></div></div>
      <button class="round small x" aria-label="Luk">${blob(6)}${icon("close")}</button></div></div>`;
    const n = (this.node = t.content.firstElementChild);
    n.addEventListener("click", (e) => this.click(e));
    this.ui.open(n, { onClose: () => this.hush() });
    this.draw();
    // The photograph from the sky has the shape of the page it is glued on
    this.sizer = new ResizeObserver(() => this.node?.isConnected && (this.tab === "map" ? this.draw() : this.fit()));
    this.sizer.observe(n.querySelector(".cover"));
  }
  click(e) {
    const n = this.node,
      $ = (q) => e.target.closest(q);
    if ($(".x") || e.target === n) return this.ui.close();
    const tab = $("[data-t]")?.dataset.t;
    if (tab && tab !== this.tab) {
      const order = this.tabs.map((q) => q[0]);
      this.turn(order.indexOf(tab) - order.indexOf(this.tab));
      this.tab = tab;
      this.big = null;
      return this.draw();
    }
    if (tab && this.big) return (this.big = null), this.draw();
    const ph = $("[data-ph]")?.dataset.ph;
    if (ph) return this.photo(ph, $("[data-ph]"));
    const f = $("[data-f]")?.dataset.f;
    if (f) return this.show(f);
    if ($("[data-snore]")) {
      this.ui.sfx("snore_in", { rate: 0.9, gain: 1 });
      this.ui.sfx("snore_out", { delay: 1.5, rate: 0.9, gain: 1 });
      return this.wiggle($("[data-snore]"));
    }
    if ($("[data-read]")) return this.voice ? this.hush() : this.read(this.who);
    if ($(".face")) return this.greet();
    const land = $("[data-land]")?.dataset.land;
    if (land) return this.travel(land, $("[data-land]"));
    const door = $("[data-n]");
    if (door) return this.knock(+door.dataset.n, door);
    const hat = $("[data-hat]");
    if (hat) return this.wear(hat.dataset.hat);
  }
  /** One page turns over, forwards or back. */
  turn(way) {
    this.ui.sfx(["ui_page_1", "ui_page_2", "ui_page_3"]);
    this.hush();
    const p = document.createElement("i");
    p.className = `turn ${way < 0 ? "back" : ""}`;
    p.addEventListener("animationend", () => p.remove());
    this.node.querySelector(".cover").append(p);
  }
  wiggle(el) {
    el.classList.remove("boing");
    void el.offsetWidth;
    el.classList.add("boing");
  }
  draw() {
    const leaf = this.node.querySelector(".leaf");
    for (const b of this.node.querySelectorAll("[data-t]")) {
      b.classList.toggle("on", b.dataset.t === this.tab);
      b.setAttribute("aria-pressed", b.dataset.t === this.tab);
    }
    leaf.className = `leaf ${this.tab}`;
    leaf.innerHTML = this[this.tab](leaf);
    leaf.scrollTop = 0;
    if (this.tab === "map") this.photograph(leaf);
    this.fit();
  }
  /** A page with much to tell makes its picture smaller, so that nothing slips off the paper. */
  fit() {
    const leaf = this.node.querySelector(".leaf"),
      a = leaf.querySelector("article");
    for (let k = 1; a && k > 0.4; k -= 0.06) {
      a.style.setProperty("--k", k.toFixed(2));
      if (leaf.scrollHeight <= leaf.clientHeight + 1) break;
    }
  }

  // --- Friends ------------------------------------------------------------------------------------
  knows(who) {
    const i = ALBUM.findIndex((a) => a[0] === who);
    return i < SMALL ? !!this.s.friends[who] : who === "holger" ? this.g.did("sneeze") : true;
  }
  /** Some look different, and have another name, when the story is over. */
  face(who) {
    const mate = TEAM.find((q) => q[0] === who),
      H = HUNTS.find((q) => q.id === who);
    if (mate || H) return { name: mate?.[1] ?? H.name, colour: mate?.[2] ?? H.colour, img: who, line: `book_${who}`, say: mate?.[3] ?? H.visit[0] };
    const late = this.g.did("sneeze"),
      a = ALBUM.find((x) => x[0] === who);
    if (who === "graa" && late) return { name: "Georg", colour: "#f2a65a", img: "georg", line: "book_georg", sound: a[3] };
    return { name: a[1], colour: a[2], img: who, line: who === "snuser" && late ? "book_maler" : `book_${who}`, sound: a[3] };
  }
  /** Whose page is open. */
  get who() {
    return this.tab === "team" ? this.mate : this.friend;
  }
  set who(id) {
    this[this.tab === "team" ? "mate" : "friend"] = id;
  }
  /** The team: the children first, and then every monster that lives in the wall. */
  team() {
    const all = [...TEAM, ...HUNTS.map((H) => [H.id, H.name, H.colour, H.visit[0]])];
    if (!this.mate || !this.met(this.mate)) this.mate = "karla";
    const cards = all.map(([who, name, colour]) => this.met(who)
      ? `<button class="mon got ${who === this.mate ? "sel" : ""}" data-f="${who}" style="--c:${colour}"><img src="${this.ui.img(who)}" alt="" /><span style="font-size:${Math.min(1, 7.6 / name.length).toFixed(2)}em">${name}</span></button>`
      : `<button class="mon" disabled><img src="${this.ui.img(who)}" alt="" /><span>?</span></button>`);
    return `<div class="grid ${cards.length > 16 ? "many" : ""}">${cards.join("")}</div>${this.article()}`;
  }
  met(who) {
    return TEAM.some((q) => q[0] === who) || this.g.did(`h_${who}`);
  }
  friends() {
    if (!this.friend || !this.knows(this.friend)) this.friend = ALBUM.slice(0, SMALL).findLast((a) => this.knows(a[0]))?.[0] ?? "mormor";
    const cards = ALBUM.map(([who]) => {
      const f = this.face(who);
      if (this.knows(who)) return `<button class="mon got ${who === this.friend ? "sel" : ""}" data-f="${who}" style="--c:${f.colour}"><img src="${this.ui.img(f.img)}" alt="" /><span style="font-size:${Math.min(1, 7.6 / f.name.length).toFixed(2)}em">${f.name}</span></button>`;
      if (who === "holger") return `<button class="mon riddle" data-snore aria-label="Hvem er det?">${HOUSE}<span>?</span></button>`;
      return `<button class="mon" disabled><img src="${this.ui.img(who)}" alt="" /><span>?</span></button>`;
    });
    return `<div class="grid">${cards.join("")}</div>${this.article()}`;
  }
  article() {
    const f = this.face(this.who),
      hearts = Math.min(5, this.s.cared[this.who] ?? 0),
      lines = LINES[f.line][1].match(/[^.!?…]+(?:[.!?…]+|$)\s*/g);
    return `<article style="--c:${f.colour}"><button class="face" aria-label="${f.name}">${blob(90 + f.name.length, { w: 200, h: 200, r: 0.5, wob: 0.05 })}<img src="${this.ui.img(f.img)}" alt="" /></button><h2>${f.name}</h2>
      ${hearts ? `<div class="cared" aria-label="Passet ${hearts} gange">${icon("heart").repeat(hearts)}</div>` : ""}
      <p class="read">${lines.map((s) => `<span class="s">${s.trim().split(/\s+/).map((w) => `<b>${w}</b>`).join(" ")}</span>`).join(" ")}</p>
      <button class="aloud" data-read><img src="${this.ui.img(f.say ? f.img : "mormor")}" alt="" />${icon("sound")}<span>Læs højt</span></button></article>`;
  }
  show(who) {
    if (who !== this.who) this.turn(1);
    else this.hush();
    this.who = who;
    for (const b of this.node.querySelectorAll("[data-f]")) b.classList.toggle("sel", b.dataset.f === who);
    this.node.querySelector("article").outerHTML = this.article();
    this.fit();
    this.node.querySelector("article").scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    this.read(who, 0.45);
  }
  /** Mormor reads the page, and every word shines when it is spoken. */
  read(who, wait = 0) {
    this.hush();
    const id = this.face(who).line,
      a = this.g.audio;
    this.reading = { id, wait, spans: [...this.node.querySelectorAll(".read b")] };
    this.voice = { stop() {} };
    this.start = () => {
      const v = (this.voice = a.voice(id)),
        words = this.reading.spans.map((s) => s.textContent),
        spoken = words.filter((w) => /[\p{L}\p{N}]/u.test(w)).length,
        fits = v.words?.length === spoken;
      let k = 0;
      this.reading.times = words.map((w) => (/[\p{L}\p{N}]/u.test(w) && fits ? v.words[k++][0] : null));
      this.reading.end = v.failed ? 0 : v.duration + 0.3;
    };
    this.node.querySelector(".aloud")?.classList.add("on");
  }
  hush() {
    this.voice?.stop();
    this.voice = this.reading = this.start = null;
    this.node?.querySelector(".aloud")?.classList.remove("on");
    for (const s of this.node?.querySelectorAll(".read .now") ?? []) s.classList.remove("now");
  }
  greet() {
    const a = this.g.audio,
      { sound: pre, say } = this.face(this.who);
    this.wiggle(this.node.querySelector(".face"));
    if (say) return this.hush(), void (this.voice = a.voice(say));
    const all = Object.keys(a.man.sfx).filter((k) => k.startsWith(pre) && !k.endsWith("_loop"));
    if (this.friend === "mormor") {
      this.hush();
      this.voice = a.voice("mor_5");
    } else if (all.length) this.ui.sfx(all[(Math.random() * all.length) | 0], { gain: this.friend === "horn" ? 0.45 : 0.9 });
  }
  /** Every frame, also while the island stands still. */
  update(dt) {
    const r = this.reading;
    if (!r) return;
    if (this.start) {
      if ((r.wait -= dt) > 0) return;
      const go = this.start;
      this.start = null;
      go();
      return;
    }
    const v = this.voice,
      c = this.g.audio.ctx;
    if (!r.end) return this.hush(); // no sound: the words can be read all the same
    if (!v.at || !c) return;
    const t = c.currentTime - v.at;
    let at = -1;
    r.times.forEach((x, i) => x !== null && t >= x - 0.03 && (at = i));
    if (at !== r.at) {
      r.at = at;
      r.spans.forEach((s, i) => s.classList.toggle("now", i === at));
    }
    if (t > r.end) this.hush();
  }

  // --- The map ------------------------------------------------------------------------------------
  map() {
    return `<canvas></canvas><svg class="way" preserveAspectRatio="none" viewBox="0 0 100 100"></svg><div class="signs"></div>`;
  }
  photograph(leaf) {
    const g = this.g,
      w = leaf.clientWidth,
      h = leaf.clientHeight;
    if (!w || !h) return;
    const shot = (this.shot = g.aerial(w / h)),
      cv = leaf.querySelector("canvas");
    cv.width = shot.canvas.width;
    cv.height = shot.canvas.height;
    cv.getContext("2d").drawImage(shot.canvas, 0, 0);
    const L = this.s.look,
      base = this.ui.base,
      put = (x, z, more = 0) => {
        const [a, b] = shot.at(x, z);
        return `left:${a.toFixed(2)}%;top:${(b - more).toFixed(2)}%`;
      };
    const signs = Object.entries(LAND).map(([id, o]) => {
      const met = o.who && this.s.friends[o.who],
        shut = id === "dark" && !g.did("gate_open");
      const pic = id === "hill" ? `<i class="pin home">${icon("home")}</i>` : `<i class="pin ${met ? "got" : ""}" style="--c:${met ? this.face(o.who).colour : "#fff"}">${met ? `<img src="${this.ui.img(o.who)}" alt="" />` : "?"}</i>`;
      return `<button class="sign ${id} ${shut ? "shut" : ""}" data-land="${id}" style="${put(...o.at)}">${pic}<span>${shut ? "?" : REGIONS[id].title}</span></button>`;
    });
    const me = g.space.outside ? g.player.pos : { x: 0, z: 4 };
    signs.push(`<i class="here" style="${put(me.x, me.z)};--hair:${L.hair};--skin:${L.skin}">${HAIR[L.style] ?? HAIR.buns}</i>`);
    leaf.querySelector(".signs").innerHTML = signs.join("");
    this.spread(leaf);
    this.way(this.goal());
  }
  /** Signs give way to each other and stay on the page. */
  spread(leaf) {
    const W = leaf.clientWidth,
      H = leaf.clientHeight,
      gap = leaf.clientHeight * 0.008,
      list = [...leaf.querySelectorAll(".sign")].map((el) => ({ el, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth / 2 + gap, h: el.offsetHeight / 2 + gap }));
    for (let n = 0; n < 40; n++) {
      for (const a of list)
        for (const b of list) {
          if (a === b) continue;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            ox = a.w + b.w - Math.abs(dx),
            oy = a.h + b.h - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          if (ox < oy) (a.x -= (Math.sign(dx) || 1) * ox * 0.5), (b.x += (Math.sign(dx) || 1) * ox * 0.5);
          else (a.y -= (Math.sign(dy) || 1) * oy * 0.5), (b.y += (Math.sign(dy) || 1) * oy * 0.5);
        }
      for (const a of list) {
        a.x = Math.min(W - a.w - gap * 2, Math.max(a.w + gap * 2, a.x));
        a.y = Math.min(H - a.h - gap * 2, Math.max(a.h + gap * 2, a.y));
      }
    }
    for (const a of list) (a.el.style.left = `${(a.x / W) * 100}%`), (a.el.style.top = `${(a.y / H) * 100}%`);
    this.list = list;
  }
  /** Where the crumbs lead right now. */
  goal() {
    const q = this.g.goal;
    if (!q || q.silent) return null;
    if (q.quest === null || (q.space && q.space !== "island")) {
      const st = this.g.story,
        r = st.aimed && st.quests?.[st.aimed];
      return r && !r.done ? r.start : null;
    }
    return q;
  }
  /** The trail of crumbs, drawn on the photograph. */
  way(to) {
    const svg = this.node.querySelector(".way");
    if (!svg) return;
    svg.innerHTML = "";
    this.node.querySelector(".signs .goal")?.remove();
    for (const s of this.list) s.el.classList.remove("aim");
    if (!to) return;
    const g = this.g,
      from = g.space.outside ? g.player.pos : { x: 0, z: 4 },
      path = (g.nav.path(from.x, from.z, to.x, to.z) ?? [[from.x, from.z], [to.x, to.z]]).map(([x, z]) => this.shot.at(x, z));
    // Soft corners: from middle to middle, with the corner as a handle
    let d = `M${path[0]}`;
    for (let i = 1; i < path.length - 1; i++) d += `Q${path[i]} ${[(path[i][0] + path[i + 1][0]) / 2, (path[i][1] + path[i + 1][1]) / 2]}`;
    d += `L${path.at(-1)}`;
    svg.innerHTML = `<path class="under" d="${d}"/><path d="${d}"/>`;
    // The star at the end; when a sign stands there already it is the sign that shines
    const [a, b] = path.at(-1),
      box = this.node.querySelector(".leaf"),
      near = this.list.find((s) => Math.abs(s.x - (a / 100) * box.clientWidth) < s.w * 1.2 && Math.abs(s.y - (b / 100) * box.clientHeight) < s.h * 2);
    if (near) return near.el.classList.add("aim");
    const m = document.createElement("i");
    m.className = "goal";
    m.style.cssText = `left:${a}%;top:${b}%`;
    m.innerHTML = icon("star");
    this.node.querySelector(".signs").append(m);
  }
  /** A finger on a sign: hear what the place is called, and let the crumbs lead there. */
  travel(id, el) {
    const g = this.g,
      o = LAND[id],
      st = g.story,
      q = st.quests?.[id];
    this.wiggle(el);
    this.ui.sfx("ui_tap");
    this.hush();
    this.voice = g.audio.voice(id === "dark" && !g.did("gate_open") ? "map_dark" : o.say);
    if (!q || q.done || (o.who && this.s.friends[o.who]) || !st.roaming) return;
    st.aim(id);
    if (!st.active && g.space.outside) st.suggest();
    this.ui.sfx("ui_star");
    this.way(q.start);
  }

  // --- The child's own photographs ------------------------------------------------------------------
  photos() {
    const A = this.ui.album,
      wall = new Set(A.wall(2).map((p) => p.when));
    const p = this.big && A.list.find((q) => q.when === this.big);
    if (p)
      return `<section class="one"><div class="pola"><img src="${p.url}" alt="" style="aspect-ratio:${p.aspect}" /><b>${p.words || dated(p.when)}</b>${p.words ? `<small>${dated(p.when)}</small>` : ""}</div></section>
        <section class="do"><h2>Dit billede</h2>
        <button data-ph="hang" ${p.hung ? "disabled" : ""}>${icon("pin")}<span>${p.hung ? "Hænger hos Mormor" : "Hæng op hos Mormor"}</span></button>
        <button data-ph="save">${icon("save")}<span>Gem billedet</span></button>
        <button data-ph="bin">${icon("bin")}<span>Smid ud</span></button>
        <button data-ph="back">${icon("back")}<span>Tilbage</span></button></section>`;
    const all = ["new", ...A.list],
      pages = Math.ceil(all.length / 8);
    this.sheet = Math.min(this.sheet ?? 0, pages - 1);
    const cells = Array.from({ length: 8 }, (_, i) => all[this.sheet * 8 + i]).map((q, i) => {
      const tilt = [-2.2, 1.6, 1.2, -1.4, 1.9, -1.7, -0.9, 2.1][(i + this.sheet) % 8];
      if (q === "new") return `<button class="pola fresh" data-ph="new" style="rotate:${tilt}deg"><i>${icon("camera")}</i><b>Nyt billede</b></button>`;
      if (!q) return `<span class="pola gap" style="rotate:${tilt}deg"></span>`;
      return `<button class="pola" data-ph="${q.when}" style="rotate:${tilt}deg"><img src="${q.url}" alt="" /><b class="${q.words.length > 15 ? "long" : ""}">${q.words || dated(q.when)}</b>${wall.has(q.when) ? `<em>${icon("pin")}</em>` : ""}</button>`;
    });
    const arrow = (d, k) => (pages > 1 ? `<button class="leafing ${d}" data-ph="${d}" ${k ? "" : "disabled"} aria-label="${d === "prev" ? "Forrige side" : "Næste side"}">${icon("play")}</button>` : "");
    return `<section class="polas">${cells.slice(0, 4).join("")}</section><section class="polas">${cells.slice(4).join("")}</section>${arrow("prev", this.sheet > 0)}${arrow("next", this.sheet < pages - 1)}`;
  }
  photo(what, el) {
    const A = this.ui.album,
      p = A.list.find((q) => q.when === this.big);
    if (what === "new") {
      this.ui.close(true);
      return this.ui.photo();
    }
    if (what === "prev" || what === "next") {
      this.sheet += what === "next" ? 1 : -1;
      this.turn(what === "next" ? 1 : -1);
      return this.draw();
    }
    if (what === "back") {
      this.big = null;
      this.ui.sfx("ui_back");
      return this.draw();
    }
    if (p && what === "save") {
      this.ui.sfx("ui_star");
      return void keepPhoto(p);
    }
    if (p && what === "hang") {
      this.ui.sfx("ui_star");
      A.hang(p.when);
      return this.draw();
    }
    if (p && what === "bin") {
      // Ask once, in the same place
      if (!el.classList.contains("sure")) {
        el.classList.add("sure");
        el.querySelector("span").textContent = "Er du helt sikker?";
        this.ui.sfx("ui_tap");
        return;
      }
      this.big = null;
      this.ui.sfx("ui_page_3", { rate: 0.8 });
      A.remove(p.when);
      return this.draw();
    }
    this.big = +what;
    this.ui.sfx(["ui_page_1", "ui_page_2"]);
    this.draw();
  }

  // --- Nisser and hats ----------------------------------------------------------------------------
  nisser() {
    const got = new Set(this.s.nisser),
      hats = Object.entries(HATS).filter(([, h]) => h.at > 0).sort((a, b) => a[1].at - b[1].at),
      own = new Set(this.s.hats);
    for (const id of own) if (!(HATS[id]?.at > 0) && HATS[id]) hats.push([id, HATS[id]]);
    const now = this.s.look.hat;
    return `<section><h2>Nisserne <small>${got.size} ud af 24</small></h2>
      <div class="gate">${Array.from({ length: 24 }, (_, i) => `<button class="${got.has(i) ? "got" : ""}" data-n="${i}" aria-label="Nisse ${i + 1}">${got.has(i) ? `<img src="${this.ui.img("nisse")}" alt="" />` : ""}<b>${i + 1}</b></button>`).join("")}</div>
      <div class="peep"><img src="${this.ui.img("nisse")}" alt="" /><p class="tip">${got.size > 23 ? "Hi hi! Du har fundet os alle sammen!" : "Hi hi! Vi gemmer os over hele øen. Lyt efter os, når vi fniser!"}</p></div></section>
      <section><h2>Hatte</h2><p>Hver gang du finder tre nisser, får du en ny hat.</p>
      <div class="hatte">${hats.map(([id, h]) => (own.has(id) ? `<button class="own ${id === now ? "sel" : ""}" data-hat="${id}" aria-pressed="${id === now}">${hatIcon(id)}<span>${h.name}</span></button>` : `<button disabled>${hatIcon(id)}<span>${h.at} nisser</span></button>`)).join("")}</div></section>`;
  }
  /** Knock on one of the doors: a found nisse says hello, the others giggle where they hide. */
  knock(i, el) {
    const tip = this.node.querySelector(".tip"),
      gr = this.g.world.ground,
      a = this.g.audio;
    this.wiggle(el);
    this.hush();
    if (this.s.nisser.includes(i)) {
      this.voice = a.voice(`nis_${1 + (i % 4)}`);
      tip.innerHTML = `Nummer <b>${i + 1}</b> har du fundet!`;
      return;
    }
    this.ui.sfx(["mos_giggle_1", "mos_giggle_2"], { rate: 1.75, gain: 0.6 });
    const id = gr.regionOf(...NISSE_AT[i]);
    tip.innerHTML = `Nummer <b>${i + 1}</b> gemmer sig ${PLACE[id]}. Shhh!`;
  }
  wear(id) {
    const L = this.s.look,
      on = L.hat === id ? null : id;
    L.hat = on;
    this.g.story.wearHat(on);
    this.g.keep();
    this.ui.sfx("ui_paint");
    for (const b of this.node.querySelectorAll("[data-hat]")) {
      b.classList.toggle("sel", b.dataset.hat === on);
      b.setAttribute("aria-pressed", b.dataset.hat === on);
    }
  }
}
