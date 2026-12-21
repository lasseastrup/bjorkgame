import { chromium } from "playwright";
import assert from "node:assert/strict";
import { newGame } from "../src/state.js";
const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
  ],
});
const errors = [];
try {
  const mobile = process.env.TEST_MODE === "mobile";
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1100, height: 740 },
    hasTouch: mobile,
    isMobile: mobile,
  });
  const saved = newGame();
  saved.captured = ["muffin"];
  saved.chores = 1;
  saved.energy = 8;
  saved.shield = true;
  await context.addInitScript(
    (saved) =>
      localStorage.setItem("bjorkgame.pote-og-magi.v1", JSON.stringify(saved)),
    saved,
  );
  const page = await context.newPage();
  page.setDefaultTimeout(180000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  page.on("response", (r) => {
    if (r.url().startsWith(baseURL) && r.status() >= 400)
      errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#start:not([disabled])");
  console.log(
    "Forest loaded",
    await page.evaluate(() => window.bjorkDiagnostics().world),
  );
  await page.locator("#start")[mobile ? "tap" : "click"]();
  await page.waitForFunction(
    () => window.bjorkDiagnostics().action?.id === "find",
  );
  assert.equal(await page.locator("#hud button:visible").count(), 2);
  const world = await page.evaluate(() => window.bjorkDiagnostics().world);
  assert.ok(world.cameraDistance > 16);
  assert.ok(world.forest.trees > 1500);
  assert.equal(world.forest.loadedModels.length, 4);
  assert.ok(world.forest.grass > 10000);
  await page.locator("#action")[mobile ? "tap" : "click"]();
  await page.waitForFunction(() => {
    const d = window.bjorkDiagnostics();
    return d.player[0] > 18 && d.action?.id === "cast" && !d.target;
  });
  console.log(
    "Reached distant glade",
    await page.evaluate(() => ({
      player: window.bjorkDiagnostics().player,
      world: window.bjorkDiagnostics().world,
      triangles: window.bjorkDiagnostics().triangles,
      drawCalls: window.bjorkDiagnostics().drawCalls,
      frameMs: window.bjorkDiagnostics().frameMs,
    })),
  );
  await page.screenshot({
    path: `artifacts/forest-${mobile ? "phone" : "desktop"}.png`,
    timeout: 180000,
  });
  for (let i = 0; i < 2; i++) {
    await page.locator("#action")[mobile ? "tap" : "click"]();
    if (!i)
      await page.waitForFunction(
        () => window.bjorkDiagnostics().state.hits.mos === 1,
      );
    await page.waitForTimeout(1000);
  }
  await page.waitForFunction(() =>
    window.bjorkDiagnostics().state.captured.includes("mos"),
  );
  await page.locator("#pause")[mobile ? "tap" : "click"]();
  await page.locator('button[data-zone="shop"]')[mobile ? "tap" : "click"]();
  await page.waitForFunction(
    () => Math.abs(window.bjorkDiagnostics().player[0] + 5.4) < 0.1,
  );
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => window.innerWidth > window.innerHeight);
    await page.screenshot({
      path: "artifacts/forest-landscape.png",
      timeout: 180000,
    });
    assert.equal(await page.locator("#hud button:visible").count(), 2);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: expanded forest, free assets, wider camera, guided exploration, capture, return home, minimal controls",
  );
} finally {
  await browser.close();
}
