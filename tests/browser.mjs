import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const saveKey = 'bjorkgame.pote-og-magi.v1';
await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
const errors = [];
async function savedState(page) { return page.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey); }
async function expectSave(page, condition) { await page.waitForFunction(({ key, expression }) => { const s = JSON.parse(localStorage.getItem(key)); return s && Function('s', `return (${expression})`)(s); }, { key: saveKey, expression: condition }); }
function watch(page) {
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.url().startsWith(baseURL) && r.status() >= 400) errors.push(`Asset ${r.status()}: ${r.url()}`); });
}
async function dismissGuide(page, suffix, touch = false) {
  const play = page.locator('#guide-play');
  if (!await play.isVisible()) return;
  await page.waitForFunction(() => [...document.querySelectorAll('.picture-guide img')].length === 4 && [...document.querySelectorAll('.picture-guide img')].every(img => img.complete && img.naturalWidth > 0));
  const bounds = await play.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= page.viewportSize().height, 'The guide play button fits the screen');
  await page.screenshot({ path: `artifacts/guide-${suffix}.png` });
  if (touch) await play.tap(); else await play.click();
}
try {
  if (process.env.TEST_MODE !== 'mobile') {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); page.setDefaultTimeout(30000); watch(page);
  await page.goto(baseURL, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('#start:not([disabled])');
  console.log('Desktop game loaded.');
  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'artifacts/welcome-desktop.png' });
  console.log('Welcome screen captured.');
  await page.locator('#hero-name').fill('Testhelt');
  await page.locator('#outfit-colors button[aria-label="Grøn"]').click();
  await page.locator('[data-style="long"]').click();
  await page.locator('#start').click();
  await dismissGuide(page, 'desktop');
  console.log('Game started.');
  assert.equal((await savedState(page)).hero.name, 'Testhelt');
  assert.equal((await savedState(page)).hero.outfit, '#73a899');
  assert.equal((await savedState(page)).hero.style, 'long');
  await page.locator('[data-task="food"]').click();
  console.log('Walking to the food task.');
  await expectSave(page, 's.chores === 1');
  assert.equal((await savedState(page)).energy, 7);
  await page.locator('[data-zone="garden"]').click();
  await page.waitForTimeout(300);
  await page.locator('#cast').click();
  await expectSave(page, 's.captured.includes("muffin")');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'artifacts/game-desktop.png' });
  await page.locator('#mood').click();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'artifacts/game-desktop-dusk.png' });
  await page.locator('#mood').click();
  await page.locator('#hide').click(); assert.equal(await page.locator('#hide').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('h'); assert.equal(await page.locator('#hide').getAttribute('aria-pressed'), 'false');
  await page.locator('[data-zone="basement"]').click();
  await page.locator('#cast').click(); await expectSave(page, 's.shield === true');
  await page.waitForTimeout(600); await page.screenshot({ path: 'artifacts/cellar-desktop.png' });
  await page.locator('#collection').click(); assert.equal(await page.locator('.monster-row.found').count(), 1);
  await page.locator('.modal-close').click();
  await page.reload(); await page.locator('#start').click();
  assert.equal((await savedState(page)).captured.length, 1); assert.equal((await savedState(page)).shield, true);
  await page.evaluate(key => { const s = JSON.parse(localStorage.getItem(key)); s.energy = 0; localStorage.setItem(key, JSON.stringify(s)); }, saveKey);
  await page.reload(); await page.locator('#start').click();
  await page.locator('[data-zone="garden"]').click(); await page.locator('#cast').click();
  assert.equal(await page.locator('[data-zone="shop"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#toggle-quests').getAttribute('aria-expanded'), 'true');
  await page.locator('[data-task="water"]').click(); await expectSave(page, 's.energy === 3');
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(800); await page.keyboard.up('ArrowRight');
  await page.locator('#help').click(); assert.equal(await page.locator('#modal').evaluate(d => d.open), true);
  await page.locator('.parent-tools summary').click(); await page.locator('#restart').click(); await page.locator('#cancel-restart').click(); assert.equal((await savedState(page)).captured.length, 1);
  console.log('Desktop: picture guide, customized hero, chores, capture, hiding, cellar, persistence, no-magic recovery, parent reset cancellation.');
  await page.close();
  }

  const viewports = process.env.TEST_VIEWPORT === 'landscape' ? [{ width: 844, height: 390 }] : [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 844, height: 390 }];
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const mobile = await context.newPage(); watch(mobile);
    await mobile.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 60000 }); await mobile.waitForSelector('#start:not([disabled])');
    await mobile.waitForTimeout(500); await mobile.screenshot({ path: `artifacts/welcome-${viewport.width}.png` });
    await mobile.locator('#start').tap();
    await dismissGuide(mobile, viewport.width, true);
    assert.equal(await mobile.locator('#toggle-quests').getAttribute('aria-expanded'), 'false');
    await mobile.locator('#toggle-quests').tap();
    assert.equal(await mobile.locator('[data-task="food"]').isVisible(), true);
    await mobile.locator('#toggle-quests').tap();
    assert.equal(await mobile.locator('[data-task="food"]').isVisible(), false);
    await mobile.locator('[data-zone="garden"]').tap();
    await mobile.locator('#cast').tap(); await expectSave(mobile, 's.captured.includes("muffin")');
    await mobile.locator('#hide').tap(); assert.equal(await mobile.locator('#hide').getAttribute('aria-pressed'), 'true');
    const castBox = await mobile.locator('#cast').boundingBox();
    assert.ok(castBox.x >= 0 && castBox.x + castBox.width <= viewport.width && castBox.y + castBox.height <= viewport.height);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollHeight <= innerHeight && scrollY === 0), true);
    for (const selector of ['#help', '[data-zone="shop"]', '#joystick']) {
      const bounds = await mobile.locator(selector).boundingBox();
      assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= viewport.height, `${selector} is inside the viewport`);
    }
    await mobile.waitForTimeout(700); await mobile.screenshot({ path: `artifacts/game-${viewport.width}.png` });
    await context.close();
    console.log(`Touch ${viewport.width}×${viewport.height}: navigation, capture, hiding, responsive controls.`);
  }
  assert.deepEqual(errors, [], 'Browser runtime errors');
  console.log('No browser runtime errors.');
} finally { await browser.close(); }
