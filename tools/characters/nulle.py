"""Nulle: a chubby light-brown lop-eared rabbit whose nose never stops. All cheeks, ears and bottom."""
from sculpt import *
KIND.update(coat=10)  # surfaces drawn by this character's own pattern (GLSL)
m = Model("nulle")
m.joint("body", None, (0, .125, -.045)).joint("chest", "body", (0, .150, .035)).joint("neck", "chest", (0, .190, .070)).joint("head", "neck", (0, .248, .085))
m.joint("jaw", "head", (0, .232, .130)).joint("nose", "head", (0, .262, .182)).joint("mouth", "head", (0, .225, .200)).joint("tail1", "body", (0, .150, -.165)).joint("tuft", "head", (0, .345, .075))
m.pair("earL", "head", (.050, .342, .066)).pair("ear2L", "earL", (.108, .322, .072)).pair("ear3L", "ear2L", (.138, .240, .082)).pair("browL", "head", (.052, .322, .148))
m.pair("legFL", "chest", (.044, .140, .075)).pair("shinFL", "legFL", (.048, .085, .068)).pair("pawFL", "shinFL", (.048, .034, .088))
m.pair("legBL", "body", (.070, .130, -.070)).pair("shinBL", "legBL", (.092, .092, .000)).pair("pawBL", "shinBL", (.090, .040, -.072))
F = .021; B, C = "#a98360", "#efe0c8"
coat = m.part("coat", B, 3600, 104, kind="coat", fur=F, trans=.2, soft=.026)
coat.add(ball((0, .138, -.070), (.118, .114, .112)), "body").add(ball((0, .140, .030), (.086, .092, .082)), "chest", k=.06).add(limb((0, .165, .05), (0, .225, .080), .066, .062), Slide(("chest", .165), ("neck", .200), ("head", .240)), k=.04)
coat.add(ball((0, .272, .085), (.102, .092, .090)), "head", k=.02).both(ball((.054, .240, .115), (.056, .050, .054)), "head", k=.04)
coat.both(ball((.074, .108, -.055), (.056, .076, .080)), "legBL", k=.03)
coat.both(limb((.044, .145, .070), (.048, .088, .070), .034, .024), "legFL", k=.03).both(limb((.048, .085, .070), (.048, .036, .086), .022, .020), "shinFL", k=.012, fur=.012).both(ball((.048, .022, .098), (.024, .021, .031)), "pawFL", k=.014, fur=.010)
coat.both(limb((.092, .090, -.005), (.090, .044, -.066), .030, .022), "shinBL", k=.02, fur=.012).both(limb((.090, .026, -.066), (.094, .024, .046), .024, .0275), "pawBL", k=.014, fur=.010)
coat.cut(plane((0, 1, 0), .002), .004)
for s in (1, -1): coat.cut(ball((s * .059, .284, .146), .031), .008)
coat.cut(ball((0, .226, .180), (.020, .007, .040)), .005)
pads = m.part("pads", C, 700, 54, kind="coat", fur=.008, trans=.3, soft=.012)
pads.both(ball((.0195, .2415, .166), (.0245, .0205, .026)), "head", k=.008)
chin = m.part("chin", C, 260, 34, kind="coat", fur=.008, trans=.3, soft=.012)
chin.add(ball((0, .2145, .156), (.027, .014, .024)), "jaw")
mo = m.part("gob", "#6e2a30", 160, 30, soft=.01)
mo.add(ball((0, .2235, .156), (.021, .010, .021)), "head")
te = m.part("teeth", "#f3eee2", 200, 34, gloss=.4)
for s in (1, -1): te.add(box((s * .0062, .2205, .1815), (.0057, .0105, .0030), .0025), "head", k=.001)
nose = m.part("nose", "#d9757c", 280, 34, gloss=.35, trans=.4)
nose.add(ball((0, .2640, .1865), (.0145, .0088, .0085)), "nose").add(limb((0, .260, .189), (0, .246, .188), .0030, .0020), "nose", k=.005)
ears = m.part("ears", B, 1500, 92, kind="coat", fur=.012, trans=.25, soft=.02)
P = [(.040, .338, .066), (.080, .347, .068), (.112, .322, .074), (.129, .265, .080), (.135, .198, .086), (.133, .152, .088)]
class Ear(Slide):  # weights by distance along the ear
    def __init__(s, side): s.side = side
    def weights(s, v):
        x = np.abs(v[:, 0]); y = v[:, 1]; a = np.clip((x - .085) / .035, 0, 1); b = np.clip((.268 - y) / .055, 0, 1); n = s.side
        return {"ear" + n: (1 - a) * (1 - b), "ear2" + n: a * (1 - b), "ear3" + n: b}
def lop(s):  # a soft strap that comes up out of the head, folds over and hangs down past the cheek
    C_ = tube([V(p[0] * s, p[1], p[2]) for p in P], [.004]); W_ = np.array([.017, .026, .035, .039, .038, .024]); Y = np.array([p[1] for p in P])
    pts = np.array(P) * V(s, 1, 1); fine = np.array([pts[i] + (pts[i + 1] - pts[i]) * t for i in range(5) for t in np.linspace(0, 1, 8)[:-1]] + [pts[5]]); wide = np.array([W_[i] + (W_[i + 1] - W_[i]) * t for i in range(5) for t in np.linspace(0, 1, 8)[:-1]] + [W_[5]])
    def f(p):
        d = np.full(p.shape[:-1], 9., np.float32)
        for a, b, ra, rb in zip(fine[:-1], fine[1:], wide[:-1], wide[1:]):
            ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); q = p - a - t[..., None] * ab; r = ra + (rb - ra) * t; u = np.abs(q[..., 2]) / r; h = np.sqrt((q[..., 0] ** 2 + q[..., 1] ** 2)) / .0125
            k = np.sqrt(u * u + h * h); d = np.minimum(d, (k - 1) * .0125)
        return d
    lo = np.minimum(pts.min(0), pts.max(0)) - .042; hi = pts.max(0) + .042; return Shape(f, lo, hi)
ears.add(lop(1), Ear("L")).add(lop(-1), Ear("R"), k=0)
tuft = m.part("tuft", "#b18a66", 300, 34, kind="coat", fur=.026, soft=.02)
tuft.add(ball((0, .352, .078), (.030, .020, .030)), "tuft")
br = m.part("brows", C, 200, 40, kind="coat", fur=.006)
br.both(ball((.052, .322, .150), (.0165, .0068, .009)).turned(rot(rz=-12), (.052, .322, .150)), "browL")
tail = m.part("tail", C, 360, 38, kind="coat", fur=.024, trans=.4)
tail.add(ball((0, .158, -.186), (.036, .036, .032)), "tail1")
EY = dict(iris="#3a2112", iris2="#a5683a", ring="#170c07", white="#f3e9dc", lid="#b27a48", size=1.12, pupil=.62)
m.eye("head", (.059, .284, .1385), .0315, aim=[20, -1], **EY).eye("head", (-.059, .284, .1385), .0315, aim=[-20, -1], **EY)
if __name__ == "__main__": m.build("public/models/nulle.mdl")
