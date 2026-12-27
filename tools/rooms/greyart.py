"""What hangs on the walls of Gråriget, the kingdom of Hr. Grå: public/tex/grey_art.webp (1024 x 1024).

He has had himself painted as a king. There are signs for everything one must not do, a dial that shows how much of his
patience is left, and a clock that only knows one hour. Painted in full colour, all of it: the room is only covered in
grey (see GreyRoom in src/world/greyroom.js), and when it comes off, this is what was there all the time.
No letters anywhere. Run it to paint; importing it gives art() in things.py these pictures instead of those of the shop."""
import os, sys
import numpy as np
from math import pi, sin, cos, radians
from PIL import Image
import pictures as A
from pictures import Paper, oval, loop, star, heart, smoothline, smile, hexa, mixh, grain, rnd, INK
OUT = os.path.normpath(os.path.join(A.HERE, "..", "..", "public", "tex", "grey_art.webp"))
OLD = {k: v for k, v in A.RECT.items() if k[0] == "i"}  # the 24 little pictures stay where they are
A.RECT.clear(); A.RECT.update(OLD)
A._row(0, 340, [("king", 256), ("king2", 256)]); A._row(0, 256, [("dial", 256), ("hours", 256)], 512); A._row(256, 84, [("tick", 168), ("wave", 172), ("crest", 172)], 512)
A._row(340, 256, [("baby", 192), ("behind", 192), ("ride", 192), ("boy", 192), ("shh", 256)])
A._row(596, 128, [("no_knap", 128), ("no_nummer", 128), ("no_stol", 128), ("no_busk", 128), ("no_mal", 128), ("no_prut", 128), ("no_leg", 128), ("hand", 128)])
A._row(724, 132, [("form1", 100), ("form2", 100), ("form3", 100), ("kid1", 148), ("kid2", 148), ("kid3", 148), ("mat", 280)])

RED, GOLD, SKIN, FOX, NAVY = "#a8323a", "#dcab3e", "#eeb795", "#c8552a", "#2c4a78"
def oil(p, k=.24): p.im = Image.fromarray(np.clip(np.asarray(p.im, np.float32) * (1 - k * .58 + k * grain(p.w, p.h)[..., None]), 0, 255).astype(np.uint8)); return p
def crown(p, x, y, w, h, c=GOLD, gems=True):
    q = [(x - w, y), (x - w * 1.08, y - h * .72), (x - w * .52, y - h * .36), (x, y - h), (x + w * .52, y - h * .36), (x + w * 1.08, y - h * .72), (x + w, y)]; p.poly(q, c); p.poly([(x - w, y), (x + w, y), (x + w * .98, y - h * .2), (x - w * .98, y - h * .2)], mixh(c, "#7a4a10", .28))
    for a, b in ((-1.08, .72), (0, 1), (1.08, .72)): p.oval(x + w * a, y - h * b, w * .11, w * .11, "#f6e2a0")
    if gems: [p.oval(x + w * a, y - h * .1, w * .09, h * .07, g) for a, g in ((-.62, "#4f9ad0"), (0, "#c8322c"), (.62, "#5fae5a"))]
