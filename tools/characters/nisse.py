"""Nisse: a Danish Christmas elf, all hat. Sculpted two and a half times too large (1.05 m); the game shrinks it to 0.42 m.
Groups: beard (white beard) or braids (plaits with bows)."""
from sculpt import *
KIND.update(coat=10)  # surfaces drawn by this character's own pattern (GLSL)
m = Model("nisse")
m.joint("hips", None, (0, .225, 0)).joint("spine", "hips", (0, .285, 0)).joint("chest", "spine", (0, .345, 0)).joint("head", "chest", (0, .440, 0))
m.pair("armL", "chest", (.098, .378, 0)).pair("foreL", "armL", (.180, .350, .005)).pair("handL", "foreL", (.258, .322, .012))
m.pair("legL", "hips", (.060, .205, 0)).pair("shinL", "legL", (.064, .130, 0)).pair("footL", "shinL", (.066, .062, -.006))
m.joint("hat1", "head", (0, .672, -.005)).joint("hat2", "hat1", (0, .860, -.005)).joint("hat3", "hat2", (0, 1.030, -.005)).joint("hat4", "hat3", (0, 1.160, -.005))
m.joint("beard", "head", (0, .500, .150)).pair("earL", "head", (.186, .580, -.010)).pair("braidL", "head", (.178, .560, .040)).pair("braid2L", "braidL", (.208, .420, .066)).joint("hem", "hips", (0, .235, 0))
SQ = .92
ang = lambda p: np.arctan2(p[..., 0], p[..., 2])
tor = lambda y, R, r, sq=SQ, fl=1.0, cz=0.0: Shape(lambda p: np.hypot(np.hypot(p[..., 0], (p[..., 2] - cz) / sq) - R, (p[..., 1] - y) * fl) - r, (-R - r, y - r / fl, cz - R - r), (R + r, y + r / fl, cz + R + r))

head = m.part("head", "#ffffff", 1300, 76, kind="face", trans=.3, soft=.02)
head.add(ball((0, .598, -.002), (.204, .178, .184)), "head").both(ball((.100, .545, .082), (.096, .078, .092)), "head", k=.08).add(ball((0, .500, .075), (.080, .050, .075)), "head", k=.06).add(limb((0, .40, 0), (0, .47, 0), .05), "head", k=.03)
for sx in (1, -1): head.paint(ball((sx * .128, .540, .150), (.052, .042, .06)), "#ffab95", .06)
nose = m.part("nose", "#ffffff", 340, 40, kind="skin", trans=.6)
nose.add(ball((0, .572, .210), (.049, .044, .046)), "head").both(limb((.186, .575, -.010), (.278, .625, -.045), .040, .010).bump(lambda p: -np.exp(-((p[..., 2] - .018) / .014) ** 2) * .5, .012), "earL")
nose.paint(ball((0, .570, .232), .058), "#ff9a80", .05).paint(Shape(lambda p: .235 - np.abs(p[..., 0]), (-1,) * 3, (1, 1, 1)), "#ffab95", .07)

# The hat: thick felt with a rolled brim, straight here; the game lets it fold
hat = m.part("hat", "#c4202c", 1700, 104, kind="plain", trans=.15, soft=.03)
up = Slide(("hat1", .74), ("hat2", .90), ("hat3", 1.06), ("hat4", 1.18))
wrk = lambda p: np.cos(p[..., 1] * 62 + np.sin(ang(p) * 2) * 1.6) * np.clip((p[..., 1] - .74) / .08, 0, 1) * np.clip((1.16 - p[..., 1]) / .1, 0, 1)
hat.add(lathe([(.655, .212), (.70, .208), (.77, .186), (.86, .150), (.96, .116), (1.06, .083), (1.15, .054), (1.225, .030), (1.262, .012)], c=(0, -.005), squash=.95).bump(wrk, .0055), up)
hat.add(tor(.672, .206, .033, .95, .92, -.005).bump(lambda p: np.cos(ang(p) * 9 + 1), .0022), "hat1", k=.012, color="#d62f38").cut(ball((0, .600, -.005), (.186, .150, .170)), .01)
stitch = m.part("star", "#e9b03a", 160, 40, gloss=.4)
stitch.add(ball((0, .672, .223), (.020, .020, .010)), "hat1")

