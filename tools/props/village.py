"""Around the houses: flagpole, letterbox, signpost, lamp post, fence, garden gate and well."""
from bits import *
BLUE, CREAM, RED, OAK, IRON, STONE, GOLD = "#4b88b4", "#dcd6c8", "#b8452f", "#7a5b3e", "#3a3a42", "#8d877d", "#d0a040"

def flagpole():
    m = Build("flagpole"); H = 7.2; m.joint("flag", "root", (.07, 1.95, 0))
    m.add(tube([(0, .1, 0), (0, H, 0)], [.060, .052, .034], 12), "paint", "#e4dfd4", gloss=.2); m.add(ball(.075, 12, 8).move(0, H + .06, 0), "metal", "#e0b040", gloss=.9); m.add(lathe([(.04, 0), (.055, .02), (.03, .04)], 10).move(0, H - .02, 0), "metal", GOLD)
    for s in (-1, 1): m.add(beam((0, -.05, s * .105), (0, 1.0, s * .105), .15, .06, .014, up=(1, 0, 0)), "paint", "#e4dfd4")
    for y in (.30, .82): m.add(tube([(0, y, -.17), (0, y, .17)], .016, 6), "metal", IRON)
    stones(m, .30, 8, (.26, .20, .22)); m.add(lathe([(.24, -.05), (.24, .04), (.17, .13), (0, .14)], 12), "stone", STONE); [turf(m, sin(a) * .40, cos(a) * .40) for a in (.4, 2.1, 4.0, 5.3)]
    m.add(block(.03, .16, .03, .006).move(.075, 1.15, 0) + block(.03, .03, .10, .006).move(.09, 1.10, 0) + block(.03, .03, .10, .006).move(.09, 1.20, 0), "metal", IRON); rope(m, [(.075, 1.2, .03), (.085, 3, .035), (.075, 5, .03), (.055, H - .06, .0)], .007, 4); rope(m, [(.075, 1.2, -.03), (.085, 3.4, -.035), (.055, H - .06, .0)], .007, 4)
    for i in range(3): m.add(tube([(.10, 1.06 - i * .01, .05), (.12, 1.15, .055 + i * .012), (.10, 1.24, .05), (.105, 1.24, -.05), (.12, 1.15, -.055 - i * .012), (.10, 1.06, -.05), (.10, 1.06, .05)], .007, 4, uround=True), "rope", "#c9b68e")
    W, F = 1.48, 1.12
    with m.at(.07, 1.95, 0, joint="flag"):
        g = grid(lambda u, v: np.stack([u * W, -v * F - .02 * u, 0 * u], -1), 18, 9, size=(1, 1)); m.add(g, "dannebrog", "#ffffff", trans=.55, group="flag", flex=lambda v: .17 * np.clip(v[:, 0] / W, 0, 1) ** 1.3, ao=0, shade=False)
        p = grid(lambda u, v: np.stack([u * 2.6, -.28 - (v - .5) * .42 * (1 - u) - .10 * u, 0 * u], -1), 22, 3, size=(1, 1)); p.uvs(lambda v, uv: np.c_[uv[:, 0] * 1.6, .5 + (uv[:, 1] - .5) * (1 - uv[:, 0]) * .55]); m.add(p, "dannebrog", "#ffffff", trans=.5, group="pennant", flex=lambda v: .26 * np.clip(v[:, 0] / 2.6, 0, 1) ** 1.2, ao=0, shade=False)
        for y in (-.02, -F + .02): m.add(tube([(-.03, y, 0), (.02, y, 0)], .010, 5), "metal", GOLD)
    m.circle(0, 0, .14, 0, 7); m.spot("rope", .5, 0, .35, pi).spot("top", 0, H + .1, 0); m.build()

