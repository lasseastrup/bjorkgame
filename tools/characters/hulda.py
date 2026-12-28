"""Hulda: a mole in a yellow raincoat, and there are holes in the coat. She has lost one welly, her lamp and her teddy, and she looks
for them with a very long pink nose, hands like two spades, and glasses that keep sliding down."""
from sculpt import *
m = Model("hulda")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .165, 0)).joint("chest", "body", (0, .290, 0)).joint("head", "chest", (0, .405, .006))
m.pair("armL", "chest", (.146, .338, .010)).pair("handL", "armL", (.252, .246, .070)).pair("footL", "base", (.086, .072, .004))
m.joint("snout", "head", (0, .462, .140)).joint("snout2", "snout", (0, .452, .215)).joint("glasses", "head", (0, .490, .150)).joint("hat", "head", (0, .590, -.020)).joint("brim", "hat", (0, .590, -.130)).joint("lamp", "hat", (0, .625, .125))
m.joint("hem", "body", (0, .190, 0)).joint("pocket", "body", (0, .205, .160)).joint("bamse", "pocket", (0, .236, .186)).joint("welly", "footR", (-.086, .072, .004)).joint("hole", "pocket", (.004, .192, .240))
for i in range(3): m.joint(f"stitch{i}", "pocket", (.004 + (i - 1) * .030, .192, .242))
FUR, DEEP, PINK, YELLOW, DARK, RED = "#6f6192", "#463a63", "#f58fa9", "#ffc414", "#d98a06", "#df3a30"
trunk = Slide(("body", .17), ("chest", .32), ("head", .44))
# Where the coat has gone to pieces: one can see in, and the fluff can see out
GAPS = [((.128, .262, .118), .034), ((-.150, .168, .098), .028), ((-.112, .330, .128), .021), ((.166, .150, -.080), .037), ((-.092, .278, -.150), .040), ((.040, .150, -.186), .027), ((.196, .300, .040), .022), ((-.214, .284, .030), .025)]
fluff = m.part("fluff", FUR, 4600, 112, fur=.026, trans=.40, soft=.04)
fluff.add(ball((0, .205, -.004), (.152, .150, .138)), trunk).add(ball((0, .330, -.002), (.128, .110, .116)), trunk, k=.06).add(ball((0, .492, .000), (.152, .128, .136)), "head", k=.04)
fluff.both(ball((.074, .440, .070), (.074, .056, .066)), "head", k=.04)
fluff.both(limb((.136, .340, .008), (.246, .256, .062), .036, .030), "armL", k=.025).both(limb((.080, .150, -.002), (.086, .080, .000), .052, .042), "footL", k=.03)
fluff.add(limb((0, .150, -.130), (0, .128, -.215), .032, .012), "body", k=.02)
# Under the coat it lies flat. In the holes it does not
fluff.paint(Shape(lambda p: np.maximum(np.abs(p[..., 1] - .250) - .140, -9), (-9,) * 3, (9,) * 3), FUR, .02, fur=.002)
for c, r in GAPS: fluff.paint(ball(c, (r * 1.25,) * 3), "#8a7ab0", .012, fur=.022)
for s in (1, -1): fluff.paint(ball((s * .064, .490, .122), (.064, .060, .060)), "#9486b8", .016, fur=.004)
fluff.paint(Shape(lambda p: .545 - p[..., 1] - .12 * np.clip(-p[..., 2], 0, 1), (-9,) * 3, (9,) * 3), FUR, .012, fur=.001)  # nothing pokes through the hat
fluff.paint(ball((0, .420, .120), (.100, .044, .070)), "#b9acd2", .025, fur=.010).paint(limb((0, .03, 0), (0, .08, 0), .16), DEEP, .05)
# The nose comes first
nose = m.part("snout", PINK, 1500, 92, gloss=.35, trans=.55, soft=.02)
N = Slide(("head", .135), ("snout", .175), ("snout2", .245), axis=2)
nose.add(tube([(0, .466, .110), (0, .464, .170), (0, .452, .228), (0, .448, .272)], [.050, .041, .031, .027]), N).add(ball((0, .449, .290), (.036, .031, .025)), N, k=.012)
for i in range(3): nose.paint(Shape(lambda p, i=i: np.abs(p[..., 2] - (.186 + i * .026)) - .0030, (-9,) * 3, (9,) * 3), "#e4748f", .003)
nose.paint(ball((0, .449, .306), (.040, .036, .026)), "#ff6f92", .010)
for s in (1, -1): nose.paint(ball((s * .013, .447, .314), (.0075, .0095, .010)), "#9c2f52", .002)
face = m.part("mouthpatch", "#e6d5e8", 900, 60, kind="face", trans=.4)
face.add(ball((0, .404, .092), (.092, .044, .070)), "head").add(ball((0, .420, .120), (.050, .026, .034)), "head", k=.03)
# Hands like spades
paw = m.part("paws", PINK, 2400, 100, gloss=.15, trans=.5, soft=.02)
paw.both(ball((.266, .232, .078), (.052, .050, .030)).turned(rot(ry=22), (.266, .232, .078)), "handL")
CL = m.part("claws", "#fff0d6", 1000, 110, gloss=.8, trans=.3, soft=.01)
for i, (x, y) in enumerate(((.316, .246), (.306, .204), (.274, .178), (.238, .186))):
    d = np.array((x - .266, y - .232)); d = d / np.linalg.norm(d); b = np.array((.266, .232)) + d * .056
    paw.both(limb((.266 + d[0] * .020, .232 + d[1] * .020, .082), (b[0], b[1], .090), .0220, .0185), "handL", k=.012)
    CL.both(limb((b[0] + d[0] * .008, b[1] + d[1] * .008, .092), (b[0] + d[0] * .050, b[1] + d[1] * .050, .102), .0145, .0040), "handL", k=0)