tunic = m.part("tunic", "#ffffff", 1000, 76, kind="accent", soft=.016, trans=.1)
down = Slide(("hem", .17), ("hips", .245), ("spine", .30), ("chest", .36))
tunic.add(lathe([(.118, .158), (.14, .163), (.20, .154), (.27, .134), (.34, .118), (.395, .088), (.43, .06)], squash=SQ).bump(lambda p: np.cos(ang(p) * 7) * np.clip((.22 - p[..., 1]) / .1, 0, 1), .005), down)
tunic.cut(lathe([(.06, .14), (.12, .142), (.17, .11), (.19, .02)], squash=SQ), .008)
tunic.both(limb((.085, .378, 0), (.180, .350, .005), .054, .049), "armL", k=.03).both(limb((.180, .350, .005), (.232, .331, .010), .050, .056), "foreL", k=.012).cut(limb((.245, .327, .011), (.30, .306, .014), .040, .044).join(limb((-.245, .327, .011), (-.30, .306, .014), .040, .044)), .006)
belt = m.part("belt", "#5b3a26", 420, 70, gloss=.4, soft=.02)
belt.add(tor(.252, .1385, .0135, SQ, .7), Slide(("hips", .245), ("spine", .30)))
bits = m.part("bits", "#d8a23a", 260, 60, kind="metal", gloss=.9)
bits.add(box((0, .252, .136), (.026, .021, .007), .006), "spine").add(ball((0, .318, .115), (.0125, .0125, .007)), "chest").add(ball((0, .362, .098), (.0125, .0125, .007)), "chest")
legs = m.part("legs", "#e4dccd", 420, 50, kind="coat", soft=.02)
legs.both(limb((.060, .225, 0), (.064, .130, 0), .046, .041), "legL", k=0).both(limb((.064, .130, 0), (.066, .070, -.004), .041, .038), "shinL", k=.01)
clogs = m.part("clogs", "#c98a3e", 760, 62, gloss=.45, soft=.012)
clogs.both(limb((.066, .046, -.026), (.074, .042, .064), .050, .049), "footL").both(limb((.076, .050, .080), (.082, .086, .134), .030, .012), "footL", k=.03).both(box((.066, .012, -.034), (.036, .014, .026), .008), "footL", k=.004)
clogs.cut(plane((0, 1, 0), .004), .006).cut(ball((.066, .098, -.020), (.041, .046, .050)).join(ball((-.066, .098, -.020), (.041, .046, .050))), .008)
mit = m.part("mittens", "#c4202c", 560, 80, kind="plain", soft=.01)
mit.both(ball((.284, .312, .014), (.047, .040, .036)).turned(rot(rz=-18), (.284, .312, .014)), "handL").both(limb((.272, .322, .036), (.290, .322, .064), .0165, .0140), "handL", k=.012).both(limb((.236, .329, .010), (.252, .324, .011), .046, .044), "handL", k=.004, color="#ece3d3")

W = "#e6e4e0"
bd = m.part("beard", W, 1500, 78, kind="hair", trans=.35, group="beard", soft=.03)
fall = Slide(("beard", .40), ("head", .53))
strands = lambda p: np.cos(ang(p + V(0, 0, .10)) * 19 + p[..., 1] * 26) * np.clip((.56 - p[..., 1]) / .06, 0, 1)
bd.add(tube([(0, .500, .135), (0, .430, .185), (0, .335, .190), (.010, .245, .172)], [.070, .086, .062, .006]), fall)
for s in (1, -1):
    bd.add(tube([(s * .190, .610, .010), (s * .172, .530, .090), (s * .118, .440, .150), (s * .070, .355, .172), (s * .048, .290, .168)], [.018, .046, .062, .044, .006]), fall, k=.03)
