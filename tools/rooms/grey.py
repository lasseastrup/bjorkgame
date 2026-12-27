"""Gråriget: the throne hall of Hr. Grå, inside Storsugeren. About 13 x 9.6 metres and 5.4 high.

Seen like a doll's house from +z. In the middle his judge's bench on a podium with the dial of his patience over it, to the
right the archive with everything he has taken away, the glass pipes in which the stolen colours run, and the button nobody
may press; to the left his portrait, the machine that prints numbers and three tall windows without a view. Under a hole in
the ceiling lies a heap of waste paper: that is the way in.
Everything is made in its real colours. The grey is only laid over it, in the game (src/world/greyroom.js)."""
import sys
import greyart  # first: art() then takes its pictures from the sheet of this room
from things import *
from shopfit import deskbell, train, globe, bow
import kit
seed(23)
W, D, H = 13., 9.6, 5.4; X0, X1, Z0, Z1 = -6.5, 6.5, -4.8, 4.8
TEAL_, PLUM, SUN_, ROSE_, SKY_, INKY = "#2f7f86", "#7a4a92", "#e6b648", "#d8788a", "#6fb0d0", "#33507a"
s = Set("room_grey", ["sky", "lamps", "fill", "tubes", "boss", "pipe"])
def solid(x, z, r=None, hx=None, hz=None, yaw=0, y0=0, y1=1): s.solid(x, z, r, hx, hz, yaw, y0, y1)
P = s.put

def wall(w, h, holes=(), step=.34, lump=.006, c="#e9d49a", kind="plaster"):
    """A wall in x, y facing +z, with rectangular holes (x0, x1, y0, y1)."""
    def ticks(L, e):
        e = sorted({0., L, *[min(max(v, 0), L) for v in e]}); out = []
        for a, b in zip(e[:-1], e[1:]): n = max(1, round((b - a) / step)); out += list(a + (b - a) * np.arange(n) / n)
        return np.array(out + [L])
    xs, ys = ticks(w, [v for q in holes for v in q[:2]]), ticks(h, [v for q in holes for v in q[2:]]); X, Y = np.meshgrid(xs, ys, indexing="ij"); V = np.stack([X, Y, np.zeros_like(X)], -1).reshape(-1, 3).astype(np.float32); i = np.arange(len(V)).reshape(X.shape); F = []
    for a in range(len(xs) - 1):
        for b in range(len(ys) - 1):
            mx, my = (xs[a] + xs[a + 1]) / 2, (ys[b] + ys[b + 1]) / 2
            if any(q[0] < mx < q[1] and q[2] < my < q[3] for q in holes): continue
            F += [(i[a, b], i[a + 1, b], i[a + 1, b + 1]), (i[a, b], i[a + 1, b + 1], i[a, b + 1])]
    m = Mesh(V, F, V[:, :2], c=c, kind=kind); m.v[:, 2] += noise(m.v, 1.7, rnd(0, 40)) * lump; return m.crease(80)

def roundel(name, r, n=40):
    """A round picture: the middle of its square on the sheet, standing in x, y around the origin."""
    x0, y0, x1, y1 = pictures.RECT[name]; a = np.linspace(0, 2 * pi, n + 1)[:-1]; q = np.stack([np.cos(a), np.sin(a)], 1); V = np.concatenate([[[0, 0, 0]], np.pad(q * r, ((0, 0), (0, 1)))]).astype(np.float32); u = V[:, :2] / r * .985 * [1, -1]; uv = np.stack([(x0 + x1) / 2 + u[:, 0] * (x1 - x0) / 2, (y0 + y1) / 2 + u[:, 1] * (y1 - y0) / 2], 1) / 1024
    return Mesh(V, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], uv, kind="picture").crease(80)

# --- Shell -------------------------------------------------------------------------------------
WIN = [(-3.05, .68), (-.35, .68), (2.35, .68)]; WY = (1.25, 4.35)  # z, half width; from the sill to the top
s.add(wall(W, H), "shell", (X0, 0, Z0)); s.add(wall(D, H), "shell", (X1, 0, Z0), yaw=-90)
s.add(wall(D, H, [(Z1 - z - a, Z1 - z + a, *WY) for z, a in WIN]), "shell", (X0, 0, Z1), yaw=90)
s.add(wall(W, H), "front", (X1, 0, Z1), yaw=180); s.add(wall(W, D, c="#d9c8a8", kind="paint", step=.5).turn(90), "roof", (X0, H, Z0))
pt = lambda c, **o: dict(c=c, kind="paint", par=.55, gloss=.22, wonk=0., **o)
# Panels below, a rail over them, and pillars with a cap and a foot
def panels(a, b, at, yaw, chunk="shell"):
    n = max(1, round((b - a) / .82)); w = (b - a) / n; q = [box(b - a, 1.12, .03, .004, (6, 2, 1), at=((a + b) / 2, 0, .015), base=True, c=TEAL_, kind="paint", par=.4, gloss=.2)]
    for i in range(n): q.append(box(w - .16, .78, .022, .010, at=(a + w * (i + .5), .20, .034), base=True, c=vary(TEAL_, .05, .01), kind="paint", par=.5, gloss=.25))
    q += [box(b - a, .16, .05, .010, (6, 1, 1), at=((a + b) / 2, 0, .030), base=True, c="#235a62", kind="paint", gloss=.25), box(b - a, .07, .07, .016, (6, 1, 1), at=((a + b) / 2, 1.10, .036), base=True, c=SUN_, kind="paint", gloss=.35)]
    s.add(join(q), chunk, at, yaw=yaw)
panels(0, W, (X0, 0, Z0), 0); panels(0, D, (X1, 0, Z0), -90); panels(0, D, (X0, 0, Z1), 90); panels(0, W, (X1, 0, Z1), 180, "front")
def pillar(): return join([box(.34, H - .1, .16, .012, (1, 7, 1), c=PLUM, kind="paint", par=.4, gloss=.22, base=True), box(.46, .34, .26, .02, c="#5d3672", kind="paint", par=.5, gloss=.25, base=True), box(.46, .26, .26, .03, c=SUN_, kind="paint", par=.5, gloss=.35, at=(0, H - .62, 0), base=True), box(.40, .05, .21, .012, c=SUN_, kind="paint", gloss=.35, at=(0, H - .72, 0), base=True)] + [orb(.021, 7, 4, "#e8d8a8", "metal", .6, at=(sx * .10, y, .083)) for sx in (-1, 1) for y in np.arange(.55, H - .8, .42)])
s.proto("pillar", pillar())
for x in (-6.28, -2.62, 2.62, 6.28): P("pillar", (x, 0, Z0 + .06), 0, 1, None, "shell")
for z in (-1.7, 1.0, 3.72): P("pillar", (X0 + .06, 0, z), 90, 1, None, "shell")
for z in (-3.2, 1.0, 3.72): P("pillar", (X1 - .06, 0, z), -90, 1, None, "shell")
for a, b in (((X0, H - .16, Z0 + .10), (X1, H - .16, Z0 + .10)), ((X0 + .10, H - .16, Z0), (X0 + .10, H - .16, Z1)), ((X1 - .10, H - .16, Z0), (X1 - .10, H - .16, Z1))): s.add(beam(a, b, .22, .30, .03, 10, up=(0, 1, 0), **pt(PLUM)), "shell")
for a, b, w in (((X0 - .10, Z0 - .2), (X0 - .10, Z1), .20), ((X1 + .10, Z0 - .2), (X1 + .10, Z1), .20), ((X0 - .2, Z0 - .1), (X1 + .2, Z0 - .1), .2)): s.add(beam((a[0], H, a[1]), (b[0], H, b[1]), w, .06, .008, c="#8b5e3a"), "shell")
for x in (-4.4, -1.5, 1.5, 4.9): s.add(beam((x, H - .14, Z0), (x, H - .14, Z1), .20, .26, .02, 8, **pt("#5d3672")), "roof")

