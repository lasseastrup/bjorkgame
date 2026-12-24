"""Cave things for the cellar: rock, roots, crystals, mushrooms, snow, sand, water and dust sheets."""
from things import *
from shopfit import heartbag, strawstar, flags, bow, wreath, yuletree, parcel, armchair, table, teapot, globe, kettle, log, stocking, chest
from scipy.spatial import Delaunay
import kit
from math import exp

ROCK, ROCK2, BARK, MOSS, SAND, SNOW, ICE = "#8d7468", "#6d5b66", "#7d5f45", "#6d8f3c", "#e2bd78", "#e8eef4", "#b5d9ea"
GOLD = "#e0ad45"
fbm = lambda p, f=.4, sd=0.: noise(p, f, sd) * .62 + noise(p, f * 2.3, sd + 7) * .27 + noise(p, f * 5.1, sd + 3) * .11

# --- The shape of the cavern: angle in degrees from the back wall (-z), growing to the right ----------
R0, H0 = 14., 13.
HOME = dict(muffin=-95., prut=-63., sol=-32., horn=0., mos=32., boble=63., fnug=95.)
PIL = [-111., -79., -47.5, -16., 16., 47.5, 79., 111., 143., 180., -143.]
WINDOW = (0., 5.35, 1.55)  # x, y, radius of the round skylight
wrapd = lambda a: (np.asarray(a, float) + 180) % 360 - 180
def polar(th, r, y=0.): a = np.radians(th); return np.stack(np.broadcast_arrays(np.sin(a) * r, y, -np.cos(a) * r), -1)
def cave(th, y):
    """Points on the wall at height y (metres)."""
    th, y = np.broadcast_arrays(np.asarray(th, float), np.asarray(y, float)); s = np.clip(y / H0, 0, 1) ** (1 / .92); c = np.sqrt(np.maximum(1 - s * s, 0)); r = R0 * c ** .72; d = np.zeros_like(r)
    for n, a in HOME.items():
        q = wrapd(th - a)
        if n == "horn": k = (np.abs(q / 13.) ** 2.6 + np.abs((y - 4.6) / 3.3) ** 2.6) ** (1 / 2.6); d += 1.1 * smooth(1.1, .55, k); k = (np.abs(q / 8.5) ** 2.6 + np.abs(y / 2.5) ** 2.6) ** (1 / 2.6); d += .9 * smooth(1.05, .7, k)
        else: k = (np.abs(q / 13.5) ** 2.6 + np.abs(y / 5.3) ** 2.6) ** (1 / 2.6); d += 1.25 * smooth(1.08, .55, k)
    for a in PIL: d -= .45 * np.exp(-(wrapd(th - a) / 4.2) ** 2)
    p = polar(th, r, y); d = d + (fbm(p, .32, 2.) * .55 + noise(p, 1.4, 5.) * .10) * smooth(0, .6, y + .3) * (.35 + .65 * c); return polar(th, r + d * np.maximum(c, .25), y + noise(p, .5, 9.) * .25 * (1 - c))
def wallpoint(th, y, off=0.): p = cave(th, y); r = np.hypot(p[..., 0], p[..., 2]); k = (r - off) / r; return np.stack([p[..., 0] * k, p[..., 1], p[..., 2] * k], -1)

def rockcolour(m, base=ROCK, dark=ROCK2, moss=.5):
    v = m.v; a = fbm(v, .55, 11.); b = noise(v, 2.1, 4.); m.color(base).paint(np.clip(.5 + a * 1.1, 0, 1), dark).paint(np.clip(b * .5, 0, 1) * .4, "#b08f78"); m.paint(smooth(.4, .95, m.n[:, 1]) * moss * smooth(-.1, .4, fbm(v, .9, 20.)) + smooth(1.6, .1, v[:, 1]) * .35 * moss * smooth(-.2, .5, noise(v, 1.2, 8.)), "#5f7a3c"); return m

# --- Patches of ground ------------------------------------------------------------------------
def blob(r=1.5, n=30, wob=.10, sx=1., sz=1., sd=None):
    a = np.linspace(0, 2 * pi, n, endpoint=False); sd = rnd(0, 50) if sd is None else sd; q = r * (1 + wob * np.sin(a * 2 + sd) * .6 + wob * np.sin(a * 3 + sd * 1.7) * .5 + wob * .35 * np.sin(a * 5 + sd * 2.3)); return np.stack([np.cos(a) * q * sx, np.sin(a) * q * sz], 1)
