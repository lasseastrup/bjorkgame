"""Furniture for the house over the pet shop. Same rules as things.py: around the origin, on the floor, facing +z."""
from shopfit import *
import kit

ENAMEL, SKY, MINT, BUTTER, BERRY, NAVY = "#efe8d8", "#7fb0c4", "#8fc0a8", "#e8c968", "#b8433a", "#2f4f7a"
PO = dict(kind="paint", par=.75, gloss=.28)
def arched(w, h, n=11): return [(-w / 2, 0), (w / 2, 0)] + [(cos(t) * w / 2, h - w / 2 + sin(t) * w / 2) for t in np.linspace(0, pi, n)]
def rounded(w, h, r, n=5):
    """A rectangle with round corners, standing on y = 0."""
    q = []
    for cx, cy, a in ((w / 2 - r, r, -90), (w / 2 - r, h - r, 0), (-w / 2 + r, h - r, 90), (-w / 2 + r, r, 180)): q += [(cx + cos(radians(a + t)) * r, cy + sin(radians(a + t)) * r) for t in np.linspace(0, 90, n)]
    return q
def feet(xs, zs, r=.03, h=.10, c=WALNUT): return join([turned(soft([(r * .6, 0), (r, h * .3), (r * .7, h * .7), (r * 1.1, h)], 6), 9, c=c, gloss=.45).move(x, 0, z) for x in xs for z in zs])
def knob(x, y, z, r=.016, c=BRASS): return orb((r, r, r * .8), 8, 6, c, "metal", at=(x, y, z)) + turned([(r * .4, 0), (r * .5, .016)], 6, c=c, kind="metal").turn(90).move(x, y, z - .02)

# --- Kitchen ----------------------------------------------------------------------------------------------
def cooker(w=.98, h=.90, d=.62):
    """The big old kitchen range: cream enamel, brass rails, a fire that never quite goes out. The plates are at (-.22, h, 0) and (.22, h, 0)."""
    E, D = ENAMEL, "#3a3a44"; q = [box(w, .07, d - .06, .01, (3, 1, 1), c=D, kind="metal", at=(0, 0, 0), base=True), box(w, h - .13, d, .035, (4, 3, 2), c="#b5402f", kind="plain", gloss=.8, at=(0, .07, 0), base=True), box(w + .05, .055, d + .06, .02, (4, 1, 2), c=D, kind="metal", at=(0, h - .058, 0), base=True)]
    for x, y, dw, dh in ((-.235, .13, .40, .34), (.235, .13, .40, .34), (-.235, .52, .40, .24), (.235, .52, .40, .24)):
        q += [cutout(rounded(dw, dh, .04), .03, .010, c=E, kind="plain", gloss=.85).move(x, y, d / 2 + .012), tube([(x - dw * .32, y + dh - .045, d / 2 + .032), (x - dw * .32, y + dh - .045, d / 2 + .058), (x + dw * .32, y + dh - .045, d / 2 + .058), (x + dw * .32, y + dh - .045, d / 2 + .032)], .009, 6, BRASS, "metal")]
    q += [cutout(rounded(.24, .10, .03), .012, .003, c="#ffffff", kind="glow", par=11 / 255).flag(GHOST | NOCAST).move(-.235, .575, d / 2 + .030)] + [box(.012, .10, .014, .002, c=BRASS, kind="metal", at=(-.235 + x, .575, d / 2 + .036), base=True) for x in (-.06, 0, .06)] + [cutout(heart(.05), .014, .003, c="#d8a43c", kind="metal").move(.235, .17 + .10, d / 2 + .034)]
    for x in (-.22, .22): q += [turned([(.17, 0), (.175, .012), (.165, .02), (.15, .012), (0, .012)], 26, c="#26262e", kind="metal", gloss=.5).move(x, h, .0), turned([(.10, .013), (.094, .0165), (.088, .013)], 22, c="#55555f", kind="metal", cap=False).move(x, h, 0)]
    q += [tube([(-w / 2 - .01, h - .10, d / 2 + .02), (-w / 2 - .01, h - .10, d / 2 + .085), (w / 2 + .01, h - .10, d / 2 + .085), (w / 2 + .01, h - .10, d / 2 + .02)], .014, 8, BRASS, "metal")]
    q += [box(w, .42, .05, .015, (4, 2, 1), c=E, kind="plain", gloss=.8, at=(0, h, -d / 2 + .03), base=True), box(w + .06, .04, .20, .012, (4, 1, 1), c=D, kind="metal", at=(0, h + .42, -d / 2 + .10), base=True)] + [tube([(0, h + .44, -d / 2 + .08), (0, h + 1.0, -d / 2 + .08), (0, 2.76, -d / 2 + .08)], .085, 14, D, "metal"), turned([(.09, 0), (.108, .02), (.108, .055), (.09, .075)], 14, c=BRASS, kind="metal").move(0, h + .86, -d / 2 + .08)]
    # a tea towel over the rail
    q.append(cloth([[(x + .20, y + (.012 if abs(k - 3) < 1 else 0), z + .006 * sin(x * 40 + y * 9)) for x in np.linspace(-.12, .12, 5)] for k, (y, z) in enumerate(((h - .36, d / 2 + .068), (h - .24, d / 2 + .070), (h - .12, d / 2 + .070), (h - .083, d / 2 + .086), (h - .12, d / 2 + .102), (h - .26, d / 2 + .106), (h - .42, d / 2 + .108)))][::-1], "#3f7fa8", GINGHAM)); return join(q)
def cupboards(w, n, h=.88, d=.56, c=SKY, top="#b67f4a", heads=True, skip=()):
    """Kitchen counter with n doors under n drawers. skip: openings without a door."""
    q = [box(w, h - .14, d - .03, .010, (n * 2, 3, 2), c=shade(c, .80), at=(0, .09, -.015), base=True, **PO), box(w - .04, .09, d - .10, .006, (4, 1, 1), c=shade(c, .45), kind="paint", base=True, at=(0, 0, -.02)), box(w + .05, .05, d + .05, .014, (n * 3, 1, 2), c=top, gloss=.55, at=(0, h - .05, .0), base=True)]; pw = w / n
    for i in range(n):
        x = -w / 2 + pw * (i + .5); q += [box(pw - .035, .13, .024, .007, (2, 1, 1), c=vary(c, .04, .01), at=(x, h - .205, d / 2 - .022), base=True, **PO), knob(x, h - .14, d / 2 + .010)]
        if i in skip: continue
        q += [box(pw - .035, h - .325, .024, .007, (2, 3, 1), c=vary(c, .04, .01), at=(x, .105, d / 2 - .022), base=True, **PO), box(pw - .13, h - .44, .010, .004, (2, 2, 1), c=shade(c, 1.12), at=(x, .165, d / 2 - .006), base=True, **PO), knob(x + (pw / 2 - .055) * (1 if i % 2 == 0 else -1), .42, d / 2 + .010)]
        if heads: q.append(cutout(heart(.036) if i % 2 else star(.036, 6, .6), .008, .002, c="#efe3c8", kind="paint", par=.4).move(x, .165 + (h - .44) / 2, d / 2 + .004))
    return join(q)
def sink(w=.62, d=.44):
    """A white butler's sink with a front, to stand at the edge of the counter; its top at y = 0."""
    q = [box(w, .24, .05, .02, (3, 1, 1), c=ENAMEL, kind="plain", gloss=.85, at=(0, -.12, d / 2)), box(w, .24, .04, .015, (3, 1, 1), c=ENAMEL, kind="plain", gloss=.85, at=(0, -.12, -d / 2)), box(w, .02, d, .004, c=shade(ENAMEL, .8), kind="plain", gloss=.6, at=(0, -.20, 0))] + [box(.045, .24, d, .018, (1, 1, 2), c=ENAMEL, kind="plain", gloss=.85, at=(s * (w / 2 - .02), -.12, 0)) for s in (-1, 1)]
    q += [turned([(w * .42, 0), (0, .001)], 22, c="#8fc8d4", gloss=.95, cap=False).size(1, 1, d / w * .95).move(0, -.075, 0)]; q += [tube(curve([(0, .0, -d / 2 - .02), (0, .22, -d / 2 - .02), (0, .30, -d / 2 + .05), (0, .29, -d / 2 + .13), (0, .24, -d / 2 + .15)], .04), .014, 8, BRASS, "metal")]
    for s in (-1, 1): q += [turned([(.018, 0), (.014, .05), (.02, .06)], 9, c=BRASS, kind="metal").move(s * .12, 0, -d / 2 - .02), tube([(s * .12 - .035, .07, -d / 2 - .02), (s * .12 + .035, .07, -d / 2 - .02)], .009, 6, "#d9534a" if s > 0 else "#4a86c0", gloss=.7)]
    return join(q)