# Only through the windows does the sun come in: what keeps it out everywhere else is never seen itself
def slab(w, h, holes=()): m = wall(w, h, holes, step=3, lump=0); m.fl[:] = TWO; return m
s.add(slab(D + .8, H + .4, [(Z1 - z - a + .4, Z1 - z + a + .4, *WY) for z, a in WIN]), "_blind", (X0 - .02, 0, Z1 + .4), yaw=90); s.add(slab(W + 1, H + .4), "_blind", (X1 + .5, 0, Z1 + .08), yaw=180); s.add(slab(W + 1, D + 1).turn(90), "_blind", (X0 - .5, H + .06, Z0 - .5))
for z, a in WIN:
    s.add(beam((X0 - .02, WY[0], z), (X0 - .02, WY[1], z), .07, .07, .0, 1, up=(1, 0, 0)).flag(TWO), "_blind"); [s.add(beam((X0 - .02, y, z - a), (X0 - .02, y, z + a), .07, .07, .0, 1).flag(TWO), "_blind") for y in np.linspace(*WY, 5)[1:-1]]

# --- Three windows: milky glass, so that nobody looks out and dreams ----------------------------------
for z, a in WIN:
    y0, y1 = WY; q = [Mesh([[X0 - .16, y0, z + a], [X0 - .16, y0, z - a], [X0 - .16, y1, z - a], [X0 - .16, y1, z + a]], [[0, 1, 2], [0, 2, 3]], c="#ffffff", kind="glow", par=2 / 255, flags=GHOST | NOCAST).crease()]
    o = pt("#e2dac4")
    for k in (-1, 1): q.append(beam((X0 - .02, y0, z + k * a), (X0 - .02, y1, z + k * a), .24, .10, .014, 6, up=(1, 0, 0), **o))
    for y in (y0, y1): q.append(beam((X0 - .02, y, z - a - .06), (X0 - .02, y, z + a + .06), .26, .12, .014, 3, up=(0, 1, 0), **o))
    q.append(beam((X0 - .09, y0, z), (X0 - .09, y1, z), .05, .05, .008, 5, up=(1, 0, 0), **o)); [q.append(beam((X0 - .09, y, z - a), (X0 - .09, y, z + a), .05, .05, .008, 2, **o)) for y in np.linspace(y0, y1, 5)[1:-1]]
    q.append(box(.34, .06, 2 * a + .3, .014, (1, 1, 3), c=SUN_, kind="paint", gloss=.3, at=(X0 + .10, y0 - .07, z))); s.add(join(q), "shell")
    s.pane("sky", (X0 + .06, (y0 + y1) / 2, z), (1, -.28, 0), (0, 0, a), (0, (y1 - y0) / 2, 0), 4 * a * (y1 - y0) / 2 / pi * 3.2)
# Heavy curtains nobody has ever drawn
s.proto("curtain", drape(.46, 3.5, 4, .055, "#ffffff", PLAIN, .06, None, 9).tintable())
for z, a in WIN:
    for k in (-1, 1): P("curtain", (X0 + .17, WY[1] + .18 - 3.5, z + k * (a + .20)), 90, 1, ROSE_, "shell")
    s.add(tube([(X0 + .17, WY[1] + .20, z - a - .52), (X0 + .17, WY[1] + .20, z + a + .52)], .022, 7, BRASS, "metal", .5) + orb(.045, 8, 6, BRASS, "metal", .6, at=(X0 + .17, WY[1] + .20, z - a - .54)) + orb(.045, 8, 6, BRASS, "metal", .6, at=(X0 + .17, WY[1] + .20, z + a + .54)), "shell")

# --- Floor: polished tiles, and the carpet up to the throne --------------------------------------------
T = .60; nx, nz = round((W + .0) / T), round(D / T); tx, tz = W / nx, D / nz; Q = []
for i in range(nx):
    for j in range(nz):
        c = vary("#ecdcb4" if (i + j) % 2 else "#c9707c", .05, .012); x, z = X0 + i * tx, Z0 + j * tz; g = np.array([[[x + tx * a, 0, z + tz * b] for a in (0, .5, 1)] for b in (0, .5, 1)], np.float32); uv = np.array([[(i + a, j + b) for a in (0, .5, 1)] for b in (0, .5, 1)], np.float32) * .98 + .01
        Q.append(sheet(g[::-1], c=c, kind="tile", gloss=.62, par=0., uv=uv[::-1].reshape(-1, 2), two=False))
s.add(join(Q), "floor"); s.add(beam((X0 - .2, -.09, Z1 + .05), (X1 + .2, -.09, Z1 + .05), .10, .18, .012, 16, **pt(PLUM)), "floor")
CW = 1.55 # the carpet
for k in range(3): m = art("mat", 2.18, CW, 5, 4).turn(-90).turn(0, 90); m.move(0, .014, 0); lo, hi = m.box(); m.move(-(lo[0] + hi[0]) / 2, 0, 3.75 - (hi[2]) - k * 2.18); s.add(m, "floor")

# --- The podium and the bench --------------------------------------------------------------------------
PY, PX, PZ = .60, 2.35, -2.55 # height, half width, front
for k in range(3): # steps all the way round
    y, o = PY - k * .20, k * .34; q = box(2 * (PX + o), .20, PZ + o - Z0, .018, (9, 1, 5), c=mix("#d8b070", "#b98a50", k / 3), kind="wood", gloss=.45, par=.5); s.add(q, "desk", (0, y - .10, (PZ + o + Z0) / 2)); s.add(box(2 * (PX + o) + .02, .035, .05, .008, (9, 1, 1), c=SUN_, kind="paint", gloss=.4), "desk", (0, y - .012, PZ + o - .01)); solid(0, (PZ + o + Z0) / 2, hx=PX + o, hz=(PZ + o - Z0) / 2, y1=y)