def grey(p, x, y, k, look=0., hat=True, crowned=False, brow=0., shut=False):
    """Hr. Grå from the front: a long face, a nose to look down, and the finest moustache on the island. k: half the width of his head."""
    p.poly(smoothline(np.array([(x - k, y - k * 1.3), (x - k * 1.04, y), (x - k * .72, y + k * 1.25), (x, y + k * 1.75), (x + k * .72, y + k * 1.25), (x + k * 1.04, y), (x + k, y - k * 1.3)])), SKIN)
    for s in (-1, 1): p.oval(x + s * k * 1.06, y + k * .15, k * .2, k * .34, mixh(SKIN, "#c0604a", .25)); p.poly(smoothline(np.array([(x + s * k * 1.02, y - k * 1.2), (x + s * k * 1.12, y - k * .5), (x + s * k * .84, y + k * .1), (x + s * k * .8, y - k * .9)])), FOX)
    for s in (-1, 1):
        ex, ey = x + s * k * .42, y - k * .22
        if shut: p.line([(ex - k * .2, ey), (ex, ey + k * .1), (ex + k * .2, ey)], "#5a3020", k * .09)
        else: p.oval(ex, ey, k * .25, k * .3, "#f6eedc"); p.oval(ex + look * k * .1, ey + k * .03, k * .13, k * .16, "#4a7a48"); p.oval(ex + look * k * .1, ey + k * .03, k * .07, k * .09, "#20262a"); p.poly([(ex - k * .28, ey - k * .32), (ex + k * .28, ey - k * .32), (ex + k * .28, ey - k * .06), (ex - k * .28, ey - k * .06)], mixh(SKIN, "#b06a50", .18))
        p.line([(ex - k * .3, ey - k * (.42 - s * brow)), (ex + k * .3, ey - k * (.42 + s * brow))], "#8a3a18", k * .13)
    p.poly(smoothline(np.array([(x - k * .1, y - k * .3), (x - k * .24, y + k * .5), (x, y + k * .7), (x + k * .24, y + k * .5), (x + k * .1, y - k * .3)])), mixh(SKIN, "#d8705a", .34)); p.oval(x - k * .07, y + k * .42, k * .07, k * .1, "#fbe3d2", .7)
    for s in (-1, 1): p.poly(smoothline(np.array([(x, y + k * .74), (x + s * k * .5, y + k * .68), (x + s * k * 1.08, y + k * .9), (x + s * k * 1.42, y + k * .5), (x + s * k * 1.24, y + k * 1.12), (x + s * k * .6, y + k * 1.18), (x, y + k * .98)])), FOX); p.line([(x + s * k * .1, y + k * .84), (x + s * k * .7, y + k * .88), (x + s * k * 1.2, y + k * .92)], "#e88a56", k * .05, .8)
    p.line([(x - k * .2, y + k * 1.3), (x + k * .2, y + k * 1.3)], "#8f4436", k * .07)
    if hat: p.poly([(x - k * 1.02, y - k * .96), (x + k * 1.02, y - k * .96), (x + k * .9, y - k * 2.5), (x - k * .9, y - k * 2.5)], "#33507a"); p.poly([(x - k * 1.03, y - k * .98), (x + k * 1.03, y - k * .98), (x + k * 1., y - k * 1.32), (x - k * 1., y - k * 1.32)], RED); p.poly(oval(x, y - k * .94, k * 1.62, k * .2), "#2a446a")
    if crowned: p.poly(oval(x, y - k * 1.05, k * 1.02, k * .5, 0, 30, 180, 360), FOX); crown(p, x, y - k * 1.02, k * .98, k * 1.15)

