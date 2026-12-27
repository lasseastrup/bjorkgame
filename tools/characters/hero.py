"""The hero: a small child in a raincoat and rubber boots. Colours come from the game."""
from sculpt import *
m = Model("hero")
m.joint("hips", None, (0, .345, 0)).joint("spine", "hips", (0, .43, 0)).joint("chest", "spine", (0, .53, 0)).joint("head", "chest", (0, .655, 0))
m.pair("armL", "chest", (.095, .595, 0)).pair("foreL", "armL", (.195, .505, .005)).pair("handL", "foreL", (.285, .425, .015))
m.pair("legL", "hips", (.068, .315, 0)).pair("shinL", "legL", (.074, .175, 0)).pair("footL", "shinL", (.076, .055, -.005))
m.joint("hood", "chest", (0, .61, -.07)).joint("hem", "hips", (0, .33, 0))
m.pair("hairL", "head", (.15, 1.03, -.02)).joint("hairB", "head", (0, .86, -.17)).joint("back", "chest", (0, .52, -.12))

H = (0, .87, .0)
head = m.part("head", "#ffffff", 2600, 92, kind="face", trans=.25, soft=.02)
head.add(ball(H, (.218, .198, .196)), "head").both(ball((.090, .808, .088), (.098, .085, .098)), "head", k=.09).add(ball((0, .765, .075), (.075, .05, .075)), "head", k=.07)
head.add(ball((0, .838, .197), (.024, .021, .024)), "head", k=.022)
head.add(limb((0, .66, 0), (0, .74, .0), .05, .055), "head", k=.03)
ears = m.part("ears", "#ffffff", 420, 34, kind="skin", trans=.7)
ears.both(ball((.216, .855, -.012), (.022, .047, .037)).cut(ball((.236, .857, .004), (.012, .028, .021)), .008), "head")

coat = m.part("coat", "#ffffff", 3000, 104, kind="outfit", gloss=.34, trans=.12, soft=.03)
down = Slide(("hem", .27), ("hips", .37), ("spine", .45), ("chest", .55))
prof = [(.262, .205), (.30, .190), (.36, .168), (.44, .143), (.52, .124), (.58, .108), (.625, .082), (.655, .060)]
coat.add(lathe(prof, squash=.90).grow(.004), down).cut(lathe([(.10, .222), (.262, .188), (.36, .148), (.42, .10), (.44, .02)], squash=.90), .012)
coat.both(limb((.080, .586, 0), (.195, .505, .005), .054, .052), "armL", k=.05).both(limb((.195, .505, .005), (.268, .440, .012), .052, .058), "foreL", k=.02)
coat.both(limb((.258, .449, .011), (.276, .433, .014), .064, .065), "foreL", k=.006).both(limb((.270, .438, .013), (.30, .411, .018), .046, .046), "foreL") if False else None
coat.cut(limb((.284, .426, .015), (.32, .393, .02), .044, .050).join(limb((-.284, .426, .015), (-.32, .393, .02), .044, .050)), .008)
trim = m.part("trim", "#ffffff", 1700, 92, kind="accent", gloss=.4, soft=.03)
trim.add(ring((0, .268, 0), .200, .0115).bump(lambda p: 0 * p[..., 0], 0) if False else Shape(lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] / .90) - .201, p[..., 1] - .268) - .0115, (-.22, .25, -.2), (.22, .29, .2)), "hem")
for y, z in ((.560, .110), (.475, .1245), (.390, .1465)): trim.add(ball((0, y, z), (.020, .020, .011)), "spine" if y < .5 else "chest", k=0)
pk = m.part("pockets", "#ffffff", 420, 64, kind="outfit", gloss=.34, soft=.03)
for sx in (1, -1): pk.add(box((sx * .098, .345, .118), (.036, .034, .012), .010).turned(rot(ry=sx * 38, rx=-14), (sx * .098, .345, .118)), "hips", k=0)
for sx in (1, -1): trim.add(box((sx * .100, .376, .118), (.039, .0085, .016), .007).turned(rot(ry=sx * 38, rx=-14), (sx * .100, .376, .118)), "hips", k=0)
hood = m.part("hood", "#ffffff", 900, 56, kind="outfit", gloss=.34, trans=.12, soft=.03)
hood.add(ball((0, .634, -.092), (.112, .056, .074)).cut(ball((0, .680, -.074), (.078, .044, .050)), .015), "hood")
hood.add(tube([(.0, .664, -.150), (.092, .660, -.108), (.112, .652, -.035), (.086, .640, .048), (.030, .624, .092)], [.030, .029, .026, .024, .018]), "hood", k=.02).add(tube([(.0, .664, -.150), (-.092, .660, -.108), (-.112, .652, -.035), (-.086, .640, .048), (-.030, .624, .092)], [.030, .029, .026, .024, .018]), "hood", k=.02)