def edge_distance(p, poly):
    a, b = poly, np.roll(poly, -1, 0); d = b - a; best = np.full(len(p), 1e9); wind = np.zeros(len(p), bool)
    for i in range(len(poly)):
        t = np.clip(((p - a[i]) @ d[i]) / (d[i] @ d[i] + 1e-12), 0, 1); best = np.minimum(best, np.linalg.norm(p - a[i] - t[:, None] * d[i], axis=1)); y0, y1 = a[i, 1], b[i, 1]; k = (y0 > p[:, 1]) != (y1 > p[:, 1]); wind ^= k & (p[:, 0] < (b[i, 0] - a[i, 0]) * (p[:, 1] - y0) / (y1 - y0 + 1e-12) + a[i, 0])
    return np.where(wind, best, -best)
def patch(poly, step=.25, h=lambda p, d: 0 * d, c="#ffffff", kind="earth", gloss=0., par=0., extra=None, inner=None, deg=50, ring=True):
    """Ground inside a polygon (x, z): h(points, distance to the edge) gives the height."""
    poly = np.array(poly, float); lo, hi = poly.min(0), poly.max(0); X, Z = np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step * .87), indexing="ij"); X = X + (np.arange(X.shape[1]) % 2)[None] * step * .5; p = np.stack([X.ravel(), Z.ravel()], 1); p += kit.R.uniform(-.12, .12, p.shape) * step; d = edge_distance(p, poly); p = p[d > step * .45]
    L = np.linalg.norm(np.roll(poly, -1, 0) - poly, axis=1); e = [poly[i] + (np.roll(poly, -1, 0)[i] - poly[i]) * t for i in range(len(poly)) for t in np.arange(max(1, round(L[i] / step))) / max(1, round(L[i] / step))]; pts = [p, np.array(e)]
    if ring: q = np.array(e); g = np.roll(q, -1, 0) - np.roll(q, 1, 0); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; n = np.stack([-g[:, 1], g[:, 0]], 1); n *= np.sign((((poly.mean(0) - q) * n).sum(1)).mean()); r = q + n * step * .35; pts.append(r[edge_distance(r, poly) > step * .2])
    if extra is not None: pts.append(np.asarray(extra, float))
    p = np.concatenate(pts); 
    if inner is not None: p = p[inner(p)]
    t = Delaunay(p).simplices; c0 = p[t].mean(1); t = t[edge_distance(c0, poly) > 1e-4]; u, v = p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]; a = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]; t = t[np.abs(a) > 1e-7]; a = a[np.abs(a) > 1e-7]; t = np.where((a > 0)[:, None], t[:, ::-1], t); d = np.maximum(edge_distance(p, poly), 0); y = h(p, d) + np.zeros(len(p)); return Mesh(np.stack([p[:, 0], y, p[:, 1]], 1), t, p, c=c, kind=kind, gloss=gloss, par=par).crease(deg)
def mound(poly, h=.3, edge=.6, step=.25, c=SAND, kind="sand", lump=.05, freq=1.6, lip=0., **o):
    """A soft heap. lip: how thick its edge is, instead of running out into nothing on an uneven floor."""
    sd = rnd(0, 40); return patch(poly, step, lambda p, d: h * smooth(0, edge, d) * (1 + lump * 6 * noise(np.stack([p[:, 0], 0 * d, p[:, 1]], 1), freq, sd)) + ((lip + .10) * smooth(0, step * .34, d) - .10 if lip else .004), c, kind, deg=80, **o)
def rug_disc(r, h=.02, c="#ffffff", kind="cloth", par=0, seg=40, rings=4, sx=1., bands=None):
    """A flat round carpet; bands: [(radius share, colour)]."""
    q = [(r, 0), (r, h)] + [(r * t, h) for t in np.linspace(1, 0, rings + 1)[1:]]; m = turned(q, seg, c=c, kind=kind, par=par, cap=False, grain="x").size(sx, 1, 1)
    if bands: d = np.hypot(m.v[:, 0] / sx, m.v[:, 2]) / r; [m.paint((d > a) * 1., col) for a, col in bands]
    m.uv = m.v[:, [0, 2]].copy(); return m