def king(name, joke=False):
    p = Paper(name, "#4a2f52"); H = p.H; p.oval(50, H * .40, 46, 52, "#8a6a8a", 1, 0, 16)
    for s in (-1, 1): p.poly(smoothline(np.array([(50 + s * 56, -4), (50 + s * 37, -4), (50 + s * 41, H * .3), (50 + s * 33, H * .52), (50 + s * 60, H * .62)])), "#9c2f3a"); [p.line([(50 + s * (56 - i * 6), -4), (50 + s * (54 - i * 4.4), H * .3), (50 + s * (56 - i * 5), H * .55)], "#6f1f2c", 1.4, .7, .5) for i in range(1, 4)]; p.line([(50 + s * 40, H * .28), (50 + s * 58, H * .33)], GOLD, 2)
    p.poly(smoothline(np.array([(-4, H + 4), (4, H * .82), (24, H * .68), (50, H * .64), (76, H * .68), (96, H * .82), (104, H + 4)])), "#a8283a") # the robe
    for s in (-1, 1): p.line([(50 + s * 30, H * .74), (50 + s * 38, H * .88), (50 + s * 40, H + 3)], "#7a1c2c", 2, .7, .8)
    p.poly(smoothline(np.array([(17, H * .73), (30, H * .655), (50, H * .64), (70, H * .655), (83, H * .73), (74, H * .84), (50, H * .885), (26, H * .84)])), "#f3ecdc") # ermine
    for x, y in ((25, .74), (33, .70), (35, .785), (44, .825), (56, .825), (65, .785), (67, .70), (75, .74), (50, .86)): p.poly([(x - 1.5, H * y - 2), (x + 1.5, H * y - 2), (x, H * y + 4)], "#2f2a30")
    p.line([(27, H * .70), (36, H * .80), (50, H * .85), (64, H * .80), (73, H * .70)], GOLD, 2.6); p.oval(50, H * .875, 7, 7, GOLD); p.poly(heart(50, H * .878, 4), "#c8322c")
    grey(p, 50, H * .40, 17, .4, False, True, .12)
    p.oval(16, H * .93, 9, 7, SKIN); p.line([(11, H + 2), (22, H * .56)], GOLD, 3.4) # his sceptre is a feather duster
    for i in range(9): a = radians(-160 + i * 17.5); p.line([(22, H * .555), (22 + cos(a) * 11, H * .555 + sin(a) * 13)], ["#6fa8d0", "#e8dcc0", "#d86a8a"][i % 3], 4.4)
    p.oval(22, H * .56, 3.4, 3, GOLD); oil(p)
    if joke: # somebody has been here with a brush
        C, HY = 50, H * .40; k = 17
        for s in (-1, 1):
            t = np.linspace(0, 4.6, 26); r = 7.5 * (1 - t / 6.2); p.draw([(C + s * 3, HY + k * .88)] + [(C + s * (14 + i * 2.6), HY + k * (.80 + .16 * sin(i))) for i in range(4)] + [(C + s * (27 + r[i] * cos(-pi / 2 + t[i])), HY + k * .74 - 5 + r[i] * -sin(-pi / 2 + t[i]) * 1.) for i in range(0, 26, 3)], "#ff5fa8", 5.2, 2, .4)
            p.fill(star(C + s * k * .44, HY - k * .2, 8.6, 5, .5), "#3fb6e8", 30, 1.5, 2, .4); p.draw(loop(star(C + s * k * .44, HY - k * .2, 9.2, 5, .5)), "#ffd23c", 2.2, 1, .3); p.oval(C + s * k * .44 + 1, HY - k * .16, 1.7, 2, "#20262a")
        p.draw([(C - 4, HY - k * .3), (C + 4, HY - k * .3)], "#ffd23c", 2.2, 1, .2); p.fill(oval(C, HY + k * .5, 6.4, 6), "#f0402f", 20, 1.3, 1.9, .2); p.oval(C - 2, HY + k * .4, 1.4, 1.2, "#ffd8d0")
        p.draw([(C - 7, HY + k * 1.24), (C, HY + k * 1.5), (C + 7, HY + k * 1.24)], "#c8322c", 2, 1, .2); p.fill([(C - 1, HY + k * 1.42), (C + 6, HY + k * 1.38), (C + 5, HY + k * 1.86), (C + 1, HY + k * 1.86)], "#ff7f9a", 80, 1.2, 1.8, .2)
        for x, y, c in ((C - 18, HY - k * 1.5, "#ff9ec7"), (C - 6, HY - k * 1.9, "#ffd23c"), (C + 8, HY - k * 1.86, "#8fdc6a"), (C + 19, HY - k * 1.46, "#7ccdf0")):
            for a in range(5): t = a * 1.257 + .3; p.fill(oval(x + cos(t) * 3.6, y + sin(t) * 3.6, 2.8, 2.8), c, 40, 1.2, 1.6, .2)
            p.fill(oval(x, y, 2.4, 2.4), "#fff3b0", 0, 1, 1.5, .1)
        for x, y, r, c in ((78, H * .93, 5, "#ffd23c"), (64, H * .95, 4, "#7ccdf0"), (90, H * .86, 4, "#8fdc6a")): p.fill(heart(x, y, r * 1.5), c, 30, 1.4, 1.9, .3)
    p.done()

