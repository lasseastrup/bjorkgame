"""Mormor: tiny, round and quick. Silver bun with knitting needles, big glasses, star-pattern cardigan,
flowery dress, an apron with a pocket full of yarn, thick stockings and felt slippers."""
from sculpt import *
m = Model("mormor")
m.joint("hips", None, (0, .415, 0)).joint("spine", "hips", (0, .52, 0)).joint("chest", "spine", (0, .64, 0)).joint("head", "chest", (0, .795, 0))
m.pair("armL", "chest", (.118, .722, 0)).pair("foreL", "armL", (.255, .685, .006)).pair("handL", "foreL", (.378, .652, .018))
m.pair("legL", "hips", (.080, .345, 0)).pair("shinL", "legL", (.084, .195, 0)).pair("footL", "shinL", (.086, .060, -.004))
m.joint("hem", "hips", (0, .40, 0)).joint("bun", "head", (0, 1.150, -.055)).joint("glasses", "head", (0, .985, .190)).joint("bow", "hips", (0, .560, -.200))
# Knitting: the two needles and the little scarf are placed between the hands by the game.
m.joint("needleL", "chest", (.05, .56, .26)).joint("needleR", "chest", (-.05, .56, .26)).joint("scarf", "chest", (0, .55, .26)).joint("scarf2", "scarf", (0, .47, .26)).joint("yarn", "hips", (-.02, .475, .225))
# Hands and cuffs are drawn hanging at 45 degrees and then lifted out to where the arms are.
lift = lambda sh, d=np.array((.060, .130, -.004), np.float32): (lambda t: Shape(lambda p: t.f(p - d), t.lo + d, t.hi + d))(sh.turned(rot(rz=30), (.318, .522, .022)))
ang = lambda p: np.arctan2(p[..., 0], p[..., 2])
SQ = .93
tor = lambda y, R, r, sq=SQ, fl=1.0: Shape(lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] / sq) - R, (p[..., 1] - y) * fl) - r, (-R - r, y - r / fl, -R - r), (R + r, y + r / fl, R + r))

# --- Head ------------------------------------------------------------------------------------
H = (0, .985, 0)
head = m.part("head", "#ffffff", 2300, 96, kind="face", trans=.25, soft=.02)
head.add(ball(H, (.206, .184, .186)), "head").both(ball((.100, .922, .080), (.104, .088, .100)), "head", k=.08).add(ball((0, .880, .078), (.080, .052, .070)), "head", k=.06)
head.add(ball((0, .842, .030), (.110, .046, .092)), "head", k=.05)  # a soft second chin
head.add(limb((0, .765, 0), (0, .85, .0), .056, .062), "head", k=.03)
head.add(ball((0, .940, .194), (.036, .031, .033)), "head", k=.022).both(ball((.024, .932, .186), (.017, .015, .017)), "head", k=.016)
head.paint(ball((0, .938, .215), .036), "#ffb6a0", .03)
for sx in (1, -1): head.paint(ball((sx * .125, .905, .150), (.050, .040, .060)), "#ffb7a2", .06)
ears = m.part("ears", "#ffffff", 460, 36, kind="skin", trans=.7)
ears.both(ball((.202, .965, -.012), (.022, .050, .037)).cut(ball((.222, .968, .004), (.012, .030, .021)), .008), "head")
pearls = m.part("pearls", "#f3e6d0", 200, 90, gloss=.85)
pearls.both(ball((.210, .905, .002), .0135), "head")

# --- Hair: swept back from a middle parting into a twisted bun ------------------------------------
face = ball((0, .925, .165), (.176, .172, .165))
hair = m.part("hair", "#ffffff", 2500, 104, kind="hair", gloss=.16, soft=.03)
hair.add(ball((0, 1.006, -.014), (.222, .188, .204)).cut(face, .03).cut(plane((0, 1, 0), .882), .04), "head")
for s in (1, -1):
    hair.add(tube([(s * .004, 1.176, .085), (s * .060, 1.140, .150), (s * .128, 1.085, .150), (s * .180, 1.020, .098), (s * .205, .965, .030)], [.020, .036, .036, .032, .020]), "head", k=.016)
    hair.add(tube([(s * .004, 1.188, .030), (s * .090, 1.170, .100), (s * .165, 1.105, .085), (s * .208, 1.030, .030), (s * .206, .960, -.030)], [.022, .036, .038, .034, .020]), "head", k=.014)
    hair.add(tube([(s * .010, 1.190, -.030), (s * .105, 1.172, .025), (s * .180, 1.100, .000), (s * .205, 1.010, -.050), (s * .180, .930, -.075)], [.020, .034, .038, .036, .020]), "head", k=.014)
    hair.add(tube([(s * .120, .930, -.150), (s * .110, 1.030, -.180), (s * .070, 1.130, -.130), (0, 1.170, -.080)], [.030, .040, .038, .030]), "head", k=.02)
    hair.add(tube([(s * .196, .960, .070), (s * .206, .925, .072), (s * .196, .895, .062), (s * .204, .872, .060)], [.012, .012, .009, .003]), "head", k=.012)  # a loose curl