def mailbox():
    """A child's own: the opening is where a child has its eyes. Hollow, for the lens has been inside it. Joints door (hinged below), flag."""
    m = Build("mailbox"); D = -.25; m.joint("door", "root", (0, 1.005 + D, .215)).joint("flag", "root", (.175, 1.13 + D, .05)); post(m, 1.0 + D, .052, OAK, cap=False); m.add(tube([(0, .62 + D, 0), (0, .80 + D, .12), (0, .95 + D, .15)], .03, 6, smooth=5), "wood", OAK); m.add(block(.26, .05, .42, .012).move(0, .985 + D, 0), "wood", OAK)
    a = np.linspace(0, pi, 11); O = np.r_[[(.155, 0)], np.c_[np.cos(a) * .155, .175 + np.sin(a) * .155], [(-.155, 0)]]; m.add(hide(prism(O, .42, .012), (0, 0, 1), k=.9).move(0, 1.01 + D, 0), "paint", RED, gloss=.25)
    b = np.linspace(-.1, pi + .1, 13); m.add(grid(lambda u, v: np.stack([np.cos(u * (pi + .2) - .1) * .172, 1.185 + D + np.sin(u * (pi + .2) - .1) * .172, (v - .5) * .50], -1), 12, 1, thick=.014), "paint", BLUE, gloss=.25)
    with m.at(0, 1.005 + D, .215, joint="door"): m.add(prism(O * .985, .022, .006).move(0, .006, .012), "paint", mixc(RED, "#ffffff", .06), gloss=.25); m.add(ball(.020, 8, 5).move(0, .27, .035), "metal", GOLD, gloss=.8); m.add(prism(heart(.14, 18), .010, 0, back=False).move(0, .145, .026), "paint", "#efe6d2")
    with m.at(.175, 1.13 + D, .05, joint="flag"): m.add(ball(.022, 7, 5), "metal", IRON); m.add(block(.012, .05, .24, .004).move(.012, 0, -.11), "metal", IRON); m.add(prism([(0, 0), (.13, 0), (.13, .10), (0, .10)], .014, .003).rot(0, 90, 0).move(.014, .02, -.10), "paint", "#e8b93a")
    # A small bird keeps an eye on the post
    with m.at(-.03, 1.372 + D, -.10, ry=-35):
        p = m.clay("#7d8fae", 200, 40); p.add(S.ball((0, .045, 0), (.036, .038, .050)), k=.01).add(S.ball((0, .092, .030), .029), k=.015).add(S.limb((0, .045, -.04), (0, .055, -.115), .016, .008), k=.01).paint(S.ball((0, .035, .04), (.03, .035, .03)), "#d9825a", .01); m.add(lathe([(.008, 0), (0, .022)], 5).rot(90, 0, 0).move(0, .092, .055), "plain", "#e0a03a"); m.add(ball(.006, 5, 3).move(-.021, .10, .046) + ball(.006, 5, 3).move(.021, .10, .046), "plain", "#22202a", gloss=.6)
    for x, z in ((.10, .08), (-.09, .06), (.0, -.11)): turf(m, x, z)
    m.add(flowers([(.13, .15, .10), (-.12, .13, .10), (.05, .12, .15), (-.05, .17, .12)], [(.3, 1, .6)] * 4, .04, ("#efe6d2", "#e8b93a")), "leaf", trans=.4, flex=.02, group="near", shade=False); m.circle(0, 0, .16, 0, 1.36 + D); m.spot("slot", 0, 1.17 + D, .30, 0).spot("inside", 0, 1.17 + D, 0, 0).spot("stand", 0, 0, .62, pi); m.build()

def signpost():
    m = Build("signpost"); post(m, 2.35, .068, OAK, seg=6); m.add(ball((.085, .07, .085), 10, 6).move(0, 2.40, 0), "paint", RED); stones(m, .17, 6, (.22, .20, .20)); [turf(m, sin(a) * .30, cos(a) * .30) for a in (.3, 2.4, 4.4)]
    for i, (y, c) in enumerate(((2.10, "#e2dccb"), (1.78, "#dcd3bb"), (1.46, "#e2dccb"), (1.14, "#dcd3bb"))):
        m.joint(f"arm{i}", "root", (0, y, 0))
        with m.at(0, y, 0, joint=f"arm{i}", ry=-90):   # points towards +z
            m.add(prism([(-.24, -.115), (.78, -.125), (.95, 0), (.78, .125), (-.24, .115), (-.17, 0)], .046, .010).bend(lambda p: np.stack([p[:, 0], p[:, 1] + .015 * np.sin(p[:, 0] * 3 + i), p[:, 2]], 1)), "paint", c); m.add(lathe([(.074, -.05), (.088, -.045), (.088, .045), (.074, .05)], 10), "metal", IRON)
            for s in (-1, 1): m.add(prism([(.70, -.10), (.765, -.105), (.90, 0), (.765, .105), (.70, .10), (.82, 0)], .010, 0, back=False).rot(0, 0 if s > 0 else 180, 0).scale([s, 1, 1]).move(0, 0, s * .024), "paint", BLUE); m.add(ball(.013, 6, 3).move(.11, .055, s * .024) + ball(.013, 6, 3).move(.11, -.055, s * .024), "metal", IRON)
    # The pictures wait in a row below the ground until they are hung on an arm
    for i, k in enumerate(ICONS):
        m.joint(f"icon_{k}", "root", (0, -1, .4 * i))
        with m.at(0, -1, .4 * i, joint=f"icon_{k}", ry=-90): bigicon(m, k, .205, .026, shade=False, group="base", ao=0)
    with m.at(0, 2.52, 0): lathe
    m.circle(0, 0, .12, 0, 2.4); m.spot("top", 0, 2.45, 0); m.build(ground=0)

