"""The pet shop from the inside, with grandmother's corner. About 13 x 7.5 metres.

Seen like a doll's house from +z. The back wall has the bay window, the front door and the shelves, and in the
corner to the right the stairs go up to the house (house.py)."""
import sys
from things import *
from shopfit import *
import kit
seed(11)
E = 2.8; OLD = 5.  # the room was ten metres long until the stairs were built: what stands along the right wall moved out with it
W, D, H = 10. + E, 7.5, 2.9; X0, X1, Z0, Z1 = -5., OLD + E, -3.75, 3.75
BLUE, WHITE, PINE, HONEY, DARK = "#3a6a96", "#e6dcc4", "#b0743e", "#c08544", "#6d4527"
s = Set("room_shop", ["sky", "sun", "lamps", "stove", "fill", "door", "tree", "hatch", "wardrobe", "stairs"])
BAY = (-2.4, .2, .48, 2.5); DOOR = (.6, 1.65, 2.2); HOLE = (-.9, .2, .2, 1.3); WELL = (5.55, 7.45, -2.9)  # x0 x1 z0 z1; the opening over the stairs: x0 x1 z1

# --- Shell -------------------------------------------------------------------------------------
def plaster(w, h, holes=(), step=.24, lump=.014, c=WHITE, kind="plaster"):
    """A crooked whitewashed wall in x, y facing +z, with rectangular holes (x0, x1, y0, y1)."""
    def ticks(L, e):
        e = sorted({0., L, *[min(max(v, 0), L) for v in e]}); out = []
        for a, b in zip(e[:-1], e[1:]): n = max(1, round((b - a) / step)); out += list(a + (b - a) * np.arange(n) / n)
        return np.array(out + [L])
    xs, ys = ticks(w, [v for q in holes for v in q[:2]]), ticks(h, [v for q in holes for v in q[2:]]); X, Y = np.meshgrid(xs, ys, indexing="ij"); P = np.stack([X, Y, np.zeros_like(X)], -1).reshape(-1, 3).astype(np.float32); i = np.arange(len(P)).reshape(X.shape); F = []
    for a in range(len(xs) - 1):
        for b in range(len(ys) - 1):
            mx, my = (xs[a] + xs[a + 1]) / 2, (ys[b] + ys[b + 1]) / 2
            if any(q[0] < mx < q[1] and q[2] < my < q[3] for q in holes): continue
            F += [(i[a, b], i[a + 1, b], i[a + 1, b + 1]), (i[a, b], i[a + 1, b + 1], i[a, b + 1])]
    m = Mesh(P, F, P[:, :2], c=c, kind=kind); m.v[:, 2] += noise(m.v, 1.7, rnd(0, 40)) * lump + noise(m.v, 5., rnd(0, 40)) * lump * .35; return m.crease(80)
door_x, bay_x = [v - X0 for v in DOOR[:2]], [v - X0 for v in BAY[:2]]
holes = [(bay_x[0], bay_x[1], 0, BAY[3]), (door_x[0], door_x[1], 0, DOOR[2])]
s.add(plaster(W, H, holes), "shell", (X0, 0, Z0))
s.add(plaster(D, H), "shell", (X0, 0, Z1), yaw=90)
s.add(plaster(D, H), "shell", (X1, 0, Z0), yaw=-90)
s.add(plaster(W, H), "front", (X1, 0, Z1), yaw=180)
ceil = plaster(W, D, [(WELL[0] - X0, WELL[1] - X0, 0, WELL[2] - Z0)], c="#d8ccb2", kind="paint", step=.4, lump=.004).turn(90); s.add(ceil, "roof", (X0, H, Z0))
# Tops of the cut walls
for a, b, w in (((X0 - .09, Z0 - .2), (X0 - .09, Z1), .18), ((X1 + .09, Z0 - .2), (X1 + .09, Z1), .18), ((X0 - .18, Z0 - .1), (X1 + .18, Z0 - .1), .2)):
    q = beam((a[0], H, a[1]), (b[0], H, b[1]), w, .05, .008, c="#8b5e3a"); s.add(q, "shell", (0, -.02, 0))
# What the real sun meets: a plain box with the same holes, only there for shadows
def slab(w, h, holes=()): m = plaster(w, h, holes, step=3, lump=0); m.fl[:] = TWO; return m
s.add(slab(W + .4, H + .3, [(a + .2, b + .2, c, d) for a, b, c, d in holes]), "_blind", (X0 - .2, 0, Z0 - .05)); s.add(slab(D + .4, H + .3), "_blind", (X0 - .06, 0, Z1 + .2), yaw=90); s.add(slab(D + .4, H + .3), "_blind", (X1 + .06, 0, Z0 - .2), yaw=-90)
s.add(slab(W + .4, D + 1.4).turn(90), "_blind", (X0 - .2, H + .08, Z0 - 1.2))

# Floor: broad old boards towards the window, a trapdoor cut from the same boards
x = X0; boards = []
while x < OLD - .01:
    w = rnd(.19, .27)
    for e in (HOLE[0], HOLE[1]):
        if x < e - .01 and x + w > e - .10: w = e - x
    w = min(w, OLD - x); w = OLD - x if OLD - x - w < .1 else w; boards.append((x, x + w)); x += w
def board(a, b, z0, z1, tone=None, full=False):
    L = z1 - z0; q = box(b - a - .005, .03, L - .004, .0045, (1, 1, max(1, round(L / .42))), c=vary(tone or pick(["#b9834a", "#b9834a", "#ad7440", "#c08d55", "#a87444"]), .08, .015), gloss=.42, par=.5); q.v[:, 1] += rnd(-.002, .002) + np.sin(q.v[:, 2] * rnd(1, 3) + rnd(0, 6)) * .0015
    q.crease(60); keep = full | (q.n[q.f].mean(1)[:, 1] > .2); q.f, q.fl = q.f[keep], q.fl[keep]; return q.move((a + b) / 2, -.015, (z0 + z1) / 2)
floor = []
for a, b in boards:
    cuts = [Z0, Z1]; inside = HOLE[0] - .01 < (a + b) / 2 < HOLE[1] + .01
    j = rnd(-2.4, 2.4) if not inside else None
    spans = [(Z0, HOLE[2]), (HOLE[3], Z1)] if inside else [(Z0, j), (j, Z1)]
    floor += [board(a, b, p, q) for p, q in spans]
    if inside: s.add(board(a, b, HOLE[2] + .004, HOLE[3] - .004, "#ad7440", True).move(0, .004, 0), "hatch", bone="hatch", ghost=True)
s.add(join(floor), "floor")
s.bone("hatch", ((HOLE[0] + HOLE[1]) / 2, .012, HOLE[2]))

# --- Timber ------------------------------------------------------------------------------------
def post(x, z, y0=0, y1=H, w=.15, d=.05, c=BLUE): return beam((x, y0, z), (x, y1, z), w, d, .012, c=vary(c, .05, .01), kind="paint", up=(0, 0, 1), par=1, gloss=.18)
T = []
for x in (X0 + .07, -3.72, BAY[0] - .08, BAY[1] + .09, DOOR[1] + .13, X1 - .07): T.append(post(x, Z0 + .02))
T.append(beam((X0, H - .1, Z0 + .03), (X1, H - .1, Z0 + .03), .07, .18, .014, c=BLUE, kind="paint", par=1, gloss=.18))
T.append(beam((BAY[0] - .1, BAY[3] + .06, Z0 + .03), (BAY[1] + .1, BAY[3] + .06, Z0 + .03), .07, .13, .014, c=BLUE, kind="paint", par=1, gloss=.18))
for sx, X in ((1, X0), (-1, X1)):
    for z in (Z0 + .07, -1.3, 1.15, Z1 - .07): T.append(beam((X + sx * .02, 0, z), (X + sx * .02, H, z), .05, .15, .012, c=vary(BLUE, .05, .01), kind="paint", up=(0, 0, 1), par=1, gloss=.18))
    T.append(beam((X + sx * .03, H - .1, Z0), (X + sx * .03, H - .1, Z1), .07, .18, .014, c=BLUE, kind="paint", par=1, gloss=.18))
s.add(join(T), "shell")
for x in (-3.72, -1.1, 1.75, 3.9): s.add(beam((x, H - .16, Z0), (x, H - .16, Z1), .17, .20, .022, c=vary("#7a5230", .06), wonk=.015), "roof")

