"""Snuser: a flying vacuum cleaner that is convinced it is a police dog. One big lens, a hose for a nose,
propellers for ears, a power cord for a tail. Optional groups turn it into a snowman or cover it in flowers."""
from sculpt import *
m = Model("snuser")
C = V(0, .50, 0)
m.joint("body", None, C).joint("head", "body", (0, .50, .065)).joint("lens", "head", (0, .50, .175)).joint("visor", "head", (0, .640, .185)).joint("lamp", "head", (0, .690, .075))
m.pair("earL", "head", (.095, .635, .070)).pair("propL", "earL", (.222, .842, .050))
m.joint("hose1", "head", (0, .372, .190)).joint("hose2", "hose1", (0, .338, .288)).joint("hose3", "hose2", (0, .245, .335)).joint("nozzle", "hose3", (0, .150, .338))
m.joint("tail1", "body", (0, .575, -.250)).joint("tail2", "tail1", (0, .650, -.320)).joint("tail3", "tail2", (0, .745, -.335)).joint("plug", "tail3", (0, .820, -.290))
m.pair("wheelL", "body", (.158, .395, -.130))
m.joint("snowBase", None, (0, .02, 0)).joint("snowHead", "body", (0, .50, .01)).joint("bucket", "head", (0, .705, .030)).joint("carrot", "head", (0, .405, .215))
moved = lambda t, d: (lambda D: Shape(lambda p: t.f(p - D), t.lo + D, t.hi + D))(np.array(d, np.float32))
along = lambda prof, k=(0, 0): moved(lathe(prof, c=k).turned(rot(rx=90), (0, 0, 0)), C)   # a lathe whose axis is z, through the body
zring = lambda z, R, r, fl=1.0: Shape(lambda p: np.hypot(np.hypot(p[..., 0], p[..., 1] - .50) - R, (p[..., 2] - z) * fl) - r, (-R - r, .5 - R - r, z - r / fl), (R + r, .5 + R + r, z + r / fl))

# --- Enamel: canister behind, lens housing in front ------------------------------------------------------
shell = m.part("shell", "#b9bbc0", 2400, 96, kind="accent", gloss=.62, soft=.01)
shell.add(along([(-.292, .030), (-.285, .070), (-.255, .112), (-.20, .142), (-.10, .158), (.0, .160), (.038, .153)]), "body")
shell.add(along([(.072, .150), (.092, .172), (.140, .184), (.185, .181), (.212, .166)]), "head", k=0).cut(ball((0, .50, .262), .152), .008)
shell.add(zring(-.150, .1515, .0075, .8), "body", k=.004).add(ball((0, .392, .165), (.082, .066, .070)), "head", k=.03)
shell.both(limb((.088, .625, .070), (.118, .665, .068), .040, .026), "earL", k=.0).both(ball((.222, .838, .050), (.040, .034, .040)), "earL")
dark = m.part("rubber", "#4a4b52", 2200, 118, gloss=.3, soft=.012)
dark.add(zring(.040, .1455, .010), "body").add(zring(.055, .1455, .010), Slide(("body", .04), ("head", .07), axis=2), k=.004).add(zring(.069, .1465, .010), "head", k=.004)
dark.both(limb((.112, .660, .068), (.212, .822, .052), .0145, .0125).bump(lambda p: np.cos(p[..., 1] * 330), .0022), "earL")
dark.add(tube([(0, .652, -.035), (0, .700, -.060), (0, .706, -.125), (0, .648, -.180)], [.017, .0145, .0145, .017]), "body")  # carrying handle
# the hose: a corrugated nose
HP = [(0, .374, .175), (0, .372, .235), (0, .338, .288), (0, .295, .318), (0, .245, .335), (0, .190, .340), (0, .145, .338)]
def ribs_(p):
    a = np.arctan2(p[..., 2] - .185, p[..., 1] - .245 + 1e-6); return np.where(p[..., 1] > .245, np.cos(a * 17), np.cos((p[..., 1] - .245) * 130 - np.pi / 2 * 17))