legs = m.part("legs", "#3d4a63", 700, 60, kind="cloth", soft=.025)
legs.both(limb((.066, .36, 0), (.074, .175, 0), .052, .042), "legL", k=.0).both(limb((.074, .175, 0), (.076, .09, -.004), .042, .040), "shinL", k=.02).add(ball((0, .37, 0), (.105, .05, .085)), "hips", k=.03)
boots = m.part("boots", "#f7c325", 1300, 74, kind="plain", gloss=.55, soft=.015)
boots.both(limb((.076, .165, -.004), (.076, .062, -.006), .053, .050), "shinL").both(limb((.076, .046, -.026), (.083, .044, .066), .046, .051), "footL", k=.03).cut(plane((0, 1, 0), .006), .012)
boots.both(ring((.076, .172, -.004), .049, .0125), "shinL", k=.006, color="#fff1c4")
sole = limb((.076, .02, -.026), (.084, .02, .070), .050, .056).within(box((.08, .009, .02), (.09, .010, .2)), .004)
boots.both(sole, "footL", k=.002, color="#fff1c4")
hands = m.part("hands", "#ffffff", 760, 56, kind="skin", trans=.4, soft=.01)
hands.both(ball((.306, .403, .019), (.036, .046, .038)).turned(rot(rz=42), (.306, .403, .019)), "handL").both(limb((.300, .420, .042), (.308, .398, .070), .0155, .0135), "handL", k=.014)
for i in range(3): hands.both(limb((.324, .394, .040 - i * .021), (.338, .364, .045 - i * .022), .0165, .0145), "handL", k=.012)

# --- Hair. One shared cap, three styles. ---
face = ball((0, .800, .150), (.178, .150, .160))
cap = lambda y0=.0: ball((0, .892, -.012), (.236, .205, .214)).cut(face, .035).cut(plane((0, 1, 0), .775 + y0), .03)
def fringe(p, spread, base=.955):
    for i, (x, l, t) in enumerate(spread):
        p.add(tube([(x * .55, 1.055, .085), (x * .92, 1.010, .176), (x + t * .5, .955, .214 - abs(x) * .42), (x + t, .955 - l, .212 - abs(x) * .48)], [.040, .043, .034, .010]), "head", k=.024)
b = m.part("bunsHair", "#ffffff", 2400, 92, kind="hair", gloss=.12, group="buns", soft=.03)
b.add(cap(), "head"); fringe(b, [(-.13, .035, -.03), (-.05, .030, -.02), (.04, .034, .012), (.12, .036, .03)])
b.both(ball((.160, 1.085, -.020), (.084, .080, .082)), "hairL", k=.012)
b.both(tube([(.196, .90, .085), (.212, .85, .088), (.205, .79, .085)], [.018, .015, .006]), "head", k=.02)
ties = m.part("ties", "#ffd23f", 420, 50, kind="accent", gloss=.3, group="buns")
ties.both(ring((0, 0, 0), .048, .017).turned(rot(rz=-52), (0, 0, 0)).grow(0), "hairL") if False else None
tie = ring((.128, 1.036, -.018), .047, .016)
ties.both(tie.turned(rot(rz=-44), (.128, 1.036, -.018)), "hairL")
s = m.part("shortHair", "#ffffff", 2400, 92, kind="hair", gloss=.12, group="short", soft=.03)
s.add(cap(.02), "head"); fringe(s, [(-.14, .030, .05), (-.07, .045, .055), (.01, .040, .06), (.09, .030, .06), (.15, .01, .04)])
for x, y, z, dx, dy, dz in ((0, 1.09, -.02, .05, .075, .02), (.09, 1.07, -.05, .085, .05, -.03), (-.09, 1.075, -.04, -.03, .075, -.02), (.0, 1.03, -.17, .02, .045, -.075), (.12, .96, -.17, .07, .0, -.065), (-.13, .95, -.16, -.065, .0, -.07), (.03, .86, -.205, .0, -.045, -.05), (-.02, 1.095, .06, .07, .055, .03)):
    s.add(limb((x, y, z), (x + dx, y + dy, z + dz), .056, .008), "head" if z > -.1 else "hairB", k=.035)
l = m.part("longHair", "#ffffff", 2600, 96, kind="hair", gloss=.14, group="long", soft=.05)
l.add(cap(), "head"); fringe(l, [(-.14, .030, -.02), (-.075, .036, -.008), (-.01, .038, 0), (.065, .036, .01), (.135, .030, .022)])
l.both(tube([(.17, .98, -.02), (.222, .87, .005), (.214, .74, .015), (.176, .645, .03)], [.075, .068, .060, .022]), "head", k=.04)
l.add(tube([(0, .98, -.12), (0, .86, -.175), (0, .72, -.170), (0, .60, -.145)], [.11, .125, .115, .05]), "hairB", k=.05).both(tube([(.11, .95, -.11), (.14, .80, -.135), (.125, .64, -.11)], [.09, .095, .035]), "hairB", k=.05)
# Three more, for the other children on the island (and for whoever wants them)
c = m.part("curlHair", "#ffffff", 3000, 104, kind="hair", gloss=.10, group="curls", soft=.03)
c.add(cap(-.01), "head")
for i in range(64):
    y = 1 - 1.32 * (i + .5) / 64; r = np.sqrt(max(0, 1 - y * y)); t = i * 2.39996; d = np.array([np.cos(t) * r, y, np.sin(t) * r])
    if d[2] > .30 and d[1] < .52 - .25 * abs(d[0]): continue
    p = np.array([0, .895, -.015]) + d * np.array([.232, .205, .218]); c.add(ball(tuple(p), .056 + .012 * np.sin(i * 7.3)), "hairB" if d[2] < -.45 and d[1] < .35 else "head", k=.016)
