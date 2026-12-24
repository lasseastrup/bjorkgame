"""Things to fill rooms with: jars, wool, books, plants, cushions, lamps, baskets, toys.

Everything stands on y = 0 around the origin and faces +z, in metres. Things that are repeated
are made once (Set.proto) and mostly tintable, so one jar becomes forty."""
from kit import *
import kit, pictures
from math import pi, sin, cos, radians
BRASS, IRON, COPPER, TIN = "#c79a3e", "#3b3a42", "#c0703f", "#aeb2b8"
PINE, HONEY, OAK, DARK, WALNUT = "#b0743e", "#c08544", "#96683a", "#6d4527", "#5d3a24"
BLUE, RED, CREAM, GREEN, MUSTARD, TEAL, ROSE = "#3a6a96", "#a93b2f", "#e6dcc4", "#6f8f4a", "#d59a2c", "#2f6f6b", "#c9667a"
PLAIN, GINGHAM, STRIPE, DOTS, FLOWERS, PATCH = (k / 255 for k in range(6))

def hx(c): c = hexc(c); return "#%02x%02x%02x" % tuple(int(round(float(np.clip(x, 0, 1)) * 255)) for x in c)

# --- Flat things ------------------------------------------------------------------------------
def art(name, w, h=None, nx=1, ny=1, bow=0.):
    """A picture from the art sheet, standing in x, y with its middle at the bottom."""
    x0, y0, x1, y1 = pictures.RECT[name]; h = h or w * (y1 - y0) / (x1 - x0); X, Y = np.meshgrid(np.linspace(-.5, .5, nx + 1), np.linspace(0, 1, ny + 1)); P = np.stack([X * w, Y * h, np.zeros_like(X)], -1)
    if bow: P[..., 2] = bow * (4 * X ** 2 + .6 * (Y - .5) ** 2)
    e = .6; uv = np.stack([(x0 + e + (X + .5) * (x1 - x0 - 2 * e)) / 1024, (y1 - e - Y * (y1 - y0 - 2 * e)) / 1024], -1); return sheet(P, kind="picture", uv=uv, two=False)
def framed(name, w, h=None, c=PINE, t=.03, gloss=.3, mat=.0):
    x0, y0, x1, y1 = pictures.RECT[name]; h = h or w * (y1 - y0) / (x1 - x0); W, H = w + 2 * mat, h + 2 * mat; o = dict(c=c, kind="wood" if c in (PINE, HONEY, OAK, DARK, WALNUT) else "paint", gloss=gloss, wonk=.0, par=.7); q = [art(name, w, h).move(0, mat, .006)]
    if mat: q.append(box(W, H, .004, 0, c="#e9e0c9", kind="paper", at=(0, 0, .002), base=True))
    a, b = W / 2 + t / 2, t / 2
    q += [beam((-a - b, -b, .008), (a + b, -b, .008), t, .024, .006, 1, **o), beam((-a - b, H + b, .008), (a + b, H + b, .008), t, .024, .006, 1, **o), beam((-a, -b, .007), (-a, H + b, .007), t, .022, .006, 1, up=(0, 0, 1), **o), beam((a, -b, .007), (a, H + b, .007), t, .022, .006, 1, up=(0, 0, 1), **o)] # the sides run in under the top and the bottom
    return join(q)
def taped(name, w, peg=None):
    """A child's drawing stuck on the wall, corners lifting. peg: colour of a clothes peg or drawing pin."""
    m = art(name, w, None, 3, 3, .012); h = w * (pictures.RECT[name][3] - pictures.RECT[name][1]) / (pictures.RECT[name][2] - pictures.RECT[name][0]); m.fl[:] = TWO; m.move(0, 0, .004)
    if peg: return m + box(.016, .05, .02, .004, c="#c99a5e", at=(0, h - .005, .012)) + box(.02, .012, .024, .004, c=peg, kind="paint", at=(0, h - .008, .012))
    q = [m]
    for sx in (-1, 1): q.append(sheet([[(-.02, -.007, 0), (.02, -.007, 0)], [(-.02, .007, 0), (.02, .007, 0)]], c="#dcc98c", kind="paper", two=False).turn(0, 0, sx * -42).move(sx * (w / 2 - .008), h - .008, .02))
    return join(q)
def leaf(l=.1, w=.04, droop=.5, fold=.25, c="#4f8a3a", tip=None, seg=3, kind="leaf", wavy=0., point=.75):
    """A leaf growing from the origin along +z, face up."""
    t = np.linspace(0, 1, seg + 1); a = droop * t; z = np.concatenate([[0], np.cumsum(np.cos((a[1:] + a[:-1]) / 2))]) * l / seg; y = -np.concatenate([[0], np.cumsum(np.sin((a[1:] + a[:-1]) / 2))]) * l / seg; half = np.sin(np.clip(t, .06, .97) ** point * pi) ** .8 * w / 2; half[0] = w * .05; half[-1] = w * .03; P = np.zeros((seg + 1, 3, 3))
    for j, s in enumerate((-1, 0, 1)): P[:, j] = np.stack([s * half * cos(fold), y + abs(s) * half * sin(fold) + (np.sin(t * 9 + s) * wavy if s else 0), z], 1)
    m = sheet(P[:, ::-1], c=c, kind=kind, deg=80); m.uv = m.uv * 1.; g = np.repeat(t, 3); g = np.interp(m.v[:, 2], z, t) if np.all(np.diff(z) > 0) else np.zeros(len(m.v)); return m.paint(g ** 1.5 * .55, tip or shade(c, 1.35)).dim(1 - .22 * (1 - g))