bd.ops = [(o[0], o[1].bump(strands, .0055), *o[2:]) for o in bd.ops]
bd.cut(ball((0, .505, .235), (.046, .024, .085)), .016)
ms = m.part("moustache", W, 520, 60, kind="hair", trans=.35, group="beard", soft=.02)
for s in (1, -1): ms.add(tube([(s * .004, .538, .218), (s * .050, .524, .218), (s * .100, .534, .186), (s * .136, .566, .150)], [.022, .029, .021, .004]).bump(lambda p: np.cos(p[..., 1] * 260), .002), "head", k=.004)
# hair at the back, from ear to ear
SK = ball((0, .598, -.002), (.204, .178, .184))
def nape(low, thick, comb):  # a layer of hair on the back of the skull, ending in points at the neck
    edge = lambda p: low + .020 * np.cos(ang(p * V(1, 1, -1)) * 10) + .10 * np.clip(np.abs(p[..., 0]) - .13, 0, 1)
    return Shape(lambda p: -smin(-smin(SK.f(p) - thick - comb(p) * .004, SK.f(p) - thick, 0), -np.maximum(edge(p) - p[..., 1], p[..., 2] - .012), .018), (-.24, .40, -.24), (.24, .74, .03))
bk = m.part("backhair", W, 520, 62, kind="hair", trans=.3, group="beard", soft=.02)
bk.add(nape(.512, .018, lambda p: np.cos(ang(p * V(1, 1, -1)) * 20)), "head")

H = "#d9902f"
br = m.part("braidHair", "#ffffff", 1900, 104, kind="hair", gloss=.15, group="braids", soft=.02)
for x, x2 in ((-.10, -.145), (-.035, -.060), (.045, .030), (.115, .110)): br.add(tube([(x * .8, .672, .165), (x, .645, .190), (x2, .615, .186)], [.026, .028, .008]), "head", k=.018)
br.add(nape(.520, .020, lambda p: np.cos((p[..., 1] - .9 * np.abs(p[..., 0])) * 170) * np.clip(np.abs(p[..., 0]) * 40, 0, 1) - 1.6 * np.exp(-(p[..., 0] / .006) ** 2)), "head", k=.01)
for s in (1, -1):
    br.add(tube([(s * .185, .650, .020), (s * .196, .600, .040), (s * .186, .560, .046)], [.030, .034, .030]), "head", k=.02)
    P = [(.190, .540, .052), (.202, .500, .060), (.207, .460, .066), (.209, .420, .070), (.206, .380, .074)]
    for i, (x, y, z) in enumerate(P):
        j = ("braidL" if i < 3 else "braid2L")[:-1] + ("L" if s > 0 else "R"); br.add(ball((s * x, y, z), (.036 - i * .0022, .029, .032 - i * .002)).turned(rot(rz=s * (28 if i % 2 else -28)), (s * x, y, z)), j, k=.004)
    br.add(tube([(s * .205, .345, .076), (s * .206, .312, .080), (s * .198, .280, .084)], [.014, .025, .005]), "braid2L" if s > 0 else "braid2R", k=.004)
bows = m.part("bows", "#c4202c", 420, 96, group="braids", soft=.02)
for s in (1, -1):
    j = "braid2L" if s > 0 else "braid2R"; c = V(s * .206, .352, .080)
    bows.add(ball(c + V(0, 0, .014), (.012, .012, .010)), j)
    for d in (1, -1): bows.add(ball(c + V(d * .026, .006, .014), (.022, .015, .009)).turned(rot(rz=d * 20), c + V(d * .026, .006, .014)), j, k=.004)
m.meta["scale"] = .4
if __name__ == "__main__": m.build("public/models/nisse.mdl")