def fridge(w=.74, h=1.62, d=.62, c=MINT):
    """Round-shouldered, from the year when Mormor was young. Returns the body (open in front) and the door; the hinge is at (w/2, 0, d/2)."""
    t = .05; o = dict(c=c, kind="plain", gloss=.85); sh = rounded(w, h - .10, .13, 6); m = cutout(sh, .06, .02, **o).move(0, .10, -d / 2 + .03); q = [m]
    P = [(x, y + .10) for x, y in sh]; n = len(P); a = np.array(P); k = np.arange(n + 1) % n; q.append(sheet(np.stack([np.concatenate([a[k], np.full((n + 1, 1), z)], 1) for z in (-d / 2 + .03, 0, d / 2 - .03)]), two=False, **o)); b = (a - [0, .10 + (h - .1) / 2]) * [1 - 2 * t / w, 1 - 2 * t / (h - .1)] + [0, .10 + (h - .1) / 2]
    q.append(sheet(np.stack([np.concatenate([b[k], np.full((n + 1, 1), z)], 1) for z in (d / 2 - .03, 0, -d / 2 + .07)]), c="#eef4f2", kind="plain", gloss=.6, two=False)); q.append(sheet(np.stack([np.concatenate([a[k], np.full((n + 1, 1), d / 2 - .03)], 1), np.concatenate([b[k], np.full((n + 1, 1), d / 2 - .03)], 1)]), c="#d5dfdc", kind="plain", gloss=.5, two=True))
    q.append(cutout([(x, y) for x, y in b], .01, .002, c="#e4eeec", kind="plain", gloss=.6).move(0, 0, -d / 2 + .075)); q += feet((-w / 2 + .10, w / 2 - .10), (-d / 2 + .10, d / 2 - .12), .028, .11, IRON),
    for y in (.44, .76, 1.08): q += [box(w - 2 * t - .02, .012, d - .20, .003, c="#bcd8d8", kind="plain", gloss=.9, at=(0, y, -.02))]
    q += [bulb(.035, 9).move(0, h - .16, -.06)]
    # what is in it
    q += [bottle(.036, .22).color("#f4f0e4").kind("plain", .7).move(-.22, .446, .06), crock(.06, .10, "#e0b04c", BERRY).move(-.08, .446, .02), bowl(.085, .06, "#7fa8c0", "#d9534a").move(.12, .446, .06), turned([(.10, 0), (.10, .055), (0, .055)], 18, c="#e8c45a", gloss=.3).move(-.16, .766, .02), box(.13, .05, .09, .008, c="#f0dc8a", at=(.05, .766, .06), kind="plain", gloss=.3, base=True), orb(.05, 10, 7, "#d9534a", gloss=.6, at=(.20, .81, .04)), cabbage(.09).move(-.18, .17, .06), join([carrot(.18).turn(90, 80 + k * 9, 0).move(.05 + .05 * k, .18, .08) for k in range(4)]), jar(.05, .13, "cloth").color("#b8433a").move(-.20, 1.086, .02), jar(.05, .12, "brass").color("#7a4a9a").move(-.07, 1.086, .02)]
    f = [cutout([(x, y) for x, y in sh], .07, .028, **o).move(0, .10, 0), cutout([(x * .90, y * .955 + .034) for x, y in sh], .012, .004, c=shade(c, 1.10), kind="plain", gloss=.85).move(0, .10, .036), cutout(rounded(.05, .30, .022), .035, .012, c="#d9dde0", kind="metal").move(-w / 2 + .085, .86, .058), cutout(rounded(.17, .045, .02), .014, .004, c="#d9dde0", kind="metal").move(0, 1.33, .046)]
    for n_, x, y, k, tl in (("boble", -.02, 1.00, .15, 4), ("fnug", .17, .92, .14, -5), ("party", .06, .66, .20, 3), ("sol", -.12, .72, .13, -7)): f.append(taped(n_, k).turn(0, 0, tl).move(x, y, .045)); f.append(orb((.012, .012, .008), 8, 5, pick([RED, MUSTARD, BLUE]), gloss=.7, at=(x, y + k * .95, .058)))
    return join(q), join(f).move(0, 0, d / 2 + .010), (w / 2, 0, d / 2)
def platerack(w=1.0, h=.62, c=SKY):
    """Hangs on the wall: plates standing in a row, cups on hooks."""
    o = dict(c=c, **PO); q = [box(w, .024, .17, .006, (4, 1, 1), at=(0, y, .085), base=True, **o) for y in (0, .33, h)] + [box(.024, h, .17, .006, (1, 3, 1), at=(s * (w / 2 - .012), 0, .085), base=True, **o) for s in (-1, 1)] + [scallop(w + .04, .13, 5, .4, c=c).move(0, h + .02, .10)] + [tube([(-w / 2, y, .15), (w / 2, y, .15)], .007, 6, "#efe3c8", "paint") for y in (.10, .43)]
    for k in range(6): x = -w / 2 + .11 + k * (w - .22) / 5; q.append(plate(.105, "#efe6d2").paint(lambda v: (np.hypot(v[:, 0], v[:, 2]) > .084) * .9, ["#3f7fa8", "#c0483a", "#d59a2c"][k % 3]).turn(78, 0, 0).move(x, .125, .055))
    for k in range(5): x = -w / 2 + .13 + k * (w - .26) / 4; q.append(plate(.088, "#efe6d2").paint(lambda v: (np.hypot(v[:, 0], v[:, 2]) > .066) * .9, ["#5f8f4a", "#8a5a9a", "#c9667a"][k % 3]).turn(78, 0, 0).move(x, .455, .055))
    for k, c2 in enumerate(("#c0483a", "#e8c45a", "#5f9a5a", "#3f86a8", "#8a5a9a")): x = -w / 2 + .12 + k * (w - .24) / 4; m = mug(.036, .07, c2); m.c = np.where(m.t[:, None] > .5, hexc(c2)[None] * m.c, m.c); q += [m.turn(0, 60, 0).turn(0, 0, 90 + 12).move(x + .02, -.075, .10), tube([(x, 0, .10), (x, -.03, .10), (x + .015, -.035, .10)], .004, 4, BRASS, "metal")]
    return join(q)
def chair(c=BERRY, h=.42):
    """A painted farmhouse chair with a heart in its back."""
    o = dict(c=c, **PO); q = [box(.38, .035, .36, .014, (2, 1, 2), at=(0, h - .035, 0), base=True, **o)] + [beam((sx * .15, 0, .14), (sx * .145, h - .03, .13), .032, .032, .008, 3, **o) for sx in (-1, 1)] + [beam((sx * .155, 0, -.17), (sx * .165, h + .44, -.20), .034, .034, .008, 5, **o) for sx in (-1, 1)]
    hl = cutout([(-.15, 0), (.15, 0), (.165, .10), (.10, .165), (0, .15), (-.10, .165), (-.165, .10)], .026, .008, **o).move(0, h + .29, -.193); q += [hl, cutout(heart(.040), .008, .002, c="#efe3c8", kind="paint").move(0, h + .37, -.176), box(.29, .04, .02, .006, (2, 1, 1), at=(0, h + .12, -.183), base=True, **o)] + [tube([(x, h + .15, -.183), (x, h + .30, -.192)], .010, 6, c, "paint", .3) for x in (-.08, 0, .08)]
    q += [tube([(-.15, .16, 0), (.15, .16, 0)], .012, 6, c, "paint", .3)] + [tube([(s * .152, .16, -.17), (s * .15, .16, .14)], .012, 6, c, "paint", .3) for s in (-1, 1)] + [cushion(.33, .05, .32, "#efe3c8", GINGHAM, seg=6).move(0, h, 0)]; return join(q)
