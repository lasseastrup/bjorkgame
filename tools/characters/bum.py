"""Bum: his tummy is a drum. A round turquoise fellow with two hoops of yellow wood round his middle, a rope that runs zigzag along
his sides, hands like drumsticks with felt on them, and a tail that keeps time when he believes that nobody can hear it.
The heart on the skin of the drum cannot be seen until somebody has asked about it."""
from sculpt import *
m = Model("bum")
CY, SR = .276, .186 # the middle of the drum, and how large its skin is
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .160, 0)).joint("chest", "body", (0, .320, 0)).joint("head", "chest", (0, .505, .000))
m.pair("armL", "chest", (.198, .424, .030)).pair("handL", "armL", (.348, .296, .104)).pair("footL", "base", (.112, .080, .006))
m.joint("skin", "body", (0, CY, .190)).joint("heart", "skin", (0, CY - .004, .206)).joint("tail1", "body", (0, .145, -.180)).joint("tail2", "tail1", (0, .180, -.310)).joint("tail3", "tail2", (0, .290, -.380))
m.pair("earL", "head", (.135, .726, -.010))
for i, (y, z) in enumerate(((.766, .040), (.780, -.016), (.768, -.072), (.730, -.120))): m.joint(f"crest{i}", "head", (0, y - .02, z))
SEA, DEEP, CREAM, SUN, WOOD, RED = "#22b9b5", "#0f8090", "#fff0d2", "#ffc62e", "#f2a93b", "#ef4b3e"
trunk = Slide(("body", .19), ("chest", .36), ("head", .54))
EVERY = ((-9,) * 3, (9,) * 3)
rr = lambda p: np.hypot(p[..., 0], p[..., 1] - CY)
fur = m.part("fur", SEA, 5200, 118, fur=.024, trans=.36, soft=.04)
# The drum lies with its skin to the front. Round it he is as soft as any of them
fur.add(ball((0, CY + .002, -.024), (.240, .228, .172)), trunk).add(ball((0, .618, .000), (.186, .152, .160)), "head", k=.055)
fur.both(ball((.088, .560, .076), (.092, .066, .082)), "head", k=.045)
arm = limb((.186, .428, .022), (.336, .306, .098), .046, .039)
fur.add(arm, Slide(("armL", .225), ("handL", .330), axis=0), k=.030).add(arm.mirrored(), Slide(("handR", -.330), ("armR", -.225), axis=0), k=.030)
fur.both(limb((.104, .150, .000), (.112, .080, .004), .070, .056), "footL", k=.035).both(ball((.136, .742, -.012), (.052, .050, .034)), "earL", k=.022)
fur.add(tube([(0, .155, -.160), (0, .142, -.220), (0, .170, -.300), (0, .270, -.375)], [.040, .032, .026, .020]), Slide(("tail1", -.220), ("tail2", -.320), axis=2), k=.03)
fur.cut(tube([(0, CY, .118), (0, CY, .400)], [SR + .002] * 2), .012)
for s in (1, -1): fur.paint(ball((s * .080, .642, .140), (.076, .070, .062)), "#7fe0d6", .016, fur=.004)
fur.paint(ball((0, .560, .150), (.110, .050, .080)), "#9beae0", .025, fur=.007)
for s in (1, -1): fur.paint(ball((s * .138, .738, .022), (.032, .031, .026)), "#ffd77a", .010, fur=.008)
fur.paint(limb((0, .02, 0), (0, .080, 0), .20), DEEP, .05).paint(ball((0, CY, -.190), (.200, .200, .060)), DEEP, .10)
# Under the hoops and the rope it lies flat
fur.paint(Shape(lambda p: np.where(p[..., 1] < .50, np.abs(rr(p) - .228) - .034, 1.) + np.clip(np.abs(p[..., 2] - .030) - .105, 0, 1), *EVERY), "#1aa3a6", .012, fur=.004)
face = m.part("mouthpatch", "#c9f5ec", 900, 64, kind="face", trans=.4)
face.add(ball((0, .543, .138), (.098, .044, .062)), "head").add(ball((0, .556, .160), (.056, .027, .036)), "head", k=.03)
# The skin of the drum: struck many times, and mended once
dome = lambda p: .166 + .026 * (1 - np.clip(rr(p) / SR, 0, 1) ** 2)
sheet = lambda d, lift, thick: Shape(lambda p: np.maximum(d(p), np.abs(p[..., 2] - dome(p) - lift) - thick), (-.215, CY - .215, .12), (.215, CY + .215, .24))
skin = m.part("drumskin", CREAM, 1500, 120, gloss=.30, trans=.45, soft=.010)
skin.add(sheet(lambda p: rr(p) - SR, 0, .009), "skin")
for s in (1, -1): skin.paint(ball((s * .070, CY + .052, .19), (.060, .050, .050)), "#ffe2b0", .040)
skin.paint(Shape(lambda p: (SR - .034) - rr(p), *EVERY), "#ffe6bd", .020)
line = m.part("drumring", RED, 1100, 150, gloss=.35, soft=.004)
line.add(sheet(lambda p: np.abs(rr(p) - .148) - .0080, .0095, .0030), "skin")
for i in range(12):
    a = 2 * np.pi * (i + .5) / 12; q = (np.sin(a) * .118, CY + np.cos(a) * .118); line.add(sheet(lambda p, q=q: np.hypot(p[..., 0] - q[0], p[..., 1] - q[1]) - .0115, .0095, .0030), "skin", k=0, color="#3fc4bf" if i % 2 else "#ffb92e")