# --- Bay window ---------------------------------------------------------------------------------
bx0, bx1, seat, btop = BAY; fx0, fx1, fz = bx0 + .48, bx1 - .48, Z0 - .95; SILL = .86
def window(a, b, cols, rows, tr=.0):
    """Casement between two floor points a, b (x, z), from the sill to the top. Returns timber; adds glass and a sky lamp."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); d = (b - a) / L; n = np.array([-d[1], d[0]]); n = n if n[1] > 0 else -n; P = lambda u, y, o=0.: (a[0] + d[0] * u + n[0] * o, y, a[1] + d[1] * u + n[1] * o); y0, y1 = SILL, btop - .02; o = dict(c="#dfe4de", kind="paint", par=.6, gloss=.25, wonk=.0); q = []
    for u in (.03, L - .03): q.append(beam(P(u, y0), P(u, y1), .06, .07, .01, up=(n[0], 0, n[1]), **o))
    for y in (y0 + .03, y1 - .03): q.append(beam(P(0, y), P(L, y), .07, .06, .01, **o))
    for i in range(1, cols): u = L * i / cols; q.append(beam(P(u, y0), P(u, y1), .034, .04, .008, up=(n[0], 0, n[1]), **o))
    for i in range(1, rows): y = y0 + (y1 - y0) * (i / rows if rows < 3 else i / rows); q.append(beam(P(0, y), P(L, y), .04, .034, .008, **o))
    c = np.array([P(0, y0, -.012), P(L, y0, -.012), P(L, y1, -.012), P(0, y1, -.012)], np.float32); q.append(Mesh(c, [[0, 1, 2], [0, 2, 3]], c="#dff0f5", kind="glass", par=.02, flags=GLASS | GHOST | NOCAST).crease())
    m = P(L / 2, (y0 + y1) / 2, -.06); s.pane("sky", m, (n[0], 0, n[1]), (d[0] * L / 2, 0, d[1] * L / 2), (0, (y1 - y0) / 2, 0), 4 * (L / 2) * (y1 - y0) / 2 / np.pi * 3.2); return join(q)
bay = [window((fx0, fz), (fx1, fz), 3, 2), window((bx0, Z0), (fx0, fz), 2, 2), window((fx1, fz), (bx1, Z0), 2, 2)]
for x, z in ((fx0, fz), (fx1, fz)): bay.append(beam((x, 0, z), (x, H - .3, z), .11, .11, .02, c=BLUE, kind="paint", par=1, gloss=.18))
poly = [(bx0 - .02, Z0 + .10), (bx1 + .02, Z0 + .10), (bx1, Z0), (fx1, fz), (fx0, fz), (bx0, Z0)]
flat = lambda poly, t, y, **o: cutout([(x, -z) for x, z in poly], t, .012, **o).turn(-90).move(0, y, 0)
bay.append(flat(poly, .05, seat - .025, c=HONEY, kind="wood", gloss=.3))
bay.append(box(bx1 - bx0, seat - .05, .04, .01, (6, 1, 1), c="#dcd6c4", kind="paint", par=.4, at=((bx0 + bx1) / 2, 0, Z0 + .04), base=True))
for i in range(4): x = bx0 + (bx1 - bx0) * (i + .5) / 4; bay.append(box((bx1 - bx0) / 4 - .1, seat - .17, .02, .008, c=mix("#dcd6c4", BLUE, .35), kind="paint", par=.4, at=(x, .06, Z0 + .066), base=True))
sill = [(bx0, Z0), (fx0, fz), (fx1, fz), (bx1, Z0)]
for (a, b) in zip(sill[:-1], sill[1:]):
    a, b = np.array(a), np.array(b); d = (b - a) / np.linalg.norm(b - a); n = np.array([-d[1], d[0]]); n = n if n[1] > 0 else -n; L = np.linalg.norm(b - a); yaw = np.degrees(np.arctan2(n[0], n[1])); c = (a + b) / 2
    bay.append(plaster(L, SILL - seat, step=.3).move(-L / 2).turn(0, yaw).move(c[0], seat, c[1])); bay.append(plaster(L, H - btop, step=.4).move(-L / 2).turn(0, yaw).move(c[0], btop, c[1])); bay.append(box(L + .02, .04, .16, .012, (3, 1, 1), c="#dfe4de", kind="paint", par=.5, gloss=.3).move(0, 0, .06).turn(0, yaw).move(c[0], SILL + .0, c[1]))
bay.append(cutout([(x, -z) for x, z in poly[1:]], .02, .002, c="#d8ccb2", kind="paint").turn(-90).move(0, btop, 0))
s.add(join(bay), "window")
# blinds for the real sun around the bay
for (a, b) in zip(sill[:-1], sill[1:]):
    a, b = np.array(a), np.array(b); d = (b - a) / np.linalg.norm(b - a); n = np.array([-d[1], d[0]]); n = n if n[1] > 0 else -n; L = np.linalg.norm(b - a); yaw = np.degrees(np.arctan2(n[0], n[1])); c = (a + b) / 2 - n * .05
    s.add(slab(L + .1, H + .2, [(.05, L + .05, SILL, btop)]).move(-L / 2 - .05).turn(0, yaw).move(c[0], 0, c[1]), "_blind")


# =================================== Things =====================================================
def solid(x, z, r=None, hx=None, hz=None, yaw=0, y0=0, y1=1): s.solid(x, z, r, hx, hz, yaw, y0, y1)
P = s.put
CLOTHS = ["#b8433a", "#d59a2c", "#3f7fa8", "#5f8f4a", "#8a5a9a", "#d9826a", "#2f7a74", "#c9667a", "#e0c48a"]
SWEETS = ["#d9534a", "#e8a838", "#f0d060", "#8fb85a", "#5fa8b8", "#b86aa8", "#c98a4e", "#7a4a2c", "#e8dcc0", "#e07a9a"]
for k, m in dict(jarA=jar(), jarB=jar(.066, .19, "cloth"), jarC=jar(.05, .12, "brass"), jarD=jar(.075, .24, "cork"), crock=crock(), crock2=crock(.055, .10, "#d9b58a", "#7a3f2a"), bottle=bottle(), tin=tin(icon=3), tin2=tin(.10, .15, .09, 0), carton=carton(), carton2=carton(.26, .18, .2), book=book(), bagC=bag(icon=0), bagB=bag(.19, .29, .11, 1, "#a8653f"), bagF=bag(.15, .23, .09, 2, "#6f93a0"), bagS=bag(.16, .25, .10, 10, "#c9b06a"), wool=wool(), skein=skein(), bowl=bowl(), broom=broom(), comb=comb(), ball=ball(.075), bear=plush("bear", "#b98050"), rabbit=plush("rabbit", "#cfc3b4"), cat=plush("cat", "#d98a3c"), duck=duck(), top=top(), train=train(), boat=boat(), muffin=muffin(), basket=basket(), pan=pan(), log=log(), candle=candle(), bone=bone(), carrot=carrot(), paw=paw(), block1=block(.075, "#b8433a", 3), block2=block(.075, "#3f7fa8", 9), block3=block(.075, "#d59a2c", 15), boot=boot(), mug=mug()).items(): s.proto(k, m)
s.proto("herb1", bouquet("#7d8a4a", .27, 13, "#9a78b0")); s.proto("herb2", bouquet("#8f8a3f", .24, 12, "#d9b44a")); s.proto("herb3", bouquet("#6f7f4a", .30, 12, "#b85a4a")); s.proto("ger", geranium("#ffffff", 13).tintable(0)); s.proto("pot", pot())

# --- Skirting, floor edge, decorations of the shell ---------------------------------------------
sk = dict(c="#2f5a80", kind="paint", par=.8, gloss=.2, wonk=0)
for a, b in (((X0, .06, Z0 + .012), (BAY[0], .06, Z0 + .012)), ((BAY[1], .06, Z0 + .012), (DOOR[0] - .1, .06, Z0 + .012)), ((DOOR[1] + .1, .06, Z0 + .012), (X1, .06, Z0 + .012))): s.add(beam(a, b, .024, .12, .006, 3, **sk), "shell")
for sx, X in ((1, X0), (-1, X1)): s.add(beam((X + sx * .012, .06, Z0), (X + sx * .012, .06, Z1), .024, .12, .006, 12, up=(0, 1, 0), **sk), "shell")
s.add(beam((X0 - .2, -.07, Z1 + .05), (X1 + .2, -.07, Z1 + .05), .10, .16, .012, 16, c="#7a4a28", gloss=.3), "floor")

# --- Front door ---------------------------------------------------------------------------------
dx0, dx1, dh = DOOR; dw = dx1 - dx0; dz = Z0 - .02; DC = "#b5402f"
fr = dict(c="#e2dac4", kind="paint", par=.7, gloss=.2, wonk=0)
s.add(join([beam((dx0 - .05, 0, Z0 + .03), (dx0 - .05, dh + .05, Z0 + .03), .12, .09, .01, 5, up=(0, 0, 1), **fr), beam((dx1 + .05, 0, Z0 + .03), (dx1 + .05, dh + .05, Z0 + .03), .12, .09, .01, 5, up=(0, 0, 1), **fr), beam((dx0 - .15, dh + .07, Z0 + .035), (dx1 + .15, dh + .07, Z0 + .035), .10, .14, .012, 4, **fr), scallop(dw + .24, .17, 5, .4, c="#3a6a96", t=.04).move((dx0 + dx1) / 2, dh + .13, Z0 + .04), box(dw + .1, .03, .3, .006, (3, 1, 1), c="#8a6a4a", at=((dx0 + dx1) / 2, -.012, Z0 - .02), base=True, gloss=.3)] + [box(.02, dh, .26, 0, (1, 4, 1), c="#d9d0b8", kind="paint", at=(x, 0, Z0 - .13), base=True) for x in (dx0 - .01, dx1 + .01)]), "shell")
leafs = []; o = dict(c=DC, kind="paint", par=.95, gloss=.3, wonk=0); y1 = dh - .02
for x in (.06, dw - .06): leafs.append(beam((x, .02, 0), (x, y1, 0), .12, .05, .01, 5, up=(0, 0, 1), **o))
for y, h in ((.10, .16), (1.13, .13), (y1 - .07, .14)): leafs.append(beam((.0, y, 0), (dw, y, 0), .052, h, .01, 3, **o))
for i in range(5): w = (dw - .24) / 5; leafs.append(box(w - .006, .90, .026, .006, (1, 3, 1), at=(.12 + w * (i + .5), .18, 0), base=True, **{**{k: v for k, v in o.items() if k != "wonk"}, "c": vary("#a83a2c", .06, .01)}))
throws = kit.R.bit_generator.state  # a board behind the planks, or the day shines in through the joints; everything after it is still as it was
leafs.append(box(dw - .16, .96, .010, 0, (1, 3, 1), c="#6e2218", kind="paint", at=(dw / 2, .15, -.006), base=True)); kit.R.bit_generator.state = throws
wx0, wx1, wy0, wy1 = .12, dw - .12, 1.2, y1 - .14
for i in (1, 2): x = wx0 + (wx1 - wx0) * i / 3; leafs.append(beam((x, wy0, 0), (x, wy1, 0), .026, .036, .006, 1, up=(0, 0, 1), **o))
leafs.append(beam((wx0, (wy0 + wy1) / 2, 0), (wx1, (wy0 + wy1) / 2, 0), .036, .026, .006, 1, **o))
for i in range(3):
    for j in range(2): cx, cy = wx0 + (wx1 - wx0) * (i + .5) / 3, wy0 + (wy1 - wy0) * (j + .5) / 2; a, b = (wx1 - wx0) / 6, (wy1 - wy0) / 4; edge = (i + j) % 2 == 0; leafs.append(Mesh([[cx - a, cy - b, 0], [cx + a, cy - b, 0], [cx + a, cy + b, 0], [cx - a, cy + b, 0]], [[0, 1, 2], [0, 2, 3]], c=["#e8b84a", "#dff0f5", "#d9685a", "#dff0f5", "#6fb08a", "#dff0f5"][i * 2 + j], kind="glass", par=.35 if edge else .04, flags=GLASS | GHOST | NOCAST).crease())
leafs += [box(.26, .30, .012, .006, c="#e2dac4", kind="paint", par=.5, at=(dw / 2, .10, .027), base=True), art("sign", .20).move(dw / 2, .15, .0345), tube([(dw / 2 - .13, .40, .03), (dw / 2 + .13, .40, .03)], .008, 6, BRASS, "metal"), box(.05, .18, .014, .005, c=BRASS, kind="metal", at=(dw - .07, .98, .03)), tube([(dw - .07, 1.0, .03), (dw - .07, 1.0, .08), (dw - .10, 1.0, .09), (dw - .19, .995, .088)], .011, 7, BRASS, "metal"), box(.22, .05, .012, .004, c=BRASS, kind="metal", at=(dw / 2, 1.13, .03))]
for y in (.3, 1.75): leafs.append(box(.30, .035, .012, .004, c=IRON, kind="metal", at=(.15, y, .032)))
s.bone("door", (dx0, 0, Z0 - .02)); s.add(join(leafs).move(dx0, 0, Z0 - .02), "door", bone="door", ghost=True)
s.bone("doorbell", (dx1 - .12, dh + .22, Z0 + .10)); s.add(tube(curve([(0, .10, -.10), (0, .16, -.02), (0, .12, .05), (0, .02, .06), (0, .03, .02), (0, .0, .0)], .03), .006, 5, IRON, "metal").move(dx1 - .12, dh + .12, Z0 + .10), "shell"); s.add((turned(soft([(.052, -.09), (.04, -.06), (.034, -.02), (.012, 0)], 8), 14, c=BRASS, kind="metal", cap=False).flag(TWO) + orb(.013, 7, 5, BRASS, "metal", at=(0, -.092, 0))).move(dx1 - .12, dh + .12, Z0 + .10), "door", bone="doorbell")
s.add(box(.86, .022, .48, .008, (2, 1, 1), c="#9a7440", kind="straw", at=(1.12, 0, -3.36), base=True) + box(.80, .004, .42, .002, c="#7a5a30", kind="straw", at=(1.12, .021, -3.36), base=True), "floor")
# How tall everybody was: pencil lines and a little picture for every year, on the post beside the door
for k, y in enumerate((.62, .70, .79, .87, .94, 1.03, 1.15, 1.22, 1.34)): px = 1.78; s.add(box(.075, .0035, .002, 0, c="#4a4650", kind="plain", at=(px - .03, y, Z0 + .048)).turn(0, 0, rnd(-1.5, 1.5), about=(px, y, 0)) + badge([4, 9, 14, 2, 18, 7, 3, 16, 5][k], .034).move(px + .035, y - .012, Z0 + .049), "shell")
bx = 2.02
for i, (c, sz) in enumerate((("#c9372c", .80), ("#c9372c", .80), ("#3f7a4a", 1.15), ("#3f7a4a", 1.15))): P("boot", (.33 + .115 * (i % 2) - (0 if i > 1 else 0) , .0, -3.52 + (.24 if i < 2 else 0)), rnd(-14, 14), sz, c, "left")
C = clock(); cx, cy, cz = .445, 1.98, Z0 + .02; s.add(C[0].move(cx, cy, cz), "shell")
for n, (m, at) in C[1].items(): s.bone(n, (at[0] + cx, at[1] + cy, at[2] + cz)); s.add(m.move(cx, cy, cz), "door", bone=n)
s.add(nissedoor(), "shell", (.43, 0, Z0 + .024))

# --- Stove corner -------------------------------------------------------------------------------
s.add(stove(), "left", (-4.27, 0, -3.06), yaw=38); solid(-4.27, -3.06, .52, y1=3)
s.add(turned([(.72, 0), (.72, .012), (0, .012)], 26, c="#8f8a84", kind="stone", cap=False).size(1, 1, .92), "left", (-4.2, .0, -2.98))
s.add(basket(.24, .22, 0, "#a87a45", 20), "left", (-3.52, 0, -3.42)); [P("log", (-3.52 + x, .14 + y, -3.42 + z), rnd(55, 125), 1, None, "left", turn=(rnd(-8, 8), rnd(70, 110), 0)) for x, y, z in ((-.09, 0, 0), (0, .0, .02), (.09, .0, -.02), (-.045, .085, 0), (.045, .085, .01), (0, .165, 0))]; solid(-3.5, -3.42, .26, y1=.4)
s.add(kettle(.115), "left", (-3.86, .012, -2.62), yaw=30)
s.add(dogbed(), "left", (-3.02, 0, -2.98), yaw=8); solid(-3.02, -2.98, .40, y1=.10); P("bone", (-2.62, .0, -2.55), 40, 1, None, "left"); P("ball", (-2.42, 0, -2.86), 20, .75, None, "left"); s.add(bowl(.10, .06, "#c0483a", "#a8763f"), "left", (-3.42, 0, -2.40))
CX, CY, CZ = -3.10, 1.16, Z0 + .02; cab, niches = cabinet(); s.add(cab, "left", (CX, CY, CZ))
for k, m in enumerate(treasures()): x, y, z = niches[k]; at = (CX + x, CY + y, CZ + z); s.bone(f"treasure{k}", at); s.add(m.size(1.35), "treasure", at, bone=f"treasure{k}")
s.spot("treasure", -3.05, 0, -2.25, 180); s.spot("boelle", -3.02, .13, -2.96, 12)

# --- Window seat --------------------------------------------------------------------------------
cu = [cushion(.62, .10, .60, c, p, seg=8, piping="#e6dcc4") for c, p in (("#c0483a", GINGHAM), ("#ffffff", PATCH), ("#3f7fa8", DOTS))]
for m, (x, yaw) in zip(cu, ((-2.0, 4), (-1.36, -3), (-.74, 2))): s.add(m, "window", (x, .48, -3.98), yaw=yaw)
s.add(pouf(.27, .12, "#d9a03a", kind="knit", gores=12, c2="#e9dcc0").paint(lambda v: (v[:, 1] > .08) * np.exp(-(v[:, 0] ** 2 + v[:, 2] ** 2) / .02) * .6, "#b8433a"), "window", (-.18, .48, -3.96)); s.spot("frumis", -.18, .585, -3.96, 20)
s.add(cushion(.40, .13, .40, "#2f7a74", FLOWERS, seg=8).turn(74, 34, 0), "window", (-2.12, .72, -4.18)); s.add(cushion(.34, .12, .34, "#d9826a", DOTS, seg=8).turn(70, 8, 10), "window", (-1.52, .70, -4.36))
for x, w, tie in ((BAY[0] - .06, .56, .24), (BAY[1] + .08, .50, -.24)): s.add(drape(w, 1.96, 6, .055, "#d9b45a", FLOWERS, .55, ny=9, gather=.45, sway=0).move(0, 0, 0), "window", (x + (.10 if tie > 0 else -.10), .48, Z0 + .12)); s.add(tube([(-w * .36, .74, .02), (0, .70, .09), (w * .36, .74, .02)], .016, 6, "#b8433a", "rope"), "window", (x + (.10 if tie > 0 else -.10), .48, Z0 + .12))
s.add(tube([(BAY[0] - .30, 2.47, Z0 + .12), (BAY[1] + .30, 2.47, Z0 + .12)], .017, 8, HONEY, "wood") + orb(.034, 9, 6, HONEY, "wood", at=(BAY[0] - .32, 2.47, Z0 + .12)) + orb(.034, 9, 6, HONEY, "wood", at=(BAY[1] + .32, 2.47, Z0 + .12)), "window"); s.add(drape(2.86, .24, 22, .03, "#d9b45a", FLOWERS, .55, nx=88, ny=2, flare=0), "window", (-1.1, 2.24, Z0 + .13))
SY = SILL + .02; [s.add(pot(.075, .12, c, saucer=False), "window", (x, SY, z)) for x, z, c in ((-1.66, -4.60, "#b5613a"), (-1.30, -4.61, "#3f7fa8"), (-.56, -4.60, "#b5613a"), (-.92, -4.61, "#d9a03a"))]
s.add(geranium("#d8473f", 14), "window", (-1.66, SY + .10, -4.58)); s.add(geranium("#e07a9a", 12), "window", (-.56, SY + .10, -4.58)); s.add(bush(24, .11, .17, "#6f9a4a", .07, .03), "window", (-1.30, SY + .10, -4.59)); s.add(turned(soft([(.03, 0), (.045, .06), (.03, .13), (0, .15)], 8), 9, c="#4f8a4a", kind="leaf") + daisy(.03, "#e07a9a").move(0, .15, 0), "window", (-.92, SY + .10, -4.60))
s.add(jug(.055, .13, "#8fbcc4"), "window", (-2.02, SY + .02, -4.33), yaw=160)
# Sun catcher: crystals on threads, and a hanging plant
hx0, hz0 = -1.1, -4.42; s.bone("catcher", (hx0, 2.42, hz0)); sc = [turned([(.0, -.05), (.024, -.012), (.018, .012), (0, .03)], 6, c=c, kind="crystal", gloss=1, deg=10).move(x, y, 0) for x, y, c in ((0, 1.72, "#e6f2f6"), (-.09, 1.86, "#f0c8d8"), (.09, 1.90, "#c8e0f4"), (-.045, 2.02, "#f6e6b0"), (.045, 2.06, "#c8f0d8"))] + [tube([(x, y + .03, 0), (x * .6, 2.42, 0)], .0015, 3, "#d8d8d8") for x, y in ((0, 1.72), (-.09, 1.86), (.09, 1.90), (-.045, 2.02), (.045, 2.06))]; s.add(join(sc).move(hx0, 0, hz0), "window", bone="catcher")
def hanger(x, y, z, m, c="#b98a50", r=.13, chunk="window", top=2.6): s.add(basket(r, .13, 0, c, 16), chunk, (x, y, z)); [s.add(tube([(x + sin(a) * r, y + .13, z + cos(a) * r), (x, min(y + .55, top), z)], .004, 3, "#d8c08a", "rope", cap=False), chunk) for a in (0, 2.1, 4.2)]; s.add(tube([(x, min(y + .55, top), z), (x, top + .1, z)], .004, 3, "#d8c08a", "rope", cap=False), chunk); s.add(m, chunk, (x, y + .11, z))
hanger(-1.86, 1.74, -4.02, fern(13, .30)); hanger(-.32, 1.80, -4.02, bush(20, .15, .16, "#6f9a4a", .075, .04, flower="#e8c24a") + ivy([(.10, .02, .06), (.17, -.14, .08), (.16, -.36, .08)], 13, .05) + ivy([(-.10, .02, .06), (-.16, -.12, .09), (-.18, -.28, .08)], 10, .05))

# --- Grandmother's corner -----------------------------------------------------------------------
AX, AZ, AY = -3.98, -1.22, 48; s.add(armchair(), "left", (AX, 0, AZ), yaw=AY); solid(AX, AZ, hx=.44, hz=.40, yaw=AY, y1=.42); solid(AX - sin(radians(AY)) * .32, AZ - cos(radians(AY)) * .32, hx=.42, hz=.12, yaw=AY, y1=1.2)
s.spot("mormor", AX + sin(radians(AY)) * .07, .455, AZ + cos(radians(AY)) * .07, AY); s.spot("mormorTalk", -2.95, 0, -.95, -104)
s.add(shaded(1.62, .22, "#e0b04c", 0), "left", (-4.60, 0, -1.92)); solid(-4.60, -1.92, .15, y1=1.6)
s.add(pouf(.25, .24, "#c0483a", gores=10, c2="#e0a83a", button="#e6dcc4"), "left", (-3.18, 0, -.60)); solid(-3.18, -.60, .25, y1=.24)
s.add(turned(soft([(.20, 0), (.20, .02), (.05, .05), (.03, .12), (.045, .3), (.03, .48), (.08, .53)], 14), 14, c=WALNUT, gloss=.5) + turned([(.27, .53), (.285, .545), (.27, .56), (0, .56)], 22, c="#8a5730", gloss=.6), "left", (-4.55, 0, -.52)); solid(-4.55, -.52, .25, y1=.56)
TY = .56; s.add(turned([(.24, .001), (.0, .002)], 20, c="#e6dcc4", kind="knit", cap=False), "left", (-4.55, TY, -.52)); s.add(teapot(), "left", (-4.64, TY + .003, -.62), yaw=40); s.add(mug(.036, .055, "#8fbcc4") + plate(.062, "#8fbcc4"), "left", (-4.44, TY + .003, -.46), yaw=30); s.add(plate(.085), "left", (-4.60, TY + .003, -.38)); [P("muffin", (-4.60 + a, TY + .02, -.38 + b), 0, .72, c, "left") for a, b, c in ((-.03, .02, "#e07a9a"), (.032, -.012, "#e8c25a"))]
s.add(join([tube([(cos(t) * .021 + k * .05, sin(t) * .019 + .02, 0) for t in np.linspace(0, 2 * pi, 11)[:-1]], .0025, 4, "#3a2a2a", closed=True) for k in (-.5, .5)]) + tube([(-.046, .024, 0), (-.05, .01, -.08)], .002, 3, "#3a2a2a") + tube([(.046, .024, 0), (.05, .01, -.08)], .002, 3, "#3a2a2a"), "left", (-4.40, TY + .003, -.60), yaw=50)
KB = (-3.36, 0, -1.72); s.add(basket(.20, .19, .20, "#b98a50", 20), "left", KB, yaw=20); [P("wool", (KB[0] + x, .10 + y, KB[2] + z), rnd(0, 360), k, c, "left") for x, y, z, k, c in ((-.07, 0, .06, 1.1, "#c0483a"), (.07, 0, .07, 1.0, "#d9a03a"), (.0, .02, -.08, 1.15, "#3f7fa8"), (.02, .09, .01, 1.05, "#8a5a9a"))]; P("wool", (-2.96, 0, -1.46), 30, .95, "#5f8f4a", "left"); solid(KB[0], KB[2], .2, y1=.3)
s.add(tube(curve([(-2.96, .012, -1.46), (-3.05, .008, -1.30), (-3.22, .006, -1.36), (-3.30, .01, -1.50), (-3.26, .16, -1.60), (-3.32, .24, -1.68)], .05), .004, 4, "#5f8f4a", "rope"), "left")
sc = [(-.02, .30, .02), (.06, .27, .10), (.10, .20, .19), (.115, .08, .225), (.13, .012, .28), (.17, .008, .42), (.25, .008, .56)]; s.add(join([sheet([[np.array(p) + [-.07, 0, .03], np.array(p) + [0, .004, 0], np.array(p) + [.07, 0, -.03]] for p in curve([sc[i], sc[i + 1]], .05)], c=["#c0483a", "#e6dcc4"][i % 2] if i % 3 else "#3f7fa8", kind="knit") for i in range(6)]) + tube([(-.12, .27, .10), (.13, .36, -.06)], .005, 5, HONEY, "wood") + tube([(-.02, .24, .14), (.10, .40, -.02)], .005, 5, HONEY, "wood"), "left", KB)
s.add(cloth([[(x + .05 * sin(z * 5) , .012 + .006 * sin(x * 9 + z * 7), z) for x in np.linspace(-.5, .5, 7)] for z in np.linspace(.62, -.62, 8)], "#cfc4ac").kind("knit"), "floor", (-3.62, 0, -.72), yaw=AY)

# --- The big old book ---------------------------------------------------------------------------
LX, LZ, LY = -2.62, .28, 18; s.add(lectern(), "left", (LX, 0, LZ), yaw=LY); s.bone("book", (LX, .85, LZ)); m = openbook().turn(24).move(0, .835, .0); s.add(m, "left", (LX, 0, LZ), yaw=LY, bone="book"); solid(LX, LZ, .27, y1=.9); s.spot("book", LX + sin(radians(LY)) * .74, 0, LZ + cos(radians(LY)) * .74, LY + 180)
for k, (c, a) in enumerate((("#2f5f86", 10), ("#a93b2f", -14), ("#5f7f45", 4))): s.add(book(.045, .27, .20).color(c).turn(0, 0, 90).turn(0, a).move(.13, 0, 0), "left", (LX - .47, .024 + k * .047, LZ - .06))
s.add(lantern(BRASS, .24, .07, 3), "left", (LX - .47, .145, LZ - .06)); s.lamp("lamps", (LX - .47, .27, LZ - .06), .10, .03)

# --- Wardrobe -----------------------------------------------------------------------------------
WX, WZ = -4.66, 1.42; body, doors = wardrobe(); s.add(body, "left", (WX, 0, WZ), yaw=90)
for n, (m, at) in zip(("wardrobeL", "wardrobeR"), doors): p = rot(0, 90, 0) @ np.array(at) + [WX, 0, WZ]; s.bone(n, p); s.add(m, "left", (WX, 0, WZ), yaw=90, bone=n)
solid(WX, WZ, hx=.30, hz=.60, y1=2.2); s.spot("wardrobe", -3.72, 0, WZ, -90); s.lamp("wardrobe", (-4.62, 1.72, WZ), .7, .10); s.lamp("wardrobe", (-4.42, 1.2, WZ), .25, .10)
s.add(carton(.34, .24, .30).color("#c9667a"), "left", (-4.66, 2.10, 1.62), yaw=80); s.add(carton(.26, .15, .24).color("#e6dcc4"), "left", (-4.66, 2.35, 1.60), yaw=100); s.add(basket(.17, .16, .14), "left", (-4.64, 2.10, 1.18), yaw=20)
for k, (z, c, pt) in enumerate(((.52, "#d59a2c", PLAIN), (.34, "#3f7fa8", STRIPE), (.16, "#b8433a", PLAIN))): s.add(tube([(X0, 1.36, z), (X0 + .10, 1.36, z), (X0 + .13, 1.40, z)], .012, 6, BRASS, "metal"), "left"); s.add(drape(.26, .62 - .1 * k, 3, .035, c, pt, 0, ny=5, flare=.5).turn(0, 90), "left", (X0 + .11, .74 + .1 * k, z)) 
s.add(beam((X0 + .02, 1.36, .06), (X0 + .02, 1.36, .66), .03, .09, .008, 2, c=HONEY, up=(0, 1, 0)), "left")

# --- Grooming: brushes on the wall ----------------------------------------------------------------
BZ = 2.62; s.add(box(1.0, .72, .025, .008, (4, 3, 1), c="#5f8f6a", kind="paint", par=.8, gloss=.2, base=True) + scallop(1.04, .13, 5, .4, c="#e6dcc4").move(0, .72, .0) + box(1.02, .025, .16, .006, (4, 1, 1), c=HONEY, at=(0, -.01, .07), base=True), "left", (X0 + .03, .86, BZ), yaw=90)
for k, (dz_, c) in enumerate(((-.40, "#b8433a"), (-.25, "#d59a2c"), (-.10, "#3f7fa8"), (.05, "#8a5a9a"), (.20, "#c9667a"))): P("broom", (X0 + .065, 1.20 + .02 * (k % 2), BZ - dz_), 90, 1.15, c, "left")
P("comb", (X0 + .07, 1.32, BZ - .37), 90, 1.2, None, "left", turn=(0, 90, 0)); [s.add(turned([(.035, 0), (.012, .004), (.012, .04), (.035, .044)], 12, c="#e6dcc4", kind="wood") + turned([(.026, .005), (.026, .039)], 12, c=c, kind="cloth", cap=False), "left", (X0 + .11, .885, BZ + .36 - k * .10)) for k, c in enumerate(("#d9534a", "#e8a838", "#5fa8b8", "#b86aa8"))]; s.add(bottle(.03, .13).color("#8fc4a0"), "left", (X0 + .11, .885, BZ - .14)); s.add(bottle(.035, .11).color("#e0a0b8"), "left", (X0 + .11, .885, BZ - .24)); s.add(crock(.045, .08, "#d9b58a"), "left", (X0 + .11, .885, BZ - .36))
s.add(table(.52, .86, .40, "#a8743f"), "left", (-4.60, 0, BZ)); s.add(cushion(.46, .09, .74, "#c9667a", DOTS, seg=7, piping="#e6dcc4"), "left", (-4.60, .40, BZ)); solid(-4.60, BZ, hx=.27, hz=.44, y1=.45); s.spot("brush", -3.98, 0, BZ - .05, -90)

# --- Wash tub, towels ---------------------------------------------------------------------------
UX, UZ = -3.30, 3.02; s.add(tub(), "front_low", (UX, 0, UZ)); solid(UX, UZ, .48, y1=.42); s.spot("wash", -3.10, 0, 2.18, -14); s.spot("washIn", UX, .38, UZ, 0); s.add(towelrack(), "front_low", (-4.28, 0, 3.32), yaw=28); solid(-4.28, 3.32, .28, y1=.7); s.add(jug(.10, .26, "#3f74a8"), "front_low", (-2.66, 0, 3.32), yaw=30); s.add(box(.09, .035, .055, .014, c="#e8a0b0", kind="icing", gloss=.5, base=True), "front_low", (-3.70, .425, 2.80), yaw=30)
s.add(cloth([[(x, .008 + .005 * sin(x * 11 + z * 5), z) for x in np.linspace(-.42, .42, 7)] for z in np.linspace(.27, -.27, 5)], "#5fa8b8", STRIPE), "floor", (-3.08, 0, 2.30), yaw=-12)

# --- Toy box --------------------------------------------------------------------------------------
TX, TZ, TYW = -1.42, 3.28, 180 - 14; body, lid = chest(); TYW = -10; s.add(body, "front_low", (TX, 0, TZ), yaw=TYW); solid(TX, TZ, hx=.45, hz=.26, yaw=TYW, y1=.42); s.spot("toys", -1.30, 0, 2.62, 0); s.bone("toylid", (TX, .44, TZ + .24))
M = lambda x, y, z: (TX + x * cos(radians(TYW)) + z * sin(radians(TYW)), y, TZ - x * sin(radians(TYW)) + z * cos(radians(TYW)))
for n, x, y, z, yaw, k, c in (("ball", -.27, .30, .02, 10, 1.25, None), ("bear", -.02, .30, -.05, 170, 1.15, None), ("rabbit", .20, .27, .02, 200, 1.15, None), ("train", .30, .38, -.12, 60, 1.1, None), ("block1", -.12, .36, .13, 20, 1, None), ("block3", .08, .38, .14, 50, 1, None), ("top", -.36, .40, -.13, 0, 1, None)): P(n, M(x, y, z), yaw, k, c, "front_low")
s.add(kite().turn(16, 0, 24), "front_low", M(.26, .42, -.02), yaw=TYW + 180); P("cat", (-2.02, 0, 3.12), 150, 1.25, None, "front_low"); P("block2", (-.72, 0, 3.16), 24, 1.1, None, "front_low"); P("block1", (-.63, 0, 3.30), 70, 1.1, None, "front_low"); P("block3", (-.70, .083, 3.22), 50, 1.1, None, "front_low"); P("boat", (-.38, 0, 3.42), 200, 1.2, None, "front_low")

# --- Counter and shelves ----------------------------------------------------------------------------
KX, KZ, KH = 3.36, -1.72, .92; s.add(counter(), "right", (KX, 0, KZ)); solid(KX, KZ, hx=1.29, hz=.35, y1=KH); s.spot("counter", 3.05, 0, -1.02, 180); s.spot("behind", 3.05, 0, -2.55, 0); s.spot("mormorCounter", 3.05, 0, -2.55, 0)
s.add(register(), "right", (3.98, KH, KZ - .02), yaw=-6); s.add(deskbell(), "right", (2.96, KH, KZ + .19)); s.spot("bell", 2.96, KH + .03, KZ + .19); s.add(scales(), "right", (4.42, KH, KZ - .04), yaw=8)
s.add(cakestand(), "right", (3.40, KH, KZ + .04)); s.bone("muffins", (3.40, KH + .14, KZ + .04)); [s.add(muffin(c, False), "right", (3.40 + sin(a) * r, KH + .14 + y, KZ + .04 + cos(a) * r), bone="muffins") for a, r, y, c in [(k * pi / 3, .092, 0, ("#e07a9a", "#e8c25a", "#8a4f2c")[k % 3]) for k in range(6)] + [(0, 0, 0, "#efe3c8"), (.5, .045, .068, "#e07a9a"), (2.6, .045, .068, "#e8c25a"), (4.7, .045, .068, "#efe3c8")]]; s.spot("muffins", 3.40, KH + .14, KZ + .04)
for k, (x, z) in enumerate(((3.05, -1.02), (2.45, -.86), (1.90, -.52), (1.42, -.06), (.98, .32), (.52, .56), (.02, .70))): s.spot(f"crumb{k + 1}", x, .0, z)
s.add(lollies(), "right", (2.64, KH, KZ - .12)); s.add(fishbowl().size(1.12), "right", (2.40, KH, KZ + .06)); s.bone("fish", (2.40, KH + .10, KZ + .06)); s.add(fish(), "right", (2.40 + .06, KH + .10, KZ + .06), bone="fish"); s.add(fish("#f0c23a").size(.8), "right", (2.40 - .05, KH + .075, KZ + .02), yaw=200, bone="fish")
s.add(turned([(.035, 0), (.035, .34)], 14, c="#c9a878", kind="paper").turn(0, 0, 90).move(.17, .06, 0) + box(.40, .02, .12, .004, c=IRON, kind="metal", base=True), "right", (3.66, KH, KZ - .20)); s.add(turned([(.03, 0), (.036, .03), (.03, .06)], 10, c="#c0483a", kind="rope"), "right", (3.14, KH, KZ - .18)); P("crock2", (2.86, KH, KZ - .14), 0, .9, None, "right"); [s.add(tube([(0, 0, 0), (rnd(-.05, .05), .17, rnd(-.03, .03))], .003, 4, c), "right", (2.86, KH + .06, KZ - .14)) for c in (RED, MUSTARD, BLUE)]
SX, SW = 2.98, 2.06; LEV = (.50, .95, 1.40, 1.85); s.add(shelf_unit(SW, LEV), "right", (SX, 0, Z0 + .03)); zf = Z0 + .19; solid(SX, Z0 + .16, hx=SW / 2, hz=.17, y1=2.6)
def stock(x0, x1, y, items, dz=0.):
    """Things in a row: (name, width, size, tint)."""
    tot = sum(i[1] * i[2] for i in items); g = (x1 - x0 - tot) / (len(items) + 1); x = x0
    for n, w, k, t in items: x += g + w * k / 2; P(n, (x, y, zf + rnd(-.015, .02) + dz), rnd(-9, 9), k * rnd(.97, 1.03), t, "right"); x += w * k / 2
L0, LM, L1 = SX - SW / 2 + .02, SX, SX + SW / 2 - .02; c = lambda l: vary(pick(l), .1, .03)
stock(L0, LM, .50, [("bagB", .19, 1.15, None), ("bagC", .17, 1.2, None), ("bagS", .16, 1.2, None), ("carton2", .26, 1, "#d9c49a")]); stock(LM, L1, .50, [("carton2", .26, 1, "#b8a07a"), ("bagF", .15, 1.3, None), ("bagB", .19, 1.1, "#c98a5a"), ("carton", .2, 1, "#c9a86a")])
stock(L0, LM, .95, [("jarD", .15, 1.12, SWEETS[k]) for k in (0, 1, 3, 4, 5)]); stock(LM, L1, .95, [("jarB", .15, 1.15, SWEETS[k]) for k in (9, 6, 2, 7, 8)])
stock(L0, LM, 1.40, [("bagC", .17, 1, None), ("bagF", .15, 1.05, None), ("tin2", .10, 1.1, "#c0483a"), ("tin2", .10, 1.1, "#3f7fa8"), ("bagS", .16, 1, None)])
for r, n in enumerate((5, 4, 3)):
    for i in range(n): P("wool", (LM + .10 + .09 * r + i * .185, 1.40 + r * .125, zf + .02 + rnd(-.01, .01)), rnd(0, 360), 1.55, CLOTHS[(i * 2 + r * 3) % 9], "right")
stock(L0, LM, 1.85, [("jarA", .11, 1.2, SWEETS[3]), ("crock", .14, 1, "#e6dcc4"), ("bottle", .07, 1.2, "#7fb890"), ("bottle", .07, 1.35, "#d9a24a"), ("jarC", .10, 1.2, SWEETS[0]), ("crock2", .11, 1.1, "#e8c89a"), ("bottle", .07, 1.1, "#8fa8d0"), ("jarA", .11, 1.1, SWEETS[8])]); stock(LM, L1, 1.85, [("bear", .15, 1.1, None), ("ball", .15, 1, None), ("rabbit", .15, 1.05, None), ("top", .12, 1.1, None), ("cat", .15, 1.05, None)])
stock(L0, L1, 2.46, [("basket", .30, 1, None), ("carton2", .26, .95, "#c9667a"), ("boat", .33, 1.0, None), ("basket", .30, .9, None), ("carton", .2, 1.1, "#5fa0a8"), ("train", .13, 1.4, None)], -.06)
DX = 4.47; body, D24 = drawers(); s.add(body, "right", (DX, 0, Z0 + .03)); solid(DX, Z0 + .2, hx=.42, hz=.2, y1=2)
for k, (m, at) in enumerate(D24): s.bone(f"drawer{k}", (DX + at[0], at[1], Z0 + .03 + at[2])); s.add(m, "right", (DX, 0, Z0 + .03), bone=f"drawer{k}")
s.spot("drawers", DX - .05, 0, -2.70, 180); s.add(globe(), "right", (DX + .18, 1.945, Z0 + .22)); s.add(plush("bear", "#8a5a3a").size(1.2), "right", (DX - .2, 1.945, Z0 + .22), yaw=12)
s.bone("lamp", (3.36, 2.9, KZ + .06)); s.add(pendant("#3f7a5a", .235, .72), "right", (3.36, 1.93, KZ + .06), bone="lamp"); s.lamp("lamps", (3.36, 1.93, KZ + .06), 1.5, .05)

# --- Parrot, food ------------------------------------------------------------------------------------
s.add(perch(), "right", (4.36 + E, 0, -.72), yaw=-28); solid(4.36 + E, -.72, .26, y1=1.2); s.spot("kaptajn", 4.36 + E, 1.195, -.72, -32); s.spot("kaptajnView", 3.62 + E, 0, -.42, 118)
for x, z, r, h in ((4.60 + E, .02, .25, .60), (4.10 + E, .14, .23, .52)): s.add(barrel(r, h), "right", (x, 0, z)); solid(x, z, r, y1=h)
for k in range(13): a = k * 2.4; e = .16 * ((k + .5) / 13) ** .5; P("carrot", (4.10 + E + sin(a) * e, .36 + .05 * (1 - e / .16), .14 + cos(a) * e), 0, rnd(.95, 1.15), None, "right", turn=(rnd(-24, 24), rnd(0, 360), rnd(-24, 24)))
s.add(turned([(.20, .50), (.1, .55), (0, .565)], 14, c="#b5814a", cap=False).wobble(.02, 22).mottle(.5, 70), "right", (4.60 + E, 0, .02)); s.add(scoop().turn(-22, 120), "right", (4.62 + E, .56, .06))
s.add(sack(.18, .40, "#c2a06c", "#e0c060", icon=10), "right", (4.66 + E, 0, .50), yaw=-62); s.add(sack(.15, .33, "#a87f58", "#8f6a3a", icon=1), "right", (4.32 + E, 0, .56), yaw=-40); solid(4.62 + E, .50, .2, y1=.4); solid(4.32 + E, .56, .16, y1=.33); s.spot("food", 3.62 + E, 0, .22, 92)
s.add(box(1.30, .03, .22, .008, (4, 1, 1), c=HONEY, gloss=.35, base=True) + join([cutout([(0, 0), (.17, 0), (.16, -.03), (.05, -.08), (0, -.18)], .025, .004, c="#3a6a96", kind="paint").turn(0, -90).move(x, 0, -.10) for x in (-.5, 0, .5)]), "right", (X1 - .13, 1.22, .10), yaw=-90)
for k, cc in enumerate(("#c0483a", "#e0a83a", "#5f9a5a", "#3f86a8", "#8a5a9a", "#e07a9a")): P("bowl", (X1 - .14, 1.25, -.44 + k * .21), 0, 1.02, cc, "right"); 
for k, z in enumerate((-.32, -.08, .16, .40)): s.add(tube([(X1, 1.12, z), (X1 - .06, 1.12, z), (X1 - .07, 1.15, z)], .007, 5, BRASS, "metal"), "right"); s.add(tube(curve([(X1 - .06, 1.12, z), (X1 - .05, .92, z - .05), (X1 - .05, .80, z), (X1 - .05, .92, z + .05), (X1 - .06, 1.12, z + .004)], .06), .008, 5, ["#b8433a", "#3f7fa8", "#d59a2c", "#5f8f4a"][k], "rope"), "right")

# --- Guinea pigs, rabbit ----------------------------------------------------------------------------
GX, GZ = 4.36 + E, 1.72; s.add(table(1.24, .86, .46, "#a8743f"), "right", (GX, 0, GZ), yaw=-90); s.add(castle(), "right", (GX, .46, GZ), yaw=-90); solid(GX, GZ, hx=.45, hz=.64, y1=.6); s.spot("pip", 4.10 + E, .535, 1.42, -78); s.spot("pop", 4.08 + E, .535, 1.98, -100); s.spot("castle", 3.40 + E, 0, GZ, 90)
NX, NZ = 3.32, 3.06; g = [picket(1.98, .38).move(NX, 0, NZ - .58), picket(1.98, .30).move(NX, 0, NZ + .60)] + [picket(1.10, .38).turn(0, 90).move(NX + sx * 1.0, 0, NZ) for sx in (-1, 1)] + [fencepost(.44).move(NX + sx * 1.0, 0, NZ + sz) for sx in (-1, 1) for sz in (-.58, .60)]; s.add(join(g), "front_low")
for sx in (-1, 1): solid(NX + sx * 1.0, NZ, hx=.05, hz=.6, y1=.42)
solid(NX, NZ - .58, hx=1.0, hz=.05, y1=.42); solid(NX, NZ + .60, hx=1.0, hz=.05, y1=.42)
s.add(hutch(), "front_low", (4.02, 0, 3.10), yaw=-62); solid(4.02, 3.10, hx=.42, hz=.32, yaw=-62, y1=.8); s.add(sheet([[(x, .012 + .012 * noise(np.array([[x, 0, z]]), 5, 9)[0], z) for z in np.linspace(-.54, .54, 7)] for x in np.linspace(-.96, .96, 11)], c="#cfa956", kind="straw", two=False), "front_low", (NX, 0, NZ)); [s.add(tuft(34, .24, .03, .13, "#dcb968"), "front_low", (NX + x, .015, NZ + z)) for x, z in ((-.6, -.2), (-.1, .25), (-.7, .32), (.0, -.3), (.35, .2))]
s.add(cabbage(.095), "front_low", (2.62, .02, 3.36)); s.add(bowl(.10, .05, "#3f86a8", "#8fc4d4"), "front_low", (2.70, .015, 2.74)); P("carrot", (2.98, .035, 3.40), 0, 1.1, None, "front_low", turn=(84, 60, 0)); P("carrot", (3.10, .035, 3.36), 0, 1.0, None, "front_low", turn=(86, 100, 0)); s.spot("nulle", 3.16, .03, 3.02, -165); s.spot("nulleView", 2.92, 0, 2.02, 12)

# --- Rug, hatch ---------------------------------------------------------------------------------------
RX, RZ = -.35, .75; s.add(rug(), "rug", (RX, .003, RZ), ghost=True); [s.spot(f"bump{k + 1}", RX + x, .03, RZ + z) for k, (x, z) in enumerate(((-.37, .23), (.37, .23), (0, -.41)))]; hz = (HOLE[2] + HOLE[3]) / 2; hx = (HOLE[0] + HOLE[1]) / 2
g = [box(HOLE[1] - HOLE[0] - .06, .03, .09, .006, (3, 1, 1), c="#8a5730", at=(hx, -.045, z)) for z in (HOLE[2] + .16, hz, HOLE[3] - .16)] + [box(.05, .012, .42, .004, c=IRON, kind="metal", at=(x, .012, HOLE[2] + .22)) for x in (HOLE[0] + .2, HOLE[1] - .2)] + [tube([(hx + cos(a) * .06, .020, HOLE[3] - .16 + sin(a) * .06) for a in np.linspace(0, 2 * pi, 17)[:-1]], .009, 6, IRON, "metal", closed=True), box(.05, .012, .05, .003, c=IRON, kind="metal", at=(hx, .012, HOLE[3] - .22))]
s.add(join(g), "hatch", bone="hatch", ghost=True)
SHAFT = -1.9; o = dict(c="#8a6a4a", kind="wood"); w2, d2 = HOLE[1] - HOLE[0], HOLE[3] - HOLE[2]
for (a, b, n) in (((HOLE[0], HOLE[2]), (HOLE[1], HOLE[2]), 5), ((HOLE[0], HOLE[3]), (HOLE[0], HOLE[2]), 5), ((HOLE[1], HOLE[2]), (HOLE[1], HOLE[3]), 5), ((HOLE[1], HOLE[3]), (HOLE[0], HOLE[3]), 5)):
    a, b = np.array(a), np.array(b); d = (b - a); q = sheet([[(a[0] + d[0] * u, y, a[1] + d[1] * u) for u in np.linspace(0, 1, 6)] for y in np.linspace(SHAFT, -.03, 8)], c="#9a7a58", kind="stone", two=False); q.v += noise(q.v, 4, 3)[:, None] * .02 * (q.v[:, 1:2] < -.1); s.add(q.crease(60), "shaft", ghost=True)
import caves
def way_down():
    """Old stones, curling roots, glowing things and the beginning of the slide."""
    dice = kit.R.bit_generator.state # nothing here may change the dice of the rest of the room
    for r in range(7):
        y = -.05 - .235 * (r + .5); x = HOLE[0] - .02 - (r % 2) * .13
        while x < HOLE[1] - .02: w = rnd(.22, .36); e = min(x + w, HOLE[1] + .01); b = max(x, HOLE[0] - .01); s.add(box(e - b - .02, .215, .09 + rnd(0, .05), .028, c=vary("#a3917c", .13, .02), kind="stone").wobble(.012, 5), "shaft", ((b + e) / 2, y + rnd(-.006, .006), HOLE[2] + .03), ghost=True) if e - b > .08 else None; x += w
    for sg, ex in ((-1, HOLE[0]), (1, HOLE[1])):
        for r in range(7): z = HOLE[2] + .18 + (r % 2) * .10; [s.add(box(.07, .215, .30, .025, c=vary("#a3917c", .13, .02), kind="stone").wobble(.012, 5), "shaft", (ex - sg * .015, -.05 - .235 * (r + .5), z + k * .32), ghost=True) for k in range(3)]
    for P, r0 in (([(-.86, .02, .25), (-.70, -.10, .30), (-.62, -.32, .29), (-.74, -.62, .34), (-.66, -1.1, .31)], .034), ([(-.90, -.02, .42), (-.80, -.22, .42), (-.84, -.55, .40), (-.76, -.9, .46)], .026), ([(.18, .0, .28), (.05, -.12, .31), (.02, -.40, .29), (.12, -.75, .33), (.04, -1.2, .30)], .036), ([(-.30, -.02, .24), (-.24, -.17, .30), (-.36, -.34, .28), (-.30, -.50, .32)], .018)): s.add(caves.root(P, [r0, r0 * .8, r0 * .55, r0 * .3], 6, .07, moss=.5), "shaft", ghost=True)
    for x, y, z, k, yaw, tilt in ((-.50, -.27, .33, "c", 20, 58), (-.08, -.52, .33, "c", -40, 52), (-.17, -.17, .33, "m", 0, 35), (-.82, -.44, .37, "m", 60, 35), (.08, -.30, .36, "m", 200, 30)): m = caves.crystals(5, .17, .026) if k == "c" else caves.shroomlet(4, .026, .07, "#8ff0d8", 13); s.add(m.turn(tilt, 0, 0), "shaft", (x, y, z), yaw=0, ghost=True)
    sl = [(hx, SHAFT + .62, HOLE[2] + .30), (hx, SHAFT + .50, HOLE[2] + .55), (hx + .02, SHAFT + .16, HOLE[2] + .85)]; prof = [(-.34, .20), (-.32, .06), (-.20, 0), (0, -.02), (.20, 0), (.32, .06), (.34, .20)]; m = sheet([[(p[0] + a, p[1] + b, p[2]) for a, b in prof] for p in sl][::-1], c="#d8954a", kind="wood", gloss=.6); s.add(m if m.n[:, 1].mean() > 0 else m.flip(), "shaft", ghost=True)
    kit.R.bit_generator.state = dice
way_down()
s.add(join([tube([(hx + sx * .20, SHAFT, HOLE[3] - .12), (hx + sx * .20, -.05, HOLE[3] - .10)], .022, 7, "#b98a50", "wood") for sx in (-1, 1)] + [tube([(hx - .22, y, HOLE[3] - .11), (hx + .22, y, HOLE[3] - .11)], .017, 7, "#c99a5e", "wood") for y in np.arange(SHAFT + .15, -.1, .26)]), "shaft", ghost=True)
s.lamp("hatch", (hx, -.95, hz + .05), 1.5, .16); s.spot("hatch", hx, 0, HOLE[3] + .42, 180); s.spot("hatchDown", hx, -1.2, hz + .1, 180); s.spot("rug", RX, .03, RZ, 0); s.spot("centre", .9, 0, .6, 0)

# --- On the walls --------------------------------------------------------------------------------------
def hang(m, x, y, z, yaw, chunk="shell", tilt=0): s.add(m.turn(0, 0, tilt), chunk, (x, y, z), yaw=yaw)
hang(framed("map", .62, .60, HONEY, .035), X0 + .025, 1.62, -.62, 90); hang(framed("sol", .27, .27, "#c0483a"), X0 + .025, 1.92, .32, 90, tilt=2); hang(taped("muffin", .26), X0 + .018, 1.60, -1.62, 90, tilt=-3); hang(framed("boble", .24, .24, "#3f86a8"), X0 + .025, 2.16, -1.62, 90, tilt=1.5); hang(taped("prut", .24), X0 + .018, 2.05, 2.36, 90, tilt=3); hang(framed("fnug", .27, .27, "#e6dcc4"), X0 + .025, 1.92, 2.82, 90, tilt=-2)
hang(framed("georg", .34, .34, "#8a5a30", .034, mat=.03), X1 - .025, 1.62, .10, -90, tilt=-1.5); hang(taped("mos", .27, "#b8433a"), X1 - .018, 1.58, 1.62, -90, tilt=3); hang(taped("party", .29, "#d59a2c"), X1 - .018, 1.90, 2.04, -90, tilt=-2); hang(framed("hill", .28, .28, "#5f8f4a"), X1 - .025, 1.52, 2.52, -90, tilt=1.5); hang(taped("horn", .27, "#3f7fa8"), X1 - .018, 1.92, 1.44, -90, tilt=2.5)
s.spot("drawing", X1 - .05, 1.82, .10, -90); s.spot("drawingView", 3.30 + E, 0, .30, 90) # alone on the wall over the bowls, well clear of the posts at -1.3 and 1.15
hang(join([box(.42, .02, .13, .005, (2, 1, 1), c=HONEY, base=True), candle(.11, .016).move(-.14, .02, .07), crock(.04, .07, "#8fbcc4").move(.02, .02, .07), candle(.08, .016).move(.14, .02, .07)]), X1 - .01, 1.38, 3.02, -90); s.lamp("lamps", (X1 - .12, 1.6, 3.02), .10, .03); hang(lantern(BRASS, .28, .085, 3), X1 - .16, 1.78, -.98, 0); s.add(tube(curve([(X1, 2.24, -.98), (X1 - .10, 2.26, -.98), (X1 - .16, 2.18, -.98), (X1 - .16, 2.12, -.98)], .05), .008, 6, IRON, "metal"), "shell"); s.lamp("lamps", (X1 - .22, 1.92, -.98), .16, .03)
s.add(bunting((X1 - .06, 2.55, -1.25), (X1 - .06, 2.55, 3.6), .20, colours=(RED, CREAM)), "shell"); s.add(bunting((X0 + .06, 2.62, 3.6), (X0 + .06, 2.62, -2.5), .16), "shell")

# --- The beam with everything that hangs ---------------------------------------------------------------
HZ, HY = -2.86, 2.62; s.add(beam((X0, HY, HZ), (X1, HY, HZ), .15, .16, .02, 20, c="#7a5230", wonk=.012), "hang")
def hook(x, l=.05): s.add(tube([(x, HY - .08, HZ), (x, HY - .08 - l, HZ), (x + .012, HY - .10 - l, HZ)], .004, 4, IRON, "metal"), "hang"); return HY - .09 - l
for k, (x, n, sz) in enumerate(((-2.30, "herb1", 1.05), (-1.92, "herb2", 1.0), (-1.52, "herb3", .95), (.62, "herb2", 1.05), (1.0, "herb1", 1.0), (4.62, "herb3", 1.05), (4.30, "herb1", .9))): P(n, (x, hook(x), HZ), rnd(0, 360), sz, None, "hang")
for x, r in ((-3.72, .13), (-3.36, .11), (-3.04, .095)): y = hook(x, .02); P("pan", (x, y - r * 2 - .10, HZ), 0, r / .12, None, "hang", turn=(90, 0, rnd(-5, 5)))
for x, k, c in ((1.62, 1.15, None), (2.16, .95, None), (4.0, 1.1, None)): y = hook(x, .10); P("basket", (x, y - .36 * k + .06, HZ), rnd(0, 180), 1.2 * k, None, "hang"); s.add(tube([(x, y + .02, HZ), (x, y - .0, HZ)], .004, 3, "#d8c08a"), "hang")
s.add(bush(20, .16, .15, "#7fa04a", .08, .04, flower="#e07a9a") + ivy([(.08, .02, .08), (.18, -.12, .12), (.16, -.36, .12)], 14, .05), "hang", (1.62, HY - .43, HZ)); x = -.1
s.add(join([orb((.034, .03, .034), 9, 6, "#c98a4e", gloss=.45, at=(.028 * cos(k * 2.4), -.05 - k * .034, .028 * sin(k * 2.4))) for k in range(11)] + [tube([(0, 0, 0), (0, -.44, 0)], .006, 4, "#d8c08a", "rope")]), "hang", (2.62, hook(2.62), HZ)); s.add(join([orb((.026, .022, .026), 8, 5, "#e6dcc4", gloss=.3, at=(.022 * cos(k * 2.4), -.05 - k * .028, .022 * sin(k * 2.4))) for k in range(11)] + [tube([(0, 0, 0), (0, -.36, 0)], .006, 4, "#d8c08a", "rope")]), "hang", (2.92, hook(2.92), HZ))
s.add(lantern(COPPER, .27, .085, 3), "hang", (.24, hook(.24, .02) - .33, HZ)); s.lamp("lamps", (.24, 2.24, HZ), .16, .03)

# --- Fairy lights: along the beam, round the window, over the shelves ----------------------------------
FL = []
def lights(pts, chunk="hang", **o): m, at = fairy(pts, **o); s.add(m, chunk); FL.extend(at)
sag = lambda a, b, n, d, z0, z1: [(a + (b - a) * t, HY - .02 - d * abs(sin(t * n * pi)), z0 + (z1 - z0) * t) for t in np.linspace(0, 1, n * 4 + 1)]
lights(sag(X0 + .15, OLD - .15, 9, .17, HZ + .10, HZ + .10), every=.25); lights([(BAY[0] - .20, .55, Z0 + .10), (BAY[0] - .22, 1.6, Z0 + .10), (BAY[0] - .16, 2.60, Z0 + .10), (-1.1, 2.72, Z0 + .10), (BAY[1] + .14, 2.60, Z0 + .10), (BAY[1] + .17, 1.6, Z0 + .10), (BAY[1] + .15, .55, Z0 + .10)], every=.26); lights([(L0 - .02, 2.50, Z0 + .36), (SX - .5, 2.40, Z0 + .37), (SX, 2.48, Z0 + .37), (SX + .5, 2.40, Z0 + .37), (L1 + .02, 2.50, Z0 + .36)], "right", every=.2)
s.lamp("lamps", (-4.60, 1.57, -1.92), .75, .07); s.lamp("lamps", (-3.1, 1.95, Z0 + .72), .34, .06)

# --- December: a tree in the window, wreath, hearts, fir along the beam ----------------------------------
XF = []
def xm(m, at, yaw=0, fl=()):
    s.add(m, "xmas", at, yaw=yaw, ghost=True); a = np.radians(yaw)
    for x, y, z in fl: XF.append([round(float(v), 3) for v in (at[0] + x * cos(a) + z * sin(a), at[1] + y, at[2] - x * sin(a) + z * cos(a))])
m, fl = yuletree(1.26, .43); xm(m, (-1.1, .60, -4.18), 0, fl); xm(turned([(.13, 0), (.16, .20), (.145, .20), (.14, .17), (0, .17)], 14, c="#b8433a", kind="paint", gloss=.3) + bow(.15, "#efe6d2").move(0, .12, .165), (-1.1, .50, -4.18))
m, fl = wreath(.25); xm(m, (-.42, HY - .62, HZ), 20, fl)
g = [(x, HY + .06 + .03 * sin(x * 5), HZ + .085) for x in np.linspace(X0 + .3, OLD - .3, 40)]; xm(spruce(g, .055, 105, "#2f6a3c", .14, .075), (0, 0, 0)); [xm(bow(.17), (x, HY + .05, HZ + .15)) for x in (-3.9, -2.72, .80, 2.40, 3.6)]
[xm(heartbag(.060 + .008 * (k % 2)), (BAY[0] + .28 + k * .34, 2.20 - .04 * abs(3 - k), Z0 + .20), rnd(-14, 14)) for k in range(7)]; xm(flags([(X0 + .1, 2.30, -.9), (X0 + .5, 2.12, -1.6), (-3.55, 2.22, -2.75)], .075, .13), (0, 0, 0)); xm(flags([(X1 - .1, 2.35, 2.6), (X1 - .22, 2.10, 1.3), (X1 - .1, 2.35, .1)], .075, .13), (0, 0, 0))
[xm(stocking(c), (x, .74, CZ + .10), 0) for x, c in ((-3.52, "#c8322c"), (-3.18, "#3f7a5a"), (-2.84, "#3f74a8"))]
for x, z, w, h, d, c, r, yaw in ((-1.62, -3.36, .30, .20, .24, "#c8322c", "#efe6d2", 12), (-1.24, -3.28, .22, .14, .20, "#3f7a5a", "#e8c25a", -18), (-1.60, -3.38, .18, .12, .15, "#e8c25a", "#c8322c", 30), (-.86, -3.36, .26, .26, .22, "#4f6fa8", "#efe6d2", 6)): xm(parcel(w, h, d, c, r), (x, .20 if (x, z) == (-1.60, -3.38) else 0, z), yaw)
xm(spruce([(1.12 + sin(a) * .17, 1.60 + cos(a) * .17, 0) for a in np.linspace(0, 2 * pi, 15)], .032, 210, "#2f6a3c", .06, .045) + bow(.13).move(1.12, 1.45, .045), (0, 0, Z0 + .085))
s.lamp("tree", (-1.1, 1.25, -3.72), .55, .10); s.lamp("tree", (-.42, HY - .40, HZ), .30, .08); s.meta["xmasFlames"] = XF

# --- The stairs up to the house: every step has a colour and a note of its own ----------------------------
dice = kit.R.bit_generator.state; kit.R.bit_generator.state = np.random.default_rng(21).bit_generator.state  # all of the above stays as it was
x = OLD; more = []
while x < X1 - .01:
    w = min(rnd(.19, .27), X1 - x); w = X1 - x if X1 - x - w < .1 else w; j = rnd(-2.2, 2.4); more += [board(x, x + w, Z0, j), board(x, x + w, j, Z1)]; x += w
s.add(join(more), "floor")
s.add(join([post(4.985, Z0 + .02), post(6.42, Z0 + .02)]), "shell"); [s.add(beam((x, H - .16, z0), (x, H - .16, Z1), .17, .20, .022, c=vary("#7a5230", .06), wonk=.015), "roof") for x, z0 in ((4.95, Z0), (6.5, WELL[2] - .02))]
lights(sag(OLD - .15, X1 - .15, 3, .17, HZ + .10, HZ + .10), every=.25)
STEPS, S0, RUN = 14, 5.0, .175; RISE = H / STEPS; SA, SB = Z0 + .03, -2.93; SM = (SA + SB) / 2; SD = SB - SA
RAINBOW = ["#c9423a", "#d8662f", "#e08f2e", "#e6b93a", "#b9bb45", "#7fae4c", "#4d9a5a", "#3f9a8a", "#3f8fb0", "#4a74b0", "#6a62ae", "#8d58a6", "#b4559a", "#c94f78"]
arch = lambda x: 1.06 + .13 * (1 - min(1, abs(x - 6.75) / .52) ** 2.4) if 6.23 < x < 7.27 else 0.
sq = dict(kind="paint", par=.75, gloss=.28)
def invite(x0, xr, zf, y0, y1, c, grow=0.):
    """The two lowest steps go round the post: one can step up from the front as well."""
    a = np.linspace(0, pi / 2, 9); px = 5.32; q = [(x0 - grow, SA), (x0 - grow, SB)] + [(px - (px - x0 + grow) * cos(t), SB + (zf - SB + grow) * sin(t)) for t in a[1:]] + [(px + (xr - px + grow) * sin(t), SB + (zf - SB + grow) * cos(t)) for t in a[1:]] + [(xr + grow, SA)]
    return flat(q, y1 - y0, (y0 + y1) / 2, c=c, kind="paint", par=.75, gloss=.28)
SHAPES = ((4.90, 5.66, -2.42), (5.10, 5.54, -2.66)); bal = turned(soft([(.016, 0), (.012, .10), (.017, .30), (.022, .42), (.013, .56), (.012, .74)], 12), 8, c="#e6dcc4", kind="paint", par=.5, gloss=.3); s.proto("bal", bal)
rail = lambda x: (x - S0) / RUN * RISE + RISE * .5 + .80
for k, c in enumerate(RAINBOW):
    x, y = S0 + k * RUN, (k + 1) * RISE; s.bone(f"step{k}", (x + RUN / 2, y, SM)); wood = vary("#b9834a", .07, .012)
    if k < 2: x0, xr, zf = SHAPES[k]; s.add(invite(x0, xr, zf, k * RISE - .002, y - .034, c), "stairs"); t = invite(x0, xr, zf, y - .036, y, wood, .022).kind("wood", .45, .5); t.uv = t.v[:, [2, 0]].copy(); s.add(t, "stairs", bone=f"step{k}"); continue
    s.add(box(RUN + .034, .036, SD + .05, .010, (1, 1, 4), c=wood, gloss=.45, par=.5, at=(x + RUN / 2 - .015, y - .018, SM + .02)), "stairs", bone=f"step{k}")
    s.add(box(.022, RISE - .034, SD, .003, (1, 1, 3), c=c, at=(x + .012, y - .034 - (RISE - .034) / 2, SM), **sq), "stairs")
    a = arch(x + RUN / 2); q = box(RUN - .006, y - .034 - a, .034, .006, (1, 4, 1), c=vary(c, .05, .01), at=(x + RUN / 2, a, SB - .004), base=True, **sq)
    if a: q.v[:, 1] += np.where(q.v[:, 1] < a + .05, np.array([arch(v) or 1.06 for v in q.v[:, 0]]) - a, 0); q.crease(50)
    s.add(q, "stairs"); my = (max(a, .10) + y) / 2 if k > 2 else y - .24
    s.add(cutout([star(.042), heart(.038), disc(.030), star(.040, 6, .62)][k % 4], .008, .002, c="#efe3c8", kind="paint", par=.4, gloss=.25), "stairs", (x + RUN / 2, my, SB + .015))
    if rail(x + RUN / 2) < H - .02 and k % 2 == 0: P("bal", (x + RUN / 2, y, SB + .012), 0, (1, (rail(x + RUN / 2) - .02 - y) / .74, 1), None, "stairs")
xe = S0 + (H - .03 - .80 - RISE * .5) / RISE * RUN; s.add(beam((5.30, rail(5.30), SB + .012), (xe, rail(xe), SB + .012), .062, .046, .018, 10, c=HONEY, gloss=.5, wonk=.0), "stairs"); s.add(beam((xe + .02, (xe - S0) / RUN * RISE, SB + .012), (xe + .02, H, SB + .012), .075, .075, .014, 5, c=BLUE, kind="paint", par=1, gloss=.18, wonk=0), "stairs")
s.add(turned(soft([(.052, 0), (.052, .10), (.036, .14), (.040, .34), (.052, .46), (.034, .58), (.034, .66), (.056, .70), (.056, .73)], 22), 14, c="#3a6a96", kind="paint", par=.9, gloss=.3) + turned([(.080, .73), (.086, .745), (.080, .76), (0, .76)], 14, c="#e0b04c", kind="paint", gloss=.35), "stairs", (5.32, RISE * 2, SB)); s.add(lantern(BRASS, .26, .072, 3), "stairs", (5.32, RISE * 2 + .76, SB), yaw=18); s.lamp("lamps", (5.32, RISE * 2 + .90, SB + .02), .16, .03)
s.add(tube([(x, arch(x) - .006, SB + .016) for x in np.linspace(6.24, 7.26, 15)], .015, 7, "#efe3c8", "paint", .3), "stairs"); s.add(join([box(.03, 1.06, .04, .006, (1, 3, 1), c="#efe3c8", at=(x, 0, SB + .008), base=True, **sq) for x in (6.235, 7.265)]), "stairs")
# Under them: the best place in the shop to read, or to be a fox in
nook = dict(c="#8a5a34", kind="wood", gloss=.2); s.add(box(.02, 1.3, SD, .003, (1, 4, 3), at=(6.215, 0, SM), base=True, **nook) + box(.02, 1.3, SD, .003, (1, 4, 3), at=(7.285, 0, SM), base=True, **nook) + box(1.05, .02, SD, .003, (3, 1, 3), at=(6.75, 1.24, SM), **nook) + box(1.05, 1.24, .02, .003, (3, 4, 1), c="#6f8f9a", kind="paint", par=.6, at=(6.75, 0, SA - .012), base=True), "stairs")
s.add(pouf(.40, .15, "#c0483a", GINGHAM, seg=22).size(1.12, 1, .84), "stairs", (6.78, 0, SM + .03)); s.add(cushion(.36, .12, .36, "#e0b04c", DOTS, seg=7).turn(66, 0, 0), "stairs", (6.56, .27, SA + .16), yaw=14); s.add(cushion(.32, .11, .32, "#3f86a8", FLOWERS, seg=7).turn(64, 0, 6), "stairs", (6.94, .26, SA + .17), yaw=-16)
P("rabbit" if "rabbit" in s.protos else "cat", (7.10, .13, SM + .12), -26, 1.25, None, "stairs"); s.add(lantern(COPPER, .20, .06, 3), "stairs", (6.38, 0, SM + .24), yaw=30); s.lamp("lamps", (6.42, .20, SM + .22), .13, .03)
for k, (c, a) in enumerate((("#2f5f86", 12), ("#d59a2c", -10), ("#a93b2f", 6))): s.add(book(.036, .24, .17).color(c).turn(0, 0, 90).turn(0, a).move(.12, 0, 0), "stairs", (6.40, .02 + k * .038, SM - .06))
s.add(drape(.34, 1.08, 3, .035, "#5f8f6a", STRIPE, .4, ny=7, gather=.35, sway=-.05), "stairs", (6.36, .03, SB + .035))
# A sign that anybody can read: a house, and up
SG = (5.42, 2.14, HZ + .02); s.add(box(.62, .40, .030, .012, (4, 2, 1), c="#c08544", kind="wood", gloss=.35) + join([tube([(x, .19, 0), (x * .96, .40, 0)], .006, 5, "#d8c08a", "rope") for x in (-.24, .24)]), "stairs", SG)
sg = lambda poly, c, z=.020, x=0., y=0.: s.add(cutout(poly, .012, .003, c=c, kind="paint", par=.4, gloss=.3), "stairs", (SG[0] + x, SG[1] + y, SG[2] + z))
sg([(-.10, -.12), (.10, -.12), (.10, .03), (-.10, .03)], "#efe3c8", x=-.12); sg([(-.145, .02), (.145, .02), (.07, .135), (-.07, .135)], "#b5402f", .023, -.12); sg([(-.03, -.12), (.03, -.12), (.03, -.02), (0, .0), (-.03, -.02)], "#3a6a96", .027, -.12); [sg([(x - .022, -.045), (x + .022, -.045), (x + .022, -.005), (x - .022, -.005)], "#f0c24a", .027, -.12) for x in (-.066, .066)]
sg([(-.028, -.11), (.028, -.11), (.028, .02), (.075, .02), (0, .125), (-.075, .02), (-.028, .02)], "#4d8f5a", .021, .17)
for n, w, c, x, y, r in (("tulip", .20, "#c0483a", 5.62, 1.72, 2), ("moonpic", .20, "#3f86a8", 6.02, 2.16, -2)): hang(framed(n, w, None, c, .026), x, y, Z0 + .024, 0, "stairs", r)
# The way to them, and food for a whole month
def ragrug(L, w, colours, row=.075):
    """Woven from everybody's old clothes: a stripe of each."""
    n = round(L / row); m = sheet([[(x + .02 * sin(z * 3), .010 + .004 * sin(x * 11 + z * 5), z) for x in np.linspace(-w / 2, w / 2, 6)] for z in np.repeat(np.linspace(L / 2, -L / 2, n + 1), 2)[1:-1]], kind="knit", two=False); r = np.arange(len(m.v)); k = np.clip(((L / 2 - m.v[m.f].mean(1)[:, 2]) / row).astype(int), 0, n - 1)
    m = join([Mesh(m.v[m.f[k == i]].reshape(-1, 3), np.arange(3 * int((k == i).sum())).reshape(-1, 3), m.uv[m.f[k == i]].reshape(-1, 2), c=vary(pick(colours) if i % 3 else "#e6dcc4", .08, .02), kind="knit") for i in range(n)]); fr = [box(.012, .004, .07, .001, c="#e6dcc4", kind="rope", at=(x, .006, sz * (L / 2 + .03))) for x in np.linspace(-w / 2 + .02, w / 2 - .02, 15) for sz in (-1, 1)]; return m + join(fr)