dark.add(tube(HP[:3], [.044, .043, .041]).bump(ribs_, .0045), "hose1").add(tube(HP[2:5], [.041, .040]).bump(ribs_, .0045), "hose2", k=.012).add(tube(HP[4:], [.040, .039, .038]).bump(ribs_, .0045), "hose3", k=.012)
# nozzle: a wide brush, worn like a moustache
noz = m.part("nozzle", "#8c8e95", 900, 58, gloss=.55, soft=.01)
noz.add(limb((0, .150, .338), (0, .118, .345), .046, .050), "nozzle").add(box((0, .092, .362), (.118, .026, .046), .022), "nozzle", k=.03).add(box((0, .074, .362), (.124, .0085, .052), .008), "nozzle", k=.004, color="#4a4b52")
br = m.part("bristles", "#6d6257", 900, 90, soft=.01)
br.add(box((0, .052, .362), (.116, .022, .044), .010).bump(lambda p: np.cos(p[..., 0] * 330) * np.clip((.075 - p[..., 1]) * 30, 0, 1), .0055), "nozzle")
wh = m.part("wheels", "#3d3e44", 900, 86, gloss=.35, soft=.01)
wh.both(ring((.170, .395, -.130), .058, .021, axis="x", squash=1.1), "wheelL").both(ball((.170, .395, -.130), (.020, .050, .050)), "wheelL", color="#9b9da3").both(ball((.188, .395, -.130), (.010, .016, .016)), "wheelL", color="#6a6c73")
wh.add(ring((0, .328, .045), .022, .014, axis="x"), "body").add(limb((0, .332, .045), (0, .355, .045), .014), "body", color="#6a6c73")
chrome = m.part("chrome", "#c9ccd2", 1300, 120, kind="metal", gloss=.9, soft=.01)
chrome.add(zring(.206, .1555, .0155), "head")
chrome.both(ball((.222, .878, .050), (.014, .016, .014)), "propL").both(limb((.158, .395, -.130), (.10, .41, -.130), .012), "body")
for a in range(4):  # rivets on the housing
    q = np.radians(45 + a * 90); chrome.add(ball((np.sin(q) * .183, .5 + np.cos(q) * .183, .140), .0085), "head")
for sx in (1, -1): chrome.add(limb((sx * .011, .838, -.262), (sx * .011, .860, -.236), .0050), "plug")
vis = m.part("visor", "#8f9198", 900, 92, kind="accent", gloss=.62, soft=.01)
VS = ball((0, .50, .185), .189)
def peak(p):  # a cap's peak: a slice of a sphere shell with a round, curved front edge
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; e = np.maximum(np.maximum((.592 + .9 * x * x - y) * .9, .168 - z), (z - .300 + 1.6 * x * x) * .9)
    q = np.stack([np.maximum(np.abs(VS.f(p)) - .0045, 0), np.maximum(e + .008, 0)], -1); return np.linalg.norm(q, axis=-1) - .0055
vis.add(Shape(peak, (-.2, .56, .155), (.2, .71, .32)), "visor")
prop = m.part("props", "#6a6c73", 720, 130, gloss=.4, soft=.01)
for k in range(3):
    a = np.radians(k * 120 + 20); d = V(np.cos(a), 0, np.sin(a)); prop.both(limb(V(.222, .876, .050) + d * .012, V(.222, .876, .050) + d * .118, .016, .021).turned(rot(), (0, 0, 0)).within(Shape(lambda p: np.abs(p[..., 1] - .876) - .0052, (-1, .868, -1), (1, .884, 1)), .003), "propL", k=0)
cord = m.part("cord", "#3f4046", 900, 72, gloss=.35, soft=.03)
cord.add(tube([(0, .572, -.240), (0, .610, -.290), (0, .650, -.320)], [.020, .0135, .0125]), "tail1").add(tube([(0, .650, -.320), (0, .698, -.337), (0, .745, -.335)], [.0125]), "tail2", k=0).add(tube([(0, .745, -.335), (0, .790, -.322), (0, .815, -.294)], [.0125, .014]), "tail3", k=0)
cord.add(limb((0, .812, -.297), (0, .838, -.265), .020, .029), "plug", k=.006).add(ball((0, .840, -.262), (.030, .022, .022)).turned(rot(rx=40), (0, .840, -.262)), "plug", k=.006)
gl = m.part("glow", "#ffffff", 700, 110, kind="glow", trans=.5, soft=.01)
gl.add(limb((0, .690, .075), (0, .718, .075), .028, .025), "lamp").both(ring((.222, .834, .050), .0385, .0085), "earL").add(ball((0, .500, -.292), (.021, .021, .014)), "body")
cage = m.part("cage", "#7e8087", 420, 60, kind="metal", gloss=.8)
cage.add(ring((0, .686, .075), .031, .009), "lamp").add(tube([(.031, .688, .075), (.030, .728, .075), (0, .752, .075), (-.030, .728, .075), (-.031, .688, .075)], [.0038]), "lamp")