paw.both(limb((.236, .262, .086), (.216, .276, .100), .0190, .0160), "handL", k=.014); CL.both(limb((.214, .278, .102), (.198, .288, .110), .0110, .0035), "handL", k=0)
# One bare foot, until the welly turns up
toe = m.part("foot", PINK, 900, 80, gloss=.15, trans=.5, soft=.02)
toe.add(ball((-.088, .032, .026), (.050, .034, .066)), "footR")
for x in (-.120, -.088, -.056): toe.add(limb((x, .026, .072), (x * 1.04, .022, .092), .0185, .0150), "footR", k=.012); CL.add(limb((x * 1.04, .022, .098), (x * 1.06, .016, .118), .0100, .0035), "footR", k=0)
toe.cut(plane((0, 1, 0), .003), .005)
def welly(part, joint, s):
    part.add(ball((s * .088, .044, .036), (.060, .046, .088)), joint).add(cone(.040, .150, .058, .064, (s * .086, -.004), .012), joint, k=.03).cut(plane((0, 1, 0), .003), .005)
    part.add(ring((s * .086, .150, -.004), .062, .0105), joint, k=.004, color="#ffe9e2").paint(Shape(lambda p: p[..., 1] - .016, (-9,) * 3, (9,) * 3), "#fff3ea", .003)
    part.cut(cone(.120, .200, .050, .050, (s * .086, -.004)), .004)
