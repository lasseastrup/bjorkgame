"""A shore crab with stalked eyes and two very important claws."""
from sculpt import *
KIND.update(coat=10)  # surfaces drawn by this character's own pattern (GLSL)
m = Model("crab")
m.joint("body", None, (0, .062, 0)).joint("mouth", "body", (0, .055, .058)).pair("stalkL", "body", (.026, .082, .042)).pair("armL", "body", (.062, .062, .036)).pair("foreL", "armL", (.104, .070, .062)).pair("clawL", "foreL", (.108, .078, .096)).pair("pinchL", "clawL", (.104, .092, .108))
for i, (x, z, x2, z2, x3, z3) in enumerate(((.070, .012, .108, .018, .132, .030), (.072, -.012, .112, -.018, .138, -.024), (.064, -.034, .098, -.052, .120, -.072))):
    m.pair(f"leg{i + 1}L", "body", (x, .056, z)).pair(f"tip{i + 1}L", f"leg{i + 1}L", (x2, .070, z2))
R_ = "#df5a35"
sh = m.part("shell", R_, 1000, 66, kind="coat", gloss=.45, trans=.25, soft=.02)
sh.add(ball((0, .062, 0), (.078, .030, .058)), "body").add(ball((0, .072, -.004), (.062, .030, .046)), "body", k=.02)
for x, z in ((.020, .058), (.044, .050), (.062, .036), (.076, .018)): sh.both(ball((x, .066, z), (.0095, .0070, .0090)), "body", k=.008)
sh.paint(ball((0, .034, .010), (.090, .020, .080)), "#f2d3a8", .020)
sh.both(limb((.026, .080, .042), (.027, .106, .046), .0072, .0062), "stalkL", k=.006)
face = m.part("face", "#f0b98c", 200, 30, kind="face", trans=.3)
face.add(ball((0, .056, .036), (.034, .016, .028)), "body")
limbs = m.part("limbs", R_, 1700, 116, kind="coat", gloss=.4, trans=.25, soft=.012)
limbs.both(limb((.058, .062, .034), (.104, .070, .062), .0120, .0100), "armL").both(limb((.104, .070, .062), (.108, .076, .090), .0110, .0130), "foreL", k=.006)
limbs.both(ball((.108, .078, .112), (.0230, .0180, .0290)), "clawL", k=.008).both(tube([(.120, .072, .126), (.123, .074, .150), (.110, .078, .168)], [.0130, .0095, .0030]), "clawL", k=.008)
limbs.both(tube([(.098, .090, .116), (.094, .096, .142), (.104, .088, .166)], [.0100, .0085, .0028]), "pinchL", k=.0)
for i, (x, z, x2, z2, x3, z3) in enumerate(((.066, .012, .108, .018, .132, .030), (.068, -.012, .112, -.018, .138, -.024), (.060, -.034, .098, -.052, .120, -.072))):
    limbs.both(limb((x, .056, z), (x2, .070, z2), .0100, .0082), f"leg{i + 1}L", k=.002).both(limb((x2, .070, z2), (x3, .006, z3), .0078, .0026), f"tip{i + 1}L", k=.003)
EY = dict(iris="#1c1416", iris2="#6a4a4a", ring="#0c0808", white="#fbf4ea", lid="#c84a2a", size=.92, pupil=.70)
m.eye("stalkL", (.0275, .1170, .0480), .0135, aim=[6, 0], **EY).eye("stalkR", (-.0275, .1170, .0480), .0135, aim=[-6, 0], **EY)
if __name__ == "__main__": m.build("public/models/crab.mdl")