hair.add(tube([(0, .900, -.175), (0, 1.020, -.200), (0, 1.140, -.130)], [.030, .044, .036]), "head", k=.02)
coil = [(np.sin(a) * r, y, -.058 + np.cos(a) * r) for a, r, y in [(t * 2 * np.pi * 2.35 + .6, .064 - .050 * t ** 1.5, 1.176 + .108 * t ** .85) for t in np.linspace(0, 1, 15)]]
hair.add(tube(coil, [.041, .042, .040, .037, .031, .022]), "bun", k=.010).add(ball((0, 1.215, -.058), (.060, .060, .060)), "bun", k=.01)
pins = m.part("pins", "#2f9fa8", 520, 80, gloss=.6)
for (a, b, c) in (((.150, 1.180, .015), (-.142, 1.330, -.095), "#22949c"), ((-.150, 1.195, .010), (.138, 1.322, -.110), "#e0902a")):
    pins.add(limb(a, b, .0068, .0068), "bun", k=0, color=c).add(ball(b, .0185), "bun", k=.004, color=c)

# --- Glasses ---------------------------------------------------------------------------------------
gl = m.part("glasses", "#d79a35", 1100, 120, kind="metal", gloss=.9, soft=.02)
GY, GZ, GX, GR = .968, .218, .0855, .0705
for s in (1, -1):
    r = ring((s * GX, GY, GZ), GR, .0058, axis="z").turned(rot(ry=s * 9, rx=-4), (s * GX, GY, GZ))
    gl.add(r, "glasses", k=0)
    gl.add(tube([(s * .154, .982, .206), (s * .196, .990, .150), (s * .212, .996, .050), (s * .214, .994, -.010), (s * .208, .972, -.045)], [.0052, .0050, .0048, .0048, .005]), "glasses", k=.003)
gl.add(tube([(.018, .975, .226), (.008, .990, .232), (-.008, .990, .232), (-.018, .975, .226)], [.0052, .0052]), "glasses", k=.003)
m.meta["lens"] = [[s * GX, GY, GZ, GR, s * 9, -4] for s in (1, -1)]

# --- Dress, cardigan, apron ----------------------------------------------------------------------------
down = Slide(("hem", .32), ("hips", .43), ("spine", .55), ("chest", .67))
skirt = [(.205, .264), (.225, .269), (.29, .266), (.36, .256), (.44, .236), (.52, .185), (.62, .125), (.70, .105), (.74, .103), (.79, .072)]
dress = m.part("dress", "#cf4365", 1300, 84, kind="cloth", trans=.15, soft=.04)
dress.add(lathe(skirt, squash=SQ).bump(lambda p: np.cos(ang(p) * 11) * np.clip((.42 - p[..., 1]) / .2, 0, 1), .0052), down)
dress.cut(lathe([(.10, .25), (.215, .246), (.30, .20), (.36, .10), (.37, .02)], squash=SQ), .01)
lace = m.part("lace", "#e9dcc6", 620, 110, soft=.03)
lace.add(tor(.206, .2655, .0125).bump(lambda p: np.cos(ang(p) * 34), .0045), "hem")
collar = m.part("collar", "#ece0cc", 460, 60, soft=.02)
for s in (1, -1): collar.add(tube([(s * .004, .775, .098), (s * .045, .778, .088), (s * .078, .790, .045), (s * .080, .800, -.02), (s * .03, .806, -.07)], [.018, .021, .020, .017, .014]), "chest", k=.004)
brooch = m.part("brooch", "#e8a52c", 200, 26, kind="metal", gloss=.9)
brooch.add(ball((0, .770, .120), (.017, .017, .009)), "chest").add(ball((0, .770, .127), (.008, .008, .006)), "chest", k=0, color="#d8384c")