BZ, BW, BH = -3.02, 1.72, 1.17 # the bench: middle in z, half width, height
wood = dict(kind="wood", gloss=.5, par=.25); MAH = "#8a4226"
q = [box(2 * BW, BH - .10, .10, .012, (8, 3, 1), c=MAH, at=(0, PY, BZ + .27), base=True, **wood), box(.10, BH - .10, .62, .012, (1, 3, 2), c=MAH, at=(-BW + .05, PY, BZ), base=True, **wood), box(.10, BH - .10, .62, .012, (1, 3, 2), c=MAH, at=(BW - .05, PY, BZ), base=True, **wood),
     box(2 * BW + .20, .09, .92, .022, (9, 1, 3), c="#9c5030", at=(0, PY + BH - .09, BZ), base=True, **wood), box(2 * BW - .24, .012, .62, .004, (6, 1, 2), c="#3f7a5a", kind="cloth", at=(0, PY + BH, BZ - .02), base=True), box(2 * BW + .12, .12, .16, .02, (8, 1, 1), c="#6e321c", at=(0, PY, BZ + .30), base=True, **wood)]
for i in range(5): w = (2 * BW - .2) / 5; q.append(box(w - .10, BH - .42, .03, .012, (2, 2, 1), c="#a35a34", at=(-BW + .1 + w * (i + .5), PY + .20, BZ + .325), base=True, **wood))
for k in (-1, 1): q += [turned(soft([(.10, 0), (.10, .05), (.07, .10), (.085, .5), (.07, .95), (.10, 1.0), (.10, 1.08)], 16), 12, c="#6e321c", gloss=.5, at=(k * (BW - .01), PY, BZ + .33)), orb(.085, 12, 8, BRASS, "metal", .7, at=(k * (BW + .02), PY + BH + .10, BZ + .36)), turned([(.05, 0), (.03, .05)], 10, c=BRASS, kind="metal", at=(k * (BW + .02), PY + BH, BZ + .36))]
s.add(join(q), "desk"); solid(0, BZ, hx=BW + .1, hz=.46, y0=PY, y1=PY + BH)
# Nobody is meant to see why he looks so tall behind it: he is standing on the laws
SY = 0
for i, (h, c) in enumerate(((.12, "#8a3a40"), (.10, "#3c6a8c"), (.13, "#4f7a4a"))): s.add(box(.98 - i * .05, h, .60 - i * .03, .012, c=c, kind="cloth", base=True) + box(.95 - i * .05, h - .035, .60 - i * .03, .002, c="#f0e6cc", kind="paper", at=(.012, .0175, .012), base=True), "desk", (0, PY + SY, -3.74), yaw=(4, -5, 2)[i]); SY += h
solid(0, -3.74, hx=.48, hz=.30, y0=PY, y1=PY + SY)
UP = PY + BH + .012
# On the bench: towers of forms, rubber stamps, a bell, a telephone and a photograph that is turned away
def stack(n, w=.21, d=.29, lean=.012):
    q = []; x = z = 0.
    for i in range(n): h = rnd(.025, .05); x += rnd(-lean, lean); z += rnd(-lean, lean); q.append(box(w, h, d, .003, c=vary("#f2ead6", .05), kind="paper", at=(x, 0, z), base=True).turn(0, rnd(-9, 9)).move(0, sum(m_.box()[1][1] - m_.box()[0][1] for m_ in q), 0))
    y = max(m.box()[1][1] for m in q); q.append(art(pick(["form1", "form2", "form3"]), .19).turn(-90).turn(0, rnd(-9, 9)).move(x, y + .002, z + .12)); return join(q)
for x, z, n in ((-1.52, -3.05, 15), (-1.24, -3.16, 9), (1.50, -3.12, 12), (1.22, -2.92, 5)): s.add(stack(n), "desk", (x, UP, z))
def stamp(c="#c8322c"): return box(.075, .03, .05, .006, c="#4a4048", kind="paint", base=True) + turned(soft([(.016, .03), (.012, .055), (.024, .085), (.020, .115), (0, .122)], 10), 9, c=c, kind="paint", gloss=.5)
for i, c in enumerate(("#c8322c", "#2f6fa8", "#3f8a4a", "#e0a42c")): s.add(stamp(c), "desk", (.62 + i * .12, UP, -2.80 + .05 * (i % 2)), yaw=rnd(-20, 20))
s.bone("stamp", (.30, UP, -2.86)); s.add(stamp("#7a4a92").size(1.5), "desk", (.30, UP, -2.86), bone="stamp", ghost=True)
s.add(deskbell().size(1.5), "desk", (-.72, UP, -2.78)); m = framed("boy", .17, None, "#c79a3e", .018) + box(.19, .245, .006, .001, c="#6e4a20", kind="wood", at=(0, -.01, -.004), base=True) + beam((0, .12, -.006), (0, -.012, -.075), .03, .006, .001, 1, c="#6e4a20", kind="wood"); s.add(m.turn(12).turn(0, 180), "desk", (-.34, UP + .02, -2.84), yaw=-14)
s.add(box(.24, .10, .20, .03, c="#2f2a30", kind="paint", gloss=.7, base=True) + tube(curve([(-.15, .15, 0), (-.07, .17, 0), (.07, .17, 0), (.15, .15, 0)], .04), .022, 8, "#2f2a30", "paint", .7) + orb(.036, 8, 6, "#2f2a30", "paint", .7, at=(-.15, .13, 0)) + orb(.036, 8, 6, "#2f2a30", "paint", .7, at=(.15, .13, 0)) + turned([(.055, 0), (.05, .012)], 14, c="#f2ead6", kind="plain", gloss=.5).turn(38).move(0, .09, .09), "desk", (-1.0, UP, -2.92), yaw=8)
# The signs on the front of it. "No playing" has always been there; the others are put up one by one.
sg = lambda name, w: art(name, w).move(0, -w / 2, .012) + box(w + .012, w + .012, .012, .004, c="#c9b98e", kind="wood", at=(0, 0, .004)) + join([orb(.011, 6, 4, BRASS, "metal", .6, at=(a * (w / 2 - .02), b * (w / 2 - .02), .014)) for a in (-1, 1) for b in (-1, 1)])
s.add(sg("no_leg", .52), "desk", (0, PY + .62, BZ + .345), yaw=0)
for k, (name, x, y, r) in enumerate((("no_knap", .60, .70, 4), ("no_nummer", -.60, .54, -5), ("no_stol", 1.10, .46, -3), ("no_busk", -1.10, .72, 6), ("no_mal", 1.52, .74, 5), ("no_prut", -1.52, .48, -4))):
    b = s.bone(f"sign{k}", (x, PY + y, BZ + .35)); s.add(sg(name, .44).turn(0, 0, r), "signs", (x, PY + y, BZ + .35), bone=b, ghost=True)

