"""Skymor: Tot's mother. In real metres: fourteen from side to side. From below and from behind she looks like any other big
summer cloud; it is when she turns round that one sees how kind she looks. Her lap is flat, because children sit on it."""
from sculpt import *
import sculpt
_simplify = sculpt.fast_simplification.simplify
def simplify(v, f, **o): u = float(np.ptp(v, 0).max()); v, f = _simplify(v / u, f, **o); return v * u, f
sculpt.fast_simplification.simplify = simplify  # its thresholds are absolute, so big shapes are shrunk first

m = Model("skymor")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, 1.6, 0)).joint("chest", "body", (0, 2.8, -.8)).joint("head", "chest", (0, 3.8, -.6))
m.pair("armL", "chest", (4.7, 2.7, .8)).pair("handL", "armL", (6.4, 1.8, 2.9)).pair("footL", "base", (3.2, .8, 1.6))
m.pair("puffL", "chest", (3.9, 3.3, -1.4)).pair("sideL", "body", (5.9, 1.9, -1.0)).joint("back", "body", (0, 3.0, -3.0)).joint("topA", "head", (-1.7, 6.2, -1.2)).joint("topB", "head", (1.9, 5.9, -1.2)).pair("curlL", "head", (2.5, 6.3, .5))
WHITE, UNDER, FACE = "#fbfaff", "#dfe5f4", "#fffaf6"
soul = Slide(("body", 1.4), ("chest", 2.7), ("head", 3.9))
c = m.part("cloud", WHITE, 9000, 132, fur=.42, trans=.5, soft=.8)
# Wide as a summer day: heaps upon heaps, none of them like another, and flat below
c.add(ball((0, 1.65, -.3), (6.9, 1.65, 3.3)), "body")
c.both(ball((5.7, 1.75, -1.0), (2.6, 1.75, 2.3)), "sideL", k=.36).both(ball((3.9, 3.3, -1.6), (2.7, 2.2, 2.1)), "puffL", k=.36)
c.add(ball((0, 4.55, -.9), (3.9, 3.0, 2.7)), "head", k=.5).add(ball((0, 3.1, -2.9), (4.8, 2.6, 2.0)), "back", k=.4)
c.add(ball((-1.75, 6.75, -1.3), (2.45, 1.95, 2.0)), "topA", k=.32).add(ball((1.95, 6.25, -1.4), (2.15, 1.75, 1.85)), "topB", k=.32).add(ball((-4.15, 5.05, -1.6), (1.75, 1.50, 1.65)), "puffR", k=.3).add(ball((4.35, 4.95, -1.8), (1.35, 1.15, 1.35)), "puffL", k=.3).add(ball((.35, 7.75, -1.7), (1.35, 1.05, 1.25)), "topA", k=.28)
c.both(ball((3.35, 1.25, 1.9), (2.7, 1.25, 2.0)), "body", k=.36).add(ball((0, 1.15, 2.7), (3.3, 1.12, 1.9)), "body", k=.4)
# Curls on both sides of her face
c.both(ball((2.75, 5.75, .55), (.95, .92, .85)), "curlL", k=.2).both(ball((3.15, 4.55, .55), (.88, .84, .80)), "curlL", k=.2).add(ball((-1.05, 6.95, .35), (1.05, .74, .78)), "topA", k=.22).add(ball((.85, 6.85, .30), (1.05, .70, .76)), "topB", k=.22)
c.both(limb((4.7, 2.8, .5), (6.3, 1.95, 2.7), 1.05, .92), "armL", k=.42).both(ball((6.45, 1.75, 3.1), (1.12, 1.0, 1.05)), "handL", k=.22)
c.cut(ball((0, 3.30, 2.9), (3.6, 1.25, 1.9)), .5)
c.paint(ball((0, 4.2, 1.8), (2.5, 1.9, 1.4)), FACE, .5, fur=.12)
for s in (1, -1): c.paint(ball((s * 1.28, 5.25, 1.45), (1.25, 1.30, 1.3)), FACE, .30, fur=.07)
c.paint(plane((0, 1, 0), .9), UNDER, 1.2)
p = m.part("mouthpatch", FACE, 1300, 72, kind="face", trans=.4)
p.add(ball((0, 3.96, .84), (1.85, .96, 1.02)), "head")
b = m.part("brows", "#8a97c4", 700, 60, kind="hair", fur=.09, trans=.2)
m.pair("browL", "head", (1.28, 6.65, 1.4)); b.both(tube([(.66, 6.72, 1.72), (1.28, 6.80, 1.64), (2.00, 6.50, 1.32)], [.085, .115, .07]), "browL")
for s in (1, -1): m.eye("head", (s * 1.28, 5.20, .94), 1.06, iris="#4a6fd0", iris2="#b8e4ff", ring="#233a80", lid="#e6e9f8", size=.86, pupil=.58, aim=(s * 4, -3), squash=(1, 1.08, .9))
# Lashes: she is a mother out of an old picture book
l = m.part("lashes", "#4c5a90", 1100, 90, kind="plain", soft=.03)
for i, a in enumerate((18, 40, 62)):
    q = np.radians(a); d = np.array((np.cos(q), np.sin(q)))
    A = np.array((1.28 + 1.00 * d[0], 5.20 + 1.09 * d[1], 1.36 - .10 * d[0])); B = np.array((1.28 + 1.34 * d[0], 5.20 + 1.36 * d[1] + .10, 1.52 - .1 * d[0]))
    l.both(tube([A, (A + B) / 2 + np.array((.02, -.05, .03)), B], [.075, .055, .022]), "head", k=0)
m.build("public/models/skymor.mdl")