def cloth(poly_or_grid, c, pattern=PLAIN, thin=0., two=True): return sheet(poly_or_grid, c=c, kind="cloth", par=pattern, gloss=thin, two=two)

# --- On the shelves ---------------------------------------------------------------------------
def jar(r=.055, h=.15, lid="cork", seg=11, fill=.72):
    """Glass jar with something in it (the something is tintable)."""
    H = h * fill; g = turned([(r * .86, 0), (r, .012), (r, h * .80), (r * .74, h * .95), (r * .76, h)], seg, c="#dff0ee", kind="glass", par=.05, cap=False); g.flag(GLASS | GHOST | NOCAST)
    s = turned([(r * .80, .006), (r * .92, .016), (r * .92, H * .9), (r * .7, H), (0, H * 1.05)], seg, c="#ffffff", kind="plain", gloss=.12).tintable(); s.v[:, 1] += (s.v[:, 1] > H * .8) * noise(s.v, 40, 3) * .008; s.crease(50); s.c *= (1 + .30 * noise(s.v, 60, rnd(0, 40))[:, None])
    if lid == "cork": l = turned([(r * .66, h * .93), (r * .72, h * 1.0), (r * .74, h * 1.09), (r * .7, h * 1.12)], 9, c="#b98a58", kind="plain")
    elif lid == "cloth": l = turned([(r * 1.10, h * .86), (r * .84, h * .93), (r * .82, h * 1.0), (r * .72, h * 1.05), (0, h * 1.075)], 12, c="#b53a30", kind="cloth", par=GINGHAM); l.v[:, [0, 2]] *= (1 + .10 * np.sin(np.arctan2(l.v[:, 0], l.v[:, 2]) * 8) * (l.v[:, 1] < h * .9))[:, None]; l.crease()
    else: l = turned([(r * .84, h * .94), (r * .86, h * 1.03), (r * .8, h * 1.06), (r * .16, h * 1.07), (r * .2, h * 1.13), (0, h * 1.16)], 10, c=BRASS if lid == "brass" else lid, kind="metal" if lid == "brass" else "plain", gloss=.6)
    return s + l + g
def crock(r=.07, h=.13, c=CREAM, band=BLUE, seg=12):
    """Glazed pot with a lid and a painted ring."""
    m = turned(soft([(r * .7, 0), (r * .95, h * .2), (r, h * .5), (r * .9, h * .78), (r * .78, h * .86)], 7), seg, c=c, kind="plain", gloss=.72).tintable(.9); y = m.v[:, 1] / h; m.paint((np.abs(y - .5) < .13) * .9, band); return m + turned([(r * .86, h * .86), (r * .84, h * .92), (r * .5, h * 1.0), (r * .12, h * 1.02), (r * .17, h * 1.09), (0, h * 1.13)], seg, c=c, kind="plain", gloss=.72).tintable(.9)
def bottle(r=.035, h=.17, seg=9): return turned(soft([(r * .85, 0), (r, .012), (r, h * .5), (r * .85, h * .62), (r * .36, h * .74), (r * .33, h * .93), (r * .42, h * .95), (r * .4, h)], 9), seg, c="#ffffff", kind="glass", par=.7, cap=False).tintable().flag(GLASS | GHOST | NOCAST) + turned([(r * .3, h * .93), (r * .34, h * 1.06)], 7, c="#b98a58")
def tin(w=.13, h=.11, d=.10, icon=None):
    m = box(w, h * .86, d, .014, c="#ffffff", kind="plain", gloss=.5, base=True).tintable() + box(w * 1.03, h * .18, d * 1.03, .012, c="#f2f2f2", kind="plain", gloss=.5, at=(0, h * .82, 0), base=True).tintable(.8); return m + badge(icon, h * .54).move(0, h * .13, d / 2 + .001) if icon is not None else m
def badge(k, w): return art(f"i{k}" if isinstance(k, int) else k, w).move(0, 0, .001)
def carton(w=.2, h=.13, d=.16, c="#c39a62"):
    m = box(w, h, d, .004, c=c, kind="paper", base=True).tintable(.8) + box(w * 1.03, h * .28, d * 1.03, .004, c=c, kind="paper", at=(0, h * .78, 0), base=True).tintable(.8); return m + box(w * .5, h * .3, .004, .001, c="#eadfc4", kind="paper", at=(0, h * .22, d / 2 + .001), base=True)
def book(w=.03, h=.2, d=.14):
    """Stands with its back to +z."""
    b = box(w, h, d, .006, c="#ffffff", kind="cloth", base=True).tintable(); b.v[:, 0] += 0; g = [box(w * 1.02, .005, .003, 0, c="#e0bd6a", kind="plain", at=(0, h * y, d / 2 + .0002)) for y in (.16, .82)]; return b + join(g) + box(w * .78, .004, d * .9, 0, c="#ece0c2", kind="paper", at=(0, h + .0005, -.004))
def bag(w=.17, h=.26, d=.10, icon=0, c="#c8a36c"):
    """Paper sack of something tasty, folded at the top."""
    m = box(w, h, d, .012, (3, 5, 2), c=c, kind="paper", base=True); y = m.v[:, 1] / h; m.v[:, 2] *= 1 + .30 * np.sin(np.clip(y / .8, 0, 1) * pi) - .82 * smooth(.76, .92, y); m.v[:, 0] *= 1 + .07 * np.sin(np.clip(y / .8, 0, 1) * pi) + .05 * smooth(.8, 1, y); m.v[:, 1] += noise(m.v, 14, rnd(0, 40)) * .006; m.crease(35); m.tintable(.85); m.dim(1 - .10 * smooth(.74, .82, m.v[:, 1] / h))
    return m + badge(icon, w * .56).turn(-3).move(0, h * .22, d * .645) + box(w * .3, .016, .02, .003, c="#d8c9a2", kind="paper", at=(0, h * .9, .012))