# --- The dial of his patience, and the two whistles it blows ----------------------------------------------
DX, DY, DZ = 0., 4.02, Z0 + .10; DR = .78
s.add(roundel("dial", DR).move(0, 0, .062) + turned([(DR + .02, 0), (DR + .07, .02), (DR + .07, .08), (DR - .03, .10), (DR - .06, .07)], 40, c=BRASS, kind="metal", gloss=.6, cap=False).turn(90) + turned([(DR + .02, -.02), (0, -.02)], 24, c="#7a4f1c", kind="paint").turn(90), "shell", (DX, DY, DZ))
s.bone("needle", (DX, DY, DZ + .10)); s.add(cutout([(-.030, -.13), (.030, -.13), (.012, .62), (0, .70), (-.012, .62)], .012, .003, c="#e2382c", kind="accent", gloss=.4) + turned([(.07, 0), (.06, .03), (0, .036)], 16, c=BRASS, kind="metal", gloss=.6).turn(90), "desk", (DX, DY, DZ + .10), bone="needle", ghost=True)
for k in (-1, 1):
    x = k * 1.28; s.add(tube(curve([(k * .86, 3.62, Z0 + .10), (k * 1.10, 3.52, Z0 + .13), (x, 3.62, Z0 + .16), (x, 3.98, Z0 + .16)], .08), .055, 10, COPPER, "metal", .5) + turned(soft([(.055, 0), (.085, .03), (.085, .20), (.11, .24), (.11, .30), (.05, .36), (.04, .33)], 14), 12, c=BRASS, kind="metal", gloss=.6, at=(x, 3.98, Z0 + .16)) + box(.10, .035, .04, .006, c="#3b3a42", kind="metal", at=(x, 4.10, Z0 + .26)), "shell"); s.spot(f"steam{'L' if k < 0 else 'R'}", x, 4.36, Z0 + .2, 0)
s.meta["dial"] = [DX, DY, DZ]

# --- His portrait: as large as he is, and a little larger -----------------------------------------------------
KX, KY, KW = -4.45, .62, 2.05; KH = KW * 340 / 256
s.add(art("king", KW, KH, 5, 6), "king", (KX, KY, Z0 + .13)); G_ = dict(c=BRASS, kind="metal", gloss=.55, wonk=0)
fr = [beam((KX - KW / 2 - .12, y, Z0 + .13), (KX + KW / 2 + .12, y, Z0 + .13), .20, .15, .05, 6, **G_) for y in (KY - .06, KY + KH + .06)] + [beam((KX + k * (KW / 2 + .06), KY - .1, Z0 + .13), (KX + k * (KW / 2 + .06), KY + KH + .1, Z0 + .13), .15, .20, .05, 7, up=(0, 0, 1), **G_) for k in (-1, 1)] + [orb(.13, 10, 7, BRASS, "metal", .6, at=(KX + a * (KW / 2 + .06), KY + (KH + .06 if b else -.06), Z0 + .18)) for a in (-1, 1) for b in (0, 1)]
s.add(join(fr), "shell"); c_ = turned(soft([(.0, 0), (.13, .02), (.15, .10), (.11, .20), (.16, .26), (0, .24)], 12), 10, c=BRASS, kind="metal", gloss=.65); s.add(c_.size(1.3), "shell", (KX, KY + KH + .12, Z0 + .20))
s.proto("swag", drape(.56, 4.1, 5, .075, "#ffffff", PLAIN, .06, None, 11).tintable())
for k in (-1, 1): P("swag", (KX + k * (KW / 2 + .47), .45, Z0 + .20), 0, 1, "#a8283a", "shell"); s.add(bow(.30, "#dcab3e"), "shell", (KX + k * (KW / 2 + .47), 1.7, Z0 + .34))
s.add(drape(KW + 1.6, .62, 13, .07, "#a8283a", PLAIN, .06, None, 4), "shell", (KX, 4.02, Z0 + .26)); s.spot("maleri", KX, 0, -3.25, 180); s.spot("kingFace", KX, KY + KH * .60, Z0 + .16, 0); s.meta["king"] = [KX - KW / 2, KY, KW, KH]
s.lamp("lamps", (KX, 3.75, Z0 + .62), .5, .06); s.add(tube(curve([(KX, 3.98, Z0 + .10), (KX, 4.02, Z0 + .42), (KX, 3.92, Z0 + .56)], .08), .018, 7, BRASS, "metal", .5) + tube([(KX - .34, 3.88, Z0 + .60), (KX + .34, 3.88, Z0 + .60)], .045, 9, BRASS, "metal", .5) + tube([(KX - .30, 3.855, Z0 + .60), (KX + .30, 3.855, Z0 + .60)], .026, 7, "#ffffff", "glow", 0, 0), "shell")
# Beside the dial: his family, all of it
for name, x, y, w in (("baby", 2.05, 2.45, .62), ("ride", 2.05, 3.42, .62), ("behind", -2.08, 2.72, .62)): s.add(framed(name, w, None, "#c79a3e", .055, .5), "shell", (x, y, Z0 + .03))

# --- The archive: everything he has taken away, in very good order --------------------------------------------
AX, CW_, RH, AD = 3.12, .63, .56, .56; HUES = ["#d8483c", "#e8893a", "#e8bf3a", "#7fb84a", "#3f9fae", "#4a72c0", "#8a5ab8"]
def front(c, k): w, h = CW_ - .05, RH - .05; return box(w, h, .035, .012, c=c, kind="paint", par=.5, gloss=.3) + box(w - .10, h - .10, .012, .008, c=shade(c, 1.12), kind="paint", par=.4, gloss=.3, at=(0, 0, .018)) + badge(k, .20).move(0, -.05, .026) + box(.225, .225, .008, .003, c=BRASS, kind="metal", gloss=.5, at=(0, .05, .0215)) + tube(curve([(-.075, -.155, .022), (-.065, -.155, .06), (.065, -.155, .06), (.075, -.155, .022)], .04), .010, 6, BRASS, "metal", .6)
OPEN = [(0, 1), (1, 3), (2, 0), (2, 2), (3, 4), (4, 1), (0, 4), (4, 3), (1, 0), (3, 2)]; CR = 6
for i in range(5):
    for j in range(CR):
        x, y = AX + CW_ * (i + .5), .10 + RH * (j + .5); c = vary(HUES[(i + j) % 7], .05, .012); m = front(c, (i * 5 + j * 7) % 24)
        if (i, j) in OPEN: # one can pull these out: a box behind the front, and something to play with in it
            n = OPEN.index((i, j)); b = s.bone(f"box{n}", (x, y, Z0 + AD)); w, h = CW_ - .09, RH - .16
            m += join([box(w, .012, AD - .08, .002, c=PINE, at=(0, -h / 2, -AD / 2)), box(.012, h * .8, AD - .08, .002, c=PINE, at=(-w / 2, -.05, -AD / 2)), box(.012, h * .8, AD - .08, .002, c=PINE, at=(w / 2, -.05, -AD / 2)), box(w, h * .8, .012, .002, c=PINE, at=(0, -.05, -AD + .05))])
            toy = [lambda: ball(.13), lambda: plush("bear").size(.95), lambda: duck().size(2.6), lambda: boat().size(1.1), lambda: train().size(.8), lambda: top().size(1.5), lambda: kite().size(.8).turn(-20), lambda: block(.13, RED, 4) + block(.11, SUN_, 3).turn(0, 30).move(.02, .13, 0), lambda: globe().size(.9), lambda: muffin().size(2.2)][n]()
            s.add(toy, "boxes", (x, y - h / 2 + .01, Z0 + AD - .27), bone=b, ghost=True); s.add(m, "boxes", (x, y, Z0 + AD), bone=b, ghost=True)
        else: s.add(m, "archive", (x, y, Z0 + AD))