# --- Roots, rock, crystals ----------------------------------------------------------------------
def root(path, r, sides=10, step=.45, c=BARK, ridges=(3, .15), moss=.3, cap=False, twist=.35):
    P = curve(path, step); sd = rnd(0, 9); k, a0 = ridges; m = tube(P, r, sides, c, "bark", cap=cap, bump=lambda u, a: 1 + a0 * np.sin(k * a + sd) + a0 * .6 * np.sin((k + 2) * a - sd * 2 + u * 9), twist=twist, deg=70); m.mottle(.14, 1.7)
    if moss: m.paint(smooth(.25, .9, m.n[:, 1]) * moss * 1.6 * smooth(-.2, .3, noise(m.v, 1.1, sd)), "#64843a")
    return m
def boulder(r=(.4, .3, .4), tris=160, c=ROCK, moss=.6, sd=None):
    r = np.array([r] * 3 if np.isscalar(r) else r, float); seg = max(6, int(np.sqrt(tris) * .95)); m = orb(r, seg, max(4, int(seg * .55)), c, "rock", lump=.0); sd = rnd(0, 99) if sd is None else sd; d = m.v / r; m.v = (m.v * (1 + .22 * noise(d, 1.3, sd) + .10 * noise(d, 3.1, sd + 4))[:, None]).astype(np.float32); m.crease(44); return rockcolour(m, c, ROCK2, moss)
def crystal(h=.5, r=.09, c="#a78bea", k=6):
    a = np.arange(k) * 2 * pi / k + rnd(0, 1); q = [1 + rnd(-.18, .18) for _ in a]; t = h * rnd(.66, .78); lo = [(cos(x) * r * w * .8, 0, sin(x) * r * w * .8) for x, w in zip(a, q)]; hi = [(cos(x) * r * w, t * rnd(.94, 1.06), sin(x) * r * w) for x, w in zip(a, q)]; V = np.array(lo + hi + [(r * .2, h, r * .1)], np.float32); F = []
    for i in range(k): j = (i + 1) % k; F += [(i, k + i, k + j), (i, k + j, j), (k + i, 2 * k, k + j)]
    m = Mesh(V, F, V[:, [0, 1]], c=c, kind="crystal", gloss=.85).crease(12); m.dim(.62 + .5 * m.v[:, 1:2] / h); return m
def crystals(n=7, h=.6, r=.09, c=("#a78bea", "#8f7be0", "#c79af0"), spread=36):
    q = [crystal(h * 1.1, r * 1.15, vary(pick(c), .08, .03))]
    for i in range(n - 1): a = i * 2.4 + rnd(-.3, .3); t = rnd(.4, 1); q.append(crystal(h * rnd(.4, .85) * (1.15 - t * .4), r * rnd(.55, .95), vary(pick(c), .1, .03)).turn(spread * t, np.degrees(a), 0).move(sin(a) * r * 1.7 * t, -.02, cos(a) * r * 1.7 * t))
    return join(q)
def shroom(h=.22, r=.11, c="#d9584a", dots=True, seg=12, stem="#e9dcc2", lean=8, g=None, fine=True):
    """g: glow group (then the cap shines)."""
    s = turned(soft([(r * .34, 0), (r * .22, h * .35), (r * .20, h * .75), (r * .26, h * .92)], 6 if fine else 3), 8 if fine else 5, c=stem, kind="shroom", cap=False); cap = turned(soft([(r * .18, h * .84), (r * .72, h * .80), (r, h * .86), (r * .96, h * 1.0), (r * .66, h * 1.22), (r * .28, h * 1.36), (0, h * 1.40)], 10 if fine else 5), seg, c=c, kind="shroom", cap=False, gloss=.35); cap.paint(smooth(.2, -.4, cap.n[:, 1]), "#efe0c4")
    if g is not None: cap.kind("glow", 0, g / 255); cap.dim(.55 + .45 * smooth(-.6, .5, -cap.n[:, 1]))
    q = [s, cap]
    if dots and g is None: q += [orb((r * .13, r * .05, r * .13), 6, 3, "#f3e8d2", "shroom", bottom=90).aim((sin(a) * e, 1 - e * .55, cos(a) * e)).move(sin(a) * r * e * .92, h * (1.40 - e * e * .46), cos(a) * r * e * .92) for a, e in [(k * 2.4, .25 + .6 * ((k + .5) / 8) ** .7) for k in range(8)]]
    return join(q).turn(rnd(-lean, lean), 0, rnd(-lean, lean))