p = m.part("plaitHair", "#ffffff", 2800, 100, kind="hair", gloss=.14, group="plaits", soft=.03)
p.add(cap(), "head")
p.both(tube([(.012, 1.085, .040), (.050, 1.045, .150), (.110, .985, .196), (.176, .905, .150), (.205, .85, .080)], [.034, .044, .044, .034, .016]), "head", k=.02)
q_ = [(.196, .905, -.03), (.236, .842, -.012), (.252, .772, .004), (.256, .704, .018), (.252, .642, .030), (.244, .588, .040)]
for i, a in enumerate(q_): p.both(ball((a[0] + .010 * (-1) ** i, a[1], a[2]), (.044 - .0028 * i, .043 - .002 * i, .042 - .0028 * i)), "hairL", k=.006)
p.both(tube([(.244, .565, .040), (.243, .535, .044), (.240, .505, .048)], [.018, .026, .008]), "hairL", k=.004)
bow = m.part("bows", "#ffd23f", 460, 52, kind="accent", gloss=.3, group="plaits")
bow.both(ball((.243, .556, .046), .020), "hairL").both(ball((.268, .566, .060), (.026, .018, .013)).turned(rot(rz=24), (.268, .566, .060)), "hairL", k=.006).both(ball((.219, .566, .062), (.026, .018, .013)).turned(rot(rz=-24), (.219, .566, .062)), "hairL", k=.006)
y = m.part("ponyHair", "#ffffff", 2600, 96, kind="hair", gloss=.16, group="pony", soft=.03)
y.add(cap(.01), "head"); fringe(y, [(-.13, .026, .05), (-.06, .034, .05), (.02, .030, .05), (.10, .020, .05)])
y.both(tube([(.196, .90, .085), (.214, .84, .088), (.204, .765, .080)], [.018, .014, .005]), "head", k=.02)
y.add(tube([(0, 1.045, -.165), (0, 1.085, -.235), (.012, 1.035, -.315), (.02, .92, -.345), (.008, .80, -.325), (-.012, .715, -.285)], [.040, .062, .078, .080, .058, .014]), "hairB", k=.03)
tie2 = m.part("tie", "#ffd23f", 200, 40, kind="accent", gloss=.3, group="pony")
tie2.add(ring((0, 1.058, -.185), .042, .017).turned(rot(rx=-52), (0, 1.058, -.185)), "hairB")
g = m.part("specs", "#8a4a2a", 620, 96, kind="plain", gloss=.6, group="specs", soft=.004)
g.both(ring((0, 0, 0), .056, .0072).turned(rot(rx=90), (0, 0, 0)).turned(rot(ry=21), (0, 0, 0)).within(ball((0, 0, 0), .2)) if False else Shape(lambda P, a=np.radians(23): (lambda u, w, v: np.hypot(np.hypot(u, v) - .056, w) - .0072)((P[..., 0] - .084) * np.cos(a) - (P[..., 2] - .200) * np.sin(a), (P[..., 0] - .084) * np.sin(a) + (P[..., 2] - .200) * np.cos(a), P[..., 1] - .840), (.015, .77, .16), (.15, .91, .23)), "head", k=0)
g.add(tube([(-.033, .848, .219), (0, .855, .228), (.033, .848, .219)], [.0068, .0066, .0068]), "head", k=.004).both(tube([(.134, .850, .172), (.196, .858, .085), (.222, .862, .0)], [.0065, .0058, .0055]), "head", k=.004)
DY = -.022
for q in m.parts:
    if q.name in ("head", "ears", "bunsHair", "ties", "shortHair", "longHair", "curlHair", "plaitHair", "bows", "ponyHair", "tie"): q.ops = [(o[0], (lambda sh: Shape(lambda p, f=sh.f: f(p - V(0, DY, 0)), sh.lo + V(0, DY, 0), sh.hi + V(0, DY, 0)))(o[1]), *o[2:]) for o in q.ops]
m.joints = [(n, p, [c[0], c[1] + (DY if n in ("hairL", "hairR", "hairB") else 0), c[2]]) for n, p, c in m.joints]
m.build("public/models/hero.mdl")
