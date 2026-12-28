"""Tik: he is in no hurry. Walnut-brown fluff, two bells for ears, a clock on his tummy that goes the way he feels, a moustache at ten
past ten, a key in his back, and a tail that is a pendulum."""
from sculpt import *
m = Model("tik")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .150, 0)).joint("chest", "body", (0, .310, 0)).joint("head", "chest", (0, .420, .006))
m.pair("armL", "chest", (.146, .318, .020)).pair("handL", "armL", (.226, .222, .066)).pair("footL", "base", (.092, .070, .006))
m.pair("bellL", "head", (.078, .606, -.008)).joint("hammer", "head", (0, .598, -.012)).pair("stacheL", "head", (.012, .462, .152))
CZ, CY = .158, .236
m.joint("hour", "body", (0, CY, CZ + .014)).joint("minute", "body", (0, CY, CZ + .018)).joint("key", "chest", (0, .345, -.140)).joint("tail1", "body", (0, .318, -.205)).joint("tail2", "tail1", (0, .190, -.215))
WOOD, DARK, CREAM, BRASS = "#a5683a", "#6a3c1e", "#f4dfb4", "#e3ad3f"
trunk = Slide(("body", .20), ("chest", .33), ("head", .44))
fluff = m.part("fluff", WOOD, 5000, 112, fur=.026, trans=.40, soft=.04)
fluff.add(ball((0, .225, -.004), (.172, .162, .154)), trunk).add(ball((0, .352, -.002), (.134, .110, .122)), trunk, k=.07).add(ball((0, .502, .004), (.152, .118, .134)), "head", k=.04).both(ball((.080, .462, .078), (.080, .060, .068)), "head", k=.045)
fluff.both(limb((.136, .324, .012), (.216, .230, .058), .037, .030), "armL", k=.025)
fluff.both(ball((.064, .572, .098), (.052, .022, .034)), "head", k=.02, color=DARK)  # eyebrows that have seen a great deal
fluff.cut(ball((0, .505, .176), (.124, .066, .050)), .03).cut(ball((0, CY, CZ + .040), (.104, .104, .044)), .012)
fluff.paint(ball((0, .456, .138), (.110, .056, .064)), CREAM, .028, fur=.014).paint(ball((0, CY, CZ), (.135, .135, .070)), "#c98b52", .03, fur=.012)
for s in (1, -1): fluff.paint(ball((s * .060, .522, .134), (.062, .058, .056)), "#c08a5a", .014, fur=.004)
fluff.paint(limb((0, .06, 0), (0, .11, 0), .19), DARK, .08)
face = m.part("mouthpatch", "#f8e6c2", 900, 60, kind="face", trans=.4)
face.add(ball((0, .448, .096), (.100, .050, .074)), "head").add(ball((0, .478, .138), (.040, .028, .030)), "head", k=.03)
nose = m.part("nose", "#7a3a1c", 320, 42, gloss=.7, trans=.3)
nose.add(ball((0, .492, .172), (.029, .023, .020)), "head")
st = m.part("moustache", "#5a3218", 1100, 90, kind="hair", fur=.010, trans=.2, soft=.01)
st.both(tube([(.006, .464, .166), (.052, .470, .162), (.098, .496, .130), (.122, .528, .104)], [.014, .017, .011, .003]), "stacheL", k=.01)
skin = m.part("paws", "#f0d3a0", 1500, 88, gloss=.1, trans=.45, soft=.02)
skin.both(ball((.236, .212, .074), (.040, .037, .039)), "handL").both(limb((.244, .214, .104), (.246, .204, .114), .0145), "handL", k=.018).both(limb((.214, .222, .100), (.210, .230, .110), .0125), "handL", k=.018)
shoe = m.part("feet", DARK, 1100, 80, gloss=.6, trans=.1, soft=.02)
shoe.both(ball((.096, .042, .030), (.060, .044, .080)), "footL").both(limb((.092, .056, -.006), (.090, .108, -.008), .040, .038), "footL", k=.02).cut(plane((0, 1, 0), .003), .006)
shoe.paint(Shape(lambda p: np.abs(p[..., 1] - .012) - .008, (-9,) * 3, (9,) * 3), BRASS, .004)
# The clock: a brass rim, a cream dial, twelve strokes, and two hands of its own
brass = m.part("brass", BRASS, 5200, 190, kind="metal", gloss=.9, soft=.008)
brass.add(ring((0, CY, CZ + .004), .101, .0115, axis="z"), "body", k=0)
BR = rot(rz=-24)
def dome(p):
    d = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2 + (p[..., 1] * 1.05) ** 2) - .054; return np.maximum(np.maximum(d, -(d + .007)), -p[..., 1])
at = np.array((.082, .622, -.008), np.float32)
D = Shape(lambda p: dome(p - at), at - .06, at + .06).turned(BR, at)
brass.both(D, "bellL", k=0).both(ball((.082, .684, -.008), (.0115, .0105, .0115)).turned(BR, at), "bellL", k=.004).both(limb((.064, .586, -.008), (.084, .640, -.008), .009), "bellL", k=.004)
brass.add(limb((0, .600, -.012), (0, .676, -.012), .0062), "hammer", k=0).add(ball((0, .684, -.012), (.022, .016, .016)), "hammer", k=.004)
brass.add(limb((0, .345, -.110), (0, .345, -.178), .010), "key", k=0)
for s in (1, -1): brass.add(ring((s * .030, .345, -.186), .023, .0075, axis="z"), "key", k=.006)
brass.add(tube([(0, .300, -.130), (0, .322, -.170), (0, .322, -.206)], [.010, .009, .010]), "body", k=.003).add(limb((0, .318, -.207), (0, .120, -.216), .0058), "tail1", k=0).add(ball((0, .096, -.217), (.056, .056, .015)), "tail2", k=.004)
brass.paint(ball((0, .096, -.217), (.036, .036, .03)), "#f7d98a", .004)
dial = m.part("dial", "#fff3d6", 700, 90, gloss=.5, trans=.2, ao=.6)
dial.add(ball((0, CY, CZ - .002), (.097, .097, .013)), "body")
marks = m.part("marks", "#4a2a16", 1500, 170, gloss=.4, ao=.3, soft=.004)
for i in range(12):
    a = i * np.pi / 6; r0, r1 = (.068, .084) if i % 3 == 0 else (.076, .084); w = .0052 if i % 3 == 0 else .0030
    marks.add(limb((np.sin(a) * r0, CY + np.cos(a) * r0, CZ + .0070), (np.sin(a) * r1, CY + np.cos(a) * r1, CZ + .0045), w), "body", k=0)
marks.add(limb((0, CY - .010, CZ + .0145), (0, CY + .046, CZ + .0145), .0060, .0036), "hour", k=0).add(limb((0, CY - .014, CZ + .0185), (0, CY + .070, CZ + .0185), .0048, .0024), "minute", k=0, color="#c23b2c").add(ball((0, CY, CZ + .0185), (.0095, .0095, .0060)), "minute", k=.002, color="#c23b2c")
for s in (1, -1): m.eye("head", (s * .058, .522, .098), .050, iris="#2c7f8f", iris2="#9fe6d8", ring="#0f2f38", lid="#b5784a", size=.82, pupil=.55, aim=(s * 7, 0), squash=(1, 1.05, .9))
m.build("public/models/tik.mdl")
