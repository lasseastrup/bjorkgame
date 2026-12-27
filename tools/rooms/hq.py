"""Inside the headquarters of the monster catchers: a round room of cake, 10 m across, open towards the one who looks.

Like the shop and the cellar it is seen from +z. Angles are degrees round the room: 0 is the middle of the back wall,
90 the right hand side. Nine holes in the cake are homes for nine monsters; in the middle stands a cake dish with the
whole island on it (that map is alive and is made in the game: src/world/hqroom.js).
  python -B tools/rooms/hq.py [-q]   (-q: quick light)"""
import sys
from homes import *
from homefit import *
from homes import _candy
import kit
seed(83)
N = 9                                                # monsters
s = Set("room_hq", ["sky", "sun", "fill", "lamp", "alarm", "map", "oven"] + [f"nest{i}" for i in range(N)])
GLOW = dict(lamp=0, oven=1, alarm=2, flame=3, scope=4, nest=5, fairy=24)
RW, FL, H = 4.90, .055, 2.72                         # radius at the floor, how much the wall leans out, where the icing starts
FRONT, ZC = 122., .45                                # the wall that is there; where the roof is cut
rw = lambda y: RW + FL * y
HALO = []
def halo(p, g, size=.3, sd=0.): HALO.append([round(float(v), 3) for v in p] + [GLOW[g] if isinstance(g, str) else int(g), round(float(sd), 3), size])
def polar(a, r, y=0.): t = np.radians(a); return np.array([sin(t) * r, y, -cos(t) * r])
def onwall(a, y, off=0.): return polar(a, rw(y) - off, y)
def hang(m, a, y=0., off=0., chunk="hall", **o): return s.add(m, chunk, onwall(a, y, off), yaw=-a, **o)
def stand(m, a, r, y=0., yaw=0., chunk="hall", **o): return s.add(m, chunk, polar(a, r, y), yaw=-a + yaw, **o)
def solid(p, r=None, hx=None, hz=None, yaw=0, y0=0., y1=1.): s.solid(p[0], p[2], r, hx, hz, yaw, y0, y1)
def spot(name, p, yaw=0.): s.spot(name, p[0], p[1], p[2], yaw)
def bend(m, out=0., deg=80):
    """A flat wall (x along, y up, z into the room) becomes round; x = 0 is the middle of the back wall."""
    t = m.v[:, 0] / RW; r = rw(m.v[:, 1]) - m.v[:, 2] + out; m.v = np.stack([np.sin(t) * r, m.v[:, 1], -np.cos(t) * r], 1).astype(np.float32); m.n = None; return m.crease(deg)
X = lambda a: np.radians(a) * RW                     # degrees -> metres along the wall
def ticks(a, b, e=(), step=.34):
    e = sorted({a, b, *[min(max(v, a), b) for v in e]}); out = []
    for p, q in zip(e[:-1], e[1:]): n = max(1, round((q - p) / step)); out += list(p + (q - p) * np.arange(n) / n)
    return np.array(out + [b])
SQ = (-1, -.6682, -.4142, -.1989, 0, .1989, .4142, .6682, 1)
def grid(xs, ys, keep=lambda x, y: True, **o):
    X_, Y_ = np.meshgrid(xs, ys, indexing="ij"); V = np.stack([X_, Y_, np.zeros_like(X_)], -1).reshape(-1, 3).astype(np.float32); i = np.arange(len(V)).reshape(X_.shape); f = []
    for a in range(len(xs) - 1):
        for b in range(len(ys) - 1):
            if keep((xs[a] + xs[a + 1]) / 2, (ys[b] + ys[b + 1]) / 2): f += [(i[a, b], i[a + 1, b], i[a + 1, b + 1]), (i[a, b], i[a + 1, b + 1], i[a, b + 1])]
    return Mesh(V, f, V[:, :2], **o)
def flat(x0, x1, y0, y1, holes=(), step=.34, lump=.012, **o):
    """x0..x1, y0..y1 facing +z; holes: (x, y, half) squares or (x0, x1, y0, y1)."""
    R_ = [(q[0] - q[2], q[0] + q[2], q[1] - q[2], q[1] + q[2]) if len(q) == 3 else q for q in holes]
    cut = lambda q, k: [(q[k] + q[k + 1]) / 2 + (q[k + 1] - q[k]) / 2 * v for v in SQ] if abs((q[1] - q[0]) - (q[3] - q[2])) < 1e-4 else list(q[k:k + 2])
    m = grid(ticks(x0, x1, [v for q in R_ for v in cut(q, 0)], step), ticks(y0, y1, [v for q in R_ for v in cut(q, 2)], step), lambda x, y: not any(q[0] < x < q[1] and q[2] < y < q[3] for q in R_), **o)
    if lump: m.v[:, 2] += noise(m.v, 1.9, 4.) * lump
    return m
def round_hole(cx, cy, r, half, n=32, lump=.012, **o):
    a = np.linspace(0, 2 * pi, n + 1); k = half / np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a))); m = sheet(np.stack([np.stack([cx + np.cos(a) * (r + (k - r) * q), cy + np.sin(a) * (r + (k - r) * q), 0 * a], 1) for q in (0, .35, 1)]), two=False, **o)
    if m.n[:, 2].mean() < 0: m.flip()
    m.uv = m.v[:, :2].copy()
    if lump: m.v[:, 2] += noise(m.v, 1.9, 4.) * lump
    return m
CAKE, CRUST, ICING, CREAM_ = "#edc584", "#b9762f", "#f3a2c0", "#fff3df"

# --- Walls of cake -------------------------------------------------------------------------------------------------
NR, NQ = .455, .53
NEST = [(-25., .97), (-12.5, .97), (0., .97), (12.5, .97), (25., .97), (-18.75, 2.045), (-6.25, 2.045), (6.25, 2.045), (18.75, 2.045)]
PORT = [(-38.2, 1.90, .37), (38.2, 1.90, .37), (-100., 1.72, .40), (72., 2.02, .30)]
DOOR = (-54., .56, 1.78)                             # angle, half width, height of the opening
holes = [(X(a), y, NQ) for a, y in NEST] + [(X(a), y, r + .12) for a, y, r in PORT] + [(X(DOOR[0]) - DOOR[1], X(DOOR[0]) + DOOR[1], 0., DOOR[2])]
cake = dict(c=CAKE, kind="cake")
def cakewall(a0, a1, holes=(), chunk="hall"): return s.add(bend(flat(X(a0), X(a1), 0., H + .16, holes, **cake)), chunk, ghost=chunk == "front")
cakewall(-FRONT, FRONT, holes); cakewall(FRONT, 360 - FRONT, [(X(180.), 1.75, .52), (X(152.), 1.75, .42), (X(208.), 1.75, .42)], "front")
for a, y in NEST: s.add(bend(round_hole(X(a), y, NR, NQ, **cake)), "hall")
for a, y, r in PORT: s.add(bend(round_hole(X(a), y, r, r + .12, **cake)), "hall")
for a, r in ((180., .40), (152., .30), (208., .30)): s.add(bend(round_hole(X(a), 1.75, r, r + .12, **cake)), "front")
# The edge of the cake where it is cut, with a layer of jam
for sg in (-1, 1):
    ys = np.linspace(0, H + .16, 9); m = sheet([[polar(sg * FRONT, rw(y) + o, y) for o in np.linspace(-.005, .30, 4)] for y in ys], c=CAKE, kind="cake", two=False); m = m if (m.n @ polar(sg * (FRONT + 90), 1.)).mean() > 0 else m.flip(); s.add(m, "hall")
