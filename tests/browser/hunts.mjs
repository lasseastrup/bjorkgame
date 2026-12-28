// The robot child goes out with the monster catchers: all nine hunts, one after the other. After each of them it blows the
// whistle and runs about with what that monster can do. It complains when somebody gets stuck, when something breaks, and
// when something is left behind that belonged to a hunt or a power (a tilted clock, a child as big as a house).
//
//   npm run test:hunts                           everybody together, quickly
//   npm run test:hunts -- --team 0 --only tot,gab --slow --tall --port 5320
//
//   --team   0 alone, 1 with two friends, 2 all together (whom one takes along changes most of the hunts)
//   --only   these hunts                    --slow   everybody finishes what they are saying
//   --tall   hold the phone upright         --webkit play in Safari's engine (see webkit.mjs)
//   --where  island, hq, house or shop: where the whistle is blown
import { createServer } from "vite";
import { chromium } from "playwright";
import { webkit } from "./webkit.mjs";

const arg = (k, d) => {
    const i = process.argv.indexOf(`--${k}`);
    return i < 0 ? d : (process.argv[i + 1]?.startsWith("--") ?? true) ? true : process.argv[i + 1];
  },
  KEY = "bjorkgame.pote-og-magi.v2",
  team = +arg("team", 2),
  slow = !!arg("slow", false),
  size = arg("tall", false) ? [360, 780] : [640, 360],
  where = String(arg("where", "island")).split(","),
  only = String(arg("only", "")).split(",").filter(Boolean),
  driver = arg("webkit", null),
  flags = (s) => Object.fromEntries(s.split(" ").map((k) => [k, true]));
/** Somebody who has been through the whole story, and through the door behind the pet shop. */
const save = {
  version: 2,
  name: "Robot",
  done: flags(
    "prologue rug brush outside hill jul gave_1 gave_2 gave_3 gave_4 gave_5 gave_6 gave_7 blink hjerte bamse clue_heart post_box seen_forest for_met " +
      "for_nuts for_helped bubble_told home_told seen_meadow mea_met mea_helped power_super rig_busk rig_stol rig_knap rig_told seen_beach bea_met clue_toes " +
      "bea_helped bob_met power_glide fart_by inspected mail_nat seen_bog bog_met bog_helped prut_met power_prut seen_mountain mou_met fire_lit mou_helped " +
      "fnug_met power_snow gate_told gate_open seen_dark stones horn_met horn_home_flown home_horn robbed giant_up sneeze reunited epilogue after_told " +
      "bush_told free_told gate_shut hq_in",
  ),
  friends: flags("muffin mos sol boble prut fnug horn"),
};

const server = await createServer({ server: { port: +arg("port", 5320), host: "127.0.0.1", hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const url = `http://127.0.0.1:${server.config.server.port}/`,
  browser = driver ? null : await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }),
  page = driver ? await webkit(driver) : await (await browser.newContext({ viewport: { width: size[0], height: size[1] } })).newPage(),
  errors = [],
  left = [],
  T0 = Date.now(),
  log = (t) => console.log(`${String(Math.round((Date.now() - T0) / 1000)).padStart(5)} s  ${t}`);
page.on("pageerror", (e) => errors.push(e.stack ?? String(e)));
page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.text()) && errors.push(m.text()));

/** A page that has gone round in circles for a minute is asked where it is. */
const cdp = driver ? null : await page.context().newCDPSession(page);
await cdp?.send("Debugger.enable");
const ask = async (step, args) => {
  let bell;
  const stuck = new Promise((_, no) => {
    if (!cdp) return;
    bell = setTimeout(() => {
      cdp.once("Debugger.paused", ({ callFrames }) => no(new Error(`The game has frozen here:\n${callFrames.map((c) => `    ${c.functionName || "?"} (${c.url.split("/src/").at(-1)}:${c.location.lineNumber + 1})`).join("\n")}`)));
      cdp.send("Debugger.pause");
    }, 75000);
  });
  try {
    return await Promise.race([page.evaluate(step, args), stuck]);
  } finally {
    clearTimeout(bell);
  }
};
/** Run this in the page until it says that it is finished. It may only use what it is given. */
const until = async (what, seconds, step, args) => {
  let t = 0,
    r;
  const heard = [];
  while (t < seconds) {
    r = await ask(step, args);
    t += r.t;
    heard.push(...r.log);
    if (r.err) errors.push(r.err);
    if (errors.length) throw new Error(`${what}: ${errors.join("\n\n")}\n${heard.slice(-14).join("\n")}`);
    if (r.done) return { ...r, t };
  }
  throw new Error(`${what}: nothing came of it in ${seconds} s of play: ${JSON.stringify({ ...r, log: undefined })}\n${heard.slice(-24).join("\n")}`);
};

