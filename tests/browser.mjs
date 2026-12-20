import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000",
  saveKey = "bjorkgame.pote-og-magi.v1";
await mkdir("artifacts", { recursive: true });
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
function watch(p) {
  p.setDefaultTimeout(90000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  p.on("response", (r) => {
    if (r.url().startsWith(baseURL) && r.status() >= 400)
      errors.push(`${r.status()} ${r.url()}`);
  });
}
async function loaded(p) {
  await p.goto(baseURL, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("#start:not([disabled])");
}
async function saved(p) {
  return p.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey);
}
async function saveHas(p, expression) {
  await p.waitForFunction(
    ({ key, expression }) => {
      const s = JSON.parse(localStorage.getItem(key));
      return s && Function("s", `return (${expression})`)(s);
    },
    { key: saveKey, expression },
  );
}
async function travel(p, zone, touch = false) {
  await p.locator("#pause")[touch ? "tap" : "click"]();
  await p.locator(`button[data-zone="${zone}"]`)[touch ? "tap" : "click"]();
}
async function settledPoint(p, name) {
  await p.waitForFunction(
    (name) => {
      const d = window.bjorkDiagnostics(),
        point = d.points[name],
        previous = window.__testProjection;
      window.__testProjection = { name, point };
      return (
        d.action &&
        previous?.name === name &&
        Math.hypot(previous.point.x - point.x, previous.point.y - point.y) < 0.5
      );
    },
    name,
    { polling: "raf" },
  );
  return p.evaluate((name) => window.bjorkDiagnostics().points[name], name);
}
async function minimal(p) {
  assert.equal(
    await p.locator("#hud button:visible").count(),
    2,
    "Only pause and one action stay on screen",
  );
  assert.equal(
    await p.locator("#stick").isVisible(),
    false,
    "Thumbstick appears only while dragging",
  );
  assert.equal(
    await p.locator("#modal").evaluate((d) => d.open),
    false,
    "No mandatory tutorial interrupts play",
  );
}
try {
  if (process.env.TEST_MODE !== "mobile") {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    watch(p);
    await loaded(p);
    console.log("Desktop loaded");
    await p.screenshot({ path: "artifacts/welcome-desktop.png" });
    await p.locator("#hero-start").click();
    await p.locator("#hero-name").fill("Testhelt");
    await p.locator('[data-part="outfit"][data-color="#769b79"]').click();
    await p.locator('[data-style="long"]').click();
    await p.locator("#save-hero").click();
    await p.locator("#start").click();
    await minimal(p);
    assert.equal((await saved(p)).hero.name, "Testhelt");
    assert.equal((await saved(p)).hero.style, "long");
    // Use the physical pet, rather than a task panel or a testing-only command.
    const food = await settledPoint(p, "food");
    await p.mouse.click(food.x, food.y);
    await saveHas(p, "s.chores === 1");
    assert.equal((await saved(p)).energy, 7);
    console.log("Pet interaction complete");
    await p.screenshot({ path: "artifacts/game-desktop.png" });
    // Walk to the actual hatch and use its context action.
    const hatch = await settledPoint(p, "hatch");
    await p.mouse.click(hatch.x, hatch.y);
    await p.waitForSelector('#action[data-action="down"]');
    await p.locator("#action").click();
    await p.waitForFunction(
      () => window.bjorkDiagnostics().zone === "basement",
    );
    await p.waitForSelector('#action[data-action="lock"]');
    await p.locator("#action").click();
    await saveHas(p, "s.shield === true");
    console.log("Cellar hatch and lock complete");
    await travel(p, "garden");
    await p.waitForSelector('#action[data-action="cast"]');
    await p.locator("#action").click();
    await saveHas(p, 's.captured.includes("muffin")');
    console.log("Monster captured");
    await p.keyboard.press("h");
    await p.waitForSelector("#app.hiding");
    await p.keyboard.press("h");
    await p.waitForFunction(
      () => !document.querySelector("#app").classList.contains("hiding"),
    );
    await p.locator("#pause").click();
    await p.locator("#mood").click();
    await p.waitForTimeout(1000);
    await p.screenshot({ path: "artifacts/forest-dusk-desktop.png" });
    await travel(p, "basement");
    await p.screenshot({ path: "artifacts/cellar-desktop.png" });
    await p.locator("#pause").click();
    await p.locator("#collection").click();
    assert.equal(await p.locator(".collection-grid .found").count(), 1);
    await p.locator("#close-modal").click();
    await p.reload();
    await p.waitForSelector("#start:not([disabled])");
    await p.locator("#start").click();
    assert.ok((await saved(p)).captured.includes("muffin"));
    assert.equal((await saved(p)).hero.outfit, "#769b79");
    // Restore a valid zero-energy save and verify that the one action recovers magic.
    await p.evaluate((key) => {
      const s = JSON.parse(localStorage.getItem(key));
      s.energy = 0;
      s.tasks = {};
      localStorage.setItem(key, JSON.stringify(s));
    }, saveKey);
    await p.reload();
    await p.waitForSelector("#start:not([disabled])");
    await p.locator("#start").click();
    await p.waitForSelector('#action[data-action="magic"]');
    await p.locator("#action").click();
    await saveHas(p, "s.energy === 3");
    await p.locator("#pause").click();
    await p.locator("#help").click();
    await p.locator(".parent-tools summary").click();
    await p.locator("#restart").click();
    await p.locator("#cancel-restart").click();
    assert.equal((await saved(p)).captured.length, 1);
    console.log(
      "Desktop: minimal HUD, customization, pet task, hatch, magic, capture, hiding, cellar, persistence, reset cancellation.",
    );
    await p.close();
  }
  const viewports =
    process.env.TEST_MODE === "desktop"
      ? []
      : process.env.TEST_VIEWPORT === "landscape"
        ? [{ width: 844, height: 390 }]
        : process.env.TEST_VIEWPORT === "remaining"
          ? [
              { width: 360, height: 640 },
              { width: 844, height: 390 },
            ]
          : [
              { width: 390, height: 844 },
              { width: 360, height: 640 },
              { width: 844, height: 390 },
            ];
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    const p = await context.newPage();
    watch(p);
    await loaded(p);
    await p.screenshot({ path: `artifacts/welcome-${viewport.width}.png` });
    await p.locator("#start").tap();
    await minimal(p);
    const food = await settledPoint(p, "food");
    await p.touchscreen.tap(food.x, food.y);
    await saveHas(p, "s.chores === 1");
    console.log(`Touch ${viewport.width}: pet helped`);
    await travel(p, "garden", true);
    await p.waitForSelector('#action[data-action="cast"]');
    const cdp = await context.newCDPSession(p),
      y = Math.round(viewport.height * 0.65);
    const action = await p.locator("#action").boundingBox(),
      energy = (await saved(p)).energy;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 70, y, id: 1 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 104, y, id: 1 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: 104, y, id: 1 },
        {
          x: action.x + action.width / 2,
          y: action.y + action.height / 2,
          id: 2,
        },
      ],
    });
    assert.equal(
      await p.locator("#stick").isVisible(),
      true,
      "Walking thumb stays active while the second finger casts",
    );
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await p.waitForSelector("#stick[hidden]", { state: "attached" });
    await cdp.detach();
    await saveHas(p, `s.energy === ${energy - 1}`);
    if (!(await saved(p)).captured.includes("muffin")) {
      await travel(p, "garden", true);
      await p.waitForSelector('#action[data-action="cast"]');
      await p.locator("#action").tap();
      await saveHas(p, 's.captured.includes("muffin")');
    }
    console.log(`Touch ${viewport.width}: magic and capture complete`);
    for (const selector of ["#pause", "#action"]) {
      const r = await p.locator(selector).boundingBox();
      assert.ok(
        r &&
          r.width >= 44 &&
          r.height >= 44 &&
          r.x >= 0 &&
          r.y >= 0 &&
          r.x + r.width <= viewport.width &&
          r.y + r.height <= viewport.height,
        `${selector} is a reachable touch target`,
      );
    }
    assert.equal(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight &&
          scrollY === 0,
      ),
      true,
    );
    await p.screenshot({ path: `artifacts/game-${viewport.width}.png` });
    await p.locator("#pause").tap();
    await p.screenshot({ path: `artifacts/pause-${viewport.width}.png` });
    await p.locator("#edit-hero").tap();
    await p.locator("#save-hero").tap();
    await minimal(p);
    console.log(
      `Touch ${viewport.width}×${viewport.height}: pet tapping, two-finger walking and capture, reachable controls, pause and customization.`,
    );
    await context.close();
  }
  assert.deepEqual(
    errors,
    [],
    "No missing assets, runtime errors, or shader errors",
  );
  console.log("Browser checks passed.");
} catch (error) {
  for (const context of browser.contexts())
    for (const p of context.pages()) {
      console.error(
        "Failure state:",
        await p.evaluate(() => window.bjorkDiagnostics?.()).catch(() => null),
      );
      await p
        .screenshot({ path: "artifacts/browser-failure.png", timeout: 15000 })
        .catch(() => {});
    }
  throw error;
} finally {
  await browser.close();
}
