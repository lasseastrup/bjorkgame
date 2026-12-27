"""The house over the pet shop: two storeys, cut open like a doll's house towards +z.

Below, from the left: the kitchen, the living room with the stairs, the bathroom. Above, under the roof: where Mormor
sleeps, the landing, and the child's own room with a bed up in a tree. The musical stairs come up from the shop in the
floor of the living room and go on to the loft right over themselves.
Wallpapers, floors and rugs are drawn in the game (src/world/houseroom.js): here they only say which one they are."""
import sys
from things import *
from shopfit import *
from homes import gramophone, sunflower
from homefit import *
import kit
seed(61)
X0, X1, Z0, Z1 = -6.8, 6.8, -2.6, 2.2          # inside of the outer walls; the open side is at Z1
H, F, KNEE, ZR = 2.70, 2.95, 1.15, -.1          # ceiling below, floor above, wall under the slope, where the ridge is
AX, BX, CX, DX = -2.6, 3.6, -2.3, 1.9           # partitions: below (A, B) and above (C, D)
ZP = .30                                        # so far into the room they are solid; in front of that one can walk through
R = lambda z: min(KNEE + (z - Z0), KNEE + (ZR - Z0) - (z - ZR))   # height of the roof over the floor above
TOP = F + R(ZR)
s = Set("room_house", ["sky", "sun", "fill", "fire", "stairs", "fairy", "kitchen", "living", "bath", "mormor", "landing", "mine", "star", "cook", "fridge"])
def solid(x, z, r=None, hx=None, hz=None, yaw=0, y0=0., y1=1., up=False): s.solid(x, z, r, hx, hz, yaw, y0 + (F if up else 0), y1 + (F if up else 0))
P = s.put
K_, L_, B_, M_, N_, O_ = "kitchen", "living", "bath", "mormor", "landing", "mine"
PAPER = dict(kitchen=1, living=2, bath=3, mormor=4, landing=5, mine=6, sky=7)     # which wallpaper
def paper(name): return dict(c="#ffffff", kind="paper", par=PAPER[name] / 255)

def grid(xs, ys, hole=lambda x, y: False, **o):
    """A surface in x, y facing +z, with the points where one wants them."""
    X, Y = np.meshgrid(xs, ys, indexing="ij"); V = np.stack([X, Y, np.zeros_like(X)], -1).reshape(-1, 3).astype(np.float32); i = np.arange(len(V)).reshape(X.shape); f = []
    for a in range(len(xs) - 1):
        for b in range(len(ys) - 1):
            if hole((xs[a] + xs[a + 1]) / 2, (ys[b] + ys[b + 1]) / 2): continue
            f += [(i[a, b], i[a + 1, b], i[a + 1, b + 1]), (i[a, b], i[a + 1, b + 1], i[a, b + 1])]
    return Mesh(V, f, V[:, :2], **o)
def ticks(a, b, e=(), step=.34):
    e = sorted({a, b, *[min(max(v, a), b) for v in e]}); out = []
    for p, q in zip(e[:-1], e[1:]): n = max(1, round((q - p) / step)); out += list(p + (q - p) * np.arange(n) / n)
    return np.array(out + [b])
def around(q, k): return [(q[k] + q[k + 1]) / 2 + (q[k + 1] - q[k]) / 2 * v for v in (-1, -.6682, -.4142, -.1989, 0, .1989, .4142, .6682, 1)] if abs((q[1] - q[0]) - (q[3] - q[2])) < 1e-4 else list(q[k:k + 2])
def wall(x0, x1, y0, y1, holes=(), step=.34, lump=.005, **o):
    """x0..x1, y0..y1 at z = 0 facing +z, with rectangular holes (x0, x1, y0, y1)."""
    m = grid(ticks(x0, x1, [v for q in holes for v in around(q, 0)], step), ticks(y0, y1, [v for q in holes for v in around(q, 2)], step), lambda x, y: any(q[0] < x < q[1] and q[2] < y < q[3] for q in holes), **{**dict(c="#e9dcc0", kind="plaster"), **o})
    if lump: m.v[:, 2] += noise(m.v, 1.7, rnd(0, 40)) * lump
    return m.crease(80)
def porthole(cx, cy, r, half, n=32, **o):
    """What is left of a square of wall around a round hole."""
    a = np.linspace(0, 2 * pi, n + 1); k = half / np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a))); P_ = np.stack([np.stack([cx + np.cos(a) * (r + (k - r) * q), cy + np.sin(a) * (r + (k - r) * q), 0 * a], 1) for q in (0, .22, .55, 1)]); m = sheet(P_, two=False, **{**dict(c="#e9dcc0", kind="plaster"), **o}); m = m if m.n[:, 2].mean() > 0 else m.flip(); m.uv = m.v[:, :2].copy(); return m
def laid(rows, c, pattern=PLAIN): m = cloth(rows, c, pattern); return m if (m.n[:, 1] + m.n[:, 2]).mean() > 0 else m.flip()
def fan(poly, z=0., step=None, **o):
    """A flat polygon in x, y facing +z."""
    p = np.array(poly, float); area = (p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]).sum(); p = p if area > 0 else p[::-1]; V = np.concatenate([p, np.full((len(p), 1), z)], 1).astype(np.float32); return Mesh(V, kit.ears(p), V[:, :2], **o).crease(60)
def bake_only(m): m.fl |= SKIP; return m
trim = dict(kind="paint", par=.7, gloss=.3, wonk=0.)
WHITE, HOUSE, FRAME = "#efe6d2", "#c0483a", "#33506f"

# --- Windows -------------------------------------------------------------------------------------------------
WK, WL, WB = (-5.30, -4.02, 1.14, 2.20), (1.52, 2.42, .92, 2.24), (5.30, 1.72, .37)          # kitchen, living room; bathroom: round
DM, DN, DO = (-5.30, -4.02), (-.78, 1.10), (2.02, 3.62); DT, DZ = 2.36, 1.21                 # dormers above: x; height, depth
WM, WN, WO = (-5.10, -4.22, 1.26, 2.20), (-.42, .74, 1.34, 2.20), (2.82, 1.76, .40)          # their windows
def frame(x0, x1, y0, y1, cols, rows, c=WHITE, depth=.13, glass=True):
    """Casement in x, y around z = 0 (the wall's inner face); it stands a little outside."""
    o = {**trim, "c": c}; z = -.06; q = [beam((x, y0, z), (x, y1, z), depth, .055, .010, 4, up=(1, 0, 0), **o) for x in (x0 + .02, x1 - .02)] + [beam((x0, y, z), (x1, y, z), .055, depth, .010, 4, **o).turn(0) for y in (y0 + .02, y1 - .02)]
    q = [box(.055, y1 - y0, depth, .010, (1, 4, 1), c=c, kind="paint", par=.7, gloss=.3, at=(x, y0, z), base=True) for x in (x0 + .012, x1 - .012)] + [box(x1 - x0 + .03, .055, depth, .010, (4, 1, 1), c=c, kind="paint", par=.7, gloss=.3, at=((x0 + x1) / 2, y, z)) for y in (y0 + .012, y1 - .012)]
    q += [box(.032, y1 - y0, .036, .008, (1, 4, 1), c=c, kind="paint", par=.6, gloss=.3, at=(x0 + (x1 - x0) * i / cols, y0, z - .02), base=True) for i in range(1, cols)] + [box(x1 - x0, .032, .036, .008, (4, 1, 1), c=c, kind="paint", par=.6, gloss=.3, at=((x0 + x1) / 2, y0 + (y1 - y0) * i / rows, z - .02)) for i in range(1, rows)]
    # casing on the wall, and a sill
    w = .085; q += [box(w, y1 - y0 + .02, .028, .008, (1, 4, 1), c=c, kind="paint", par=.7, gloss=.3, at=(x, y0 - .01, .014), base=True) for x in (x0 - w / 2 + .01, x1 + w / 2 - .01)] + [box(x1 - x0 + .24, .11, .036, .010, (4, 1, 1), c=c, kind="paint", par=.7, gloss=.3, at=((x0 + x1) / 2, y1 + .045, .016)), box(x1 - x0 + .28, .036, .20, .012, (5, 1, 1), c=c, kind="paint", par=.7, gloss=.35, at=((x0 + x1) / 2, y0 - .018, .07))]
    if glass: V = np.array([(x0, y0, z - .03), (x1, y0, z - .03), (x1, y1, z - .03), (x0, y1, z - .03)], np.float32); q.append(Mesh(V, [[0, 1, 2], [0, 2, 3]], c="#dff0f5", kind="glass", par=.02, flags=GLASS | GHOST | NOCAST).crease())
    return join(q)
def bullseye(cx, cy, r, c=WHITE):
    a = np.linspace(0, 2 * pi, 33)[:-1]; ring = lambda R_, w, z, **o: tube([(cx + cos(t) * R_, cy + sin(t) * R_, z) for t in a], w, 8, c, "paint", .3, .6, closed=True, **o); q = [ring(r + .015, .045, .005, flat=(1, 1.1)), ring(r - .01, .030, -.07)]
    q += [box(.030, 2 * r, .036, .008, (1, 4, 1), c=c, kind="paint", par=.6, gloss=.3, at=(cx, cy - r, -.08), base=True), box(2 * r, .030, .036, .008, (4, 1, 1), c=c, kind="paint", par=.6, gloss=.3, at=(cx, cy, -.08))]; V = np.array([(cx, cy, -.09)] + [(cx + cos(t) * r, cy + sin(t) * r, -.09) for t in a], np.float32); q.append(Mesh(V, [(0, 1 + i, 1 + (i + 1) % 32) for i in range(32)], c="#dff0f5", kind="glass", par=.02, flags=GLASS | GHOST | NOCAST).crease()); return join(q)
def sky(x0, x1, y0, y1, z, k=1.): s.pane("sky", ((x0 + x1) / 2, (y0 + y1) / 2, z), (0, -.18, 1), ((x1 - x0) / 2, 0, 0), (0, (y1 - y0) / 2, 0), 4 * (x1 - x0) / 2 * (y1 - y0) / 2 / pi * 3.2 * k)

# --- Below: walls, floors, ceiling -------------------------------------------------------------------------------
SY = "shell"; U = "shellup"
def back(name, x0, x1, holes=(), extra=None, y1=H): m = wall(x0, x1, 0, y1, holes, lump=0 if extra else .005, **paper(name)); s.add(m + extra if extra else m, SY, (0, 0, Z0))
back("kitchen", X0, AX - .06, [WK]); back("living", AX + .06, BX - .06, [WL]); sq = .45; back("bath", BX + .06, X1, [(WB[0] - sq, WB[0] + sq, WB[1] - sq, WB[1] + sq)], porthole(*WB, sq, **paper("bath")))
s.add(wall(-Z1, -Z0, 0, H, **paper("kitchen")).turn(0, 90), SY, (X0, 0, 0)); s.add(wall(Z0, Z1, 0, H, **paper("bath")).turn(0, -90), SY, (X1, 0, 0))
# The house is open in front; only in the looking glass there is a wall
s.add(wall(-X1, -BX - .06, 0, H, **paper("bath")).turn(0, 180), "front", (0, 0, Z1))
def partition(x, left, right, y0, prof, chunk, th=.12):
    """Stands along z from the back wall to ZP; prof(z) is its height. Two papers, an edge of painted wood."""
    zs = ticks(Z0, ZP, [ZR]); poly = [(z, 0) for z in (Z0, ZP)] + [(z, prof(z)) for z in zs[::-1]]
    for name, sg in ((left, -1), (right, 1)):
        m = grid(zs, ticks(0, 1, step=.13), **paper(name)); m.v[:, 1] *= np.array([prof(z) for z in m.v[:, 0]]); m.uv = m.v[:, :2].copy(); m.crease(80); m = m.turn(0, -90) if sg < 0 else m.flip().turn(0, -90); s.add(m, chunk, (x + sg * th / 2, y0, 0))
    s.add(box(th + .07, prof(ZP) - (0 if y0 else .0), .07, .014, (1, 6, 1), c=WHITE, base=True, at=(x, y0, ZP + .02), **{k: v for k, v in trim.items() if k != "wonk"}), chunk)