try {
  await page.goto(`${url}?still&q=low`);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(save)]);
  await page.goto(`${url}?still&q=low&play`);
  await page.waitForFunction(() => window.dev?.story?.rest, null, { timeout: 60000 });
  const ids = await page.evaluate(
    async ([slow, team]) => {
      const st = dev.story,
        g = dev.game;
      await st.rest;
      const [{ Bot }, { HUNTS }] = await Promise.all([import("/tests/browser/bot.js"), import("/src/story/hunts/index.js")]);
      g.fast = !slow;
      g.said ??= [];
      g.save.write = () => {};
      st.hq.robot = team;
      const bot = (window.bot = new Bot(dev));
      bot.caught = () => false;
      Object.defineProperty(st.captive, "may", { get: () => false }); // play.mjs flies to the grey island, and we are busy
      window.HUNTS = HUNTS;
      for (const H of HUNTS) g.state.done[`h_${H.id}`] = true; // nobody sounds the alarm before we are ready
      g.fast = true; // whatever there still is to be said after the story
      await bot.play(20, null, { wall: 40000 });
      g.fast = !slow;
      return HUNTS.map((H) => H.id);
    },
    [slow, team],
  );
  for (const id of only.length ? only : ids) {
    await page.evaluate((id) => {
      const g = dev.game,
        hq = dev.story.hq,
        o = hq.room.origin;
      let been = true;
      for (const H of HUNTS) {
        if (H.id === id) been = false;
        if (been) g.state.done[`h_${H.id}`] = true;
        else delete g.state.done[`h_${H.id}`];
      }
      hq.fresh = null;
      hq.crumbs = null;
      g.setSpace("hq");
      g.player.place(o.x - 0.15, o.z - 1.62, 0.3, o.y);
      g.muffin.beside();
      hq.settle();
      window.bot.log.length = 0;
      g.sched.run(hq.start(HUNTS.find((H) => H.id === id)), "test");
    }, id);
    const r = await until(id, 1500, async (id) => {
      const g = dev.game,
        hq = dev.story.hq,
        t = g.time;
      bot.log.length = 0;
      let err = null;
      const done = await bot.play(30, () => g.did(`h_${id}`) && !hq.hunt && !g.cutscene, { wall: 20000 }).catch((e) => ((err = e.stack), false)),
        w = g.want,
        q = typeof w?.pos === "function" ? w.pos() : w?.pos;
      return { done, err, t: Math.max(0.5, g.time - t), log: [...bot.log], at: g.player.pos.toArray().map((v) => +v.toFixed(1)), space: g.space.id, want: q ? [q.x, q.y, q.z].map((v) => +(v ?? 0).toFixed(1)) : w && Object.keys(w), press: w?.press, scene: g.cutscene, locked: g.player.locked, button: g.button?.label };
    }, id);
    log(`${id}: a friend, after ${Math.round(r.t)} s`);
    for (const space of where) {
      const w = await until(`the power of ${id} (${space})`, 200, async ([id, space]) => {
        const g = dev.game,
          st = dev.story,
          P = st.powers,
          p = g.player,
          t = g.time,
          play = bot.step;
        let err = null;
        bot.log.length = 0;
        const idle = () => (g.ui.paper && g.ui.close(true), bot.still()); // no quests now, and whoever looks into the mirror goes on again
        bot.step = idle;
        if (st.after) st.after.evening = () => {};
        if (!window.trying) {
          window.trying = id + space;
          // Everybody who came along goes home first, and nobody sounds the alarm meanwhile
          for (const H of HUNTS) g.state.done[`h_${H.id}`] = true;
          st.hq.calling = st.hq.fresh = null;
          for (const k in st.hq.kids) st.hq.away(st.hq.kids[k]);
          if (space !== g.space.id) g.setSpace(space);
          const o = g.space.room?.origin;
          if (space === "island") p.place(17, 8, 2.4);
          else if (space === "hq") p.place(o.x - 1.5, o.z + 1.6, 2.6, o.y), st.hq.settle();
          else if (space === "house") p.place(o.x, o.z + 0.9, 0, o.y);
          else p.place(o.x, o.z + 0.4, 0, o.y);
          g.muffin.beside();
          g.cam.behind(0.4);
          g.cam.snap();
          await bot.play(3);
          // (A scene ends every power, and a rainbow may just have come out)
          for (let n = 0; n < 3 && !P.on; n++) {
            await bot.play(30, () => !g.cutscene && p.free);
            P.rest = 0;
            P.use(id);
            await bot.play(4);
          }
          if (!P.on && HUNTS.find((H) => H.id === id).power.outside && space !== "island") return (window.trying = null), (bot.step = play), { done: true, err, t: 1, log: [], left: [] };
          if (!P.on) err = `${id} does not come when one whistles`;
        }
        // Run about, jump now and then, press what there is to press
        let k = 0;
        bot.step = (dt) => {
          for (const q in bot.holds ?? {}) if ((bot.holds[q] -= dt) <= 0) g.input.release(q), delete bot.holds[q];
          k += dt;
          if (g.ui.paper) g.ui.close(true);
          g.input.bot = { move: { x: Math.sin(k * 0.7), y: Math.cos(k * 0.45) } };
          if (k % 1.7 < dt) bot.tap("jump", 0.2);
          if (k % 2.3 < dt) bot.tap("act");
        };
        const done = err ? false : await bot.play(20, () => !P.on && !P.busy, { wall: 20000 }).catch((e) => ((err = e.stack), false));
        bot.step = play;
        const left = [];
        if (done) {
          bot.step = idle;
          await bot.play(6);
          bot.step = (dt) => (idle(), bot.hurry(dt));
          await bot.play(40, () => p.free && !g.button && !g.cutscene); // it may have found something else to do on its way
          bot.step = play;
          window.trying = null;
          const is = (what, bad) => bad && left.push(what);
          is("size", Math.abs(p.size - 1) > 0.02);
          is("weight", p.weight !== 1);
          is("unseen", !!p.unseen);
          is(`locked in a scene: ${!!g.cutscene}, talking: ${g.talking?.id}`, p.locked);
          is("time", Math.abs(g.flow.now - 1) > 0.02);
          is("eyelids", g.lids.k > 0.02);
          is("dance", g.dance.on);
          is(`hour: ${g.mood.hour}`, g.mood.hour !== null && g.mood.hour !== undefined && g.mood.hour !== 21.8 && g.mood.hour !== st.house.clockHeld); // (evening falls in after.js, and the clock on the landing can be turned)
          is(`tune: ${g.mood.tune?.set}`, !!g.mood.tune);
          is(`button: ${g.button?.label}`, !!g.button);
          is("aloft", !!p.aloft);
          is("holes", g.holes.list?.length > 0);
        }
        return { done, err, t: Math.max(0.5, g.time - t), log: [...bot.log], at: p.pos.toArray().map((v) => +v.toFixed(1)), space: g.space.id, left };
      }, [id, space]);
      log(`   … and its power, ${space}`);
      if (w.left.length) left.push(log(`   LEFT BEHIND: ${w.left.join(", ")} (${w.space} ${w.at})\n${w.log.slice(-12).join("\n")}`));
    }
  }
  if (left.length) throw new Error(`${left.length} times something was left behind`);
  log(`The end: ${["alone", "with two friends", "all together"][team]}.`);
} catch (e) {
  console.error(`\nFAILED\n${e.stack}`);
  process.exitCode = 1;
} finally {
  await cdp?.send("Debugger.disable").catch(() => {});
  await (browser ?? page).close();
  await server.close();
}
