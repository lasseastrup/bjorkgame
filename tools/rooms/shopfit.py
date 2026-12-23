"""Furniture of the pet shop. Same rules as things.py: around the origin, on the floor, facing +z."""
from things import *

def stove():
    """Round tiled stove, fire door towards +z."""
    n = 16; r = .40; q = [turned([(.46, 0), (.48, .03), (.45, .07), (.45, .20), (.43, .22)], 28, c=IRON, kind="metal", gloss=.4)]
    def drum(y0, y1, rows, r=r): m = turned([(r, y) for y in np.linspace(y0, y1, rows + 1)], n * 2, c="#e9e2cc", kind="tile", par=1, gloss=.85, cap=False); th = m.uv[:, 1] - m.uv[:, 1].min(); m.uv = np.stack([th / (2 * pi * r) * n, (m.v[:, 1] - y0) / (y1 - y0) * rows], 1).astype(np.float32); return m
    band = lambda y, R=r, h=.07, c="#2c5a86": turned(soft([(R, y), (R + .035, y + h * .25), (R + .045, y + h * .5), (R + .03, y + h * .8), (R, y + h)], 7), 28, c=c, kind="plain", gloss=.85, cap=False)
    q += [drum(.22, .90, 4), band(.90), drum(.97, 1.82, 5), band(1.82, h=.09), turned(soft([(.42, 1.90), (.36, 1.96), (.33, 2.05), (.22, 2.13), (.08, 2.16)], 10), 28, c="#e4dcc4", gloss=.85), turned(soft([(.05, 2.15), (.03, 2.18), (.055, 2.23), (.03, 2.29), (0, 2.31)], 9), 12, c=BRASS, kind="metal")]
    # Fire door: glowing panes behind a brass lattice
    arc = lambda R, y0, y1, a, c, kind="metal", **o: turned([(R, y0), (R, y1)], 10, c=c, kind=kind, cap=False, arc=a * 2, start=-a, **o)
    q += [arc(r + .012, .30, .76, 25, IRON), arc(r + .024, .36, .70, 19, "#ffffff", "glow", par=1 / 255).flag(GHOST | NOCAST)]
    rib = lambda a, y0, y1: beam((sin(radians(a)) * (r + .03), y0, cos(radians(a)) * (r + .03)), (sin(radians(a)) * (r + .03), y1, cos(radians(a)) * (r + .03)), .022, .02, .004, 1, c=BRASS, kind="metal", wonk=0, up=(cos(radians(a)), 0, -sin(radians(a))))
    q += [rib(a, .33, .73) for a in (-21, -7, 7, 21)]; ring = lambda y, a=21: tube([(sin(t) * (r + .032), y, cos(t) * (r + .032)) for t in np.radians(np.linspace(-a, a, 9))], .011, 6, BRASS, "metal"); q += [ring(.34), ring(.53), ring(.72), orb(.02, 8, 6, BRASS, "metal", at=(sin(radians(27)) * .44, .53, cos(radians(27)) * .44))]
    # Warming cupboard with a brass door and a heart
    q += [arc(r + .012, 1.16, 1.56, 22, BRASS), *[ring(y, 22) for y in (1.16, 1.56)], *[rib(a, 1.16, 1.56) for a in (-22, 22)], cutout(heart(.07), .02, .004, c="#8c2f28", kind="plain", gloss=.6).move(0, 1.36, r + .02)]
    q += [tube([(0, 2.05, -.2), (0, 2.45, -.24), (0, 3.1, -.24)], .075, 12, IRON, "metal"), turned([(.08, 0), (.095, .02), (.095, .05), (.08, .07)], 12, c=IRON, kind="metal").move(0, 2.5, -.24)]
    return join(q)
def log(l=.42, r=.045): m = tube([(-l / 2, 0, 0), (0, .006, .004), (l / 2, 0, 0)], r, 8, "#7a5a3e", "bark", cap=False); return m + join([turned([(r * .97, 0), (r * .5, .004), (0, .005)], 8, c="#d2a56c", cap=False).turn(0, 0, -90 * s).move(s * l / 2, 0, 0) for s in (-1, 1)])
def dogbed(rx=.5, rz=.41):
    m = basket(rx, .2, 0, "#a87a45", 28, rz / rx); m.v[:, 1] *= 1 - .45 * smooth(.35, .95, m.v[:, 2] / rz) * (m.v[:, 1] > .06); m.crease(40); c = pouf(rx * .86, .15, "#b0453a", PATCH, 24).size(1, 1, rz / rx).move(0, .05, 0); c.v[:, 1] -= .05 * np.exp(-(c.v[:, 0] ** 2 + c.v[:, 2] ** 2) / .05) * (c.v[:, 1] > .1); return m + c.crease(70)
def bone(l=.16, c="#eadfc8"): return tube([(-l / 2, .02, 0), (0, .018, 0), (l / 2, .02, 0)], .012, 7, c) + join([orb(.018, 7, 5, c, at=(sx * l / 2, .02, sz * .013)) for sx in (-1, 1) for sz in (-1, 1)])
def scallop(w, h, n=5, up=.35, c=RED, t=.03, **o):
    """Curly board for the top of a cupboard; bottom edge at y = 0."""
    x = np.linspace(-1, 1, 61); y = h * (1 - np.abs(x) ** 1.6 * .62) * (1 - up * .5 + up * .5 * np.abs(np.cos(x * pi * n / 2)) ** .7); p = [(-w / 2, 0)] + [(a * w / 2, b) for a, b in zip(x, y)] + [(w / 2, 0)]; return cutout(p, t, .006, c=c, kind="paint", par=.8, gloss=.25, **o)
def cabinet(w=1.12, h=1.12, d=.17, cols=4, rows=3):
    """Little rooms for treasures. Returns mesh and the floor of every niche."""
    q = [box(w, h, .02, .003, (6, 6, 1), c="#4f9a92", kind="paint", par=.2, at=(0, 0, .01), base=True)]; o = dict(c="#9f3a2c", kind="paint", par=.9, gloss=.3, wonk=0); t = .032; at = []
    for i in range(cols + 1): x = -w / 2 + w * i / cols; q.append(beam((x, 0, d / 2), (x, h, d / 2), t if i in (0, cols) else .018, d, .005, 2, up=(0, 0, 1), **o))
    for j in range(rows + 1): y = h * j / rows; q.append(beam((-w / 2, y, d / 2), (w / 2, y, d / 2), d, t if j in (0, rows) else .02, .005, 3, **o)); q.append(box(w, .008, .006, .002, c="#d8ab45", kind="metal", at=(0, y, d + .001)))
    for j in range(rows):
        for i in range(cols):
            x, y = -w / 2 + w * (i + .5) / cols, h * (rows - 1 - j) / rows; at.append((x, y + .014, d * .5)); q.append(sheet([[(x + sin(a) * w / cols * .44, y + h / rows * .60 + cos(a) * h / rows * .36, .022 + (.006 if k else 0)) for a in np.linspace(-pi / 2, pi / 2, 9)] for k in (0, 1)][::-1], c="#d8ab45", kind="metal", two=True).flag(NOCAST))
    q += [scallop(w + .06, .24, 5).move(0, h + .012, d * .6), cutout(heart(.052), .02, .004, c="#e7c463", kind="metal").move(0, h + .12, d * .6 + .02)]; q += [turned(soft([(.022, 0), (.014, .02), (.028, .05), (.012, .08), (0, .095)], 8), 9, c="#d8ab45", kind="metal").move(s * (w / 2 - .01), h + .02, d * .5) for s in (-1, 1)]
    return join(q), at