def lantern_():
    m = Build("lantern"); c = "#3f4a4a"
    m.add(lathe([(.17, 0), (.165, .05), (.12, .08), (.10, .12), (.095, .36), (.07, .42), (.045, .46), (.040, .50), (.036, 1.9), (.046, 1.92), (.046, 1.97), (.028, 2.0)], 12, crease=45), "metal", c, gloss=.3); m.add(lathe([(.036, .95), (.050, .96), (.050, 1.0), (.036, 1.01)], 12), "metal", GOLD, gloss=.6)
    m.add(tube([(-.20, 1.80, 0), (.20, 1.80, 0)], .012, 6), "metal", c); [m.add(ball(.022, 7, 5).move(s * .21, 1.80, 0), "metal", GOLD, gloss=.6) for s in (-1, 1)]
    for a in range(4): q = a * pi / 2 + pi / 4; m.add(tube([(0, 1.98, 0), (sin(q) * .10, 1.99, cos(q) * .10), (sin(q) * .118, 2.06, cos(q) * .118)], .010, 4, smooth=5), "metal", c)
    m.add(lathe([(.075, 2.05), (.135, 2.36)], 6, crease=20), "lamp", "#ffe6ae", accent=0, gloss=.3)
    for i in range(6): a = i / 6 * TAU; m.add(beam((sin(a) * .080, 2.045, cos(a) * .080), (sin(a) * .140, 2.365, cos(a) * .140), .015, .015, .004), "metal", c)
    m.add(lathe([(.03, 2.02), (.095, 2.03), (.095, 2.055), (.02, 2.055)], 6, crease=20), "metal", c); m.add(lathe([(.02, 2.36), (.175, 2.35), (.185, 2.375), (.13, 2.43), (.075, 2.50), (.05, 2.54), (.05, 2.565), (.0, 2.58)], 6, crease=25), "metal", c, gloss=.4); m.add(ball((.026, .034, .026), 8, 6).move(0, 2.605, 0), "metal", GOLD, gloss=.7)
    turf(m, .15, .1); turf(m, -.12, .12); m.circle(0, 0, .11, 0, 2.6); m.spot("lamp", 0, 2.2, 0); m.build()

def fence():
    m = Build("fence"); W = "#8f7a62"; post(m, .98, .058, W, sides=7, seg=4); rng2 = [(.36, .02, -.02), (.72, -.015, .03)]
    for y, a, b in rng2: P = [(-.06, y + a, .045), (.7, y + .01, .05), (1.4, y - .012, .048), (2.06, y + b, .045)]; m.add(tube(P, [.040, .044, .036], 6, smooth=6), "wood", mixc(W, "#b09a7c", R(0, .5))); m.add(tube([(.03, y + .065, .07), (-.045, y + .01, .09), (.0, y - .06, .06), (.045, y - .0, .08), (-.02, y + .06, .07)], .009, 4, uround=True), "rope", "#b39a6a", group="near")
    for x in (.05, .9, 1.55): turf(m, x, R(-.05, .1), .10, 6, .2)
    m.solid(1.0, .03, 1.0, .06, 0, .95); m.build()

def gate_small():
    m = Build("gate_small"); m.joint("gate", "root", (-.56, 0, 0)); W = "#dcd6c8"
    for s in (-1, 1): m.add(block(.13, 1.28, .13, .016).move(s * .66, .60, 0), "paint", W); m.add(block(.18, .04, .18, .012).move(s * .66, 1.255, 0), "paint", W); m.add(ball(.065, 10, 7).move(s * .66, 1.33, 0), "paint", BLUE); m.circle(s * .66, 0, .09, 0, 1.3); turf(m, s * .60, .10); turf(m, s * .75, -.05)
    with m.at(-.56, 0, 0, joint="gate"):
        n = 7
        for i in range(n): x = .08 + i * .965 / (n - 1); h = .80 + .20 * sin(pi * i / (n - 1)); m.add(prism([(-.04, 0), (.04, 0), (.04, h - .05), (0, h), (-.04, h - .05)], .024, .005).move(x, .10, .02), "paint", W, vary=.05)
        for y in (.26, .72): m.add(block(1.06, .075, .03, .008).move(.56, y, -.01), "paint", W)
        m.add(beam((.08, .28, -.01), (1.04, .70, -.01), .07, .026, .007), "paint", W); m.add(prism(heart(.20, 20), .024, .005).move(.56, .60, .040), "paint", RED); m.add(block(.10, .025, .05, .006).move(1.06, .80, 0), "metal", IRON); m.spot("latch", 1.04, .8, .05, 0, "gate")
    m.solid(0, 0, .56, .05, 0, .95, id="gate"); m.build()