s.add(ragrug(3.4, .78, ["#a8433a", "#3f7fa8", "#d59a2c", "#5f8f4a", "#8a5a9a", "#c9667a", "#2f7a74"]), "floor", (5.72, 0, -.35), yaw=2)
# Everybody's coats, where the draught from the stairs can dry them
def coat(c, h=.62, lining="#e6dcc4"):
    a = [(-.13, 0), (.13, 0), (.115, .66), (.20, .34), (.27, .38), (.17, .82), (.07, .93), (0, .90), (-.07, .93), (-.17, .82), (-.27, .38), (-.20, .34), (-.115, .66)]; m = cutout([(x * h * 1.25, y * h) for x, y in a], .085, .034, c=c, kind="cloth", gloss=.5); m.warp(lambda v: v + np.stack([0 * v[:, 0], 0 * v[:, 0], .016 * np.sin(v[:, 0] * 38) * (1 - v[:, 1] / h)], 1), 50)
    return m + cutout([(-.055 * h, .80 * h), (.055 * h, .80 * h), (.075 * h, 1.02 * h), (0, 1.13 * h), (-.075 * h, 1.02 * h)], .10, .04, c=shade(c, .92), kind="cloth", gloss=.5).move(0, 0, .012) + join([orb((.013, .013, .006), 7, 4, lining, gloss=.6, at=(.012, y * h, .046)) for y in (.22, .42, .62)])