aw = 5 * CW_; ah = CR * RH + .10
s.add(join([box(aw + .10, .10, AD + .06, .012, (5, 1, 1), c="#5d3672", kind="paint", par=.5, gloss=.25, at=(AX + aw / 2, 0, Z0 + AD / 2 + .02), base=True), box(aw + .14, .09, AD + .12, .02, (5, 1, 1), c="#5d3672", kind="paint", par=.5, gloss=.3, at=(AX + aw / 2, ah, Z0 + AD / 2 + .03), base=True), box(aw, ah - .10, .02, .002, (5, 6, 1), c="#4a2f20", at=(AX + aw / 2, .10, Z0 + .04), base=True)] + [box(.026, ah - .10, AD - .02, .004, (1, 6, 1), c="#6d4527", at=(AX + CW_ * i, .10, Z0 + AD / 2 - .01), base=True) for i in range(6)] + [box(aw, .022, AD - .03, .004, (5, 1, 1), c="#6d4527", at=(AX + aw / 2, .10 + RH * j - .011, Z0 + AD / 2 - .015), base=True) for j in range(CR + 1)]), "archive")
solid(AX + aw / 2, Z0 + AD / 2 + .04, hx=aw / 2 + .06, hz=AD / 2 + .06, y1=ah)
for x, w, h, d, c in ((3.5, .5, .32, .4, "#c39a62"), (4.12, .42, .26, .36, "#b98e58"), (5.45, .54, .38, .4, "#c8a36c")): s.add(carton(w, h, d, c), "archive", (x, ah + .09, Z0 + .30), yaw=rnd(-12, 12))
s.add(plush("bear", "#c98a5a").size(1.7), "archive", (4.82, ah + .09, Z0 + .34), yaw=-8)
# A ladder on wheels leans against it
L_ = [beam((k * .20, 0, 0), (k * .16, 3.1, -.62), .035, .05, .008, 6, up=(0, 0, 1), c=HONEY, gloss=.35) for k in (-1, 1)] + [tube([(-.19 + .012 * i / 3, .30 + i * .33, -.06 - i * .066), (.19 - .012 * i / 3, .30 + i * .33, -.06 - i * .066)], .016, 6, OAK, "wood") for i in range(9)]; s.add(join(L_), "archive", (5.35, 0, Z0 + AD + .74)); solid(5.35, Z0 + AD + .5, hx=.24, hz=.3, y1=2)
# The clock
s.add(roundel("hours", .48).move(0, 0, .052) + turned([(.49, 0), (.55, .02), (.55, .07), (.47, .085), (.455, .06)], 32, c=BRASS, kind="metal", gloss=.6, cap=False).turn(90), "shell", (4.7, 4.62, Z0 + .10)); [s.bone(n, (4.7, 4.62, Z0 + .17)) for n in ("hour", "minute")]
s.add(cutout([(-.02, -.06), (.02, -.06), (.014, .24), (0, .28), (-.014, .24)], .008, .002, c="#2f2a30", kind="paint"), "desk", (4.7, 4.62, Z0 + .17), bone="hour", ghost=True); s.add(cutout([(-.014, -.07), (.014, -.07), (.009, .36), (0, .40), (-.009, .36)], .008, .002, c="#2f2a30", kind="paint") + turned([(.03, 0), (0, .012)], 10, c=BRASS, kind="metal").turn(90), "desk", (4.7, 4.62, Z0 + .185), bone="minute", ghost=True)

# --- Where the stolen colours run: four glass pipes, a boiler, and the button ------------------------------------
TX, TZ = 5.92, (-2.35, -1.72, -1.09, -.46); TY = 1.18
s.add(join([box(1.0, TY - .16, 2.75, .05, (1, 2, 4), c="#4a72a8", kind="paint", par=.5, gloss=.35, at=(TX, .08, -1.40), base=True), box(1.08, .10, 2.85, .02, (1, 1, 4), c="#33507a", kind="paint", par=.6, gloss=.3, at=(TX, 0, -1.40), base=True), box(1.08, .08, 2.85, .025, (1, 1, 4), c="#33507a", kind="paint", par=.4, gloss=.35, at=(TX, TY - .09, -1.40), base=True)] + [orb(.022, 7, 4, BRASS, "metal", .6, at=(TX - .505, y, z)) for y in (.22, .92) for z in np.linspace(-2.65, -.15, 11)]), "machine"); solid(TX, -1.40, hx=.54, hz=1.44, y1=5)
for i, z in enumerate(TZ):
    s.add(turned([(.165, TY), (.165, H - .30)], 18, c="#ffffff", kind="glow", par=0., cap=False), "tubes", (TX, 0, z)); g = turned([(.205, TY), (.205, H - .24)], 18, c="#dff0ee", kind="glass", par=.06, cap=False); g.flag(GLASS | GHOST | NOCAST); s.add(g, "machine", (TX, 0, z))
    for y, r in ((TY, .27), (2.45, .235), (3.7, .235), (H - .34, .27)): s.add(turned([(r - .05, 0), (r, .015), (r, .085), (r - .05, .10)], 18, c=BRASS, kind="metal", gloss=.6, cap=False), "machine", (TX, y, z))
    s.lamp("tubes", (TX - .30, 1.9, z), .42, .16); s.lamp("tubes", (TX - .30, 3.6, z), .30, .16)
