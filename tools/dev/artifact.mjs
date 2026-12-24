// Makes a version of the game that can be published as a Claude artifact: the 750 files become about 100.
//   npm run build -- --base=./ && node tools/dev/artifact.mjs [folder]
// Sounds and voices travel in a few long MP3s, models and the island as JSON (that viewer serves no raw binary
// files). What the title page needs comes first, in the order it is asked for. The game itself does not know:
// a few lines in index.html answer its fetch() from the packs.
import { chromium } from "playwright";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../.."),
  DIST = join(ROOT, "dist"),
  OUT = join(ROOT, process.argv[2] ?? "artifacts/play"),
  PACK = 2.4e6; // bytes, a second or so on an ordinary line

const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(DIST, p));
  }
})(DIST);
// No service worker in such a frame, and no need for old font formats or other alphabets
const spare = /^(sw\.js|offline\.json|manifest\.webmanifest|icons\/)|\.woff$|-(cyrillic|vietnamese|greek)/,
  small = /^(audio\/(sfx|voice)\/.*\.mp3|models\/.*|world\/.*)$/,
  sound = (f) => f.endsWith(".mp3"),
  keep = files.filter((f) => !spare.test(f));

/** What the title page asks for, in order. */
async function first() {
  const server = await preview({ root: ROOT, base: "./", preview: { port: 5390, strictPort: false }, logLevel: "silent" }),
    url = server.resolvedUrls.local[0],
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }),
    page = await browser.newPage({ viewport: { width: 480, height: 270 } }),
    list = [];
  page.on("request", (r) => list.push(decodeURI(new URL(r.url()).pathname.slice(1))));
  await page.goto(`${url}?q=low`);
  await page.waitForSelector(".front button", { timeout: 100000 });
  await page.waitForLoadState("networkidle"); // the last ones too, so that two builds make the same packs
  await browser.close();
  await server.close();
  return list;
}

const asked = (await first()).filter((f) => small.test(f)),
  start = [...new Set(asked)],
  rest = keep.filter((f) => small.test(f) && !start.includes(f)).sort(),
  packs = {};
function pack(name, list) {
  let n = 0,
    size = Infinity,
    now;
  for (const f of list) {
    const l = statSync(join(DIST, f)).size;
    if (size + l > PACK) (size = 0), (now = packs[`packs/${name}-${++n}.${sound(f) ? "mp3" : "json"}`] = []);
    now.push([f, l]);
    size += l;
  }
}
pack("start", start.filter((f) => !sound(f)));
pack("start", start.filter(sound));
for (const [name, dir] of [["voice", "audio/voice/"], ["sound", "audio/sfx/"], ["model", "models/"], ["world", "world/"]]) pack(name, rest.filter((f) => f.startsWith(dir)));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "packs"), { recursive: true });
for (const p in packs) {
  const all = packs[p].map(([f]) => [f, readFileSync(join(DIST, f))]);
  writeFileSync(join(OUT, p), p.endsWith(".mp3") ? Buffer.concat(all.map(([, b]) => b)) : `{\n${all.map(([f, b]) => `${JSON.stringify(f)}: "${b.toString("base64")}"`).join(",\n")}\n}\n`);
}
for (const f of keep) {
  if (small.test(f) || f === "index.html") continue;
  mkdirSync(dirname(join(OUT, f)), { recursive: true });
  cpSync(join(DIST, f), join(OUT, f));
}

/** Runs in the page before the game. */
function shim(PACKS) {
  const where = new Map(),
    open = new Map(),
    real = window.fetch.bind(window),
    base = new URL("./", document.baseURI).href;
  for (const p in PACKS) {
    let at = 0;
    for (const [f, n] of PACKS[p]) where.set(f, [p, at, n]), (at += n); // which pack, where in it, how much
  }
  const pack = (p) => {
    const q =
      open.get(p) ??
      real(p).then((r) => {
        if (!r.ok) throw new Error(`${p}: ${r.status}`);
        return p.endsWith(".mp3") ? r.arrayBuffer() : r.json();
      });
    q.catch(() => open.delete(p));
    open.delete(p);
    open.set(p, q); // the one used last is last in line to be forgotten
    for (const k of open.keys()) {
      if (open.size <= 8) break;
      open.delete(k);
    }
    return q;
  };
  window.fetch = async (url, o) => {
    const f = new URL(url.url ?? url, base).href.split(/[?#]/)[0].slice(base.length),
      w = where.get(f);
    if (!w) return real(url, o);
    const all = await pack(w[0]);
    if (all instanceof ArrayBuffer) return new Response(all.slice(w[1], w[1] + w[2]));
    const s = atob(all[f]),
      b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    return new Response(b);
  };
  // A page in a frame may not start a download by itself; it has to ask
  const made = new Map(),
    make = URL.createObjectURL.bind(URL),
    click = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = (b) => {
    const u = make(b);
    if (b instanceof File) made.set(u, b);
    return u;
  };
  HTMLAnchorElement.prototype.click = function () {
    const data = made.get(this.href);
    if (!this.download || !data || !window.claude?.use) return click.call(this);
    window.claude
      .use("downloads")
      .then((d) => d?.save({ filename: this.download, data }))
      .catch(() => {});
  };
}
const about = "Pote & Magi: a 3D adventure game in Danish for children, played in the browser with touch, mouse, keyboard or gamepad. A whole island has lost its colours and become a pencil drawing; the player paints them back with a magic brush, helps animals, makes friends with seven gentle monsters, hides them in a secret cellar and flies on a big cat with wings. Everything is spoken. A cosy open world, storybook look, nobody can lose.",
  esc = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;"),
  html = readFileSync(join(DIST, "index.html"), "utf8")
    .replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, "")
    .replace(/\s*<!-- The full address[^>]*-->/, "")
    .replace(/\s*<meta property="og:(image|url)[^>]*>/g, "")
    .replace("</title>", `</title>\n    <meta name="claude:search" content="${esc(about)}" />`)
    .replace(/(\s*)(<script type="module")/, (_, s, t) => `${s}<style>claude-share{position:fixed;left:max(12px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));z-index:90}body:not(:has(.front)) claude-share{display:none}</style>${s}<script>(${shim})(${JSON.stringify(packs)});</script>${s}${t}`)
    .replace("</body>", "  <claude-share></claude-share>\n  </body>");
writeFileSync(join(OUT, "index.html"), html);

const list = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else list.push([relative(OUT, p), statSync(p).size]);
  }
})(OUT);
console.log(`${list.length} files, ${(list.reduce((n, f) => n + f[1], 0) / 1e6).toFixed(1)} MB in ${OUT}; the title page needs ${start.length} small files in ${Object.keys(packs).filter((p) => p.includes("start")).length} packs`);
