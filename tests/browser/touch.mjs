// Somebody touches everything. Wherever a button comes up by itself, in the shop, the house, the headquarters, the cellar or
// out on the island, it is pressed, and whatever comes of it is played to the end. It complains when somebody never gets
// away again, when something breaks, when something cannot be drawn, and when something is left behind.
//
//   npm run test:touch                                   all of it, a few minutes
//   npm run test:touch -- --only house,hq --port 5350    these places
//   npm run test:touch -- --slow --only answers,scenes   everything Mormor asks, and all three answers (walking about, and in a scene)
//   npm run test:touch -- --slow --only fruit            one of each: shaken down, picked up and eaten
//
//   --slow   everybody takes the time it takes, and every button on the way has to be pressed
//   --tall   hold the phone upright          --webkit  in Safari's engine (see webkit.mjs)
//   --what   only what has this written on it (--what Pandekager)
import { createServer } from "vite";
import { chromium } from "playwright";
import { webkit } from "./webkit.mjs";
import { KEY, finished } from "./finished.mjs";

const arg = (k, d) => {
    const i = process.argv.indexOf(`--${k}`);
    return i < 0 ? d : (process.argv[i + 1]?.startsWith("--") ?? true) ? true : process.argv[i + 1];
  },
  places = String(arg("only", "shop,house,hq,cellar,island")).split(","),
  driver = arg("webkit", null),
  slow = !!arg("slow", false),
  what = arg("what", null),
  tall = arg("tall", false);

const server = await createServer({ server: { port: +arg("port", 5350), host: "127.0.0.1", hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const url = `http://127.0.0.1:${server.config.server.port}/`,
  browser = driver ? null : await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }),
  page = driver ? await webkit(driver) : await (await browser.newContext({ viewport: tall ? { width: 360, height: 780 } : { width: 640, height: 360 } })).newPage(),
  errors = [],
  wrong = [],
  T0 = Date.now(),
  log = (t) => console.log(`${String(Math.round((Date.now() - T0) / 1000)).padStart(5)} s  ${t}`);
page.on("pageerror", (e) => errors.push(e.stack ?? String(e)));
page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.text()) && errors.push(m.text()));

/** Somebody who has been through the whole story comes home. */
async function open() {
  await page.goto(`${url}?still&q=low&play`);
  await page.waitForFunction(() => window.dev?.story?.rest, null, { timeout: 60000 });
  await page.evaluate(async (slow) => {
    const st = dev.story,
      g = dev.game;
    await st.rest;
    const [{ Bot }, { Sight }, { leftBehind }, { HUNTS }] = await Promise.all([import("/tests/browser/bot.js"), import("/tests/browser/sight.js"), import("/tests/browser/left.js"), import("/src/story/hunts/index.js")]),
      bot = (window.bot = new Bot(dev));
    bot.sight = new Sight(dev);
    bot.caught = () => false;
    g.save.write = () => {};
    g.said ??= [];
    g.fast = true;
    for (const H of HUNTS) g.state.done[`h_${H.id}`] = true; // all nine are caught, and nobody sounds the alarm
    await bot.play(20, null, { wall: 40000 }); // whoever comes home is greeted first
    g.fast = !slow;
    let turn = 0;
    bot.pick = (n) => turn++ % n; // first the first, then the second …
    const step = bot.step;
    bot.left = () => leftBehind(dev);
    const lava = st.house.lounge;
    bot.playing = () => !!(bot.doing?.busy || lava.on || st.captive.on);
    /** No quests: only what the button leads to. */
    bot.step = function (dt) {
      const ok = document.querySelector("[data-ok]"); // "that's me", in front of the looking glass
      if (ok) ok.click();
      if (g.ui.paper) g.ui.close(true);
      if (g.cutscene || g.button?.solo || (this.playing() && !lava.on)) return step.call(this, dt);
      const o = st.house.room.origin,
        cookie = lava.on && lava.toys.find((q) => q.cookie && !q.gone);
      if (cookie) g.player.place(o.x + cookie.x, o.z + cookie.z, g.player.yaw, cookie.mesh.position.y); // it is better at eating than at jumping
      for (const k in this.holds ?? {}) if ((this.holds[k] -= dt) <= 0) g.input.release(k), delete this.holds[k];
      this.still();
    };
    /** Shake it down, pick it up, and eat it. */
    window.pluck = async ({ label, from: f }, name) => {
      const F = st.fruit,
        T = g.time,
        eaten = () => g.stats[`ate_${label}`] ?? 0,
        n = eaten(),
        till = async (what, fn, seconds = 20) => {
          if (!(await bot.play(seconds, fn, { wall: 30000 }))) throw new Error(`${what}\n${bot.log.slice(-8).join("\n")}`);
        };
      let err = null;
      try {
        if (g.space.id !== "island") g.setSpace("island");
        g.player.place(f.x + Math.min(1.6, f.r * 0.7), f.z, -Math.PI / 2);
        g.muffin.beside();
        await till("nothing to shake here", () => F.tree.pos() && F.tree.when() && F.near === f);
        g.doAction(F.tree);
        await till("nothing fell down", () => F.lying.some((q) => q.down && !q.taken));
        const q = F.lying.find((q) => q.down && !q.taken);
        g.player.place(q.mesh.position.x + 0.5, q.mesh.position.z, -Math.PI / 2);
        await till("it cannot be picked up", () => F.ground.pos() && F.ground.when());
        g.doAction(F.ground);
        await till("it never got to the mouth", () => F.held?.ready);
        await till("it was never eaten up", () => (F.hand.when() && !F.hand.busy && g.doAction(F.hand), eaten() > n), 40);
        await till("never came back", () => !F.held && bot.calm());
        await bot.play(4);
      } catch (e) {
        err = e.stack;
      }
      return { name, err, left: err ? [] : bot.left(), t: g.time - T };
    };
    /** She asks, and gets this answer. */
    window.talk = async (a, name) => {
      const M = st.home.mormor,
        T = g.time,
        n = g.stats.answers ?? 0,
        choose = bot.pick;
      let err = null,
        quiet = 0;
      try {
        if (g.space.id !== M.space) g.setSpace(M.space);
        g.player.place(M.pos.x + Math.sin(M.yaw) * 1.1, M.pos.z + Math.cos(M.yaw) * 1.1, M.yaw + Math.PI, M.pos.y);
        g.muffin.beside();
        st.talk.asked.clear();
        bot.pick = () => a.k;
        const say = () => g.say(a.ask, { actor: M.actor }),
          job = g.sched.run(a.staged ? g.scene(say()) : say());
        bot.doing = { get busy() { return !job.done; } };
        const back = await bot.play(120, () => (quiet = bot.calm() ? quiet + 1 / 30 : 0) > 0.6, { wall: 60000 });
        if (!back) err = `never came back\n${bot.log.slice(-8).join("\n")}`;
        else if ((g.stats.answers ?? 0) === n) err = `nobody could answer\n${bot.log.slice(-8).join("\n")}`;
      } catch (e) {
        err = e.stack;
      }
      bot.pick = choose;
      bot.doing = null;
      return { name, err, left: err ? [] : bot.left(), t: g.time - T };
    };
    bot.calm = () => !g.cutscene && !bot.playing() && g.player.free && !g.player.ride && !g.ui.paper && !st.locked;
  }, slow);
}
const things = (space) =>
  page.evaluate(async (space) => {
    const { ANSWERS } = await import("/src/content/answers.js"),
      told = Object.keys(ANSWERS).flatMap((ask) => [0, 1, 2].map((k) => ({ ask, k, label: ask, icon: k + 1, staged: space === "scenes" })));
    if (space === "fruit") {
      const kinds = new Map(dev.story.fruit.from.map((f) => [f.kind, f]));
      return (window.todo = [...kinds].map(([label, from]) => ({ label, icon: "fruit", from }))).length;
    }
    return (window.todo = /answers|scenes/.test(space) ? told : dev.game.actions.filter((a) => a.space === space)).length;
  }, space);