# --- Snowman (group snow) ------------------------------------------------------------------------------------
sn = m.part("snowballs", "#d6e2ee", 2800, 84, group="snow", trans=.3, soft=.01, ao=.8)
lump = lambda p: np.sin(p[..., 0] * 17 + 1) * np.sin(p[..., 1] * 14) * np.sin(p[..., 2] * 16 + 2) + .5 * np.sin(p[..., 0] * 31) * np.sin(p[..., 1] * 27 + 1) * np.sin(p[..., 2] * 29)
sn.add(ball((0, .215, 0), (.285, .240, .280)).bump(lump, .010), "snowBase").add(ball((0, .54, .005), (.236, .226, .226)).bump(lump, .008).cut(ball((0, .50, .262), .150), .02), "snowHead", k=0)
coal = m.part("coal", "#33303a", 600, 100, group="snow", gloss=.35)
for i, (x, y, z) in enumerate(((0, .335, .252), (.004, .245, .276), (0, .155, .270))): coal.add(ball((x, y, z), (.022, .021, .016)).bump(lambda p: noise(p, 60), .004), "snowBase")
car = m.part("carrot", "#ec7a1c", 420, 50, group="snow", gloss=.2)
car.add(limb((0, .405, .200), (0, .418, .395), .036, .006).bump(lambda p: np.cos(p[..., 2] * 170 + p[..., 0] * 40), .0018), "carrot")
bk = m.part("bucket", "#a9b0b8", 900, 66, kind="metal", gloss=.8, group="snow", soft=.02)
bk.add(cone(.735, .905, .118, .082, c=(0, .030), round=.006).cut(cone(.70, .890, .112, .076, c=(0, .030), round=.004), .002).turned(rot(rz=-11, rx=-6), (0, .74, .03)), "bucket")
for y, r in ((.742, .119), (.845, .097)): bk.add(ring((0, y, .030), r, .0062).turned(rot(rz=-11, rx=-6), (0, .74, .03)), "bucket", k=.003)
bk.add(tube([(.112, .765, .030), (.150, .735, .080), (.120, .690, .140), (.02, .676, .165), (-.085, .720, .140), (-.115, .785, .070), (-.105, .800, .030)], [.0052]), "bucket", k=0)

# --- After the finale (group flowers) ---------------------------------------------------------------------------
def flower(part, c, R, r, col, joint, n=6, mid="#f0b429"):
    """Petals around a button, facing along R's z axis."""
    c = np.array(c, np.float32)
    for k in range(n):
        T = R @ rot(rz=360 * k / n); o = c + T @ V(r * .62, 0, 0)
        part.add(moved(ball((0, 0, 0), (r * .46, r * .34, r * .15)).turned(T, (0, 0, 0)), o), joint, k=.002, color=col)
    part.add(ball(c + R @ V(0, 0, r * .10), r * .30), joint, k=.002, color=mid)
fl = m.part("flowers", "#e8527a", 2600, 118, group="flowers", trans=.4, soft=.008)
bunch = ((0, -.095, .362, "#e8436a", .054, 0, 0), (.070, -.070, .372, "#f2efe2", .046, 0, 32), (-.070, -.074, .358, "#7b62d0", .048, 0, -32), (.026, -.050, .418, "#f0a020", .042, -40, 8), (-.030, -.055, .310, "#3f9fd0", .042, 40, -8))
for x, y, z, col, r, tx, tz in bunch: flower(fl, (x, y, z), rot(rz=tz) @ rot(rx=90 + tx), r, col, "nozzle", mid="#f7d25a" if col != "#f0a020" else "#8a4a1c")
for s in (1, -1): flower(fl, (s * .222, .900, .050), rot(rx=-90), .050, "#f2efe2" if s > 0 else "#f0a8c4", "propL" if s > 0 else "propR")
st = m.part("stems", "#4f9a3f", 600, 80, group="flowers", trans=.3, soft=.01)
for x, y, z, *_ in bunch: st.add(limb((x * .3, .045, .362), (x, y + .006, z), .0055), "nozzle", k=.002)
st.both(moved(ball((0, 0, 0), (.036, .007, .017)).turned(rot(rz=-40), (0, 0, 0)), (.066, -.010, .366)), "nozzle").add(moved(ball((0, 0, 0), (.017, .036, .007)), (0, .0, .412)), "nozzle")
if __name__ == "__main__": m.build("public/models/snuser.mdl")
