// Builds the game as it will be published, plays a little, fetches the rest for a long drive, cuts the net and
// opens it again.   npm run test:offline [-- --port 5320]
import { build, preview } from "vite";
import { chromium } from "playwright";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";

const port = +(process.argv[process.argv.indexOf("--port") + 1] || 5320) || 5320,
  base = "/bjorkgame/",
  outDir = mkdtempSync(join(tmpdir(), "pote-"));
const T0 = Date.now(),
  log = (t) => console.log(`${((Date.now() - T0) / 1000).toFixed(1).padStart(6)} s  ${t}`);
await build({ base, logLevel: "error", build: { outDir, emptyOutDir: true } });
log("built");
const server = await preview({ base, build: { outDir }, preview: { port, host: "127.0.0.1", strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: 480, height: 270 } }),
  page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(String(e.stack ?? e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const url = `http://127.0.0.1:${port}${base}?q=low`;
try {
  await page.goto(url);
  await page.waitForFunction(() => window.ready || window.failed, null, { timeout: 60000 });
  log("the title page is there");
  await page.evaluate(() => (dev.engine.mute = true)); // drawing without a graphics card takes all the time there is
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  log("the drawer is open");
  const got = await page.evaluate(async () => {
    let last;
    await dev.ui.offline.fetchAll((a, b) => (last = [a, b]));
    return { last, missing: (await dev.ui.offline.missing()).length };
  });
  log(`everything fetched: ${(got.last[0] / 1e6).toFixed(1)} of ${(got.last[1] / 1e6).toFixed(1)} MB, ${got.missing} files missing`);
  if (got.missing || got.last[0] !== got.last[1]) throw new Error("not everything was fetched");
  // The first visit has fetched the page itself before the service worker was there
  await page.reload();
  await page.waitForFunction(() => window.ready || window.failed, null, { timeout: 60000 });
  await context.setOffline(true);
  await server.close?.();
  await new Promise((r) => server.httpServer.close(r)).catch(() => {});
  if (errors.length) throw new Error(errors.join("\n"));
  await page.reload();
  await page.waitForFunction(() => window.ready || window.failed, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    if (window.failed) return { failed: window.failed };
    await dev.story.rest;
    dev.game.audio.unlock();
    const line = await dev.audio.load("voice", "pro_1").then((b) => b.duration, (e) => String(e)),
      face = await new Promise((ok) => Object.assign(new Image(), { onload: () => ok(true), onerror: () => ok(false), src: dev.ui.img("mormor") }));
    return { friends: Object.keys(dev.story.monsters ?? {}).length, line, face };
  });
  log(`without a net: ${JSON.stringify(r)}`);
  if (r.failed || !(r.line > 1) || !r.face) throw new Error("it does not work without a net");
  log("ok");
} catch (e) {
  console.error(e, errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit();
}