def valve(r=.17, c="#c8322c"): t = np.linspace(0, 2 * pi, 17)[:-1]; return tube(np.stack([np.cos(t) * r, np.sin(t) * r, 0 * t], 1), .022, 7, c, "paint", .5, closed=True) + join([tube([(-cos(a) * r, -sin(a) * r, 0), (cos(a) * r, sin(a) * r, 0)], .014, 6, c, "paint", .5) for a in (0, pi / 3, 2 * pi / 3)]) + turned([(.045, -.03), (.045, .03), (0, .045)], 10, c=BRASS, kind="metal", gloss=.6).turn(90) + tube([(0, 0, -.12), (0, 0, 0)], .02, 7, IRON, "metal")
for k, z in enumerate((-2.2, -.62)): s.bone(f"valve{k}", (TX - .62, .62, z)); s.add(valve(.19, ("#c8322c", "#e0a42c")[k]), "desk", (TX - .62, .62, z), yaw=-90, bone=f"valve{k}", ghost=True)
s.add(art("wave", .72).turn(0, -90).move(TX - .512, .40, -1.41) + box(.02, .42, .80, .008, c=BRASS, kind="metal", gloss=.5, at=(TX - .502, .575, -1.41)), "machine")
s.add(tube(curve([(TX - .1, H - .30, -2.4), (TX - .3, H - .22, -3.0), (4.4, H - .20, -3.2), (1.9, H - .22, -3.0), (1.6, 4.7, -3.6), (1.5, 4.3, Z0 + .25)], .30), .10, 10, COPPER, "metal", .45), "roof")
BX, BZ_ = 4.02, -.55 # the button nobody may press
s.add(join([box(.74, .10, .74, .02, c="#3b3a42", kind="paint", gloss=.3, base=True), turned([(.26, .10), (.23, .16), (.22, .64), (.31, .70), (.31, .78), (.26, .80)], 20, c=SUN_, kind="paint", par=.4, gloss=.35)] + [turned([(.232, .30 + .16 * i), (.232, .37 + .16 * i)], 20, c="#2a2730", kind="paint", gloss=.35, cap=False) for i in range(3)] + [turned([(.27, .78), (.27, .83), (.235, .84), (.235, .79)], 22, c=TIN, kind="metal", gloss=.6, cap=False)]), "desk", (BX, 0, BZ_)); solid(BX, BZ_, hx=.36, hz=.36, y1=.8)
s.bone("button", (BX, .80, BZ_)); s.add(turned(soft([(.215, 0), (.225, .05), (.20, .13), (.12, .185), (0, .20)], 14), 24, c="#e2281e", kind="accent", gloss=.65), "desk", (BX, .80, BZ_), bone="button", ghost=True)
s.add(tube([(0, 0, 0), (0, 1.62, 0)], .024, 8, TIN, "metal", .5) + turned([(.17, 0), (.17, .02), (.03, .05)], 16, c=IRON, kind="metal") + art("hand", .46).move(0, 1.52, .022) + art("hand", .46).turn(0, 180).move(0, 1.52, -.022), "desk", (BX + .55, 0, BZ_ - .22), yaw=-14); solid(BX + .55, BZ_ - .22, .1, y1=1.6)
s.spot("knap", BX, 0, BZ_ + .72, 180); s.spot("knapTop", BX, 1.0, BZ_, 0); s.spot("leak", TX - .3, 2.62, -1.09, 0)

# --- The machine that says when it is one's turn, and somebody who has been waiting ----------------------------------
NX, NZ = -5.55, .62
s.add(join([box(.62, .10, .56, .02, c="#235a62", kind="paint", gloss=.3, base=True), box(.54, 1.26, .46, .06, (2, 3, 2), c="#3f9fae", kind="paint", par=.55, gloss=.35, at=(0, .10, 0), base=True), box(.44, .24, .03, .012, c="#2a3a42", kind="paint", gloss=.5, at=(0, 1.10, .232)), art("tick", .38).move(0, 1.005, .249), box(.30, .035, .05, .008, c=TIN, kind="metal", gloss=.6, at=(0, .86, .235)), box(.26, .016, .06, .002, c="#1a1a20", kind="plain", at=(0, .86, .238)), turned([(.085, 0), (.085, .02), (.07, .03)], 18, c=TIN, kind="metal", gloss=.6).turn(90).move(0, .62, .23), box(.50, .06, .42, .02, c=SUN_, kind="paint", gloss=.35, at=(0, 1.36, 0), base=True), turned(soft([(.10, 0), (.10, .03), (.05, .06), (.05, .10), (0, .10)], 9), 12, c=SUN_, kind="paint", gloss=.4, at=(0, 1.42, 0))]), "things", (NX, 0, NZ), yaw=52); solid(NX, NZ, hx=.31, hz=.28, yaw=52, y1=1.5)
a52 = radians(52); nn = lambda x, y, z: (NX + x * cos(a52) + z * sin(a52), y, NZ - x * sin(a52) + z * cos(a52))
b = s.bone("push", nn(0, .62, .25)); s.add(turned(soft([(.065, 0), (.065, .03), (.045, .05), (0, .055)], 9), 16, c="#4fae4a", kind="paint", gloss=.6).turn(90), "desk", nn(0, .62, .25), yaw=52, bone=b, ghost=True); s.spot("slot", *nn(0, .86, .27), 52); s.spot("nummer", *nn(0, 0, .80), 52 + 180)
for k, x in enumerate((-5.30, -4.62)): s.add(join([box(.52, .05, .46, .02, (2, 1, 1), c=("#d8788a", "#e8bf3a")[k], kind="cloth", at=(0, .42, 0), base=True), box(.52, .44, .05, .02, (2, 2, 1), c=("#d8788a", "#e8bf3a")[k], kind="cloth", at=(0, .56, -.24), base=True).turn(-7)] + [tube([(a * .22, 0, b * .19), (a * .22, .43, b * .19)], .016, 7, TIN, "metal", .5) for a in (-1, 1) for b in (-1, 1)] + [tube([(a * .22, .42, -.20), (a * .22, .98, -.27)], .014, 6, TIN, "metal", .5) for a in (-1, 1)]), "things", (x, 0, 3.62), yaw=0); solid(x, 3.6, hx=.28, hz=.27, y1=.46)
# … a snail. It has number three.
def snail():
    t = np.linspace(0, 4.6 * pi, 34); r = .012 + .010 * t / 1.2; q = np.stack([np.cos(t) * r, .17 + np.sin(t) * r, 0 * t + .016 * np.sin(t * .5)], 1); return tube(q, np.linspace(.018, .062, 34), 9, "#c98a4e", "plain", .5, bump=lambda u, a: 1 + .05 * np.sin(u * 60)) + tube(curve([(-.20, .015, 0), (-.08, .035, 0), (.08, .04, 0), (.17, .07, 0), (.21, .16, 0), (.225, .20, 0)], .04), [.012, .042, .05, .042, .038, .034], 9, "#e6c98e", "plain", .5) + join([tube([(.225, .21, k * .015), (.26, .31, k * .05)], .007, 5, "#e6c98e", "plain") + orb(.017, 8, 6, "#fbf6ea", "plain", .6, at=(.262, .325, k * .053)) + orb(.009, 6, 5, "#231d2c", "plain", .8, at=(.272, .328, k * .058)) for k in (-1, 1)])
s.bone("snail", (-5.30, .47, 3.60)); s.add(snail().turn(0, -90).size(1.1) + sheet([[(-.05, .02, .19), (.05, .02, .19)], [(-.05, .13, .24), (.05, .13, .24)]], c="#ffffff", kind="paper") + join([orb(.009, 6, 4, "#c8322c", at=(-.025 + i * .025, .08, .225)) for i in range(3)]), "things", (-5.30, .47, 3.60), yaw=10, bone="snail", ghost=True)
# Brass posts with a rope, so that the queue is a proper queue
s.proto("bollard", turned(soft([(.15, 0), (.15, .02), (.03, .06), (.022, .5), (.022, .82), (.045, .86), (.05, .91), (0, .95)], 20), 14, c=BRASS, kind="metal", gloss=.65)); Q_ = [(-3.62, 3.9), (-3.62, 2.55), (-4.55, 2.1)]
for x, z in Q_: P("bollard", (x, 0, z), 0, 1, None, "things"); solid(x, z, .1, y1=.9)
for (a, b), (c, d) in zip(Q_[:-1], Q_[1:]): s.add(tube(curve([(a, .84, b), ((a + c) / 2, .56, (b + d) / 2), (c, .84, d)], .10), .028, 8, "#a8283a", "rope"), "things")

