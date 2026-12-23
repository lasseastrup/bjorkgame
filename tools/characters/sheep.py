"""A sheep: a bouncy cloud of wool that somebody has put legs and a kind face on. You can jump on it."""
from sculpt import *
KIND.update(coat=10)  # surfaces drawn by this character's own pattern (GLSL)
m = Model("sheep")
m.joint("body", None, (0, .400, -.060)).joint("chest", "body", (0, .420, .080)).joint("neck", "chest", (0, .500, .190)).joint("head", "neck", (0, .575, .265)).joint("jaw", "head", (0, .535, .320)).joint("nose", "head", (0, .562, .392)).joint("mouth", "head", (0, .525, .385))
m.pair("earL", "head", (.070, .620, .250)).pair("browL", "head", (.040, .648, .318)).joint("tuft", "head", (0, .665, .250)).joint("tail1", "body", (0, .470, -.320))
m.pair("legFL", "chest", (.092, .300, .125)).pair("shinFL", "legFL", (.096, .175, .118)).pair("pawFL", "shinFL", (.096, .045, .132)).pair("legBL", "body", (.092, .300, -.185)).pair("shinBL", "legBL", (.098, .185, -.160)).pair("pawBL", "shinBL", (.098, .045, -.195))
wool = m.part("wool", "#e3dccd", 1500, 62, kind="coat", fur=.030, trans=.35, soft=.06)
wool.add(ball((0, .425, -.100), (.200, .185, .200)), "body").add(ball((0, .430, .075), (.180, .175, .150)), "chest", k=.08)
rng = np.random.default_rng(8)
for i in range(26):  # puffs all over the cloud, on a spiral so they spread evenly
    y = 1 - 2 * (i + .5) / 26; a = i * 2.39996; r = np.sqrt(1 - y * y); d = V(r * np.cos(a), y, r * np.sin(a)); c = V(0, .430, -.025) + d * V(.190, .172, .245); s = .072 + .018 * rng.random()
    if c[1] > .285: wool.add(ball(c, s), "chest" if c[2] > .06 else "body", k=.022, color="#ece6d8" if i % 3 else "#dcd3c1")
top = m.part("top", "#ece6d8", 420, 40, kind="coat", fur=.026, trans=.35, soft=.02)
for x, y, z, r in ((0, .690, .245, .050), (.040, .672, .238, .040), (-.040, .672, .238, .040), (.016, .672, .285, .034), (-.020, .676, .280, .032)): top.add(ball((x, y, z), r), "tuft", k=.016)
tl = m.part("tail", "#e3dccd", 220, 34, kind="coat", fur=.028, trans=.35)
tl.add(ball((0, .470, -.345), (.040, .048, .040)), "tail1").add(ball((0, .430, -.362), (.030, .036, .030)), "tail1")
D = "#5b4a48"
face = m.part("face", D, 900, 62, gloss=.12, trans=.2, soft=.02)
face.add(ball((0, .612, .262), (.074, .072, .078)), "head").add(limb((0, .595, .285), (0, .556, .362), .060, .043), "head", k=.03).both(ball((.022, .548, .366), (.027, .024, .026)), "head", k=.014)
face.cut(ball((0, .5285, .350), (.036, .0055, .052)), .004).paint(ball((0, .545, .385), (.055, .040, .04)), "#8a6a66", .03)
for s in (1, -1): face.cut(ball((s * .047, .618, .318), .0245), .006).cut(ball((s * .013, .566, .400), (.0050, .0036, .008)), .003)
jw = m.part("jaw", "#8a6a66", 260, 36, trans=.2)
jw.add(limb((0, .5150, .310), (0, .5120, .366), .024, .019), "jaw").both(ball((.013, .5180, .374), (.013, .009, .010)), "jaw", k=.01)
ears = m.part("ears", D, 380, 72, trans=.35, soft=.015)
for s in (1, -1):
    c = V(s * .118, .616, .240); R = rot(rz=s * -14, ry=s * 14); ears.add(ball(c, (.056, .0110, .028)).turned(R, c).cut(ball(c + V(s * .010, .010, .008), (.044, .008, .020)).turned(R, c), .003), "earL" if s > 0 else "earR").paint(ball(c + V(s * .008, .008, .006), (.044, .0075, .019)).turned(R, c), "#c08480", .008)
br = m.part("brows", "#ece6d8", 140, 34, kind="coat", fur=.010)
br.both(ball((.042, .650, .314), (.018, .008, .010)).turned(rot(rz=-10), (.042, .650, .314)), "browL")
legs = m.part("legs", D, 760, 60, gloss=.12, soft=.02)
for a, z, zk, zf in (("F", .125, .118, .132), ("B", -.185, -.160, -.195)):
    x = .094 if a == "F" else .096
    legs.both(limb((x, .330, z), (x, .180, zk), .040, .028), f"leg{a}L").both(limb((x, .180, zk), (x, .055, zf), .027, .023), f"shin{a}L", k=.012).both(cone(0, .046, .034, .027, c=(x, zf + .006), round=.006), f"paw{a}L", k=.006, color="#2f282b")
EY = dict(iris="#3a2216", iris2="#a06a3e", ring="#180d09", white="#f4eee2", lid="#4e3f3e", size=.92, pupil=.62)
m.eye("head", (.047, .618, .3105), .0262, aim=[17, 0], **EY).eye("head", (-.047, .618, .3105), .0262, aim=[-17, 0], **EY)
if __name__ == "__main__": m.build("public/models/sheep.mdl")