def treasures():
    """Twelve small wonders, about 14 cm tall."""
    G = "#e2b13c"; T = []
    T.append(muffin().size(1.45).kind("metal").color(G))
    T.append(orb((.038, .05, .038), 12, 8, "#c98b2e", "metal", at=(0, .045, 0)) + orb((.044, .028, .044), 12, 5, "#7a5a2c", "wicker", at=(0, .068, 0), bottom=95) + tube([(0, .09, 0), (.006, .12, 0)], .005, 5, "#6d4a2a") + leaf(.07, .035, .6, .3, "#6d9a3c").turn(-30, 60).move(0, .1, 0)) # acorn
    s = join([leaf(.05, .022, .1, .1, "#f0b92e", "#f7d86a", 1, "leafy").turn(-90, 0, 0).move(0, .0, 0).turn(0, 0, a).move(0, .082, .0) for a in np.arange(0, 360, 30)]); T.append(s + orb((.024, .024, .012), 10, 6, "#7a4320", at=(0, .082, .006)) + tube([(0, .08, -.004), (0, 0, 0)], .005, 5, "#5f8f3f")) # sunflower
    def shell(sg): u, v = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(0, 1, 5)); a = u * 1.15; r = v * .062 * (1 - .12 * u ** 2); w = .012 * np.sin(v * pi) + .004 * np.cos(u * 7 * pi) * v; return sheet(np.stack([np.sin(a) * r, np.cos(a) * r, sg * w], -1), c="#efb7a4", gloss=.6).paint(lambda p: smooth(.0, .06, p[:, 1]) * .7, "#f6e2d2")
    T.append(shell(1).turn(62).move(0, .006, -.02) + shell(-1).turn(8).move(0, .004, -.022) + orb(.015, 10, 7, "#f4efe6", gloss=.95, at=(0, .026, .008))) # pearl
    T.append(tube(curve([(-.05, .05, 0), (.03, .05, 0), (.05, .075, 0), (.02, .095, 0), (-.02, .08, .01), (0, .05, .014), (.05, .045, 0)], .02), [.006, .007, .009], 7, G, "metal") + turned(soft([(.008, 0), (.012, .02), (.034, .045)], 7), 14, c=G, kind="metal", cap=False).turn(0, 0, -90).move(.045, .045, 0).flag(TWO)) # horn
    T.append(join([box(.008, .11, .008, .002, c="#bfe3f2", kind="crystal", gloss=.9, at=(0, 0, 0)).turn(0, 0, a) + join([box(.006, .035, .006, .001, c="#bfe3f2", kind="crystal", gloss=.9).turn(0, 0, b).move(.014 * (1 if b > 0 else -1), .036, 0).turn(0, 0, a + c) for b in (-50, 50) for c in (0, 180)]) for a in (0, 60, 120)]).move(0, .066, 0)) # snow star
    m = turned([(0, .0), (.02, .0), (.03, .03), (.018, .1), (0, .125)], 6, c="#8a63d6", kind="crystal", gloss=.95, deg=10); T.append(m.move(0, 0, 0) + m.copy().size(.6).turn(0, 30, 24).move(-.02, 0, .01) + m.copy().size(.5).turn(20, 0, -28).move(.024, 0, .008)) # moon stone
    T.append(turned([(.052, 0), (.054, .008), (.032, .012), (.034, .03), (.03, .052), (.016, .064), (0, .066)], 18, c="#33313b", kind="cloth") + turned([(.0345, .012), (.0345, .024)], 18, c="#7a2f36", kind="cloth", cap=False)) # bowler
    f = leaf(.15, .042, .55, .2, "#d6493a", "#f0b52e", 6, "leafy"); T.append(f.turn(-90, 20, 0).move(0, 0, .02) + turned([(.026, 0), (.024, .018), (.01, .024)], 10, c="#6d4527")) # feather
    T.append(tube([(.022 * cos(a), .1 + .022 * sin(a), 0) for a in np.linspace(0, 2 * pi, 13)[:-1]], .006, 6, G, "metal", closed=True) + tube([(0, .078, 0), (0, .008, 0)], .006, 6, G, "metal") + box(.026, .008, .008, .002, c=G, kind="metal", at=(.014, .014, 0)) + box(.02, .008, .008, .002, c=G, kind="metal", at=(.012, .032, 0))) # key
    T.append(cutout(star(.062), .026, .01, c="#f0bd34", kind="metal").move(0, .058, 0)) # star
    a = np.linspace(0, 2 * pi, 31); T.append(sheet(np.stack([np.stack([np.sin(a) * .045, 0 * a, np.cos(a) * .045], 1), np.stack([np.sin(a) * .047, .03 + 0 * a, np.cos(a) * .047], 1), np.stack([np.sin(a) * .054, .05 + .03 * np.abs(((a / (2 * pi) * 6) % 1) * 2 - 1), np.cos(a) * .054], 1)]), c=G, kind="metal") + join([orb(.009, 7, 5, pick([RED, "#3f86b8", "#4f9a4a"]), "crystal", .9, at=(sin(b) * .056, .086, cos(b) * .056)) for b in np.arange(6) * pi / 3]) + tube([(sin(b) * .046, .006, cos(b) * .046) for b in a[:-1:2]], .006, 5, G, "metal", closed=True)) # crown
    return T

def shelf_unit(w, levels, d=.27, y1=2.42, c="#2f6266", back="#24494f"):
    q = [box(w, y1, .02, .003, (4, 6, 1), c=back, kind="paint", par=.1, at=(0, 0, .01), base=True)]; o = dict(c=c, kind="paint", par=.9, gloss=.25, wonk=.003)
    for x in (-w / 2, 0, w / 2): q.append(beam((x, 0, d / 2), (x, y1, d / 2), .036, d, .006, 5, up=(0, 0, 1), **o))
    for y in levels: q.append(beam((-w / 2, y - .016, d / 2 + .01), (w / 2, y - .016, d / 2 + .01), d + .02, .03, .006, 7, c=HONEY, gloss=.35, wonk=.004))
    return join(q + [beam((-w / 2 - .03, y1 + .015, d / 2 + .01), (w / 2 + .03, y1 + .015, d / 2 + .01), d + .06, .04, .01, 5, **o), scallop(w + .02, .17, 9, .5, c=c).move(0, y1 + .03, d)])
def drawers(w=.80, d=.36, y0=.5, cols=4, rows=6, s=None, at=(0, 0, 0)):
    """The cupboard with 24 small drawers, each on a joint of its own."""
    cw, rh = (w - .05) / cols, .235; H = y0 + rows * rh; c = "#8a4f2c"; o = dict(c=c, kind="wood", gloss=.35, wonk=.0); q = [box(w, H, .02, .003, c="#3a2417", kind="wood", at=(0, 0, .01), base=True), box(w, y0 - .02, d - .02, .006, (2, 2, 1), c=c, at=(0, 0, d / 2 - .01), base=True, gloss=.35)]
    for i in range(cols + 1): x = -w / 2 + .025 + cw * i; q.append(beam((x, y0 - .02, d / 2), (x, H, d / 2), .03 if i in (0, cols) else .014, d, .004, 4, up=(0, 0, 1), **o))
    for j in range(rows + 1): y = y0 + rh * j - .01; q.append(beam((-w / 2, y, d / 2), (w / 2, y, d / 2), d, .03 if j in (0, rows) else .016, .004, 3, **o))
    q += [beam((-w / 2 - .02, H + .02, d / 2), (w / 2 + .02, H + .02, d / 2), d + .05, .05, .012, 3, **o), scallop(w * .9, .15, 5, .4, c=c).move(0, H + .04, d - .03)]
    body = join(q); D = []
    for k in range(cols * rows):
        i, j = k % cols, rows - 1 - k // cols; x, y = -w / 2 + .025 + cw * (i + .5), y0 + rh * j; fw, fh = cw - .018, rh - .02; col = vary("#c08a4c", .10, .02); dz = d - .03
        m = [box(fw, fh, .02, .005, c=col, at=(0, .001, dz + .015), base=True, gloss=.3), badge(k, fw * .62).move(0, fh * .33, dz + .0262), turned([(.006, 0), (.013, .018), (.010, .027)], 6, c=BRASS, kind="metal").turn(90).move(0, fh * .16, dz + .025), box(fw - .01, .006, dz - .05, 0, c="#d2a56c", at=(0, .006, dz / 2 + .02), base=True), box(.006, fh * .6, dz - .05, 0, c="#d2a56c", at=(-fw / 2 + .008, .006, dz / 2 + .02), base=True), box(.006, fh * .6, dz - .05, 0, c="#d2a56c", at=(fw / 2 - .008, .006, dz / 2 + .02), base=True), box(fw - .01, fh * .6, .006, 0, c="#d2a56c", at=(0, .006, .05), base=True)]
        D.append((join(m).move(x, y, 0), (x, y, d)))
    return body, D
def counter(w=2.45, h=.92, d=.56):
    c, tr = "#2f6b62", "#dcb04a"; q = [box(w, h - .06, d, .012, (6, 3, 2), c=c, kind="paint", par=.7, gloss=.3, base=True), box(w + .04, .09, d + .04, .012, (6, 1, 1), c="#234c48", kind="paint", par=.8, base=True), box(w + .14, .055, d + .16, .016, (8, 1, 2), c="#a9713c", gloss=.6, at=(0, h - .055, 0), base=True), box(w + .05, .03, d + .05, .01, (6, 1, 1), c=tr, kind="paint", par=.5, gloss=.4, at=(0, h - .09, 0), base=True)]
    n = 5; pw = w / n
    for i in range(n): x = -w / 2 + pw * (i + .5); q.append(framed("rose" if i % 2 == 0 else "tulip", pw - .15, h - .30, "#c9973f", .028).move(x, .135, d / 2 + .004))
    for i in range(1, n): x = -w / 2 + pw * i; q.append(turned(soft([(.018, .1), (.024, .13), (.015, .2), (.021, h * .5), (.015, h - .26), (.024, h - .16), (.018, h - .11)], 14), 9, c=tr, kind="paint", par=.5, gloss=.4).move(x, 0, d / 2 + .004))
    return join(q)