partition(AX, "kitchen", "living", 0, lambda z: H, SY); partition(BX, "living", "bath", 0, lambda z: H, SY); partition(CX, "mormor", "landing", F, R, U); partition(DX, "landing", "mine", F, R, U)
# Through the front part of the wall one walks: a beam on two brackets, and a turned post that carries the floor above
def arch(x):
    q = [beam((x, H - .13, ZP), (x, H - .13, Z1 - .02), .15, .24, .018, 8, c=WHITE, up=(0, 1, 0), **trim)]
    for z, k in ((ZP + .05, 1), (Z1 - .16, -1)): q.append(cutout([(0, 0), (.44, 0), (.40, -.05), (.20, -.13), (.09, -.26), (.04, -.44), (0, -.50)], .07, .012, c=WHITE, kind="paint", par=.7, gloss=.3).turn(0, -90 * k).move(x, H - .24, z))
    q.append(turned(soft([(.075, 0), (.075, .16), (.048, .22), (.056, .60), (.066, .95), (.050, 1.5), (.044, 1.95), (.070, 2.02), (.070, 2.10), (.048, 2.14), (.048, H - .2)], 34), 16, c=WHITE, kind="paint", par=.6, gloss=.35).move(x, 0, Z1 - .11)); q.append(turned([(.082, .15), (.088, .17), (.082, .19)], 16, c=HOUSE, kind="paint", gloss=.35, cap=False).move(x, 0, Z1 - .11)); q.append(turned([(.076, 2.03), (.084, 2.06), (.076, 2.09)], 16, c="#d8a43c", kind="paint", gloss=.4, cap=False).move(x, 0, Z1 - .11)); return join(q)
for x in (AX, BX): s.add(arch(x), SY); solid(x, (Z0 + ZP + .06) / 2, hx=.07, hz=(ZP + .06 - Z0) / 2, y1=H); solid(x, Z1 - .11, .09, y1=H)
for x in (CX, DX): solid(x, (Z0 + ZP + .06) / 2, hx=.07, hz=(ZP + .06 - Z0) / 2, y1=R(ZR), up=True)

# The stairs: 14 steps down to the shop, and 14 up to the loft right above them
N, RUN, RISE = 14, .19, F / 14; SB = -1.72; SA = Z0 + .02; SM = (SA + SB) / 2; SD = SB - SA; S0 = -1.65; S1 = S0 + N * RUN      # the upper flight starts at S0; both have their top at S1
WELL = (-.72, S1, Z0, SB)                                                                      # the opening, the same in both floors
def floor(x0, x1, z0, z1, y, chunk, kind="planks", c="#c08d55", par=0., gloss=.42, hole=None, uvk=1., step=.6):
    m = grid(ticks(x0, x1, hole[:2] if hole else (), step), ticks(-z1, -z0, (-hole[3], -hole[2]) if hole else (), step), (lambda x, z: hole and hole[0] < x < hole[1] and hole[2] < -z < hole[3]), c=c, kind=kind, par=par, gloss=gloss); m.uv = m.v[:, :2] * uvk; m.crease(80); return s.add(m.turn(-90), chunk, (0, y, 0))
floor(X0, AX, Z0, Z1, 0, "floor", "tile", "#ffffff", 12 / 255, .62); floor(AX, BX, Z0, Z1, 0, "lava", "wood", "#ffffff", 14 / 255, .42, WELL, step=.5); floor(BX, X1, Z0, Z1, 0, "floor", "tile", "#ffffff", 13 / 255, .72)
floor(X0, CX, Z0, Z1, F, "floorup", "wood", "#ffffff", 15 / 255, .35); floor(CX, DX, Z0, Z1, F, "floorup", "wood", "#ffffff", 14 / 255, .40, WELL); floor(DX, X1, Z0, Z1, F, "floorup", "wood", "#ffffff", 16 / 255, .35)
for x in (AX, BX): s.add(box(.15, .022, Z1 - ZP, .008, (1, 1, 4), c="#a5683a", gloss=.4, at=(x, .004, (ZP + Z1) / 2)), "floor")
for x in (CX, DX): s.add(box(.15, .022, Z1 - ZP, .008, (1, 1, 4), c="#a5683a", gloss=.4, at=(x, F + .004, (ZP + Z1) / 2)), "floorup")
# Ceiling: white boards on beams that run towards us
m = grid(ticks(X0, X1, WELL[:2], .6), ticks(Z0, Z1, WELL[2:], .5), lambda x, z: WELL[0] < x < WELL[1] and WELL[2] < z < WELL[3], c="#efe4cc", kind="wood", par=17 / 255); m.crease(80); s.add(m.turn(90), SY, (0, H, 0))
for x in np.arange(X0 + .75, X1, 1.16):
    if min(abs(x - AX), abs(x - BX)) < .25: continue
    z0 = Z0 if not WELL[0] - .1 < x < WELL[1] + .1 else SB; s.add(beam((x, H - .06, z0), (x, H - .06, Z1 - .02), .11, .13, .018, 7, c=vary("#a5764a", .06), gloss=.2, wonk=.006), SY)
# The sides of the opening between the two storeys, and of the one down to the shop
def shaft(y0, y1, chunk, c):
    o = dict(c=c, kind="paint", par=.3, gloss=.2); s.add(wall(WELL[0], WELL[1], y0, y1, lump=0, step=.5, **o).turn(0, 180), chunk, (WELL[0] + WELL[1], 0, SB)); s.add(wall(-SB, -Z0, y0, y1, lump=0, **o).turn(0, 90), chunk, (WELL[0], 0, 0)); s.add(wall(Z0, SB, y0, y1, lump=0, **o).turn(0, -90), chunk, (WELL[1], 0, 0))
shaft(H, F, SY, "#e6d8bc"); s.add(wall(WELL[0], WELL[1], H, F, lump=0, **paper("living")), SY, (0, 0, Z0)); shaft(-1.6, 0, "down", "#e9dcc0"); s.add(wall(WELL[0], WELL[1], -2.6, 0, lump=0, c="#e9dcc0"), "down", (0, 0, Z0)); s.add(grid(ticks(WELL[0], WELL[1]), ticks(-SB, -Z0), c="#c79a62", kind="wood").crease().turn(-90), "down", (0, -2.6, 0))
for y in (0, F): s.add(join([beam((WELL[0] - .03, y - .012, SB + .035), (WELL[1] + .03, y - .012, SB + .035), .07, .05, .012, 6, c="#a5683a", gloss=.4, wonk=0), beam((WELL[0] - .035, y - .012, Z0), (WELL[0] - .035, y - .012, SB + .03), .07, .05, .012, 3, c="#a5683a", gloss=.4, wonk=0)]), "stairs")
s.pane("stairs", ((WELL[0] + WELL[1]) / 2, -2.5, SM), (0, 1, 0), (.8, 0, 0), (0, 0, .38), 4 * .8 * .38 / pi * 3.2 * 2)

RAINBOW = ["#c9423a", "#d8662f", "#e08f2e", "#e6b93a", "#b9bb45", "#7fae4c", "#4d9a5a", "#3f9a8a", "#3f8fb0", "#4a74b0", "#6a62ae", "#8d58a6", "#b4559a", "#c94f78"]
flat = lambda poly, t, y, **o: cutout([(x, -z) for x, z in poly], t, .012, **o).turn(-90).move(0, y, 0)
PX = S0 + .32; SHAPES = ((S0 - .12, PX + .36, SB + .52), (S0 + .09, PX + .23, SB + .28)); sq = dict(kind="paint", par=.75, gloss=.28)
def invite(x0, xr, zf, y0, y1, c):
    a = np.linspace(0, pi / 2, 9); q = [(x0, SA), (x0, SB)] + [(PX - (PX - x0) * cos(t), SB + (zf - SB) * sin(t)) for t in a[1:]] + [(PX + (xr - PX) * sin(t), SB + (zf - SB) * cos(t)) for t in a[1:]] + [(xr, SA)]; return flat(q, y1 - y0, (y0 + y1) / 2, c=c, kind="paint", par=.75, gloss=.28)
s.proto("bal", turned(soft([(.016, 0), (.012, .10), (.017, .30), (.022, .42), (.013, .56), (.012, .74)], 12), 8, c=WHITE, kind="paint", par=.5, gloss=.3))
deco = lambda k: [star(.042), heart(.038), disc(.030), star(.040, 6, .62)][k % 4]
rail = lambda x: (x - S0) / RUN * RISE + RISE * .5 + .80
for k, c in enumerate(RAINBOW):
    x, y = S0 + k * RUN, (k + 1) * RISE; s.bone(f"up{k}", (x + RUN / 2, y, SM)); wood = vary("#b9834a", .07, .012)
    if k < 2:
        x0, xr, zf = SHAPES[k]; s.add(invite(x0, xr, zf, k * RISE - .002, y - .034, c), "stairs"); t = invite(x0 - .02, xr + .02, zf + .02, y - .036, y, wood).kind("wood", .45, .5); t.uv = t.v[:, [2, 0]].copy(); s.add(t, "stairs", bone=f"up{k}"); continue
    s.add(box(RUN + .034, .036, SD + .05, .010, (1, 1, 4), c=wood, gloss=.45, par=.5, at=(x + RUN / 2 - .015, y - .018, SM + .02)), "stairs", bone=f"up{k}"); s.add(box(.022, RISE - .034, SD, .003, (1, 1, 3), c=c, at=(x + .012, y - .034 - (RISE - .034) / 2, SM), **sq), "stairs")
    # Where the cupboard under the stairs ends, only the string of the stairs is left, and one looks down to the shop
    lo = 0 if x + RUN < WELL[0] + .06 else y - .40; q = box(RUN - .006, y - .034 - lo, .034, .006, (1, 4, 1), c=vary(c, .05, .01), at=(x + RUN / 2, lo, SB - .004), base=True, **sq); q.v[:, 1] += np.where(q.v[:, 1] < lo + .05, (q.v[:, 0] - x - RUN / 2) / RUN * RISE, 0) * (lo > 0); s.add(q.crease(50), "stairs"); s.add(cutout(deco(k), .008, .002, c="#efe3c8", kind="paint", par=.4, gloss=.25), "stairs", (x + RUN / 2, y - .19, SB + .015))
    if lo: s.add(box(.02, .30, SD, .003, (1, 1, 2), c="#8a5a34", at=(x + RUN / 2, y - .30, SM)).size(1), "stairs") if k % 3 == 0 else None
    P("bal", (x + RUN / 2, y, SB + .012), 0, (1, (rail(x + RUN / 2) - .02 - y) / .74, 1), None, "stairs")
s.add(join([sheet([[(S0 + (k + .5) * RUN, (k + 1) * RISE - .06, z) for z in (SA, SB)] for k in range(3, N)], c="#c79a62", kind="wood", two=True)]), "stairs")
s.add(beam((PX - .02, rail(PX - .02), SB + .012), (S1 - .02, rail(S1 - .02), SB + .012), .062, .046, .018, 12, c=HONEY, gloss=.5, wonk=.0), "stairs")
def newel(h=.76, c="#3a6a96"): return turned(soft([(.052, 0), (.052, .10), (.036, .14), (.040, .34), (.052, .46), (.034, .58), (.034, .66), (.056, .70), (.056, .73)], 22), 14, c=c, kind="paint", par=.9, gloss=.3).size(1, h / .76, 1) + turned([(.080, .73), (.086, .745), (.080, .76), (0, .76)], 14, c="#e0b04c", kind="paint", gloss=.35).move(0, h - .76, 0)
s.add(newel(), "stairs", (PX, RISE * 2, SB)); s.add(orb(.075, 14, 9, "#e0b04c", "metal", at=(0, .06, 0)), "stairs", (PX, RISE * 2 + .76, SB))
for k in range(N): # the flight from the shop: one sees the top half of it
    y, x = -k * RISE, S1 - k * RUN; s.bone(f"low{N - 1 - k}", (x - RUN / 2, y, SM))
    if k > 9: continue
    s.add(box(RUN + .034, .036, SD + .02, .010, (1, 1, 4), c=vary("#b9834a", .07, .012), gloss=.45, par=.5, at=(x - RUN / 2 - .015, y - .018, SM)), "down", bone=f"low{N - 1 - k}"); s.add(box(.022, RISE - .034, SD, .003, (1, 1, 3), c=RAINBOW[N - 1 - k], at=(x - RUN + .012, y - .034 - (RISE - .034) / 2, SM), **sq), "down")
