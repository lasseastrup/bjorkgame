// A robot child plays the whole fairy tale in a real browser and complains about everything that goes wrong.
//
//   npm run test:play                                   the whole story, quickly, with a reload now and then
//   npm run test:play -- --order beach,dark --until gate_open --reload 60 --slow --port 5310
//
//   --order   which lands to visit first     --until   stop when this has happened (default: epilogue)
//   --reload  game seconds between reloads   --slow    everybody finishes what they are saying
//   --wander  come to people from any side   --tall    hold the phone upright
//   --save    begin from this saved game     --webkit  play in Safari's engine (see webkit.mjs)
//   --jul     it is Christmas Eve, and the presents come first (--jul 31: New Year's Eve, and everybody jumps)
//   --eyes    a folder for pictures of every moment when something hides the hero or the one who speaks (use with --slow)
//   --board   … and one of every shot in every scene: the whole story as a storyboard
//   --at      play the game that lies at this address, as everybody else gets it, and not the one in this folder
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "playwright";
import { webkit } from "./webkit.mjs";

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i < 0 ? d : (process.argv[i + 1]?.startsWith("--") ?? true) ? true : process.argv[i + 1];
};
const order = String(arg("order", "")).split(",").filter(Boolean),
  goal = arg("until", "epilogue"),
  every = +arg("reload", 150),
  fast = !arg("slow", false),
  wander = arg("wander", false) ? 6 : 0,
  eyes = arg("eyes", null),
  board = arg("board", false),
  day = arg("jul", false),
  jul = day === true ? 24 : +day,
  at = arg("at", null),
  size = [[640, 360], [426, 240], [360, 780], [220, 476]][(arg("tall", false) ? 2 : 0) + (eyes ? 1 : 0)],
  KEY = "bjorkgame.pote-og-magi.v2";

const server = at ? null : await createServer({ server: { port: +arg("port", 5310), host: "127.0.0.1", hmr: false, watch: null }, logLevel: "error" });
await server?.listen();
const url = at ?? `http://127.0.0.1:${server.config.server.port}/`;
// A game out in the world has no robot lying next to it: it brings itself along
const robot = at ? `data:text/javascript;base64,${readFileSync(new URL("./bot.js", import.meta.url)).toString("base64")}` : "/tests/browser/bot.js";
const driver = arg("webkit", null);
const browser = driver ? null : await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = driver ? await webkit(driver) : await (await browser.newContext({ viewport: { width: size[0], height: size[1] } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.stack ?? String(e)));
page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.text()) && errors.push(m.text()));

const save = arg("save", null);
await page.goto(`${url}?still&q=low`);
await page.evaluate(([k, v]) => (v ? localStorage.setItem(k, v) : localStorage.clear()), [KEY, save && readFileSync(save, "utf8")]);

let clock = 0,
  quiet = 0,
  last = 0,
  ok = false;
const T0 = Date.now(),
  log = (t) => console.log(`${String(Math.round((Date.now() - T0) / 1000)).padStart(5)} s  ${t}`);
let pictures = 0;
/** One picture for a person to look at: was it meant like this? */
const keep = (e) => {
  mkdirSync(eyes, { recursive: true });
  const name = `${String(++pictures).padStart(3, "0")} ${e.what} ${e.line}.jpg`;
  writeFileSync(`${eyes}/${name}`, Buffer.from(e.picture.split(",")[1], "base64"));
  if (e.what !== "shot") log(`   eyes: ${name}, ${(e.end - e.start).toFixed(1)} s, ${e.scene ? "in a scene" : "in play"}, ${e.space} ${e.at.join(", ")}`);
};
try {
  while (!ok) {
    await page.goto(`${url}?still&q=low&play${jul ? `&jul=${jul}` : ""}`);
    await page.waitForFunction(() => window.dev?.story?.rest, null, { timeout: 60000 });
    await page.evaluate(async ([robot, fast, wander, eyes, board, team]) => {
      await dev.story.rest;
      const { Bot } = await import(robot);
      dev.game.fast = fast;
      dev.game.said ??= [];
      dev.story.hq.robot = team; // whom it takes along on a hunt: 0 nobody, 1 two, 2 everybody
      window.bot = new Bot(dev);
      window.bot.wander = wander;
      if (robot.startsWith("/")) window.bot.sight = new (await import("/tests/browser/sight.js")).Sight(dev);
      if (eyes) window.bot.eyes = new (await import("/tests/browser/eyes.js")).Eyes(dev, { board });
    }, [robot, fast, wander, !!eyes, !!board, driver ? 0 : arg("tall", false) ? 1 : 2]);
    for (let round = 0; round < every && !ok; ) {
      const r = await page.evaluate(
        async ([goal, order, seconds]) => {
          const g = dev.game,
            st = dev.story,
            t = g.time,
            b = window.bot;
          const next = order.find((id) => st.quests[id] && !st.quests[id].done);
          if (next && st.roaming && !st.active && st.aimed !== next) st.aim(next), st.suggest();
          b.log.length = 0;
          let err = null;
          const ok = await b.play(seconds, () => g.did(goal), { wall: 20000 }).catch((e) => ((err = e.stack), false));
          dev.story.calm() ? g.keep() : g.save.write(); // as Device does while somebody plays
          return { ok, err, t: g.time - t, log: b.log, at: [g.player.pos.x, g.player.pos.y, g.player.pos.z].map((v) => +v.toFixed(1)), space: g.space.id, region: g.region, active: st.active?.id, want: g.want && Object.keys(g.want).join(), label: g.near?.label, done: Object.keys(g.state.done).length, fps: null };
        },
        [goal, order, Math.min(eyes ? 8 : 30, every - round)],
      );
      round += Math.max(1, r.t);
      clock += r.t;
      for (const l of r.log) log(l);
      if (eyes) for (const e of await page.evaluate(() => window.bot.eyes.events.splice(0))) keep(e);
      ok = r.ok;
      quiet = r.done === last ? quiet + r.t : 0;
      last = r.done;
      if (r.err) errors.push(r.err);
      if (errors.length) throw new Error(errors.join("\n\n"));
      if (quiet > 420) throw new Error(`Nothing happens any more: ${JSON.stringify({ ...r, log: undefined })}`);
    }
    if (!ok) log(`— reload at ${Math.round(clock)} s of play —`);
  }
  log(`The end: ${goal} after ${Math.round(clock / 60)} minutes of play.`);
} catch (e) {
  console.error(`\nFAILED after ${Math.round(clock)} s of play\n${e.stack}`);
  process.exitCode = 1;
  const state = await page.evaluate((k) => localStorage.getItem(k), KEY).catch(() => null);
  if (state) console.error(`\nThe saved game:\n${state}`);
} finally {
  await (browser ?? page).close();
  await server?.close();
}
