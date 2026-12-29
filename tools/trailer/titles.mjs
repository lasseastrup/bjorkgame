// Draws every written word of the film (cards.mjs, titles.html) as see-through pictures: ov/<key>.png, and ov/list.json says which
// one belongs to which picture of the film.   node tools/trailer/titles.mjs [--test 712,980]
import { chromium } from "playwright";
import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { AT, CARDS } from "./cards.mjs";
import { HERE, WORK } from "./where.mjs";
const O = `${WORK}/ov`, A = process.argv.slice(2), test = A.includes("--test") ? A[A.indexOf("--test") + 1].split(",").map(Number) : null;
mkdirSync(O, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--no-sandbox", "--allow-file-access-from-files"] }), page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`file://${HERE}/titles.html`); await page.waitForFunction(() => window.ready);
// functions cannot be sent: the cards are read by the page itself
const src = readFileSync(`${HERE}/cards.mjs`, "utf8");
await page.evaluate(([src, AT]) => { const body = src.replace(/^import .*$/gm, "").replace(/^export const AT = .*$/m, `const AT = ${JSON.stringify(AT)};`).replace("export const CARDS", "window.CARDS"); (0, eval)(`(()=>{${body}})()`); }, [src, AT]);
// A card that has not changed since the last time is not drawn again: its pictures are named after what is in it
const H = (c) => createHash("sha1").update(readFileSync(`${HERE}/titles.html`)).update(JSON.stringify({ ...c, a: 0, b: 0 })).update(Object.values(c).filter((v) => typeof v === "function").map(String).join("|")).digest("hex").slice(0, 8), ids = CARDS.map(H);
const last = Math.max(...CARDS.map((c) => c.b)), list = {}, made = new Set(); let n = 0; const T0 = Date.now();
for (let f = 0; f < last; f++) {
  if (test && !test.includes(f)) continue;
  const on = CARDS.map((c, i) => [c, i]).filter(([c]) => f >= c.a && f < c.b);
  if (!on.length) continue;
  const now = on.map(([c, i]) => [i, Math.min(f - c.a, c.live ?? (c.kind === "logo" ? 90 : c.kind === "form" ? 40 : 40))]), key = now.map(([i, t]) => `${ids[i]}_${t}`).join("-");
  list[f] = key;
  if (made.has(key)) continue;
  made.add(key);
  if (existsSync(`${O}/${key}.png`)) continue;
  const img = await page.evaluate((now) => { draw(now.map(([i, t]) => [CARDS[i], t])); return png(); }, now);
  writeFileSync(`${O}/${key}.png`, Buffer.from(img, "base64")); n++;
}
writeFileSync(`${O}/${test ? "test" : "list"}.json`, JSON.stringify(list));
writeFileSync(`${O}/cards.json`, JSON.stringify(CARDS.map((c) => ({ kind: c.kind, a: c.a, b: c.b, name: c.name, words: c.words?.map((w) => w[2]), rows: c.rows }))));
console.log(n, "pictures", ((Date.now() - T0) / 1000).toFixed(0), "s", Object.keys(list).length, "film pictures");
await b.close();