s.add(box(1.36, .10, .026, .008, (6, 1, 1), c="#5f8f6a", kind="paint", par=.8, gloss=.25).turn(0, -90).move(X1 - .014, 1.56, -2.34) + join([tube([(X1 - .02, 1.56, z), (X1 - .09, 1.55, z), (X1 - .115, 1.59, z)], .011, 6, BRASS, "metal") + orb(.017, 7, 5, BRASS, "metal", at=(X1 - .117, 1.597, z)) for z in np.linspace(-2.90, -1.78, 5)]), "stairs")
for z, c, h in ((-2.90, "#e2b22c", .58), (-2.62, "#4d8f7a", .92), (-2.34, "#c0483a", .54), (-1.78, "#6a7fb0", .60)): s.add(coat(c, h), "stairs", (X1 - .115, 1.56 - 1.0 * h, z), yaw=-90 + rnd(-6, 6))
s.add(tube([(0, 0, 0), (.02, .62, 0)], .010, 6, HONEY, "wood") + turned(soft([(.018, .06), (.050, .30), (.030, .54), (.012, .62)], 9), 10, c="#3f7fa8", kind="cloth", gloss=.4) + tube(curve([(.02, .62, 0), (.02, .74, 0), (.05, .78, 0), (.085, .75, 0)], .03), .012, 6, "#8a5730", "wood"), "stairs", (X1 - .14, 0, -1.62), yaw=20)
for k, (c, z, kk) in enumerate((("#e2b22c", -2.86, .80), ("#e2b22c", -2.74, .80), ("#4d8f7a", -2.56, 1.2), ("#4d8f7a", -2.40, 1.2), ("#c0483a", -2.20, .72), ("#c0483a", -2.09, .72))): P("boot", (X1 - .20 - .03 * (k % 2), 0, z), -96 + rnd(-9, 9), kk, c, "stairs")
for x, z, r, h, c, f, i, yaw in ((7.34, 3.18, .22, .46, "#c2a06c", "#e0c060", 10, 150), (6.86, 3.32, .19, .40, "#a87f58", "#8f6a3a", 1, 190), (7.40, 2.72, .17, .36, "#b9986a", "#d98f4a", 0, 120)): s.add(sack(r, h, c, f, icon=i), "front_low", (x, 0, z), yaw=yaw); solid(x, z, r, y1=h)
kit.R.bit_generator.state = dice
# What there is to see through the opening in the ceiling: only from inside, when the ceiling is there
up = 1.25; w0, w1, wz = WELL; s.add(plaster(w1 - w0, up, c="#e9dcc0").move(w0, H, Z0), "roof"); s.add(plaster(wz - Z0, up, c="#e9dcc0").turn(0, 90).move(w0, H, wz), "roof"); s.add(plaster(wz - Z0, up, c="#e9dcc0").turn(0, -90).move(w1, H, Z0), "roof"); s.add(plaster(w1 - w0, up, c="#e9dcc0").turn(0, 180).move(w1, H, wz), "roof"); s.add(plaster(w1 - w0, wz - Z0, c="#f0e2c4").turn(90).move(w0, H + up, Z0), "roof")
s.pane("stairs", ((w0 + w1) / 2, H + up - .03, (Z0 + wz) / 2), (0, -1, 0), ((w1 - w0) / 2, 0, 0), (0, 0, (wz - Z0) / 2), 4 * (w1 - w0) * (wz - Z0) / 4 / np.pi * 3.2 * 2.2)
solid((5.38 + 7.5) / 2, SB, hx=(7.5 - 5.38) / 2, hz=.05, y1=3.2); s.spot("stairs", 5.02, 0, -2.18, 180); s.spot("stairUp", S0 + 8.2 * RUN, RISE * 8.6, SM, 90); s.spot("stairFoot", 4.98, 0, -3.02, 90)
s.meta["fairy"] = [[round(float(v), 3) for v in q] for q in FL]; [s.lamp("lamps", q[:3], .045, .02) for q in FL[::3]]
s.meta["stairs"] = dict(n=STEPS, x=S0, run=RUN, rise=round(RISE, 5), z0=round(SA, 3), z1=SB, post=5.32, low=[list(q) for q in SHAPES]); s.meta["x1"] = X1