def stool(h=.44, c=MUSTARD, r=.15): return turned([(r * .95, 0), (r, .012), (r * .98, .03), (r * .8, .038), (0, .034)], 18, c=c, gloss=.35).move(0, h - .036, 0) + join([tube([(sin(a) * r * 1.02, 0, cos(a) * r * 1.02), (sin(a) * r * .62, h - .03, cos(a) * r * .62)], .013, 7, WALNUT, "wood", .4) for a in np.radians((45, 135, 225, 315))]) + tube([(sin(a) * r * .86, h * .38, cos(a) * r * .86) for a in np.linspace(0, 2 * pi, 17)[:-1]], .009, 5, WALNUT, "wood", closed=True)
def pantry(w=.86, h=1.92, d=.36, c="#5f8f6a"):
    """An open cupboard full of jars, with a frilled shelf edge."""
    o = dict(c=c, **PO); q = [box(w, h, .02, .003, (3, 5, 1), c=shade(c, .62), at=(0, 0, -d / 2 + .01), base=True, kind="paint", par=.3)] + [box(.034, h, d, .008, (1, 5, 1), at=(s * (w / 2 - .017), 0, 0), base=True, **o) for s in (-1, 1)] + [scallop(w + .06, .20, 5, .35, c=c).move(0, h + .03, d / 2 - .02), box(w + .06, .04, d + .04, .010, (3, 1, 1), at=(0, h, 0), base=True, **o)]
    for y in (.08, .46, .82, 1.16, 1.50): q += [box(w - .03, .026, d - .02, .005, (3, 1, 1), c="#c79a62", at=(0, y, .0), base=True, gloss=.3), sheet([[(x, y + .012 - .045 - .018 * abs(sin(x * 30)), d / 2 - .004) for x in np.linspace(-w / 2 + .04, w / 2 - .04, 27)], [(x, y + .018, d / 2 - .006) for x in np.linspace(-w / 2 + .04, w / 2 - .04, 27)]], c="#efe6d2", kind="cloth", two=True).flag(NOCAST)]
    return join(q)
def griddle(r=.13): return turned([(r * .86, 0), (r, .035), (r * 1.03, .036), (r * .88, .008), (0, .008)], 22, c="#2f2f38", kind="metal", cap=False).flag(TWO) + beam((0, .03, r), (0, .055, r + .22), .028, .014, .005, 2, c=HONEY, wonk=0)
def pancake(r=.10): m = turned(soft([(r * .7, 0), (r * .98, .004), (r, .009), (r * .8, .013), (0, .012)], 7), 18, c="#e0a552", gloss=.15, cap=False); m.paint(lambda v: smooth(r * .86, r * .4, np.hypot(v[:, 0], v[:, 2])) * .55 * (.6 + .8 * noise(v, 30, 4)), "#b06a2a"); return m.paint(lambda v: (np.hypot(v[:, 0], v[:, 2]) > r * .9) * .5, "#f0cf8a")

# --- Living room ----------------------------------------------------------------------------------------------
def sofa(w=1.96, tris=6400, c="#2f6f78"):
    """Big enough for everybody. The seat is .40 high; the three seat cushions come separately."""
    def f(p):
        b, W = S.box, w / 2; d = hx(shade(c, .86)); p.add(b((0, .20, .0), [W - .10, .10, .36], .06), "a", .02); p.add(b((0, .60, -.30), [W - .12, .28, .10], .09).turned(S.rot(-8), (0, .3, -.3)), "a", .04)
        for x in (-.60, 0, .60): p.add(S.ball((x * w / 1.96, .80, -.33), [.34, .17, .10]), "a", .08)
        for s in (-1, 1): p.add(S.limb((s * (W - .09), .52, -.30), (s * (W - .09), .52, .30), .115, .115), "a", .04); p.add(b((s * (W - .09), .30, .0), [.075, .20, .36], .05), "a", .03); p.add(S.ball((s * (W - .09), .52, .335), [.118, .118, .035]), "a", .012, color=d)
    q = [carved(f, tris, 120, kind="velvet", c=c)] + [orb((.022, .022, .012), 8, 5, "#dcb04a", "metal", at=(s * (w / 2 - .09), .52, .372)) for s in (-1, 1)] + [feet((-w / 2 + .14, w / 2 - .14), (-.28, .28), .034, .12)]
    q.append(tube([(x, .105, .365) for x in np.linspace(-w / 2 + .16, w / 2 - .16, 24)], .012, 5, "#dcb04a", "rope")); return join(q)
def seatpad(w=.58, d=.60, h=.17, c="#38808a"): return cushion(w, h, d, c, kind="velvet", seg=8, piping="#dcb04a", puff=1.02)
def hearth(w=1.36, h=1.18):
    """An open fireplace, white brick with a painted mantelpiece; it burns at (0, .22, -.02)."""
    q = [box(w + .30, .06, .74, .014, (4, 1, 2), c="#8f8a84", kind="stone", at=(0, 0, .16), base=True)]; bw = .30; o = dict(c="#cfc3ae", kind="plain")
    def brick(x0, x1, y0, y1, z, dd=.30):
        out = []; y = y0; k = 0
        while y < y1 - .01:
            x = x0 - (.12 if k % 2 else 0)
            while x < x1 - .005:
                a, b = max(x, x0), min(x + .24, x1)
                if b - a > .03: out.append(box(b - a - .010, .078, dd, .008, c=vary("#b8624a", .13, .03), kind="stone", at=((a + b) / 2, y, z), base=True))
                x += .24
            y += .088; k += 1
        return out
    q += brick(-w / 2, -w / 2 + bw, .06, .88, .0) + brick(w / 2 - bw, w / 2, .06, .88, .0) + brick(-w / 2, w / 2, .80, h - .08, .0); q += [box(w - .02, h - .12, .04, .004, (4, 4, 1), c="#8f8478", kind="plain", at=(0, .05, -.16), base=True), box(w - .02, .80, .02, .002, (4, 4, 1), c="#2a2322", kind="stone", at=(0, .06, -.13), base=True)]
    q += [box(w + .26, .075, .44, .018, (5, 1, 1), c="#efe3c8", at=(0, h - .02, .05), base=True, **PO), box(w + .14, .05, .38, .012, (5, 1, 1), c="#d9ccb0", at=(0, h - .07, .03), base=True, **PO)] + [cutout([(0, 0), (.16, 0), (.15, -.04), (.05, -.10), (0, -.22)], .10, .012, c="#efe3c8", **PO).turn(0, -90).move(x, h - .07, .14) for x in (-w / 2 + .12, w / 2 - .12)]
    q += [cutout(heart(.05), .014, .003, c="#c0483a", kind="paint", par=.5).move(0, h - .20, .158)] + [turned([(.02, .06), (.026, .08), (.014, .12), (.014, .34), (.022, .36), (.026, .40), (0, .43)], 9, c=BRASS, kind="metal").move(x, 0, .27) for x in (-.27, .27)] + [tube([(-.27, .30, .27), (.27, .30, .27)], .010, 6, BRASS, "metal")]
    q += [log(.44, .05).turn(0, 12).move(-.02, .12, .0), log(.40, .045).turn(0, -22).move(.05, .13, .10), log(.36, .042).turn(0, 40, 8).move(0, .20, .05)]
    for x, z, r in ((-.17, .05, .030), (-.10, .13, .024), (-.03, .03, .034), (.05, .14, .026), (.12, .06, .030), (.19, .10, .022), (.01, .17, .020)): q.append(orb((r * 1.3, r * .8, r), 7, 5, "#ffffff", "glow", at=(x, .085, z), lump=.2).kind("glow", None, 1 / 255).flag(GHOST | NOCAST)) # embers; the flames are drawn in the game
    return join(q)
