import { Engine } from "./core/engine.js";
import { World } from "./world/world.js";
import { Audio } from "./core/audio.js";
import { Input } from "./core/input.js";
import { Save } from "./core/save.js";
import { Game } from "./game/game.js";
import { UI } from "./ui/ui.js";
import { Story } from "./story/story.js";
import { Device } from "./core/device.js";
import { Offline } from "./core/offline.js";
import { Warm } from "./render/warm.js";

const params = new URLSearchParams(location.search);
const base = import.meta.env.BASE_URL;

async function boot() {
  const canvas = document.querySelector("#world");
  if (!document.createElement("canvas").getContext("webgl2")) throw Object.assign(new Error("no WebGL 2"), { old: true });
  const save = new Save().load();
  if (save.settings.quality !== "auto") canvas.dataset.quality = save.settings.quality;
  const ui = new UI(document.querySelector("#ui"), { base, save });
  ui.loading(0.04);
  const audio = new Audio(base);
  const engine = new Engine(canvas);
  const world = new World(engine);
  await Promise.all([world.load(base, (p) => ui.loading(0.05 + 0.6 * p)), audio.init(), document.fonts?.load?.("700 20px Grandstander").catch(() => {})]);
  const input = new Input(canvas);
  const game = new Game({ engine, world, audio, input, ui, save, base });
  ui.game = game;
  await game.load((p) => ui.loading(0.65 + 0.2 * p));
  const story = new Story(game);
  game.story = story;
  await story.load((p) => ui.loading(0.85 + 0.15 * p));
  // For tests and curious grown-ups: let the game run quickly without drawing.
  const sim = (seconds, { move = null, press = null, dt = 1 / 60, until = null } = {}) => {
    engine.mute = true;
    input.bot = move ? { move: typeof move === "function" ? move() : move } : null;
    if (press) input.press(press);
    let t = 0;
    for (; t < seconds && !until?.(); t += dt) {
      if (typeof move === "function") input.bot = { move: move(t) };
      game.frame(dt);
      if (press && t > 0.1) {
        input.release(press);
        press = null;
      }
    }
    if (press) input.release(press);
    input.bot = null;
    engine.mute = false;
    return +t.toFixed(2);
  };
  const strip = async (cols, rows, step, w, h, opts = {}) => {
    const c = document.createElement("canvas"),
      x = c.getContext("2d");
    c.width = cols * w;
    c.height = rows * h;
    for (let i = 0; i < cols * rows; i++) {
      sim(step, typeof opts === "function" ? opts(i) : opts);
      input.bot = null;
      engine.render(0.016);
      x.drawImage(engine.canvas, (i % cols) * w, ((i / cols) | 0) * h, w, h);
    }
    c.style = "position:fixed;left:0;top:0;z-index:99";
    c.id = "strip";
    document.querySelector("#strip")?.remove();
    document.body.append(c);
  };
  const dev = (window.dev = { engine, world, game, story, ui, audio, input, sim, strip, unstrip: () => document.querySelector("#strip")?.remove() });
  const device = new Device(game);
  ui.offline = new Offline(base);
  story.start(params);
  // Nothing may stand still when it is shown for the first time: see warm.js
  const warm = engine.software && !params.has("warm") ? null : new Warm(engine);
  if ((game.warm = warm)) {
    engine.mute = true;
    game.frame(0.016); // the first picture is put together, but not drawn
    engine.mute = false;
    await warm.first();
  }
  ui.loading(1);
  dev.warm = warm;
  if (params.has("still")) {
    game.frame(0.016);
    game.frame(0.016);
    window.ready = true;
    return;
  }
  let last = performance.now(),
    trouble = 0;
  const loop = (t) => {
    const ms = t - last;
    last = t;
    requestAnimationFrame(loop);
    try {
      game.frame(Math.max(0.001, ms / 1000));
    } catch (e) {
      // Better one odd frame than a game that stands still
      if (trouble++ < 20) console.error(e);
    }
    device.update(ms / 1000);
    if (!warm?.working) engine.adapt(ms); // not a fair time to judge how fast this machine is
  };
  requestAnimationFrame((t) => {
    last = t;
    loop(t);
    window.ready = true;
  });
  story.rest.then(() => warm?.rest()).then(() => ui.offline.start());
}
boot().catch((e) => {
  console.error(e);
  window.failed = String(e?.stack ?? e);
  document.querySelector("#ui").insertAdjacentHTML("beforeend", `<div class="oops"><p>${e?.old ? "Åh nej! Denne browser er for gammel til at tegne øen.<br />Prøv en nyere, eller opdatér tabletten." : "Åh nej, øen kunne ikke tegnes."}</p><button onclick="location.reload()">Prøv igen</button></div>`);
});
