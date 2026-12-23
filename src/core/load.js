// Downloads that do not give up the first time the net hiccups.

/** The build stamps every file with what is in it (vite.config.js). The address changes when the file does, so a
 *  new version of the game never meets a file from an old one, and what is in the drawer (sw.js) can stay there. */
const FILES = typeof __FILES__ === "undefined" ? {} : __FILES__;
export function stamped(url, base = import.meta.env?.BASE_URL ?? "/") {
  const v = url.startsWith(base) && FILES[url.slice(base.length)];
  return v ? `${url}?v=${v}` : url;
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Keep trying: `job` is called up to `tries` times, with longer and longer breaks. */
export async function insist(job, tries = 4, pause = 300) {
  for (let i = 1; ; i++) {
    try {
      return await job();
    } catch (e) {
      if (i >= tries || e?.gone) throw e;
      await wait(pause * 3 ** (i - 1));
    }
  }
}
/** Fetch a file as "arrayBuffer", "json" or "text". A file that does not exist is not asked for again. */
export const get = (url, kind = "arrayBuffer") =>
  insist(async () => {
    const r = await fetch(stamped(url));
    if (r.ok) return r[kind]();
    throw Object.assign(new Error(`${url}: ${r.status}`), { gone: r.status === 404 });
  });
/** One shared download per address; a failed one may be tried again later. */
export function shared(parse) {
  const cache = new Map();
  return (url) => {
    if (!cache.has(url)) {
      const p = get(url).then(parse);
      cache.set(url, p);
      p.catch(() => cache.delete(url));
    }
    return cache.get(url);
  };
}