def dial():
    """How much he can take: from asleep to steam out of the ears."""
    p = Paper("dial", "#8a5a34"); C = 50; p.oval(C, C, 49, 49, "#c79a3e"); p.oval(C, C, 45, 45, "#7a4f1c"); p.oval(C, C, 43, 43, "#f5efe0")
    cols = ("#8fce6a", "#f4d24a", "#f29a3c", "#e2483c")
    for i, c in enumerate(cols): a0, a1 = 150 + i * 60, 210 + i * 60; p.poly(np.vstack([oval(C, C, 41, 41, 0, 14, a0 + 1, a1 - 1), oval(C, C, 22, 22, 0, 14, a0 + 1, a1 - 1)[::-1]]), c)
    for i in range(4):
        a = radians(180 + i * 60); x, y = C + cos(a) * 31.5, C + sin(a) * 31.5; p.oval(x, y, 8.6, 8.6, "#fbe0c8"); p.line(oval(x, y, 8.6, 8.6), "#6a4a3a", .9)
        for s in (-1, 1):
            if i == 0: p.line([(x + s * 3.2 - 1.6, y - 1), (x + s * 3.2, y + .2), (x + s * 3.2 + 1.6, y - 1)], INK, 1.1)
            else: p.oval(x + s * 3.2, y - 1, 1.1, 1.4, INK); p.line([(x + s * 1.2, y - (3.2 if i == 1 else 2.4 - i * .3)), (x + s * 5.4, y - (3.6 if i == 1 else 3.4 + i * .8))], INK, 1.2)
            p.line([(x, y + 2.6), (x + s * 4.6, y + 2 - .3 * i)], FOX, 2.1)
            if i == 3: p.line([(x + s * 9, y - 2), (x + s * 12, y - 5), (x + s * 11.4, y - 8)], "#ffffff", 2)
        p.line([(x - 2, y + 5.4), (x, y + 5.4 + (0 if i else .6)), (x + 2, y + 5.4)], "#8f4436", 1.1) if i < 2 else p.oval(x, y + 5.6, 1.7 + i * .25, 1.2 + i * .35, "#6a2420")
    p.oval(C, C + 21, 12, 7, "#e8dcc0"); p.poly(heart(C, C + 21.4, 4.6), "#c8322c"); p.oval(C, C, 5, 5, "#7a4f1c"); p.done()
def hours():
    """Every hour is an hour for work."""
    p = Paper("hours", "#3a4a5a"); p.oval(50, 50, 49, 49, "#c79a3e"); p.oval(50, 50, 45, 45, "#6a4418"); p.oval(50, 50, 43.4, 43.4, "#f3ead2")
    for i in range(60): a = radians(i * 6); p.line([(50 + cos(a) * 41, 50 + sin(a) * 41), (50 + cos(a) * (36 if i % 5 == 0 else 39), 50 + sin(a) * (36 if i % 5 == 0 else 39))], "#3b4450", 1.9 if i % 5 == 0 else .7)
    for i in range(12): a = radians(i * 30 - 90); x, y = 50 + cos(a) * 28, 50 + sin(a) * 28; p.poly([(x - 4, y + 4.6), (x + 4, y + 4.6), (x + 3, y + 1.8), (x + 1.3, y + 1), (x + 1.3, y - 3), (x - 1.3, y - 3), (x - 1.3, y + 1), (x - 3, y + 1.8)], ["#c8322c", "#2f6fa8", "#3f8a4a"][i % 3]); p.oval(x, y - 4, 2.4, 2.2, "#7a4a24") # twelve rubber stamps
    p.oval(50, 50, 4, 4, "#6a4418"); p.done()