def wool(r=.055, seg=9):
    """Ball of yarn; tintable."""
    m = orb(r, seg, 6, c="#ffffff", kind="rope", at=(0, r, 0), lump=.05, freq=2).tintable(); q = [m]
    for k in range(2): a = np.linspace(0, 2 * pi, 11)[:-1]; t = tube(np.stack([np.cos(a) * r * .98, np.sin(a) * r * .98, np.full(10, r * .2 * (k - .5))], 1), r * .10, 3, "#ffffff", "rope", closed=True, cap=False).tintable(); t.turn(rnd(0, 180), rnd(0, 180), rnd(0, 180)).move(0, r, 0); q.append(t)
    return join(q)
def skein(c="#ffffff"): return tube(curve([(-.05, .022, 0), (0, .03, .03), (.05, .022, 0), (0, .03, -.03)], .025, True), .02, 6, c, "rope", closed=True).tintable() + turned([(.024, 0), (.026, .02), (.022, .04)], 8, c="#eadfc4", kind="paper", cap=False).turn(0, 0, 90).move(.012, .026, .028)
def bowl(r=.09, h=.055, c="#ffffff", inside=None, seg=14): m = turned([(r * .62, 0), (r * .9, h * .4), (r, h), (r * .93, h), (r * .8, h * .42), (0, h * .3)], seg, c=c, kind="plain", gloss=.7, cap=True).tintable(); return m + (turned([(0, h * .72), (r * .55, h * .74), (r * .88, h * .66)][::-1], 10, c=inside, cap=False).wobble(.006, 30) if inside else None) if inside else m
def plate(r=.1, c="#efe6d2"): return turned([(r * .55, 0), (r * .62, .008), (r, .02), (r * .98, .024), (r * .6, .013), (0, .012)], 16, c=c, kind="plain", gloss=.7)
def mug(r=.04, h=.08, c="#ffffff", drink="#6b3f24"):
    a = np.linspace(-.4, pi + .4, 8); return turned([(r * .85, 0), (r, .01), (r, h), (r * .9, h), (r * .9, h * .8)], 12, c=c, kind="plain", gloss=.7, cap=False).tintable() + tube(np.stack([r * .9 + np.sin(a) * r * .75, h * .5 + np.cos(a) * h * .33, 0 * a], 1), r * .13, 5, c, "plain", .7).tintable() + turned([(r * .9, h * .8), (0, h * .8)], 10, c=drink, gloss=.6, cap=False)
def broom(c=RED, l=.22, bristle="#d2b06a"):
    """Hand brush, bristles forward."""
    return box(.045, l, .022, .009, (1, 4, 1), c=c, kind="paint", par=.8, gloss=.3, at=(0, 0, 0), base=True).tintable(.9).warp(lambda v: v * [1, 1, 1] * np.stack([np.where(v[:, 1] < l * .45, .55, 1.), np.ones(len(v)), np.ones(len(v))], 1)) + box(.05, l * .5, .03, .004, (3, 4, 1), c=bristle, kind="straw", grain=2, at=(0, l * .47, .024), base=True)
def comb(c=BRASS): return box(.11, .025, .008, .003, c=c, kind="metal", at=(0, .05, 0)) + join([box(.004, .04, .004, 0, c=c, kind="metal", at=(x, .02, 0)) for x in np.linspace(-.05, .05, 12)])
def candle(h=.09, r=.014, c="#efe3c6", group=3): return turned([(r, 0), (r, h * .92), (r * .8, h), (r * .25, h * .96), (0, h * .97)], 8, c=c, kind="candle") + tube([(0, h * .95, 0), (.001, h + .012, 0)], .0015, 4, "#2a2020") + flame(.03, group).move(0, h + .008, 0)
def flame(h=.035, group=3): return turned(soft([(0, 0), (h * .22, h * .22), (h * .2, h * .45), (h * .07, h * .8), (0, h)], 7), 7, c="#ffffff", kind="glow", par=group / 255, cap=False).flag(GHOST | NOCAST).paint(lambda v: 1 - smooth(0, h * .5, v[:, 1]), "#ff9a3a")
def bulb(r, group, seg=10, rings=7): return orb(r, seg, rings, c="#ffffff", kind="glow", par=group / 255).flag(GHOST | NOCAST)
def muffin(icing="#e88aa8", fine=True):
    """The kind that disappears."""
    m = turned([(.024, 0), (.036, .038)], 14 if fine else 10, c="#8f4f2c", kind="paper", cap=False); a = np.arctan2(m.v[:, 0], m.v[:, 2]); m.v[:, [0, 2]] *= (1 + .06 * np.sign(np.sin(a * 7)))[:, None]; m.crease(10); a, b = (11, 5) if fine else (8, 3); return m + orb((.040, .027, .040), a, b, "#c98544", at=(0, .038, 0), top=30, bottom=95, lump=.10, freq=3) + orb((.034, .022, .034), a, b, icing, "icing", at=(0, .052, 0), bottom=100, lump=.16, freq=2.4).tintable() + orb(.008, 6, 4 if fine else 3, "#c22f2c", gloss=.7, at=(0, .077, 0))
