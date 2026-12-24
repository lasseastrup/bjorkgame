// The whole game in the drawer, for the back seat of a car. See public/sw.js for the other half.
import { wait } from "./load.js";

const DRAWER = "pote-og-magi",
  LIST = "offline.json", // made by the build: the page itself, and then every file with its address and size
  WHOLE = "whole"; // a note in the drawer: a grown-up has asked for everything

export class Offline {
  constructor(base) {
    this.base = base;
    this.can = import.meta.env?.PROD === true && "serviceWorker" in navigator && "caches" in globalThis;
  }
  /** The one who answers when there is no net. */
  register() {
    return navigator.serviceWorker.register(`${this.base}sw.js`, { scope: this.base });
  }
  /** Quietly, when the game is up and running. */
  async start() {
    if (!this.can) return;
    try {
      await this.register();
    } catch {
      this.can = false; // some frames and private windows forbid it
      return;
    }
    if (!/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {}); // (Firefox asks the child)
    await this.tidy().catch(() => {}); // no net right now: another day
  }
  async list() {
    if (this.files) return this.files;
    const r = await fetch(this.base + LIST);
    if (!r.ok) throw new Error(`${r.status}`);
    return (this.files = (await r.json()).map(([path, size]) => ({ url: this.at(path), size })));
  }
  at(path) {
    return new URL(this.base + path, location.href).href;
  }
  /** Throw out what belongs to older versions. A game that has been whole stays whole: what is new is fetched by itself. */
  async tidy() {
    const now = new Set((await this.list()).map((f) => f.url)),
      drawer = await caches.open(DRAWER);
    if (!now.has(import.meta.url)) return; // a newer version has come since this one was opened: next time
    for (const r of await drawer.keys()) if (/[?&]v=|\/assets\//.test(r.url) && !now.has(r.url)) await drawer.delete(r);
    if (await drawer.match(this.at(WHOLE))) await this.fetchAll();
  }
  /** What is missing, in bytes. */
  async missing() {
    const have = new Set((await (await caches.open(DRAWER)).keys()).map((r) => r.url));
    return (await this.list()).filter((f) => !have.has(f.url));
  }
  /** Fetch the rest. `tell(done, all)` hears about it, in bytes. */
  async fetchAll(tell = () => {}) {
    await this.register(); // without it, all this would be for nothing
    navigator.storage?.persist?.().catch(() => {});
    this.files = null; // a new version may have come out while somebody was playing
    const drawer = await caches.open(DRAWER),
      [page] = await this.list(),
      todo = (await this.missing()).filter((f) => f !== page),
      bytes = (l) => l.reduce((n, f) => n + f.size, 0),
      all = bytes(this.files);
    let done = all - bytes(todo) - page.size;
    tell(done, all);
    const keep = async (url, size = 0) => {
      for (let i = 0; ; i++) {
        try {
          const r = await fetch(url, { cache: "no-cache" });
          if (!r.ok) throw new Error(`${url}: ${r.status}`);
          await drawer.put(url, r);
          break;
        } catch (e) {
          if (i > 3) throw e;
          await wait(500 * 3 ** i);
        }
      }
      done += size;
      tell(done, all);
    };
    const one = async () => {
      for (let f; (f = todo.pop()); ) await keep(f.url, f.size);
    };
    await Promise.all([one(), one(), one(), one()]);
    // The page comes last: now everything it is going to ask for is there
    await keep(this.at(LIST));
    await keep(page.url, page.size);
    await drawer.put(this.at(WHOLE), new Response("yes"));
  }
}