# Railings: below along the opening, above around it
def railing(a, b, y, h=.80, chunk="stairs", every=.145):
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); n = max(1, round(L / every)); [P("bal", (a[0] + (b[0] - a[0]) * (i + .5) / n, y + .02, a[1] + (b[1] - a[1]) * (i + .5) / n), 0, (1, (h - .06) / .74, 1), None, chunk) for i in range(n)]; s.add(beam((a[0], y + h - .02, a[1]), (b[0], y + h - .02, b[1]), .062, .046, .018, max(2, round(L / .3)), c=HONEY, gloss=.5, wonk=0), chunk)
railing((WELL[0] - .02, SB + .035), (S1, SB + .035), 0); railing((WELL[0] - .035, SB + .035), (S1, SB + .035), F); railing((WELL[0] - .035, Z0 + .05), (WELL[0] - .035, SB), F)
for x, z, y in ((S1 + .03, SB + .035, 0), (S1 + .03, SB + .035, F), (WELL[0] - .035, SB + .035, F)): s.add(newel(.86), "stairs", (x, y, z)); s.add(orb(.055, 12, 8, "#e0b04c", "metal", at=(0, .04, 0)), "stairs", (x, y + .86, z))
solid((WELL[0] + S1) / 2 + .02, SB + .03, hx=(S1 - WELL[0]) / 2 + .02, hz=.05, y0=-.4, y1=1.0); solid((PX + S1) / 2, SB + .01, hx=(S1 - PX) / 2, hz=.04, y0=1.0, y1=F + .9); solid((PX + WELL[0]) / 2, SB + .01, hx=(WELL[0] - PX) / 2, hz=.04, y1=1.4)
solid((WELL[0] + S1) / 2, SB + .03, hx=(S1 - WELL[0]) / 2 + .05, hz=.05, y0=-.2, y1=.9, up=True); solid(WELL[0] - .035, (Z0 + SB) / 2, hx=.05, hz=(SB - Z0) / 2, y1=.9, up=True)
# The cupboard under the stairs has a door for somebody small
s.add(cutout(arched(.30, .50), .03, .008, c="#8a4f2c", kind="wood", gloss=.35).move(-1.02, .02, SB + .022) + tube([(-1.02 + a, b + .02, SB + .036) for a, b in arched(.33, .515)[1:] + [arched(.33, .515)[0]]], .014, 6, "#e0b04c", "paint", .3) + cutout(heart(.035), .010, .002, c="#f6d27a", kind="glow", par=0).flag(GHOST | NOCAST).move(-1.02, .37, SB + .040) + knob(-.92, .24, SB + .052, .013), "stairs")

# --- Above: the slope with its three dormers ------------------------------------------------------------------------
SL = (ZR - Z0) * 2 ** .5; HL = (DT - KNEE) * 2 ** .5
def slope(name, x0, x1, dorm, y0=F):
    d0, d1 = dorm; s.add(wall(x0, x1, 0, SL, [(d0, d1, 0, HL)], lump=.003, **paper(name)).turn(45), U, (0, y0 + KNEE, Z0))
def dormer(name, dorm, win, y0=F):
    d0, d1 = dorm; o = paper(name); r = len(win) == 3
    if r: h = .46; s.add(wall(d0, d1, KNEE, DT, [(win[0] - h, win[0] + h, win[1] - h, win[1] + h)], lump=0, **o) + porthole(*win, h, **o), U, (0, y0, Z0)); s.add(bullseye(*win), U, (0, y0, Z0)); sky(win[0] - win[2] * .88, win[0] + win[2] * .88, y0 + win[1] - win[2] * .88, y0 + win[1] + win[2] * .88, Z0 + .03)
    else: s.add(wall(d0, d1, KNEE, DT, [win], lump=0, **o), U, (0, y0, Z0)); s.add(frame(*win, 2, 2), U, (0, y0, Z0)); sky(win[0], win[1], y0 + win[2], y0 + win[3], Z0 + .03)
    tri = [(0, 0), (0, DT - KNEE), (DZ, DT - KNEE)]; s.add(fan([(-x, y) for x, y in tri], **o).turn(0, 90), U, (d0, y0 + KNEE, Z0)); s.add(fan(tri, **o).turn(0, -90), U, (d1, y0 + KNEE, Z0)); m = grid(ticks(d0, d1), ticks(0, DZ), **o); s.add(m.crease().turn(90), U, (0, y0 + DT, Z0))
    b = {**trim, "c": WHITE}; s.add(join([beam((d, y0 + KNEE + .02, Z0 + .02), (d, y0 + DT + .02, Z0 + DZ + .02), .075, .075, .012, 5, up=(1, 0, 0), **b) for d in dorm] + [beam((d0 - .03, y0 + DT + .02, Z0 + DZ + .02), (d1 + .03, y0 + DT + .02, Z0 + DZ + .02), .085, .085, .014, 5, **b)]), U)
    s.add(box(d1 - d0 + .02, .045, .30, .014, (6, 1, 1), c=WHITE, kind="paint", par=.7, gloss=.35, at=((d0 + d1) / 2, y0 + KNEE, Z0 + .13)), U)
for name, x0, x1, dorm, win in (("mormor", X0, CX - .06, DM, WM), ("landing", CX + .06, DX - .06, DN, WN), ("mine", DX + .06, X1, DO, WO)):
    s.add(wall(x0, x1, 0, KNEE, **paper(name)), U, (0, F, Z0)); slope(name, x0, x1, dorm); dormer(name, dorm, win)
gable = lambda x, z0=Z0, z1=Z1: [(z0, 0), (z1, 0), (z1, R(z1)), (ZR, R(ZR)), (z0, R(z0))]
def gablewall(name, x, sg):
    zs = ticks(Z0, Z1, [ZR], .34); m = grid(zs, ticks(0, 1, step=.12), **paper(name)); m.v[:, 1] *= np.array([R(z) for z in m.v[:, 0]]); m.uv = m.v[:, :2].copy(); m.crease(80); m = m.turn(0, -90) if sg < 0 else m.flip().turn(0, -90); s.add(m, U, (x, F, 0))
gablewall("mormor", X0, 1); gablewall("mine", X1, -1)
# Skirting boards, and a rail under the ceiling
def skirt(a, b, y, inward, c=WHITE, h=.13): m = beam((*a[:1], y + h / 2, a[1]), (*b[:1], y + h / 2, b[1]), .028, h, .008, max(1, round((abs(a[0] - b[0]) + abs(a[1] - b[1])) / .6)), c=c, up=(0, 1, 0), **trim); s.add(m.move(inward[0] * .014, 0, inward[1] * .014), U if y else SY)
for a, b, y, i in (((X0, Z0), (AX - .06, Z0), 0, (0, 1)), ((AX + .06, Z0), (S0, Z0), 0, (0, 1)), ((S1 + .06, Z0), (BX - .06, Z0), 0, (0, 1)), ((BX + .06, Z0), (X1, Z0), 0, (0, 1)), ((X0, Z0), (X0, Z1), 0, (1, 0)), ((X1, Z0), (X1, Z1), 0, (-1, 0)), ((AX - .06, Z0), (AX - .06, ZP), 0, (-1, 0)), ((AX + .06, Z0), (AX + .06, ZP), 0, (1, 0)), ((BX - .06, Z0), (BX - .06, ZP), 0, (-1, 0)), ((BX + .06, Z0), (BX + .06, ZP), 0, (1, 0)),
                   ((X0, Z0), (CX - .06, Z0), F, (0, 1)), ((CX + .06, Z0), (WELL[0] - .07, Z0), F, (0, 1)), ((S1 + .06, Z0), (DX - .06, Z0), F, (0, 1)), ((DX + .06, Z0), (X1, Z0), F, (0, 1)), ((X0, Z0), (X0, Z1), F, (1, 0)), ((X1, Z0), (X1, Z1), F, (-1, 0)), ((CX - .06, Z0), (CX - .06, ZP), F, (-1, 0)), ((CX + .06, Z0), (CX + .06, ZP), F, (1, 0)), ((DX - .06, Z0), (DX - .06, ZP), F, (-1, 0)), ((DX + .06, Z0), (DX + .06, ZP), F, (1, 0))): skirt(a, b, y, i)
for x0, x1 in ((X0, AX - .06), (AX + .06, BX - .06), (BX + .06, X1)): s.add(beam((x0, H - .045, Z0 + .03), (x1, H - .045, Z0 + .03), .05, .09, .014, 6, c=WHITE, **trim), SY)

# --- Where the house was cut: a painted frame, as on a doll's house --------------------------------------------------
C = "cut"; fr = {**trim, "c": FRAME}
for sg in (-1, 1):
    x = X1 + .12 if sg > 0 else X0 - .12; s.add(box(.26, H + .30, .30, .03, (1, 8, 1), c=FRAME, kind="paint", par=.8, gloss=.3, at=(x, -.05, Z1 - .02), base=True) + box(.26, R(Z1) + .06, .30, .03, (1, 5, 1), c=FRAME, kind="paint", par=.8, gloss=.3, at=(x, F, Z1 - .02), base=True), C)
    s.add(cutout([(z, y) for z, y in ((Z0 - .20, -1.7), (Z1 - .15, -1.7), (Z1 - .15, F + R(Z1)), (ZR, TOP + .02), (Z0 - .20, F + KNEE - .18))], .20, .01, c="#e8c46a", kind="plaster").turn(0, -90).move(x + sg * .01, 0, 0), C)
    for z in (Z1 - .02,): s.add(join([cutout(star(.075), .02, .005, c="#e0b04c", kind="paint", par=.4, gloss=.35).move(x, y, z + .16) for y in (.62, 1.38, 2.14, F + .75)]), C)
    # rafters where the front half of the roof was lifted off
for x in (X0 - .12, CX, DX, X1 + .12): s.add(beam((x, F + R(Z1) - .03, Z1 + .02), (x, TOP + .02, ZR - .06), .15, .17, .022, 8, c=FRAME if abs(x) > 6 else WHITE, up=(1, 0, 0), kind="paint", par=.8, gloss=.3, wonk=0), C)
for x in (CX, DX): s.add(turned(soft([(.066, 0), (.066, .12), (.042, .17), (.050, .50), (.058, .74), (.042, 1.02), (.066, 1.08), (.066, 1.14), (.044, 1.17), (.044, R(Z1 - .11) - .05)], 26), 14, c=WHITE, kind="paint", par=.6, gloss=.35), C, (x, F, Z1 - .11)); solid(x, Z1 - .11, .085, y1=1.4, up=True)
s.add(beam((X0 - .24, TOP + .04, ZR - .02), (X1 + .24, TOP + .04, ZR - .02), .20, .22, .03, 24, c=FRAME, up=(0, 1, 0), kind="paint", par=.8, gloss=.3, wonk=0), C)
s.add(join([cutout(heart(.07) if i % 2 else star(.075), .02, .005, c="#e0b04c", kind="paint", par=.4, gloss=.35).move(x, TOP + .04, ZR + .09) for i, x in enumerate(np.linspace(X0 + .4, X1 - .4, 13))]), C)
# the thatch, cut through at the ridge
SC, TL_ = HL + .30 + (SL + .35 - HL - .30) / 2, SL + .35 - HL - .30; th = box(X1 - X0 + 1.1, .44, TL_, .05, (30, 3, 5), c="#b8924e", kind="straw", grain=2); th.v[:, 1] += noise(th.v, 3.1, 5) * .022; th.v[:, 2] += (th.v[:, 2] > TL_ / 2 - .1) * noise(th.v, 9, 6) * .05; s.add(th.crease(55).turn(-45), C, (0, F + KNEE + (SC + .24) * .7071, Z0 + (SC - .24) * .7071))
rd = tube([(x, TOP + .52 + .012 * sin(x * 5), ZR - .20) for x in np.linspace(X0 - .55, X1 + .55, 40)], .15, 10, "#a87f3f", "straw", bump=lambda u, a: 1 + .06 * np.sin(u * 160)); s.add(rd, C)
for x in np.arange(X0 - .2, X1 + .3, .85): s.add(tube([(x - .13, TOP + .36, ZR - .02), (x, TOP + .70, ZR - .20), (x + .13, TOP + .36, ZR - .38)], .022, 6, "#7a5230", "wood") + tube([(x + .13, TOP + .36, ZR - .02), (x, TOP + .70, ZR - .20), (x - .13, TOP + .36, ZR - .38)], .022, 6, "#7a5230", "wood"), C)
# the edge of the floor between the storeys, and the shop below
s.add(box(X1 - X0 + .02, F - H + .05, .07, .014, (24, 1, 1), c=FRAME, kind="paint", par=.8, gloss=.3, at=(0, H - .035, Z1 + .02), base=True) + box(X1 - X0 + .02, .05, .10, .016, (24, 1, 1), c="#e0b04c", kind="paint", par=.6, gloss=.35, at=(0, F - .028, Z1 + .02)), C)
s.add(join([cutout([heart(.055), star(.060), star(.055, 6, .62)][i % 3], .016, .004, c="#efe3c8", kind="paint", par=.4, gloss=.3).move(x, H + .10, Z1 + .062) for i, x in enumerate(np.linspace(X0 + .35, X1 - .35, 27))]), C)
s.add(box(X1 - X0 + .5, .26, .16, .02, (24, 1, 1), c=FRAME, kind="paint", par=.8, gloss=.3, at=(0, -.27, Z1 + .02), base=True) + box(X1 - X0 + .5, .05, .20, .016, (24, 1, 1), c="#e0b04c", kind="paint", par=.6, gloss=.35, at=(0, -.028, Z1 + .02)), C)
n = 44; u = np.linspace(0, 1, 7); aw = []
for i in range(n): a, b = X0 - .25 + (X1 - X0 + .5) * i / n, X0 - .25 + (X1 - X0 + .5) * (i + 1) / n; c = HOUSE if i % 2 else "#efe6d2"; aw.append(sheet([[(x, -.26 - .52 * t - .05 * sin(t * pi), Z1 + .08 + .72 * t) for t in u] for x in (a, b)], c=c, kind="cloth", par=PLAIN, gloss=.3, two=True)); aw.append(sheet([[(a + (b - a) * k, -.78 - d * (.10 + .07 * sin(k * pi)), Z1 + .80 + .012 * d) for k in np.linspace(0, 1, 6)] for d in (1, 0)], c=c, kind="cloth", par=PLAIN, gloss=.3, two=True))
s.add(join(aw), "shop"); s.add(box(X1 - X0 + .4, 1.6, .08, .01, (12, 3, 1), c="#2f5f56", kind="paint", par=.6, gloss=.2, at=(0, -1.85, Z1 - .10), base=True), "shop")
for x in (-5.0, -1.6, 1.9, 5.2): # shop windows with the light on, and somebody in them
    w = 2.3; s.add(Mesh([[x - w / 2, -1.86, Z1 - .05], [x + w / 2, -1.86, Z1 - .05], [x + w / 2, -.62, Z1 - .05], [x - w / 2, -.62, Z1 - .05]], [[0, 1, 2], [0, 2, 3]], c="#f3c878", kind="glow", par=4 / 255, flags=GHOST | NOCAST).crease() + join([box(.05, 1.3, .05, .01, (1, 3, 1), c="#efe6d2", kind="paint", par=.5, at=(x + a * w, -1.9, Z1 - .02), base=True) for a in (-.5, -.17, .17, .5)]) + box(w, .05, .05, .01, (4, 1, 1), c="#efe6d2", kind="paint", par=.5, at=(x, -1.26, Z1 - .02)), "shop")