def basket(r=.14, h=.12, handle=.16, c="#b98a50", seg=16, oval=1., open=True):
    m = turned([(r * .78, 0), (r * .9, h * .4), (r, h), (r * 1.05, h * 1.0), (r * 1.05, h * 1.07), (r * .95, h * 1.07), (r * .93, h * .95), (r * .8, h * .3), (0, h * .28)], seg, c=c, kind="wicker", grain="x"); m.size(1, 1, oval); m.crease(35)
    if handle: a = np.linspace(0, pi, 11); m = m + tube(np.stack([np.cos(a) * r, h + np.sin(a) * handle, 0 * a], 1), .011, 6, c, "rope")
    return m
def pot(r=.08, h=.13, c="#b5613a", seg=13, saucer=True):
    m = turned([(r * .66, 0), (r * .94, h * .78), (r * 1.06, h * .79), (r * 1.06, h), (r * .92, h), (r * .88, h * .86), (0, h * .86)], seg, c=c, kind="plain", gloss=.08).tintable(.0); q = m.v[:, 1] > h * .84; m.paint(q * (np.hypot(m.v[:, 0], m.v[:, 2]) < r * .9), "#3d2a1d"); return m + turned([(r * .7, 0), (r * 1.05, .02), (r * 1.0, .022), (r * .8, .01)], seg, c=shade(c, .9), gloss=.08, cap=False).move(0, -.0, 0) if saucer else m
def sack(r=.2, h=.42, c="#c2a06c", content="#d9b25a", seg=14, icon=None):
    """Open sack with a rolled rim."""
    m = turned(soft([(r * .85, 0), (r * 1.08, h * .22), (r * 1.02, h * .55), (r * .88, h * .85), (r * .95, h * .95), (r * 1.08, h * .93), (r * 1.06, h * .82)], 12), seg, c=c, kind="cloth", cap=False); a = np.arctan2(m.v[:, 0], m.v[:, 2]); m.v[:, [0, 2]] *= (1 + .045 * np.sin(a * 5 + m.v[:, 1] * 9) + .03 * np.sin(a * 9 + 1))[:, None]; m.fl[:] = TWO; m.crease(60)
    f = turned([(r * .92, h * .78), (r * .6, h * .9), (0, h * .97)], seg, c=content, cap=False, gloss=.05); f.c *= 1 + .35 * noise(f.v, 60, 2)[:, None]; f.wobble(.014, 18); q = m + f; return q + badge(icon, r * .85).turn(-8).move(0, h * .22, r * 1.12) if icon is not None else q

# --- Plants -----------------------------------------------------------------------------------
def geranium(c="#d8473f", n=16, r=.11, h=.16):
    q = []
    for k in range(n): a, e = rnd(0, 2 * pi), rnd(.25, 1.); p = (sin(a) * r * e, h * rnd(.35, .95) * (1.15 - e * .5), cos(a) * r * e); l = turned([(0, 0), (.035, .006), (.042, .013)], 8, c=vary("#4d8438", .15, .02), kind="leaf", cap=False); l.fl[:] = TWO | NOCAST; l.v[:, 1] += np.sin(np.arctan2(l.v[:, 0], l.v[:, 2]) * 4) * .003; l.crease(70); q.append(l.size(rnd(.8, 1.3)).turn(degrees_(e) * cos(a), 0, -degrees_(e) * sin(a)).move(*p))
    for k in range(4): a = k * 1.6 + rnd(0, 1); e = rnd(.2, .75) * r; p = np.array([sin(a) * e, h * rnd(1.15, 1.5), cos(a) * e]); q.append(tube([(0, h * .4, 0), p * [.6, .75, .6], p], .003, 4, "#5f8f3f")); q += [orb(.016, 5, 3, vary(c, .16, .02), "leaf", at=tuple(p + np.array([rnd(-.026, .026), rnd(-.01, .022), rnd(-.026, .026)]))) for _ in range(7)]
    return join(q)
def degrees_(e): return 30 * e
def fern(n=14, l=.32, c="#4f8f3c", rise=.9, pairs=7, up=False):
    """up: seen (and lit) from above; otherwise made for hanging baskets."""
    q = []
    for k in range(n):
        a = k * 137.5 + rnd(-12, 12); L = l * rnd(.75, 1.1); t = np.linspace(0, 1, pairs + 1); e = rnd(.55, 1.) * rise; z = t * L * cos(e * .7); y = np.sin(t * pi * .62) * L * e * .75; P = []; m = []
        for i in range(1, pairs + 1):
            w = L * .30 * (1 - t[i] ** 1.6) + .008
            for s in (-1, 1): b = np.array([0, y[i], z[i]]); m.append(np.array([b + [0, 0, -L * .045], b + [s * w, -w * .22, w * .35], b + [0, 0, L * .055]]) if s > 0 else np.array([b + [0, 0, L * .055], b + [s * w, -w * .22, w * .35], b + [0, 0, -L * .045]]))
        v = np.concatenate(m); f = Mesh(v, np.arange(len(v)).reshape(-1, 3), v[:, [2, 0]], c=vary(c, .14, .02), kind="leaf", flags=TWO | NOCAST); f = f.flip() if up else f; f.dim(np.clip(.55 + f.v[:, 2] / L * .7, 0, 1.25)); st = tube(np.stack([0 * t, y, z], 1), [.004, .0015], 3, shade(c, .8), "leaf", cap=False).flag(NOCAST); q.append((f.crease(50) + st).turn(0, a, 0))
    return join(q)
