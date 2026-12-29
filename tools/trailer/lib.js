const { clamp, mix, mix3, ease } = F, out = F.out;
const kit = await import("/src/story/kit.js"), { G } = await import("/src/render/globals.js");
const { v3, yawTo, flat, TILE, TAU, lerp, smooth, THREE, REGIONS } = kit, gr = W.ground, hero = g.hero, p = g.player, mu = g.muffin, M = st.monsters;
const hgt = (x, z, h = 0) => gr.heightAt(x, z) + h, IDS = Object.keys(REGIONS);
const go = (gen) => F.start(gen);
const goneB = (b) => { if (!b) return; b.brain = null; b.stop?.(); b.place(0, 0, 0, -50, "none"); b.always = b.actor.shown = false; };
/** A film set: nobody has ideas of their own. */
const stage = (hold = 0.35) => { g.cutscene = 1; mu.mode = "scene"; mu.stop?.(); g.cam.handheld = hold; g.noDrones = true; st.locked = true; g.lineQueue.length = 0; if (M.graaKeep !== true) goneB(st.graa); };
/** Which lands are painted: 0, 1 or { all: 0, forest: 1 … } */
const paint = (map) => { const k = (id) => (typeof map === "number" ? map : map[id] ?? map.all ?? 0); IDS.forEach((id, i) => (gr.owned[i] = k(id))); if (!k("hill")) (gr.yard = gr.yardTo = map.yard ?? 0), (gr.dabs = []); gr.waves.length = 0; gr.rebuild(); };
const sky = (k) => { g.skyColour = k; e.post.u.uSkyMask.value = k; };
const circle = (r) => { g.circleOff = !r; g.circleSize = r || null; g.circle = r; g.circleSnap = true; g.circleBonus = 0; };
/** Put somebody somewhere, without a will of their own. */
const here = (name, x, z, yaw, h = null, space = "island") => { const b = M[name] ?? g.cast[name].body; b.stop?.(); b.brain = null; b.held = false; b.place(x, z, yaw, h, space); b.always = b.actor.fresh = true; b.actor.shown = true; return b; };
const gone = (name) => { const b = M[name] ?? g.cast[name]?.body; if (!b) return; b.place(0, 0, 0, -50, "none"); b.always = b.actor.shown = false; };
const child = (x, z, yaw, y) => { p.place(x, z, yaw, y); hero.shown = true; p.vel?.set?.(0, 0, 0); };
const muffin = (x, z, yaw, y = null) => { mu.on = true; mu.actor.shown = true; mu.place(x, z, yaw, y, g.space.id); mu.mode = "scene"; };
const hour = (h) => { g.mood.hour = h; g.mood.snapLight = true; };
/** A smooth way through points, 0..1 → [x, y, z] */
const way = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => v3(...q)), false, "centripetal"), o = v3(0, 0, 0); return (t) => (c.getPoint(clamp(t), o), [o.x, o.y, o.z]); };
/** Is any of these clips wanted in this run? (Otherwise the whole set is left out.) */
const want = (...names) => !F.only || names.some((n) => F.only.includes(n));
/** Start a set afresh: nobody from the last one is left standing in the picture. */
const clear = () => { F.free(); F.onFrame = null; F.speed = 1; for (const n of Object.keys(M)) gone(n); for (const [n, a] of Object.entries(g.cast)) if (n !== "hero" && n !== "muffin" && a.body && !/sheep|hen|chick|duck|gull|crab|frog|hedgehog|lamb|squirrel|nisse|postgull/.test(n) && a.body.space !== "none") goneB(a.body); mu.held = false; p.held = false; hero.stopGestures?.(); hero.feel("happy"); hero.lookAt(null); mu.actor.lookAt(null); g.brush.inHand = false; e.post.u.uFade.value = 0; };
const lerpv = (a, b, t) => v3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const lens = () => e.camera.position;
const S_ = (id, o) => g.audio.sfx(id, o);
/** Points round somebody: forwards, to their left, up. */
const round = (x, y, z, yaw) => (f, s, u) => [x + Math.sin(yaw) * f + Math.cos(yaw) * s, y + u, z + Math.cos(yaw) * f - Math.sin(yaw) * s];