def register():
    """An old cash register, all brass and curls."""
    B, B2 = "#b98a36", "#8c6426"; q = [box(.42, .10, .36, .012, c="#6d4527", gloss=.5, base=True), box(.36, .055, .01, .004, c=B, kind="metal", at=(0, .022, .182), base=True), orb(.014, 8, 6, "#eadfc8", gloss=.7, at=(0, .05, .195))]
    side = [(-.15, 0), (.16, 0), (.16, .05), (.08, .16), (.0, .20), (-.03, .30), (-.15, .30)]; q.append(cutout(side, .38, .012, c=B, kind="metal").turn(0, -90).move(0, .10, 0)); q.append(cutout([(x * .92, y * .9 + .012) for x, y in side], .40, .006, c=B2, kind="metal").turn(0, -90).move(0, .10, 0))
    for r in range(3):
        for i in range(6): z, y = .135 - r * .032, .185 + r * .038; q.append(turned([(.004, 0), (.004, .016), (.012, .018), (.012, .024), (0, .025)], 8, c=pick(["#efe6d2", "#efe6d2", RED, "#2f5f86"]), gloss=.7).turn(35).move(-.125 + i * .05, y, z))
    q += [cutout([(-.17, 0), (.17, 0), (.17, .07), (.12, .10), (.06, .115), (0, .15), (-.06, .115), (-.12, .10), (-.17, .07)], .05, .008, c=B, kind="metal").move(0, .40, -.09), badge(3, .062).move(-.075, .42, -.064), badge(4, .062).move(0, .42, -.064), badge(13, .062).move(.075, .42, -.064)]
    q += [tube([(.19, .24, -.02), (.235, .24, -.02), (.24, .30, .02), (.24, .36, .05)], .009, 7, B2, "metal"), turned([(.014, 0), (.018, .03), (.012, .06), (0, .065)], 9, c="#5d2f1f", gloss=.6).turn(0, 0, 0).move(.24, .35, .05)]; return join(q)
def scales():
    q = [turned(soft([(.10, 0), (.10, .015), (.05, .035), (.018, .07), (.012, .3), (.02, .33), (0, .36)], 14), 14, c=BRASS, kind="metal"), tube(curve([(-.17, .30, 0), (-.08, .33, 0), (0, .325, 0), (.08, .33, 0), (.17, .30, 0)], .05), .007, 6, BRASS, "metal")]
    for s in (-1, 1): q += [turned([(.0, .10), (.045, .10), (.07, .118), (.072, .12), (.045, .106), (0, .104)], 14, c=BRASS, kind="metal", cap=False).move(s * .17, 0, 0).flag(TWO)] + [tube([(s * .17, .30, 0), (s * .17 + sin(a) * .068, .12, cos(a) * .068)], .0016, 3, BRASS, "metal", cap=False) for a in (0, 2.1, 4.2)]
    return join(q)
def cakestand(r=.15, h=.14):
    q = [turned(soft([(r * .55, 0), (r * .5, .012), (r * .14, .03), (r * .12, h * .8), (r * .4, h * .93)], 9), 16, c="#e9dcc4", gloss=.8), turned([(r * .4, h * .92), (r, h * .97), (r * 1.02, h * 1.05), (r * .98, h * 1.05), (0, h)], 20, c="#e9dcc4", gloss=.8, cap=False)]; return join(q)
def fishbowl(): return turned(soft([(.06, 0), (.13, .04), (.15, .11), (.125, .18), (.095, .205), (.10, .215)], 11), 18, c="#cfeaf0", kind="glass", par=.10, cap=False).flag(GLASS | GHOST | NOCAST) + turned([(.144, .13), (0, .131)], 18, c="#7fc4d2", kind="glass", par=.35, cap=False).flag(GLASS | GHOST | NOCAST) + turned([(.05, .008), (.11, .03), (.06, .045), (0, .04)], 12, c="#d9b98a", kind="sand", cap=False).mottle(.4, 60) + join([leaf(.10, .012, .3, .1, "#4d8a4a", seg=3).turn(-80, a * 70).move(sin(a) * .05, .04, cos(a) * .04) for a in range(5)])
def fish(c="#ef7a28"): return orb((.026, .018, .011), 9, 6, c, gloss=.5) + sheet([[(-.022, 0, 0), (-.022, .001, 0)], [(-.048, -.016, .003), (-.048, .018, -.003)]], c="#f6a54a", kind="leafy") + join([orb(.0032, 5, 3, "#201a20", gloss=.9, at=(.017, .005, s * .008)) for s in (-1, 1)])
def deskbell(): return turned([(.05, 0), (.05, .008), (.035, .012)], 16, c="#4a2f1f", gloss=.6) + turned(soft([(.044, .014), (.043, .03), (.03, .045), (0, .05)], 7), 18, c=BRASS, kind="metal", cap=False) + turned([(.004, .05), (.004, .058), (.009, .06), (.007, .066), (0, .067)], 8, c=BRASS, kind="metal")
def lollies(n=9):
    q = [crock(.06, .12, "#8fbcc4", CREAM).size(1)]; q[0].f = q[0].f; q = [turned(soft([(.045, 0), (.06, .03), (.055, .10), (.062, .12), (.055, .12), (.05, .10)], 8), 14, c="#e9dcc4", gloss=.7)]
    for k in range(n): a = k * 2.4; e = rnd(.1, .5); d = np.array([sin(a) * e, 1, cos(a) * e]); d /= np.linalg.norm(d); p = d * rnd(.18, .25) + [0, .02, 0]; q += [tube([(0, .06, 0), p], .0025, 4, "#efe6d2", cap=False), turned([(.0, -.006), (.022, -.005), (.026, 0), (.022, .005), (0, .006)], 14, c=pick([RED, "#e8a02c", "#5f9a43", "#c9569a", "#3f86b8"]), gloss=.8, cap=False).turn(90, rnd(-40, 40), 0).move(*p)]
    return join(q)
def parcel(w=.26, h=.14, d=.18, c="#b98e58", ribbon=RED):
    q = [box(w, h, d, .006, c=c, kind="paper", base=True).tintable(), box(w * 1.01, h * 1.02, .018, .002, c=ribbon, kind="cloth", base=True), box(.018, h * 1.02, d * 1.01, .002, c=ribbon, kind="cloth", base=True)]
    for s in (-1, 1): q.append(tube(curve([(0, h, 0), (s * .04, h + .035, .01), (s * .065, h + .02, 0), (s * .035, h + .002, 0)], .02, True), .006, 5, ribbon, "cloth", flat=(1, 1), closed=True, cap=False))
    return join(q)

def perch():
    """The parrot's stand: a turned pole, a bar with rope, two cups, a mirror and bells."""
    q = [turned(soft([(.26, 0), (.26, .025), (.18, .05), (.05, .075)], 9), 20, c=DARK, gloss=.4), turned(soft([(.03, .07), (.045, .16), (.022, .26), (.02, .6), (.036, .68), (.02, .76), (.018, 1.12), (.03, 1.16)], 18), 12, c="#8a5a30", gloss=.4), tube([(-.30, 1.17, 0), (-.1, 1.175, 0), (.1, 1.17, 0), (.30, 1.175, 0)], .02, 8, "#a87f50", "bark")]
    for s, c in ((-1, "#d9a637"), (1, "#5fa0b0")): q += [turned([(.03, -.02), (.05, .03), (.053, .05), (.045, .05), (.04, .02), (0, .015)], 12, c=BRASS, kind="metal").move(s * .30, 1.2, 0), turned([(.045, .04), (0, .05)], 10, c=c, gloss=.5 if s > 0 else 0, cap=False).move(s * .30, 1.2, 0)]
    q += [tube(curve([(-.16, 1.15, 0), (-.17, 1.02, .01), (-.15, .92, 0)], .06), .005, 5, "#d8c08a", "rope")] + [orb(.022, 8, 6, c, gloss=.4, at=(-.155, 1.05 - k * .05, .004)) for k, c in enumerate((RED, MUSTARD, "#3f86b8"))] + [orb(.02, 8, 6, BRASS, "metal", at=(-.15, .90, 0))]
    for k in range(5): q.append(tube([(.06 + k * .014, 1.16, 0), (.06 + k * .014 + .004, 1.16, .0)], .026, 8, "#d8c08a", "rope", flat=(1, 1)))
    return join(q)
def barrel(r=.27, h=.62, c="#96683a", seg=22):
    m = turned(soft([(r * .84, 0), (r * .97, h * .25), (r, h * .5), (r * .97, h * .75), (r * .86, h), (r * .80, h), (r * .80, h * .86)], 13), seg, c=c, kind="wood", gloss=.15, cap=False); m.uv[:, 1] *= 1.; a = np.arctan2(m.v[:, 0], m.v[:, 2]); m.dim(1 - .25 * (np.abs(((a / (2 * pi) * seg / 2) % 1) - .5) > .42)); q = [m]
    for y in (.10, .26, .74, .90): R = r * (.86 + .14 * (1 - abs(y - .5) * 2 * .95)) ; q.append(turned([(np.interp(y, [0, .25, .5, .75, 1], [r * .84, r * .97, r, r * .97, r * .86]) + .004, h * y - .018), (np.interp(y, [0, .25, .5, .75, 1], [r * .84, r * .97, r, r * .97, r * .86]) + .006, h * y), (np.interp(y, [0, .25, .5, .75, 1], [r * .84, r * .97, r, r * .97, r * .86]) + .004, h * y + .018)], seg, c=IRON, kind="metal", cap=False))
    return join(q)