# --- His chair. It has wheels. ------------------------------------------------------------------------------------------
CX, CZ = -2.55, .35; s.bone("chair", (CX, 0, CZ))
ch = join([join([beam((0, .14, 0), (cos(a) * .32, .075, sin(a) * .32), .05, .045, .012, 1, c=IRON, kind="metal", gloss=.5, wonk=0) + orb(.042, 9, 6, "#2a2730", "paint", .5, at=(cos(a) * .32, .042, sin(a) * .32)) for a in np.arange(5) * 2 * pi / 5 + .3]), tube([(0, .12, 0), (0, .50, 0)], .032, 9, TIN, "metal", .6), cushion(.56, .13, .54, "#3f74b8", PLAIN, "velvet").move(0, .48, 0), box(.10, .34, .035, .012, c=IRON, kind="metal", gloss=.5, at=(0, .52, -.28), base=True).turn(-6), cushion(.54, .13, .66, "#3f74b8", PLAIN, "velvet").turn(82).move(0, 1.10, -.30), bow(.16, "#dcab3e").move(0, 1.46, -.26)] + [tube(curve([(k * .27, .52, -.10), (k * .33, .60, -.10), (k * .33, .76, -.06), (k * .33, .78, .16)], .06), .020, 7, IRON, "metal", .5) + box(.07, .035, .24, .014, c="#33507a", kind="velvet", at=(k * .33, .79, .06)) for k in (-1, 1)])
s.add(ch, "chair", (CX, 0, CZ), yaw=25, bone="chair", ghost=True); s.meta["chair"] = [CX, CZ, 25.]; s.spot("stol", CX, 0, CZ, 25)

# --- The heap of waste paper, and the hole it comes from --------------------------------------------------------------------
HX, HZ_, HR, HH = 2.95, 2.55, 1.52, .62; s.meta["heap"] = [HX, HZ_, HR, HH]
def mound(d): return HH * np.clip(1 - (d / HR) ** 2, 0, 1) ** 1.15
g = np.linspace(0, HR + .02, 9); m = turned([(r, float(mound(np.array(r)))) for r in g[::-1]], 28, c="#efe7d2", kind="paper", cap=False, deg=80); m.v += np.stack([noise(m.v, 5., 3) * .03, np.abs(noise(m.v, 6., 9)) * .05 * (m.v[:, 1] > .03), noise(m.v, 5., 5) * .03], 1); s.add(m.crease(20), "heap", (HX, .004, HZ_))
for k in range(4): # crumpled; the fine folds are made by the light (src/world/greyroom.js)
    w = orb(.118, 9, 6, "#ffffff", "paper", lump=.0); d = w.v / np.linalg.norm(w.v, axis=1, keepdims=True); f = np.abs(noise(d, 1.9, 11 + k * 5)) * .40; w.v = (d * (.118 * (1.10 - f))[:, None] * [1, .82, 1]).astype(np.float32); s.proto(f"wad{k}", w.crease(75).tintable())
def dart(c="#ffffff"): return cloth([[(0, 0, .17), (0, 0, .17)], [(-.012, .012, -.10), (-.085, .030, -.12)]], c).kind("paper") + cloth([[(0, 0, .17), (0, 0, .17)], [(.085, .030, -.12), (.012, .012, -.10)]], c).kind("paper") + cloth([[(0, 0, .17), (0, 0, .17)], [(0, -.045, -.10), (.0, .012, -.10)]], c).kind("paper") # a paper plane, seized in the middle of its flight
s.proto("dart", dart().tintable())
for x, y, z, w, c in ((2.2, .50, 3.1, 40, "#ffffff"), (3.7, .52, 2.9, 250, "#cfe4f6"), (3.0, .76, 2.2, 160, "#f8d6dc"), (1.75, .14, 1.55, 300, "#ffffff"), (4.45, .16, 3.4, 90, "#f6ecb4")): P("dart", (x, y, z), w, 1.15, c, "heap", turn=(rnd(-25, 12), 0, rnd(-20, 20)))
for i in range(300): # laid out like the seeds of a sunflower, so that they cover each other
    r = HR * 1.13 * ((i + .5) / 300) ** .5 + rnd(-.04, .04); a = i * 2.39996 + rnd(-.25, .25); y = float(mound(np.array(r))); P(f"wad{i % 4}", (HX + cos(a) * r, max(y - rnd(.0, .05), .0) + rnd(.03, .085), HZ_ + sin(a) * r), rnd(0, 360), rnd(.72, 1.30), vary(pick(["#fffdf6"] * 7 + ["#f6cfd6", "#cfe2f4", "#f8ecb0"]), .03), "heap", turn=(rnd(0, 360), rnd(0, 360), 0))
for name, r, a in (("kid1", .85, 1.5), ("kid2", 1.18, 2.35), ("kid3", 1.05, .55), ("form1", .6, 2.9), ("form2", 1.3, 1.1), ("form3", 1.36, 3.0)): y = float(mound(np.array(r))); m = art(name, .36 if name[0] == "k" else .24, None, 3, 3, .05).turn(-68).turn(0, 90 - np.degrees(a) + rnd(-20, 20)); m.fl[:] = TWO; s.add(m, "heap", (HX + cos(a) * r, y + .12, HZ_ + sin(a) * r))
s.add(turned([(.98, H - 1.02), (.72, H - .62), (.66, H - .10), (.66, H + .3)], 26, c=COPPER, kind="metal", gloss=.45, cap=False).flag(TWO) + turned([(.94, H - 1.05), (1.02, H - 1.05), (1.02, H - .98), (.94, H - .97)], 26, c=BRASS, kind="metal", gloss=.6, cap=False) + turned([(.64, H - .60), (.75, H - .64), (.75, H - .54), (.68, H - .52)], 26, c=BRASS, kind="metal", gloss=.6, cap=False), "hole", (HX, 0, HZ_)); s.add(turned([(.66, H - .12), (0, H - .11)], 20, c="#ffffff", kind="glow", par=3 / 255, cap=False).flag(TWO | GHOST | NOCAST), "hole", (HX, 0, HZ_))
s.spot("arrive", HX, HH, HZ_, 200); s.spot("hole", HX, H - .3, HZ_, 0); s.spot("heapEdge", HX - 1.75, 0, HZ_ - .55, 235)

# --- A flower pot as large as a child. Nothing has ever grown in it: that is forbidden. ----------------------------------------------------
OX, OZ = -2.20, 2.95
s.add(turned(soft([(.36, 0), (.37, .03), (.47, .42), (.54, .43), (.55, .56), (.49, .565), (.47, .47), (0, .46)], 26), 26, c="#c8713f", kind="plaster", gloss=.12) + turned([(.40, .012), (.425, .20)], 26, c="#e6b648", kind="paint", cap=False).move(0, .06, 0), "things", (OX, 0, OZ)); s.add(turned([(.485, 0), (.30, .035), (0, .05)], 20, c="#5a4030", kind="earth"), "things", (OX, .455, OZ)); solid(OX, OZ, .5, y1=.5); s.spot("busk", OX, .49, OZ, 170); s.spot("buskFoot", OX + .95, 0, OZ - .35, 290)
s.add(join([box(.05, .34, .012, .004, c=PINE, base=True), art("no_busk", .20).move(0, .30, .010), box(.215, .215, .012, .004, c="#c9b98e", at=(0, .405, .002))]), "things", (OX - .30, .46, OZ + .12), yaw=16)