welly(m.part("welly1", RED, 1200, 92, gloss=.85, trans=.12, soft=.01), "footL", 1); welly(m.part("welly2", RED, 1200, 92, gloss=.85, trans=.12, soft=.01), "welly", -1)
# The coat. A little too big, and more hole than coat
body = cone(.098, .392, .222, .118, (0, -.002), .03).bump(lambda p: np.cos(np.arctan2(p[..., 0], p[..., 2]) * 7) * np.clip((.30 - p[..., 1]) / .2, 0, 1), .0065)
coat = m.part("coat", YELLOW, 5200, 156, gloss=.80, trans=.28, soft=.02)
C = Slide(("hem", .125), ("body", .200), ("chest", .315))
coat.add(body, C).both(limb((.128, .344, .006), (.226, .272, .054), .054, .056), "armL", k=.022)
coat.cut(cone(.060, .378, .212, .098, (0, -.002), .02), .004)
for s in (1, -1): coat.cut(limb((s * .196, .294, .040), (s * .262, .244, .076), .043, .046), .004)
coat.cut(ball((0, .402, .000), (.110, .034, .098)), .006)
for c, r in GAPS: coat.cut(ball(c, (r, r, r * 1.6) if abs(c[0]) < .14 else (r * 1.6, r, r * 1.2)), .003)
coat.paint(Shape(lambda p: np.abs(p[..., 1] - .112) - .009, (-9,) * 3, (9,) * 3), DARK, .003).paint(Shape(lambda p: np.where(p[..., 2] > 0, np.abs(p[..., 0]) - .0028, 1.), (-9,) * 3, (9,) * 3), DARK, .002)
collar = m.part("collar", "#ffd23a", 900, 110, gloss=.8, trans=.25, soft=.01)
collar.add(ring((0, .388, .004), .112, .020, squash=.92), "chest")
but = m.part("buttons", "#e2463a", 300, 90, gloss=.8, trans=.2)
for y, z in ((.345, .131), (.297, .158)): but.add(ball((0, y, z), (.0150, .0150, .0085)), "chest")
# The pocket: everything goes in at the top, and out at the bottom
pk = m.part("pocketbag", "#ffb400", 1700, 112, gloss=.6, trans=.25, soft=.015)
PA, PB, PC, PY, PZ = .128, .086, .098, .190, .146
front = lambda x, y: PZ + PC * np.sqrt(np.maximum(1 - (x / PA) ** 2 - ((y - PY) / PB) ** 2, .0004))
pk.add(ball((0, PY, PZ), (PA, PB, PC)).cut(plane((0, -1, 0), -.236), .006).cut(ball((0, .240, PZ), (.108, .060, .078)), .004), "pocket")
pk.add(tube([(x, .236, front(x, .236) - .002) for x in (-.104, -.080, -.042, 0, .042, .080, .104)], [.0090] * 7), "pocket", k=.004, color=DARK)
for i in range(9):
    a = np.pi * (i + .5) / 9; x, y = np.cos(a) * .096, .196 - np.sin(a) * .060; pk.paint(ball((x, y, front(x, y)), (.0110, .0042, .014)).turned(rot(rz=90 + np.degrees(a)), (x, y, front(x, y))), "#fff2cf", .0015)
void = m.part("void", "#120a1e", 500, 110, gloss=.0, soft=.01, ao=0)
A = np.linspace(0, 2 * np.pi, 9)[:-1]
hole = Shape(lambda p: np.maximum(np.hypot(p[..., 0] - .004, (p[..., 1] - .192) * 1.15) - .0275 - .0045 * np.sin(np.arctan2(p[..., 1] - .192, p[..., 0]) * 5 + 1), np.abs(p[..., 2] - front(p[..., 0], p[..., 1])) - .0042) * .7, (-.06, .14, .18), (.06, .25, .25))
void.add(hole, "hole")
yarn = m.part("stitches", RED, 900, 150, kind="knit", gloss=.1, soft=.005)
for i in range(3):
    x, y = .004 + (i - 1) * .030, .192; z = float(front(x, y)) + .006
    for s in (1, -1): yarn.add(limb((x - .012, y - s * .021, z - .003), (x + .012, y + s * .021, z - .003), .0062), f"stitch{i}", k=0)
