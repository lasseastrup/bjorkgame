"""Bette: as tall as a carrot, and the greatest of them all. Raspberry fluff, eyebrows that give orders, a crown of (almost) gold,
a leaf for a royal cape, wooden clogs, and a cake flag on a toothpick for a sceptre."""
from sculpt import *
m = Model("bette")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .130, 0)).joint("chest", "body", (0, .220, 0)).joint("head", "chest", (0, .295, .004))
m.pair("armL", "chest", (.128, .232, .020)).pair("handL", "armL", (.206, .166, .062)).pair("footL", "base", (.074, .066, .004))
m.pair("browL", "head", (.066, .440, .128)).joint("crown", "head", (0, .478, -.006)).joint("cape1", "chest", (0, .250, -.100)).joint("cape2", "cape1", (0, .130, -.175)).joint("flag", "handR", (-.214, .170, .084))
BERRY, DEEP, PALE, GOLD = "#c5264f", "#8f1444", "#ffc9d6", "#f0b32e"
trunk = Slide(("body", .14), ("chest", .23), ("head", .31))
fluff = m.part("fluff", BERRY, 4600, 108, fur=.030, trans=.42, soft=.035)
fluff.add(ball((0, .165, -.004), (.140, .116, .128)), trunk).add(ball((0, .345, .000), (.166, .146, .148)), "head", k=.05).both(ball((.086, .305, .082), (.082, .062, .068)), "head", k=.045)
fluff.both(limb((.118, .238, .012), (.198, .172, .054), .033, .027), "armL", k=.025)
# One lock that sticks out from under the crown
fluff.add(limb((-.050, .468, .070), (-.074, .520, .112), .024, .008), "head", k=.02)
fluff.cut(ball((0, .345, .190), (.134, .094, .066)), .03)
fluff.paint(ball((0, .160, .130), (.098, .098, .085)), PALE, .03, fur=.020).paint(ball((0, .305, .140), (.104, .054, .060)), PALE, .028, fur=.012)
for s in (1, -1):
    fluff.paint(ball((s * .064, .390, .136), (.068, .070, .062)), "#e85688", .014, fur=.004)
    fluff.paint(ball((s * .118, .298, .124), (.040, .030, .040)), "#ff5d86", .03)
fluff.paint(limb((0, .035, 0), (0, .075, 0), .16), DEEP, .06)
brow = m.part("brows", "#5e0c30", 700, 60, kind="hair", fur=.012, trans=.2)
brow.both(limb((.024, .432, .150), (.112, .462, .122), .0135, .0075), "browL").both(limb((.108, .462, .124), (.128, .452, .112), .0075, .003), "browL", k=.006)
face = m.part("mouthpatch", "#ffdbe3", 900, 60, kind="face", trans=.4)
face.add(ball((0, .300, .088), (.098, .054, .076)), "head").add(ball((0, .324, .134), (.034, .026, .028)), "head", k=.03)
nose = m.part("nose", "#a3123f", 260, 40, gloss=.85, trans=.4)
nose.add(ball((0, .338, .161), (.020, .016, .014)), "head")
lash = m.part("lashes", "#3c0a22", 300, 90)
for a, b in (((.108, .418, .128), (.133, .436, .128)), ((.116, .398, .122), (.143, .406, .118))): lash.both(limb(a, b, .0046, .0018), "head", k=.002)
paws = m.part("paws", PALE, 1500, 88, gloss=.1, trans=.45, soft=.02)
paws.both(ball((.214, .158, .068), (.033, .031, .033)), "handL").both(limb((.200, .166, .092), (.196, .174, .104), .0105), "handL", k=.014).both(limb((.222, .160, .096), (.222, .152, .104), .0115), "handL", k=.014)
# Clogs: carved out of the smallest piece of wood in the world
clog = m.part("clogs", "#e2a951", 2000, 92, gloss=.55, trans=.1, soft=.015)
shoe = ball((.078, .034, .030), (.047, .036, .082)).join(limb((.078, .052, .098), (.078, .072, .118), .022, .010), .022).join(box((.078, .014, -.012), (.030, .014, .046), .008), .012).cut(plane((0, 1, 0), .003), .004)
clog.both(shoe.cut(ball((.078, .070, -.012), (.031, .034, .044)), .006), "footL")
for s in (1, -1): clog.paint(ball((s * .078, .060, .075), (.030, .020, .032)), "#d63a3a", .004); clog.paint(ball((s * .078, .064, .074), (.010, .014, .010)), "#fff2cf", .003)
leg = m.part("legs", DEEP, 500, 60, trans=.3, soft=.02)
leg.both(limb((.072, .110, -.004), (.077, .044, -.010), .026, .023), "footL")
# The crown sits a little crooked; five points and five pearls
R = rot(rz=-9, rx=-6); C = (0, .478, -.006)
gold = m.part("gold", GOLD, 1900, 130, kind="metal", gloss=.9, soft=.01)
band = Shape(lambda p: np.maximum(np.abs(np.hypot(p[..., 0], p[..., 2] + .006) - .076 - (p[..., 1] - .478) * .16) - .0048, np.abs(p[..., 1] - .488 - .020 * np.clip(np.cos(np.arctan2(p[..., 0], p[..., 2] + .006) * 5) * 1.35, -.6, 1.2)) - .022 - .018 * np.clip(np.cos(np.arctan2(p[..., 0], p[..., 2] + .006) * 5), 0, 1)) - .001, (-.10, .440, -.105), (.10, .560, .095))
gold.add(band.turned(R, C), "crown").add(ring((0, .474, -.006), .0765, .0068).turned(R, C), "crown", k=.003)
pearl = m.part("pearls", "#fff1e2", 700, 110, gloss=.95, trans=.4)
for i in range(5):
    a = i * 2 * np.pi / 5; pearl.add(ball((np.sin(a) * .0905, .548, np.cos(a) * .0905 - .006), .0125).turned(R, C), "crown", k=0)
