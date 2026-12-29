// The film camera. It opens the game, stages one shot (shots/<name>.js) and takes it picture by picture: the game's clock only moves
// when a picture is finished, so a slow computer films as smoothly as a fast one. Nothing is played: every sound the game would have
// made is written down with its time, strength and place, for mix.py.
//
//   node tools/trailer/film.mjs b2 --look 6                    a quick look: every 6th picture, small, on one sheet
//   node tools/trailer/film.mjs b2 --cut b6:0-90,b7a:4-56      these pictures of these clips, in full size
//
//   --q low…ultra   the quality      --save fresh   nobody has played yet      --date 2026-12-24   on another day
//   --threads n     for the drawing  --port n       use a server that is already running
import { chromium } from "playwright";
import { createServer } from "vite";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { finished, KEY } from "../../tests/browser/finished.mjs";
import { HERE, ROOT, WORK } from "./where.mjs";

const A = process.argv.slice(2), shot = A[0], opt = (k, d) => (A.includes("--" + k) ? A[A.indexOf("--" + k) + 1] : d);
const look = +opt("look", 0), W = +opt("w", look ? 400 : 1920), H = +opt("h", look ? 225 : 1080), every = look || 1, fps = 30, out = look ? `${WORK}/look` : `${WORK}/full`;
const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(6), ...a);
const env = { ...process.env, LIBGL_ALWAYS_SOFTWARE: "1", GALLIUM_DRIVER: "llvmpipe", EGL_PLATFORM: "surfaceless", ...(opt("threads", null) ? { LP_NUM_THREADS: opt("threads") } : {}) };
const server = opt("port") ? null : await createServer({ root: ROOT, cacheDir: `${WORK}/vite`, server: { port: 5400 + (process.pid % 400), host: "127.0.0.1", hmr: false, watch: null }, logLevel: "error" });
await server?.listen();
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, env, args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-watchdog", "--use-gl=angle", "--use-angle=gl-egl", "--js-flags=--max-old-space-size=4000"] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await ctx.addInitScript(({ day, key, save }) => {
  const D = Date, off = new D(day) - new D();
  globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } };
  try { if (save && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save)); } catch {}
}, { day: `${opt("date", "2026-06-20")}T12:00:00`, key: KEY, save: (() => { const s = opt("save", "finished"); return s === "fresh" ? null : { ...finished, name: "Alma" }; })() });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|vite|Autofocus|favicon/.test(m.text()) && log("console", m.text().slice(0, 400)));
page.on("pageerror", (e) => log("ERR", e.message, (e.stack || "").split("\n").slice(0, 3).join(" | ")));
await page.goto(`http://127.0.0.1:${opt("port") ?? server.httpServer.address().port}/?still&q=${opt("q", look ? "low" : "high")}&play`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.ready || window.failed, null, { timeout: 150000 });
if (await page.evaluate(() => window.failed ?? null)) { log("failed", await page.evaluate(() => window.failed)); process.exit(1); }
log("started", await page.evaluate(() => dev.engine.gpu + " " + dev.engine.canvas.width + "x" + dev.engine.canvas.height + " " + dev.engine.tier));
await page.evaluate(readFileSync(`${HERE}/rig.js`, "utf8"));
const cut = opt("cut", null) && Object.fromEntries(opt("cut").split(",").map((q) => { const [n, r] = q.split(":"); return [n, r.split("-").map(Number)]; }));
await page.evaluate(([f, only, cut]) => ((F.fps = f), (F.only = only ?? (cut && Object.keys(cut))), (F.cut = cut), F.ready()), [fps, opt("only", null)?.split(",") ?? null, cut]);
await page.evaluate(`(async()=>{const {game:g,engine:e,story:st,world:W,audio,ui}=dev,F=window.F;${readFileSync(`${HERE}/lib.js`, "utf8")}\n${readFileSync(`${HERE}/shots/${shot}.js`, "utf8")}\n})()`);
log("shot ready");
const pics = [], n = {};
let last = "", tc = 0;
for (;;) {
  const r = await page.evaluate(([q, type, every]) => F.next(q, type, every), [0.95, "image/jpeg", every]);
  if (!r) break;
  if (r.busy) continue;
  if (r.name !== last) (last && log("   ", n[last], "pictures,", ((Date.now() - tc) / Math.max(1, n[last])).toFixed(0), "ms each")), (tc = Date.now()), log("clip", r.name, "t", r.t.toFixed(2)), (last = r.name);
  n[r.name] = (n[r.name] ?? 0) + 1;
  const buf = Buffer.from(r.img.slice(r.img.indexOf(",") + 1), "base64");
  if (look) pics.push({ title: `${r.name} ${r.i}`, img: r.img });
  else { const d = `${out}/${r.name}`; if (!existsSync(d)) mkdirSync(d, { recursive: true }); writeFileSync(`${d}/${String(r.i).padStart(5, "0")}.jpg`, buf); }
}
const res = await page.evaluate(() => ({ log: F.log, clips: F.clips, notes: F.notes }));
log("frames", JSON.stringify(n), "notes", JSON.stringify(res.notes));
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/${shot}${opt("only", null) || cut ? "." + (opt("only", null) ?? Object.keys(cut).join(",")) : ""}.sound.json`, JSON.stringify(res));
if (look && pics.length) {
  const sheet = await ctx.newPage();
  const img = await sheet.evaluate(async ([pics, w, h, cols]) => {
    const c = Object.assign(document.createElement("canvas"), { width: w * cols, height: h * Math.ceil(pics.length / cols) }), x = c.getContext("2d");
    x.font = "bold 15px sans-serif";
    for (const [k, p] of pics.entries()) {
      const im = new Image(), X = (k % cols) * w, Y = Math.floor(k / cols) * h;
      im.src = p.img; await im.decode(); x.drawImage(im, X, Y);
      x.fillStyle = "#000"; x.fillRect(X, Y, x.measureText(p.title).width + 8, 19); x.fillStyle = "#fe0"; x.fillText(p.title, X + 4, Y + 15);
    }
    return c.toDataURL("image/jpeg", 0.88);
  }, [pics, W, H, +opt("cols", 5)]);
  writeFileSync(`${out}/${shot}.jpg`, Buffer.from(img.slice(img.indexOf(",") + 1), "base64")); log("look at", `${out}/${shot}.jpg`);
}
await b.close();
await server?.close();
log("done");
