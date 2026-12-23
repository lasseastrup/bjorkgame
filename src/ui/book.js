// The storybook: friends, map, nisser, hats.
import { icon, blob } from "./icons.js";
import { REGIONS } from "../world/map.js";

const FRIENDS = {
  muffin: ["Muffin", "Lyserød som jordbærglasur", "Elsker muffins. Siger mest „Muffin“. Er ikke bange. Jo, lidt.", "Bor i en lampe ved trappen."],
  mos: ["Mos", "Grøn som skoven", "Den dårligste gemmer i verden. Han kommer altid til at grine.", "Har en snegl på hovedet, der hedder Kurt."],
  sol: ["Sol", "Gul som en solsikke", "Verdens hurtigste solunge. Kan ikke sidde stille. Heller ikke, når hun sover.", "Gav dig superfart."],
  boble: ["Boble", "Blå som havet", "Svæver og drømmer og glemmer, hvad han ville sige …", "Lærte dig at svæve i en boble."],
  prut: ["Prut", "Orange som en solnedgang", "En meget høflig herre og en stor musiker. Nedefra.", "Gav dig pruttehoppet."],
  fnug: ["Fnug", "Hvid som sne", "Kæmpestor og meget genert. Giver de bedste kram på hele bjerget.", "Lærte dig at lave snebolde."],
  horn: ["Skyggehorn", "Lilla som natten", "Georgs bedste ven. Var bange for mørke, men ikke mere.", "Tager dig med op at flyve."],
};
const COLOR = { muffin: "#ff8fc4", mos: "#8fc65a", sol: "#ffd23c", boble: "#5fd0d4", prut: "#ff9d4a", fnug: "#bfe0ff", horn: "#9a78e8" };

