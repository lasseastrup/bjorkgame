// The whole game in the drawer, for the back seat of a car. See public/sw.js for the other half.
import { wait } from "./load.js";

const DRAWER = "pote-og-magi",
  LIST = "offline.json"; // made by the build: every file with its address and size

export class Offline {
  constructor(base) {
    this.base = base;
    this.can = import.meta.env?.PROD === true && "serviceWorker" in navigator && "caches" in globalThis;
  }
  /** Quietly, when the game is up and running. */
  async start() {
    if (!this.can) return;
    try {
      await navigator.serviceWorker.register(`${this.base}sw.js`, { scope: this.base });
      if (!/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {}); // (Firefox asks the child)
      await this.tidy();
    } catch {
      this.can = false; // some frames and private windows forbid it
    }
  }
  async list() {
    const r = await fetch(`${this.base}${LIST}`);
    if (!r.ok) throw new Error(`${r.status}`);
    this.files ??= (await r.json()).map(([path, size]) => ({ url: new URL(this.base + path, location.href).href, size }));
    return this.files;
  }
  /** Throw out what belongs to older versions. */
  async tidy() {
    const now = new Set((await this.list()).map((f) => f.url)),
      drawer = await caches.open(DRAWER);
    for (const r of await drawer.keys()) if (/[?&]v=|\/assets\//.test(r.url) && !now.has(r.url)) await drawer.delete(r);
  }
  /** What is missing, in bytes. */
  async missing() {
    const have = new Set((await (await caches.open(DRAWER)).keys()).map((r) => r.url));
    return (await this.list()).filter((f) => !have.has(f.url));
  }
  /** Fetch the rest. `tell(done, all)` hears about it, in bytes. */
  async fetchAll(tell) {
    navigator.storage?.persist?.().catch(() => {});
    const drawer = await caches.open(DRAWER),
      todo = await this.missing(),
      all = this.files.reduce((n, f) => n + f.size, 0);
    let done = all - todo.reduce((n, f) => n + f.size, 0);
    tell(done, all);
    const one = async () => {
      for (let f; (f = todo.pop()); ) {
        for (let i = 0; ; i++) {
          try {
            const r = await fetch(f.url, { cache: "no-cache" });
            if (!r.ok) throw new Error(`${f.url}: ${r.status}`);
            await drawer.put(f.url, r);
            break;
          } catch (e) {
            if (i > 3) throw e;
            await wait(500 * 3 ** i);
          }
        }
        done += f.size;
        tell(done, all);
      }
    };
    await Promise.all([one(), one(), one(), one()]);
  }
}