def bookcase(w=1.10, h=1.75, d=.30, c="#8a4f2c", rows=4):
    o = dict(c=c, kind="wood", gloss=.35); q = [box(w, h, .02, .003, (3, 5, 1), c="#5a3420", kind="wood", at=(0, 0, -d / 2 + .01), base=True)] + [box(.036, h, d, .008, (1, 5, 1), at=(s * (w / 2 - .018), 0, 0), base=True, **o) for s in (-1, 1)] + [box(w + .05, .045, d + .04, .012, (3, 1, 1), at=(0, h, 0), base=True, **o), scallop(w * .94, .15, 5, .4, c="#9a5a32").kind("wood", .35).move(0, h + .04, d / 2 - .05)]
    H = (h - .06) / rows; q += [box(w - .04, .028, d - .02, .005, (3, 1, 1), c="#a5683a", at=(0, .05 + H * j - .028, 0), base=True, gloss=.35) for j in range(rows)] + [box(w, .055, d, .006, (3, 1, 1), at=(0, 0, 0), base=True, **o)]
    return join(q), [.05 + H * j for j in range(rows)], H - .028
BOOKS = ["#a93b2f", "#2f5f86", "#5f7f45", "#d59a2c", "#6a4a7a", "#2f7a74", "#c9667a", "#8a5a32", "#e0c48a", "#3f7fa8"]
def footstool(c="#c0483a", pattern=GINGHAM, r=.24, h=.30): return pouf(r, h, c, pattern, 20, button="#e6dcc4")
def lowtable(w=.92, d=.56, h=.34):
    """A round-cornered sofa table with a tray's edge."""
    return cutout(rounded(w, d, .20, 7), .04, .014, c="#a9713c", gloss=.55, kind="wood").turn(-90).move(0, h - .02, d / 2) + join([turned(soft([(.020, 0), (.030, .04), (.020, .12), (.028, .22), (.034, h - .04)], 9), 9, c=WALNUT, gloss=.45).move(sx * (w / 2 - .16), 0, sz * (d / 2 - .13)) for sx in (-1, 1) for sz in (-1, 1)])

# --- Bathroom -------------------------------------------------------------------------------------------------
def bathtub(L=1.62, W=.72, h=.60):
    """On lion's feet, taps at the left end. The water is at y = .47."""
    def ring(k, y, n=34):
        a = np.linspace(0, 2 * pi, n + 1)[:-1]; c, s_ = np.cos(a), np.sin(a); return np.stack([np.sign(c) * np.abs(c) ** .62 * L / 2 * k[0], np.full(n, y) + (0 if y < h - .02 else .055 * np.clip(np.abs(c) - .55, 0, 1) ** 1.2 * 2), np.sign(s_) * np.abs(s_) ** .72 * W / 2 * k[1]], 1)
    def wall(rows, **o): P = np.stack([np.concatenate([r, r[:1]]) for r in rows]); return sheet(P, two=False, **o)
    out = wall([ring(k, y) for k, y in (((.70, .62), .13), ((.86, .80), .17), ((.94, .92), .28), ((.965, .95), .42), ((.98, .97), h - .05))], c="#5aa0b4", kind="plain", gloss=.85); rim = wall([ring(k, y) for k, y in (((.98, .97), h - .05), ((1.05, 1.08), h - .02), ((1.075, 1.11), h + .002), ((1.05, 1.08), h + .022), ((.99, .99), h + .018), ((.95, .93), h - .01))], c="#f2ede0", kind="plain", gloss=.9)
    inn = wall([ring(k, y) for k, y in (((.95, .93), h - .01), ((.90, .87), .40), ((.84, .78), .24), ((.60, .5), .18), ((.01, .01), .175))], c="#f2ede0", kind="plain", gloss=.85); q = [out, rim, inn]
    if (out.n[:, 0] * out.v[:, 0]).sum() < 0: q = [m.flip() for m in q]
    for sx in (-1, 1):
        for sz in (-1, 1): q += [carved(lambda p: (p.add(S.limb((0, .16, 0), (0, .05, .03), .045, .034), "a", .03), p.add(S.ball((0, .026, .05), [.045, .026, .05]), "a", .02)), 160, 32, kind="metal", c="#c79a3e").turn(0, 0 if sz > 0 else 180, 0).move(sx * L * .33, 0, sz * W * .30)]
    q += [tube(curve([(-L / 2 - .10, .0, 0), (-L / 2 - .10, .62, 0), (-L / 2 - .08, .78, 0), (-L / 2 + .04, .80, 0), (-L / 2 + .08, .74, 0)], .06), .017, 8, BRASS, "metal")] + [join([turned([(.022, 0), (.018, .05), (.026, .06)], 9, c=BRASS, kind="metal").turn(0, 0, 90).move(-L / 2 - .10, .60, s * .10), tube([(-L / 2 - .17, .60 - .04, s * .10), (-L / 2 - .17, .60 + .04, s * .10)], .010, 6, "#d9534a" if s > 0 else "#4a86c0", gloss=.7)]) for s in (-1, 1)] + [tube([(-L / 2 - .10, .60, -.10), (-L / 2 - .10, .60, .10)], .014, 7, BRASS, "metal")]
    return join(q)
def basin(w=.60, h=.80, d=.44):
    """Washbasin on a foot, facing +z."""
    b = turned(soft([(.05, h - .22), (.16, h - .19), (.26, h - .10), (.30, h - .02), (.31, h), (.29, h + .005), (.24, h - .04), (.14, h - .10), (0, h - .115)], 18), 26, c="#f2ede0", kind="plain", gloss=.9, cap=False).size(w / .62, 1, d / .62); q = [b, turned(soft([(.15, 0), (.15, .03), (.08, .10), (.07, .35), (.09, h - .22), (.13, h - .16)], 14), 18, c="#f2ede0", kind="plain", gloss=.9), box(w * .96, .035, .13, .012, (3, 1, 1), c="#f2ede0", kind="plain", gloss=.9, at=(0, h - .02, -d / 2 - .02), base=True)]
    q += [tube(curve([(0, h, -d / 2 + .0), (0, h + .13, -d / 2 + .0), (0, h + .17, -d / 2 + .06), (0, h + .13, -d / 2 + .11)], .03), .013, 8, BRASS, "metal")] + [join([turned([(.016, 0), (.013, .035), (.02, .042)], 9, c=BRASS, kind="metal").move(s * .14, h + .012, -d / 2), tube([(s * .14 - .03, h + .06, -d / 2), (s * .14 + .03, h + .06, -d / 2)], .008, 6, "#d9534a" if s > 0 else "#4a86c0", gloss=.7)]) for s in (-1, 1)] + [turned([(.028, 0), (0, .002)], 10, c="#6a6a72", kind="metal", cap=False).move(0, h - .112, 0)]
    return join(q)
def toilet():
    """With a cistern under the ceiling and a chain. The seat is .40 high; returns the still part, the lid (hinge at (0, .41, -.16)) and the handle on the chain (from (.20, 1.82, -.28))."""
    W = "#f2ede0"; q = [turned(soft([(.13, 0), (.13, .03), (.10, .10), (.09, .18), (.15, .28), (.20, .36), (.205, .385), (.18, .39), (.15, .36), (.08, .26), (0, .24)], 20), 26, c=W, kind="plain", gloss=.9, cap=False).size(.98, 1, 1.18).move(0, 0, .04), box(.24, .30, .16, .03, (2, 2, 1), c=W, kind="plain", gloss=.9, at=(0, .08, -.22), base=True)]
    ring = lambda y, c, k=1: tube([(cos(t) * .175 * k, y, .04 + sin(t) * .21 * k) for t in np.linspace(0, 2 * pi, 27)[:-1]], .026, 8, c, "wood", .55, flat=(1, .62), closed=True); q += [ring(.40, "#a9713c")]; q += [turned([(.11, .30), (0, .301)], 16, c="#7fc0cc", gloss=.95, cap=False).move(0, 0, .05)]
    lid = cutout([(cos(t) * .195, sin(t) * .23) for t in np.linspace(0, 2 * pi, 27)[:-1]], .028, .010, c="#a9713c", kind="wood", gloss=.55).turn(-90).move(0, .43, .05) + cutout(heart(.05), .010, .002, c="#efe3c8", kind="paint").turn(-90).move(0, .449, .07) + join([box(.03, .03, .05, .008, c=BRASS, kind="metal", at=(s * .09, .418, -.17)) for s in (-1, 1)])
    q += [tube([(0, .34, -.27), (0, 1.0, -.29), (0, 1.80, -.29)], .026, 9, "#d8d2c2", "plain", .8)] + [turned([(.03, 0), (.038, .01), (.038, .03), (.03, .04)], 10, c=BRASS, kind="metal").move(0, y, -.285) for y in (.62, 1.30)] + [box(.54, .30, .24, .035, (3, 2, 2), c="#5aa0b4", kind="plain", gloss=.85, at=(0, 1.80, -.24), base=True), box(.58, .035, .27, .014, (3, 1, 1), c="#f2ede0", kind="plain", gloss=.85, at=(0, 2.10, -.24), base=True), box(.30, .05, .03, .008, c=BRASS, kind="metal", at=(.13, 2.03, -.10))] + [art("i2", .16).move(0, 1.87, -.1175)]
    chain = tube([(.20, 1.82, -.10), (.20, 1.28, -.10)], .005, 4, BRASS, "metal", cap=False, bump=lambda u, a: .7 + .9 * abs(sin(u * 120))) + turned(soft([(.006, 0), (.022, .02), (.018, .06), (.024, .085), (.010, .11)], 9), 10, c="#efe3c8", kind="paint", gloss=.5).move(.20, 1.18, -.10)
    return join(q), lid, chain
