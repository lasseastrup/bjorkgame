"""Nogen: the one nobody can see. Mint fluff, ears that hang down to the shoulders, a tail like a question mark, and pink icing round the mouth."""
from sculpt import *
m = Model("nogen")
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .150, -.01)).joint("chest", "body", (0, .265, -.005)).joint("head", "chest", (0, .355, .005))
m.pair("armL", "chest", (.115, .292, .02)).pair("handL", "armL", (.190, .222, .055)).pair("footL", "base", (.080, .070, -.01))
E = [(.082, .560, -.005), (.150, .640, -.018), (.226, .600, -.012), (.262, .490, .004), (.266, .385, .012)]
m.pair("earL", "head", E[0]).pair("ear2L", "earL", E[2]).pair("ear3L", "ear2L", E[3])
T = [(0, .150, -.125), (0, .120, -.205), (0, .160, -.285), (0, .255, -.325), (0, .365, -.300), (0, .420, -.220), (0, .385, -.145), (0, .315, -.150)]
for i, k in enumerate((0, 2, 4, 5)): m.joint(f"tail{i + 1}", "body" if not i else f"tail{i}", T[k])
class Along(Slide):
    """Weights that glide along a chain of joints: names[i] sits at points[i]."""
    def __init__(s, names, points): s.n, s.p = names, np.array(points, np.float32)
    def weights(s, v):
        best, at = np.full(len(v), 1e9), np.zeros(len(v))
        for i in range(len(s.p) - 1):
            a, d = s.p[i], s.p[i + 1] - s.p[i]; t = np.clip((v - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(v - a - t[:, None] * d, axis=1); at = np.where(r < best, i + t, at); best = np.minimum(best, r)
        return {n: np.clip(1 - np.abs(at - i), 0, 1) for i, n in enumerate(s.n)}
MINT, DEEP, CREAM, PINK = "#86e3cb", "#2fa79c", "#fff0cc", "#ff9cc2"
trunk = Along(["body", "chest", "head"], [(0, .16, 0), (0, .27, 0), (0, .36, .005)])
fluff = m.part("fluff", MINT, 5200, 110, fur=.034, trans=.45, soft=.035)
fluff.add(ball((0, .185, -.012), (.150, .128, .138)), trunk).add(ball((0, .285, -.004), (.112, .092, .105)), trunk, k=.07)
fluff.add(ball((0, .468, .012), (.176, .138, .152)), "head", k=.045).both(ball((.082, .418, .075), (.090, .066, .080)), "head", k=.05).add(ball((0, .565, -.012), (.120, .075, .105)), "head", k=.05)
fluff.add(limb((0, .590, .03), (.012, .668, .052), .026, .009), "head", k=.03)  # a tuft that will not lie down
fluff.cut(ball((0, .455, .200), (.150, .100, .075)), .03)
# Ears like two long socks
ear = Along(["head", "earL", "ear2L", "ear3L"], [(.05, .52, 0), E[0], E[2], E[3]])
fluff.both(tube(E, [.036, .044, .052, .060, .052]), ear, k=.03)
fluff.add(tube(T, [.052, .050, .047, .044, .042, .040, .038, .030]), Along(["body", "tail1", "tail2", "tail3", "tail4"], [(0, .16, -.06), T[0], T[2], T[4], T[5]]), k=.03)
fluff.both(limb((.110, .292, .015), (.186, .226, .052), .036, .030), "armL", k=.03)
# What is painted on: a pale tummy, rings round the tail, dark tips and rosy insides of the ears
fluff.paint(ball((0, .200, .150), (.098, .110, .090)), CREAM, .03, fur=.024).paint(ball((0, .432, .160), (.112, .062, .070)), CREAM, .03, fur=.014)
for s in (1, -1): fluff.paint(ball((s * .068, .502, .150), (.074, .080, .070)), "#7fdcc4", .014, fur=.004)
for a, b in ((1, 2), (3, 4), (5, 6)):
    p, q = np.array(T[a]), np.array(T[b]); fluff.paint(limb(p + (q - p) * .28, p + (q - p) * .72, .064), DEEP, .010)
fluff.paint(ball(T[7], .046), DEEP, .012)
for s in (1, -1):
    fluff.paint(ball((s * .268, .372, .010), (.075, .060, .075)), DEEP, .016)
    fluff.paint(limb((s * .178, .634, .036), (s * .246, .520, .062), .016, .024), PINK, .012, fur=.012)
    fluff.paint(limb((s * .110, .500, .150), (s * .125, .494, .148), .010), DEEP, .008)
face = m.part("mouthpatch", "#fff3d8", 900, 60, kind="face", trans=.4)
face.add(ball((0, .425, .098), (.100, .058, .080)), "head").add(ball((0, .452, .150), (.040, .030, .032)), "head", k=.03)
nose = m.part("nose", "#e0567f", 260, 40, gloss=.8, trans=.4)
nose.add(ball((0, .468, .180), (.022, .016, .014)), "head")
skin = m.part("paws", "#fff0cc", 2200, 96, gloss=.1, trans=.45, soft=.02)
skin.both(ball((.200, .213, .064), (.040, .038, .040)), "handL").both(limb((.206, .216, .098), (.208, .206, .104), .015), "handL", k=.018).both(limb((.176, .222, .092), (.174, .216, .098), .013), "handL", k=.018)
skin.both(ball((.086, .040, .052), (.060, .042, .100)), "footL", k=.02).both(limb((.082, .055, -.005), (.080, .110, -.012), .042, .040), "footL", k=.03).cut(plane((0, 1, 0), .003), .01)
for x in (.052, .086, .120): skin.both(ball((x, .044, .140 - abs(x - .086) * .5), (.019, .020, .022)), "footL", k=.012)
# The cake has been here
ice = m.part("icing", "#ff7fb4", 900, 80, gloss=.75, trans=.55)
for x, y, r in ((-.066, .402, .016), (-.040, .388, .013), (.058, .396, .014), (.078, .412, .010), (.012, .384, .010)): ice.add(ball((x, y, .098 + .080 * float(np.sqrt(max(0, 1 - (x / .100) ** 2 - ((y - .425) / .058) ** 2)))), (r, r * .8, r * .6)), "head", k=.008)
ice.both(ball((.214, .232, .090), (.016, .013, .014)), "handL").both(limb((.052, .004, .10), (.12, .004, .10), .012), "footL")
for s in (1, -1): m.eye("head", (s * .066, .502, .112), .060, iris="#b8661c", iris2="#ffce74", ring="#3a1c0c", lid="#7fd9c2", size=.86, pupil=.60, aim=(s * 8, 0), squash=(1, 1.12, .9))
m.build("public/models/nogen.mdl")