# The inside of the paper cup stands up along the wall
def pleats(a0, a1, chunk, gap=()):
    n = int(round((a1 - a0) / 2.4)); t = np.linspace(a0, a1, n * 2 + 1); i = np.arange(len(t)); d = np.where(i % 2, .012, .075); top = .40 + .035 * (i % 2) + .012 * np.sin(i * 1.7)
    P_ = np.stack([np.stack([polar(a, rw(y * h) - e, y * h) for a, e, h in zip(t, d, top)]) for y in (0., .5, 1.)]); c = np.where((i // 4 % 2)[None, :, None], hexc("#c5443f")[None, None], hexc("#f1e6d2")[None, None]) * np.ones((3, 1, 1)); m = sheet(P_, c="#ffffff", kind="paper", two=False, deg=12)
    mid = m.v[m.f].mean(1); a = np.degrees(np.arctan2(mid[:, 0], -mid[:, 2])) % 360; keep = np.ones(len(m.f), bool)
    for g0, g1 in gap: keep &= ~((a > g0 % 360) & (a < g1 % 360))
    q = np.floor((a - (a0 % 360)) % 360 / ((a1 - a0) / n)).astype(int); m = m if (m.n * -np.stack([m.v[:, 0], 0 * m.v[:, 0], m.v[:, 2]], 1)).sum(1).mean() > 0 else m.flip(); m.f, m.fl, q = m.f[keep], m.fl[keep], q[keep]
    v = m.f.ravel(); o = Mesh(m.v[v], np.arange(len(v)).reshape(-1, 3), m.uv[v], n=m.n[v], c="#ffffff", kind="paper"); o.c = np.repeat(np.where((q % 2)[:, None], hexc("#c5443f")[None], hexc("#f1e6d2")[None]), 3, 0).astype(np.float32); s.add(o, chunk)
g = np.degrees((DOOR[1] + .13) / RW); pleats(-FRONT, FRONT, "hall", [(DOOR[0] - g, DOOR[0] + g)]); pleats(FRONT, 360 - FRONT, "front")
# Icing runs down over the edge
def drips(a0, a1, chunk, low=lambda a: .46):
    x0, x1 = X(a0), X(a1); D = []; x = x0 + .1
    while x < x1 - .1: w = rnd(.055, .105); D.append((x, w, rnd(.10, 1.) * low(np.degrees(x / RW)))); x += w * 2 + rnd(.10, .42)
    xs, ys = np.arange(x0, x1 + .02, .055), np.linspace(H - .62, H + .14, 17); X_, Y_ = np.meshgrid(xs, ys, indexing="ij"); d = Y_ - (H - .05 + .03 * np.sin(X_ * 2.1) + .02 * np.sin(X_ * 5.3))
    for x, w, l in D: q = np.hypot(X_ - x, np.maximum(0, (H - l + w) - Y_)) * (Y_ < H + 1) ; e = w * (1 + .25 * np.exp(-((Y_ - (H - l + w)) / .09) ** 2)) - q; k = .07; h = np.clip(.5 + .5 * (e - d) / k, 0, 1); d = d * (1 - h) + e * h + k * h * (1 - h)
    T = .10; t = T * np.sqrt(np.clip(1 - (1 - np.clip(d / T, 0, 1)) ** 2, 0, 1)) - .03 * (d < 0) + .012 * noise(np.stack([X_.ravel(), Y_.ravel(), 0 * X_.ravel()], 1), 2.2, 9.).reshape(X_.shape) * (d > .05)
    ok = d > -.045; m = grid(xs, ys, c=ICING, kind="icing", gloss=.45); m.v[:, 2] = t.ravel(); near = ok.ravel()[m.f].any(1); m.f, m.fl = m.f[near], m.fl[near]; u = np.unique(m.f); r = np.zeros(len(m.v), int); r[u] = np.arange(len(u)); m.take(u); m.f = r[m.f]; return s.add(bend(m, deg=100), chunk)
nestlow = lambda a: .15 if abs(a) < 29 else .30 if abs(abs(a) - 38.2) < 7 or abs(a + 100) < 7 or abs(a - 72) < 6 else .52
drips(-FRONT, FRONT, "hall", nestlow); drips(FRONT, 360 - FRONT, "front")
# Chocolate and blueberries in the cake
s.proto("chip", turned(soft([(.062, 0), (.066, .018), (.045, .045), (.014, .066), (0, .074)], 9), 12, c="#4a2a1c", gloss=.55)); s.proto("berry", orb((.055, .042, .055), 11, 7, "#3a4478", gloss=.35, at=(0, .012, 0)))
BUSY = [(X(a), y, .60) for a, y in NEST] + [(X(a), y, r + .16) for a, y, r in PORT] + [(X(DOOR[0]), .9, 1.15), (X(-68.), 1.55, .55), (X(-84.), 1.5, .95), (X(52.), 1.0, .95), (X(74.), 1.4, .8)]
def crumbs(a0, a1, n, chunk):
    for k in range(n):
        for _ in range(30):
            x, y = rnd(X(a0) + .15, X(a1) - .15), rnd(.55, 2.35)
            if all(np.hypot(x - q[0], y - q[1]) > q[2] for q in BUSY): break
        else: continue
        BUSY.append((x, y, .24)); a = np.degrees(x / RW); d = -polar(a, 1.) + [0, .05, 0]; kind = "berry" if k % 3 == 0 else "chip"; z = rnd(.75, 1.45); s.put(kind, onwall(a, y, -.012), rnd(0, 360), z, None, chunk, up=d)
crumbs(-FRONT, FRONT, 46, "hall"); crumbs(FRONT, 360 - FRONT, 22, "front")

# --- Nine homes ---------------------------------------------------------------------------------------------------------
RING = ["#8fd3e8", "#ffd25e", "#b79cff", "#ff8f7a", "#9bd37a", "#f59ac0", "#cfe4f4", "#ffb35c", "#7f7fd6"]
def bowl_in(r=NR, depth=.60):
    """The hole itself, seen from in front; its mouth at z = 0."""
    q = soft([(r + .012, .004), (r * .985, -.04), (r * .99, -.18), (r * .93, -.36), (r * .74, -.50), (r * .42, -depth + .03), (0, -depth)], 13); m = turned(q, 30, c=CAKE, kind="cake", cap=False); m = m if (m.n[:, 1]).mean() > 0 else m.flip(); m.paint(smooth(-.04, -.5, m.v[:, 1]) * .6, CRUST); return m.turn(90, 0, 0)
def donutring(c, r=NR + .035, t=.075):
    a = np.linspace(0, 2 * pi, 31)[:-1]; P_ = lambda k, z: np.stack([np.cos(a) * r * k, np.sin(a) * r * k, 0 * a + z], 1); m = tube(P_(1, .005), t, 9, "#cf9450", "cake", closed=True, cap=False); top = tube(P_(1, .026), t * .97, 9, c, "icing", gloss=.5, closed=True, cap=False); top.v[:, :2] *= (1 + .010 * np.sin(np.arctan2(top.v[:, 1], top.v[:, 0]) * 11))[:, None]; top.crease(80); q = []
    for k in range(22): b = k * 2.39996; e = r + rnd(-.045, .045); z = .026 + (max(0, t ** 2 - (e - r) ** 2)) ** .5; u = rnd(0, pi); q.append(tube([(cos(b) * e - cos(u) * .014, sin(b) * e - sin(u) * .014, z), (cos(b) * e + cos(u) * .014, sin(b) * e + sin(u) * .014, z)], .006, 4, pick(["#fff6e4", "#ffd84a", "#5fc3e8", "#ff6f8f", "#8fd070"]), "plain", .4))
    return m + top + join(q)
s.proto("bowl", bowl_in()); s.proto("pad", pouf(.335, .12, "#ffffff", kind="velvet", seg=20, button="#fff3df"))
for i, (a, y) in enumerate(NEST):
    M = kit.rot(0, -a, 0); lean = np.degrees(np.arctan(FL)); p = onwall(a, y)
    s.put("bowl", p, chunk="hall", turn=(-lean, -a, 0)); hang(donutring(RING[i]).turn(-lean), a, y, .0)
    fl = y - NR * .80; q = polar(a, rw(y) + .235, fl); s.put("pad", q - [0, .035, 0], -a, 1., RING[i], "hall"); s.spot(f"nest{i}", q[0], fl + .072, q[2], -a)
    b = polar(a, rw(y) + .20, y + NR * .90); s.add(bulb(.028, GLOW["nest"] + i) + turned([(.030, .0), (.034, .02), (.012, .05), (.012, .09)], 10, c=BRASS, kind="metal", cap=False), "hall", b); halo(b, GLOW["nest"] + i, .24, i * .13); s.lamp(f"nest{i}", b - [0, .07, 0], .5, .05)
    s.spot(f"front{i}", *polar(a, 3.75 if y < 1.5 else 3.45), 180 - a)

# --- Round windows ------------------------------------------------------------------------------------------------------
def window(a, y, r, chunk="hall"):
    lean = np.degrees(np.arctan(FL)); t = np.linspace(0, 2 * pi, 29)[:-1]; ring = tube([(cos(q) * (r + .02), sin(q) * (r + .02), .02) for q in t], .055, 8, "#f1e6d2", "paint", gloss=.4, par=.4, closed=True)
    m = ring + box(.035, 2 * r, .04, .008, c="#f1e6d2", kind="paint", gloss=.4) + box(2 * r, .035, .04, .008, c="#f1e6d2", kind="paint", gloss=.4); hang(m.turn(-lean), a, y, 0., chunk)
    sill = turned([(r * .985, -.16), (r * .985, .0)], 28, c=CRUST, kind="cake", cap=False).turn(90); sill = sill if (sill.n[:, :2] * sill.v[:, :2]).sum(1).mean() < 0 else sill.flip(); hang(sill.turn(-lean), a, y, 0., chunk)
    p = onwall(a, y, -.10); d = -polar(a, 1.); u = np.array([-d[2], 0, d[0]]); s.pane("sky", p + d * .16, d + np.array([0, -.25, 0]), u * r * .86, np.array([0, r * .86, 0]), 4 * (r * .86) ** 2 / pi * 3.2 * 2.4); WIN.append([*[round(float(v), 3) for v in p], round(float(np.radians(-a)), 4), r])
WIN = []
for a, y, r in PORT: window(a, y, r)
for a, r in ((180., .40), (152., .30), (208., .30)): window(a, 1.75, r, "front")
s.meta["windows"] = WIN

# --- Candy canes hold up the roof ------------------------------------------------------------------------------------------
def cane(c="#d8433f", h=H + .02, r=.082): m = _candy(tube([(0, y, 0) for y in np.linspace(.06, h, 12)], r, 14, c, "candy", gloss=.65, cap=False), .30); m.uv[:, 0] -= np.floor(m.uv[:, 0].min()); return m + turned(soft([(.15, 0), (.16, .03), (.13, .07), (.10, .10), (.085, .12)], 8), 16, c="#fff3df", kind="icing", gloss=.4)
s.proto("cane", cane()); s.proto("caneT", cane("#1f8a8a"))
for i, a in enumerate((-31.8, 31.8, -FRONT + 1.5, FRONT - 1.5)): p = polar(a, RW - .10); s.put("cane", p, rnd(0, 360), 1., None, "hall"); solid(p, r=.13, y1=3.)
for a in (-90 - 18.5, 86.): p = polar(a, RW - .08); s.put("caneT", p, rnd(0, 360), 1., None, "hall")

# --- The roof: icing from below, wound like a swirl, and the cherry that calls ----------------------------------------------
prof = soft([(RW + .30, H + .02), (RW + .06, H + .17), (RW - .42, H + .34), (RW - .86, H + .38), (RW - 1.22, H + .62), (RW - 1.72, H + .68), (RW - 2.12, H + .93), (RW - 2.70, H + .98), (RW - 3.10, H + 1.20), (RW - 3.7, H + 1.24), (RW - 4.1, H + 1.38), (.42, H + 1.42)], 30)
def roof(front):
    rows = []
    for r, y in prof:
        am = 180. if r <= ZC else 180 - np.degrees(np.arccos(ZC / r)); t = np.linspace(-am, am, 57) if not front else np.linspace(am, 360 - am, 41); rows.append([polar(a, r, y + .05 * sin(np.radians(a) * 1. + r * 2.2)) for a in t])
    m = sheet(rows, c=ICING, kind="icing", gloss=.4, two=False, deg=85); m = m if m.n[:, 1].mean() < 0 else m.flip(); y = m.v[:, 1]; m.paint(smooth(.3, -.9, m.n[:, 1]) * .0, CREAM_); return m
s.add(roof(False), "hall"); s.add(roof(True), "front")
arch = [(x, np.interp(-np.hypot(x, ZC), -prof[:, 0], prof[:, 1]) - .02, ZC) for x in np.linspace(-rw(H) + .05, rw(H) - .05, 41)]
m = tube(arch, .115, 10, "#fff0e2", "icing", gloss=.4); m.v += (m.n * (.018 * np.sin(m.uv[:, 0] * 18 + m.uv[:, 1] * 9))[:, None]).astype(np.float32); s.add(m.crease(80), "hall")
m, at = fairy([(x, y - .13 - .05 * abs(sin(x * 2.2)), z + .08) for x, y, z in arch[2:-2]], GLOW["fairy"], every=.42, r=.026); s.add(m, "hall"); s.meta["fairy"] = [[round(float(v), 3) for v in p] for p in at]
[s.lamp("lamp", q[:3], .10, .02) for q in at[::3]]
CH = (0., H + 1.16, 0.); s.add(orb(.27, 22, 14, "#e2222e", "glow", par=GLOW["alarm"] / 255, gloss=.8, at=CH).flag(GHOST | NOCAST), "hall"); s.add(turned(soft([(.30, .06), (.36, .12), (.44, .26), (.46, .34)], 7), 24, c="#fff3df", kind="icing", gloss=.4, cap=False).flag(TWO), "hall", CH); s.lamp("alarm", (0, H + .78, 0), 4.2, .25); halo(CH, "alarm", 1.3)
# A doughnut with candles of light under it
DN = (0., 3.02, 0.); m = donut(.60, "#5a2e1a"); s.add(m.size(1, .9, 1), "hall", DN)
for k in range(8): t = k * pi / 4 + .2; p = np.array([cos(t) * .40, DN[1] - .055, sin(t) * .40]); s.add(bulb(.042, GLOW["lamp"]) + turned([(.05, .02), (.045, .05), (.02, .07)], 10, c=BRASS, kind="metal", cap=False), "hall", p); halo(p, "lamp", .34, k * .1)
for k in range(3): t = k * 2.094 + .3; s.add(rope([(cos(t) * .42, DN[1] + .2, sin(t) * .42), (cos(t) * .30, H + 1.0, sin(t) * .30), (cos(t) * .22, H + 1.44, sin(t) * .22)], .010, sides=4, step=.3), "hall")
s.lamp("lamp", (0, 2.70, 0), 3.0, .30); [s.lamp("lamp", polar(a, 3.1, 2.5), .55, .12) for a in (-90, -30, 30, 90, 180)]

# --- Floor: a waffle, and a rug under the table ----------------------------------------------------------------------------
rim = [(p[0], p[2]) for p in (polar(a, RW + .16) for a in np.arange(-180, 180, 6.))]
m = patch(rim, .62, lambda p, d: 0 * d, "#d99a4c", "waffle", deg=40, ring=False); m.uv = m.v[:, [0, 2]].copy(); m.gloss_ = 0; s.add(m, "floor")
def ringrug(rings, h=.016):
    """A knitted rug of rings, each with one clear colour. rings: [(outer radius, colour)], outermost first."""
    q = [turned([(rings[0][0], 0), (rings[0][0], h)], 56, c=rings[0][1], kind="knit", cap=False)]
    for (r1, c), r0 in zip(rings, [r for r, _ in rings[1:]] + [0.]): q.append(turned([(r1, h), ((r0 + r1) / 2, h + .003), (r0, h)], 56, c=c, kind="knit", cap=False))
    m = join(q); m.uv = m.v[:, [0, 2]].copy(); return m
s.add(ringrug([(2.36, "#1f7f86"), (2.20, "#ffcf6a"), (2.12, "#1f7f86"), (1.90, "#fff3d6"), (1.76, "#d8557f"), (1.52, "#fff3d6"), (1.40, "#1f7f86"), (.90, "#d8557f")]), "floor", (0, .001, .1))

# --- The dish with the island on it ----------------------------------------------------------------------------------------
TR, TH, TZ = 1.14, .475, .10; T = np.array([0, 0, TZ]); PORC = "#f6efe0"
m = turned(soft([(.56, 0), (.60, .025), (.54, .055), (.30, .10), (.19, .17), (.175, .25), (.28, .335), (.70, .385), (TR - .02, .415), (TR + .05, .44)], 18), 44, c=PORC, gloss=.85, cap=False)
m = m + turned([(TR + .05, .44), (TR + .075, .475), (TR + .065, .505), (TR + .035, .505), (TR - .02, .478), (0, .474)], 44, c=PORC, gloss=.85, cap=False); a = np.arctan2(m.v[:, 0], m.v[:, 2]); r = np.hypot(m.v[:, 0], m.v[:, 2]); k = 1 + .020 * np.cos(a * 22) * smooth(TR - .02, TR + .06, r); m.v[:, [0, 2]] *= k[:, None]; m.crease(60); r = np.hypot(m.v[:, 0], m.v[:, 2])
m.paint((np.abs(m.v[:, 1] - .20) < .055) * (r < .24) * 1., "#1f8a8a").paint(((m.v[:, 1] < .05) * (r > .5)) * .9, "#1f8a8a"); s.add(m, "hall", T)
for k in range(22): t = 2 * pi * (k + .5) / 22; s.add(orb((.030, .010, .030), 9, 5, ["#1f8a8a", "#d8557f"][k % 2], gloss=.8, at=(cos(t) * (TR + .047), .503, sin(t) * (TR + .047))), "hall", T)
solid(T, r=TR + .04, y1=TH + .04); s.meta["table"] = [0, TH + .004, TZ, TR - .05]; s.lamp("map", (0, 1.05, TZ), 1.0, .22); s.lamp("map", (0, .80, TZ - .5), .3, .15); s.lamp("map", (0, .80, TZ + .6), .3, .15)
# Little muffins to sit on
def muffinstool():
    m = turned([(.165, 0), (.205, .20)], 44, c="#f1e6d2", kind="paper", cap=False); a = np.arctan2(m.v[:, 0], m.v[:, 2]); i = np.round(a * 22 / pi).astype(int); m.v[:, [0, 2]] *= (1 + .055 * (i % 2))[:, None]; m.crease(12); o = pouf(.235, .17, "#ffffff", kind="velvet", seg=20, button="#c5443f").move(0, .16, 0); return m + o
s.proto("seat", muffinstool()); SEATS = ["#f3a2c0", "#8fd3e8", "#ffd25e", "#b79cff", "#9bd37a", "#ff8f7a", "#f7d9a8", "#7fc9c0"]
for k in range(8): a = 22.5 + 45 * k; p = T + polar(a, 1.92); s.put("seat", p, rnd(0, 360), 1., SEATS[k], "hall"); solid(p, r=.17, y1=.30); s.spot(f"seat{k}", p[0], .315, p[2], 180 - a)
for k in range(16): a = 22.5 * k; p = T + polar(a, 1.58); s.spot(f"table{k}", p[0], 0, p[2], 180 - a)

# --- The door --------------------------------------------------------------------------------------------------------------
a, w, h = DOOR; ar = arched(2 * w - .06, h - .02, 13); TEAL = "#1f8a8a"
fr = [(x * 1.22, y * 1.055 + (0 if y < .01 else .0)) for x, y in arched(2 * w - .02, h, 15)]; inn = arched(2 * w - .10, h - .04, 15)
rows = [[(x, y, z) for x, y in q] for q, z in ((fr, -.02), (fr, .075), (inn, .075), (inn, -.16))]; m = sheet(np.array([q[1:] + q[:1] for q in rows]), c=TEAL, kind="paint", gloss=.35, par=.5, two=False, deg=30); m = m if m.n[:, 2].mean() > 0 else m.flip(); hang(m, a, 0)
corner = bend(flat(X(a) - w, X(a) + w, h - w, h, lump=0, step=.14, **cake)); c0 = onwall(a, 0.); ux = np.array([cos(np.radians(a)), 0, sin(np.radians(a))]); q = corner.v[corner.f].mean(1); lx = (q - c0) @ ux; corner.f, corner.fl = [z[np.hypot(lx, q[:, 1] - (h - w)) > w * .93] for z in (corner.f, corner.fl)]; s.add(corner, "hall")
b = s.bone("door", onwall(a, 0., .0) + ux * (-w + .05)); s.bone("slot", onwall(a, .72, .0), "door"); n = 6; L = 2 * w - .11
for k in range(n):
    x0, x1 = -L / 2 + k * L / n, -L / 2 + (k + 1) * L / n - .008; xm = (x0 + x1) / 2; xt = min(abs(x0), abs(x1)) if x0 * x1 > 0 else 0; top = h - w + (max(0, (w - .055) ** 2 - xt * xt)) ** .5 + .01; hang(box(x1 - x0, top - .03, .05, .010, (1, 4, 1), c=vary("#eab24a", .05, .01), kind="paint", par=.9, gloss=.25, base=True, at=(xm, .03, -.02)), a, 0, 0, bone="door")
for y in (.36, 1.22): hang(box(L - .06, .10, .035, .010, (4, 1, 1), c="#d9983a", kind="paint", par=.8, gloss=.25, at=(0, y, .02)), a, 0, 0, bone="door"); hang(tube([(-L / 2 + .02, y, .045), (-L / 2 + .30, y, .045)], .016, 6, IRON, "metal"), a, 0, 0, bone="door")
hang(orb(.035, 12, 8, BRASS, "metal", at=(L / 2 - .10, .66, .045)), a, 0, 0, bone="door"); hang(box(.26, .14, .022, .006, c=WALNUT, gloss=.4, at=(0, .72, .030)), a, 0, 0, bone="slot")
big = muffin("#f3a2c0"); hang(cutout([(-.10, 0), (.10, 0), (.135, .13), (-.135, .13)], .02, .006, c="#c5443f", kind="paint", gloss=.3).move(0, .92, .02) + cutout([(cos(t) * .16, .12 + sin(t) * .13 + .012 * abs(sin(t * 4))) for t in np.linspace(-.1, pi + .1, 17)], .03, .010, c="#f3a2c0", kind="paint", gloss=.4).move(0, .92, .022) + orb(.034, 10, 7, "#d8232f", gloss=.8, at=(0, 1.19, .03)), a, 0, 0, bone="door")
s.spot("door", *polar(a, RW - .72), 180 - a); s.spot("arrive", *polar(a, RW - 1.35), -a); s.spot("doorIn", *polar(a, RW - .45), -a); s.meta["door"] = [*[round(float(v), 3) for v in onwall(a, 0., -.14)], round(float(np.radians(-a)), 4), w, h]
s.add(flatrug(.95, .56, 0, c="#8a5a3a", kind="knit"), "floor", polar(a, RW - .62, .002), yaw=-a)
s.add(art("i12", .30).turn(-90).move(0, .021, 0), "floor", polar(a, RW - .62, .002), yaw=-a)
b = onwall(a - 9.2, 1.35, .10); s.bone("bell", b + [0, .24, 0]); s.add(turned(soft([(.105, 0), (.10, .02), (.072, .07), (.062, .13), (.030, .17), (0, .175)], 12), 20, c=BRASS, kind="metal", gloss=.9, cap=False).flag(TWO) + orb(.024, 8, 6, IRON, "metal", at=(0, .0, 0)) + rope([(0, .0, 0), (.004, -.2, 0), (0, -.42, 0)], .008, sides=4, step=.12) + orb(.026, 8, 6, "#d8433f", at=(0, -.44, 0)), "hall", b, bone="bell"); hang(tube([(0, 1.62, 0), (0, 1.66, .10), (0, 1.60, .13)], .012, 6, IRON, "metal"), a - 9.2, 0, 0); s.spot("bell", *polar(a - 9.2, RW - .62), 180 - a + 9.2)

# --- Who started it: a picture in a frame, and the board with today's plan ----------------------------------------------------
def frame_(w, h, c="#c9973a", t=.045): q = [box(w + 2 * t, t, .045, .010, (3, 1, 1), c=c, gloss=.5, at=(0, y, .01)) for y in (-h / 2 - t / 2, h / 2 + t / 2)] + [box(t, h, .045, .010, (1, 3, 1), c=c, gloss=.5, at=(x, 0, .01)) for x in (-w / 2 - t / 2, w / 2 + t / 2)]; return join(q) + box(w + .02, h + .02, .012, .002, c="#8a6a48", at=(0, 0, -.012))
lean = np.degrees(np.arctan(FL)); a = -68.; pw, ph = .56, .72; hang(frame_(pw, ph).turn(-lean), a, 1.52, .045); p = onwall(a, 1.52, .052); s.meta["portrait"] = [*[round(float(v), 3) for v in p], round(float(np.radians(-a)), 4), pw, ph]; s.spot("portrait", *polar(a, RW - 1.05), 180 - a)
hang(cutout(star(.07), .02, .006, c="#ffcf4a", kind="paint", gloss=.5), a, 1.52 + ph / 2 + .10, .05)
a = -84.; bw, bh = 1.18, .86; hang((frame_(bw, bh, "#8a5a34", .055) + box(bw, .03, .09, .008, c="#8a5a34", at=(0, -bh / 2 - .05, .05)) + join([tube([(x, -bh / 2 - .025, .06), (x + .07, -bh / 2 - .025, .065)], .010, 6, c) for x, c in ((-.35, "#fff6e4"), (-.2, "#ffd84a"), (.25, "#ff8fae"))])).turn(-lean), a, 1.50, .05); p = onwall(a, 1.50, .058); s.meta["board"] = [*[round(float(v), 3) for v in p], round(float(np.radians(-a)), 4), bw, bh]; s.spot("board", *polar(a, RW - 1.2), 180 - a)

# --- Where cakes come from ----------------------------------------------------------------------------------------------------
a = 53.; c = cooker(); c.p = np.where((c.k == kit.KIND["glow"]), GLOW["oven"] / 255, c.p); stand(c, a, RW - .40); p = polar(a, RW - .40); solid(p, hx=.50, hz=.33, yaw=-a, y1=.92); s.lamp("oven", polar(a, RW - 1.35, .42), .8, .16); s.spot("oven", *polar(a, RW - 1.25), 180 - a); halo(polar(a, RW - .10 - .28, .62), "oven", .5)
pipe = _candy(tube([(0, y, 0) for y in np.linspace(1.42, H + .35, 9)], .085, 14, "#5fb4e0", "candy", gloss=.5, cap=False), .34); pipe.uv[:, 0] -= np.floor(pipe.uv[:, 0].min()); hang(pipe, a, 0, .10); stand(kettle(.10, "#d8433f"), a - 2.6, RW - .38, .925); stand(pan(.12), a + 2.6, RW - .38, .925, yaw=40)
a, W = 73., 1.86; stand(cupboards(W, 4, .80, .54, "#e58aa0", "#c98f52"), a, RW - .42); p = polar(a, RW - .42); solid(p, hx=W / 2, hz=.29, yaw=-a, y1=.80); s.spot("cakes", *polar(a, RW - 1.18), 180 - a); TOP = .80
def layercake():
    q = [turned(soft([(.150, 0), (.155, .02), (.155, .085), (.150, .10)], 7), 24, c="#e0a860", kind="cake", cap=False), turned(soft([(.158, .040), (.163, .050), (.158, .062)], 5), 24, c="#d8557f", kind="icing", gloss=.5, cap=False), turned(soft([(.162, .092), (.168, .108), (.150, .125), (0, .128)], 8), 24, c="#fff3df", kind="icing", gloss=.4, cap=False)]
    q += [turned(soft([(.092, .125), (.096, .14), (.096, .19), (.09, .20)], 6), 20, c="#e0a860", kind="cake", cap=False), turned(soft([(.10, .192), (.106, .205), (.092, .22), (0, .222)], 7), 20, c="#f3a2c0", kind="icing", gloss=.4, cap=False)]; q += [orb(.018, 8, 6, "#d8232f", gloss=.8, at=(cos(t) * .125, .140, sin(t) * .125)) for t in np.arange(9) * 2 * pi / 9] + [orb(.026, 9, 7, "#d8232f", gloss=.8, at=(0, .240, 0))]; return join(q)
u = lambda x, z=0.: (np.degrees(np.arctan2(x, RW - .42 - z)) + a, np.hypot(x, RW - .42 - z)); put = lambda m, x, z=0., y=TOP, yaw=0: stand(m, *u(x, z), y, yaw)
put(cakestand(.19, .14), -.62); put(layercake(), -.62, 0, TOP + .15); put(cakestand(.16, .09), -.20, -.06)
for k in range(7): t = k * 2 * pi / 6; put(muffin(pick(["#f3a2c0", "#8fd3e8", "#fff3df", "#b79cff"])).size(1.25), -.20 + (cos(t) * .095 if k < 6 else 0), -.06 + (sin(t) * .095 if k < 6 else 0), TOP + .10)
put(bowl(.14, .10, "#8fbcc4"), .17, .02); put(orb((.115, .05, .115), 14, 6, "#f0d9a0", "icing", gloss=.3, lump=.08), .17, .02, TOP + .055); put(tube([(0, .05, 0), (.10, .20, .03), (.17, .29, .05)], [.012, .010, .013], 6, HONEY, "wood"), .17, .02)
for k, (x, c) in enumerate(((.44, "#f08a9a"), (.58, "#ffd84a"), (.72, "#7fd0e8"), (.86, "#9bd37a"))): j = jar(.055, .17, "cork"); j.c = np.where(j.t[:, None] > .5, hexc(c)[None] * j.c, j.c); put(j, x, -.10)
def cakebox(c, r): m = box(.24, .15, .18, .012, c=c, kind="paper", base=True) + box(.03, .153, .183, .004, c=r, kind="cloth", base=True) + box(.243, .153, .03, .004, c=r, kind="cloth", base=True) + bow(.11, r).move(0, .165, 0); return m + tube([(-.07, .15, 0), (-.06, .24, 0), (.06, .24, 0), (.07, .15, 0)], .007, 5, r, "rope")
for k, (x, z, c, r) in enumerate(((.52, .10, "#fff3df", "#c5443f"), (.80, .08, "#8fd3e8", "#fff3df"))): put(cakebox(c, r), x, z, TOP, rnd(-14, 14))
hang(box(1.5, .035, .20, .008, (5, 1, 1), c="#c98f52", gloss=.4) + join([beam((x, -.02, -.08), (x, -.16, -.09), .03, .03, .006, 1, c="#c98f52") + beam((x, -.15, -.085), (x, -.02, .07), .025, .025, .006, 1, c="#c98f52") for x in (-.6, .6)]), a + .6, 1.42, .12)
for k in range(9): x = -.66 + k * .165; c = ["#ff8fae", "#fff3df", "#7a4a2a", "#ffd84a", "#7fd0e8", "#d8433f", "#9bd37a", "#b79cff", "#e8a24a"][k]; j = jar(.052, rnd(.13, .17), ["cork", "cloth", "brass"][k % 3], 10); j.c = np.where(j.t[:, None] > .5, hexc(c)[None] * j.c, j.c); stand(j, a + .6 + np.degrees(x / RW), RW - .06, 1.437)
for x, r, sz in ((-1.18, .44, 1.), (-1.05, .86, .8)): m = sack(.19 * sz, .40 * sz, "#d9c6a0", "#fff8ea", icon=12); p = polar(a - 24 + (0 if sz == 1 else 3.4), RW - r - .1); s.add(m, "hall", p, yaw=-a); solid(p, r=.18 * sz, y1=.40 * sz)

# --- Capes, nets, helmets and boots --------------------------------------------------------------------------------------------
hang(box(2.62, .10, .04, .012, (8, 1, 1), c="#c98f52", gloss=.3), 104., 1.36, .03); hang(box(2.62, .035, .24, .008, (8, 1, 1), c="#c98f52", gloss=.35), 104., 1.72, .13)
s.proto("peg", tube([(0, 0, 0), (0, 0, .07), (0, .035, .10)], .013, 6, WALNUT, "wood", .4))
CAPE = coat("#ffffff", .60).tintable(); s.proto("cape", CAPE)
for k in range(6): a = 90.8 + k * 5.1; s.put("peg", onwall(a, 1.36, .05), -a, 1., None, "hall"); s.put("cape", onwall(a, .74, .11), -a + rnd(-7, 7), (1., 1., 1.), "#1f7f86", "hall"); hang(cutout([(-.030, -.03), (.030, -.03), (.040, .01), (-.040, .01)], .006, .002, c="#d8557f", kind="cloth") + cutout([(cos(t) * .048, .008 + sin(t) * .040) for t in np.linspace(0, pi, 9)], .008, .002, c="#ffcf6a", kind="cloth"), a, 1.02, .205)
s.spot("capes", *polar(103., RW - 1.05), 180 - 103)
def helmet(c):
    """A colander with a lamp: what a careful catcher wears on the head."""
    m = orb((.15, .125, .15), 20, 9, c, "metal", gloss=.8, top=0, bottom=92).flag(TWO) + tube([(cos(t) * .155, .0, sin(t) * .155) for t in np.linspace(0, 2 * pi, 21)[:-1]], .010, 6, c, "metal", closed=True); q = [orb((.0085, .004, .0085), 6, 3, "#2a2a30", at=(0, 0, 0)).aim((cos(t) * cos(e), sin(e), sin(t) * cos(e))).move(cos(t) * cos(e) * .150, sin(e) * .125, sin(t) * cos(e) * .150) for e in (.35, .65, .95) for t in np.arange(12) * pi / 6 + e]
    return m + join(q) + turned([(.030, 0), (.036, .03), (.034, .04)], 12, c=BRASS, kind="metal", cap=False).turn(90).move(0, .045, .145) + orb(.028, 10, 6, "#fff3c4", gloss=.9, at=(0, .045, .170))
for k, (a, c) in enumerate(((93.5, "#b8bcc4"), (99.2, "#d8433f"), (110.6, "#5fb4e0"))): stand(helmet(c), a, RW - .02, 1.74, yaw=rnd(-14, 14))
for a in (105., 115.6): stand(lantern(BRASS, .25, .07, GLOW["flame"]), a, RW - .02, 1.74); halo(polar(a, RW - .02, 1.84), "flame", .30)
hang(box(2.62, .04, .34, .010, (7, 1, 2), c="#c98f52", gloss=.35, at=(0, .34, 0)) + join([box(.05, .34, .30, .010, c="#b67f4a", base=True, at=(x, 0, 0)) for x in (-1.25, -.42, .42, 1.25)]), 104., 0., .24); solid(polar(104., RW - .24), hx=1.31, hz=.18, yaw=-104., y1=.36)
s.proto("boot", boot("#ffffff").tintable())
for k in range(5): a = 92. + k * 6.1; c = ["#ffcf3a", "#d8433f", "#5fa8d8", "#9bd37a", "#f3a2c0"][k]; [s.put("boot", polar(a + e, RW - .26, .02), -a + rnd(-8, 8), .92, c, "hall") for e in (-.9, .9)]
def net(c="#f4ead2", col="#b67f4a"):
    """A butterfly net that is big enough for whoever wants to be caught."""
    q = [tube([(0, 0, 0), (.01, .6, .0), (0, 1.12, 0)], .014, 7, col, "wood", .3), tube([(cos(t) * .17, 1.29 + sin(t) * .17, 0) for t in np.linspace(0, 2 * pi, 19)[:-1]], .011, 6, "#d9a25c", "wood", .4, closed=True)]
    P_ = [[(cos(t) * .17 * k, 1.29 + sin(t) * .17 * k - d * .25, -d) for t in np.linspace(0, 2 * pi, 13)] for k, d in ((1., 0.), (.93, .12), (.76, .24), (.48, .34), (.14, .40))]; q += [tube(P_[i][:-1], .0045, 3, c, "rope", closed=True) for i in range(1, 5)] + [tube([P_[i][k] for i in range(5)], .0045, 3, c, "rope", cap=False) for k in range(0, 12)]; return join(q)
p = polar(84.2, RW - .50); s.add(barrel(.20, .46, "#96683a", 18), "hall", p); solid(p, r=.21, y1=.48)
for k in range(3): s.add(net(["#f4ead2", "#8fd3e8", "#ffd84a"][k]).turn(rnd(-10, -4), 0, (k - 1) * 9.).turn(0, k * 40 - 40), "hall", p + [(k - 1) * .05, .12, 0], yaw=-84.)

# --- A corner to be small in: books, cushions, and the periscope --------------------------------------------------------------
a = -101.; stand(shelf_low := join([box(1.34, .035, .30, .008, (4, 1, 1), c="#4f8a86", kind="paint", par=.6, gloss=.3, at=(0, y, 0), base=True) for y in (.02, .34, .66)] + [box(.035, .68, .30, .008, (1, 3, 1), c="#4f8a86", kind="paint", par=.6, gloss=.3, at=(x, .02, 0), base=True) for x in (-.655, 0, .655)] + [box(1.34, .68, .02, .004, (3, 2, 1), c="#3b6b68", kind="paint", at=(0, .02, -.14), base=True)]), a, RW - .22); solid(polar(a, RW - .22), hx=.67, hz=.16, yaw=-a, y1=.70)
for k in range(3):
    m = []; x = 0
    for i in range(6): w = rnd(.028, .052); hh = rnd(.17, .245); m.append(box(w * .94, hh, .15, .006, (1, 1, 1), c=vary(pick(["#a8443a", "#3f6f8a", "#c9a24a", "#4f7a4a", "#7a4f86", "#d8c8a4", "#d8557f"]), .1, .02), kind="cloth", base=True).move(x + w / 2, 0, rnd(-.01, .01))); x += w
    s.proto(f"books{k}", join(m).move(-x / 2, 0, 0))
for y in (.057, .377):
    for i, x in enumerate((-.50, -.19, .17, .49)): (y > .3 or i != 2) and s.put(f"books{i % 3}", polar(a + np.degrees(x / RW), RW - .20, y), -a, (1., 1.05, 1.), None, "hall")
s.spot("shelf", *polar(a, RW - .24, .70), -a); stand(globe(), a + 5.4, RW - .24, .70)
q = polar(-111., RW - 1.05); s.add(pouf(.62, .16, "#b79cff", kind="velvet", seg=28, gores=8, c2="#fff3df", button="#ffcf4a"), "hall", q); solid(q, r=.55, y1=.15); s.spot("nook", q[0], .15, q[2], 60)
for d, z, c, pt in (((-.55, .0, .42), 24, "#ffd25e", DOTS), ((-.62, .0, -.30), -18, "#8fd3e8", STRIPE), ((-.42, .13, .02), 60, "#f3a2c0", FLOWERS)): s.add(cushion(.42, .15, .42, c, pt, piping="#fff3df"), "hall", q + np.array(d), yaw=z)
SC = polar(-92., 3.05); s.bone("scope", (SC[0], 0, SC[2])); tb = tube([(0, y, 0) for y in np.linspace(1.02, 5.6, 9)], .062, 16, BRASS, "metal", cap=False); head = turned(soft([(.0, .58), (.085, .585), (.10, .62), (.10, .92), (.085, .97), (.066, 1.03)], 12), 20, c=BRASS, kind="metal", gloss=.92, cap=False)
s.add(tb + head + tube([(-.27, .70, 0), (-.10, .72, 0), (.10, .72, 0), (.27, .70, 0)], .018, 8, BRASS, "metal") + tube([(-.29, .70, 0), (-.17, .705, 0)], .028, 9, "#c5443f", "paint", .4) + tube([(.29, .70, 0), (.17, .705, 0)], .028, 9, "#c5443f", "paint", .4) + box(.17, .10, .10, .02, c="#3a3a44", kind="plain", gloss=.4, at=(0, .80, .12)) + turned([(.030, 0), (.036, .05), (.030, .055)], 12, c="#26262e", gloss=.5, cap=False).turn(90).move(-.042, .80, .165) + turned([(.030, 0), (.036, .05), (.030, .055)], 12, c="#26262e", gloss=.5, cap=False).turn(90).move(.042, .80, .165) + join([tube([(cos(t) * .068, y, sin(t) * .068) for t in np.linspace(0, 2 * pi, 17)[:-1]], .012, 6, "#8a6a2a", "metal", closed=True) for y in (1.30, 1.9, 2.5)]), "hall", (SC[0], 0, SC[2]), bone="scope")
s.add(turned(soft([(.10, .0), (.15, .03), (.17, .10), (.24, .16)], 7), 20, c=BRASS, kind="metal", gloss=.8, cap=False).flag(TWO), "hall", (SC[0], float(np.interp(-np.hypot(SC[0], SC[2]), -prof[:, 0], prof[:, 1])) - .12, SC[2])); s.spot("scope", SC[0], 0, SC[2] + .40, 180); s.meta["scope"] = [round(float(v), 3) for v in SC]
s.add(rug_disc(.52, .014, "#d8557f", "knit", bands=[(1., "#d8557f"), (.86, "#fff3d6"), (.70, "#d8557f")]), "floor", (SC[0], .001, SC[2] + .2)); solid(SC, r=.10, y0=.5, y1=3.)

# --- Flags, and drawings on the wall that was taken away --------------------------------------------------------------------------
for a0, a1 in ((-31, 31), (-60, -33), (33, 60), (62, 98)): p, q = onwall(a0, H - .10, .20), onwall(a1, H - .10, .20); mid = onwall((a0 + a1) / 2, H - .16, .16); s.add(bunting(p, mid, .10, colours=(RED, CREAM, BLUE, MUSTARD, "#f3a2c0"), size=.12) + bunting(mid, q, .10, colours=(BLUE, "#f3a2c0", CREAM, MUSTARD, RED), size=.12), "hall")
for a, y, n_, w in ((133., 1.45, "party", .5), (166., .95, "boble", .36), (194., 1.0, "fnug", .36), (222., 1.5, "sol", .42), (228., .9, "prut", .3)):
    try: hang(taped(n_, w).turn(0, 0, rnd(-6, 6)), a, y, .03, "front")
    except Exception as e: print("no picture", n_, e)
for a in np.arange(-180, 180, 7.5):
    p = polar(a, RW + .16); solid(p, hx=.34, hz=.14, yaw=-a, y0=-1, y1=6.)

# --- Light that is always there -----------------------------------------------------------------------------------------------------
def bake_only(m): m.fl |= SKIP; return m
s.pane("fill", (0, 2.2, 4.4), (0, -.12, -1), (3.4, 0, 0), (0, 1.0, 0), 4 * 3.4 * 1.0 / pi * 3.2); [s.lamp("fill", polar(sg * 116., 5.1, y) + [sg * .25, 0, 1.6], 2.4, .25) for sg in (-1, 1) for y in (.6, 1.6, 2.5)]; s.sun("sun", (-.12, .42, -.9), 3.0)
# What keeps the sun out everywhere but in the windows
blind = [(X(a), y, r + .02) for a, y, r in PORT[:2]] + [(X(a), y, NQ - .01) for a, y in NEST]; B = bend(flat(X(-180.), X(180.), -.6, H + .6, blind, lump=0, step=.8, c="#ffffff", kind="plaster"), .26); B.fl[:] = TWO; s.add(B, "_blind")
for a, y in NEST: # behind every home a dark box
    c = [np.array([(sx * k, sy * k, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]) for k, z in ((NQ, -.20), (NQ, -.74), (.01, -.74))]; m = sheet(np.array(c), c="#ffffff", kind="plaster"); m.fl[:] = TWO; s.add(m, "_blind", onwall(a, y), yaw=-a)
for a, y, r in PORT[:2]: m = bend(round_hole(X(a), y, r - .02, r + .02, lump=0, c="#ffffff", kind="plaster"), .26); m.fl[:] = TWO; s.add(m, "_blind"); s.add(box(.05, 2 * r, .02, 0) + box(2 * r, .05, .02, 0), "_blind", onwall(a, y, -.26), yaw=-a)
m = turned([(RW + .5, H + .2), (0, H + 1.6)], 32, c="#ffffff", kind="plaster", cap=False); m.fl[:] = TWO; s.add(m, "_blind")
s.probes(np.linspace(-4.2, 4.2, 9), np.linspace(-4.2, 4.2, 9), .7); s.meta["halos"] = HALO; s.meta["rw"] = [RW, FL, H]; s.meta["nests"] = [[a, y, NR] for a, y in NEST]; s.meta["rings"] = RING
def lenses():
    """Everywhere a lens can be: in the room, and in front of it where the wall was taken away."""
    q = np.random.default_rng(4); b = np.stack(np.meshgrid(np.arange(-4.6, 4.7, .75), np.array([.25, .6, 1., 1.5, 2.1, 2.6]), np.arange(-4.6, 4.7, .75)), -1).reshape(-1, 3); b = b + q.uniform(-.25, .25, b.shape); b = b[np.hypot(b[:, 0], b[:, 2]) < RW - .25]
    a = np.stack(np.meshgrid(np.arange(-5, 5.1, 1.2), np.arange(.5, 6.6, .8), np.arange(4.8, 12.5, 1.4)), -1).reshape(-1, 3); return np.concatenate([a, b])
def suns(n=90):
    day = np.array([(0, 14, 34), (4.8, 24, 26), (5.6, 30, 13), (7, 27, 17), (9.5, 18, 25), (13, 2, 33), (16.5, -14, 25), (18.8, -26, 15), (20.3, -31, 10), (21.4, -4, 36), (24, 14, 34)], float); h = np.linspace(0, 24, n); az, el = (np.radians(np.interp(h, day[:, 0], day[:, i])) for i in (1, 2)); return np.stack([-np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], 1)
if __name__ == "__main__":
    q = "-q" in sys.argv; SOLID = ("hall", "floor")
    s.bake(spp=4 if q else 24, bounces=3 if q else 4, per=2 if q else 4).look(lenses(), SOLID, leave=("_blind",)).shade(suns(), ("_blind", "hall"), ("_blind", "hall"))
    s.write(f"{ROOT}/public/models/room_hq.mdl")