def well():
    m = Build("well"); m.joint("bucket", "root", (0, 1.24, 0)).joint("crank", "root", (0, 1.70, 0)); r = .72
    for k in range(3):
        n = 13
        for i in range(n):
            a = (i + .5 * (k % 2)) / n * TAU; w = TAU / n * r * 1.02; m.add(rock(w * R(.94, 1.06), .27 * R(.95, 1.1), .30, 2, .08, .7).rot(0, degrees(a), 0).move(sin(a) * r, .12 + k * .245, cos(a) * r), "mossy" if k == 0 else "stone", mixc(STONE, pick(("#a59c8c", "#6f7680", "#94866f")), R(.1, .8)), vary=.08)
    for i in range(10): a = i / 10 * TAU; m.add(rock(.52, .11, .40, 2, .07, .75).rot(0, degrees(a), 0).move(sin(a) * r, .80, cos(a) * r), "mossy", "#a39a8a", vary=.08)
    m.add(lathe([(r - .14, .80), (r - .16, -.5)], 20), "stone", "#5a5650"); m.add(disc(r - .15, 20, .22), "water", "#24464e")
    for s in (-1, 1): m.add(beam((s * .74, .0, 0), (s * .70, 2.0, 0), .12, .12, .018, seg=3, wob=.006, up=(0, 0, 1)), "wood", OAK); m.add(beam((s * .72, 1.42, .0), (s * .72, 1.86, .30), .08, .07, .012, up=(1, 0, 0)), "wood", OAK); m.add(beam((s * .72, 1.42, .0), (s * .72, 1.86, -.30), .08, .07, .012, up=(1, 0, 0)), "wood", OAK); m.add(beam((s * .72, 1.90, -.46), (s * .72, 1.90, .46), .09, .08, .012), "wood", OAK)
    H = lambda x, z: 2.62 - .92 * (np.sqrt(z * z + .02) - .14) + .03 * np.sin(x * 2 + 1) - .08 * np.clip((np.abs(z) - .45) / .2, 0, 1) ** 2; thatch(m, H, -1.02, 1.02, -.66, .66, cell=.22, thick=.19, row=.21, step=.16, straw=(.40, .52), width=(.15, .23), lift=(.02, .05), rimin=.5, under=9)
    ridgelogs(m, [(x, float(H(np.array(x), np.array(0.))) + .01, 0) for x in (-.9, 0, .9)], 5, H, L=.30, w=.045, up=.08, over=.16, roll=.08)
    with m.at(0, 1.70, 0, joint="crank"):
        m.add(tube([(-.72, 0, 0), (.72, 0, 0)], .075, 9), "wood", mixc(OAK, "#c09a6a", .4)); m.add(tube([(.70, 0, 0), (.90, 0, 0), (.90, -.20, 0), (1.06, -.20, 0)], .015, 6), "metal", IRON); m.add(tube([(.93, -.20, 0), (1.07, -.20, 0)], .026, 7), "wood", "#a8743f")
        for i in range(7): x = -.12 + i * .04; m.add(tube([(x, sin(a) * .088, cos(a) * .088) for a in np.linspace(0, TAU, 9)], .017, 5, caps=False, uround=True), "rope", "#b99a66")
    with m.at(0, 1.24, 0, joint="bucket"):
        n = 9
        for i in range(n): a = i / n * TAU; m.add(beam((sin(a) * .115, -.30, cos(a) * .115), (sin(a) * .145, 0, cos(a) * .145), TAU / n * .135, .018, 0, up=(cos(a), 0, -sin(a))), "wood", "#9a6d42", vary=.10)
        for y, q in ((-.24, .125), (-.05, .146)): m.add(lathe([(q, y - .015), (q + .006, y), (q, y + .015)], 14), "metal", IRON)
        m.add(disc(.115, 12, -.27), "wood", "#7a5434"); m.add(disc(.13, 12, -.06), "water", "#3c6266"); m.add(tube([(cos(a) * .15, -.02 + sin(a) * .17, 0) for a in np.linspace(0, pi, 9)], .008, 4), "metal", IRON); rope(m, [(0, .15, 0), (0, .46, 0)], .014)
        with m.at(0, .30, 0): pass
    m.joint("rope", "root", (0, 1.64, 0)); m.add(tube([(0, 1.645, 0), (0, 1.38, 0)], .013, 6, uround=True), "rope", "#b99a66", joint="rope")
    for a in (.5, 1.7, 2.9, 4.1, 5.2): turf(m, sin(a) * .92, cos(a) * .92, .12, 8, .2)
    with m.at(-.95, 0, .50, ry=20): bucket(m, .14, .25, handle=70)
    m.circle(0, 0, .88, 0, .86); m.spot("water", 0, .3, 0).spot("stand", 0, 0, 1.5, pi).spot("bucket", 0, 1.3, 0, 0, "bucket"); m.build()

ALL = dict(flagpole=flagpole, mailbox=mailbox, signpost=signpost, lantern=lantern_, fence=fence, gate_small=gate_small, well=well)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
