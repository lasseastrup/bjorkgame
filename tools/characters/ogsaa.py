"""Ogsaa: it can look like anybody, and nobody has ever seen what it looks like itself. White as the inside of a shell, with all
the colours one sees in there when one turns it; ears that hear everything others say; and a tail that is bigger than the rest of
it and will not be anybody else's. Built twice: the whole creature, and the tail alone (hale), which hangs on whoever it is just now."""
from sculpt import *

Y0, Z0, L = .15, -.50, .80  # in here the tail stands straight up, a little behind; src/actors/small.js bends it and puts it where it belongs
STOPS = (0, .13, .28, .43, .58, .73, .87)


def tail(m, parent):
    for i, s in enumerate(STOPS): m.joint(f"tail{i}", f"tail{i - 1}" if i else parent, (0, Y0 + L * s, Z0))
    T = Slide(*[(f"tail{i}", Y0 + L * s) for i, s in enumerate(STOPS)])
    p = m.part("tail", "#ffffff", 3400, 120, kind="accent", fur=.052, trans=.55, soft=.05)
    k = ((0, .020), (.10, .046), (.24, .080), (.42, .104), (.60, .112), (.76, .098), (.90, .060), (.985, .016))
    p.add(tube([(0, Y0 + L * s, Z0) for s, _ in k], [r for _, r in k]), T)
    p.paint(ball((0, Y0, Z0), (.05, .07, .05)), "#ffffff", .04, fur=.014)
    return p


m = Model("ogsaa")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .150, 0)).joint("chest", "body", (0, .270, 0)).joint("head", "chest", (0, .385, .004))
m.pair("armL", "chest", (.094, .330, .008)).pair("handL", "armL", (.192, .232, .060)).pair("footL", "base", (.066, .070, .004))
m.pair("earL", "head", (.088, .560, -.012)).pair("tipL", "earL", (.146, .668, -.020)).joint("tuft", "head", (0, .588, .060))
WHITE, CREAM, BLUSH, NIGHT = "#efe9fa", "#fff6ea", "#ffc6d6", "#4a3c78"
trunk = Slide(("body", .16), ("chest", .30), ("head", .41))
fur = m.part("fur", WHITE, 5200, 116, fur=.030, trans=.5, soft=.04)
fur.add(ball((0, .188, .000), (.116, .120, .106)), trunk).add(ball((0, .300, .000), (.094, .088, .086)), trunk, k=.05).add(ball((0, .478, .000), (.152, .124, .132)), "head", k=.03)
fur.both(ball((.104, .436, .040), (.064, .050, .060)), "head", k=.04)
fur.both(limb((.090, .330, .006), (.186, .240, .056), .031, .027), "armL", k=.022).both(limb((.062, .140, -.002), (.068, .072, .000), .050, .036), "footL", k=.03)
# The bib, and what one has round the neck when one does not own a scarf
fur.paint(ball((0, .200, .095), (.082, .110, .060)), CREAM, .03, fur=.022).add(ball((0, .352, .052), (.080, .046, .050)), trunk, k=.03, color=CREAM, fur=.044)
for s in (1, -1): fur.paint(ball((s * .062, .490, .120), (.062, .064, .060)), CREAM, .018, fur=.006)
fur.paint(ball((0, .428, .125), (.082, .046, .060)), CREAM, .02, fur=.006)
# Freckles in all the colours it has ever been
for i, (x, y, c) in enumerate(((.112, .438, "#ff8f3a"), (.134, .452, "#36c7d8"), (.126, .420, "#ff62b0"), (.150, .432, "#6fd45a"))):
    for s in (1, -1): fur.paint(ball((s * x, y, .110 - .5 * (x - .10)), (.0082, .0082, .05)), c if s > 0 else ("#8a6bff", "#ffd23f", "#ff5a5a", "#4f9bff")[i], .002, fur=.004)
# Ears as big as two leaves
ear = m.part("ears", WHITE, 1900, 104, fur=.016, trans=.75, soft=.025)
E = lambda s: (s * .134, .652, -.018)
leaf = lambda s, w, h, d, dz=0: ball((s * .134, .652, -.018 + dz), (w, h, d)).turned(rot(rz=-s * 27, ry=s * 16), E(s))
for s, n in ((1, "L"), (-1, "R")):
    W = Slide((f"ear{n}", .60), (f"tip{n}", .70))
    ear.add(leaf(s, .062, .124, .024), W, k=0).cut(leaf(s, .044, .100, .026, .020), .010).add(limb((s * .080, .548, -.012), (s * .104, .590, -.014), .040, .030), f"ear{n}", k=.02)
    ear.paint(leaf(s, .046, .100, .030, .014), BLUSH, .012, fur=.005)
# Hands, feet and forelock have been dipped in the same pot as the tail
dip = m.part("dipped", "#ffffff", 1700, 96, kind="accent", fur=.014, trans=.5, soft=.02)
dip.both(ball((.204, .216, .070), (.036, .034, .032)), "handL").both(limb((.210, .236, .088), (.190, .246, .102), .0135, .0110), "handL", k=.012)
dip.both(ball((.071, .030, .030), (.044, .031, .070)), "footL")
dip.cut(plane((0, 1, 0), .003), .005)
lock = m.part("forelock", "#ffffff", 800, 90, kind="accent", fur=.022, trans=.5, soft=.02)
lock.add(tube([(0, .570, .070), (.006, .626, .082), (.026, .664, .064), (.052, .676, .048)], [.026, .024, .017, .006]), "tuft").add(tube([(-.014, .572, .062), (-.030, .622, .060), (-.050, .644, .046)], [.020, .016, .005]), "tuft", k=.012)
patch = m.part("mouthpatch", CREAM, 1000, 66, kind="face", trans=.5)
patch.add(ball((0, .422, .104), (.070, .042, .052)), "head").add(ball((0, .438, .128), (.036, .024, .030)), "head", k=.02)
nose = m.part("nose", "#ff6fa6", 500, 120, gloss=.85, trans=.3, soft=.008)
nose.add(ball((.0085, .4530, .1560), (.0135, .0110, .0110)), "head", k=0).add(ball((-.0085, .4530, .1560), (.0135, .0110, .0110)), "head", k=.004).add(ball((0, .4440, .1570), (.0085, .0100, .0090)), "head", k=.008)
brow = m.part("brows", NIGHT, 500, 60, kind="hair", fur=.007, trans=.2)
m.pair("browL", "head", (.062, .560, .118)); brow.both(limb((.036, .562, .140), (.092, .556, .118), .0066, .0050), "browL")
# One eye from one place and one from another
for s, a, b in ((1, "#12a7b8", "#8ff5e0"), (-1, "#8a4fe0", "#ffb3f0")):
    m.eye("head", (s * .062, .488, .106), .0555, iris=a, iris2=b, ring="#2a1c5a", lid="#e2d8f4", size=.86, pupil=.60, aim=(s * 5, 0), squash=(1, 1.10, .9))
tail(m, "body")
m.meta["tail"] = [Y0, Z0, L]
m.build("public/models/ogsaa.mdl")

h = Model("hale")
tail(h, None)
h.meta["tail"] = [Y0, Z0, L]
h.build("public/models/hale.mdl")