gem = m.part("gems", "#4fd0e8", 300, 90, kind="glass", gloss=.95, trans=.6)
for i in range(5): a = (i + .5) * 2 * np.pi / 5; gem.add(ball((np.sin(a) * .078, .478, np.cos(a) * .078 - .006), .0085).turned(R, C), "crown", k=0)
# A leaf, tied under the chin with a blade of grass
def leaf(p):
    y = p[..., 1]; t = np.clip((.268 - y) / .235, 0, 1.2); w = .150 * np.maximum(np.sin(np.pi * np.clip(t * .80 + .17, 0, 1)), 0) ** .8 * (1 + .05 * np.sin(y * 260)); fold = .012 * np.cos(p[..., 0] * 62) * t
    z = -.152 - .066 * t + np.abs(p[..., 0]) ** 1.6 * (1.9 - .9 * t) + fold; d = np.maximum(np.abs(p[..., 2] - z) - .0045, np.abs(p[..., 0]) - w); return np.maximum(np.maximum(d, y - .272), .036 - y) * .62
cape = m.part("cape", "#58a83a", 1700, 110, trans=.65, gloss=.25, soft=.05)
cape.add(Shape(leaf, (-.17, .03, -.27), (.17, .28, .06)), Slide(("cape2", .09), ("cape1", .22)))
cape.paint(Shape(lambda p: np.abs(p[..., 0]) - .0055, (-9,) * 3, (9,) * 3), "#c2e67c", .005)
for i in range(4): cape.paint(Shape(lambda p, i=i: np.abs(p[..., 1] - (.095 + i * .042) - np.abs(p[..., 0]) * .75) - .0025, (-9,) * 3, (9,) * 3), "#93cf5c", .005)
cape.both(tube([(.080, .262, -.118), (.126, .262, -.050), (.128, .256, .024), (.070, .240, .098), (.012, .226, .124)], [.0075, .0075, .0075, .0070, .0060]), "chest", k=.006, color="#7fc24f")
cape.add(ball((0, .226, .128), (.017, .015, .012)), "chest", k=.004, color="#ffe27a")
# Off a birthday cake
F = m.part("flag", "#f6ead2", 900, 150, soft=.01, ao=.6)
F.add(limb((-.214, .060, .084), (-.214, .395, .084), .0050, .0042), "handR", k=0)
F.add(box((-.275, .345, .084), (.058, .040, .0028), .001), "flag", k=0, color="#d3222f").add(box((-.262, .345, .084), (.0085, .040, .0038), .001), "flag", k=0, color="#fffaf0").add(box((-.275, .345, .084), (.058, .0085, .0038), .001), "flag", k=0, color="#fffaf0")
for s in (1, -1): m.eye("head", (s * .062, .388, .100), .054, iris="#4b8f2c", iris2="#c9e46a", ring="#17330d", lid="#d94576", size=.84, pupil=.52, aim=(s * 7, 0), squash=(1, 1.14, .9))
m.build("public/models/bette.mdl")