def laundry(r=.24, h=.46): return basket(r, h, 0, "#c99a5a", 22) + cloth([[(sin(a) * r * k, h * (1.0 + .12 * (1 - k)) + .02 * sin(a * 3 + k * 9), cos(a) * r * k) for a in np.linspace(0, 2 * pi, 15)] for k in (.98, .7, .4, .01)][::-1], "#c9667a", STRIPE) + cloth([[(r * .5 + u * .15, h * 1.02 - max(0, v - .3) * .35, r * .55 + v * .26 + .01 * sin(u * 20)) for u in np.linspace(-1, 1, 5)] for v in np.linspace(1, 0, 6)], "#3f86a8", DOTS)
def rollholder(): return turned([(.055, 0), (.055, .10)], 16, c="#f4efe2", kind="paper").turn(0, 0, 90).move(.05, 0, .07) + tube([(-.08, .0, .07), (.08, 0, .07)], .008, 6, BRASS, "metal") + join([tube([(s * .08, 0, .07), (s * .08, .03, .0)], .008, 6, BRASS, "metal") for s in (-1, 1)])

# --- Bedrooms ---------------------------------------------------------------------------------------------------
def brassbed(L=1.98, W=1.16, h=.42):
    """Lies along x with its head at -x: a frame of brass with balls, mattress and pillow. Returns the frame and the pillow; the quilt is made in place."""
    q = []; B = "#d0a040"
    for x, H, n in ((-L / 2, 1.22, 5), (L / 2, .86, 5)):
        a = np.linspace(-1, 1, 13); top_ = [(x, H - .16 * abs(t) ** 2.2, t * W / 2) for t in a]; q += [tube([(x, 0, s * W / 2), (x, H - .16, s * W / 2)], .026, 10, B, "metal") for s in (-1, 1)] + [orb(.045, 12, 8, B, "metal", at=(x, H - .12, s * W / 2)) for s in (-1, 1)] + [tube(top_, .020, 8, B, "metal"), tube([(x, .40, -W / 2), (x, .40, W / 2)], .015, 7, B, "metal")]
        q += [tube([(x, .40, t * W / 2), (x, H - .16 * abs(t) ** 2.2, t * W / 2)], .010, 6, B, "metal") for t in np.linspace(-1, 1, n + 2)[1:-1]] + [cutout(heart(.075), .018, .005, c="#c0483a", kind="plain", gloss=.6).turn(0, 90).move(x, (H + .40) / 2 + .04, 0)]
    q += [box(L - .04, .08, W - .04, .02, (4, 1, 2), c="#7a4b28", at=(0, .24, 0)), box(L - .08, .17, W - .06, .06, (6, 1, 4), c="#efe6d2", kind="cloth", at=(0, .355, 0))]
    p = cushion(.46, .17, .82, "#f2ebda", kind="cloth", seg=9, piping="#c9667a").turn(0, 0, -16).move(-L / 2 + .30, .44, 0); return join(q), p
def quilt(L=1.34, W=1.30, y=.45, drop=.24, c="#ffffff", pattern=PATCH, belly=.17, nx=17, nz=15):
    """Lies over somebody, hanging down on both sides; u runs along the bed (x), and the game lets it breathe."""
    P = []
    for i in range(nz):
        v = -1 + 2 * i / (nz - 1); z = v * (W / 2 - .02) if abs(v) < .82 else np.sign(v) * (W / 2 - .02 + .02 * (abs(v) - .82) / .18); d = max(0, abs(v) - .82) / .18 * drop; row = []
        for k in range(nx): u = k / (nx - 1); x = u * L; b = belly * np.exp(-((v / .52) ** 2) * 1.6) * (.72 + .28 * np.exp(-((u - .28) / .24) ** 2)) * (1 - smooth(.86, 1., u) * .8) if belly else 0; row.append((x, y + b - d + .010 * sin(x * 11 + z * 7), z + (.012 * sin(x * 13) if d else 0)))
        P.append(row)
    m = sheet(np.array(P), c=c, kind="cloth", par=pattern, two=True); m.uv = np.stack([m.v[:, 0], m.v[:, 2] + (m.v[:, 1] - y) * np.sign(m.v[:, 2]) * -1], 1).astype(np.float32); return m if m.n[:, 1].mean() > 0 else m.flip()
def nightstand(w=.42, h=.50, d=.36, c="#c9667a"):
    o = dict(c=c, **PO); return box(w, h - .12, d, .012, (2, 2, 1), at=(0, .10, 0), base=True, **o) + box(w + .05, .035, d + .05, .012, (2, 1, 1), c="#efe3c8", at=(0, h - .035, 0), base=True, **PO) + join([box(w - .06, .13, .02, .006, (2, 1, 1), c=shade(c, 1.12), at=(0, y, d / 2 + .006), base=True, **PO) + knob(0, y + .065, d / 2 + .034, .014) for y in (.13, .29)]) + feet((-w / 2 + .05, w / 2 - .05), (-d / 2 + .05, d / 2 - .05), .022, .11)
def teeth(r=.030):
    """Mormor's other teeth. Returns the lower half (with nothing under it) and the upper half; the hinge is at the back."""
    def half(s): a = np.linspace(-1.35, 1.35, 9); return tube([(sin(t) * r, 0, cos(t) * r - r * .3) for t in a], .010, 7, "#d9707a", gloss=.6, flat=(1, .8)) + join([box(.0078, .0125, .006, .002, c="#fbf6ea", kind="plain", gloss=.8, at=(sin(t) * r, s * .010, cos(t) * r - r * .3)).turn(0, np.degrees(t) * 0) for t in a[1:-1]])
    return half(1), half(-1)
def tumbler(r=.040, h=.095): return turned([(r * .85, 0), (r, h), (r * .95, h), (r * .8, .008), (0, .008)], 16, c="#cfeaf0", kind="glass", par=.10, cap=False).flag(GLASS | GHOST | NOCAST)
def vanity(w=.92, h=.62, d=.40, c="#d9a0a8"):
    """A dressing table with a round looking glass."""
    o = dict(c=c, **PO); q = [box(w, .16, d, .014, (3, 1, 1), at=(0, h - .19, 0), base=True, **o), box(w + .05, .035, d + .04, .014, (3, 1, 1), c="#efe3c8", at=(0, h - .035, 0), base=True, **PO)] + [box(w / 2 - .06, .11, .02, .006, c=shade(c, 1.1), at=(s * w / 4, h - .165, d / 2 + .004), base=True, **PO) + knob(s * w / 4, h - .11, d / 2 + .030, .013) for s in (-1, 1)] + [tube(curve([(sx * (w / 2 - .05), h - .18, sz * (d / 2 - .05)), (sx * (w / 2 - .02), h * .42, sz * (d / 2 - .02)), (sx * (w / 2 - .07), 0, sz * (d / 2 - .06))], .08), [.032, .018], 8, c, "paint", .3) for sx in (-1, 1) for sz in (-1, 1)]
    q += [tube([(cos(t) * .22, h + .30 + sin(t) * .24, -d / 2 + .05) for t in np.linspace(0, 2 * pi, 29)[:-1]], .022, 8, "#dcb04a", "metal", closed=True), cutout([(cos(t) * .21, h + .30 + sin(t) * .23) for t in np.linspace(0, 2 * pi, 29)[:-1]], .008, .002, c="#c4d4d8", kind="metal", gloss=1).move(0, 0, -d / 2 + .045), tube([(-.24, h, -d / 2 + .05), (-.25, h + .30, -d / 2 + .05)], .014, 7, "#dcb04a", "metal"), tube([(.24, h, -d / 2 + .05), (.25, h + .30, -d / 2 + .05)], .014, 7, "#dcb04a", "metal")]
    return join(q)