def bush(n=26, r=.14, h=.2, c="#4f8a3a", l=.09, w=.045, up=.5, seg=2, flower=None, kind="leaf"):
    """A round plant of plain leaves."""
    q = []
    for k in range(n):
        a = k * 137.5; e = ((k + .5) / n) ** .6; y = h * (1 - e * .75) * rnd(.7, 1.05); q.append(leaf(l * rnd(.75, 1.2), w * rnd(.8, 1.1), rnd(.3, .9), .3, vary(c, .16, .02), seg=seg, kind=kind).flag(NOCAST).turn(-70 * (1 - e) * up - 8, a, 0).move(sin(radians(a)) * r * e * .5, y, cos(radians(a)) * r * e * .5))
    if flower:
        for k in range(max(4, n // 4)): a = rnd(0, 2 * pi); e = r * rnd(.1, .95); q.append(daisy(rnd(.018, .026), vary(flower, .1, .03)).turn(rnd(5, 45), degrees_(0) + np.degrees(a), 0).move(sin(a) * e, h * rnd(.75, 1.2), cos(a) * e))
    return join(q)
def daisy(r=.022, c="#efe6d2", k=6, mid="#e9b63a"): 
    p = [leaf(r, r * .75, .2, .1, c, seg=1, kind="leafy").flag(NOCAST).turn(-14, i * 360 / k, 0) for i in range(k)]; return join(p) + orb((r * .32, r * .22, r * .32), 6, 3, mid, bottom=95, at=(0, .001, 0))
def ivy(path, n=30, l=.055, c="#5b8f3f", spread=.05, hang=.0, step=.08, stem=True):
    P = curve(path, step); q = [tube(P, .0045, 4, "#5d5a34", "bark", cap=False).flag(NOCAST)] if stem else []; T = np.gradient(P, axis=0)
    for k in range(n): i = min(int(rnd(0, 1) * (len(P) - 1)), len(P) - 1); q.append(leaf(l * rnd(.6, 1.25), l * .8, rnd(.4, 1.1), .25, vary(c, .2, .03), seg=2, point=.55).flag(NOCAST).turn(rnd(10, 60), rnd(0, 360), 0).move(*(P[i] + np.array([rnd(-1, 1), rnd(-.7, .7) - hang, rnd(-1, 1)]) * spread)))
    return join(q)
def bouquet(c="#7d8a4a", l=.24, n=11, head="#a8799c", spread=.35):
    """Herbs hung up to dry, tied at the top, hanging down from y = 0."""
    q = [turned([(.012, -.02), (.017, -.035), (.012, -.05)], 7, c="#c9ad74", kind="rope")]
    for k in range(n):
        a, e = rnd(0, 2 * pi), rnd(0, spread); d = np.array([sin(a) * e, -1, cos(a) * e]); d /= np.linalg.norm(d); L = l * rnd(.7, 1.05); q.append(tube([(0, -.02, 0), d * L * .5, d * L + [0, 0, 0]], .0022, 3, shade(c, .8), "straw", cap=False).flag(NOCAST))
        for j in range(2): t = .45 + .3 * j + rnd(-.05, .05); q.append(leaf(.045, .018, .4, .3, vary(c, .2, .03), seg=1).flag(NOCAST).turn(rnd(30, 80), rnd(0, 360), 0).move(*(d * L * t)))
        q.append(orb((.010, .022, .010), 4, 3, vary(head, .15, .03), "leaf", at=tuple(d * L * 1.03)))
    return join(q)
def twigs(n=9, l=.5, c="#6a4a30", spread=.35):
    return join([tube(curve([(0, 0, 0), (sin(a) * spread * .4 * l, l * .5, cos(a) * spread * .4 * l), (sin(a) * spread * l, l * rnd(.8, 1.05), cos(a) * spread * l)], .12), [.006, .002], 4, c, "bark", cap=False) for a in np.linspace(0, 6.3, n)])
def spruce(path, r=.05, density=70, c="#2f5f3a", step=.09, needles=.055):
    """Fir garland along a line."""
    P = curve(path, step); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = int(L[-1] * density); q = [tube(P, r * .35, 5, shade(c, .55), "leaf", cap=False)]; T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); V = []
    for k in range(n):
        t = rnd(0, L[-1]); p = np.array([np.interp(t, L, P[:, i]) for i in range(3)]); d = np.array([np.interp(t, L, T[:, i]) for i in range(3)]); o = np.array([rnd(-1, 1) for _ in range(3)]); o -= d * (o @ d); o /= np.linalg.norm(o) + 1e-6; dirn = o + d * rnd(.3, .9) * pick([1, 1, -1]); dirn /= np.linalg.norm(dirn); s = np.cross(dirn, o + .3); s /= np.linalg.norm(s) + 1e-6; w = needles * .20; l = needles * rnd(.8, 1.3) + r * .4; a = p + o * r * .15; V.append([a - s * w, a + s * w, a + dirn * l])
    V = np.array(V).reshape(-1, 3); m = Mesh(V, np.arange(len(V)).reshape(-1, 3), V[:, [0, 2]], c=c, kind="leaf", flags=TWO | NOCAST); m.c *= np.repeat(np.array([rnd(.65, 1.35) for _ in range(n)]), 3)[:, None]; m.c[2::3] *= 1.35; q.append(m.crease()); return join(q)

# --- Soft things ------------------------------------------------------------------------------
def cushion(w=.4, h=.13, d=.4, c="#ffffff", pattern=PLAIN, kind="cloth", seg=9, piping=None, puff=1.):
    """A stuffed square, lying down."""
    u = np.linspace(-1, 1, seg + 1); X, Z = np.meshgrid(u, u); e = (np.clip(1 - np.abs(X) ** 2.6, 0, 1) * np.clip(1 - np.abs(Z) ** 2.6, 0, 1)) ** .42; pin = 1 - .07 * (np.abs(X * Z) ** 2) * -1; x = X * w / 2 * (1 - .05 * (1 - np.abs(Z) ** 2)); z = Z * d / 2 * (1 - .05 * (1 - np.abs(X) ** 2)); q = []
    for s in (1, -1): P = np.stack([x, h / 2 + s * e * h / 2 * puff, z], -1); m = sheet(P[::-1] if s > 0 else P, c=c, kind=kind, par=pattern, two=False, deg=75); m.uv = np.stack([m.v[:, 0], m.v[:, 2]], 1) * (1 if s > 0 else 1); q.append(m.tintable())
    m = join(q); m.v[:, 1] += noise(m.v, 7, rnd(0, 40)) * h * .10; m.crease(75); E = np.concatenate([np.stack([u, -np.ones_like(u)], 1), np.stack([np.ones_like(u), u], 1)[1:], np.stack([u[::-1], np.ones_like(u)], 1)[1:], np.stack([-np.ones_like(u), u[::-1]], 1)[1:-1]])
    if piping: E = E[::2]; m = m + tube(np.stack([E[:, 0] * w / 2 * (1 - .05 * (1 - np.abs(E[:, 1]) ** 2)), np.full(len(E), h / 2), E[:, 1] * d / 2 * (1 - .05 * (1 - np.abs(E[:, 0]) ** 2))], 1), .009, 4, piping, "rope", closed=True)
    return m
def pouf(r=.24, h=.16, c="#ffffff", pattern=PLAIN, seg=18, kind="cloth", gores=0, c2=None, button=None):
    """Round stuffed cushion."""
    m = turned(soft([(r * .5, 0), (r * .93, h * .16), (r, h * .5), (r * .93, h * .84), (r * .5, h * .98), (.0, h * .90)], 11), seg, c=c, kind=kind, par=pattern, deg=70).tintable()
    if gores: a = np.arctan2(m.v[:, 0], m.v[:, 2]) * gores / (2 * pi); m.paint((np.floor(a + .001) % 2 == 0) * 1., c2 or CREAM); m.v[:, [0, 2]] *= (1 - .05 * np.abs(np.cos(a * pi)) ** 6)[:, None]; m.crease(70)
    return m + orb((.02, .01, .02), 8, 4, button, "cloth", at=(0, h * .92, 0)) if button else m
def drape(w, h, folds=5, depth=.04, c="#ffffff", pattern=PLAIN, thin=.35, nx=None, ny=5, gather=.0, sway=0., flare=.12):
    """Curtain hanging from y = h down to 0, middle at x = 0."""
    nx = nx or folds * 4; u, v = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1)); ph = u * folds * 2 * pi; a = depth * (.55 + .45 * (1 - v)); k = 1 - gather * np.exp(-((v - .38) / .16) ** 2); X = (u - .5) * w * k * (1 + flare * (1 - v)) + sway * (1 - v) ** 2; Z = np.sin(ph + np.sin(v * 3 + u * 5) * .4) * a * (1.2 - .2 * k); P = np.stack([X, v * h, Z], -1); m = cloth(P, c, pattern, thin); L = w * 1.5; m.uv = np.stack([np.interp(m.v[:, 1], [0, h], [0, h]), np.zeros(len(m.v))], 1); 
    # printed across the stretched cloth
    uu = np.repeat(np.linspace(0, 1, nx + 1)[None], ny + 1, 0).ravel(); vv = np.repeat(np.linspace(0, 1, ny + 1)[:, None], nx + 1, 1).ravel(); near = np.argmin(((m.v[:, None, :] - P.reshape(-1, 3)[None]) ** 2).sum(-1), 1); m.uv = np.stack([uu[near] * L, vv[near] * h], 1); return m