export class Book {
  constructor(ui) {
    this.ui = ui;
    this.tab = "friends";
  }
  get s() {
    return this.ui.game.state;
  }
  open(tab = this.tab) {
    this.tab = tab;
    this.ui.sfx("ui_open");
    const t = document.createElement("template");
    t.innerHTML = `<div class="paper bookish"><div class="book"><div class="leaf"></div>
      <nav>${[["friends", "heart", "Venner"], ["map", "map", "Kort"], ["nisser", "hat", "Nisser"]].map(([k, i, n]) => `<button data-t="${k}" aria-label="${n}">${icon(i)}<span>${n}</span></button>`).join("")}</nav>
      <button class="round small x" aria-label="Luk">${blob(6)}${icon("close")}</button></div></div>`;
    const n = (this.node = t.content.firstElementChild);
    n.addEventListener("click", (e) => {
      const k = e.target.closest("[data-t]")?.dataset.t;
      if (k) {
        this.tab = k;
        this.ui.sfx(["ui_page_1", "ui_page_2", "ui_page_3"]);
        this.draw();
      }
      if (e.target.closest(".x") || e.target === n) this.ui.close();
      const f = e.target.closest("[data-f]")?.dataset.f;
      if (f) {
        this.friend = f;
        this.ui.sfx("ui_page_2");
        this.draw();
        this.onFriend?.(f);
      }
    });
    this.draw();
    this.ui.open(n);
  }
  draw() {
    const leaf = this.node.querySelector(".leaf");
    for (const b of this.node.querySelectorAll("[data-t]")) b.classList.toggle("on", b.dataset.t === this.tab);
    leaf.className = `leaf ${this.tab}`;
    leaf.innerHTML = this[this.tab]();
    leaf.scrollTop = 0;
    if (this.tab === "map") this.paintMap(leaf.querySelector("canvas"));
  }
  friends() {
    const f = this.s.friends,
      base = this.ui.base,
      sel = this.friend && f[this.friend] ? this.friend : (Object.keys(FRIENDS).findLast((k) => f[k]) ?? "muffin");
    const [name, colour, about, more] = FRIENDS[sel];
    return `<div class="grid">${Object.keys(FRIENDS).map((k) => `<button class="mon ${f[k] ? "got" : ""} ${k === sel ? "sel" : ""}" ${f[k] ? `data-f="${k}"` : "disabled"} style="--c:${COLOR[k]}"><img src="${base}img/${k}.webp" alt="" /><span>${f[k] ? FRIENDS[k][0] : "?"}</span></button>`).join("")}</div>
      <article style="--c:${COLOR[sel]}"><img src="${base}img/${sel}.webp" alt="" /><h2>${name}</h2><p class="col">${colour}</p><p>${about}</p><p class="more">${more}</p></article>`;
  }
  nisser() {
    const got = new Set(this.s.nisser);
    return `<h2>Nisserne <small>${got.size} ud af 24</small></h2><p>De små nisser gemmer sig over hele øen. Lyt efter dem, der fniser!</p><div class="gate">${Array.from({ length: 24 }, (_, i) => `<span class="${got.has(i) ? "got" : ""}">${got.has(i) ? `<img src="${this.ui.base}img/nisse.webp" alt="" />` : ""}<b>${i + 1}</b></span>`).join("")}</div>`;
  }
  map() {
    return `<canvas width="900" height="900"></canvas><p class="legend">${icon("paw")} Her er du</p>`;
  }
  /** The real island, drawn from its own ground data: pencil where the colour is missing. */
  paintMap(cv) {
    const g = this.ui.game,
      gr = g.world.ground,
      N = 300,
      x = cv.getContext("2d"),
      im = new ImageData(N, N);
    const size = 470,
      half = size / 2;
    const C = { sea: [126, 200, 224], sand: [244, 222, 168], grass: [150, 192, 92], forest: [104, 158, 74], snow: [248, 250, 255], rock: [176, 170, 160], path: [226, 196, 140], dark: [98, 84, 140], bog: [150, 158, 92], meadow: [232, 200, 84], water: [120, 190, 220] };
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const wx = -half + ((i + 0.5) / N) * size,
          wz = -half + ((j + 0.5) / N) * size,
          h = gr.heightAt(wx, wz),
          w = gr.waterAt(wx, wz),
          r = gr.regionOf(wx, wz);
        let c = C.grass;
        const deep = w - h;
        if (deep > 0.05) c = Math.hypot(wx, wz) > 190 ? C.sea : C.water;
        else if (gr.snow(wx, wz) > 0.4) c = C.snow;
        else if (gr.path(wx, wz) > 0.35) c = C.path;
        else if (gr.sand(wx, wz) > 0.4) c = C.sand;
        else if (gr.rock(wx, wz) > 0.5) c = C.rock;
        else if (r === "forest") c = C.forest;
        else if (r === "dark") c = C.dark;
        else if (r === "bog") c = C.bog;
        else if (r === "meadow") c = C.meadow;
        const s = 0.86 + 0.5 * Math.max(-0.35, Math.min(0.35, (gr.heightAt(wx - 1.6, wz - 1.6) - h) * -0.28));
        const wob = ((Math.sin(i * 0.9 + j * 0.31) + Math.sin(j * 1.1 - i * 0.23)) * 2.4) | 0;
        const alive = deep > 0.05 && Math.hypot(wx, wz) > 215 ? gr.owned.reduce((a, b) => a + b, 0) / gr.owned.length : gr.restoredAt(wx, wz);
        const l = (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1) * s,
          pencil = 244 - (200 - l) * 0.34 - ((i + j) % 5 === 0 && l < 170 ? 20 : 0);
        const k = (j * N + i) * 4;
        for (let q = 0; q < 3; q++) im.data[k + q] = pencil * [1, 0.985, 0.94][q] * (1 - alive) + (c[q] * s + wob) * alive;
        // Coast and height lines in pencil
        const edge = deep > 0.05 !== gr.waterAt(wx + 1.7, wz) - gr.heightAt(wx + 1.7, wz) > 0.05 || deep > 0.05 !== gr.waterAt(wx, wz + 1.7) - gr.heightAt(wx, wz + 1.7) > 0.05;
        if (edge) for (let q = 0; q < 3; q++) im.data[k + q] = [92, 70, 54][q];
        im.data[k + 3] = 255;
      }
    const t = document.createElement("canvas");
    t.width = t.height = N;
    t.getContext("2d").putImageData(im, 0, 0);
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = "high";
    x.drawImage(t, 0, 0, 900, 900);
    const P = (wx, wz) => [((wx + half) / size) * 900, ((wz + half) / size) * 900];
    x.textAlign = "center";
    x.lineJoin = "round";
    for (const id in REGIONS) {
      if (id === "dark" && !g.did("gate_open")) continue;
      const r = REGIONS[id],
        [a, b] = P(r.x, r.z);
      x.font = "700 34px Grandstander";
      x.lineWidth = 9;
      x.strokeStyle = "rgba(255,252,240,.92)";
      x.fillStyle = "#4a3426";
      x.strokeText(r.title, a, b + 52);
      x.fillText(r.title, a, b + 52);
    }
    const mark = (wx, wz, col, R = 15) => {
      const [a, b] = P(wx, wz);
      x.beginPath();
      x.arc(a, b, R, 0, 7);
      x.fillStyle = col;
      x.fill();
      x.lineWidth = 5;
      x.strokeStyle = "#4a3426";
      x.stroke();
    };
    const goal = g.goal;
    if (goal && (goal.island || (goal.space ?? "island") === "island")) mark((goal.island ?? goal).x, (goal.island ?? goal).z, "#ffd23c", 17);
    if (g.space.outside) mark(g.player.pos.x, g.player.pos.z, "#ff5c86");
    else mark(0, 0, "#ff5c86");
  }
}