D_ = dict(c="#5a3a2a", kind="plain")
s.add(cutout([(-.17, 0), (.17, 0), (.15, .20), (.10, .30), (.13, .44), (.05, .37), (-.05, .37), (-.13, .44), (-.10, .30), (-.15, .20)], .01, .001, **D_).move(-5.3, -1.24, Z1 - .035) + tube([(-5.14, -1.22, Z1 - .03), (-5.0, -1.16, Z1 - .03), (-4.98, -1.0, Z1 - .03)], .022, 6, "#5a3a2a") + join([tube([(2.3 + cos(t) * .20, -.98 + sin(t) * .22, Z1 - .03) for t in np.linspace(0, 2 * pi, 17)[:-1]], .010, 5, "#5a3a2a", closed=True)] + [tube([(2.3 + a, -.98 - (.22 ** 2 - (a * 1.1) ** 2) ** .5, Z1 - .03), (2.3 + a, -.98 + (.22 ** 2 - (a * 1.1) ** 2) ** .5, Z1 - .03)], .004, 4, "#5a3a2a") for a in (-.12, -.06, 0, .06, .12)]) + orb((.045, .06, .02), 9, 6, "#5a3a2a", at=(2.33, -1.05, Z1 - .03)) + cutout([(-.13, 0), (.13, 0), (.15, .10), (.05, .15), (.06, .42), (.02, .44), (0, .18), (-.02, .44), (-.06, .42), (-.05, .15), (-.15, .10)], .01, .001, **D_).move(5.5, -1.24, Z1 - .035), "shop")

# --- Fairy lights along the edge of the roof ------------------------------------------------------------------------
FL = []
def lights(path, chunk=C, **o): m, at = fairy(path, **o); s.add(m, chunk); FL.extend(at)
sag = lambda x0, x1, n, d, y, z: [(x0 + (x1 - x0) * i / (2 * n), y - (d if i % 2 else 0), z) for i in range(2 * n + 1)]
lights(sag(X0, X1, 6, .20, TOP - .07, ZR + .10), every=.26)

# --- Kitchen ------------------------------------------------------------------------------------------------------
roundel_ = lambda name, r, n=30: (lambda q, u, B: Mesh(np.concatenate([[[0, 0, 0]], q * r]).astype(np.float32), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], np.stack([(B[0] + B[2]) / 2 + u[:, 0] * (B[2] - B[0]) / 2 * .985, (B[1] + B[3]) / 2 - u[:, 1] * (B[3] - B[1]) / 2 * .985], 1) / 1024, kind="picture").crease(80))(*(lambda a: (np.stack([np.cos(a), np.sin(a), 0 * a], 1), np.concatenate([[[0, 0]], np.stack([np.cos(a), np.sin(a)], 1)]), pictures.RECT[name]))(np.linspace(0, 2 * pi, n + 1)[:-1]))
CK = (X0 + .37, -.92); s.add(cooker(), K_, (CK[0], 0, CK[1]), yaw=90); solid(*CK, hx=.34, hz=.52, y1=.92); s.lamp("cook", (CK[0] + .42, .62, CK[1] + .235), .16, .06)
s.add(kettle(.115, COPPER), K_, (CK[0] + .02, .925, CK[1] - .22), yaw=60); s.bone("griddle", (CK[0], .925, CK[1] + .22)); s.add(griddle(.135), K_, (CK[0], .925, CK[1] + .22), yaw=78, bone="griddle", ghost=True)
s.add(tube([(X0 + .05, 1.86, z) for z in (CK[1] - .62, CK[1] + .62)], .011, 7, BRASS, "metal") + join([tube([(X0, 1.90, z), (X0 + .05, 1.86, z)], .008, 5, BRASS, "metal") for z in (CK[1] - .58, CK[1] - .2, CK[1] + .2, CK[1] + .58)]), K_)
for z, r, c in ((-.52, .13, COPPER), (-.24, .10, COPPER), (.24, .085, COPPER), (.48, .12, IRON)): s.add(pan(r, c).turn(90), K_, (X0 + .055, 1.86 - r - .20, CK[1] + z), yaw=90)
FR = (-6.36, -2.27); body, door, hinge = fridge(); s.add(body, K_, (FR[0], 0, FR[1])); s.bone("fridge", (FR[0] + hinge[0], .8, FR[1] + hinge[2])); s.add(door, K_, (FR[0], 0, FR[1]), bone="fridge", ghost=True); solid(*FR, hx=.37, hz=.33, y1=1.62); s.lamp("fridge", (FR[0], 1.40, FR[1] + .16), .10, .05)
ZC = Z0 + .30; SX = (WK[0] + WK[1]) / 2; CL_, CR_ = -5.94, AX - .10
for a, b, n in ((CL_, SX - .33, 2), (SX + .33, CR_, 3)): s.add(cupboards(b - a, n), K_, ((a + b) / 2, 0, ZC)); solid((a + b) / 2, ZC, hx=(b - a) / 2, hz=.30, y1=.88)
s.add(cupboards(.64, 2, .66, heads=False, top=SKY), K_, (SX, 0, ZC)); s.add(sink(), K_, (SX, .885, ZC + .035)); solid(SX, ZC, hx=.34, hz=.31, y1=.88)
s.add(box(CR_ - CL_, .13, .022, .006, (8, 1, 1), c="#efe6d2", kind="plain", gloss=.7, at=((CL_ + CR_) / 2, .88, Z0 + .011), base=True), K_)
s.add(frame(*WK, 2, 2), K_, (0, 0, Z0)); sky(*WK, Z0 + .03)
rod = lambda x0, x1, y, z, chunk, c=HONEY, r=.013: s.add(tube([(x0, y, z), (x1, y, z)], r, 7, c, "wood") + orb(r * 2, 8, 6, c, "wood", at=(x0, y, z)) + orb(r * 2, 8, 6, c, "wood", at=(x1, y, z)), chunk)
def curtains(x0, x1, y0, y1, z, c, pat, chunk, w=.34, thin=.5, frill=True, tie=True):
    rod(x0 - .16, x1 + .16, y1 + .10, z + .02, chunk)
    for sg, x in ((-1, x0 + .02), (1, x1 - .02)): s.add(drape(w, y1 + .10 - y0, 4, .032, c, pat, thin, ny=7, gather=.34 if tie else 0, sway=sg * .03).flag(GHOST), chunk, (x, y0, z + .02))
    if frill: s.add(drape(x1 - x0 + .26, .17, max(6, round((x1 - x0) * 7)), .022, c, pat, thin, ny=2, flare=0).flag(GHOST), chunk, ((x0 + x1) / 2, y1 - .05, z + .045))
curtains(WK[0], WK[1], WK[2] + .05, WK[3], Z0 + .05, "#d8473f", GINGHAM, K_)
for x, r, h, c, m in ((-5.10, .062, .10, "#b5613a", geranium("#d8473f", 13)), (-4.86, .055, .09, "#3f7fa8", bush(22, .10, .15, "#6f9a4a", .06, .028)), (-4.40, .055, .09, "#d9a03a", bush(20, .09, .20, "#7fae58", .08, .020)), (-4.20, .062, .10, "#b5613a", geranium("#e8a0b0", 12))): s.add(pot(r, h, c, saucer=False), K_, (x, WK[2], Z0 + .06)); s.add(m.size(.86), K_, (x, WK[2] + h - .02, Z0 + .07))
s.add(platerack(.98), K_, (-3.34, 1.40, Z0)); s.add(roundel_("clock", .165).move(0, 0, .022) + turned([(.165, 0), (.185, .006), (.185, .022), (.165, .030)], 26, c="#c0483a", kind="plain", gloss=.6, cap=False).turn(90).move(0, 0, 0), K_, (-5.72, 1.96, Z0 + .005))
s.bone("khour", (-5.72, 1.96, Z0 + .035)); s.bone("kmin", (-5.72, 1.96, Z0 + .040)); hand = lambda l, w: cutout([(-w, -.02), (w, -.02), (w * .5, l * .7), (0, l), (-w * .5, l * .7)], .005, .001, c="#2a2026", kind="plain", gloss=.4)
s.add(hand(.080, .010), K_, (-5.72, 1.96, Z0 + .035), bone="khour"); s.add(hand(.125, .007), K_, (-5.72, 1.96, Z0 + .040), bone="kmin")
# on the counter
at = lambda x, z=0.: (x, .88, ZC + z)
s.add(box(.34, .022, .22, .008, c="#c79a62", base=True, gloss=.3), K_, at(-5.62, .02)); s.add(carved(lambda p: (p.add(S.limb((-.10, .05, 0), (.10, .05, 0), .056, .056), "a", .02), [p.cut(S.box((x, .115, 0), [.006, .02, .07], .003).turned(S.rot(0, 24), (x, .1, 0)), .008) for x in (-.07, -.01, .05)]), 420, 48, kind="plain", c="#c98b45").mottle(.10, 22), K_, (-5.62, .905, ZC + .02), yaw=8)
s.add(jar(.055, .16, "brass").color("#d9b25a"), K_, at(-5.80, -.14)); s.add(teapot(.085, "#3f86a8"), K_, at(-5.32, -.08), yaw=-30)
s.proto("jar", jar()); s.proto("jarc", jar(.05, .13, "cloth")); s.proto("crock", crock()); s.proto("tin", tin()); s.proto("book", book()); s.proto("wool", wool()); s.proto("mug", mug())
s.add(bowl(.125, .085, "#e6b93a"), K_, at(-3.86, .04)); [s.add(orb((.026, .034, .026), 9, 7, vary("#f0dcc0", .06), gloss=.35, at=(cos(a) * .045, .062 + .010 * (i % 2), sin(a) * .045)), K_, at(-3.86, .04)) for i, a in enumerate(np.arange(5) * 1.26)]
s.add(turned(soft([(.075, 0), (.105, .05), (.13, .12), (.125, .125), (.09, .05), (0, .03)], 11), 18, c="#efe6d2", gloss=.8, cap=False).flag(TWO), K_, at(-3.50, .03)); s.add(tube([(.02, .04, 0), (.16, .22, .02)], .009, 6, HONEY, "wood") + orb((.028, .012, .036), 8, 5, HONEY, "wood", at=(.015, .035, 0)), K_, at(-3.50, .03)); s.add(bag(.17, .24, .10, 14), K_, at(-3.14, -.06), yaw=-8); s.add(jug(.07, .19, "#efe6d2"), K_, at(-2.88, .02), yaw=200)
# a string of onions and one of garlic; the broom behind the door
for x, c, n in ((-5.44, "#c98a45", 7),): s.add(tube([(x, 2.12, Z0 + .03), (x, 1.40, Z0 + .04)], .006, 5, "#d8c08a", "rope") + join([orb((.042, .040, .042), 9, 7, vary(c, .1), gloss=.4, at=(x + .032 * (-1) ** k, 1.96 - .085 * k, Z0 + .055)) for k in range(n)]), K_)
s.add(broomstick(), K_, (-2.74, 0, Z0 + .10 + .62), yaw=88)
# the pantry, its door left open
PN = (AX - .27, -1.06); s.add(pantry(), K_, (PN[0], 0, PN[1]), yaw=-90); solid(*PN, hx=.19, hz=.44, y1=1.95)
for j, y in enumerate((.106, .486, .846, 1.186, 1.526)):
    for i in range(5):
        z = PN[1] - .32 + .16 * i; x = PN[0] + .01 + rnd(-.03, .03); k = (i + j * 2) % 5
        if j == 0: (P("crock", (x, y, z), rnd(0, 360), 1.35, None, K_) if i % 2 == 0 else None); continue
        P(["jar", "jarc", "tin", "jarc", "jar"][k], (x, y, z), -90 + rnd(-12, 12), rnd(.95, 1.12), pick(["#b8433a", "#d9a03a", "#7a4a9a", "#7fae58", "#e8d8b0", "#c9703a", "#8a5a30"]), K_)
