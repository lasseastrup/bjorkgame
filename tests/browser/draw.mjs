// Somebody looks round. Every room and every land is drawn, by day and by night, in sun, rain and snow, with each of the four
// qualities. It complains when the graphics card cannot read a shader, and when a picture is nearly empty: a cellar without
// walls is not an error to a computer, only to a child.
//
//   npm run test:draw                                  all of it, a minute or two
//   npm run test:draw -- --q low,ultra --pictures out  ... and the pictures are kept in this folder
//   npm run test:draw -- --only cellar                 only what is called something like this
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "playwright";
import { KEY, finished } from "./finished.mjs";

const arg = (k, d) => {
    const i = process.argv.indexOf(`--${k}`);
    return i < 0 ? d : (process.argv[i + 1]?.startsWith("--") ?? true) ? true : process.argv[i + 1];
  },
  qualities = String(arg("q", "low,medium,high,ultra")).split(","),
  pictures = arg("pictures", null),
  /** So much of a picture has to have something on it. The sky is empty, and half of everything may be sky. */
  LEAST = 0.2,
  only = arg("only", null);

const server = await createServer({ server: { port: +arg("port", 5340), host: "127.0.0.1", hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }),
  url = `http://127.0.0.1:${server.config.server.port}/`,
  T0 = Date.now(),
  log = (t) => console.log(`${String(Math.round((Date.now() - T0) / 1000)).padStart(5)} s  ${t}`),
  wrong = [];

/** What there is to see: the place, where one stands, the time of day, and what falls from the sky. */
const VIEWS = [
  ["hill", "island", 8, 16, 2.6, 11],
  ["hill at night", "island", 8, 16, 2.6, 23],
  ["hill in the rain", "island", 8, 16, 2.6, 14, "regn"],
  ["hill with a rainbow", "island", 8, 16, 2.6, 14, "regnbue"],
  ["hill at Christmas", "island", 8, 16, 2.6, 16, "jul"],
  ["headquarters outside", "island", 13, 6, 2.9, 16],
  ["forest", "island", -121, 26, -1.6, 12],
  ["meadow", "island", 60, 112, 0, 13],
  ["beach", "island", 188, 26, 1.2, 15],
  ["bog", "island", 96, -76, 2.4, 9],
  ["mountain", "island", -92, -104, 3, 12],
  ["dark forest", "island", 10, -160, 3.1, 22],
  ["shop", "shop"],
  ["cellar", "cellar"],
  ["house", "house"],
  ["headquarters", "hq"],
  ["tunnel", "tunnel"],
  ["dream", "dream"],
  ["grey kingdom", "grey"],
];

async function look(q) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.stack ?? String(e)));
  page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.text()) && errors.push(m.text()));
  await page.goto(`${url}?still&q=${q}`);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(finished)]);
  await page.goto(`${url}?still&q=${q}`);
  await page.waitForFunction(() => window.dev?.story?.rest, null, { timeout: 60000 });
  const say = (name, r) => {
    if (pictures) mkdirSync(pictures, { recursive: true }), writeFileSync(`${pictures}/${name.replace(/ /g, "_")}_${q}.jpg`, Buffer.from(r.picture.split(",")[1], "base64"));
    const why = [...errors.splice(0), ...(r.full < LEAST ? [`only ${Math.round(r.full * 100)} % of the picture has anything on it`] : [])];
    log(`${q.padEnd(6)} ${name}: ${Math.round(r.full * 100)} %, ${r.triangles} triangles${why.length ? "  <-- !" : ""}`);
    for (const w of why) wrong.push(`${name} (${q}): ${w}`);
  };
  await page.evaluate(helpers);
  say("front page", await page.evaluate(async () => (await seconds(3), await draw())));
  await page.goto(`${url}?still&q=${q}&play`);
  await page.waitForFunction(() => window.dev?.story?.rest, null, { timeout: 60000 });
  await page.evaluate(helpers);
  await page.evaluate(() => seconds(12)); // whoever comes home is greeted first
  for (const [name, space, x, z, yaw, hour, falls] of VIEWS) {
    if (only && !name.includes(only)) continue;
    const r = await page.evaluate(
      async ([space, x, z, yaw, hour, falls]) => {
        const g = dev.game,
          st = dev.story,
          W = st.weather;
        g.hush();
        if (space === "dream") st.hq.dream; // it is not built before somebody falls asleep
        g.setSpace(space);
        const o = g.space.room?.origin,
          cloud = g.space.room?.clouds?.[0].home; // in a dream there is nothing else to stand on
        if (cloud) g.player.place(cloud.x, cloud.z, 0, cloud.y), g.space.room.camera.at.set(cloud.x, cloud.y + 1.1, cloud.z);
        else if (o) g.player.place(o.x, o.z + 0.8, Math.PI, o.y);
        else g.player.place(x, z, yaw);
        g.muffin.beside();
        if (!o) g.cam.behind(yaw, 0.16);
        g.cam.snap();
        g.mood.hour = hour ?? 12;
        g.mood.snapLight = true;
        st.jul.white(+(falls === "jul"));
        W.wish(falls === "jul" ? "sne" : (falls ?? "sol"));
        W.now = { ...W.want };
        await seconds(falls ? 4 : 1.5);
        return await draw();
      },
      [space, x, z, yaw, hour, falls],
    );
    say(name, r);
  }
  await page.close();
}

/** What the page needs to be looked at. */
async function helpers() {
  const st = dev.story,
    g = dev.game;
  await st.rest;
  g.save.write = () => {};
  g.fast = true;
  const { Sight } = await import("/tests/browser/sight.js"),
    sight = new Sight(dev),
    c = Object.assign(document.createElement("canvas"), { width: 320, height: 180 }),
    x = c.getContext("2d", { willReadFrequently: true });
  window.seconds = async (s) => {
    for (let t = 0; t < s; t += 0.25) dev.sim(0.25, { dt: 1 / 20 }), await new Promise((r) => setTimeout(r, 0));
  };
  /** Draws what there is, and measures how much of it is not just one colour. */
  window.draw = async () => {
    await sight.check();
    dev.engine.render(1 / 60);
    const triangles = dev.engine.renderer.info.render.triangles;
    x.drawImage(dev.engine.canvas, 0, 0, 320, 180);
    const d = x.getImageData(0, 0, 320, 180).data,
      grey = (i) => 0.3 * d[4 * i] + 0.6 * d[4 * i + 1] + 0.1 * d[4 * i + 2];
    let n = 0;
    for (let y = 0; y < 179; y++) for (let k = 0; k < 319; k++) if (Math.max(Math.abs(grey(y * 320 + k) - grey(y * 320 + k + 1)), Math.abs(grey(y * 320 + k) - grey(y * 320 + k + 320))) > 2) n++;
    return { full: n / (179 * 319), triangles, picture: c.toDataURL("image/jpeg", 0.85) };
  };
}

try {
  await Promise.all(qualities.map((q) => look(q).catch((e) => (wrong.push(`${q}: ${e.stack ?? e}`), log(`${q}  <-- !`)))));
  if (wrong.length) console.error(`\nFAILED\n${wrong.join("\n\n")}`), (process.exitCode = 1);
  else log("Everything can be seen.");
} finally {
  await browser.close();
  await server.close();
  process.exit();
}