def bits():
    p = Paper("tick", "#26343c"); H = p.H; p.poly([(3, 5), (97, 5), (97, H - 5), (3, H - 5)], "#101a1c")
    for i in range(3): # a counter with little lamps: it says where in the queue one is. All the way at the back.
        x = 21 + i * 29; [p.oval(x + a * 4.4, H / 2 + b * 4.4, 1.8, 1.8, "#ffb04a" if (abs(a) == 2 or abs(b) == 3) and not (abs(a) == 2 and abs(b) == 3) else "#3a2a18") for a in range(-2, 3) for b in range(-3, 4)]
    p.done()
    p = Paper("wave", "#f2ead6"); H = p.H; p.line([(0, H * .5), (100, H * .5)], "#c8bfa6", .8)
    for i in range(16): x = 3 + i * 6.3; p.line([(x, 4), (x, H - 4)], "#e0d6bc", .6)
    q = [(x, H * .5 + sin(x * .42) * H * .3 * (.3 + .7 * abs(sin(x * .061)))) for x in np.linspace(0, 100, 180)]; p.line(q, "#c8322c", 1.8); p.done()
    p = Paper("crest", "#a8283a"); H = p.H; p.oval(50, H * .5, 48, H * .46, "#c23a48"); crown(p, 50, H * .5, 12, 17); p.line([(24, H * .86), (76, H * .62)], "#e8dcc0", 3); p.line([(76, H * .86), (24, H * .62)], "#e8dcc0", 3)
    for s in (-1, 1): p.poly([(50 + s * 26, H * .5), (50 + s * 36, H * .55), (50 + s * 30, H * .74), (50 + s * 20, H * .66)], GOLD)
    p.done()
def family():
    p = Paper("baby", "#8fb6c8"); H = p.H; p.oval(50, H * .5, 46, 58, "#c8dfe4", 1, 0, 12); p.poly([(8, H * .74), (92, H * .74), (84, H + 2), (16, H + 2)], "#e6c25a"); p.poly(smoothline(np.array([(18, H * .76), (24, H * .56), (50, H * .5), (76, H * .56), (82, H * .76)])), "#f4efe4") # in his cradle, hat and moustache and all
    [p.oval(20 + i * 12, H * .76, 7, 5, "#ffffff") for i in range(6)]; grey(p, 50, H * .43, 13, 0, True, False, .1); p.oval(50, H * .43 + 17.5, 5.5, 4.6, "#e8788a"); p.oval(50, H * .43 + 17.5, 2.4, 2, "#f8c8d0"); oil(p); p.done()
    p = Paper("behind", "#5f7a5a"); H = p.H; p.oval(50, H * .42, 46, 50, "#a8b88a", 1, 0, 14); p.poly(smoothline(np.array([(2, H + 4), (12, H * .76), (34, H * .66), (66, H * .66), (88, H * .76), (98, H + 4)])), NAVY); p.line([(50, H * .68), (50, H + 2)], "#1f3558", 1.6) # the painter came too late
    p.oval(50, H * .44, 18, 24, FOX); [p.line([(50 + (i - 5) * 3.2, H * .34), (50 + (i - 5) * 3.5, H * .59)], "#a8431c", 1., .7) for i in range(11)]; p.poly([(32, H * .33), (68, H * .33), (65, H * .1), (35, H * .1)], "#33507a"); p.poly([(31.6, H * .335), (68.4, H * .335), (67.6, H * .29), (32.4, H * .29)], RED); p.poly(oval(50, H * .335, 28, 4), "#2a446a")
    for s in (-1, 1): p.poly(smoothline(np.array([(50 + s * 16, H * .5), (50 + s * 27, H * .52), (50 + s * 33, H * .44), (50 + s * 30, H * .56), (50 + s * 17, H * .56)])), FOX)
    oil(p); p.done()
    p = Paper("ride", "#d88a4a"); H = p.H; p.oval(50, H * .3, 60, 40, "#f4d08a", 1, 0, 14); p.poly([(-2, H * .72), (40, H * .6), (102, H * .7), (102, H + 2), (-2, H + 2)], "#6f8f4a"); p.oval(52, H * .74, 27, 13, "#5a7fa8"); p.oval(77, H * .68, 9, 9, "#7aa0c4"); p.oval(80, H * .67, 4, 4, "#ffe9a0") # other kings have a horse
    p.line([(84, H * .72), (94, H * .82), (92, H * .95)], "#3f5a78", 5); p.line([(26, H * .72), (12, H * .6), (16, H * .46)], "#3f5a78", 2.6); [p.oval(x, H * .87, 7, 7, "#2a3440") for x in (36, 66)]; p.poly([(40, H * .7), (60, H * .7), (57, H * .44), (43, H * .44)], RED); p.line([(58, H * .52), (76, H * .3)], SKIN, 5); p.line([(76, H * .34), (84, H * .08)], "#e8e4d8", 2.4); p.poly([(20, H * .74), (44, H * .46), (40, H * .72)], "#a8283a")
    grey(p, 50, H * .31, 8.4, .6, False, True, .1); oil(p); p.done()
    p = Paper("boy", "#e9dfc8"); H = p.H; p.poly([(7, 7), (93, 7), (93, H * .84), (7, H * .84)], "#7fb0c8"); p.poly([(7, H * .6), (93, H * .54), (93, H * .84), (7, H * .84)], "#d8c088") # the one picture he never looks at: a boy on a beach, and somebody has been torn off
    p.poly([(40, H * .8), (56, H * .8), (54, H * .5), (42, H * .5)], "#c8483c"); p.oval(48, H * .41, 9, 10.4, SKIN); p.poly(oval(48, H * .375, 10, 8.4, 0, 24, 175, 365), FOX); [p.oval(48 + s * 3.4, H * .415, 1.1, 1.4, INK) for s in (-1, 1)]; smile(p, 48, H * .45, 4, c="#a83a34", lw=1.2); p.line([(55, H * .55), (68, H * .5)], SKIN, 3.4)
    p.line([(43, H * .8), (43, H * .84)], SKIN, 3); p.line([(53, H * .8), (53, H * .84)], SKIN, 3); q = [(68 + 3.4 * sin(i * 2.1) + (2 if i % 2 else -2), i * H / 22) for i in range(23)]; p.poly(q + [(102, H + 2), (102, -2)], "#e9dfc8"); p.line(q, "#fbf6ea", 1.6)
    p.poly(smoothline(np.array([(20, H * .84), (30, H * .72), (40, H * .8)])), "#8f86b8", .6); oil(p, .12); p.done()
    p = Paper("shh", "#e2b23c"); H = p.H; p.oval(50, 52, 47, 47, "#f2cc62"); grey(p, 50, 46, 19, 0, True, False, .16); p.line([(63, 100), (57, 78), (51, 68)], SKIN, 8); p.line([(51.4, 76), (50.4, 63)], SKIN, 6.4); p.poly([(56, 104), (76, 104), (70, 86), (56, 88)], NAVY); p.done() # not a sound