def carrot(l=.17): m = turned(soft([(.0, 0), (.012, l * .3), (.02, l * .75), (.021, l * .93), (.008, l)], 8), 8, c="#e8772a", gloss=.15); m.dim(1 + .12 * np.sin(m.v[:, 1] * 180)); return m + join([leaf(.10, .035, .5, .3, vary("#5f9a3c", .15), seg=2).flag(NOCAST).turn(-62 + rnd(-12, 12), k * 90 + rnd(-20, 20), 0).move(0, l, 0) for k in range(4)])
def scoop(): return turned([(.0, 0), (.032, .004), (.045, .03), (.047, .075), (.044, .075), (.04, .03), (0, .012)], 12, c=TIN, kind="metal", arc=360).turn(75).move(0, .05, 0) + tube([(0, .05, -.01), (0, .06, -.11)], .008, 6, HONEY, "wood")

def table(w, d, h, top="#a8743f", leg=.05, t=.035, apron=.08):
    q = [box(w, t, d, .01, (4, 1, 3), c=top, gloss=.4, at=(0, h - t, 0), base=True), box(w - .1, apron, .02, .004, c=shade(top, .8), at=(0, h - t - apron, d / 2 - .06), base=True), box(w - .1, apron, .02, .004, c=shade(top, .8), at=(0, h - t - apron, -d / 2 + .06), base=True), box(.02, apron, d - .1, .004, c=shade(top, .8), at=(w / 2 - .06, h - t - apron, 0), base=True), box(.02, apron, d - .1, .004, c=shade(top, .8), at=(-w / 2 + .06, h - t - apron, 0), base=True)]
    return join(q + [turned(soft([(leg * .35, 0), (leg * .5, h * .12), (leg * .36, h * .3), (leg * .55, h * .6), (leg * .5, h - t)], 9), 9, c=shade(top, .9), gloss=.35).move(sx * (w / 2 - .06), 0, sz * (d / 2 - .06)) for sx in (-1, 1) for sz in (-1, 1)])
def castle():
    """Home of two guinea pigs; stands in its own tray. 1.2 x .85."""
    C, Rf = "#d9cba8", "#b5432f"; q = [box(1.24, .03, .88, .008, (3, 1, 2), c="#9a6b3a", base=True)]
    for a, b in (((-.62, .06, .44), (.62, .06, .44)), ((-.62, .06, -.44), (.62, .06, -.44)), ((-.62, .06, -.44), (-.62, .06, .44)), ((.62, .06, -.44), (.62, .06, .44))): q.append(beam(a, b, .03, .10, .008, 3, c="#c98f4a", gloss=.3))
    st = sheet([[(x, .055 + .018 * noise(np.array([[x * 1., 0, z]]), 6, 3)[0], z) for z in np.linspace(-.42, .42, 9)] for x in np.linspace(-.6, .6, 12)], c="#d6b25e", kind="straw", two=False); q.append(st)
    def tower(x, z, r, h, roof=True, flag=RED):
        t = [turned([(r * 1.06, .04), (r, .08), (r * .96, h), (r * 1.12, h + .02), (r * 1.12, h + .06), (r * .9, h + .06)], 14, c=C, kind="paint", par=.5, gloss=.1, cap=False)]
        if roof: t += [turned([(r * 1.32, h + .05), (r * .75, h + .16), (0, h + .33)], 14, c=Rf, kind="paint", par=.6, gloss=.15), tube([(0, h + .32, 0), (0, h + .43, 0)], .004, 4, BRASS, "metal"), sheet([[(0, h + .37, 0), (.09, h + .385, .012)], [(0, h + .425, 0), (.085, h + .415, .012)]], c=flag, kind="cloth", gloss=.4)]
        else: t += [box(.05, .045, .03, .004, c=C, kind="paint", par=.5, at=(sin(a) * r * 1.02, h + .06, cos(a) * r * 1.02), base=True).turn(0, 0, 0) for a in np.arange(0, 2 * pi, pi / 3)]
        t += [box(.03, .05, .012, .003, c="#3a2a22", at=(0, h * .7, r * .985)), box(.044, .008, .02, .002, c="#9a6b3a", at=(0, h * .7 - .03, r))]; return join(t).move(x, 0, z)
    q += [tower(-.36, -.22, .125, .40), tower(.36, -.22, .125, .40, flag=BLUE), tower(0, -.25, .10, .52, flag=MUSTARD)]
    for x in (-.18, .18): q += [box(.27, .27, .05, .008, (2, 2, 1), c=C, kind="paint", par=.5, at=(x, .04, -.2), base=True)] + [box(.045, .04, .05, .005, c=C, kind="paint", par=.5, at=(x + k * .085, .31, -.2), base=True) for k in (-1, 0, 1)]
    arch = lambda w, h: [(-w, 0), (w, 0), (w, h - w)] + [(cos(a) * w, h - w + sin(a) * w) for a in np.linspace(.2, pi - .2, 9)] + [(-w, h - w)]
    q += [cutout(arch(.062, .16), .02, .002, c="#2a1c16", kind="plain").move(x, .045, -.168) for x in (-.18, .18)] + [tube([(x + a, b, -.158) for a, b in arch(.068, .168)[1:]] , .012, 5, "#9a6b3a", "wood") for x in (-.18, .18)]
    q += [beam((.0, .30, -.12), (.30, .07, .20), .11, .014, .004, 4, c="#c98f4a"), *[beam((.30 * t - .055 * .73, .30 - .23 * t + .012, -.12 + .32 * t - .055 * .0 + .04), (.30 * t + .055 * .73, .30 - .23 * t + .012, -.12 + .32 * t - .04), .012, .01, .002, 1, c="#9a6b3a") for t in np.linspace(.12, .92, 7)], box(.16, .015, .12, .003, c="#c98f4a", at=(0, .295, -.14), base=True)]
    q += [bowl(.062, .04, "#4f8fc0", "#c9a15a").move(-.40, .06, .24), bowl(.055, .036, RED, "#7fb8c8").move(-.22, .06, .33), tuft(46, .16, .06, .12, "#cfae58").move(-.38, .07, .02), tuft(30, .12, .03, .10, "#dcbb66").move(.38, .07, .30)]
    a = np.linspace(-.3, pi + .3, 12); tun = turned([(.082, -.13), (.09, -.12), (.082, 0), (.09, .12), (.082, .13)], 14, c="#6f9a4a", kind="paint", par=.5, gloss=.3, cap=False).turn(0, 0, 90).turn(0, 28).move(.36, .135, .16); tun.fl[:] = TWO; q.append(tun); q += [carrot(.12).turn(82, 40, 0).move(-.05, .075, .3), carrot(.10).turn(85, -70, 0).move(.03, .075, .33)]
    return join(q)
def picket(w, h=.40, c="#e3dac2", gap=.095, z=0.):
    """A stretch of low fence along x."""
    q = []; n = max(2, int(w / gap)); 
    for i in range(n): x = -w / 2 + w * (i + .5) / n; k = h * (1 + .05 * sin(i * 1.7)); q.append(cutout([(-.026, .03), (.026, .03), (.026, k - .035), (0, k), (-.026, k - .035)], .014, .003, c=vary(c, .05, .01), kind="paint", par=.6, gloss=.1).move(x, 0, z))
    return join(q + [beam((-w / 2, y, z - .014), (w / 2, y, z - .014), .03, .016, .003, max(1, int(w / .4)), c=c, kind="paint", par=.6, up=(0, 0, 1)) for y in (h * .3, h * .72)])