def heart(p):
    x, y = np.abs(p[..., 0]) / .100, (p[..., 1] - CY + .010) / .100
    return (np.hypot(x, y * 1.05 - .62 * np.sqrt(np.clip(x, 0, 2))) - .82) * .080
h = m.part("heart", "#ff2a48", 700, 150, kind="glow", soft=.010, ao=0); h.add(sheet(heart, .0145, .0050), "heart")
# Two hoops of wood, and pegs of brass that the rope is tied to
hoop = m.part("hoops", SUN, 2400, 150, gloss=.70, trans=.22, soft=.010)
hoop.add(ring((0, CY, .156), .199, .0200, axis="z"), "body").add(ring((0, CY, -.090), .226, .0185, axis="z"), "body")
hoop.paint(Shape(lambda p: np.abs(p[..., 2] - .156) - .0045, *EVERY), WOOD, .002).paint(Shape(lambda p: np.abs(p[..., 2] + .090) - .0040, *EVERY), WOOD, .002)
N = 10
peg = m.part("pegs", "#ffe08a", 1000, 150, kind="metal", gloss=.9, soft=.006)
rope = m.part("rope", "#fff6e2", 2000, 170, kind="knit", gloss=.1, soft=.006)
A = [2 * np.pi * (i + .5) / N for i in range(N)]; B = [2 * np.pi * i / N for i in range(N)]
at = lambda a, r, z: (np.sin(a) * r, CY + np.cos(a) * r, z)
for a in A: peg.add(ball(at(a, .222, .158), (.0150, .0150, .0165)), "body", k=0)
for a in B: peg.add(ball(at(a, .247, -.088), (.0135, .0135, .0150)), "body", k=0)
for i in range(N):
    a, b, c = B[i], A[i], B[(i + 1) % N] + (2 * np.pi if i == N - 1 else 0)
    for (u, w) in ((a, b), (c, b)): rope.add(tube([at(u, .248, -.086), at((u + w) / 2, .261, .034), at(w, .228, .148)], [.0088] * 3), "body", k=.002)
# Hands: two balls of felt, made to strike with
felt = m.part("felt", RED, 1700, 104, fur=.010, trans=.35, soft=.02)
felt.both(ball((.364, .282, .112), (.060, .058, .058)), "handL").add(ball((0, .312, -.392), (.046, .046, .046)), "tail3")
def cuffed(q, d, r, t):
    q, d = np.array(q), np.array(d, float); d = d / np.linalg.norm(d); o = r + t + .006
    return Shape(lambda p: np.hypot(np.linalg.norm((p - q) - ((p - q) @ d)[..., None] * d, axis=-1) - r, (p - q) @ d) - t, tuple(q - o), tuple(q + o))
cuff = m.part("cuffs", SUN, 900, 120, gloss=.6, trans=.2, soft=.008)
cuff.both(cuffed((.326, .314, .093), (.150, -.122, .076), .039, .0135), "handL").add(cuffed((0, .276, -.377), (0, .42, -.16), .021, .0095), "tail3")
# Big feet that can stamp
foot = m.part("feet", SUN, 1700, 96, gloss=.25, trans=.45, soft=.02)
foot.both(ball((.116, .040, .040), (.076, .046, .102)), "footL")
for x in (.072, .116, .160): foot.both(limb((x, .034, .108), (x * 1.02, .030, .136), .0235, .0200), "footL", k=.014)
foot.cut(plane((0, 1, 0), .003), .005)
# A crest that never lies still
crest = m.part("crest", "#ff9a2e", 1500, 100, fur=.022, trans=.4, soft=.03)
for i, (y, z, l) in enumerate(((.752, .044, .078), (.764, -.014, .098), (.754, -.072, .092), (.718, -.122, .066))):
    x = (-.030, .040, -.038, .022)[i]
    crest.add(limb((x * .2, y, z), (x, y + l, z - l * .42), .030 - i * .002, .009), f"crest{i}", k=.012).paint(ball((x, y + l, z - l * .42), (.03, .045, .03)), "#ffdf57", .03)
brow = m.part("brows", DEEP, 520, 60, kind="hair", fur=.008, trans=.2)
m.pair("browL", "head", (.080, .736, .112)); brow.both(limb((.050, .738, .140), (.112, .720, .118), .0085, .0056), "browL")
for s in (1, -1): m.eye("head", (s * .080, .642, .112), .058, iris="#e8791c", iris2="#ffd27a", ring="#5a2208", lid="#18969a", size=.86, pupil=.56, aim=(s * 4, 0), squash=(1, 1.08, .9))
m.build("public/models/bum.mdl")