s.add(basket(.17, .14, .15, "#b98a50"), K_, (PN[0], 1.99, PN[1] + .02), yaw=80)
# the table
TB = (-4.25, .06); s.add(table(1.18, .74, .62, top="#b67f4a"), K_, (TB[0], 0, TB[1])); solid(*TB, hx=.60, hz=.38, y1=.62)
xs, zs = np.linspace(-.42, .42, 9), np.linspace(-.42, .42, 9); d = lambda v: max(0, abs(v) - .37); s.add(laid([[(x * (1 if abs(x) < .4 else .97), .634 + .003 * sin(x * 9) - 2.6 * d(z) + .006 * sin(z * 5), np.sign(z) * min(abs(z), .374) + (.012 * sin(x * 22) if d(z) else 0)) for x in xs] for z in zs], "#4f86a8", GINGHAM), K_, (TB[0], 0, TB[1]))
# (what is on it goes away when we are going to eat)
s.add(bowl(.13, .075, "#efe6d2"), "laid", (TB[0], .638, TB[1] - .06)); [s.add(orb((.038, .040, .038), 11, 8, c, gloss=.65, at=(cos(a) * .058, .07, sin(a) * .058)) + tube([(cos(a) * .058, .105, sin(a) * .058), (cos(a) * .062, .125, sin(a) * .058)], .003, 4, "#5a3f2a"), "laid", (TB[0], .638, TB[1] - .06)) for a, c in ((.3, "#c8322c"), (1.6, "#8fb84a"), (2.8, "#c8322c"), (4.0, "#d8a52c"), (5.2, "#c8322c"))]
for x, z, c in ((-.42, .14, "#c0483a"), (.42, .10, "#e0b04c")): P("mug", (TB[0] + x, .626, TB[1] + z), rnd(0, 360), 1, c, "laid")
s.add(plate(.10), "laid", (TB[0] + .30, .638, TB[1] + .20)); s.add(muffin("#e88aa8"), "laid", (TB[0] + .29, .651, TB[1] + .20)); s.add(candle(.13, .016), "laid", (TB[0] - .24, .638, TB[1] - .12)); s.add(turned([(.036, 0), (.038, .008), (.016, .012), (.018, .03)], 12, c=BRASS, kind="metal"), "laid", (TB[0] - .24, .638, TB[1] - .12))
CH = [(TB[0], TB[1] - .66, 0, "#c0483a", "seatM"), (TB[0] - .90, TB[1] + .02, 90, "#3f86a8", "seatC"), (TB[0] + .90, TB[1] + .02, -90, "#e0a83a", "seatF")]
for x, z, yaw, c, name in CH: s.add(chair(c), K_, (x, 0, z), yaw=yaw); solid(x, z, .19, y1=.43); s.spot(name, x, .46, z, yaw)
s.bone("lampK", (TB[0], H, TB[1])); s.add(pendant("#c0483a", .25, .56, 0), K_, (TB[0], 1.86, TB[1]), bone="lampK"); s.lamp("kitchen", (TB[0], 1.86, TB[1]), 1.5, .05)
for k, (x, z, a) in enumerate(((-6.46, .02, 88), (-6.44, .12, 95), (-6.47, .21, 84), (-6.45, .07, 92), (-6.45, .17, 90))): s.add(log(.40, .046), K_, (x, .05 + (.085 if k > 2 else 0), z), yaw=a)
solid(-6.46, .11, hx=.2, hz=.18, y1=.2)
s.spot("cook", CK[0] + .86, 0, CK[1] + .12, -90); s.spot("fridge", FR[0] + .62, 0, FR[1] + .98, 200); s.spot("fridgeIn", FR[0] + .02, .13, FR[1] + .02, 0); s.spot("griddle", CK[0], .93, CK[1] + .22); s.spot("table", *(TB[0], .63, TB[1]))

# --- Living room --------------------------------------------------------------------------------------------------
SF = (.36, -.46); s.add(sofa(), L_, (SF[0], 0, SF[1])); solid(SF[0], SF[1] + .04, hx=.98, hz=.38, y1=.42); solid(SF[0], SF[1] - .32, hx=.98, hz=.11, y1=.88)
for k, x in enumerate((-.535, 0, .535)): s.bone(f"pad{k}", (SF[0] + x, .28, SF[1] + .06)); s.add(seatpad(.535, .62, .16), L_, (SF[0] + x, .28, SF[1] + .06), bone=f"pad{k}")
for sg in (-1, 1): solid(SF[0] + sg * .89, SF[1] + .04, hx=.10, hz=.38, y1=.62)
s.add(cushion(.38, .14, .38, "#d9a03a", DOTS, seg=7, piping="#efe6d2").turn(68, 0, 8), L_, (SF[0] - .62, .62, SF[1] - .10), yaw=16); s.add(cushion(.34, .13, .34, "#c0483a", FLOWERS, seg=7, piping="#efe6d2").turn(66, 0, -10), L_, (SF[0] + .66, .60, SF[1] - .11), yaw=-14)
s.add(laid([[(SF[0] + .42 + u * .50, y + .010 * sin(u * 9 + v), SF[1] + z) for u in np.linspace(-.5, .5, 9)] for v, (y, z) in enumerate(((.55, -.44), (.78, -.46), (.95, -.44), (.99, -.36), (.93, -.24), (.76, -.18), (.58, -.14)))], "#ffffff", PATCH), L_)
s.add(flatrug(2.7, 1.62, 18), "carpet", (SF[0], 0, .86)); LT = (SF[0], .74); s.add(lowtable(), L_, (LT[0], 0, LT[1])); solid(*LT, hx=.44, hz=.27, y1=.34)
s.add(teapot(.075, "#c9566a"), L_, (LT[0] - .10, .342, LT[1] - .04), yaw=30); P("mug", (LT[0] + .14, .342, LT[1] + .06), 40, .9, "#3f86a8", L_); s.add(plate(.085), L_, (LT[0] + .27, .342, LT[1] - .08)); [s.add(turned([(.024, 0), (.026, .006), (.02, .011), (0, .012)], 10, c=vary("#b8793a", .08)), L_, (LT[0] + .27 + cos(a) * .035, .366, LT[1] - .08 + sin(a) * .035), yaw=0) for a in (0, 1.7, 3.3, 4.8)]
for x, z, c, pt, r in ((-.88, 1.06, "#c0483a", GINGHAM, .23), (1.62, 1.12, "#4f86a8", FLOWERS, .23)): s.add(footstool(c, pt, r), L_, (x, 0, z)); solid(x, z, r, y1=.29)
HE = (2.84, -1.93); s.add(hearth(), L_, (HE[0], 0, HE[1]), yaw=-38); solid(HE[0], HE[1], hx=.72, hz=.22, yaw=-38, y1=1.2); solid(HE[0] + .25, HE[1] - .32, hx=.62, hz=.30, yaw=-38, y1=2.4); a = radians(-38); hp = lambda x, y, z: (HE[0] + x * cos(a) + z * sin(a), y, HE[1] - x * sin(a) + z * cos(a))
s.lamp("fire", hp(0, .30, .10), .75, .12); s.spot("fire", *hp(0, 0, .92), 180 - 38); s.spot("flame", *hp(0, .28, .02)); s.meta["fire"] = [round(float(v), 3) for v in hp(0, .32, .08)]
s.add(box(1.30, H - 1.20, .30, .03, (5, 5, 1), c="#efe4cc", kind="plaster", base=True).turn(0, -38), L_, hp(0, 1.20, -.06)); s.add(framed("moonpic", .34, None, "#dcb04a", .035).turn(0, -38), L_, hp(0, 1.50, .10))
for x, m in ((-.52, candle(.15, .018)), (.50, candle(.11, .018)), (.40, candle(.17, .018))): s.add(m, L_, hp(x, 1.235, .08)); s.add(turned([(.035, 0), (.035, .010), (0, .012)], 10, c=BRASS, kind="metal"), L_, hp(x, 1.233, .08))
s.add(boat("#3f7fa8").size(.72), L_, hp(-.28, 1.236, .06), yaw=-46); s.add(globe().size(.72), L_, hp(.18, 1.236, .06), yaw=20)
s.add(basket(.17, .16, .14, "#a87a45"), L_, hp(.98, 0, .34)); [s.add(log(.30, .040).turn(0, 0, 60 + 14 * k), L_, hp(.98 + .06 * (k - 1), .16, .34 + .03 * (k % 2)), yaw=k * 50) for k in range(3)]; q = hp(.98, 0, .34); solid(q[0], q[2], .17, y1=.4)
s.add(frame(*WL, 2, 3), L_, (0, 0, Z0)); sky(*WL, Z0 + .03); curtains(WL[0], WL[1], WL[2] - .30, WL[3], Z0 + .05, "#c98a2c", FLOWERS, L_, .32)
s.add(pot(.12, .20, "#3f7a74"), L_, (1.44, 0, Z0 + .30)); s.add(fern(16, .42, "#4f8f3c", 1.0), L_, (1.44, .20, Z0 + .30)); solid(1.44, Z0 + .30, .13, y1=.4)
s.add(reglow(shaded(1.52, .23, "#e8b85a"), 2, 18), L_, (1.66, 0, SF[1] - .30)); solid(1.66, SF[1] - .30, .12, y1=1.5); s.lamp("living", (1.66, 1.46, SF[1] - .30), 1.0, .06); s.add(reglow(lantern(BRASS, .30, .085, 2), 2), L_, (-1.55, 2.06, 1.05)); s.add(tube([(-1.55, 2.38, 1.05), (-1.55, H, 1.05)], .006, 4, BRASS, "metal"), L_); s.lamp("living", (-1.55, 2.18, 1.05), .8, .05)
RK = (2.36, -.16); s.bone("rocker", (RK[0], .0, RK[1])); s.add(rocker(), L_, (*RK[:1], 0, RK[1]), yaw=-34, bone="rocker", ghost=True); solid(*RK, .24, y1=.40); s.spot("rocker", RK[0], .45, RK[1], -34)
s.add(basket(.15, .13, .13, "#c99a5a"), L_, (2.86, 0, .10)); [P("wool", (2.86 + x, .10, .10 + z), rnd(0, 360), 1.05, c, L_) for x, z, c in ((-.06, .02, "#c0483a"), (.06, -.03, "#3f86a8"), (0, .07, "#e0b04c"))]; s.add(tube([(2.86, .13, .05), (2.98, .36, .12)], .005, 5, HONEY, "wood") + tube([(2.90, .13, .14), (2.76, .37, .06)], .005, 5, HONEY, "wood"), L_); solid(2.86, .10, .15, y1=.3)
BC = (AX + .06 + .18, -.55); q, ys, hh = bookcase(1.12, 1.72, .30); s.add(q, L_, (BC[0], 0, BC[1]), yaw=90); solid(*BC, hx=.17, hz=.57, y1=1.78)
for j, y in enumerate(ys):
    z = BC[1] - .50
    while z < BC[1] + .47:
        if rnd() < .10 and z < BC[1] + .30: z += rnd(.10, .16); continue
        k, h = rnd(.85, 1.30), rnd(1.15, 1.62); w = .034 * k; P("book", (BC[0] + .02, y, z + w / 2), 90, (k, min(h, hh / .20 * .92), 1.25), pick(BOOKS), L_, turn=(0, 90, 0)); z += w + .003
