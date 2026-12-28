"""Tot: a tuft of cloud that has come away from its mother. Grey and heavy as long as it is sad, white with the evening sun in
it when it is glad (the colours are changed in src/actors/small.js). It has boots on, because it rains wherever it goes."""
from sculpt import *

m = Model("tot")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .190, 0)).joint("chest", "body", (0, .250, 0)).joint("head", "chest", (0, .310, 0))
m.pair("armL", "chest", (.206, .270, .050)).pair("handL", "armL", (.268, .226, .086)).pair("footL", "base", (.076, .150, .010))
m.pair("puffL", "head", (.150, .300, -.020)).joint("puffB", "head", (0, .310, -.110)).joint("topA", "head", (-.040, .390, -.015)).joint("topB", "head", (.085, .375, -.020)).joint("curl0", "topA", (-.020, .548, .030)).joint("curl1", "curl0", (.030, .588, .060))
WHITE, UNDER, FACE = "#f4f6ff", "#dfe6f4", "#fbfaff"
soul = Slide(("body", .16), ("chest", .25), ("head", .33))
c = m.part("cloud", WHITE, 5600, 118, fur=.024, trans=.5, soft=.05)
# Flat below and in heaps above, as one draws them: three heaps, and no two of the same size
c.add(ball((0, .318, .000), (.196, .140, .140)), soul)
c.both(ball((.196, .270, -.012), (.118, .098, .100)), "puffL", k=.018).both(ball((.092, .214, .006), (.112, .064, .098)), "body", k=.022).both(ball((.128, .266, .080), (.066, .050, .056)), "head", k=.022)
c.add(ball((-.046, .438, -.016), (.128, .116, .112)), "topA", k=.018).add(ball((.100, .408, -.022), (.104, .092, .096)), "topB", k=.018).add(ball((-.172, .372, -.026), (.080, .074, .080)), "puffR", k=.016).add(ball((.196, .350, -.028), (.064, .060, .066)), "puffL", k=.016)
c.add(ball((0, .312, -.108), (.140, .116, .080)), "puffB", k=.020).add(ball((0, .204, -.036), (.120, .060, .090)), "body", k=.022)
# A lock that falls over its forehead whatever one does
c.add(tube([(-.040, .524, .020), (-.014, .572, .046), (.030, .586, .074), (.066, .560, .092), (.068, .532, .094)], [.034, .027, .021, .014, .006]), Slide(("curl0", -.02), ("curl1", .045), axis=0), k=.018)
c.both(limb((.206, .270, .046), (.268, .226, .088), .042, .036), "armL", k=.022).both(ball((.278, .216, .096), (.043, .040, .041)), "handL", k=.012)
c.both(limb((.074, .190, .008), (.076, .112, .010), .040, .029), "footL", k=.02)
c.paint(ball((0, .290, .150), (.128, .100, .070)), FACE, .03, fur=.007)
for s in (1, -1): c.paint(ball((s * .070, .352, .120), (.070, .074, .070)), FACE, .016, fur=.005).paint(cone(.05, .150, .06, .06, (s * .076, .010)), WHITE, .012, fur=.002)
c.paint(plane((0, 1, 0), .205), UNDER, .10)
p = m.part("mouthpatch", FACE, 1000, 66, kind="face", trans=.4)
p.add(ball((0, .274, .088), (.096, .050, .056)), "head")
b = m.part("brows", "#5d6fa0", 500, 60, kind="hair", fur=.006, trans=.2)
m.pair("browL", "head", (.070, .440, .110)); b.both(tube([(.036, .442, .142), (.068, .445, .138), (.102, .430, .120)], [.0052, .0068, .0044]), "browL")
for s in (1, -1): m.eye("head", (s * .070, .350, .100), .0560, iris="#2f7fd6", iris2="#9be8ff", ring="#173a78", lid="#dfe5f6", size=.90, pupil=.62, aim=(s * 4, 0), squash=(1, 1.10, .9))
# Two red boots, a little too big
RED, RIM = "#ff4a3d", "#ffc21f"
w = m.part("boots", RED, 1700, 96, gloss=.75, soft=.012)
w.both(cone(.034, .130, .042, .048, (.076, .010), round=.006), "footL").both(ball((.080, .036, .044), (.044, .034, .062)), "footL", k=.022).both(ring((.076, .128, .010), .0455, .0085), "footL", k=.003, color=RIM)
w.cut(plane((0, 1, 0), .012), .004).paint(plane((0, 1, 0), .0225), RIM, .002)
m.build("public/models/tot.mdl")