# --- Walls to bump into ------------------------------------------------------------------------------------
for a, b, z in ((X0 - .3, BAY[0], Z0 - .12), (BAY[1], X1 + .3, Z0 - .12), (X0 - .3, X1 + .3, Z1 + .12)): solid((a + b) / 2, z, hx=(b - a) / 2, hz=.14, y1=3)
for x in (X0 - .12, X1 + .12): solid(x, 0, hx=.14, hz=Z1 + .3, y1=3)
solid(-1.1, Z0 - .43, hx=1.3, hz=.53, y1=.48); solid(-1.1, Z0 - 1.02, hx=1.3, hz=.12, y1=3); solid(BAY[0] - .1, Z0 - .5, hx=.12, hz=.5, y1=3); solid(BAY[1] + .1, Z0 - .5, hx=.12, hz=.5, y1=3)

# --- Traces of the inhabitants --------------------------------------------------------------------------
path = curve([(1.15, 0, -2.9), (.9, 0, -2.2), (.2, 0, -1.9), (-.9, 0, -2.0), (-1.9, 0, -2.3), (-2.5, 0, -2.6)], .19)
for i, p in enumerate(path[:-1]): d = path[i + 1] - p; a = np.degrees(np.arctan2(d[0], d[2])) + 180; n = np.array([d[2], 0, -d[0]]) / (np.linalg.norm(d) + 1e-6) * (.045 if i % 2 else -.045); P("paw", (p[0] + n[0], .0035, p[2] + n[2]), a, rnd(.9, 1.1), None, "floor")
s.spot("door", 1.12, 0, -3.12, 180); s.spot("doorIn", 1.12, 0, -2.35, 0); s.spot("doorOut", 1.12, 0, -4.7, 0); s.spot("cuckoo", .445, 2.0, Z0 + .2)