def blanket(P, c="#ffffff", pattern=PATCH, kind="cloth", fringe=None): return sheet(P, c=c, kind=kind, par=pattern)
def tuft(n=40, r=.12, h=.02, l=.09, c="#d9b65a", w=.006):
    """Loose straw."""
    V = []
    for k in range(n): a, e, b = rnd(0, 2 * pi), r * rnd(0, 1) ** .5, rnd(0, 2 * pi); p = np.array([sin(a) * e, rnd(.0, h), cos(a) * e]); d = np.array([sin(b), rnd(-.12, .45), cos(b)]) * l * rnd(.5, 1.) / 2; s = np.array([cos(b), 0, -sin(b)]) * w / 2; V.append([p - d - s, p - d + s, p + d + s]); V.append([p - d - s, p + d + s, p + d - s])
    V = np.array(V).reshape(-1, 3); m = Mesh(V, np.arange(len(V)).reshape(-1, 3), V[:, [0, 2]], c=c, kind="straw", flags=TWO | NOCAST); m.c *= np.repeat(np.array([rnd(.7, 1.3) for _ in range(n)]), 6)[:, None]; m.n = np.tile([[0, 1, 0]], (len(V), 1)).astype(np.float32); return m

# --- Lamps ------------------------------------------------------------------------------------
def pendant(c=GREEN, r=.2, cord=.75, group=0):
    """Enamel lamp on a cord; the bulb is at y = 0."""
    s = turned(soft([(r, -.03), (r * .92, .03), (r * .55, .10), (r * .24, .15), (r * .2, .2)], 9), 20, c=c, kind="plain", gloss=.75, cap=False); i = turned(soft([(r * .98, -.032), (r * .9, .025), (r * .53, .092), (r * .2, .14)], 7), 20, c="#fff3dc", kind="lamp", par=(group + 16) / 255, cap=False).flip(); i.flag(GHOST | NOCAST); rim = tube([(cos(a) * r, -.03, sin(a) * r) for a in np.linspace(0, 2 * pi, 21)[:-1]], .006, 5, BRASS, "metal", closed=True)
    return s + i + rim + turned([(r * .22, .19), (r * .22, .23), (r * .1, .25), (r * .06, .28)], 10, c=BRASS, kind="metal") + tube([(0, .27, 0), (.004, .27 + cord * .5, 0), (0, .27 + cord, 0)], .006, 5, "#3a2a22", "rope") + bulb(.045, group)