def fencepost(h=.5, c="#3f74a8"): return box(.055, h, .055, .008, c=c, kind="paint", par=.8, gloss=.2, base=True) + orb(.036, 9, 6, c, "paint", .3, at=(0, h + .025, 0))
def hutch():
    """A cottage for a rabbit, with a straw roof and a heart over the door. .85 wide."""
    w, d, h = .82, .62, .44; C = "#d9cdb0"; q = [box(w, h, .03, .005, (3, 2, 1), c=C, kind="paint", par=.5, at=(0, .03, -d / 2), base=True)]; o = dict(c=BLUE, kind="paint", par=.8, gloss=.2)
    for s in (-1, 1): q.append(box(.03, h, d, .005, (1, 2, 2), c=C, kind="paint", par=.5, at=(s * w / 2, .03, 0), base=True)); q.append(cutout([(-d / 2, 0), (d / 2, 0), (0, .30)], .03, .004, c=C, kind="paint", par=.5).turn(0, 90).move(s * w / 2, h + .03, 0)); q += [beam((s * w / 2, .03, z), (s * w / 2, h + .03, z), .05, .05, .006, 2, **o) for z in (-d / 2, d / 2)]
    q += [box(w * .30, h, .03, .005, c=C, kind="paint", par=.5, at=(s * w * .35, .03, d / 2), base=True) for s in (-1, 1)] + [box(w * .42, h * .24, .03, .005, c=C, kind="paint", par=.5, at=(0, .03 + h * .76, d / 2), base=True), cutout(heart(.045), .02, .003, c=RED, kind="paint", par=.6).move(0, h * .92, d / 2 + .02), box(w, .03, d, .006, c="#9a6b3a", base=True), beam((-w / 2, h + .03, d / 2), (w / 2, h + .03, d / 2), .05, .05, .006, 3, **o)]
    q += [beam((s * w * .21, .03, d / 2 + .01), (s * w * .21, h * .77, d / 2 + .01), .035, .04, .005, 1, **o) for s in (-1, 1)]
    for s in (-1, 1): m = box(w + .22, .075, .52, .03, (9, 1, 6), c="#c9a052", kind="straw", grain=2); m.v[:, 1] += noise(m.v, 9, 3) * .012; m.v[:, 2] += (m.v[:, 2] > .2) * noise(m.v, 22, 4) * .02; m.crease(50); q.append(m.turn(42).move(0, h + .20, .185) if s > 0 else m.turn(42).move(0, h + .20, .185).turn(0, 180))
    q.append(tube(curve([(-w / 2 - .12, h + .375, 0), (0, h + .385, .0), (w / 2 + .12, h + .375, 0)], .12), .045, 8, "#b98c42", "straw", bump=lambda u, a: 1 + .1 * np.sin(u * 60))); q += [tuft(40, .2, .05, .13, "#d6b25e").move(0, .05, .1), tuft(26, .16, .02, .12, "#dcbb66").move(.05, .03, .42)]; return join(q)
def cabbage(r=.08): return orb(r * .72, 9, 6, "#a9c47a", "leaf", at=(0, r * .7, 0), lump=.1) + join([leaf(r * 1.5, r * 1.6, -.9, .35, vary("#7fae58", .1), "#b9d48c", 3, wavy=.004).turn(25, k * 72, 0).move(0, .01, 0) for k in range(5)])
def tub(r=.46, h=.42):
    """Wash tub with a mountain of foam."""
    m = turned([(r * .82, 0), (r * .92, h * .5), (r, h), (r * .95, h), (r * .9, h * .75)], 26, c="#a97445", kind="wood", gloss=.2, cap=False); a = np.arctan2(m.v[:, 0], m.v[:, 2]); m.dim(1 - .28 * (np.abs(((a / (2 * pi) * 13) % 1) - .5) > .43)); q = [m] + [turned([(R, y - .016), (R + .003, y), (R + .003, y + .016)], 26, c=BRASS, kind="metal", cap=False) for y, R in ((h * .2, r * .867), (h * .72, r * .963))]
    q += [box(.05, .20, .10, .012, c="#a97445", at=(s * r * .98, h * .9, 0), base=False) for s in (-1, 1)] + [turned([(r * .92, h * .80), (0, h * .80)], 20, c="#7fbccb", gloss=.9, cap=False)]
    for k in range(26): a = k * 2.4; e = r * .82 * ((k + .5) / 26) ** .55; R = rnd(.06, .12) * (1.25 - e / r * .5); q.append(orb(R, 8, 5, "#f0f2ee", "icing", .25, at=(sin(a) * e, h * .83 + R * .35 + .10 * (1 - e / r), cos(a) * e), lump=.12, freq=2.4))
    return join(q)
def towelrack():
    q = [beam((s * .30, 0, z), (s * .30, .74, 0), .024, .024, .006, 2, c="#c98f4a") for s in (-1, 1) for z in (-.14, .14)] + [tube([(-.32, y, z), (.32, y, z)], .012, 6, "#c98f4a", "wood") for y, z in ((.74, 0), (.45, .06), (.45, -.06))]
    def towel(w, x, y, z, l1, l2, c, pt): t = np.linspace(-1, 1, 11); prof = [(z - .018 - .02 * (1 if a < -.5 else 0), y - l1 * -a) if a < 0 else (z + .018 + .02 * (1 if a > .5 else 0), y - l2 * a) for a in t]; P = [[(x + (u - .5) * w + sin(v * 3) * .008, py + (.014 if abs(a) < .15 else 0), pz + sin(u * 9 + py * 6) * .008) for u in np.linspace(0, 1, 5)] for a, (pz, py), v in zip(t, prof, range(11))]; return cloth(P, c, pt)
    return join(q + [towel(.30, -.1, .752, 0, .30, .34, "#3f86a8", STRIPE), towel(.22, .19, .752, 0, .22, .27, "#d9665a", GINGHAM), towel(.34, .06, .462, .06, .2, .24, "#e8c25a", DOTS)])
def jug(r=.09, h=.24, c="#3f74a8"): a = np.linspace(-.2, pi + .2, 8); return turned(soft([(r * .7, 0), (r, h * .25), (r * .95, h * .5), (r * .62, h * .8), (r * .78, h), (r * .7, h), (r * .55, h * .8)], 12), 16, c=c, gloss=.75, cap=False).flag(TWO) + tube(np.stack([-r * .7 - np.sin(a) * r * .75, h * .55 + np.cos(a) * h * .33, 0 * a], 1), r * .11, 6, c, gloss=.75)
def chest(w=.86, d=.48, h=.40, c=BLUE):
    """Toy box with the lid open at the back."""
    o = dict(c=c, kind="paint", par=.9, gloss=.3); q = [box(w, h, .03, .008, (3, 2, 1), at=(0, .03, s * d / 2), base=True, **o) for s in (-1, 1)] + [box(.03, h, d, .008, (1, 2, 2), at=(s * w / 2, .03, 0), base=True, **o) for s in (-1, 1)] + [box(w, .02, d, .004, c="#3a2417", at=(0, .05, 0), base=True)]
    q += [box(w + .05, .05, d + .05, .012, (3, 1, 1), c="#dcb04a", kind="paint", par=.7, base=True), box(w + .04, .035, .05, .008, (3, 1, 1), c="#dcb04a", kind="paint", par=.7, at=(0, h, d / 2), base=True)] + [cutout(star(r), .012, .003, c="#e9c866", kind="paint", par=.4).move(x, y, d / 2 + .02) for x, y, r in ((-.28, .25, .065), (0, .22, .085), (.28, .25, .065))]
    u = np.linspace(0, pi, 9); lid = sheet([[(x, .16 * sin(a) * 1., -cos(a) * d / 2) for a in u] for x in (-w / 2 - .02, 0, w / 2 + .02)], c=c, kind="paint", par=.9, gloss=.3, two=True); return join(q), lid

def armchair(tris=3400):
    """Grandmother's chair. The seat is .42 high; she sits at z = .06."""
    G, D = "#2f6a5e", "#285a51"
    def f(p):
        b = S.box; p.add(b((0, .25, .02), [.33, .11, .33], .07), "a", .02); p.add(b((0, .40, .06), [.27, .07, .31], .06), "a", .012, color="#37786a"); p.add(b((0, .72, -.29), [.32, .40, .085], .08).turned(S.rot(-9), (0, .4, -.3)), "a", .05)
        for s in (-1, 1): p.add(S.limb((s * .355, .50, -.26), (s * .355, .54, .27), .085, .085), "a", .035); p.add(b((s * .355, .30, .02), [.065, .20, .30], .05), "a", .03); p.add(S.ball((s * .355, .54, .30), [.092, .092, .05]), "a", .02); p.add(S.limb((s * .31, .66, -.22), (s * .285, 1.0, -.27), .06, .07), "a", .05)
        p.add(S.limb((-.17, 1.08, -.36), (.17, 1.08, -.36), .095, .095), "a", .05); 
        for x, y in ((-.14, .66), (.14, .66), (0, .80), (-.14, .94), (.14, .94)): p.cut(S.ball((x, y, -.175 - (y - .4) * .16), .022), .03)
    m = carved(f, tris, 84, kind="velvet", c=G); q = [m] + [turned(soft([(.022, 0), (.03, .03), (.024, .07), (.04, .13)], 7), 9, c=WALNUT, gloss=.5).move(sx * .32, 0, z) for sx in (-1, 1) for z in (.27, -.27)] + [orb(.012, 7, 4, "#dcb04a", "metal", at=(x, y, -.178 - (y - .4) * .16)) for x, y in ((-.14, .66), (.14, .66), (0, .80), (-.14, .94), (.14, .94))]
    # crocheted blanket over the back, and a doily on each arm
    P = [[(-.05 + u * .46 + .012 * sin(v * 5), y + .012 * sin(u * 8 + v), z) for u in np.linspace(-.5, .5, 9)] for v, (y, z) in enumerate([(.70, -.155), (.85, -.185), (1.0, -.215), (1.12, -.245), (1.195, -.32), (1.19, -.40), (1.10, -.465), (.92, -.44), (.74, -.42)])]; q.append(cloth(P, "#ffffff", PATCH)); q.append(cushion(.36, .13, .36, "#c0483a", kind="knit", seg=8, piping="#e9d9b0").turn(72, 0, 14).move(.13, .60, -.12))
    return join(q)