s.add(duck().size(1.4), L_, (BC[0] + .04, 1.77, BC[1] + .30), yaw=70); s.add(jug(.075, .20, "#3f7fa8"), L_, (BC[0], 1.77, BC[1] - .28), yaw=120); s.add(bouquet("#7d8a4a", .24, 9, "#d8708a"), L_, (BC[0], 1.93, BC[1] - .28))
GR = (BX - .36, -.40); s.add(box(.52, .52, .52, .014, (2, 2, 2), c="#5f8f6a", kind="paint", par=.8, gloss=.3, base=True) + cutout(heart(.07), .012, .003, c="#efe3c8", kind="paint", par=.4).turn(0, 0).move(0, .27, .265), L_, (GR[0], 0, GR[1]), yaw=-58); GP = curve([(-.17, .24, -.19), (-.17, .46, -.24), (-.10, .66, -.20), (.02, .80, -.02), (.13, .90, .20)], .06); s.add((gramophone() + turned([(.096, 0), (.05, -.012), (0, -.016)], 16, c="#3a2414", kind="metal", cap=False).flag(TWO).aim(GP[-1] - GP[-2]).move(*GP[-1])).size(.88), L_, (GR[0], .52, GR[1]), yaw=-58); solid(*GR, .33, y1=.75); s.bone("record", (GR[0], .72, GR[1])); s.spot("gramophone", GR[0] - .62, 0, GR[1] + .52, 130); s.spot("horn", GR[0] - .25, 1.32, GR[1] + .28)
def hang(m, x, y, chunk, tilt=0, z=Z0 + .006): s.add(m.turn(0, 0, tilt) if tilt else m, chunk, (x, y, z))
for n_, w, c, x, y, t in (("rose", .22, "#dcb04a", -2.20, 1.42, 1), ("i17", .17, "#c0483a", -1.78, 1.86, -3), ("tulip", .22, "#dcb04a", -1.38, 1.62, 1), ("i20", .16, "#3f86a8", -1.02, 2.12, 2), ("map", .34, "#8a4f2c", -.52, 2.20, -1)): hang(framed(n_, w, None, c, .024), x, y, L_, t)
s.spot("sofa", SF[0], .46, SF[1] + .08, 0); s.spot("sofaL", SF[0] - .535, .46, SF[1] + .08, 0); s.spot("sofaR", SF[0] + .535, .46, SF[1] + .08, 0); s.spot("carpet", SF[0], 0, 1.34, 180)

# --- Bathroom ---------------------------------------------------------------------------------------------------
TU = (5.08, -.14); s.add(bathtub(), B_, (TU[0], 0, TU[1])); solid(TU[0], TU[1], hx=.83, hz=.39, y1=.60); s.spot("bath", TU[0], .47, TU[1], 0); s.spot("bathside", TU[0] - .1, 0, TU[1] + .82, 180); s.spot("tap", TU[0] - .73, .74, TU[1])
s.add(flatrug(1.0, .62, 20, y=.020, kind="knit", c="#e8a0b0"), B_, (TU[0] - .06, 0, TU[1] + .80))
BA = (4.32, Z0 + .25); s.add(basin(), B_, (BA[0], 0, BA[1])); solid(*BA, hx=.28, hz=.22, y1=.80); s.spot("basin", BA[0], 0, BA[1] + .56, 180); a = np.linspace(0, 2 * pi, 37)[:-1]; mw, mh = .30, .40; my = 1.46
s.add(cutout([(cos(t) * mw, sin(t) * mh) for t in a], .010, .002, c="#dfe8ea", kind="metal", gloss=1, par=1), "mirror", (BA[0], my, Z0 + .020)); s.add(tube([(BA[0] + cos(t) * (mw + .012), my + sin(t) * (mh + .012), Z0 + .024) for t in a], .024, 8, "#e0b04c", "paint", .4, closed=True) + cutout(heart(.05), .022, .006, c="#c0483a", kind="paint", gloss=.4).move(BA[0], my + mh + .045, Z0 + .03), B_); s.meta["mirror"] = [BA[0], my, Z0 + .027, mw, mh]
s.add(box(.66, .026, .14, .008, (3, 1, 1), c="#efe6d2", kind="plain", gloss=.8, at=(BA[0], .955, Z0 + .07)), B_); P("mug", (BA[0] - .20, .968, Z0 + .07), 30, .85, "#e6b93a", B_); s.add(join([box(.010, .15, .008, .002, c=c, kind="plain", gloss=.5, at=(0, .0, 0), base=True).turn(8 * i - 8, 0, 14 * i - 12).move(-.012 + .012 * i, .02, 0) + box(.014, .030, .016, .003, c="#f4f0e6", kind="cloth", at=(0, .15, .006), base=True).turn(8 * i - 8, 0, 14 * i - 12).move(-.012 + .012 * i, .02, 0) for i, c in enumerate(("#c0483a", "#3f86a8", "#5f9a5a"))]), B_, (BA[0] - .20, .968, Z0 + .07)); s.add(tube([(0, .015, 0), (.13, .015, .01)], [.018, .008], 8, "#efe6d2", gloss=.5, flat=(1, .55)) + turned([(.010, 0), (.010, .018)], 8, c="#c0483a").turn(0, 0, 90).move(-.004, .015, 0), B_, (BA[0] + .08, .97, Z0 + .07), yaw=-14)
s.add(stool(.17, "#5f9a5a", .19), B_, (BA[0], 0, BA[1] + .50)); solid(BA[0], BA[1] + .50, .15, y1=.17)
TO = (6.20, Z0 + .41); body, lid, chain = toilet(); s.add(body, B_, (TO[0], 0, TO[1])); s.bone("lid", (TO[0], .415, TO[1] - .17)); s.add(lid, B_, (TO[0], 0, TO[1]), bone="lid", ghost=True); s.bone("chain", (TO[0] + .20, 1.82, TO[1] - .10)); s.add(chain, B_, (TO[0], 0, TO[1]), bone="chain"); solid(TO[0], TO[1] + .02, hx=.20, hz=.27, y1=.43); solid(TO[0], TO[1] - .28, hx=.29, hz=.12, y1=2.2)
s.spot("toilet", TO[0], .33, TO[1] + .05, 0); s.spot("chain", TO[0] - .02, 0, TO[1] + .74, 180); s.spot("pull", TO[0] + .20, 1.22, TO[1] - .10); s.add(rollholder(), B_, (X1 - .005, .72, TO[1] + .10), yaw=-90)
s.add(towelrack(), B_, (WB[0], 0, Z0 + .26)); solid(WB[0], Z0 + .26, hx=.33, hz=.15, y1=.76); s.add(bullseye(*WB), B_, (0, 0, Z0)); sky(WB[0] - WB[2] * .88, WB[0] + WB[2] * .88, WB[1] - WB[2] * .88, WB[1] + WB[2] * .88, Z0 + .03)
s.add(laundry(.22, .44), B_, (BX + .34, 0, -.52)); solid(BX + .34, -.52, .23, y1=.46)
s.add(box(.90, .09, .024, .008, (4, 1, 1), c="#efe6d2", kind="paint", par=.7, gloss=.3).turn(0, -90).move(X1 - .014, 1.42, .30) + join([tube([(X1 - .02, 1.42, z), (X1 - .08, 1.41, z), (X1 - .10, 1.45, z)], .010, 6, BRASS, "metal") + orb(.016, 7, 5, BRASS, "metal", at=(X1 - .102, 1.457, z)) for z in (0, .30, .60)]), B_)
for z, c, h in ((0, "#5aa0b4", .82), (.60, "#d9708a", .56)): s.add(coat(c, h), B_, (X1 - .10, 1.42 - 1.0 * h, z), yaw=-90 + rnd(-6, 6))
s.add(sheet([[(X1 - .10 - .03 * (k % 2), 1.44 - v, .30 + (w - .5) * .26 * (.4 + .6 * min(1, v / .4))) for k, w in enumerate(np.linspace(0, 1, 7))] for v in np.linspace(0, .62, 6)], c="#e6b93a", kind="cloth", par=STRIPE), B_)
s.add(pot(.13, .22, "#3f7fa8"), B_, (6.42, 0, 1.22)); s.add(fern(16, .46, "#4f8f3c", 1.1), B_, (6.42, .22, 1.22)); solid(6.42, 1.22, .15, y1=.45)
s.add(reglow(turned(soft([(.05, -.19), (.13, -.15), (.18, -.02), (.15, .10), (.06, .15)], 12), 22, c="#ffffff", kind="lamp").flag(GHOST | NOCAST), 6) + turned([(.06, .145), (.07, .17), (.03, .20), (.012, .22)], 12, c=BRASS, kind="metal") + tube([(0, .20, 0), (0, H - 2.02, 0)], .006, 5, BRASS, "metal"), B_, (TU[0], 2.02, TU[1] + .30)); s.lamp("bath", (TU[0], 2.0, TU[1] + .30), 1.3, .16)