def shaded(h=1.45, r=.2, c="#e2b45c", group=0, pole=BRASS, fringe=RED, base=.14):
    """Standing lamp with a cloth shade."""
    y = h - .02; q = [turned([(base, 0), (base, .02), (base * .7, .035), (.02, .06), (.014, .1), (.014, y - .1), (.02, y - .08), (.012, y - .06)], 14, c=pole, kind="metal")]; s = turned(soft([(r, y - .13), (r * .86, y - .04), (r * .62, y + .07), (r * .5, y + .12)], 6), 20, c=c, kind="lamp", par=(group + 16) / 255, cap=False); s.fl[:] = TWO | GHOST | NOCAST; q += [s, bulb(.04, group).move(0, y - .03, 0)]
    a = np.linspace(0, 2 * pi, 41)[:-1]; V = []
    for t in a: p = np.array([sin(t) * r, y - .13, cos(t) * r]); s2 = np.array([cos(t), 0, -sin(t)]) * .012; V.append([p - s2, p + s2, p + [0, -.045, 0]])
    V = np.array(V).reshape(-1, 3); q += [Mesh(V, np.arange(len(V)).reshape(-1, 3), V[:, :2], c=fringe, kind="cloth", flags=TWO | NOCAST).crease(), tube([(sin(t) * r, y - .13, cos(t) * r) for t in a[::2]], .006, 4, fringe, "rope", closed=True)]; return join(q)
def lantern(c=IRON, h=.26, r=.075, group=3):
    q = [turned([(r * 1.1, 0), (r * 1.1, .015), (r * .9, .022)], 6, c=c, kind="metal"), turned([(r * 1.15, h * .72), (r * 1.1, h * .76), (r * .4, h * .93), (r * .2, h * .95), (r * .25, h)], 6, c=c, kind="metal")]
    for k in range(6): a = k * pi / 3; q.append(beam((sin(a) * r, .02, cos(a) * r), (sin(a) * r, h * .73, cos(a) * r), .008, .008, .002, 1, c=c, kind="metal", wonk=0))
    a = np.linspace(-pi / 2, pi / 2, 8); q += [turned([(r * .97, .02), (r * .97, h * .73)], 6, c="#f6dfa8", kind="glass", par=.10, cap=False).flag(GLASS | GHOST | NOCAST), candle(h * .3, r * .3, group=group).move(0, .02, 0), tube(np.stack([np.sin(a) * r * .5, h + np.cos(a) * r * .7, 0 * a], 1), .004, 4, c, "metal")]; return join(q)
def fairy(path, group0=24, colours=5, every=.24, r=.017, wire="#2f3a2c", drop=.03):
    """A string of little lamps. Glow groups group0 ... take turns along the line. Returns mesh, positions."""
    P = curve(path, .1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); q = [tube(P[::2] if len(P) > 24 else P, .004, 3, wire, cap=False).flag(NOCAST)]; at = []; n = max(1, int(L[-1] / every))
    for k in range(n): t = (k + .5) * L[-1] / n; p = np.array([np.interp(t, L, P[:, i]) for i in range(3)]) - [0, drop, 0]; sd = (k * .618) % 1; b = turned([(0, -r * 1.5), (r * .9, -r * .5), (r * .5, r * 1.1), (r * .4, r * 1.7)], 5, c="#ffffff", kind="glow", par=(group0 + k % colours) / 255, cap=False).flag(GHOST | NOCAST); b.uv[:] = [sd, 0]; q.append(b.move(*p)); at.append((*p, group0 + k % colours, sd))
    return join(q), at
def bunting(a, b, sag=.22, n=None, colours=(RED, CREAM, BLUE, MUSTARD, GREEN), size=.13):
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); n = n or int(L / (size * 1.25)); t = np.linspace(0, 1, 2 * n + 1); P = a + (b - a) * t[:, None]; P[:, 1] -= sag * 4 * t * (1 - t); q = [tube(P, .003, 3, "#e8dcc0", "rope", cap=False).flag(NOCAST)]; d = (b - a) / L
    for k in range(n): p = P[2 * k + 1]; s = d * size * .5; o = np.cross(d, [0, 1, 0]) * rnd(-.03, .05); q.append(sheet([[p + [0, -size * 1.1, 0] + o, p + [0, -size * 1.1, 0] + o], [p - s * .55 + [0, -size * .5, 0] + o * .3, p + s * .55 + [0, -size * .5, 0] + o * .3], [p - s, p + s]], c=colours[k % len(colours)], kind="cloth", par=pick([PLAIN, PLAIN, DOTS, STRIPE, FLOWERS]), gloss=.4).flag(NOCAST))
    return join(q)