def lectern():
    """Oak stand for the big book. The book lies on top, sloping towards the reader at +z."""
    c = "#7a4b28"; q = [box(.56, .06, .44, .016, c=c, gloss=.4, base=True), box(.44, .045, .34, .014, c="#8a5730", at=(0, .06, 0), gloss=.4, base=True), turned(soft([(.085, .10), (.10, .14), (.055, .22), (.07, .40), (.05, .58), (.085, .68), (.10, .72)], 15), 14, c=c, gloss=.45)]
    q += [cutout([(0, 0), (.16, 0), (.10, .05), (.04, .12), (0, .20)], .04, .01, c=c, kind="wood").turn(0, a).move(0, .10, 0) for a in (0, 90, 180, 270)] + [box(.70, .035, .50, .012, (3, 1, 2), c="#8a5730", gloss=.45).turn(24).move(0, .80, 0), box(.72, .06, .03, .008, (3, 1, 1), c=c, gloss=.45).turn(24).move(0, .715, .228)]
    q += [cutout(star(.05, 8, .55), .012, .003, c="#d8ab45", kind="metal").move(0, .42, .075)]; return join(q)
def openbook(w=.60, d=.41, thick=.05):
    """Lying open, reader at +z; two painted pages."""
    q = [box(w * 1.05, .012, d * 1.07, .004, c="#6d2430", kind="cloth", at=(0, .0, 0))]
    for s, name in ((-1, "pageL"), (1, "pageR")):
        x0, y0, x1, y1 = pictures.RECT[name]; u = np.linspace(0, 1, 9); hgt = thick * (np.sin(np.clip(u * 1.15, 0, 1) * pi * .5) ** .5 * (1 - .55 * u ** 2.2)) + .008; X = s * u * w / 2; Z = np.linspace(d / 2, -d / 2, 5); P = np.stack([np.stack([X, hgt, np.full(9, z)], 1) for z in Z]); U = u if s > 0 else 1 - u; uv = np.stack([np.stack([(x0 + .6 + U * (x1 - x0 - 1.2)) / 1024, np.full(9, (y1 - .6 - k / 4 * (y1 - y0 - 1.2)) / 1024)], 1) for k in range(5)]); m = sheet(P if s > 0 else P[:, ::-1], kind="picture", uv=uv if s > 0 else uv[:, ::-1], two=False); q.append(m)
        for z in (d / 2, -d / 2): e = sheet([np.stack([X, np.full(9, .006), np.full(9, z)], 1), np.stack([X, hgt, np.full(9, z)], 1)], c="#e2d3a8", kind="paper", two=True); q.append(e)
        q.append(sheet([[(s * w / 2, .006, d / 2), (s * w / 2, .006, -d / 2)], [(s * w / 2, hgt[-1], d / 2), (s * w / 2, hgt[-1], -d / 2)]], c="#d8c694", kind="paper", two=True))
    q += [box(.02, .014, .02, .004, c="#d8ab45", kind="metal", at=(sx * w * .515, .0, sz * d * .52)) for sx in (-1, 1) for sz in (-1, 1)]; rb = [(.02, .058, -d / 2), (.025, .06, 0), (.03, .058, d / 2), (.035, .02, d / 2 + .03), (.05, -.05, d / 2 + .05), (.045, -.13, d / 2 + .045)]; q.append(sheet([[np.array(p) - [.010, 0, 0], np.array(p) + [.010, 0, 0]] for p in rb], c="#c23b3b", kind="cloth")); return join(q)
def wardrobe(w=1.16, h=1.98, d=.52):
    """Painted cupboard. Returns body and two doors (left with the mirror)."""
    B, T = "#2f5f86", "#dcb04a"; o = dict(c=B, kind="paint", par=.85, gloss=.3); y0 = .12; q = [box(w, .04, d, .008, (3, 1, 2), at=(0, y0, 0), base=True, **o), box(w, .04, d, .008, (3, 1, 2), at=(0, h - .04, 0), base=True, **o), box(w, h - y0, .03, .004, (3, 5, 1), c="#4a2c2e", kind="paint", at=(0, y0, -d / 2 + .02), base=True)] + [box(.035, h - y0, d, .008, (1, 5, 2), at=(s * (w / 2 - .018), y0, 0), base=True, **o) for s in (-1, 1)]
    q += [box(w + .08, .06, d + .06, .018, (3, 1, 1), c=T, kind="paint", par=.6, gloss=.35, at=(0, h, .01), base=True), scallop(w + .02, .28, 5, .3, c=B).move(0, h + .06, d / 2 - .02), cutout(heart(.05), .02, .004, c=T, kind="paint", par=.5).move(0, h + .20, d / 2 + .005), box(w + .06, .07, d + .04, .016, (3, 1, 1), c=T, kind="paint", par=.6, gloss=.35, at=(0, .07, .01), base=True)] + [orb((.05, .045, .05), 10, 7, T, "paint", .35, par=.6, at=(sx * (w / 2 - .06), .035, sz * (d / 2 - .06))) for sx in (-1, 1) for sz in (-1, 1)]
    q += [tube([(-w / 2 + .03, h - .16, 0), (w / 2 - .03, h - .16, 0)], .012, 7, BRASS, "metal")]
    for i, (c, k) in enumerate((("#c0392f", PLAIN), ("#e0a52e", DOTS), ("#3f86b8", PLAIN), ("#6a4aa0", PLAIN), ("#5f9a4a", STRIPE), ("#d9688f", FLOWERS))): x = -w / 2 + .14 + i * (w - .28) / 5; q += [drape(.34, .95 - .12 * (i % 3), 3, .035, c, k, 0, ny=5, flare=.25).turn(0, 74 + rnd(-8, 8)).move(x, h - .20 - (.95 - .12 * (i % 3)), 0), tube([(x, h - .14, 0), (x, h - .19, 0)], .004, 4, BRASS, "metal")]
    q += [bulb(.022, 24 + i % 5).move(-w / 2 + .10 + i * (w - .2) / 5, h - .07, d / 2 - .07) for i in range(6)]; body = join(q); doors = []; dw, dh = w / 2 - .02, h - y0 - .06
    for s in (-1, 1):
        x = s * dw / 2; m = [box(dw, dh, .03, .008, (2, 4, 1), at=(x, y0 + .04, d / 2 + .014), base=True, **o)]; fw = dw - .13
        if s < 0:
            a = np.linspace(0, pi, 13); fh = dh - .22; m += [cutout([(-fw / 2, 0), (fw / 2, 0)] + [(cos(t) * fw / 2, fh - fw / 2 + sin(t) * fw / 2) for t in a], .008, .002, c="#dfe8ea", kind="metal", gloss=1, par=1).move(x, y0 + .13, d / 2 + .031), tube([(p[0] + x, p[1] + y0 + .13, d / 2 + .034) for p in [(-fw / 2, 0), (fw / 2, 0)] + [(cos(t) * fw / 2, fh - fw / 2 + sin(t) * fw / 2) for t in a]], .017, 7, T, "metal", closed=True)]
        else: m += [framed("rose", fw, dh * .52, T, .026).move(x, y0 + .13 + dh * .36, d / 2 + .03), framed("tulip", fw, dh * .27, T, .026).move(x, y0 + .11, d / 2 + .03)]
        m += [orb(.02, 9, 6, BRASS, "metal", at=(x + (dw / 2 - .035) * (1 if s < 0 else -1), y0 + dh * .47, d / 2 + .05))]; door = join(m).move(-w / 2 + .01 + dw if s < 0 else w / 2 - .01 - dw, 0, 0); doors.append((door, (s * (w / 2 - .01), y0, d / 2 + .014)))
    return body, doors