cprof = [(.398, .252), (.43, .260), (.50, .255), (.57, .231), (.64, .193), (.70, .149), (.745, .110), (.775, .082)]
card = m.part("cardigan", "#ffffff", 2300, 108, kind="accent", soft=.016)
body = lathe(cprof, squash=SQ).grow(.006)
card.add(body, down).cut(lathe([(.30, .238), (.398, .238), (.45, .20), (.50, .10), (.52, .02)], squash=SQ), .008)
card.cut(ball((0, .800, .110), (.052, .085, .075)), .012)  # open at the throat
card.both(limb((.098, .722, 0), (.255, .685, .006), .063, .058), "armL", k=.045).both(limb((.255, .685, .006), (.342, .662, .014), .058, .063), "foreL", k=.02)
ribs = m.part("ribs", "#14626b", 1300, 120, soft=.03)
rib = lambda n, a: (lambda p: np.cos(ang(p) * n) * a)
ribs.add(tor(.410, .2545, .0135, SQ, .62).bump(rib(40, 1), .0022), down)
cd = np.array((.0707, -.0707, .009), np.float32); cd /= np.linalg.norm(cd)
def cuffrib(p):
    q = p - V(.303, .537, .020); q = q - (q @ cd)[..., None] * cd; u = np.cross(cd, V(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(cd, u); return np.cos(np.arctan2(q @ u, q @ w) * 13)
ribs.both(lift(limb((.294, .546, .019), (.314, .526, .022), .049, .049).cut(limb((.312, .528, .022), (.34, .50, .026), .040, .042), .004).bump(cuffrib, .0018)), "foreL", k=0)
for s in (1, -1): ribs.add(tube([(s * .012, .575, .222), (s * .013, .64, .188), (s * .018, .70, .146), (s * .048, .748, .098), (s * .076, .782, .038), (s * .070, .792, -.030), (0, .796, -.072)], [.0115, .012, .0125, .0125, .012]), Slide(("spine", .55), ("chest", .67)), k=.004)
buttons = m.part("buttons", "#e8a52c", 360, 70, gloss=.6)
for y, z in ((.608, .216), (.655, .190), (.700, .160)): buttons.add(ball((.002, y, z + .006), (.0135, .0135, .0075)), Slide(("spine", .55), ("chest", .67)), k=0)

R = lathe([(.215, .275), (.29, .276), (.36, .268), (.40, .271), (.45, .271), (.53, .254), (.575, .238), (.60, .224)], squash=SQ)
front = Shape(lambda p: np.maximum(np.maximum(np.abs(ang(p)) * .24 - .228 - .02 * np.cos((p[..., 1] - .24) * 9), p[..., 1] - .572), -p[..., 1] + .238 + .10 * np.clip(np.abs(ang(p)) - .55, 0, 1) ** 1.6), (-.3, .23, -.02), (.3, .58, .3))
apron = m.part("apron", "#cdbfa8", 1300, 104, kind="outfit", trans=.15, soft=.05)
apron.add(R.grow(.009).cut(R.grow(-.016)).within(front, .008), down)
apron.add(R.grow(.016).cut(R.grow(-.01)).within(Shape(lambda p: np.maximum(np.abs(p[..., 0]) - .096 + .25 * np.clip(.40 - p[..., 1], 0, 1), np.abs(p[..., 1] - .413) - .062), (-.1, .34, .05), (.1, .48, .3)), .008), down, k=.002, color="#c4b597")
apron.add(R.grow(.0215).cut(R.grow(-.01)).within(Shape(lambda p: np.maximum(np.abs(p[..., 0]) - .100, np.abs(p[..., 1] - .467) - .011), (-.11, .45, .05), (.11, .48, .3)), .006), down, k=.002, color="#cf3a52")
waist = m.part("waist", "#c9344c", 1000, 100, kind="outfit", soft=.03)
waist.add(tor(.566, .2405, .0125, SQ, .55), Slide(("hips", .43), ("spine", .55), ("chest", .67)))
for s in (1, -1):
    waist.add(tube([(0, .566, -.232), (s * .045, .612, -.250), (s * .098, .606, -.248), (s * .092, .562, -.246), (s * .040, .556, -.242), (0, .566, -.232)], [.014, .017, .020, .018, .014, .012]), "bow", k=.012)
    waist.add(tube([(s * .004, .560, -.234), (s * .030, .500, -.264), (s * .050, .420, -.268), (s * .066, .345, -.274)], [.012, .016, .018, .019]), "bow", k=.012)
waist.add(ball((0, .566, -.240), (.024, .022, .018)), "bow", k=.008)
yarn = m.part("yarn", "#e09a22", 620, 64, soft=.02)
Y = V(-.022, .494, .254)
yarn.add(ball(Y, .050).bump(lambda p: np.cos((p - Y) @ V(150, 170, 40)) * .5 + np.cos((p - Y) @ V(-120, 160, 90)) * .5, .0026), "yarn")
yarn.add(tube([(.012, .517, .286), (.050, .502, .293), (.066, .457, .297), (.050, .420, .299), (.074, .395, .300)], [.0052, .0050]), down, k=0)

# --- Legs, slippers, hands -------------------------------------------------------------------------------
legs = m.part("legs", "#d99b2b", 700, 66, soft=.025)
legs.both(limb((.078, .38, 0), (.084, .195, 0), .060, .050), "legL", k=0).both(limb((.084, .195, 0), (.086, .085, -.002), .049, .045).bump(lambda p: np.cos(p[..., 1] * 150) * np.clip((.17 - p[..., 1]) / .06, 0, 1), .0035), "shinL", k=.02)
slip = m.part("slippers", "#7f70a0", 1150, 78, kind="plain", soft=.015, trans=.1)
slip.both(ball((.092, .052, .040), (.066, .050, .098)), "footL").both(ball((.087, .052, -.030), (.056, .048, .056)), "footL", k=.03)
slip.cut(plane((0, 1, 0), .006), .012).cut(limb((.0865, .10, -.012), (.0865, .16, -.012), .050, .056).join(limb((-.0865, .10, -.012), (-.0865, .16, -.012), .050, .056)), .008)
slip.both(ring((.0868, .090, -.012), .050, .0130), "footL", k=.004, color="#efe3cf")
sole = limb((.087, .016, -.030), (.094, .016, .065), .054, .064).within(box((.09, .009, .02), (.1, .010, .2)), .004)
slip.both(sole, "footL", k=.002, color="#5d5272")
slip.both(ball((.095, .112, .088), .029).bump(lambda p: noise(p, 90), .005), "footL", k=.003, color="#cf3a52")
hands = m.part("hands", "#ffffff", 760, 58, kind="skin", trans=.4, soft=.01)
hands.both(lift(ball((.340, .500, .026), (.037, .047, .039)).turned(rot(rz=42), (.340, .500, .026))), "handL").both(lift(limb((.334, .517, .049), (.342, .495, .077), .0160, .0138)), "handL", k=.014)
for i in range(3): hands.both(lift(limb((.358, .491, .047 - i * .021), (.372, .461, .052 - i * .022), .0170, .0150)), "handL", k=.012)

# --- Knitting (optional group) -------------------------------------------------------------------------------
for s, c in ((1, "#22949c"), (-1, "#e0902a")):
    j = "needleL" if s > 0 else "needleR"
    k = m.part("needle" + j[-1], c, 200, 50, gloss=.6, group="knitting"); k.add(limb((s * .05, .56, .26), (s * .05, .56, .44), .0058, .0040), j).add(limb((s * .05, .56, .26), (s * .05, .56, .19), .0058), j).add(ball((s * .05, .56, .185), .0150), j)
sc = m.part("scarf", "#e0435e", 900, 70, kind="knit", group="knitting", soft=.03)
sc.add(box((0, .475, .26), (.062, .088, .011), .010).bump(lambda p: np.cos(p[..., 0] * 240) * np.cos(p[..., 1] * 90), .0022), Slide(("scarf2", .43), ("scarf", .53)))
for i, c in enumerate(("#f0b429", "#4fa75e", "#3f9fc4", "#8f63c9")): sc.paint(Shape(lambda p, y=.505 - i * .030: np.abs(p[..., 1] - y) - .0085, (-9,) * 3, (9,) * 3), c, .003)
m.meta["note"] = "groups: base, knitting"
if __name__ == "__main__": m.build("public/models/mormor.mdl")