s.pane("fill", (0, 2.84, .1), (0, -1, 0), (4.9, 0, 0), (0, 0, 3.6), 4 * 4.9 * 3.6 / np.pi * 3.2); s.pane("fill", (OLD + E / 2, 2.84, .5), (0, -1, 0), (E / 2 - .1, 0, 0), (0, 0, 3.2), 4 * (E / 2 - .1) * 3.2 / np.pi * 3.2)
# --- Light --------------------------------------------------------------------------------------------
s.sun("sun", (-.25, .42, -.87), 3.0); s.lamp("stove", (-3.92, .52, -2.60), .42, .08); s.lamp("stove", (-4.27, .5, -3.06), .0001, .01)
s.pane("door", ((dx0 + dx1) / 2, dh / 2, Z0 - .12), (0, 0, 1), (dw / 2, 0, 0), (0, dh / 2, 0), 4 * (dw / 2) * (dh / 2) / np.pi * 3.2)
s.probes(np.linspace(-4.2, X1 - .8, 12), np.linspace(-3.2, 3.2, 7)); s.meta.update(door=[dx0, dx1, dh], z0=Z0, pendant=[3.36, 1.93, KZ + .06], reading=[-4.60, 1.57, -1.92], flames=[[round(float(v), 3) for v in q] for q in ((LX - .47, .27, LZ - .06), (X1 - .16, 1.9, -.98), (.24, 2.22, HZ), (X1 - .10, 1.54, 2.88), (X1 - .10, 1.51, 3.16), (5.32, RISE * 2 + .90, SB + .02), (6.42, .17, SM + .22))])
def lenses(step=.8):
    """Everywhere a lens can be: the room, and in front of it, looking in as into a doll's house."""
    dice = np.random.default_rng(3); g = np.stack(np.meshgrid(np.arange(-4.7, X1 - .2, step), np.concatenate([np.arange(.15, 3, .55), np.arange(3.4, 7.2, .9)]), np.arange(-3.5, 13.1, step)), -1).reshape(-1, 3); return g + dice.uniform(-.5, .5, g.shape) * [step, .2, step]
def suns(n=120):
    """Where the sun and the moon stand from hour to hour, as in rooms.js."""
    day = np.array([(0, 14, 34), (4.8, 24, 26), (5.6, 30, 13), (7, 27, 17), (9.5, 18, 25), (13, 2, 33), (16.5, -14, 25), (18.8, -26, 15), (20.3, -31, 10), (21.4, -4, 36), (24, 14, 34)], float); h = np.linspace(0, 24, n)
    az, el = (np.radians(np.interp(h, day[:, 0], day[:, i])) for i in (1, 2)); return np.stack([-np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], 1)
if __name__ == "__main__":
    q = "-q" in sys.argv
    s.bake(spp=4 if q else 24, bounces=3 if q else 4, per=2 if q else 4).look(lenses(), ("shell", "floor", "window", "left", "right", "front_low", "stairs"), leave=("_blind", "window", "door", "left", "front_low", "hatch")).shade(suns(), ("window", "left", "front_low"), ("_blind", "window", "left", "front_low")).write(f"{ROOT}/public/models/room_shop.mdl", skip=["xmas"]); s.write(f"{ROOT}/public/models/room_shop_xmas.mdl", only=["xmas"])