# --- Toys -------------------------------------------------------------------------------------
def ball(r=.09, a=RED, b=CREAM, k=6): m = orb(r, 18, 10, a, gloss=.35, at=(0, r, 0)); t = np.arctan2(m.v[:, 0], m.v[:, 2]) * k / (2 * pi); c = m.f; f = np.floor(np.arctan2(m.v[c].mean(1)[:, 0], m.v[c].mean(1)[:, 2]) * k / (2 * pi)); m2 = m.copy(); m2.f = m.f[f % 2 == 0]; m2.fl = m.fl[f % 2 == 0]; m2.color(b); m.f = m.f[f % 2 != 0]; m.fl = m.fl[f % 2 != 0]; return m + m2
def block(s=.07, c=RED, icon=3): m = box(s, s, s, .006, c=c, kind="paint", par=.8, gloss=.2, base=True); w = s * .72; return m + badge(icon, w).move(0, s * .14, s / 2 + .0006) + badge((icon + 7) % 24, w).turn(0, 90).move(s / 2 + .0006, s * .14, 0) + badge((icon + 11) % 24, w).turn(-90).move(0, s + .0006, s * .36)
def plush(kind="bear", c="#b98050", tris=520):
    """A small soft animal, sitting."""
    def f(p):
        d = hx(shade(c, 1.22)); p.add(S.ball((0, .075, 0), [.062, .07, .055]), "a", .015); p.add(S.ball((0, .172, .005), [.058, .052, .05]), "a", .012); p.add(S.ball((0, .158, .045), [.024, .019, .018]), "a", .008, color="#e2c79c")
        for s in (-1, 1):
            p.add(S.limb((s * .035, .025, .02), (s * .05, .022, .075), .024, .026), "a", .012); p.add(S.limb((s * .05, .115, .01), (s * .075, .065, .045), .018, .02), "a", .012)
            if kind == "bear": p.add(S.ball((s * .045, .215, 0), [.021, .021, .012]), "a", .006, color=d)
            elif kind == "rabbit": p.add(S.limb((s * .02, .21, -.002), (s * .035, .30, -.012), .013, .016), "a", .008, color=d)
            elif kind == "cat": p.add(S.cone(.205, .245, .019, .003, c=(s * .036, 0)), "a", .006, color=d)
    m = carved(f, tris, 44, kind="cloth", c=c); e = [orb((.0075, .009, .005), 6, 4, "#231d26", gloss=.8, at=(s * .021, .182, .052)) for s in (-1, 1)]; return m + join(e) + orb((.008, .006, .005), 6, 4, "#5a2f26", gloss=.4, at=(0, .168, .063))
def duck(c="#f0bd2a"): return orb((.05, .033, .038), 11, 7, c, gloss=.5, at=(0, .032, 0)).size(1) + orb(.026, 10, 7, c, gloss=.5, at=(.035, .078, 0)) + orb((.016, .006, .012), 7, 4, "#e0762a", gloss=.5, at=(.064, .074, 0)) + orb((.02, .02, .012), 6, 4, c, gloss=.5, at=(-.05, .05, 0)) + join([orb(.004, 5, 3, "#231d26", gloss=.9, at=(.05, .086, s * .017)) for s in (-1, 1)])
def boat(c=BLUE): h = [(-.13, 0), (.11, 0), (.17, .07), (-.16, .07)]; return cutout(h, .075, .02, c=c, kind="paint", par=.8, gloss=.25).crease(40) + beam((.01, .06, 0), (.01, .33, 0), .01, .01, .003, 2, c=HONEY, wonk=0) + sheet([[(.02, .09, 0), (.13, .09, .02)], [(.02, .2, 0), (.07, .2, .015)], [(.02, .31, 0), (.022, .31, 0)]], c=CREAM, kind="cloth", gloss=.4) + sheet([[(-.1, .09, .015), (0, .09, 0)], [(-.045, .19, .01), (0, .19, 0)], [(-.002, .28, 0), (0, .28, 0)]], c=RED, kind="cloth", par=STRIPE, gloss=.4)
def top(c=RED, c2=MUSTARD): m = turned([(.002, 0), (.02, .03), (.06, .06), (.062, .075), (.025, .1), (.008, .105), (.007, .15), (.011, .155), (.009, .165)], 14, c=c, kind="paint", par=.4, gloss=.45); return m.paint(lambda v: ((v[:, 1] > .058) & (v[:, 1] < .078)) * 1., c2)
def train():
    q = [box(.11, .05, .06, .006, c=RED, kind="paint", par=.8, gloss=.25, at=(0, .025, 0), base=True), turned([(.024, 0), (.024, .075)], 10, c=TEAL, kind="paint", par=.8, gloss=.25).turn(0, 0, 90).move(.058, .1, 0), box(.045, .07, .06, .005, c=MUSTARD, kind="paint", par=.8, gloss=.25, at=(-.03, .07, 0), base=True), box(.06, .01, .072, .004, c=RED, kind="paint", at=(-.03, .14, 0), base=True), turned([(.007, 0), (.008, .03), (.014, .045)], 8, c=IRON).move(.04, .12, 0)]
    return join(q + [turned([(.019, -.006), (.019, .006)], 10, c="#3b3a42", kind="paint").turn(90).move(x, .02, s * .034) for x in (-.035, .035) for s in (-1, 1)])
def kite(c=RED): P = [[(-.0, 0, 0), (.0, 0, 0)], [(-.16, .28, .01), (.16, .28, .01)], [(0, .46, 0), (0, .46, 0)]]; return sheet(P, c=c, kind="cloth", par=PATCH, gloss=.4) + beam((0, 0, -.004), (0, .46, -.004), .008, .006, .002, 1, c=HONEY, wonk=0) + tube(curve([(0, 0, 0), (.05, -.12, .02), (-.03, -.25, .03), (.04, -.36, .02)], .06), .003, 3, CREAM, "rope")