try {
  await page.goto(`${url}?still&q=low`);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(finished)]);
  await open();
  for (const space of places) {
    const n = await things(space);
    log(`${space}: ${n} things to touch`);
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(
        async ([space, i, what]) => {
          const g = dev.game,
            st = dev.story,
            p = g.player,
            a = window.todo[i],
            name = `${a.label || "—"} (${a.icon})`;
          if (what && !name.includes(what)) return null;
          bot.log.length = 0;
          if (a.ask) return window.talk(a, name);
          if (a.from) return window.pluck(a, name);
          if (!g.actions.includes(a)) return { name, not: "gone" };
          if (g.space.id !== space) g.setSpace(space);
          const q = typeof a.pos === "function" ? a.pos() : a.pos;
          if (!q) return { name, not: "not here now" };
          const o = g.space.room?.origin ?? { x: 0, z: 0 },
            d = Math.hypot(o.x - q.x, o.z - q.z) || 1;
          if (q !== p.pos) p.place(q.x + ((o.x - q.x) / d) * 0.35, q.z + ((o.z - q.z) / d) * 0.35, Math.atan2(q.x - o.x, q.z - o.z), g.space.outside ? null : (q.y ?? null));
          g.muffin.beside();
          g.cam.snap();
          let err = null,
            quiet = 0;
          const T = g.time;
          try {
            await bot.play(1.2, null, { wall: 20000 });
            if (!(await bot.play(25, () => !a.busy && (a.when?.() ?? true), { wall: 20000 }))) return { name, not: "not now" }; // (somebody may have to finish what they are saying)
            bot.doing = a;
            g.doAction(a);
            const back = await bot.play(300, () => (quiet = bot.calm() ? quiet + 1 / 30 : 0) > 1.5, { wall: 60000 });
            if (!back) err = `never came back: ${JSON.stringify({ busy: a.busy, cutscene: !!g.cutscene, free: p.free, ride: !!p.ride, paper: g.ui.paper, locked: st.locked, button: g.button?.label, space: g.space.id })}\n${bot.log.slice(-8).join("\n")}`;
          } catch (e) {
            err = e.stack;
          }
          const left = err ? [] : bot.left();
          bot.doing = null;
          return { name, err, left, t: g.time - T };
        },
        [space, i, what],
      );
      if (!r) continue;
      const why = [...errors.splice(0), ...(r.err ? [r.err] : []), ...(r.left?.length ? [`left behind: ${r.left.join(", ")}`] : [])];
      log(`  ${r.name}: ${r.not ?? `${Math.round(r.t)} s`}${why.length ? "  <-- !" : ""}`);
      for (const w of why) wrong.push(`${space}, ${r.name}: ${w}`);
      if (r.err) await open(), await things(space); // on with the next one
    }
  }
  if (wrong.length) throw new Error(wrong.join("\n\n"));
  log("Everything has been touched, and everything still works.");
} catch (e) {
  console.error(`\nFAILED\n${e.stack}`);
  process.exitCode = 1;
} finally {
  await (browser ?? page).close();
  await server.close();
  process.exit();
}