def shroomlet(n=5, r=.05, h=.12, c="#7fe0c8", g=None):
    q = []
    for k in range(n): a = k * 2.4; e = (.4 + .9 * k / n) * r * 1.5; q.append(shroom(h * rnd(.5, 1.1), r * rnd(.5, 1.05), vary(c, .08, .02), False, seg=7, g=g, lean=14, fine=False).move(sin(a) * e, 0, cos(a) * e))
    return join(q)
def jarlamp(g=0, h=.17, r=.062, c="#d9ecec", cord=.0):
    """A jam jar with something shining in it."""
    q = [turned(soft([(r * .9, 0), (r, .012), (r, h * .72), (r * .74, h * .88)], 6), 10, c=c, kind="glass", par=.12, cap=False).flag(GLASS | GHOST | NOCAST), turned([(r * .78, h * .86), (r * .80, h * .98), (0, h * 1.0)], 10, c=BRASS, kind="metal", cap=False), bulb(r * .42, g, 7, 5).move(0, h * .42, 0)]; a = np.linspace(-.1, pi + .1, 7); q.append(tube([(cos(t) * r * .78, h * .92 + sin(t) * h * .55, 0) for t in a], .0035, 4, IRON, "metal", cap=False))
    if cord: q.append(tube([(0, h * 1.46, 0), (0, h * 1.46 + cord, 0)], .004, 3, "#8a7350", "rope", cap=False))
    return join(q)
def paperlamp(r=.17, g=16, c="#ffffff", squash=.86, tassel="#c8322c"):
    """Round rice paper lantern with ribs."""
    m = turned(soft([(r * .30, -r * squash * .96), (r * .74, -r * squash * .68), (r, 0), (r * .74, r * squash * .68), (r * .30, r * squash * .96)], 11), 14, c=c, kind="glow", par=g / 255, cap=False).flag(GHOST | NOCAST); y = m.v[:, 1] / (r * squash); m.dim((.62 + .38 * (1 - np.abs(y)) ** .6) * (.90 + .10 * np.cos(y * 26))); q = [m]; q += [turned([(r * .30, s * r * squash * .96 - .012), (r * .32, s * r * squash * .96 + .012)], 10, c="#3b2a22", kind="wood", cap=False).flag(TWO) for s in (-1, 1)]
    q += [tube([(0, -r * squash, 0), (0, -r * squash - .06, 0)], .004, 3, tassel, "rope", cap=False), turned([(.004, 0), (.013, -.02), (.016, -.10)][::-1], 6, c=tassel, kind="cloth", cap=False).move(0, -r * squash - .05, 0)]; return join(q)
def garland(a, b, sag=.3, n=12): t = np.linspace(0, 1, n); a, b = np.array(a, float), np.array(b, float); P = a + (b - a) * t[:, None]; P[:, 1] -= sag * 4 * t * (1 - t); return P
def shellfish(r=.4, c="#f0c6c8", ribs=9, open=.0):
    """One half of a scallop, hollow side up."""
    u, v = np.meshgrid(np.linspace(-1, 1, ribs * 2 + 1), np.linspace(0, 1, 8)); a = u * 1.25; q = v ** .8 * r * (1 - .10 * u * u + .035 * np.cos(u * ribs * pi)); rib = .030 * r * np.cos(u * ribs * pi) * v; y = r * .34 * (v ** 2.2) + rib; return sheet(np.stack([np.sin(a) * q, y, np.cos(a) * q], -1), c=c, kind="plain", gloss=.6, two=True).paint(lambda p: smooth(.2, 1., np.hypot(p[:, 0], p[:, 2]) / r) * .5, "#fbeee4")