def clock():
    """Cuckoo clock, .34 wide, hangs with its middle at (0, 0). Returns the still part and moving ones."""
    W = "#6a4125"; q = [box(.24, .24, .11, .008, c=W, gloss=.3, at=(0, 0, .055)), cutout([(-.12, 0), (.12, 0), (0, .13)], .11, .005, c=W, kind="wood").move(0, .12, .055)]
    for s in (-1, 1): q.append(beam((s * .19, .085, .07), (0, .275, .07), .19, .022, .006, 2, c="#8f3a2c", kind="paint", par=.7, up=(0, 0, 1)).size(1)); q += [leaf(.10, .045, .4, .3, vary("#5f7f3a", .1), seg=2).turn(-90, 0, 0).turn(0, 0, s * a).move(s * .12, y, .118) for a, y in ((60, -.06), (100, -.10), (25, .0))]
    d = art("clock", .19); a = d.v; d.move(0, -.105, .1165); r = tube([(cos(t) * .098, -.01 + sin(t) * .098, .118) for t in np.linspace(0, 2 * pi, 25)[:-1]], .012, 6, "#d8ab45", "metal", closed=True); d.f = d.f; dd = turned([(.096, 0), (0, .001)], 24, cap=False, kind="picture").turn(90); x0, y0, x1, y1 = pictures.RECT["clock"]; dd.uv = np.stack([(x0 + (dd.v[:, 0] / .196 + .5) * (x1 - x0)) / 1024, (y0 + (.5 - dd.v[:, 1] / .196) * (y1 - y0)) / 1024], 1).astype(np.float32); q += [dd.move(0, -.01, .117), r]
    q += [tube([(x, -.11, .05), (x, -.42 - k * .12, .05)], .003, 4, BRASS, "metal", cap=False) for k, x in enumerate((-.05, .05))] + [orb((.02, .045, .02), 8, 7, "#8a5a30", "wicker", at=(x, -.46 - k * .12, .05)) for k, x in enumerate((-.05, .05))]; q += [cutout(heart(.026), .012, .002, c=RED, kind="paint").move(0, .30, .13)]
    H = lambda l, w: cutout([(-w, -.012), (w, -.012), (w * .5, l * .7), (0, l), (-w * .5, l * .7)], .004, .001, c="#2a2026", kind="plain", gloss=.4)
    hour, minute = H(.052, .007).move(0, -.01, .121), H(.08, .005).move(0, -.01, .126); pend = tube([(0, -.10, .03), (0, -.30, .03)], .004, 4, BRASS, "metal") + turned([(.0, -.006), (.03, -.005), (.034, 0), (.03, .005), (0, .006)], 14, c="#d8ab45", kind="metal").turn(90).move(0, -.32, .034)
    door = box(.07, .075, .008, .003, c="#a93b2f", kind="paint", par=.7, at=(0, .175, .112)); bird = orb((.018, .017, .026), 8, 6, "#4f8fc0", at=(0, .175, .08)) + orb(.014, 8, 6, "#4f8fc0", at=(0, .195, .095)) + turned([(.005, 0), (0, .016)], 5, c="#e8a02c").turn(90).move(0, .194, .106) + join([orb(.003, 5, 3, "#1f1a22", gloss=.9, at=(s * .008, .20, .105)) for s in (-1, 1)]) + tube([(0, .165, .02), (0, .165, .08)], .004, 4, BRASS, "metal")
    return join(q), dict(hour=(hour, (0, -.01, .12)), minute=(minute, (0, -.01, .12)), pendulum=(pend, (0, -.10, .03)), cuckooDoor=(door, (-.035, .175, .108)), cuckoo=(bird, (0, .175, .02)))
def rug(r=1.25, rings=15):
    """Rings of braided wool in all the colours of the island."""
    cols = ["#74509a", "#5c68a8", "#4684a8", "#48968a", "#739a55", "#bdb04c", "#dda63e", "#d98640", "#c9583f", "#c25c80", "#a0568e", "#74509a", "#e6dcc4", "#b8493a", "#e6dcc4"]; q = []; dr = r / rings; n = 46
    for k in range(rings):
        a = np.linspace(0, 2 * pi, n + 1); prof = [(k * dr + dr * .02, .012), (k * dr + dr * .25, .026), (k * dr + dr * .75, .026), (k * dr + dr * .98, .012)]; prof = prof if k < rings - 1 else prof[:-1] + [(r, .002)]; P = np.stack([np.stack([np.cos(a) * p, np.full(n + 1, y), np.sin(a) * p], 1) for p, y in prof]); L = (k + .5) * dr; uv = np.stack([np.stack([a * L, np.full(n + 1, (p - k * dr) / dr + k)], 1) for p, y in prof]); q.append(sheet(P, c=vary(cols[(rings - 1 - k) % len(cols)], .04, .01), kind="knitrug", two=False, uv=uv, deg=60))
    a = np.linspace(0, 2 * pi, 101)[:-1]; V = []
    for t in a: d = np.array([cos(t), 0, sin(t)]); s = np.array([-sin(t), 0, cos(t)]) * .018; V += [d * (r - .01) - s + [0, .008, 0], d * (r - .01) + s + [0, .008, 0], d * (r + .06 + rnd(-.012, .012)) + s * rnd(-1, 1) + [0, .005, 0]]
    q.append(Mesh(np.array(V), np.arange(len(V)).reshape(-1, 3)[:, ::-1], np.array(V)[:, [0, 2]], c="#e6dcc4", kind="rope", flags=TWO | NOCAST).crease()); return join(q)
def boot(c="#c0392f"):
    def f(p): p.add(S.limb((0, .10, -.02), (0, .24, -.025), .046, .052), "a", .02); p.add(S.limb((0, .045, -.02), (0, .04, .065), .045, .044), "a", .03); p.cut(S.box((0, -.05, 0), [.2, .05, .2], .0), .002); p.cut(S.limb((0, .20, -.024), (0, .35, -.026), .038, .042), .004); p.add(S.box((0, .010, .025), [.05, .010, .092], .008), "a", .004, color="#e9dcc4")
    m = carved(f, 380, 48, kind="plain", gloss=.75, c="#ffffff"); return m.tintable()
def broomstick(): return tube([(0, .28, 0), (.01, .8, 0), (0, 1.35, 0)], .013, 6, HONEY, "wood") + turned(soft([(.10, 0), (.085, .12), (.045, .24), (.02, .30)], 7), 11, c="#c9a052", kind="straw").size(1, 1, .5) + join([turned([(.07 - k * .018, 0), (.07 - k * .018, .012)], 11, c=RED, kind="rope", cap=False).size(1, 1, .5).move(0, .15 + k * .045, 0) for k in range(2)])
def globe(): return turned(soft([(.09, 0), (.09, .012), (.02, .04), (.014, .08)], 8), 12, c=WALNUT, gloss=.5) + orb(.105, 16, 11, "#4f93ad", gloss=.6, at=(0, .21, 0)).paint(lambda v: smooth(.02, .16, noise(v, 9, 4)), "#8fae5a") + tube([(sin(a) * .122, .21 + cos(a) * .122, 0) for a in np.linspace(.35, pi + .1, 11)], .006, 6, BRASS, "metal")
def nissedoor():
    """Somebody very small lives behind the skirting."""
    a = np.linspace(0, pi, 9); arch = lambda w, h: [(-w, 0), (w, 0)] + [(cos(t) * w, h - w + sin(t) * w) for t in a]; q = [cutout(arch(.085, .23), .02, .004, c="#e6dcc4", kind="paint", par=.6).move(0, 0, .01), cutout(arch(.066, .20), .02, .004, c="#b5382c", kind="paint", par=.6, gloss=.3).move(0, .004, .018), cutout(heart(.016), .01, .001, c="#f6d27a", kind="glow", par=0).move(0, .145, .026).flag(GHOST | NOCAST), orb(.007, 6, 5, BRASS, "metal", at=(.042, .095, .032)), box(.15, .012, .07, .003, c="#9a8f80", kind="stone", at=(0, 0, .05), base=True), box(.10, .004, .05, .001, c="#7f9a4a", kind="knit", at=(0, .012, .055), base=True)]
    q += [lantern(IRON, .06, .016, 3).move(.115, .12, .03), beam((.115, .19, .0), (.115, .19, .03), .006, .006, .001, 1, c=IRON, wonk=0), box(.045, .035, .03, .004, c="#3f74a8", kind="paint", at=(-.125, .08, .015)), carved(lambda p: p.add(S.limb((0, .012, -.006), (0, .010, .014), .009, .009), "a", .004), 60, 20, c="#c0392f", gloss=.6).move(.05, .012, .06), carved(lambda p: p.add(S.limb((0, .012, -.006), (0, .010, .014), .009, .009), "a", .004), 60, 20, c="#c0392f", gloss=.6).move(.075, .012, .062)]; return join(q)
