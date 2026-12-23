// The child's own photographs. They never leave this device: they live in IndexedDB, and where there is
// none (a private window) they last as long as the page does.
const DB = "bjorkgame",
  STORE = "photos";
export const ROOM = 24;

const ask = (r) => new Promise((ok, no) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => no(r.error))));

export class Album {
  constructor() {
    this.list = []; // newest first: { when, aspect, hung, words, blob, url }
    this.watchers = new Set();
    this.ready = this.load().catch(() => {});
  }
  get db() {
    return (this._db ??= new Promise((ok, no) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "when" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error("blocked"));
    }));
  }
  async store(mode, what) {
    try {
      const s = (await this.db).transaction(STORE, mode).objectStore(STORE);
      return await ask(what(s));
    } catch {
      return null; // full, forbidden or missing: the picture is still in this.list
    }
  }
  async load() {
    const all = (await this.store("readonly", (s) => s.getAll())) ?? [];
    for (const p of all) if (p?.data && !this.list.some((q) => q.when === p.when)) this.list.push(this.dress(p));
    this.changed();
  }
  dress({ when, aspect, hung = 0, words = "", data }) {
    const blob = new Blob([data], { type: "image/jpeg" });
    return { when, aspect, hung, words: String(words), blob, url: URL.createObjectURL(blob) };
  }
  changed() {
    this.list.sort((a, b) => b.when - a.when);
    for (const f of this.watchers) f(this);
  }
  /** A new picture. When the album is full the oldest one that nobody hung on the wall gives way. */
  async add(blob, aspect, words = "") {
    const data = await blob.arrayBuffer(),
      p = { when: Date.now(), aspect, hung: 0, words, data },
      mine = this.dress(p);
    this.list.unshift(mine);
    if (this.list.length > ROOM) await this.remove((this.list.findLast((q) => !q.hung) ?? this.list.at(-1)).when);
    this.changed();
    this.store("readwrite", (s) => s.put(p));
    return mine;
  }
  async remove(when) {
    const i = this.list.findIndex((p) => p.when === when);
    if (i < 0) return;
    const [p] = this.list.splice(i, 1);
    setTimeout(() => URL.revokeObjectURL(p.url), 4000); // it may still be on its way out of the picture
    this.changed();
    await this.store("readwrite", (s) => s.delete(when));
  }
  /** This one goes on Mormor's wall. */
  async hang(when) {
    const p = this.list.find((q) => q.when === when);
    if (!p) return;
    p.hung = Date.now();
    this.changed();
    const data = await p.blob.arrayBuffer();
    this.store("readwrite", (s) => s.put({ when, aspect: p.aspect, hung: p.hung, words: p.words, data }));
  }
  /** What hangs there now: the ones the child chose, or else the newest. */
  wall(n = 2) {
    return [...this.list].sort((a, b) => (b.hung || b.when) - (a.hung || a.when)).slice(0, n);
  }
}