def slipper_(c="#c9667a"): return turned(soft([(.0, 0), (.040, .004), (.045, .02), (.040, .026), (0, .02)], 8), 14, c=c, kind="cloth").size(.9, 1, 1.7) + orb((.040, .035, .055), 10, 7, c, "cloth", at=(0, .018, .030), bottom=90) + orb(.018, 7, 5, "#efe6d2", "knit", at=(0, .056, .040), lump=.2)
def rocker(c="#5f8f6a"):
    """Rocking chair with a crocheted cushion."""
    o = dict(c=c, **PO); q = [box(.46, .035, .44, .014, (2, 1, 2), at=(0, .36, 0), base=True, **o)]
    for s in (-1, 1): q += [tube([(s * .21, .035 + .11 * (t ** 2) * 1.1, t * .42) for t in np.linspace(-1, 1, 11)], .018, 7, c, "paint", .3), beam((s * .20, .05, .19), (s * .20, .60, .19), .032, .032, .008, 4, **o), beam((s * .20, .05, -.19), (s * .21, 1.08, -.30), .034, .034, .008, 6, **o), beam((s * .20, .60, .21), (s * .205, .62, -.24), .05, .028, .010, 3, **o)]
    q += [cutout([(-.21, 0), (.21, 0), (.21, .08), (.10, .16), (0, .13), (-.10, .16), (-.21, .08)], .026, .008, **o).turn(-6).move(0, .96, -.29)] + [tube([(x, .40, -.21), (x, .98, -.285)], .010, 6, c, "paint", .3) for x in (-.13, -.065, 0, .065, .13)] + [cushion(.42, .08, .40, "#e0a83a", kind="knit", seg=7, piping="#c0483a").move(0, .385, .01)]; return join(q)
def trunk_(w=.74, h=.40, d=.44):
    """An old travelling chest with brass corners. Returns the chest and its lid (hinge at (0, h, -d/2))."""
    L = "#7a4a2c"; q = [box(w, h, d, .012, (3, 2, 2), c=L, kind="cloth", base=True)] + [box(.045, h + .004, d + .012, .004, (1, 2, 1), c="#c08a4a", kind="wood", at=(x, 0, 0), base=True) for x in (-w * .28, w * .28)] + [orb(.028, 8, 6, BRASS, "metal", at=(sx * (w / 2 - .012), y, d / 2 - .012)) for sx in (-1, 1) for y in (.03, h - .03)] + [box(.09, .10, .02, .006, c=BRASS, kind="metal", at=(0, h - .10, d / 2 + .006), base=True), box(w - .06, .01, d - .06, .001, c="#2a1a14", at=(0, h - .006, 0), base=True)]
    a = np.linspace(0, pi, 9); lid = sheet([[(x, .13 * sin(t), d / 2 - cos(t) * -d / 2 - d / 2) for t in a] for x in np.linspace(-w / 2, w / 2, 4)], c=L, kind="cloth", two=True); lid = lid if lid.n[:, 1].mean() > 0 else lid.flip(); lid = lid + join([cutout([(cos(t) * d / 2, sin(t) * .13) for t in a], .012, .002, c=L, kind="cloth").turn(0, 90).move(s * w / 2, 0, 0) for s in (-1, 1)]) + join([sheet([[(x + e, .135 * sin(t), cos(t) * d / 2 * 1.01) for t in a] for e in (-.022, .022)], c="#c08a4a", kind="wood", two=True) for x in (-w * .28, w * .28)])
    return join(q), lid.move(0, h, 0)
def telescope():
    """On three legs, looking up and out through the window at -z. The eyepiece is at (0, .86, .30)."""
    q = [tube([(sin(a) * .26, 0, cos(a) * .26), (sin(a) * .02, .74, cos(a) * .02)], .014, 7, WALNUT, "wood", .4) for a in np.radians((0, 120, 240))] + [turned([(.03, .72), (.036, .76), (.02, .80)], 10, c=BRASS, kind="metal")]
    t = turned([(.026, -.36), (.028, -.30), (.036, -.28), (.036, .02), (.046, .04), (.046, .34), (.054, .36), (.054, .42), (.046, .42)], 16, c="#b5402f", kind="plain", gloss=.7) + join([turned([(r, y), (r + .005, y + .012), (r, y + .024)], 16, c=BRASS, kind="metal", cap=False) for r, y in ((.037, -.285), (.047, .035), (.055, .37), (.028, -.36))]); return join(q) + t.turn(-68, 0, 0).move(0, .84, .0)
def treebed(L=1.90, W=.92, h=1.18):
    """A bed up in a tree: lies along x, its floor h above the ground; four trunks with branches carry it.
    Returns wood, leaves, the places for little lamps. The ladder stands in front at x = -.55; the slide leaves at -x."""
    import homes
    q, lv, lamps = [], [], []; B = "#8a6242"
    for sx, sz, H, r in ((-1, -1, 2.35, .075), (1, -1, 2.75, .10), (-1, 1, h + .52, .065), (1, 1, h + .56, .07)):
        x, z = sx * (L / 2 - .01), sz * (W / 2 - .01); p = curve([(x + sx * .05, 0, z + sz * .04), (x, .35, z), (x + sx * .025, h * .8, z), (x - sx * .02, h + .30, z + .02), (x + sx * .03, H, z)], .16); q.append(tube(p, [r * 1.35, r, r * .92, r * .8], 9, vary(B, .06), "bark", bump=lambda u, a: 1 + .10 * np.sin(a * 5 + u * 9)))
        for k in range(3): a = k * 2.1 + sx; q.append(tube(curve([(x + sx * .03, .10, z), (x + sin(a) * .12, .035, z + cos(a) * .12), (x + sin(a) * .20, .0, z + cos(a) * .20)], .06), [r * .6, r * .2], 6, B, "bark"))
        if H > 2: # a crown with leaves, over the bed
            tip = np.array(p[-1])
            for k, (dx, dy, dz) in enumerate(((-.62 * sx, .22, .10), (.10 * sx, .34, .34), (-.30 * sx, .40, .42), (-.95 * sx, .02, .25), (.24 * sx, .10, .12))):
                e = tip + np.array([dx, dy, dz]); m = (tip + e) / 2 + np.array([0, .10, 0]); q.append(tube(curve([tip - [0, .14, 0], m, e], .12), [r * .55, r * .16], 6, B, "bark"))
                for j in range(3): c_ = m + (e - m) * (.35 + .4 * j); lv.append(bush(26, .24, .20, pick(["#6f9a4a", "#5f8f3f", "#86ab50"]), .11, .075, up=.5, kind="leaf").move(*(c_ - [0, .10, 0])))
                lamps.append(tuple(e + [0, -.12, .06]))
    o = dict(kind="wood", gloss=.35); q += [box(L, .07, W, .016, (6, 1, 3), c="#b9834a", at=(0, h - .035, 0), **o)] + [beam((-L / 2, h + y, W / 2), (L / 2, h + y, W / 2), .045, .085, .014, 8, c="#c08d55", kind="wood", gloss=.3, wonk=.010) for y in (.16, .32)] + [beam((-L / 2, h + y, -W / 2), (L / 2, h + y, -W / 2), .045, .085, .014, 8, c="#b9834a", kind="wood", gloss=.3, wonk=.010) for y in (.16, .34)] + [beam((L / 2, h + y, -W / 2), (L / 2, h + y, W / 2), .045, .085, .014, 5, c="#c08d55", kind="wood", gloss=.3, wonk=.010) for y in (.16, .32, .48)]
    q += [box(L - .10, .15, W - .08, .05, (6, 1, 3), c="#efe6d2", kind="cloth", at=(0, h + .075, 0))]; return join(q), join(lv), lamps