# --- Where Mormor sleeps ------------------------------------------------------------------------------------------
BM = (-5.56, -.74); body, pil = brassbed(); s.add(body, M_, (BM[0], F, BM[1])); s.add(pil, M_, (BM[0], F, BM[1])); s.bone("quiltM", (BM[0] - .42 + .67, F + .45, BM[1])); s.add(quilt(1.36, 1.30, .45, .26, "#ffffff", PATCH, .17), M_, (BM[0] - .42, F, BM[1]), bone="quiltM", ghost=True); solid(BM[0], BM[1], hx=1.0, hz=.58, y1=.45, up=True); solid(BM[0] - 1.0, BM[1], hx=.05, hz=.58, y1=1.1, up=True); solid(BM[0] + 1.0, BM[1], hx=.05, hz=.58, y1=.8, up=True)
s.spot("bedM", BM[0] - .62, F + .47, BM[1], 90); s.spot("besideM", BM[0] - .10, F, BM[1] + .96, 180)
NT = (-6.52, .16); s.add(nightstand(), M_, (NT[0], F, NT[1])); solid(*NT, hx=.22, hz=.19, y1=.5, up=True); s.add(tablelamp(), M_, (NT[0] - .06, F + .50, NT[1] - .06)); s.lamp("mormor", (NT[0] - .06, F + .80, NT[1] - .06), .55, .05); TT = (NT[0] + .12, F + .505, NT[1] + .06); s.add(tumbler(), M_, TT); lo, hi = teeth(); s.bone("teeth", (TT[0], TT[1] + .040, TT[2] - .02)); s.add(lo, M_, (TT[0], TT[1] + .026, TT[2])); s.add(hi, M_, (TT[0], TT[1] + .046, TT[2]), bone="teeth"); s.spot("teeth", TT[0], TT[1] + .04, TT[2])
s.add(flatrug(1.7, .86, 19, y=.018, kind="knit"), M_, (BM[0] + .15, F, .52)); [s.add(slipper_(), M_, (-5.98 + .13 * k, F + .02, .30), yaw=8 - 14 * k) for k in range(2)]
VA = (-3.34, Z0 + .30); s.add(vanity(), M_, (VA[0], F, VA[1])); solid(*VA, hx=.47, hz=.22, y1=.62, up=True); s.add(stool(.40, "#d9a0a8", .17), M_, (VA[0], F, VA[1] + .52)); solid(VA[0], VA[1] + .52, .16, y1=.40, up=True); s.add(bottle(.030, .13).color("#b48ac0"), M_, (VA[0] - .30, F + .622, VA[1] + .04)); s.add(bottle(.024, .10).color("#8fc0a8"), M_, (VA[0] - .22, F + .622, VA[1] + .10)); s.add(turned(soft([(.0, 0), (.05, .004), (.055, .02), (.05, .035), (0, .04)], 8), 14, c="#efe6d2", gloss=.7), M_, (VA[0] + .28, F + .622, VA[1] + .06)); s.add(broom("#8a5730", .16), M_, (VA[0] + .10, F + .63, VA[1] + .13), yaw=70); s.add(framed("i4", .10, None, "#dcb04a", .014).turn(-14), M_, (VA[0] + .30, F + .625, VA[1] - .06), yaw=-16)
TR = (-4.14, -.74); body, lid = trunk_(); s.add(body, M_, (TR[0], F, TR[1]), yaw=90); s.bone("trunk", (TR[0] - .22, F + .40, TR[1])); s.add(lid, M_, (TR[0], F, TR[1]), yaw=90, bone="trunk", ghost=True); solid(*TR, hx=.24, hz=.38, y1=.50, up=True); s.spot("trunk", TR[0] + .52, F, TR[1] + .30, -110); s.spot("trunkIn", TR[0], F + .42, TR[1])
s.add(laid([[(TR[0] - .16 + u * .32, F + .385 + .035 * sin(u * 7 + v * 3) * (1 - abs(2 * v - 1)) + .02, TR[1] - .30 + v * .60) for u in np.linspace(0, 1, 7)] for v in np.linspace(0, 1, 9)], "#8a2f3a", PLAIN), M_); s.add(turned([(.055, 0), (.060, .008), (.050, .014), (0, .012)], 20, c="#e0b04c", kind="metal") + cutout(star(.036), .010, .003, c="#c0483a", kind="plain", gloss=.7).turn(-90).move(0, .018, 0), M_, (TR[0] + .02, F + .445, TR[1] + .04))
rod(WM[0] - .10, WM[1] + .10, F + WM[3] + .06, Z0 + .07, M_, "#dcb04a", .010)
for sg, x in ((-1, WM[0] + .03), (1, WM[1] - .03)): s.add(drape(.30, 1.04, 5, .022, "#f6efe0", DOTS, .9, ny=6, gather=.30, sway=sg * .02).flag(GHOST), M_, (x, F + WM[2] - .06, Z0 + .07))
s.add(pot(.055, .09, "#3f7fa8", saucer=False), M_, (WM[0] + .14, F + KNEE + .022, Z0 + .13)); s.add(geranium("#e8a0b0", 11).size(.8), M_, (WM[0] + .14, F + KNEE + .10, Z0 + .13)); s.add(plush("cat", "#8f8a94").size(.8), M_, (WM[1] - .08, F + KNEE + .022, Z0 + .14), yaw=-20)
def onslope(m, x, y, chunk, z=0): s.add(m.turn(45), chunk, (x, F + y + z * .70, Z0 + (y - KNEE) + .012 + z * .70))
for n_, w, c, x, y in (("rose", .26, "#dcb04a", -3.62, 1.42), ("tulip", .26, "#dcb04a", -3.16, 1.42), ("i9", .17, "#c9667a", -2.76, 1.52)): onslope(framed(n_, w, None, c, .024), x, y, M_)
s.bone("lampM", (-3.30, F + 3.30, -.45)); s.add(reglow(pendant("#d9808e", .22, .80), 7, 23), M_, (-3.30, F + 2.20, -.45), bone="lampM"); s.lamp("mormor", (-3.30, F + 2.20, -.45), .85, .05)

# --- The landing --------------------------------------------------------------------------------------------------
CLK = (-1.88, -1.52); body, pend, hh_, mm_ = tallclock(); s.add(body, N_, (CLK[0], F, CLK[1]), yaw=16); solid(*CLK, hx=.24, hz=.15, yaw=16, y1=1.9, up=True)
cp = lambda x, y, z: (CLK[0] + x * cos(radians(16)) + z * sin(radians(16)), F + y, CLK[1] - x * sin(radians(16)) + z * cos(radians(16)))
for n_, m, p in (("pendulum", pend, cp(0, 1.20, .02)), ("hour", hh_, cp(0, 1.515, .130)), ("minute", mm_, cp(0, 1.515, .130))): s.bone(n_, p); s.add(m, N_, p, yaw=16, bone=n_)
q, ys, hh = bookcase(.86, .62, .28, "#5f8f6a", 2); LB = (-1.24, Z0 + .20); s.add(q, N_, (LB[0], F, LB[1])); solid(*LB, hx=.43, hz=.15, y1=.66, up=True)
for y in ys:
    x = LB[0] - .37
    while x < LB[0] + .34: k, h = rnd(.85, 1.3), rnd(1.0, 1.35); w = .034 * k; P("book", (x + w / 2, F + y, LB[1] + .02), 0, (k, min(h, hh / .20 * .9), 1.2), pick(BOOKS), N_); x += w + .003 + (rnd(.06, .1) if rnd() < .12 else 0)
s.add(globe(), N_, (LB[0] - .22, F + .665, LB[1]), yaw=40); s.add(plush("rabbit", "#d8c3a4"), N_, (LB[0] + .12, F + .665, LB[1] + .02), yaw=12)
s.add(ragrug(3.0, .74, ["#a8433a", "#3f7fa8", "#d59a2c", "#5f8f4a", "#8a5a9a", "#c9667a", "#2f7a74"]).turn(0, 90), N_, (-.22, F, .42)); s.add(reglow(lantern(BRASS, .36, .10, 8), 8), N_, (-.20, F + 2.36, -.1)); s.add(tube([(-.20, F + 2.74, -.1), (-.20, TOP, -.1)], .006, 4, BRASS, "metal"), N_); s.lamp("landing", (-.20, F + 2.50, -.1), 1.1, .06)
s.add(pot(.13, .22, "#c0483a"), N_, (1.54, F, -1.98)); s.add(sunflower(1.05, .17), N_, (1.54, F + .20, -1.98), yaw=-20); solid(1.54, -1.98, .15, y1=.5, up=True)
for n_, w, c, x, y in (("i21", .18, "#e0a83a", -1.92, 1.56), ("i23", .18, "#3f86a8", -1.50, 1.62), ("i19", .18, "#c0483a", 1.42, 1.60)): onslope(framed(n_, w, None, c, .022), x, y, N_)
s.add(drape(1.40, .16, 12, .02, "#e6b93a", GINGHAM, .6, ny=2, flare=0).flag(GHOST), N_, ((WN[0] + WN[1]) / 2, F + WN[3] - .02, Z0 + .05))

# --- My own room --------------------------------------------------------------------------------------------------
BD, BH = (5.74, -.24), 1.18; wood_, lv, bl = treebed(1.90, .92, BH); s.add(wood_, O_, (BD[0], F, BD[1])); s.add(lv, "leaves", (BD[0], F, BD[1]))
solid(BD[0], BD[1], hx=.94, hz=.45, y0=1.12, y1=BH + .14, up=True); [solid(BD[0] + sx * .94, BD[1] + sz * .45, .085, y1=BH + (1.2 if sz < 0 else .5), up=True) for sx in (-1, 1) for sz in (-1, 1)]; solid(BD[0] + .28, BD[1] + .46, hx=.66, hz=.03, y0=BH, y1=BH + .42, up=True); solid(BD[0], BD[1] - .46, hx=.94, hz=.03, y0=BH, y1=BH + .42, up=True); solid(BD[0] + .95, BD[1], hx=.03, hz=.46, y0=BH, y1=BH + .5, up=True)
LX_ = BD[0] - .56; s.add(ladder_(BH), O_, (LX_, F, BD[1] + .49)); solid(LX_, BD[1] + .68, hx=.18, hz=.10, y1=.9, up=True)
sl, mid = slide((BD[0] - .93, BH + .10, BD[1]), (BD[0] - 2.86, .055, BD[1]), .50, "#d9534a"); s.add(sl, O_, (0, F, 0)); s.meta["slide"] = [[round(float(v), 3) for v in (p[0], p[1] + F, p[2])] for p in mid]; q = mid[6]; s.add(join([beam((q[0], F, q[2] + sg * .20), (q[0], F + q[1] - .02, q[2] + sg * .20), .05, .05, .012, 3, c="#c08d55", gloss=.35) for sg in (-1, 1)]), O_); solid((BD[0] - .93 + BD[0] - 2.3) / 2, BD[1], hx=.70, hz=.27, y1=.95, up=True)
s.add(cushion(.40, .14, .62, "#f2ebda", kind="cloth", seg=8, piping="#3f86a8").turn(0, 0, 16), O_, (BD[0] + .66, F + BH + .13, BD[1])); s.bone("quiltK", (BD[0] - .20, F + BH + .125, BD[1])); s.add(quilt(1.30, .90, 0, .07, "#3f7fb8", PATCH, .15, 15, 13).move(-.70, 0, 0), O_, (BD[0] - .20, F + BH + .125, BD[1]), bone="quiltK", ghost=True)
s.spot("bed", BD[0] + .40, F + BH + .16, BD[1], -90); s.spot("ladder", LX_, F, BD[1] + 1.05, 180); s.spot("ladderTop", LX_ + .04, F + BH + .14, BD[1] + .06, 180); s.spot("slideTop", BD[0] - .86, F + BH + .14, BD[1], -90); s.spot("slideEnd", BD[0] - 3.10, F, BD[1] + .02, -90)
BL = [(BD[0] + p[0], F + p[1], BD[1] + p[2]) for p in bl]; lights([(BD[0] - 1.0, F + 1.9, BD[1] - .30), (BD[0] - .55, F + 2.16, BD[1] + .10), (BD[0] - .1, F + 2.02, BD[1] + .20), (BD[0] + .4, F + 2.22, BD[1] + .16), (BD[0] + .9, F + 2.04, BD[1] + .06)], O_, every=.20)
# the den under the bed
s.add(pouf(.46, .14, "#6a4aa0", DOTS, 22).size(1.25, 1, .72), O_, (BD[0] + .28, F, BD[1] - .02)); s.add(cushion(.36, .12, .34, "#e0b04c", DOTS, seg=7).turn(64, 0, 5), O_, (BD[0] + .62, F + .26, BD[1] - .24), yaw=-20); s.add(cushion(.32, .11, .32, "#5f9a5a", FLOWERS, seg=7).turn(66, 0, -6), O_, (BD[0] + .16, F + .25, BD[1] - .28), yaw=10); lights([(BD[0] - .85, F + 1.08, BD[1] + .40), (BD[0] - .3, F + .98, BD[1] + .42), (BD[0] + .25, F + 1.08, BD[1] + .40), (BD[0] + .85, F + 1.0, BD[1] + .40)], O_, every=.18); s.add(drape(.36, 1.02, 4, .03, "#3f86a8", DOTS, .4, ny=7, gather=.3, sway=.05).flag(GHOST), O_, (BD[0] + .74, F + .06, BD[1] + .40)); s.lamp("mine", (BD[0] + .1, F + .85, BD[1] - .05), .16, .05); s.spot("den", BD[0] + .30, F, BD[1] + .02, 0)
# at the window: a desk, a telescope, and on the sill one thing from every friend
DK = (2.74, Z0 + .29); s.add(desk(1.04), O_, (DK[0], F, DK[1])); solid(*DK, hx=.53, hz=.26, y1=.56, up=True); s.add(stool(.34, "#c0483a", .16), O_, (DK[0] - .06, F, DK[1] + .50)); solid(DK[0] - .06, DK[1] + .50, .15, y1=.34, up=True); s.add(crayons(), O_, (DK[0] - .34, F + .56, DK[1] + .02)); s.add(art("sol", .20).turn(-90), O_, (DK[0] - .04, F + .564, DK[1] + .20), yaw=8); SLP = (DK[0] + .34, F + .56, DK[1] - .02); s.bone("starlamp", SLP); s.add(starlamp(), O_, SLP, bone="starlamp"); s.lamp("star", (SLP[0], SLP[1] + .20, SLP[2] + .05), .42, .08); s.spot("starlamp", SLP[0] + .02, F, DK[1] + .70, 180); s.spot("star", SLP[0], SLP[1] + .20, SLP[2])
GT = []
for k, m in enumerate(souvenirs()): x = DO[0] + .20 + k * (DO[1] - DO[0] - .40) / 6; s.bone(f"gift{k}", (x, F + KNEE + .024, Z0 + .15)); s.add(m, O_, (x, F + KNEE + .024, Z0 + .15), yaw=(3 - k) * 3, bone=f"gift{k}", ghost=True); GT.append([round(float(v), 3) for v in (x, F + KNEE + .024, Z0 + .15)])
s.meta["gifts"] = GT; TL = (4.02, -1.42); s.add(telescope(), O_, (TL[0], F, TL[1]), yaw=42); solid(*TL, .20, y1=.9, up=True); s.spot("telescope", TL[0] - .20, F, TL[1] + .62, 160)
onslope(box(.86, .62, .024, .006, (3, 2, 1), c="#c49a62", kind="wood", par=.6) + join([box(.92 if h else .045, .045 if h else .68, .034, .008, (2, 1, 1), c="#c08544", gloss=.4, at=(x, y, .004)) for x, y, h in ((0, .325, 1), (0, -.325, 1), (-.445, 0, 0), (.445, 0, 0))]), 4.26, 1.72, O_); s.spot("board", 4.02, F, -.98, 180); s.meta["board"] = [4.26, F + 1.72, Z0 + (1.72 - KNEE) + .03, .80, .56]
s.add(starrug(.88), O_, (3.10, F, .98), yaw=12); s.bone("planets", (3.96, TOP - .10, -.06)); s.add(planets(), O_, (3.96, TOP - .10, -.06), bone="planets")
for x, z, i, c, a in ((2.52, .86, 3, "#c0483a", 14), (2.61, .90, 4, "#3f86a8", -20), (2.56, .87, 9, "#e0b04c", 8)): s.add(block(.085, c, i), O_, (x, F + (.085 if i == 9 else 0) + .012, z), yaw=a)
s.add(train().size(1.5), O_, (3.42, F + .012, 1.28), yaw=64); s.add(ball(.12), O_, (4.10, F, 1.30)); s.add(plush("bear", "#b98050").size(1.35), O_, (2.18, F, .52), yaw=48)
CS = (6.42, 1.14); body, lid = chest(); s.add(body, O_, (CS[0], F, CS[1]), yaw=-90); solid(*CS, hx=.25, hz=.44, y1=.42, up=True); [s.add(m, O_, (CS[0] + x, F + .24, CS[1] + z), yaw=y) for m, x, z, y in ((kite("#e0a52e"), .02, -.20, 60), (plush("elephant", "#8fa4c0").size(1.3), .0, .12, -70), (ball(.10, "#5f9a5a"), .02, .32, 0), (top().size(1.4), -.04, -.02, 0))]
s.bone("lampO", (4.60, F + 3.10, .20)); s.add(reglow(orb((.24, .26, .24), 20, 12, "#efe0c0", "lamp"), 10).paint(lambda v: ((np.floor(np.arctan2(v[:, 0], v[:, 2]) * 4 / pi + .001) % 2) == 0) * 1., "#e08a4a").flag(GHOST | NOCAST).move(0, 0, 0) + join([tube([(sin(a) * .20, -.14, cos(a) * .20), (sin(a) * .06, -.36, cos(a) * .06)], .003, 3, "#d8c08a", "rope") for a in np.arange(4) * pi / 2 + .4]) + turned([(.05, -.45), (.068, -.36), (.060, -.36), (.045, -.43)], 12, c="#a87a45", kind="wicker") + tube([(0, .25, 0), (0, .62, 0)], .004, 4, "#d8c08a", "rope"), O_, (4.60, F + 2.52, .20), bone="lampO"); s.lamp("mine", (4.60, F + 2.40, .20), 1.2, .14)