def paw(r=.032): f = lambda x, z, a, b: turned([(1, .0015), (0, .0018)], 8, c="#5a4332", cap=False).size(a, 1, b).move(x, 0, z); return (f(0, 0, r * .62, r * .5) + join([f(x * r, -z * r, r * .24, r * .3) for x, z in ((-.68, .55), (-.24, .92), (.24, .92), (.68, .55))])).flag(NOCAST)
def pan(r=.12, c=COPPER): return turned([(r * .8, 0), (r, .05), (r * 1.03, .05), (r * .82, -.006), (0, -.006)], 18, c=c, kind="metal", cap=False).flag(TWO) + beam((0, .04, -r), (0, .055, -r - .19), .022, .008, .003, 2, c=IRON, kind="metal", wonk=0) + tube([(cos(a) * .012, .055, -r - .2 + sin(a) * .012) for a in np.linspace(0, 2 * pi, 9)[:-1]], .003, 4, IRON, "metal", closed=True)
def kettle(r=.11, c=COPPER): a = np.linspace(.25, pi - .25, 9); return turned(soft([(r * .85, 0), (r, r * .4), (r * .9, r * .95), (r * .5, r * 1.25), (r * .42, r * 1.3)], 10), 16, c=c, kind="metal") + turned([(r * .45, r * 1.28), (r * .3, r * 1.4), (.01, r * 1.44), (.014, r * 1.55), (0, r * 1.6)], 12, c=c, kind="metal") + tube(curve([(r * .85, r * .5, 0), (r * 1.25, r * .75, 0), (r * 1.4, r * 1.2, 0)], .03), [r * .17, r * .09], 8, c, "metal") + tube(np.stack([np.cos(a) * r * .85, r * 1.05 + np.sin(a) * r * 1.0, 0 * a], 1), .009, 6, IRON, "metal")
def teapot(r=.085, c="#c9566a"):
    k = turned(soft([(r * .75, 0), (r * 1.05, r * .5), (r * .95, r * 1.2), (r * .45, r * 1.6), (0, r * 1.65)], 10), 16, c=c, kind="knit"); k.paint((np.floor(k.v[:, 1] / .022) % 3 == 0) * .85, "#efe3c8"); a = np.linspace(-.3, pi + .3, 8); return k + orb(.028, 9, 6, "#efe3c8", "knit", at=(0, r * 1.85, 0), lump=.2, freq=5) + tube(curve([(r * .9, r * .5, 0), (r * 1.35, r * .75, 0), (r * 1.5, r * 1.25, 0)], .03), [r * .18, r * .1], 8, "#efe6d2", gloss=.8) + tube(np.stack([-r * .95 - np.sin(a) * r * .5, r * .75 + np.cos(a) * r * .42, 0 * a], 1), r * .1, 6, "#efe6d2", gloss=.8)

# --- December ---------------------------------------------------------------------------------
def heartbag(r=.05, a="#c8322c", b="#efe6d2"):
    """The woven paper heart."""
    m = cutout(heart(r, 16), .006, .0015, c=a, kind="paper"); w = r * .30; q = [m]
    for i in range(-1, 2):
        for j in range(-1, 2):
            if (i + j) % 2 == 0 and abs(i) + abs(j) < 2 or (i, j) in ((1, 1),): x, y = (i - j) * w * .71, (i + j) * w * .71 - r * .12; q.append(box(w * .92, w * .92, .0085, 0, c=b, kind="paper").turn(0, 0, 45).move(x, y, 0))
    q.append(tube([(-r * .3, r * .62, 0), (0, r * 1.7, 0), (r * .3, r * .62, 0)], r * .05, 3, a, "paper", cap=False)); return join(q)
def strawstar(r=.09):
    return join([beam((-cos(a) * r, -sin(a) * r, 0), (cos(a) * r, sin(a) * r, 0), .012, .006, .001, 1, c="#e2bd62", kind="straw", wonk=0) for a in np.arange(5) * pi / 5] + [cutout(disc(r * .26, 8), .016, .003, c="#c8322c", kind="paper")])
def flags(path, size=.055, every=.10, c="#c8322c"):
    """A string of small paper flags, red with a white cross."""
    P = curve(path, .06); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); q = [tube(P[::2], .002, 3, "#e8dcc0", "rope", cap=False).flag(NOCAST)]
    for t in np.arange(every / 2, L[-1], every):
        p = np.array([np.interp(t, L, P[:, i]) for i in range(3)]); d = np.array([np.interp(t + .02, L, P[:, i]) for i in range(3)]) - p; d[1] = 0; d /= np.linalg.norm(d) + 1e-6; n = np.array([-d[2], 0, d[0]]); w, h = size, size * .75
        for x0, x1, y0, y1, col, o in ((0, w, 0, h, c, 0), (w * .30, w * .46, 0, h, "#efe6d2", .0008), (0, w, h * .40, h * .60, "#efe6d2", .0008)): q += [sheet([[p + d * x0 + n * z + [0, -y1, 0], p + d * x1 + n * z + [0, -y1, 0]], [p + d * x0 + n * z + [0, -y0, 0], p + d * x1 + n * z + [0, -y0, 0]]], c=col, kind="paper", two=o == 0).flag(NOCAST) for z in ((o, -o) if o else (0,))][:1]
    return join(q)
def yuletree(h=1.25, r=.44, layers=7, needles=78):
    """A small fir with candles, woven hearts, flags and a straw star. Returns mesh and the flames."""
    q = [tube([(0, .02, 0), (.005, h * .5, 0), (0, h * .96, 0)], [.028, .008], 6, "#5a4130", "bark")]; fl = []; k = 0
    for i in range(layers):
        t = i / (layers - 1); y = h * (.17 + .72 * t); R = r * (1 - t) ** .85 + .07; n = max(4, int(round(10 * (1 - t) + 4)))
        for j in range(n):
            a = 2 * pi * j / n + i * 1.1 + rnd(-.12, .12); e = R * rnd(.88, 1.1); d = np.array([sin(a), 0, cos(a)]); g = lambda u, dy=0.: tuple(d * u * e + np.array([0, y - .16 * e * u * u * 2.2 + .05 * u ** 3 + dy, 0]))
            q.append(spruce([g(.06), g(.5), g(1.)], .030, needles, vary("#2f6a3c", .12, .02), .12, .062)); k += 1
            tip = g(.96)
            if d[2] > -.35:
                if k % 5 == 0: q.append(candle(.055, .007).move(tip[0], tip[1] + .012, tip[2])); fl.append((tip[0], tip[1] + .085, tip[2]))
                elif k % 5 == 2: q.append(heartbag(.040).turn(0, np.degrees(a), 0).move(tip[0], tip[1] - .070, tip[2]))
                elif k % 5 == 4: q.append(orb(.022, 8, 6, pick(["#d8a83a", "#c8322c", "#d8dce4"]), "metal", at=(tip[0], tip[1] - .032, tip[2])))
    q.append(strawstar(.085).move(0, h * 1.03, .01)); spin = [(sin(a) * (r * (1 - t) ** .9 + .06), h * (.20 + .66 * t), cos(a) * (r * (1 - t) ** .9 + .06)) for t, a in zip(np.linspace(0, 1, 26), np.linspace(.3, .3 + 2 * pi * 2.6, 26))]; q.append(flags(spin, .042, .085)); return join(q), fl
def wreath(r=.23):
    """The Advent wreath: four candles, red ribbons up to one hook."""
    a = np.linspace(0, 2 * pi, 17); q = [spruce([(cos(t) * r, 0, sin(t) * r) for t in a], .040, 190, "#2f6a3c", .08, .055)]; fl = []
    for k in range(4):
        t = k * pi / 2 + pi / 4; p = (cos(t) * r, .03, sin(t) * r); q += [turned([(.022, 0), (.026, .012)], 9, c=BRASS, kind="metal").move(*p), candle(.105 - .016 * k, .013, "#efe3c6").move(*p)]; fl.append((p[0], p[1] + .135 - .016 * k, p[2]))
        t += pi / 4; e = (cos(t) * r, .0, sin(t) * r); q.append(tube([(e[0], -.03, e[2]), (e[0] * .98, .06, e[2] * .98), (0, .50, 0)], .012, 4, "#c8322c", "cloth", flat=(1, .16), cap=False)); q.append(orb((.022, .013, .016), 6, 4, "#b98a50", "bark", at=(cos(t + .3) * r, .04, sin(t + .3) * r)))
    q.append(turned([(.016, .48), (.02, .5), (.004, .53)], 7, c="#c8322c", kind="cloth")); return join(q), fl
def bow(w=.10, c="#c8322c"):
    q = [turned([(.0, -.012), (.014, 0), (0, .012)], 7, c=c, kind="cloth").turn(90)]
    for s in (-1, 1): q += [tube(curve([(0, 0, 0), (s * w * .32, w * .20, .006), (s * w * .52, 0, .008), (s * w * .30, -w * .13, .006)], .02, True), .013, 4, c, "cloth", flat=(1, .22), closed=True, cap=False), tube([(0, 0, 0), (s * w * .18, -w * .42, .006), (s * w * .28, -w * .86, .0)], .013, 4, c, "cloth", flat=(1, .2), cap=False)]
    return join(q)
def stocking(c="#c8322c", c2="#efe6d2"):
    m = tube(curve([(0, .30, 0), (0, .15, 0), (.012, .05, 0), (.06, .005, 0), (.12, .005, 0)], .035), [.052, .05, .048, .05, .044, .036], 9, c, "knit", flat=(.72, 1)); return m + turned([(.058, .27), (.062, .29), (.062, .33), (.057, .345), (.045, .345), (.045, .3)], 11, c=c2, kind="knit", cap=False).size(1, 1, .75) + tube([(-.03, .34, 0), (-.03, .40, 0), (0, .42, 0), (.012, .36, 0)], .005, 4, c2, "rope")
