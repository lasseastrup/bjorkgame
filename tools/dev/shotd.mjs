// Screenshot service for development: keeps pages open so looking is quick.
//   node tools/dev/shotd.mjs            starts on :5198 (and Vite on :5199)
//   curl -s localhost:5198 -d '{"js":"...","out":"/path.png"}'
// Fields: page (name), url (query string), w, h, dpr, js (async body, gets `dev`), out, reload, clip,
//   date (a new page thinks it is that day: no Christmas tree in June)
import http from "node:http";
import { createServer } from "vite";
import { chromium } from "playwright";
const PORT = +(process.env.PORT || 5198),
  VITE = +(process.env.VITE || PORT + 1);
const vite = await createServer({ cacheDir: process.env.VITE_CACHE || undefined, server: { port: VITE, strictPort: true, host: "127.0.0.1", hmr: false, watch: { ignored: ["**/node_modules/**", "**/.git/**", "**/tools/**", "**/dist/**"] } }, logLevel: "error", clearScreen: false });
await vite.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const pages = new Map();
async function get(o) {
  const name = o.page || "main";
  let p = pages.get(name);
  const url = `http://127.0.0.1:${VITE}/${o.url ?? "?still&q=high"}`;
  if (!p || o.fresh) {
    await p?.page.context().close();
    const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 720 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.touch });
    if (o.date)
      await ctx.addInitScript((day) => {
        const D = Date,
          off = new D(day) - new D();
        globalThis.Date = class extends D {
          constructor(...a) {
            a.length ? super(...a) : super(D.now() + off);
          }
          static now() {
            return D.now() + off;
          }
        };
      }, o.date);
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    p = { page, logs: [], url: "" };
    page.on("console", (m) => m.type() !== "debug" && !/GPU stall|vite/.test(m.text()) && p.logs.push(`${m.type()}: ${m.text().slice(0, 1500)}`));
    page.on("pageerror", (e) => p.logs.push(`ERROR ${e.message}\n${(e.stack || "").split("\n").slice(0, 4).join("\n")}`));
    pages.set(name, p);
  }
  if (o.w && o.h) await p.page.setViewportSize({ width: o.w, height: o.h });
  if (o.reload || p.url !== url) {
    vite.moduleGraph.invalidateAll();
    p.url = url;
    p.logs.length = 0;
    await p.page.goto(url, { waitUntil: "domcontentloaded" });
    const t0 = Date.now();
    while (Date.now() - t0 < 80000) {
      if (p.logs.some((l) => l.startsWith("ERROR"))) break; // a crash at start: report it at once
      if (await p.page.evaluate(() => !!window.ready).catch(() => false)) break;
      await new Promise((r) => setTimeout(r, 120));
    }
  }
  return p;
}
http
  .createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    const t = Date.now();
    try {
      const o = JSON.parse(body || "{}");
      const p = await get(o);
      let value;
      if (o.js) value = await p.page.evaluate(`(async()=>{const dev=window.dev;${o.js}})()`);
      if (o.out) await p.page.screenshot({ path: o.out, clip: o.clip, timeout: 100000, type: o.out.endsWith("jpg") ? "jpeg" : "png", ...(o.out.endsWith("jpg") ? { quality: 88 } : {}) });
      res.end(JSON.stringify({ ms: Date.now() - t, value, logs: p.logs.splice(0) }, null, 1) + "\n");
    } catch (e) {
      res.end(JSON.stringify({ error: String(e.message || e).slice(0, 1500), logs: pages.get("main")?.logs.splice(0) }, null, 1) + "\n");
    }
  })
  .listen(PORT, () => console.log("ready"));
