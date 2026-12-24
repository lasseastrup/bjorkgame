// A family drives off: first visit, one press on "Hent hele spillet", no net, and the game opens all the same.
// Then a new version comes out while nobody is looking, and what was whole is whole again by itself.
//
//   npm run test:offline                      builds the game as it will be published, and tries all of it
//   npm run test:offline -- --at <address>    only the drive, with the game that lies at this address
import { build, preview } from "vite";
import { chromium } from "playwright";
import { tmpdir } from "node:os";
import { mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";

const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d),
  at = arg("at", null),
  port = +arg("port", 5320),
  base = "/bjorkgame/",
  outDir = mkdtempSync(join(tmpdir(), "pote-")),
  url = at ?? `http://127.0.0.1:${port}${base}`;
const T0 = Date.now(),
  log = (t) => console.log(`${((Date.now() - T0) / 1000).toFixed(1).padStart(6)} s  ${t}`),
  must = (ok, what) => {
    if (!ok) throw new Error(what);
  };

/** A version of the game, with a number in the code and a piece of news that nobody asks for before late in the story. */
const publish = (version) =>
  build({
    base,
    logLevel: "error",
    build: { outDir, emptyOutDir: true },
    plugins: [
      {
        name: "version",
        transform: (code, id) => (id.endsWith("/src/main.js") ? `${code}\nwindow.version = ${version};` : null),
        buildStart() {
          this.emitFile({ type: "asset", name: "news.txt", source: `This is number ${version}` });
        },
      },
    ],
  });
let server = null;
const net = async (on) => {
  await context.setOffline(!on);
  if (at) return;
  if (on) server = await preview({ base, build: { outDir }, preview: { port, host: "127.0.0.1", strictPort: true }, logLevel: "error" });
  else server.httpServer.closeAllConnections(), await new Promise((ok) => server.httpServer.close(ok));
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }),
  context = await browser.newContext({ viewport: { width: 480, height: 270 } }),
  errors = [];

/** Somebody opens the game, from nothing. */
async function open(where = context, before = null) {
  const page = await where.newPage();
  page.on("pageerror", (e) => errors.push(String(e.stack ?? e)));
  await before?.(page);
  await page.goto(`${url}?q=low`);
  await page.waitForFunction(() => window.ready || window.failed, null, { timeout: 60000 });
  await page.evaluate(() => window.dev && (dev.engine.mute = true)); // drawing without a graphics card takes all the time there is
  return page;
}
/** Is everything there: the friends, a voice and a face? */
async function works(page) {
  const r = await page.evaluate(async () => {
    if (window.failed) return { failed: window.failed };
    await dev.story.rest;
    dev.game.audio.unlock();
    const line = await dev.audio.load("voice", "pro_1").then((b) => b.duration, (e) => String(e)),
      face = await new Promise((ok) => Object.assign(new Image(), { onload: () => ok(true), onerror: () => ok(false), src: dev.ui.img("mormor") }));
    return { friends: Object.keys(dev.story.monsters ?? {}).length, line, face, version: window.version };
  });
  must(!r.failed && r.line > 1 && r.face, `it does not work: ${JSON.stringify(r)}`);
  return r;
}
const missing = (page) => page.evaluate(async () => ((dev.ui.offline.files = null), (await dev.ui.offline.missing()).map((f) => f.url)));

try {
  if (!at) {
    await publish(1);
    const code = readdirSync(join(outDir, "assets")).filter((f) => f.endsWith(".js"));
    must(code.length === 1, `somebody who plays while a new version comes out would lose a part of the game: ${code}`);
    log("built");
  }
  await net(true);

  // The first visit ever: the button is pressed at once, and off they go
  let page = await open();
  log("the title page is there");
  const got = await page.evaluate(async () => {
    let last;
    await dev.ui.offline.fetchAll((...a) => (last = a));
    return last;
  });
  log(`everything fetched: ${got.map((n) => (n / 1e6).toFixed(1)).join(" of ")} MB`);
  must(got[0] === got[1] && !(await missing(page)).length, "not everything was fetched");
  await page.close();
  await net(false);
  page = await open();
  const first = await works(page);
  log(`in the car: ${JSON.stringify(first)}`);
  must(!(await missing(page)).length, "the button has forgotten that everything is there");
  await page.close();

  if (!at) {
    // Home again, and there is a new version
    await publish(2);
    await net(true);
    page = await open();
    const until = Date.now() + 40000;
    while ((await missing(page)).length && Date.now() < until) await page.waitForTimeout(300);
    const left = await missing(page),
      kept = await page.evaluate(async () => (await (await caches.open("pote-og-magi")).keys()).filter((r) => /\/news-|\/index-.*js$/.test(r.url)).length);
    must(!left.length, `the new version did not come home by itself: ${left.slice(0, 5)}`);
    must(kept === 2, `the old version still takes up room: ${kept}`);
    log("a new version, whole again by itself, and the old one is thrown out");
    await page.close();

    // A tab that has slept since the old version asks for a file that is gone
    const tablet = await browser.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: "block" });
    let asked = 0;
    page = await open(tablet, (p) => p.route(/assets\/index-.*\.js/, (r) => (asked++ ? r.continue() : r.fulfill({ status: 404 }))));
    log(`an old tab wakes up and finds its way: asked ${asked} times`);
    await tablet.close();

    await net(false);
    page = await open();
    const second = await works(page);
    log(`in the car again: ${JSON.stringify(second)}`);
    must(first.version === 1 && second.version === 2, "it is still the old version");
  }
  must(!errors.length, errors.join("\n"));
  log("ok");
} catch (e) {
  console.error(e, errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit();
}
