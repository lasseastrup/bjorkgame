// Makes the home-screen icons in public/icons out of public/favicon.svg.
//   CHROMIUM=/path/to/chromium node tools/dev/icons.mjs [sheet.png]
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname,
  svg = readFileSync(`${root}public/favicon.svg`, "utf8"),
  sheet = process.argv[2];
mkdirSync(`${root}public/icons`, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }),
  p = await b.newPage();
for (const [n, s, full] of [["icon-180", 180, 1], ["icon-192", 192, 0], ["icon-512", 512, 0], ["maskable-512", 512, 1]]) {
  await p.setViewportSize({ width: s, height: s });
  // The full ones have no round corners: iPads and Androids cut their own
  const pic = full ? svg.replace('rx="17"', 'rx="0"').replace("c0 9-6 14-15 14H15C6 64 0 59 0 50z", "V64H0z") : svg;
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px;height:${s}px;}</style>${n === "maskable-512" ? pic.replace('viewBox="0 0 64 64"', 'viewBox="-6 -6 76 76"').replace('<rect width="64" height="64" rx="0" fill="#8fd0ee"/>', '<rect x="-6" y="-6" width="76" height="76" fill="#8fd0ee"/><path d="M-6 49C16 36 48 36 70 49v21H-6z" fill="#86c65a"/>') : pic}`);
  await p.screenshot({ path: `${root}public/icons/${n}.png`, omitBackground: true });
}
if (sheet) {
  await p.setViewportSize({ width: 700, height: 300 });
  await p.setContent(`<body style="margin:0;display:flex;gap:20px;align-items:center;background:#888">${["icon-180", "icon-192", "maskable-512"].map((n) => `<img height=200 src="data:image/png;base64,${readFileSync(`${root}public/icons/${n}.png`).toString("base64")}">`).join("")}<img height=32 src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">`);
  await p.screenshot({ path: sheet });
}
await b.close();