def lily(r=.16, c="#4f9a5a", flower=None):
    a = np.linspace(.28, 2 * pi - .28, 13); m = Mesh([(0, 0, 0)] + [(cos(t) * r, .006 + .004 * sin(t * 3), sin(t) * r) for t in a], [(0, i + 2, i + 1) for i in range(12)], c=c, kind="leafy", gloss=.4, flags=TWO | NOCAST).crease(60); q = [m]
    if flower:
        for k in range(12): e = k * 2.4; q.append(leaf(.10 - .003 * k, .040, -.6, .4, vary(flower, .08, .02), "#fff0f4", 2).turn(-62 + k * 3.0, 0, 0).turn(0, np.degrees(e), 0).move(0, .012, 0))
        q.append(orb((.018, .014, .018), 6, 4, "#f0c040", "leaf", at=(0, .03, 0)))
    return join(q)
def icicles(n=9, w=2., l=.35, c="#d8ecf6"):
    q = []
    for k in range(n): h = l * rnd(.35, 1.) * (1.15 - abs(k / (n - 1) - .5)); q.append(turned([(0, -h), (.012, -h * .6), (.035 * rnd(.7, 1.2), 0)], 6, c=c, kind="crystal", gloss=.9, par=1, cap=False).move((k / (n - 1) - .5) * w + rnd(-.05, .05), 0, rnd(-.03, .03)))
    return join(q)
def quilt(w, d, h=.12, c="#ffffff", pattern=PATCH, hang=.18, seg=(11, 9), lump=.03, sd=None):
    """A thick blanket lying on something, edges hanging down a little."""
    sd = rnd(0, 40) if sd is None else sd; n = seg; u, v = np.meshgrid(np.linspace(-1, 1, n[0]), np.linspace(1, -1, n[1])); e = np.maximum(np.abs(u), np.abs(v)); q = np.stack([u, 0 * u, v], -1).reshape(-1, 3); y = h * (1 - e ** 6 * .0) + lump * noise(q, 1.7, sd).reshape(u.shape) - hang * smooth(.80, 1., e) - .05 * e ** 2; k = 1 - .05 * smooth(.8, 1, e); rx = 1 - .10 * (np.abs(v) ** 4); rz = 1 - .10 * (np.abs(u) ** 4); m = sheet(np.stack([u * w / 2 * k * rx, y, v * d / 2 * k * rz], -1), c=c, kind="cloth", par=pattern, two=True); return m
def dustsheet(prof, k, sx=1., sz=1., square=0., folds=9, amp=.09, seg=34, rows=11, c="#ded8cc"):
    """Something hidden under a sheet. prof: (radius, height) from the top down; k: number of the sheet."""
    P = soft(prof, rows) if len(prof) > 3 else np.array(prof, np.float32); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); t = (L / L[-1])[:, None]; a = np.linspace(0, 2 * pi, seg + 1)[None]; sd = rnd(0, 9); p = 2 + square * 5; q = (np.abs(np.cos(a)) ** p + np.abs(np.sin(a)) ** p) ** (-1 / p); f = amp * smooth(.25, 1., t) * (np.sin(folds * a + sd + 1.3 * np.sin(a * 2 + sd)) + .45 * np.sin((folds * 2 + 1) * a + sd * 3)); r = P[:, :1] * q * (1 + f * .9) + f * .12
    y = P[:, 1:2] + 0 * a + .05 * smooth(.85, 1, t) * np.sin(a * 5 + sd) * (P[-1, 1] > .05); G = np.stack([np.sin(a) * r * sx, y, np.cos(a) * r * sz], -1); T = np.repeat(t[::-1], seg + 1, 1).ravel()
    m = sheet(G[::-1], c=c, kind="plain", uv=np.stack(np.broadcast_arrays((t * L[-1])[::-1], a * P[:, 0].max()), -1), gloss=T, par=k / 255, two=True); return m.dim(1 - .22 * m.g[:, None])
def rope(path, r=.012, c="#b99a62", sides=5, step=.12): return tube(curve(path, step), r, sides, c, "rope", cap=False)
def pillow(w=.5, h=.16, c="#ffffff", pattern=PLAIN, kind="cloth", **o): return cushion(w, h, w, c, pattern, kind=kind, **o)