# --- Where people are, light, and what holds it in ---------------------------------------------------------------------
s.spot("arrive", S1 + .24, 0, SM + .36, 60); s.spot("from", S1 - 5.2 * RUN, -5.0 * RISE, SM, 90); s.spot("upFoot", S0 - .30, 0, SB + .30, 90); s.spot("upTop", S1 + .22, F, SM, 90); s.spot("landing", .2, F, .55, 0); s.spot("center", .4, 0, 1.45, 0)
s.spot("mormorKitchen", TB[0], .46, TB[1] - .66, 0); s.meta["stairs"] = dict(n=N, x=S0, run=RUN, rise=round(RISE, 5), z0=round(SA, 3), z1=SB, post=round(PX, 3), top=round(S1, 3), low=[[round(v, 3) for v in q] for q in SHAPES], well=list(WELL)); s.meta.update(up=F, ceiling=H, ax=AX, bx=BX, cx=CX, dx=DX, zp=ZP, x0=X0, x1=X1, z0=Z0, z1=Z1, ridge=TOP, windows=dict(kitchen=WK, living=WL, bath=[WB[0], WB[1], WB[2]], mormor=[WM[0], WM[1], WM[2] + F, WM[3] + F], landing=[WN[0], WN[1], WN[2] + F, WN[3] + F], mine=[WO[0], WO[1] + F, WO[2]]), fairy=[[round(float(v), 3) for v in q] for q in FL])
[s.lamp("fairy", q[:3], .045, .02) for q in FL[::2]]
for x0, x1, z in ((X0 - .3, X1 + .3, Z0 - .12), (X0 - .3, X1 + .3, Z1 + .02)): solid((x0 + x1) / 2, z, hx=(x1 - x0) / 2, hz=.14, y0=-3, y1=9)
for x in (X0 - .12, X1 + .12): solid(x, 0, hx=.14, hz=Z1 + .8, y0=-3, y1=9)
# What only the light sees: the walls that were taken away, and the ground outside
o = dict(c="#eadfc6", kind="plaster", lump=0, step=.8); bake_only(s.add(wall(X0 - .3, X1 + .3, -.05, H + .1, **o).turn(0, 180), "_shut", (0, 0, Z1 + .005))); bake_only(s.add(wall(X0 - .3, X1 + .3, F - .1, F + R(Z1) + .02, **o).turn(0, 180), "_shut", (0, 0, Z1 + .005))); L = ((Z1 - ZR) ** 2 + (R(ZR) - R(Z1)) ** 2) ** .5; bake_only(s.add(wall(X0 - .3, X1 + .3, 0, L + .05, **o).turn(-45).turn(0, 0).flip(), "_shut", (0, F + R(Z1), Z1 + .02)))
bake_only(s.add(grid(ticks(X0 - 4, X1 + 4, step=2), ticks(-3, 14, step=2), c="#b8b0a0", kind="plaster").crease().turn(-90), "_shut", (0, -3.2, 14)))
s.pane("fill", (0, H / 2 + .1, Z1 - .03), (0, -.10, -1), (6.6, 0, 0), (0, 1.2, 0), 4 * 6.6 * 1.2 / pi * 3.2); s.pane("fill", (0, (F + R(Z1) + TOP) / 2 - .05, (Z1 + ZR) / 2 - .05), (0, -.75, -.66), (6.6, 0, 0), (0, 1.0, -1.0), 4 * 6.6 * 1.41 / pi * 3.2)
s.pane("fill", (0, 5.5, 7.5), (0, -.35, -1), (7, 0, 0), (0, 2, 0), 4 * 7 * 2 / pi * 3.2 * 2.6); s.sun("sun", (-.25, .42, -.87), 3.0)
# What keeps the sun out everywhere but in the windows; it is never seen itself
def slab(x0, x1, y0, y1, holes=()): m = wall(x0, x1, y0, y1, holes, step=3, lump=0); m.fl[:] = TWO; return m
sq2 = lambda w: (w[0] - w[2], w[0] + w[2], w[1] - w[2], w[1] + w[2]); upw = lambda w: (w[0], w[1], w[2] + F, w[3] + F); rounds = [WB, (WO[0], WO[1] + F, WO[2])]
s.add(slab(X0 - .6, X1 + .6, -3, F + DT + .4, [WK, WL, sq2(WB), upw(WM), upw(WN), sq2(rounds[1])]), "_blind", (0, 0, Z0 - .10)); [s.add(porthole(*w, w[2] + .02).flag(TWO), "_blind", (0, 0, Z0 - .10)) for w in rounds]
for w, cs, rs in ((WK, 2, 2), (WL, 2, 3), (upw(WM), 2, 2), (upw(WN), 2, 2)):
    [s.add(box(.05, w[3] - w[2], .02, 0, at=(w[0] + (w[1] - w[0]) * i / cs, w[2], Z0 - .1), base=True), "_blind") for i in range(1, cs)]; [s.add(box(w[1] - w[0], .05, .02, 0, at=((w[0] + w[1]) / 2, w[2] + (w[3] - w[2]) * i / rs, Z0 - .1)), "_blind") for i in range(1, rs)]
for w in rounds: s.add(box(.05, 2 * w[2], .02, 0, at=(w[0], w[1] - w[2], Z0 - .1), base=True) + box(2 * w[2], .05, .02, 0, at=(w[0], w[1], Z0 - .1)), "_blind")
s.add(slab(X0 - .6, X1 + .6, 0, SL + .1, [(*DM, 0, HL), (*DN, 0, HL), (*DO, 0, HL)]).turn(45), "_blind", (0, F + KNEE + .06, Z0 - .04))
for d0, d1 in (DM, DN, DO): s.add(slab(d0 - .1, d1 + .1, 0, DZ + .2).turn(90), "_blind", (0, F + DT + .06, Z0 - .1)); [s.add(slab(-(Z0 + DZ + .1), -Z0 + .1, F + KNEE - .1, F + DT + .1).turn(0, 90), "_blind", (d, 0, 0)) for d in (d0 - .05, d1 + .05)]
for x in (X0 - .05, X1 + .05): s.add(slab(-Z1, -Z0 + .2, -3, TOP + .3).turn(0, 90), "_blind", (x, 0, 0))
for x, y0, y1 in ((AX, 0, H), (BX, 0, H), (CX, F, F + KNEE + .4), (DX, F, F + KNEE + .4)): s.add(slab(-ZP, -Z0 + .1, y0, y1).turn(0, 90), "_blind", (x, 0, 0))
s.add(slab(X0 - .2, X1 + .2, -Z1, -Z0 + .1, [(WELL[0], WELL[1], -SB, -Z0)]).turn(-90), "_blind", (0, F - .1, 0)); s.add(slab(X0 - .2, X1 + .2, -Z1, -Z0 + .1, [(WELL[0], WELL[1], -SB, -Z0)]).turn(-90), "_blind", (0, -.07, 0))
s.probes(np.linspace(X0 + .5, X1 - .5, 13), np.linspace(-2.1, 1.7, 5), [.7, F + .7])
def lenses():
    """Everywhere a lens can be: in front of the house, and in its rooms."""
    q = np.random.default_rng(4); a = np.stack(np.meshgrid(np.arange(-7.4, 7.5, 1.2), np.arange(.3, 8.2, .75), np.arange(2.6, 12, 1.5)), -1).reshape(-1, 3); b = np.stack(np.meshgrid(np.arange(-6.5, 6.6, .65), np.array([.3, .9, 1.5, 2.2, F + .3, F + .9, F + 1.5, F + 2.2]), np.arange(-2.2, 2.4, .65)), -1).reshape(-1, 3); r = np.concatenate([a + q.uniform(-.4, .4, a.shape), b + q.uniform(-.25, .25, b.shape)]); return r[~((r[:, 1] > F) & (r[:, 2] < ZR) & (r[:, 1] > F + KNEE - .1 + r[:, 2] - Z0))]
def suns(n=90):
    day = np.array([(0, 14, 34), (4.8, 24, 26), (5.6, 30, 13), (7, 27, 17), (9.5, 18, 25), (13, 2, 33), (16.5, -14, 25), (18.8, -26, 15), (20.3, -31, 10), (21.4, -4, 36), (24, 14, 34)], float); h = np.linspace(0, 24, n); az, el = (np.radians(np.interp(h, day[:, 0], day[:, i])) for i in (1, 2)); return np.stack([-np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], 1)
if __name__ == "__main__":
    q = "-q" in sys.argv; SOLID = ("shell", "shellup", "floor", "lava", "floorup", "stairs", "cut", K_, L_, B_, M_, N_, O_)
    s.bake(spp=4 if q else 24, bounces=3 if q else 4, per=2 if q else 4).look(lenses(), SOLID, leave=("_shut", "_blind")).shade(suns(), ("_blind", K_, L_, B_, M_, N_, O_, "stairs", "leaves"), ("_blind", K_, L_, B_, M_, N_, O_, "stairs"))
    s.write(f"{ROOT}/public/models/room_house.mdl", skip=["_shut"])