def signs():
    """What must not be done, each with its picture: a new one is put up whenever somebody has had a new idea."""
    W, K = "#f6efdf", "#2f2a30"
    def no(name, fn):
        p = Paper(name, "#d8ccb0"); p.poly(np.vstack([oval(12, 12, 9, 9, 0, 8, 180, 270), oval(88, 12, 9, 9, 0, 8, 270, 360), oval(88, 88, 9, 9, 0, 8, 0, 90), oval(12, 88, 9, 9, 0, 8, 90, 180)]), W); fn(p); p.line(oval(50, 50, 40, 40), "#d8342c", 8); p.line([(22.5, 22.5), (77.5, 77.5)], "#d8342c", 8); p.done()
    def child(p, x, y, k, c="#7a5ac8", a=(0, 0)): p.oval(x, y - k * 2.1, k * .82, k * .8, K); [p.oval(x + s * k * .66, y - k * 2.86, k * .36, k * .36, K) for s in (-1, 1)]; p.poly([(x - k * .45, y - k * 1.4), (x + k * .45, y - k * 1.4), (x + k * .85, y), (x - k * .85, y)], c); [p.line([(x + s * k * .4, y - k * 1.15), (x + s * k * 1.4, y - k * (1.15 + a[(s + 1) // 2]))], K, k * .34) for s in (-1, 1)]; [p.line([(x + s * k * .35, y), (x + s * k * .4, y + k * .8)], K, k * .4) for s in (-1, 1)]
    no("no_knap", lambda p: (p.poly([(24, 76), (76, 76), (70, 62), (30, 62)], "#6a7078"), p.poly(np.vstack([oval(50, 61, 17, 14, 0, 20, 180, 360)]), "#e2382c"), p.poly([(44, 14), (56, 14), (56, 34), (64, 34), (50, 49), (36, 34), (44, 34)], K)))
    no("no_nummer", lambda p: (p.poly([(26, 24), (62, 24), (62, 50), (26, 50)], "#6a7078"), p.poly([(32, 42), (56, 42), (56, 47), (32, 47)], K), p.poly(np.array([(34, 45), (54, 45), (56, 62), (70, 68), (72, 82), (60, 84), (52, 74), (38, 66)]), "#ffffff"), p.line([(34, 45), (38, 66), (52, 74), (60, 84), (72, 82), (70, 68), (56, 62), (54, 45)], K, 1.8), [p.line([(39, y), (51, y)], "#c8322c", 2) for y in (52, 57)]))
    no("no_stol", lambda p: (p.line([(38, 26), (42, 58)], "#3f6fa8", 9), p.line([(42, 59), (66, 59)], "#3f6fa8", 9), p.line([(54, 60), (54, 72)], K, 4), p.line([(40, 76), (54, 71), (68, 76)], K, 4), [p.oval(x, 79, 4, 4, K) for x in (40, 54, 68)], [p.line([(76, y), (86, y)], K, 2.6) for y in (40, 50, 60)], child(p, 54, 54, 9, "#e2902c", (.9, .9))))
    no("no_busk", lambda p: ([p.oval(x, y, r, r, c) for x, y, r, c in ((38, 50, 15, "#4f9a44"), (62, 50, 15, "#4f9a44"), (50, 38, 17, "#5fae50"), (50, 56, 17, "#5fae50"))], [p.oval(50 + s * 7, 47, 3.4, 4.2, "#ffffff") for s in (-1, 1)], [p.oval(50 + s * 7, 48, 1.8, 2.2, K) for s in (-1, 1)], [p.line([(50 + s * 8, 70), (50 + s * 8, 78)], K, 4) for s in (-1, 1)], [p.oval(50 + s * 11, 79, 6, 3.4, "#e8b83c") for s in (-1, 1)]))
    no("no_mal", lambda p: (p.line([(30, 74), (62, 38)], "#a86a34", 7), p.poly(smoothline(np.array([(58, 34), (66, 42), (80, 22), (70, 24)])), "#ff5fa8"), [p.poly(oval(x, y, r, r), c) for x, y, r, c in ((30, 38, 7, "#ffd23c"), (44, 26, 6, "#3fb6e8"), (68, 66, 8, "#8fdc6a"))]))
    no("no_prut", lambda p: (child(p, 38, 60, 11, "#e2902c"), [p.oval(x, y, r, r * .86, c) for x, y, r, c in ((60, 60, 8, "#b8d05a"), (72, 52, 10, "#c8dc6a"), (74, 68, 8, "#b8d05a"))]))
    no("no_leg", lambda p: (child(p, 38, 66, 11, "#3f8a4a", (.9, .9)), p.oval(68, 36, 12, 12, "#e2483c"), p.poly(oval(68, 36, 4.6, 12), "#f6efdf")))
    p = Paper("hand", "#d8ccb0"); p.poly(oval(50, 50, 47, 47, 22.5, 9), "#f6efdf"); p.poly(oval(50, 50, 44, 44, 22.5, 9), "#d8342c"); p.oval(50, 62, 17, 18, W); [p.line([(36 + i * 9.4, 62), (34.5 + i * 10.4, 30 - 5 * sin(i * 1.05))], W, 7.6) for i in range(4)]; p.line([(38, 68), (24, 52)], W, 7.6); p.done()
def papers():
    for name, c in (("form1", "#c8322c"), ("form2", "#2f6fa8"), ("form3", "#3f8a4a")): # forms to fill in, in three copies
        p = Paper(name, "#f4eedd"); H = p.H; p.poly([(8, 8), (30, 8), (30, 24), (8, 24)], c); [p.line([(36, 11 + i * 6), (90 - 14 * (i % 2), 11 + i * 6)], "#8a8f98", 1.8) for i in range(3)]
        for i in range(8): y = 36 + i * 9; p.line([(8, y), (14, y), (14, y + 5), (8, y + 5), (8, y)], "#6a7078", 1.1); p.line([(20, y + 3), (rnd(56, 92), y + 3)], "#a8abb0", 1.6); p.line([(8.5, y + 2), (11, y + 5), (16, y - 2)], c, 1.8) if rnd() < .6 else None
        p.line(oval(74, H - 20, 13, 13), c, 2.2, .75); p.poly(heart(74, H - 20, 6), c, .75); p.done()
    # Children's drawings, taken away. He has kept every one of them.
    p = Paper("kid1", "#efe6cf"); H = p.H; A.sun(p, 78, 20, 9); A.grass(p, H - 14); p.fill([(24, H - 14), (24, 44), (58, 44), (58, H - 14)], "#d8584e", 20); p.fill([(18, 45), (41, 22), (64, 45)], "#7a5ac8", 70); p.fill([(36, H - 14), (36, 60), (47, 60), (47, H - 14)], "#3f74a8", 90); A.flower(p, 74, H - 14, "#e2489a", 17, 4); A.flower(p, 88, H - 14, "#ef9d1b", 13, 3.6); p.done()
    p = Paper("kid2", "#e4ecf0"); H = p.H; [p.line(oval(50, H - 12, 44 - i * 7, 54 - i * 8, 0, 30, 180, 360), "#e4ecf0", 1) for i in range(1)]; [p.draw(oval(50, H - 10, 45 - i * 6.6, 58 - i * 8, 0, 24, 180, 360), c, 5.4, 1, .5) for i, c in enumerate(("#e2483c", "#f0922c", "#f4d03c", "#6fbf4a", "#4a9ad8", "#8a5ac8"))]; A.person(p, 50, H - 4, 34, "#e2489a"); p.done()
    p = Paper("kid3", "#f0e6d6"); H = p.H; p.fill(A.fluff(50, 50, 29, 27, 14), "#8fce4a", 30); [A.eye(p, 50 + s * 11, 44, 7.6, (0, 1), "#3f74a8") for s in (-1, 1)]; smile(p, 50, 58, 13); [p.draw([(50 + s * 14, 26), (50 + s * 20, 12)], "#5f9a3c", 2.4, 1, .3) for s in (-1, 1)]; [p.fill(oval(50 + s * 20, 10, 4, 4), "#e2489a", 20, 1.4, 1.8, .2) for s in (-1, 1)]; [p.draw([(50 + s * 10, 76), (50 + s * 12, 88)], "#5f9a3c", 3, 1, .3) for s in (-1, 1)]; p.done()
    # The carpet up to the throne: hoovered so often that its pattern has almost gone
    p = Paper("mat", "#9c2436"); H = p.H; p.poly([(0, 0), (100, 0), (100, 4), (0, 4)], GOLD); p.poly([(0, H - 4), (100, H - 4), (100, H), (0, H)], GOLD)
    for i in range(4): x = 12.5 + i * 25; p.poly([(x - 8, H / 2), (x, H / 2 - 12), (x + 8, H / 2), (x, H / 2 + 12)], "#c8485a"); p.poly(star(x, H / 2, 5, 5, .5), GOLD); [p.oval(x + 12.5, H / 2 + s * 9, 2, 2, GOLD) for s in (-1, 1)]
    p.done()

if __name__ == "__main__":
    A.SHEET = Image.new("RGB", (A.N, A.N), hexa("#cdbd98")); old = Image.open(A.OUT).convert("RGB"); A.SHEET.paste(old.crop((0, 856, 1024, 1024)), (0, 856)); king("king"); king("king2", True); dial(); hours(); bits(); family(); signs(); papers()
    for q in (82, 76, 70, 64, 58, 50):
        A.SHEET.save(OUT, quality=q, method=6)
        if os.path.getsize(OUT) < 150 * 1024: break
    print(f"grey_art.webp {os.path.getsize(OUT) / 1024:.0f} KB, quality {q}"); A.SHEET.save(os.path.join(sys.argv[1], "grey_art.png")) if len(sys.argv) > 1 else None