# A sou'wester with a hole at the top: a tuft has moved out
hat = m.part("hat", YELLOW, 2600, 124, gloss=.80, trans=.28, soft=.015)
R = rot(rx=-7); H = (0, .560, -.004); B = Slide(("brim", -.150), ("hat", -.060), axis=2)
crown = ball((0, .560, -.006), (.150, .118, .138)).cut(plane((0, 1, 0), .552), .004)
hat.add(crown.turned(R, H), "hat")
flap = Shape(lambda p: np.maximum(np.abs(p[..., 1] - .556 + .50 * np.clip(np.hypot(p[..., 0], p[..., 2]) - .130, 0, 1) + .55 * np.clip(-p[..., 2] - .13, 0, 1)) - .0068, np.hypot(p[..., 0] / .200, (p[..., 2] + .026) / np.where(p[..., 2] > -.026, .184, .218)) * .19 - .19) * .75, (-.23, .40, -.27), (.23, .60, .19))
hat.add(flap.turned(R, H), B, k=.012).cut(ball((0, .528, -.004), (.142, .124, .130)), .004)
hat.paint(Shape(lambda p: np.abs(np.hypot(p[..., 0] / .200, (p[..., 2] + .026) / np.where(p[..., 2] > -.026, .184, .218)) - .950) * .19 - .0042, (-9,) * 3, (9,) * 3), DARK, .002)
T = (.050, .668, -.020)
hat.cut(ball(T, (.030, .040, .030)), .003).cut(ball((-.112, .628, -.070), (.030, .030, .034)), .003)
tuft = m.part("tuft", "#8a7ab0", 700, 80, fur=.024, trans=.4, soft=.03)
tuft.add(limb((.046, .640, -.020), (.062, .702, -.012), .024, .012), "hat").add(limb((.050, .650, -.020), (.030, .706, -.030), .016, .006), "hat", k=.01).add(ball((-.106, .616, -.066), (.026, .026, .030)), "hat", k=0)
# Glasses as thick as jam jars
gl = m.part("frames", "#27a99c", 1300, 150, gloss=.8, trans=.2, soft=.006)
for s in (1, -1): gl.add(ring((s * .066, .490, .164), .0535, .0080, axis="z").turned(rot(ry=s * 13, rx=-3), (s * .066, .490, .164)), "glasses", k=.004)
gl.add(tube([(-.018, .498, .176), (0, .506, .182), (.018, .498, .176)], [.0070] * 3), "glasses", k=.006).both(limb((.118, .494, .148), (.146, .500, .060), .0062), "glasses", k=.004)
brow = m.part("brows", DEEP, 500, 60, kind="hair", fur=.010, trans=.2)
m.pair("browL", "head", (.066, .556, .130)); brow.both(limb((.036, .551, .160), (.098, .543, .138), .0082, .0058), "browL")
# What comes back: the lamp for the hat ...
lamp = m.part("lampcase", "#8d97a6", 900, 130, kind="metal", gloss=.9, soft=.006)
lamp.add(tube([(0, .618, .104), (0, .618, .150)], [.036, .040]).cut(plane((0, 0, -1), -.150), .003), "lamp", k=0).add(ring((0, .618, .152), .0375, .0062, axis="z"), "lamp", k=.002)
glow = m.part("bulb", "#fff0a0", 300, 90, kind="glow", soft=.01, ao=0); glow.add(ball((0, .618, .148), (.033, .033, .016)), "lamp")
# ... and Bamse, who has been hugged on the one side
bear = m.part("bamse", "#b5642c", 1500, 130, fur=.007, trans=.35, soft=.012)
bear.add(ball((0, .298, .192), (.040, .036, .034)), "bamse").add(ball((0, .238, .178), (.040, .044, .030)), "bamse", k=.012)
for s in (1, -1): bear.add(ball((s * .031, .328, .190), (.0155, .0155, .0100)), "bamse", k=.006).add(limb((s * .034, .252, .196), (s * .056, .236, .222), .0135, .0125), "bamse", k=.008)
bear.add(ball((0, .290, .222), (.0190, .0150, .0125)), "bamse", k=.006, color="#f0c48c")
eye = m.part("bamseeyes", "#1c1220", 300, 150, gloss=.95, soft=.004); eye.add(ball((.0145, .305, .2235), (.0058, .0062, .0045)), "bamse", k=0).add(ball((0, .2945, .2335), (.0062, .0046, .0040)), "bamse", k=0)
but2 = m.part("bamsebutton", "#4aa3e0", 200, 150, gloss=.8, soft=.004); but2.add(ball((-.0150, .305, .2225), (.0088, .0088, .0036)), "bamse", k=0)
scarf = m.part("bamsescarf", "#58b9e8", 500, 130, kind="knit", soft=.006); scarf.add(ring((0, .266, .192), .0310, .0088), "bamse").add(limb((.020, .262, .222), (.030, .236, .232), .0085, .0095), "bamse", k=.004)
for s in (1, -1): m.eye("head", (s * .064, .490, .112), .050, iris="#6b4a9e", iris2="#c9aef2", ring="#2a1746", lid="#5d5080", size=.84, pupil=.58, aim=(s * 5, 0), squash=(1, 1.06, .9))
m.build("public/models/hulda.mdl")