def ladder_(h=1.18, w=.36, lean=.30, n=5, c="#c08d55"):
    """Leans against something h high, behind it."""
    q = [beam((s * w / 2, 0, lean), (s * w / 2, h + .30, -.05), .040, .052, .012, 6, c=c, gloss=.35) for s in (-1, 1)]; return join(q + [beam((-w / 2, y, lean + (-.05 - lean) * y / (h + .30)), (w / 2, y, lean + (-.05 - lean) * y / (h + .30)), .034, .052, .012, 2, c=RAIN[k % 7], **PO) for k, y in enumerate(np.linspace(.20, h - .04, n))])
RAIN = ["#c9423a", "#e08f2e", "#e6b93a", "#6fa04c", "#3f8fb0", "#6a62ae", "#b4559a"]
def slide(p0, p1, w=.46, c="#d9534a", n=16):
    """From p0 (its upper end) down to p1, with a soft landing. Returns the mesh and its middle line."""
    p0, p1 = np.array(p0, float), np.array(p1, float); t = np.linspace(0, 1, n); f = p1 - p0; h = f[1]; y = h * (np.clip((t - .10) / .72, 0, 1) ** 1.12 * (1 - .06 * smooth(.7, 1, t)) + .0); y = h * np.interp(t, [0, .10, .30, .62, .82, .93, 1], [0, .02, .26, .68, .93, .995, 1]); mid = np.stack([p0[0] + f[0] * t, p0[1] + y, p0[2] + f[2] * t], 1); d = np.array([f[0], 0, f[2]]); d /= np.linalg.norm(d); s_ = np.array([-d[2], 0, d[0]]); prof = [(-w / 2 - .03, .13), (-w / 2, .135), (-w / 2 + .02, .05), (-w / 2 + .07, .006), (0, -.004), (w / 2 - .07, .006), (w / 2 - .02, .05), (w / 2, .135), (w / 2 + .03, .13)]
    m = sheet([[p + s_ * a + [0, b, 0] for a, b in prof] for p in mid], c=c, kind="plain", gloss=.85, two=True); return (m if m.n[:, 1].mean() > 0 else m.flip()), mid
def desk(w=1.05, h=.56, d=.50, c="#e0b04c"):
    o = dict(c=c, **PO); return box(w, .04, d, .014, (4, 1, 2), c="#c08d55", at=(0, h - .04, 0), base=True, gloss=.45) + box(w - .10, .10, d - .08, .010, (3, 1, 1), at=(0, h - .14, 0), base=True, **o) + join([beam((sx * (w / 2 - .06), 0, sz * (d / 2 - .06)), (sx * (w / 2 - .07), h - .05, sz * (d / 2 - .07)), .045, .045, .012, 4, **o) for sx in (-1, 1) for sz in (-1, 1)]) + join([box(.34, .075, .018, .006, c=shade(c, 1.1), at=(x, h - .128, d / 2 - .032), base=True, **PO) + knob(x, h - .09, d / 2 - .010, .013, "#c0483a") for x in (-.22, .22)])
def crayons(n=9):
    q = [mug(.045, .085, "#3f86a8")]; q[0].c = np.where(q[0].t[:, None] > .5, hexc("#3f86a8")[None], q[0].c)
    for k in range(n): a = k * 2.4; q.append(turned([(.006, 0), (.006, .12), (.0015, .138)], 6, c=(RAIN + ["#7a4a2c", "#2a2430"])[k % 9], kind="paint", gloss=.3).turn(rnd(-16, 16), 0, rnd(-16, 16)).move(sin(a) * .018, .02, cos(a) * .018))
    return join(q)
def planets():
    """A mobile of paper planets, hanging from y = 0. Returns the mesh; turn it about y."""
    q = [tube([(0, 0, 0), (0, -.16, 0)], .003, 4, "#d8c08a", "rope")]; arms = [(0, .46, "#e8b83a", .085, -.44, 0), (72, .40, "#c9563f", .050, -.30, 0), (144, .48, "#4f8fc0", .060, -.54, 0), (216, .44, "#d9b27a", .070, -.36, 1), (288, .42, "#8f7ac0", .052, -.60, 0)]
    for a, r, c, k, y, ring in arms:
        x, z = sin(radians(a)) * r, cos(radians(a)) * r; q += [tube([(0, -.16, 0), (x, -.18, z)], .005, 5, HONEY, "wood"), tube([(x, -.18, z), (x, y + k, z)], .0025, 3, "#d8c08a", "rope"), orb(k, 14, 9, c, "paper", at=(x, y, z)).mottle(.25, 14)]
        if ring: q.append(turned([(k * 1.35, 0), (k * 1.75, .003), (k * 1.35, .006)], 20, c="#efe0b8", kind="paper", cap=False).flag(TWO).turn(18, 0, 12).move(x, y, z))
    return join(q + [cutout(star(.035), .006, .001, c="#f0c84a", kind="paper").move(x, y, z) for x, y, z in ((.12, -.34, .10), (-.16, -.48, -.06), (.05, -.62, -.12))])
def starrug(r=.95, c="#e8b83a"):
    p = star(r, 5, .56); a = np.concatenate([np.linspace(p[k], p[(k + 1) % len(p)], 5)[:-1] for k in range(len(p))]); rows = [np.stack([a[:, 0] * k, np.full(len(a), .014 if k < .99 else .003), a[:, 1] * k], 1) for k in (.01, .35, .6, .80, .93, 1.)]; m = sheet(np.stack([np.concatenate([q, q[:1]]) for q in rows]), c=c, kind="knit", two=False); m = m if m.n[:, 1].mean() > 0 else m.flip(); m.uv = m.v[:, [0, 2]].copy(); k = np.hypot(m.v[:, 0], m.v[:, 2]); return m.paint(lambda v: 0 * v[:, 0] + (np.abs(np.max(np.abs(v[:, [0, 2]]), 1)) < 0) * 1., c)
def souvenirs():
    """What the friends have given: one for each, about 16 cm tall. Order: muffin, mos, sol, boble, prut, fnug, horn."""
    T = [muffin("#e88aa8").size(1.9)]; T.append(orb((.055, .06, .05), 12, 8, "#7fae4c", "moss", at=(0, .055, 0), lump=.12) + turned(soft([(.010, .10), (.012, .13), (.034, .135), (.024, .16), (0, .168)], 8), 10, c="#c9423a", gloss=.5) + join([orb(.013, 7, 5, "#fbf6ea", gloss=.8, at=(s * .020, .075, .044)) + orb(.007, 6, 4, "#2a2430", gloss=.9, at=(s * .020, .075, .055)) for s in (-1, 1)]))
    T.append(cutout(star(.075, 12, .74), .024, .008, c="#f0bd34", kind="paint", gloss=.4).move(0, .078, 0) + orb((.045, .045, .020), 12, 7, "#f6cf52", gloss=.4, at=(0, .078, .010)) + join([orb(.008, 6, 4, "#2a2430", gloss=.9, at=(s * .016, .086, .030)) for s in (-1, 1)]))
    T.append(orb(.062, 16, 10, "#bfeaf0", "glass", par=.12, at=(0, .082, 0)).flag(GLASS | GHOST | NOCAST) + turned([(.045, 0), (.05, .012), (.034, .022), (0, .022)], 16, c="#2f7a74", gloss=.5) + orb((.026, .030, .024), 10, 7, "#4fc0b4", gloss=.6, at=(0, .072, 0)) + join([orb(.006, 6, 4, "#2a2430", gloss=.9, at=(s * .010, .080, .022)) for s in (-1, 1)]))
    T.append(turned(soft([(.050, 0), (.052, .008), (.030, .014), (.030, .058), (.0, .060)], 10), 16, c="#33313b", kind="cloth").size(1.15) + turned([(.0355, .018), (.0355, .032)], 16, c="#c0483a", kind="cloth", cap=False) + cutout([(-.030, .016), (0, .004), (.030, .016), (.030, -.016), (0, -.004), (-.030, -.016)], .012, .003, c="#c0483a", kind="cloth").move(0, .028, .052))
    T.append(join([orb(r, 11, 8, "#f2f6fb", "snow", at=(x, y, z)) for r, x, y, z in ((.050, 0, .046, 0), (.036, 0, .114, 0))]) + join([orb(.005, 5, 4, "#2a2430", at=(s * .012, .122, .033)) for s in (-1, 1)]) + turned([(.006, 0), (0, .026)], 6, c="#e8772a").turn(90).move(0, .113, .034) + tube([(cos(t) * .036, .084, sin(t) * .036) for t in np.linspace(0, 2 * pi, 13)[:-1]], .008, 5, "#c0483a", "knit", closed=True))
    T.append(turned([(.05, 0), (.054, .014), (.038, .024)], 14, c="#6a4a7a", gloss=.5) + tube(curve([(0, .02, 0), (.012, .08, 0), (-.018, .13, 0), (-.055, .15, 0)], .02), [.024, .017, .003], 10, "#efe3c8", gloss=.6) + cutout(star(.022), .008, .002, c="#f0c84a", kind="metal").move(.030, .11, .012)); return T