# --- Small things --------------------------------------------------------------------------------------------------------------------
s.add(pot(.20, .34, "#c8713f"), "things", (5.75, 0, .86)); s.add(fern(20, .74, "#4f8f3c", 1.0, 8, True), "things", (5.75, .30, .86)); solid(5.75, .86, .24, y1=.8)
for k in (-1, 1): s.add(turned(soft([(.17, 0), (.17, .04), (.07, .09), (.055, .55), (.07, .60), (.16, .66), (.16, .70)], 18), 16, c="#e2dac4", kind="stone", gloss=.3), "things", (k * 3.05, 0, -2.05)); s.add(orb(.15, 14, 10, SUN_, "metal", .6, at=(0, .84, 0)), "things", (k * 3.05, 0, -2.05)); solid(k * 3.05, -2.05, .2, y1=1.)
h = lambda c: turned([(.185, 0), (.185, .010), (.112, .014), (.108, .05), (.120, .20), (.110, .215)], 18, c=c, kind="velvet") + turned([(.1125, .016), (.1115, .055)], 18, c=RED, kind="cloth", cap=False) # five hats, all alike
for i in range(5): z = 1.62 + i * .42; s.add(h("#33507a").turn(0, 0, 78), "things", (X1 - .22, 1.92, z)); s.add(tube([(X1 - .02, 1.90, z), (X1 - .20, 1.94, z)], .016, 6, BRASS, "metal", .6), "things")
s.add(box(.03, .10, 2.1, .012, (1, 1, 5), c=MAH, gloss=.4, at=(X1 - .05, 1.90, 2.46)), "things")
s.add(framed("shh", 1.25, None, "#c79a3e", .06, .5), "shell", (X1 - .04, 2.62, 2.46), yaw=-90)
def duster(l=.62): m = tube([(0, 0, 0), (0, l, 0)], .012, 7, "#6e321c", "wood", .4); return m + bush(26, .06, .24, "#d8788a", .16, .05, .9, 2).move(0, l - .02, 0)
s.add(duster().turn(0, 0, 14), "things", (X1 - .30, .02, 3.95)); s.add(turned([(.13, 0), (.15, .30), (.14, .30), (.12, .02)], 14, c=TIN, kind="metal", gloss=.5), "things", (X1 - .32, 0, 3.98)); solid(X1 - .3, 3.98, .16, y1=.5)
# Three big lamps
LP = [(-3.5, .7), (0., -.3), (3.4, -.9)]; s.meta["lamps_"] = []
for x, z in LP: s.add(pendant("#3f7a5a", .42, 1.35, 0), "hang", (x, H, z)); y = H - 1.35 - .22; s.lamp("lamps", (x, y - .12, z), 1.15, .12); s.meta["lamps_"].append([x, round(y - .06, 2), z])

# --- The wall one only sees from his side ------------------------------------------------------------------------------------------------
s.add(join([box(1.30, 3.0, .09, .02, (3, 6, 1), c="#8a4226", at=(k * .67, 0, 0), base=True, **wood) for k in (-1, 1)] + [box(.94, 1.05, .04, .02, (2, 2, 1), c="#a35a34", at=(k * .67, y, .05), base=True, **wood) for k in (-1, 1) for y in (.28, 1.62)] + [beam((-1.44, 0, .02), (-1.44, 3.16, .02), .20, .20, .02, 6, up=(0, 0, 1), **pt(PLUM)), beam((1.44, 0, .02), (1.44, 3.16, .02), .20, .20, .02, 6, up=(0, 0, 1), **pt(PLUM)), beam((-1.56, 3.14, .02), (1.56, 3.14, .02), .22, .28, .02, 5, **pt(PLUM)), art("crest", .96).move(0, 3.34, .03), box(1.06, .57, .04, .02, c=BRASS, kind="metal", gloss=.5, at=(0, 3.29, .0), base=True)] + [orb(.05, 10, 7, BRASS, "metal", .7, at=(k * .12, 1.35, .10)) for k in (-1, 1)]), "front", (0, 0, Z1 - .05), yaw=180)
s.add(framed("shh", 1.1, None, "#c79a3e", .06, .5).turn(0, 180), "front", (-3.3, 1.7, Z1 - .04)); s.add(framed("shh", 1.1, None, "#c79a3e", .06, .5).turn(0, 180), "front", (3.6, 1.7, Z1 - .04))

# --- Places, walls to bump into, light ----------------------------------------------------------------------------------------------------
s.spot("boss", 0, PY + SY, -3.72, 0); s.spot("bossSide", 2.05, PY, -3.35, 35); s.spot("bossDown", .95, 0, -1.05, 25); s.spot("vagtL", -2.05, 0, -1.15, 20); s.spot("vagtR", 1.75, 0, -.85, -20); s.spot("centre", 0, 0, .6, 0); s.spot("doorIn", 0, 0, 1.2, 180)
for x, hx, z, hz in ((0, 6.8, Z0 - .12, .14), (0, 6.8, Z1 + .12, .14), (X0 - .12, .14, 0, 5.), (X1 + .12, .14, 0, 5.)): solid(x, z, hx=hx, hz=hz, y1=6)
solid(KX, Z0 + .12, hx=1.7, hz=.14, y1=4)
s.pane("fill", (0, H - .06, .1), (0, -1, 0), (6.3, 0, 0), (0, 0, 4.7), 4 * 6.3 * 4.7 / pi * 3.2)
s.cone("boss", (0, H - .4, -.6), (0, -.62, -1), 3.4, 46, .16); s.cone("pipe", (HX, H - .3, HZ_), (0, -1, 0), 4.2, 52, .30)
s.probes(np.linspace(-5.8, 5.8, 11), np.linspace(-4.2, 4.2, 9))
def lenses(step=1.05):
    """Everywhere a lens can be: the hall, and in front of it, looking in as into a doll's house."""
    dice = np.random.default_rng(3); g = np.stack(np.meshgrid(np.arange(-6.1, 6.2, step), np.concatenate([np.arange(.15, 5.2, .72), np.arange(5.6, 9, 1.1)]), np.arange(-4.3, 15, step)), -1).reshape(-1, 3); return g + dice.uniform(-.5, .5, g.shape) * [step, .25, step]
if __name__ == "__main__":
    q = "-q" in sys.argv
    s.bake(spp=3 if q else 22, bounces=3 if q else 4, per=2 if q else 4)
    s.look(lenses(1.6 if q else 1.05), ("shell", "floor", "desk", "archive", "machine"), leave=("_blind", "chair", "things", "desk", "heap", "boxes", "signs"))
    s.write(f"{ROOT}/public/models/room_grey.mdl")
