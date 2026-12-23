// The robot child in Safari's engine: the few things play.mjs asks of a page, spoken to WebKitWebDriver.
//
//   apt-get install webkit2gtk-driver xvfb
//   Xvfb :77 -screen 0 1400x1000x24 & DISPLAY=:77 WebKitWebDriver --port=4477 &
//   npm run test:play -- --webkit http://127.0.0.1:4477
const BROWSER = "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function webkit(driver, { width = 640, height = 360 } = {}) {
  const call = async (method, path, body) => {
    const r = await fetch(driver + path, { method, body: body && JSON.stringify(body) }),
      { value } = await r.json();
    if (value?.error) throw new Error(`${value.error}: ${value.message}`);
    return value;
  };
  const capabilities = { alwaysMatch: { "webkitgtk:browserOptions": { binary: BROWSER, args: ["--automation"] } } },
    { sessionId, capabilities: caps } = await call("POST", "/session", { capabilities }),
    at = `/session/${sessionId}`,
    heard = {};
  await call("POST", `${at}/timeouts`, { script: 280000, pageLoad: 120000 });
  await call("POST", `${at}/window/rect`, { x: 0, y: 0, width, height }).catch(() => {});

  /** Errors are written down in the page and handed over with every answer. */
  const EARS = `if (!window.__ears) { const e = window.__ears = []; addEventListener("error", (x) => e.push(String(x.error?.stack ?? x.message))); addEventListener("unhandledrejection", (x) => e.push(String(x.reason?.stack ?? x.reason))); const c = console.error; console.error = (...a) => { e.push(a.map((v) => v?.stack ?? v).join(" ")); c.apply(console, a); }; }`;
  const page = {
    name: `${caps.browserName} ${caps.browserVersion}`,
    on: (what, fn) => (heard[what] = fn),
    async goto(url) {
      await call("POST", `${at}/url`, { url });
      await page.evaluate(() => 0);
    },
    async evaluate(fn, arg) {
      const script = `${EARS} const arg = arguments[0], back = arguments[arguments.length - 1]; const end = (o) => back({ ...o, ears: window.__ears.splice(0) }); Promise.resolve().then(() => (${fn})(arg)).then((v) => end({ v }), (e) => end({ e: String(e?.stack ?? e) }));`;
      const r = await call("POST", `${at}/execute/async`, { script, args: [arg ?? null] });
      for (const t of r.ears) heard.pageerror?.(t);
      if (r.e) throw new Error(r.e);
      return r.v;
    },
    async waitForFunction(fn, arg, { timeout = 60000 } = {}) {
      for (const end = Date.now() + timeout; ; await sleep(250)) {
        if (await page.evaluate(`(a) => !!(${fn})(a)`, arg)) return;
        if (Date.now() > end) throw new Error(`Waited ${timeout / 1000} s for ${fn}`);
      }
    },
    screenshot: async () => Buffer.from(await call("GET", `${at}/screenshot`), "base64"),
    close: () => call("DELETE", at).catch(() => {}),
  };
  return page;
}