# --- Odds and ends for the whole house ---------------------------------------------------------------------------
def rows(x0, x1, n): return [x0 + (x1 - x0) * (i + .5) / n for i in range(n)]
def coat(c, h=.62, lining="#e6dcc4"):
    a = [(-.13, 0), (.13, 0), (.115, .66), (.20, .34), (.27, .38), (.17, .82), (.07, .93), (0, .90), (-.07, .93), (-.17, .82), (-.27, .38), (-.20, .34), (-.115, .66)]; m = cutout([(x * h * 1.25, y * h) for x, y in a], .085, .034, c=c, kind="cloth", gloss=.5); m.warp(lambda v: v + np.stack([0 * v[:, 0], 0 * v[:, 0], .016 * np.sin(v[:, 0] * 38) * (1 - v[:, 1] / h)], 1), 50)
    return m + cutout([(-.055 * h, .80 * h), (.055 * h, .80 * h), (.075 * h, 1.02 * h), (0, 1.13 * h), (-.075 * h, 1.02 * h)], .10, .04, c=shade(c, .92), kind="cloth", gloss=.5).move(0, 0, .012)
def ragrug(L, w, colours, row=.075):
    """Woven from everybody's old clothes: a stripe of each. Lies along z."""
    n = round(L / row); q = []
    for i in range(n): z0, z1 = L / 2 - i * row, L / 2 - (i + 1) * row; q.append(sheet([[(x + .012 * sin(z * 3), .010 + .004 * sin(x * 11 + z * 5), z) for x in np.linspace(-w / 2, w / 2, 6)] for z in (z0, z1)], c=vary(pick(colours) if i % 3 else "#e6dcc4", .08, .02), kind="knit", two=False))
    return join(q) + join([box(.012, .004, .07, .001, c="#e6dcc4", kind="rope", at=(x, .006, sz * (L / 2 + .03))) for x in np.linspace(-w / 2 + .02, w / 2 - .02, max(5, round(w / .055))) for sz in (-1, 1)])
def flatrug(w, d, code, r=.10, y=.014, kind="cloth", c="#ffffff", grid_=.30):
    """A carpet whose pattern is drawn in the game; code: which one. uv in metres from its middle."""
    xs, zs = np.linspace(-w / 2, w / 2, max(3, round(w / grid_)) + 1), np.linspace(-d / 2, d / 2, max(3, round(d / grid_)) + 1); m = sheet([[(x, y + .003 * sin(x * 7 + z * 5), z) for x in xs] for z in zs], c=c, kind=kind, par=code / 255, two=False); m = m if m.n[:, 1].mean() > 0 else m.flip(); m.uv = m.v[:, [0, 2]].copy(); e = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    return m + tube([(x, y * .5, z) for x, z in e], y * .62, 5, shade(c, .8) if c != "#ffffff" else "#8a3a34", "rope", closed=True, up=(0, 1, 0))
def tallclock(h=1.92, c="#8a4f2c"):
    """Grandfather clock. Returns the case, and pendulum with its hinge at (0, 1.30, .02), hands at (0, 1.52, .125)."""
    o = dict(c=c, kind="wood", gloss=.45); q = [box(.46, .30, .28, .014, (2, 1, 1), at=(0, 0, 0), base=True, **o), box(.36, .92, .025, .006, (1, 3, 1), at=(0, .30, -.10), base=True, **{**o, "c": "#4a2a1a"})] + [box(.05, .94, .24, .010, (1, 3, 1), at=(s_ * .165, .30, 0), base=True, **o) for s_ in (-1, 1)] + [box(.50, .045, .32, .012, (2, 1, 1), at=(0, y, 0), base=True, **o) for y in (.29, 1.24)] + [box(.44, .46, .24, .012, (2, 2, 1), at=(0, 1.28, 0), base=True, **o), box(.52, .05, .32, .014, (2, 1, 1), at=(0, 1.74, 0), base=True, **o), scallop(.50, .17, 3, .3, c="#9a5a32").kind("wood", .45).move(0, 1.78, .10)] + [orb(.030, 9, 6, BRASS, "metal", at=(s_ * .22, 1.83, .10)) for s_ in (-1, 1)] + [orb(.036, 10, 7, BRASS, "metal", at=(0, 1.985, .10))]
    d = turned([(.155, 0), (0, .001)], 26, cap=False, kind="picture").turn(90); x0, y0, x1, y1 = pictures.RECT["clock"]; d.uv = np.stack([(x0 + (d.v[:, 0] / .316 + .5) * (x1 - x0)) / 1024, (y0 + (.5 - d.v[:, 1] / .316) * (y1 - y0)) / 1024], 1).astype(np.float32); q += [d.move(0, 1.515, .1225), tube([(cos(t) * .158, 1.515 + sin(t) * .158, .124) for t in np.linspace(0, 2 * pi, 27)[:-1]], .014, 6, "#d8ab45", "metal", closed=True), cutout(heart(.04), .012, .003, c="#d8ab45", kind="metal").move(0, .15, .145)]
    pend = tube([(0, 0, 0), (0, -.66, 0)], .006, 5, BRASS, "metal") + turned([(0, -.010), (.072, -.008), (.080, 0), (.072, .008), (0, .010)], 18, c="#d8ab45", kind="metal").turn(90).move(0, -.70, 0); H_ = lambda l, w: cutout([(-w, -.02), (w, -.02), (w * .5, l * .7), (0, l), (-w * .5, l * .7)], .005, .001, c="#2a2026", kind="plain", gloss=.4)
    return join(q), pend, H_(.085, .011), H_(.130, .008).move(0, 0, .006)
def tablelamp(h=.38, r=.13, c="#e8b8b0", foot="#8fbcc4", glow=7, shadeglow=23):
    m = turned(soft([(.055, 0), (.060, .012), (.030, .03), (.050, .09), (.046, .13), (.016, .17), (.012, h - .12)], 13), 14, c=foot, gloss=.8) + bulb(.030, glow).move(0, h - .08, 0); q = turned(soft([(r, h - .14), (r * .86, h - .06), (r * .58, h + .02)], 6), 20, c=c, kind="lamp", par=shadeglow / 255, cap=False); q.fl[:] = TWO | GHOST | NOCAST; return m + q
def starlamp(r=.12, glow=5): return turned([(.06, 0), (.066, .012), (.03, .022), (.014, .04), (.014, .10)], 14, c=BRASS, kind="metal") + cutout(star(r, 5, .56), .09, .030, c="#ffe9a0", kind="glow", par=glow / 255).flag(GHOST | NOCAST).move(0, .10 + r * .80, 0)
def reglow(m, k, k2=None):
    """Lamps hang on numbers of their own here: bulb k, shade k2."""
    a, b = m.k == kit.KIND["glow"], m.k == kit.KIND["lamp"]; m.p[a] = k / 255; m.p[b] = (k if k2 is None else k2) / 255; return m
